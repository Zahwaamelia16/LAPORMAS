const fs = require('fs');
const pool = require('../config/db');

// Controller untuk pengelola (dan admin) menangani laporan:
//   GET   /api/reports/assigned        -> daftar laporan di wilayah tugas
//   GET   /api/reports/assigned/:id    -> detail laporan + riwayat penanganan
//   PATCH /api/reports/:id/status      -> ubah status + catatan penanganan
//
// Pengelola hanya bisa melihat & menangani laporan di area tugasnya.
// Admin bisa menangani laporan di semua wilayah.

const REPORT_SELECT = `
    SELECT
        r.report_id,
        'LPM-' || LPAD(r.report_id::text, 5, '0') AS report_code,
        r.user_id,
        u.name AS reporter_name,
        r.category_id,
        c.category_name,
        r.status_id,
        s.status_name,
        r.area_id,
        a.village_name,
        a.district_name,
        a.regency_name,
        r.title,
        r.description,
        r.location,
        r.latitude,
        r.longitude,
        r.created_at,
        COALESCE(
            (
                SELECT json_agg(
                    json_build_object(
                        'image_id', ri.image_id,
                        'image_url', ri.image_url,
                        'uploaded_at', ri.uploaded_at
                    )
                    ORDER BY ri.uploaded_at
                )
                FROM report_images ri
                WHERE ri.report_id = r.report_id
            ),
            '[]'::json
        ) AS images
    FROM reports r
    JOIN users u ON u.user_id = r.user_id
    JOIN report_categories c ON c.category_id = r.category_id
    JOIN report_statuses s ON s.status_id = r.status_id
    JOIN areas a ON a.area_id = r.area_id
`;

function parseId(value) {
    const id = Number(value);
    return Number.isInteger(id) && id > 0 ? id : null;
}

function removeUploadedFiles(files = []) {
    files.forEach((file) => {
        if (file.path) fs.unlink(file.path, () => {});
    });
}

// Ambil area tugas pengelola yang sedang login.
// Hasil: { areaId } atau { error: { status, message } }
async function getTaskArea(user) {
    if (user.role === 'admin') {
        return { areaId: null }; // admin: semua wilayah
    }

    const result = await pool.query(`
        SELECT area_id, area_verification_status
        FROM user_profiles
        WHERE user_id = $1
    `, [user.user_id]);

    const profile = result.rows[0];

    if (!profile || !profile.area_id) {
        return { error: { status: 403, message: 'Akun pengelola belum memiliki area tugas. Hubungi admin.' } };
    }

    if (profile.area_verification_status !== 'terverifikasi') {
        return { error: { status: 403, message: 'Area tugas pengelola belum disetujui admin.' } };
    }

    return { areaId: profile.area_id };
}

// Ambil satu laporan beserta riwayat penanganannya
async function findReportWithUpdates(reportId) {
    const reportResult = await pool.query(`${REPORT_SELECT} WHERE r.report_id = $1`, [reportId]);
    const report = reportResult.rows[0];

    if (!report) return null;

    const updatesResult = await pool.query(`
        SELECT
            ru.update_id,
            old_s.status_name AS old_status,
            new_s.status_name AS new_status,
            ru.notes,
            COALESCE(
                (
                    SELECT json_agg(
                        json_build_object(
                            'image_id', rui.image_id,
                            'image_url', rui.image_url,
                            'uploaded_at', rui.uploaded_at
                        )
                        ORDER BY rui.uploaded_at
                    )
                    FROM report_update_images rui
                    WHERE rui.update_id = ru.update_id
                ),
                '[]'::json
            ) AS after_images,
            ru.updated_at,
            ub.name AS updated_by_name
        FROM report_updates ru
        LEFT JOIN report_statuses old_s ON old_s.status_id = ru.old_status_id
        JOIN report_statuses new_s ON new_s.status_id = ru.new_status_id
        JOIN users ub ON ub.user_id = ru.updated_by
        WHERE ru.report_id = $1
        ORDER BY ru.updated_at DESC, ru.update_id DESC
    `, [reportId]);

    report.updates = updatesResult.rows;

    const assignmentsResult = await pool.query(`
        SELECT
            ra.assignment_id,
            ra.report_id,
            ra.unit_id,
            ru.unit_name,
            ra.assignment_notes,
            ra.assigned_at
        FROM report_assignments ra
        JOIN responsible_units ru ON ru.unit_id = ra.unit_id
        WHERE ra.report_id = $1
        ORDER BY ra.assigned_at DESC, ra.assignment_id DESC
    `, [reportId]);

    report.assignments = assignmentsResult.rows;
    return report;
}

// GET /api/reports/assigned
// Query opsional: ?status_id=... &category_id=...
async function getAssignedReports(req, res) {
    try {
        const area = await getTaskArea(req.user);
        if (area.error) {
            return res.status(area.error.status).json({ message: area.error.message });
        }

        const conditions = [];
        const values = [];

        if (area.areaId) {
            values.push(area.areaId);
            conditions.push(`r.area_id = $${values.length}`);
        }

        const statusId = parseId(req.query.status_id);
        if (statusId) {
            values.push(statusId);
            conditions.push(`r.status_id = $${values.length}`);
        }

        const categoryId = parseId(req.query.category_id);
        if (categoryId) {
            values.push(categoryId);
            conditions.push(`r.category_id = $${values.length}`);
        }

        const where = conditions.length ? `WHERE ${conditions.join(' AND ')}` : '';

        const result = await pool.query(
            `${REPORT_SELECT} ${where} ORDER BY r.created_at DESC, r.report_id DESC`,
            values
        );

        return res.status(200).json({
            message: 'Berhasil mengambil laporan wilayah tugas',
            total: result.rowCount,
            reports: result.rows,
        });
    } catch (error) {
        console.error('Gagal mengambil laporan wilayah tugas:', error.message);
        return res.status(500).json({ message: 'Gagal mengambil laporan wilayah tugas.' });
    }
}

// GET /api/reports/assigned/:id
async function getAssignedReportById(req, res) {
    const reportId = parseId(req.params.id);
    if (!reportId) {
        return res.status(400).json({ message: 'ID laporan harus berupa angka positif.' });
    }

    try {
        const area = await getTaskArea(req.user);
        if (area.error) {
            return res.status(area.error.status).json({ message: area.error.message });
        }

        const report = await findReportWithUpdates(reportId);

        if (!report) {
            return res.status(404).json({ message: 'Laporan tidak ditemukan.' });
        }

        if (area.areaId && Number(report.area_id) !== Number(area.areaId)) {
            return res.status(403).json({ message: 'Laporan ini berada di luar wilayah tugasmu.' });
        }

        return res.status(200).json({ report });
    } catch (error) {
        console.error('Gagal mengambil detail laporan:', error.message);
        return res.status(500).json({ message: 'Gagal mengambil detail laporan.' });
    }
}


// GET /api/reports/:id/units
// Mengambil pilihan unit penanggung jawab yang sesuai dengan area laporan.
async function getResponsibleUnitsForReport(req, res) {
    const reportId = parseId(req.params.id);
    if (!reportId) {
        return res.status(400).json({ message: 'ID laporan harus berupa angka positif.' });
    }

    try {
        const area = await getTaskArea(req.user);
        if (area.error) {
            return res.status(area.error.status).json({ message: area.error.message });
        }

        const reportResult = await pool.query(
            'SELECT report_id, area_id FROM reports WHERE report_id = $1',
            [reportId]
        );
        const report = reportResult.rows[0];

        if (!report) {
            return res.status(404).json({ message: 'Laporan tidak ditemukan.' });
        }

        if (area.areaId && Number(report.area_id) !== Number(area.areaId)) {
            return res.status(403).json({ message: 'Laporan ini berada di luar wilayah tugasmu.' });
        }

        const unitsResult = await pool.query(`
            SELECT DISTINCT ru.unit_id, ru.unit_name, ru.description, ru.contact
            FROM responsible_units ru
            JOIN responsible_unit_areas rua ON rua.unit_id = ru.unit_id
            WHERE rua.area_id = $1
            ORDER BY ru.unit_name ASC
        `, [report.area_id]);

        return res.status(200).json({ units: unitsResult.rows });
    } catch (error) {
        console.error('Gagal mengambil unit penanggung jawab:', error.message);
        return res.status(500).json({ message: 'Gagal mengambil unit penanggung jawab.' });
    }
}

// POST /api/reports/:id/assignments
// Body: { unit_id, assignment_notes? }
async function assignReportToUnit(req, res) {
    const reportId = parseId(req.params.id);
    const unitId = parseId(req.body?.unit_id);
    const assignmentNotes = String(req.body?.assignment_notes || '').trim();

    if (!reportId) {
        return res.status(400).json({ message: 'ID laporan harus berupa angka positif.' });
    }
    if (!unitId) {
        return res.status(400).json({ message: 'Pilih unit penanggung jawab yang valid.' });
    }
    if (assignmentNotes.length > 500) {
        return res.status(400).json({ message: 'Catatan penugasan maksimal 500 karakter.' });
    }

    try {
        const area = await getTaskArea(req.user);
        if (area.error) {
            return res.status(area.error.status).json({ message: area.error.message });
        }

        const reportResult = await pool.query(
            'SELECT report_id, area_id FROM reports WHERE report_id = $1',
            [reportId]
        );
        const report = reportResult.rows[0];

        if (!report) {
            return res.status(404).json({ message: 'Laporan tidak ditemukan.' });
        }

        if (area.areaId && Number(report.area_id) !== Number(area.areaId)) {
            return res.status(403).json({ message: 'Laporan ini berada di luar wilayah tugasmu.' });
        }

        const unitResult = await pool.query(`
            SELECT ru.unit_id
            FROM responsible_units ru
            JOIN responsible_unit_areas rua ON rua.unit_id = ru.unit_id
            WHERE ru.unit_id = $1 AND rua.area_id = $2
        `, [unitId, report.area_id]);
        if (!unitResult.rowCount) {
            return res.status(400).json({ message: 'Unit tidak terdaftar pada wilayah laporan ini.' });
        }

        await pool.query(`
            INSERT INTO report_assignments (
                report_id, unit_id, assignment_notes, assigned_at
            )
            VALUES ($1, $2, $3, CURRENT_TIMESTAMP)
            ON CONFLICT (report_id, unit_id)
            DO UPDATE SET
                assignment_notes = EXCLUDED.assignment_notes,
                assigned_at = CURRENT_TIMESTAMP
        `, [reportId, unitId, assignmentNotes || null]);

        const assignmentsResult = await pool.query(`
            SELECT
                ra.assignment_id,
                ra.report_id,
                ra.unit_id,
                ru.unit_name,
                ra.assignment_notes,
                ra.assigned_at
            FROM report_assignments ra
            JOIN responsible_units ru ON ru.unit_id = ra.unit_id
            WHERE ra.report_id = $1
            ORDER BY ra.assigned_at DESC, ra.assignment_id DESC
        `, [reportId]);

        return res.status(200).json({
            message: 'Unit penanggung jawab berhasil disimpan.',
            assignments: assignmentsResult.rows,
        });
    } catch (error) {
        console.error('Gagal menyimpan penugasan laporan:', error.message);
        return res.status(500).json({ message: 'Gagal menyimpan penugasan laporan.' });
    }
}

// PATCH /api/reports/:id/status
// Body: { status_name (atau status_id), notes }
async function updateReportStatus(req, res) {
    const reportId = parseId(req.params.id);
    const uploadedFiles = req.files || [];

    const reject = (status, message) => {
        removeUploadedFiles(uploadedFiles);
        return res.status(status).json({ message });
    };

    if (!reportId) {
        return reject(400, 'ID laporan harus berupa angka positif.');
    }

    const statusName = String(req.body?.status_name || '').trim();
    const statusIdInput = parseId(req.body?.status_id);
    const notes = String(req.body?.notes || '').trim();

    if (!statusName && !statusIdInput) {
        return reject(400, 'Pilih status terbaru laporan.');
    }

    if (notes.length > 1000) {
        return reject(400, 'Catatan penanganan maksimal 1000 karakter.');
    }

    if (uploadedFiles.length > 5) {
        return reject(400, 'Maksimal 5 foto hasil penanganan.');
    }

    const area = await getTaskArea(req.user).catch((error) => ({
        error: { status: 500, message: error.message }
    }));

    if (area.error) {
        return reject(area.error.status, area.error.message);
    }

    let client;
    let transactionStarted = false;
    let committed = false;

    try {
        client = await pool.connect();
        await client.query('BEGIN');
        transactionStarted = true;

        const rejectTransaction = async (status, message) => {
            if (transactionStarted) {
                await client.query('ROLLBACK');
                transactionStarted = false;
            }
            return reject(status, message);
        };

        // Kunci laporan agar pembaruan bersamaan tidak bertabrakan.
        const current = await client.query(`
            SELECT
                r.report_id,
                r.status_id,
                r.area_id,
                s.status_name
            FROM reports r
            JOIN report_statuses s ON s.status_id = r.status_id
            WHERE r.report_id = $1
            FOR UPDATE OF r
        `, [reportId]);

        if (!current.rows.length) {
            return await rejectTransaction(
                404,
                'Laporan tidak ditemukan.'
            );
        }

        const report = current.rows[0];

        if (area.areaId && Number(report.area_id) !== Number(area.areaId)) {
            return await rejectTransaction(
                403,
                'Laporan ini berada di luar wilayah tugasmu.'
            );
        }

        const statusResult = statusIdInput
            ? await client.query(
                'SELECT status_id, status_name FROM report_statuses WHERE status_id = $1',
                [statusIdInput]
            )
            : await client.query(
                'SELECT status_id, status_name FROM report_statuses WHERE LOWER(status_name) = LOWER($1)',
                [statusName]
            );

        const newStatus = statusResult.rows[0];

        if (!newStatus) {
            return await rejectTransaction(
                400,
                'Status laporan tidak dikenal.'
            );
        }

        const isCompleting =
            String(newStatus.status_name).toLowerCase() === 'selesai';

        const wasCompleted =
            String(report.status_name).toLowerCase() === 'selesai';

        if (uploadedFiles.length && !isCompleting) {
            return await rejectTransaction(
                400,
                'Foto hasil penanganan hanya dapat diunggah saat status Selesai.'
            );
        }

        // Saat pertama kali menyelesaikan laporan, wajib ada minimal satu foto.
        if (isCompleting && !wasCompleted && uploadedFiles.length === 0) {
            const existingPhotos = await client.query(`
                SELECT COUNT(*)::int AS total
                FROM report_update_images rui
                JOIN report_updates ru ON ru.update_id = rui.update_id
                WHERE ru.report_id = $1
            `, [reportId]);

            if (Number(existingPhotos.rows[0].total) === 0) {
                return await rejectTransaction(
                    400,
                    'Unggah minimal satu foto hasil penanganan sebelum menyelesaikan laporan.'
                );
            }
        }

        const currentStatusKey = String(report.status_name || '')
            .trim()
            .toLowerCase();

        const requestedStatusKey = String(newStatus.status_name || '')
            .trim()
            .toLowerCase();

        const isRejecting = requestedStatusKey === 'ditolak';

        // Status Ditolak merupakan status akhir.
        if (currentStatusKey === 'ditolak') {
            return await rejectTransaction(
                400,
                'Laporan yang sudah ditolak tidak dapat diperbarui lagi.'
            );
        }

        if (isRejecting) {
            // Penolakan hanya diperbolehkan dari status Menunggu.
            if (currentStatusKey !== 'menunggu') {
                return await rejectTransaction(
                    400,
                    'Laporan hanya dapat ditolak ketika berstatus Menunggu.'
                );
            }

            if (!notes) {
                return await rejectTransaction(
                    400,
                    'Alasan dan keterangan penolakan wajib diisi.'
                );
            }
        } else {
            const statusFlow = [
                'menunggu',
                'diverifikasi',
                'diproses',
                'selesai',
            ];

            const currentIndex = statusFlow.indexOf(currentStatusKey);

            if (currentIndex === -1) {
                return await rejectTransaction(
                    400,
                    'Status laporan saat ini tidak dikenali dalam alur penanganan.'
                );
            }

            const expectedNextStatus = statusFlow[currentIndex + 1];

            const statusChangedCheck =
                Number(newStatus.status_id) !== Number(report.status_id);

            if (statusChangedCheck) {
                if (!expectedNextStatus) {
                    return await rejectTransaction(
                        400,
                        'Laporan sudah berada pada status akhir.'
                    );
                }

                if (requestedStatusKey !== expectedNextStatus) {
                    return await rejectTransaction(
                        400,
                        `Status hanya dapat diubah dari ${report.status_name} ke tahap berikutnya.`
                    );
                }
            } else if (!notes && uploadedFiles.length === 0) {
                return await rejectTransaction(
                    400,
                    'Tidak ada pembaruan. Tambahkan catatan atau foto dokumentasi.'
                );
            }
        }

        const statusChanged =
            Number(newStatus.status_id) !== Number(report.status_id);

        // Perbarui status utama hanya jika status benar-benar berubah.
        if (statusChanged) {
            await client.query(
                'UPDATE reports SET status_id = $1 WHERE report_id = $2',
                [newStatus.status_id, reportId]
            );
        }

        const updateResult = await client.query(`
            INSERT INTO report_updates (
                report_id,
                updated_by,
                old_status_id,
                new_status_id,
                notes
            )
            VALUES ($1, $2, $3, $4, $5)
            RETURNING update_id
        `, [
            reportId,
            req.user.user_id,
            report.status_id,
            newStatus.status_id,
            notes || null
        ]);

        const updateId = updateResult.rows[0].update_id;

        // Simpan seluruh foto sesudah dan hubungkan dengan riwayat ini.
        for (const file of uploadedFiles) {
            const imageUrl = `/uploads/reports/${file.filename}`;

            await client.query(`
                INSERT INTO report_update_images (update_id, image_url)
                VALUES ($1, $2)
            `, [updateId, imageUrl]);
        }

        await client.query('COMMIT');
        transactionStarted = false;
        committed = true;

        const updated = await findReportWithUpdates(reportId);

        return res.status(200).json({
            message: statusChanged
                ? `Status laporan diperbarui menjadi ${newStatus.status_name}.`
                : 'Catatan perkembangan berhasil ditambahkan.',
            report: updated,
        });

    } catch (error) {
        if (transactionStarted && client) {
            await client.query('ROLLBACK').catch(() => {});
        }

        if (!committed) {
            removeUploadedFiles(uploadedFiles);
        }

        console.error('Gagal memperbarui status laporan:', error.message);

        return res.status(500).json({
            message: 'Gagal memperbarui status laporan.'
        });

    } finally {
        if (client) client.release();
    }
}

module.exports = {
    getAssignedReports,
    getAssignedReportById,
    getResponsibleUnitsForReport,
    assignReportToUnit,
    updateReportStatus,
};
