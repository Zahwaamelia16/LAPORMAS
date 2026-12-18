import { useToast } from '../../components/ToastProvider';

import CustomSelect from '../../components/CustomSelect';

import { useEffect, useRef, useState } from 'react';
import { useLocation, useNavigate, useParams } from 'react-router-dom';
import {
  ArrowLeft,
  Building2,
  CheckCircle2,
  FileImage,
  FileText,
  ImagePlus,
  X,
} from 'lucide-react';

import { api } from '../../api';
import {
  ReportDetailHero,
  ReportDetailOverview,
  ReportDetailTimeline,
} from '../../components/ReportDetailView';
import AdminLayout from '../../layouts/AdminLayout';
import StaffLayout from '../../layouts/PengelolaLayout';

const DEFAULT_STATUS_OPTIONS = [
  'Menunggu',
  'Diverifikasi',
  'Diproses',
  'Selesai',
];

export default function StaffReportDetailPage({ admin = false }) {
  const { showToast } = useToast();
  const { id } = useParams();
  const navigate = useNavigate();
  const location = useLocation();
  const targetStatus = location.state?.targetStatus;

  const [report, setReport] = useState(null);
  const [error, setError] = useState('');
  const [status, setStatus] = useState('');
  const [notes, setNotes] = useState('');
  const [afterPhotos, setAfterPhotos] = useState([]);
  const [busy, setBusy] = useState(false);
  const [statusOptions, setStatusOptions] = useState(
    DEFAULT_STATUS_OPTIONS
  );
  const [responsibleUnits, setResponsibleUnits] = useState([]);
  const [selectedUnitId, setSelectedUnitId] = useState('');
  // Fokus otomatis ke form pembaruan jika datang dari tombol aksi.
  const updateSectionRef = useRef(null);
  const [focusUpdateSection, setFocusUpdateSection] = useState(false);

  const reportUpdates = Array.isArray(report?.updates)
    ? report.updates
    : [];

  // Foto sesudah yang sudah tersimpan pada riwayat laporan.
  const existingAfterImages = reportUpdates.flatMap((item) =>
    Array.isArray(item.after_images) ? item.after_images : []
  );

  const isCompleting = String(status || '').toLowerCase() === 'selesai';

  const showAssignment = [
    'diverifikasi',
    'diproses',
    'selesai',
  ].includes(String(status || '').toLowerCase());
  const isRejected =
    String(report?.status_name || '').toLowerCase() === 'ditolak';

  // Menentukan status saat ini dan tahap berikutnya.
  const currentReportStatusIndex = statusOptions.findIndex(
    (item) =>
      item.toLowerCase() ===
      String(report?.status_name || '').toLowerCase()
  );

  // Memuat informasi laporan dan riwayat penanganan.
  const load = () =>
    api(`/reports/assigned/${id}`)
      .then((data) => {
        setReport(data.report);

        const validTarget = DEFAULT_STATUS_OPTIONS.find(
          (item) =>
            item.toLowerCase() ===
            String(targetStatus || '').toLowerCase()
        );

        setStatus(validTarget || data.report.status_name);

        // Hapus state setelah digunakan agar tidak diterapkan ulang.
        if (validTarget) {
          setFocusUpdateSection(true);

          navigate(location.pathname, {
            replace: true,
            state: null,
          });
        }
      })
      .catch((err) => {
        setError(err.message || 'Gagal memuat laporan.');
        showToast(err.message || 'Gagal memuat laporan.', 'error');
      });

  useEffect(() => {
    load();

    api('/statuses')
      .then((data) => {
        const names = (data.statuses || [])
          .map((item) => item.status_name)
          .filter(
            (name) => String(name || '').toLowerCase() !== 'ditolak'
          );

        if (names.length) {
          setStatusOptions(names);
        }
      })
      .catch(() => {});

    api(`/reports/${id}/units`)
      .then((data) => {
        setResponsibleUnits(Array.isArray(data.units) ? data.units : []);
      })
      .catch((err) => {
        setResponsibleUnits([]);
        showToast(err.message || 'Gagal memuat unit penanggung jawab.', 'error');
      });

  }, [id]);

  // Scroll otomatis menuju form pembaruan ketika datang dari tombol aksi.
  useEffect(() => {
    if (!report || !focusUpdateSection) return;

    const frame = requestAnimationFrame(() => {
      updateSectionRef.current?.scrollIntoView({
        behavior: 'smooth',
        block: 'center',
      });
    });

    return () => cancelAnimationFrame(frame);
  }, [report, focusUpdateSection]);

  // Menyimpan penugasan unit dan pembaruan penanganan.
  const save = async () => {
    if (!notes.trim()) {
      showToast('Catatan penanganan wajib diisi sebelum menyimpan pembaruan.', 'error');
      return;
    }

    const firstCompletion =
      isCompleting &&
      String(report?.status_name || '').toLowerCase() !== 'selesai';

    if (
      firstCompletion &&
      existingAfterImages.length === 0 &&
      afterPhotos.length === 0
    ) {
      showToast('Unggah minimal satu foto hasil penanganan sebelum menyelesaikan laporan.', 'error');
      return;
    }

    const hasAssignedUnit =
      Array.isArray(report?.assignments) &&
      report.assignments.length > 0;

    const shouldAssign = showAssignment && Boolean(selectedUnitId);

    if (
      showAssignment &&
      responsibleUnits.length > 0 &&
      !shouldAssign &&
      !hasAssignedUnit
    ) {
      showToast('Pilih unit penanggung jawab terlebih dahulu.', 'error');
      return;
    }

    setBusy(true);

    let assignmentSaved = false;
    let savedAssignments = null;

    try {
      // Simpan penugasan jika pengelola memilih unit.
      if (shouldAssign) {
        const assignmentData = await api(`/reports/${id}/assignments`, {
          method: 'POST',
          body: {
            unit_id: Number(selectedUnitId),
          },
        });

        assignmentSaved = true;
        savedAssignments = Array.isArray(assignmentData.assignments)
          ? assignmentData.assignments
          : (report.assignments || []);

        setSelectedUnitId('');

        setReport((previous) => ({
          ...previous,
          assignments: savedAssignments,
        }));
      }

      // Simpan pembaruan status dan catatan.
      const formData = new FormData();
      formData.append('status_name', status);
      formData.append('notes', notes);

      if (isCompleting) {
        afterPhotos.forEach((file) => {
          formData.append('after_photos', file);
        });
      }

      const data = await api(`/reports/${id}/status`, {
        method: 'PATCH',
        body: formData,
      });

      const updatedReport = data?.report
        ? { ...data.report }
        : { ...report, status_name: status };

      if (savedAssignments !== null) {
        updatedReport.assignments = savedAssignments;
      }

      setReport(updatedReport);
      setStatus(updatedReport.status_name || status);
      setNotes('');
      setAfterPhotos([]);

      showToast(
        shouldAssign
          ? 'Status dan unit penanggung jawab berhasil diperbarui.'
          : data?.message || 'Status laporan berhasil diperbarui.',
        'success'
      );

    } catch (err) {
      const message = assignmentSaved
        ? `Unit berhasil ditugaskan, tetapi pembaruan status gagal: ${err.message || 'Terjadi kesalahan.'}`
        : err.message || 'Gagal menyimpan pembaruan laporan.';

      showToast(message, 'error');

    } finally {
      setBusy(false);
    }
  };

  const goBack = () =>
    navigate(admin ? '/admin/laporan' : '/pengelola/laporan');

  const reporterInfo = [
    { label: 'Pelapor', value: report?.reporter_name },
  ];


  // ADMIN: master design detail laporan dengan sidebar admin.
  if (admin) {
    return (
      <AdminLayout
        title=""
        subtitle=""
        hideHero
        contentClassName="admin-detail-content"
      >
        {error && !report ? (
          <main className="container section">
            <div className="public-detail-photo-empty">
              <span>{error}</span>
            </div>
          </main>
        ) : !report ? (
          <div className="screen-loading">
            Memuat detail laporan...
          </div>
        ) : (
          <>
            <ReportDetailHero
              eyebrow="DETAIL LAPORAN"
              title={report.title || 'Detail Laporan'}
              report={report}
              onBack={goBack}
              backLabel="Kembali ke daftar laporan"
            />

            <main className="container section report-detail-main public-detail-layout">

              <ReportDetailOverview report={report} />

              <ReportDetailTimeline
                report={report}
                extraInfo={reporterInfo}
                showNotes
                showUpdater
                description="Pantau perkembangan penanganan laporan dari seluruh wilayah."
              />

            </main>
          </>
        )}
      </AdminLayout>
    );
  }

  // PENGELOLA: menggunakan master design yang sama dengan warga.
  return (
    <StaffLayout title="" subtitle="">

      {error && !report ? (
        <main className="container section">
          <div className="public-detail-photo-empty">
            <span>{error}</span>
          </div>
        </main>
      ) : !report ? (
        <div className="screen-loading">
          Memuat detail laporan...
        </div>
      ) : (
        <>
          <ReportDetailHero
            eyebrow="DETAIL LAPORAN"
            title={report.title || 'Detail Laporan'}
            report={report}
            onBack={goBack}
            backLabel="Kembali ke daftar laporan"
          />

          <main className="container section report-detail-main public-detail-layout">

            {/* KOLOM KIRI */}
            <ReportDetailOverview report={report}>

              {/* FORM PEMBARUAN KHUSUS PENGELOLA */}
              <section
                ref={updateSectionRef}
                className={`manager-detail-card manager-detail-form ${
                  focusUpdateSection ? 'manager-detail-form-focus' : ''
                }`}
              >
                <div className="manager-detail-card-heading">
                  <span className="manager-detail-heading-icon">
                    <FileText size={17} />
                  </span>

                  <div>
                    <h3>Perbarui Penanganan</h3>
                    <p>
                      Catat perkembangan dan perubahan status laporan.
                    </p>
                  </div>
                </div>

                {isRejected && (
                  <div className="manager-detail-rejected-notice">
                    <b>Laporan sudah ditolak</b>
                    <span>
                      Status ini merupakan status akhir. Laporan tidak
                      dapat diperbarui atau diproses kembali.
                    </span>
                  </div>
                )}

                <label className="manager-detail-field">
                  Status terbaru

                  <CustomSelect
                    value={status}
                    disabled={isRejected}
                    onChange={(e) => {
                      const nextStatus = e.target.value;
                      setStatus(nextStatus);

                      if (String(nextStatus).toLowerCase() !== 'selesai') {
                        setAfterPhotos([]);
                      }

                      if (
                        !['diverifikasi', 'diproses', 'selesai'].includes(
                          String(nextStatus).toLowerCase()
                        )
                      ) {
                        setSelectedUnitId('');
                      }
                    }}
                  >
                    {isRejected && (
                      <option value="Ditolak">Ditolak</option>
                    )}

                    {statusOptions.map((item, index) => {
                      const isCurrentStatus =
                        index === currentReportStatusIndex;

                      const isNextStatus =
                        currentReportStatusIndex >= 0 &&
                        index === currentReportStatusIndex + 1;

                      return (
                        <option
                          key={item}
                          value={item}
                          disabled={!isCurrentStatus && !isNextStatus}
                        >
                          {isCurrentStatus
                            ? `${item} (catatan saja)`
                            : item}
                        </option>
                      );
                    })}
                  </CustomSelect>
                </label>

                {/* PENUGASAN UNIT DI DALAM FORM PEMBARUAN */}
                {showAssignment && (
                  <div className="manager-detail-inline-assignment">
                    <div className="manager-detail-inline-assignment-heading">
                      <b>Penugasan Unit Penanggung Jawab</b>
                      <p>
                        Pilih unit yang bertanggung jawab menangani laporan ini.
                        Unit yang ditugaskan dapat dilihat oleh warga.
                      </p>
                    </div>

                    {Array.isArray(report.assignments) &&
                    report.assignments.length > 0 ? (
                      <div className="manager-detail-assignment-empty">
                        <CheckCircle2
                          size={15}
                          style={{ display: 'inline', verticalAlign: 'middle', marginRight: 6 }}
                        />
                        Unit penanggung jawab sudah ditetapkan. Pemilihan unit
                        tidak perlu dilakukan lagi.
                      </div>
                    ) : responsibleUnits.length > 0 ? (
                      <label className="manager-detail-field">
                        Pilih unit penanggung jawab

                        <CustomSelect
                          value={selectedUnitId}
                          disabled={busy || isRejected}
                          onChange={(event) =>
                            setSelectedUnitId(event.target.value)
                          }
                        >
                          <option value="">Pilih unit</option>

                          {responsibleUnits.map((unit) => (
                            <option
                              key={unit.unit_id}
                              value={unit.unit_id}
                            >
                              {unit.unit_name}
                            </option>
                          ))}
                        </CustomSelect>
                      </label>
                    ) : (
                      <div className="manager-detail-assignment-empty manager-detail-assignment-warning">
                        Belum ada unit penanggung jawab yang terdaftar
                        untuk wilayah laporan ini. Hubungi admin untuk
                        menyiapkan data unit terlebih dahulu.
                      </div>
                    )}

                    <div className="manager-detail-assignment-current">
                      <b>Unit yang sudah ditugaskan</b>

                      {Array.isArray(report.assignments) &&
                      report.assignments.length > 0 ? (
                        <div className="manager-detail-assignment-list">
                          {report.assignments.map((item) => (
                            <div
                              className="manager-detail-assignment-item"
                              key={item.assignment_id}
                            >
                              <div className="manager-detail-assignment-item-main">
                                <strong>{item.unit_name}</strong>
                              </div>

                              <small>
                                {item.assigned_at
                                  ? new Date(item.assigned_at).toLocaleDateString(
                                      'id-ID',
                                      {
                                        day: 'numeric',
                                        month: 'short',
                                        year: 'numeric',
                                      }
                                    )
                                  : 'Tanggal tidak tersedia'}
                              </small>
                            </div>
                          ))}
                        </div>
                      ) : (
                        <p className="manager-detail-assignment-empty">
                          Belum ada unit yang ditugaskan untuk laporan ini.
                        </p>
                      )}
                    </div>

                    <p className="manager-detail-form-hint">
                      Penugasan unit akan disimpan bersamaan dengan pembaruan
                      laporan.
                    </p>
                  </div>
                )}

                <label className="manager-detail-field">
                  Catatan penanganan

                  <textarea
                    rows={5}
                    maxLength={1000}
                    value={notes}
                    disabled={isRejected}
                    onChange={(e) => setNotes(e.target.value)}
                    placeholder="Tuliskan hasil verifikasi atau perkembangan penanganan laporan..."
                  />

                  <span className="manager-detail-character-count">
                    {notes.length}/1000 karakter
                  </span>
                </label>

                {isCompleting && (
                  <div className="manager-detail-photo-upload">
                    <div className="manager-detail-photo-upload-heading">
                      <b>Foto hasil penanganan</b>
                      <small>
                        Unggah dokumentasi kondisi setelah masalah ditangani.
                      </small>
                    </div>

                    <label className="manager-detail-upload-box">
                      <input
                        type="file"
                        accept="image/jpeg,image/png,image/webp"
                        multiple
                        disabled={busy}
                        onChange={(event) => {
                          const selected = Array.from(
                            event.target.files || []
                          );

                          const allowedTypes = [
                            'image/jpeg',
                            'image/png',
                            'image/webp',
                          ];

                          const valid = selected.filter(
                            (file) =>
                              allowedTypes.includes(file.type) &&
                              file.size <= 5 * 1024 * 1024
                          );

                          if (valid.length !== selected.length) {
                            showToast(
                              'Format foto harus JPG, PNG, atau WEBP dengan ukuran maksimal 5 MB per foto.',
                              'error'
                            );
                          }

                          if (afterPhotos.length + valid.length > 5) {
                            showToast(
                              'Maksimal 5 foto hasil penanganan.',
                              'error'
                            );
                          }

                          setAfterPhotos((previous) =>
                            [...previous, ...valid].slice(0, 5)
                          );

                          event.target.value = '';
                        }}
                      />

                      <ImagePlus size={23} />
                      <b>Pilih foto sesudah</b>
                      <small>JPG, PNG, WEBP · Maksimal 5 foto</small>
                    </label>

                    {afterPhotos.length > 0 && (
                      <div className="manager-detail-selected-photos">
                        {afterPhotos.map((file, index) => (
                          <div
                            className="manager-detail-selected-photo"
                            key={`${file.name}-${file.lastModified}-${index}`}
                          >
                            <FileImage size={15} />
                            <span title={file.name}>{file.name}</span>

                            <button
                              type="button"
                              disabled={busy}
                              aria-label={`Hapus ${file.name}`}
                              onClick={() => {
                                setAfterPhotos((previous) =>
                                  previous.filter((_, i) => i !== index)
                                );
                              }}
                            >
                              <X size={14} />
                            </button>
                          </div>
                        ))}
                      </div>
                    )}

                    {existingAfterImages.length > 0 && (
                      <small className="manager-detail-existing-photos">
                        {existingAfterImages.length} foto hasil penanganan
                        sudah tersimpan pada riwayat laporan.
                      </small>
                    )}
                  </div>
                )}

                <button
                  type="button"
                  className="manager-detail-save"
                  disabled={busy || isRejected}
                  onClick={save}
                >
                  {busy ? (
                    'Menyimpan...'
                  ) : (
                    <>
                      <CheckCircle2 size={16} />
                      Simpan Pembaruan
                    </>
                  )}
                </button>

                <p className="manager-detail-form-hint">
                  {isRejected
                    ? 'Laporan yang sudah ditolak tidak dapat diperbarui lagi.'
                    : 'Pastikan status dan catatan penanganan sudah sesuai sebelum menyimpan.'}
                </p>
              </section>

            </ReportDetailOverview>

            {/* KOLOM KANAN */}
            <ReportDetailTimeline
              report={report}
              extraInfo={reporterInfo}
              showNotes
              showUpdater
              description="Catatan perkembangan laporan dari waktu ke waktu."
            />

          </main>
        </>
      )}

      </StaffLayout>
  );

}
