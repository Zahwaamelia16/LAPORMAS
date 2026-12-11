import { useToast } from '../../components/ToastProvider';

import CustomSelect from '../../components/CustomSelect';

import { useEffect, useRef, useState } from 'react';
import { useLocation, useNavigate, useParams } from 'react-router-dom';
import {
  ArrowLeft,
  CalendarDays,
  CheckCircle2,
  FileImage,
  FileText,
  ImagePlus,
  MapPin,
  X,
  Tag,
  UserRound,
} from 'lucide-react';

import { api, formatDate, imageUrl } from '../../api';
import AdminLayout from '../../layouts/AdminLayout';
import StaffLayout from '../../layouts/PengelolaLayout';
import { StatusBadge } from './PengelolaReports';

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
  // Fokus otomatis ke form pembaruan jika datang dari tombol aksi.
  const updateSectionRef = useRef(null);
  const [focusUpdateSection, setFocusUpdateSection] = useState(false);
  const Layout = admin ? AdminLayout : StaffLayout;

  const reportImages = Array.isArray(report?.images)
    ? report.images
    : [];

  const reportUpdates = Array.isArray(report?.updates)
    ? report.updates
    : [];

  // Foto sesudah yang sudah tersimpan pada riwayat laporan.
  const existingAfterImages = reportUpdates.flatMap((item) =>
    Array.isArray(item.after_images) ? item.after_images : []
  );

  const isCompleting = String(status || '').toLowerCase() === 'selesai';

  // Menentukan status saat ini dan tahap berikutnya.
  const currentReportStatusIndex = statusOptions.findIndex(
    (item) =>
      item.toLowerCase() ===
      String(report?.status_name || '').toLowerCase()
  );

  const reportLocation =
    report?.location ||
    [
      report?.village_name,
      report?.district_name,
    ].filter(Boolean).join(', ') ||
    'Lokasi belum tersedia';

  const incidentArea =
    [
      report?.village_name,
      report?.district_name,
    ].filter(Boolean).join(', ') ||
    'Area belum tersedia';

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
        const names = (data.statuses || []).map(
          (item) => item.status_name
        );

        if (names.length) {
          setStatusOptions(names);
        }
      })
      .catch(() => {});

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

  // Menyimpan pembaruan penanganan.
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

    setBusy(true);



    try {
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

      if (data?.report) {
        setReport(data.report);
        setStatus(data.report.status_name);
      } else {
        await load();
      }

      setNotes('');
      setAfterPhotos([]);
      showToast(data?.message || 'Status laporan berhasil diperbarui.', 'success');

    } catch (err) {
      showToast(err.message, 'error');

    } finally {
      setBusy(false);
    }
  };

  return (
    <Layout
      title={admin ? 'Detail laporan' : ''}
      subtitle={
        admin
          ? 'Lihat informasi dan riwayat penanganan laporan dari seluruh wilayah.'
          : ''
      }
    >
      {/* =====================================
          TAMPILAN ADMIN - TETAP MENGGUNAKAN
          LAYOUT SEBELUMNYA
         ===================================== */}

      {admin ? (
        <>
          <button
            type="button"
            className="text-link back-inline"
            onClick={() => navigate('/admin/laporan')}
          >
            <ArrowLeft size={15} aria-hidden="true" />
            Kembali ke daftar laporan
          </button>

          {!report ? (
            <div className="screen-loading">
              Memuat laporan...
            </div>
          ) : (
            <div className="admin-report-readonly">

              <section className="panel">
                <div className="detail-status-row">
                  <StatusBadge value={report.status_name} />
                  <span>
                    {report.report_code} | {formatDate(report.created_at)}
                  </span>
                </div>

                <h2>{report.title}</h2>
                <p>
                  {report.description || 'Tidak ada deskripsi laporan.'}
                </p>

                <div className="detail-info-grid">
                  <div>
                    <span>Kategori</span>
                    <b>{report.category_name || '-'}</b>
                  </div>

                  <div>
                    <span>Lokasi</span>
                    <b>{report.location || '-'}</b>
                  </div>

                  <div>
                    <span>Area kejadian</span>
                    <b>
                      {[report.village_name, report.district_name]
                        .filter(Boolean)
                        .join(', ') || '-'}
                    </b>
                  </div>

                  <div>
                    <span>Tanggal laporan</span>
                    <b>{formatDate(report.created_at)}</b>
                  </div>
                </div>

                {reportImages.length > 0 && (
                  <div className="detail-images">
                    {reportImages.map((img, index) => (
                      <img
                        key={img.image_id || index}
                        src={imageUrl(img.image_url)}
                        alt={`Bukti laporan ${index + 1}`}
                      />
                    ))}
                  </div>
                )}
              </section>

              <section className="panel admin-report-readonly-history">
                <h3>Riwayat penanganan</h3>
                <p>
                  Riwayat perubahan status dan catatan dari pengelola.
                </p>

                <div className="timeline compact-timeline">
                  {!reportUpdates.length && (
                    <small>
                      Belum ada pembaruan penanganan.
                    </small>
                  )}

                  {reportUpdates.map((item, index) => (
                    <div className="timeline-item" key={item.update_id || index}>
                      <span className="timeline-dot" />
                      <div>
                        <b>
                              {item.old_status &&
                              String(item.old_status).trim().toLowerCase() ===
                                String(item.new_status).trim().toLowerCase()
                                ? item.notes
                                  ? 'Catatan perkembangan'
                                  : 'Dokumentasi tambahan'
                                : item.new_status}
                            </b>
                        <small>
                          {formatDate(item.updated_at)}
                          {item.updated_by_name
                            ? ` · ${item.updated_by_name}`
                            : ''}
                        </small>
                        {item.notes && <p>{item.notes}</p>}
                      </div>
                    </div>
                  ))}
                </div>
              </section>

            </div>
          )}
        </>
      ) : (
        /* =====================================
           TAMPILAN BARU DETAIL PENGELOLA
           ===================================== */

        <div className="manager-detail-page">

          {/* HEADER HALAMAN */}
          <div className="manager-detail-page-heading">

            <button
              type="button"
              className="manager-detail-back"
              onClick={() => navigate('/pengelola/laporan')}
            >
              <ArrowLeft size={15} />
              Kembali ke daftar laporan
            </button>

            <div>
              <span className="manager-detail-eyebrow">
                PENANGANAN LAPORAN
              </span>

              <h1>Detail Laporan</h1>

              <p>
                Periksa informasi laporan dan pantau perkembangan
                penanganan laporan warga.
              </p>
            </div>

          </div>

          {!report ? (
            error ? null : (
              <div className="manager-detail-loading">
                <span />
                Memuat informasi laporan...
              </div>
            )
          ) : (
            <>
              {/* =================================
                  INFORMASI UTAMA LAPORAN
                 ================================= */}

              <section className="manager-detail-card manager-detail-overview">

                <div className="manager-detail-overview-top">
                  <div className="manager-detail-report-code">
                    <span className="manager-detail-icon">
                      <FileText size={18} />
                    </span>

                    <div>
                      <span>Nomor laporan</span>
                      <b>
                        {report.report_code ||
                          `LPM-${report.report_id}`}
                      </b>
                    </div>
                  </div>

                  <StatusBadge value={report.status_name} />
                </div>

                <div className="manager-detail-title">
                  <span>
                    LAPORAN WARGA
                  </span>

                  <h2>{report.title}</h2>

                  <p>
                    {report.description ||
                      'Tidak ada deskripsi laporan.'}
                  </p>
                </div>

                {/* INFORMASI LAPORAN */}
                <div className="manager-detail-information">

                  <div className="manager-detail-information-item">
                    <span>
                      <Tag size={14} />
                      Kategori
                    </span>
                    <b>
                      {report.category_name || 'Lainnya'}
                    </b>
                  </div>

                  <div className="manager-detail-information-item">
                    <span>
                      <MapPin size={14} />
                      Lokasi
                    </span>
                    <b>{reportLocation}</b>
                  </div>

                  <div className="manager-detail-information-item">
                    <span>
                      <MapPin size={14} />
                      Area kejadian
                    </span>
                    <b>{incidentArea}</b>
                  </div>

                  <div className="manager-detail-information-item">
                    <span>
                      <CalendarDays size={14} />
                      Tanggal laporan
                    </span>
                    <b>{formatDate(report.created_at)}</b>
                  </div>

                  {report.reporter_name && (
                    <div className="manager-detail-information-item">
                      <span>
                        <UserRound size={14} />
                        Pelapor
                      </span>
                      <b>{report.reporter_name}</b>
                    </div>
                  )}

                </div>

                {/* FOTO LAMPIRAN */}
                <div className="manager-detail-gallery">

                  <div className="manager-detail-section-heading">
                    <div>
                      <h3>Bukti Foto Laporan</h3>
                      <p>
                        Dokumentasi kondisi yang dilaporkan warga.
                      </p>
                    </div>

                    <span className="manager-detail-photo-count">
                      <FileImage size={13} />
                      {reportImages.length} foto
                    </span>
                  </div>

                  {reportImages.length > 0 ? (
                    <div className="manager-detail-image-grid">
                      {reportImages.map((img, index) => (
                        <div
                          className="manager-detail-image"
                          key={index}
                        >
                          <img
                            src={imageUrl(img.image_url)}
                            alt={`Bukti laporan ${index + 1}`}
                            loading="lazy"
                          />

                          <span>
                            Foto {index + 1}
                          </span>
                        </div>
                      ))}
                    </div>
                  ) : (
                    <div className="manager-detail-no-image">
                      <FileImage size={22} />
                      <span>Belum ada foto lampiran.</span>
                    </div>
                  )}

                </div>
              </section>

              {/* =================================
                  PEMBARUAN DAN RIWAYAT
                 ================================= */}

              <div className="manager-detail-bottom-grid">

                {/* FORM PEMBARUAN */}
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
                  <label className="manager-detail-field">
                    Status terbaru

                    <CustomSelect
                      value={status}
                      onChange={(e) => {
                        const nextStatus = e.target.value;
                        setStatus(nextStatus);

                        if (String(nextStatus).toLowerCase() !== 'selesai') {
                          setAfterPhotos([]);
                        }
                      }}
                    >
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

                  <label className="manager-detail-field">
                    Catatan penanganan

                    <textarea
                      rows={5}
                      maxLength={1000}
                      value={notes}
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
                              showToast('Format foto harus JPG, PNG, atau WEBP dengan ukuran maksimal 5 MB per foto.', 'error');
                            }

                            if (afterPhotos.length + valid.length > 5) {
                              showToast('Maksimal 5 foto hasil penanganan.', 'error');
                            }

                            if (
                              valid.length === selected.length &&
                              afterPhotos.length + valid.length <= 5
                            ) {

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
                    disabled={busy}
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
                    Pastikan status dan catatan penanganan sudah sesuai
                    sebelum menyimpan.
                  </p>

                </section>

                {/* RIWAYAT PENANGANAN */}
                <section className="manager-detail-card manager-detail-history">

                  <div className="manager-detail-card-heading">
                    <span className="manager-detail-heading-icon">
                      <CalendarDays size={17} />
                    </span>

                    <div>
                      <h3>Riwayat Penanganan</h3>
                      <p>
                        Catatan perkembangan laporan dari waktu ke waktu.
                      </p>
                    </div>
                  </div>

                  {!reportUpdates.length ? (
                    <div className="manager-detail-history-empty">
                      <CalendarDays size={25} />
                      <b>Belum ada riwayat penanganan</b>
                      <span>
                        Riwayat akan muncul setelah pengelola
                        menyimpan pembaruan laporan.
                      </span>
                    </div>
                  ) : (
                    <div className="manager-detail-timeline">
                      {reportUpdates.map((item, index) => (
                        <div
                          className="manager-detail-timeline-item"
                          key={index}
                        >
                          <span className="manager-detail-timeline-dot" />

                          <div className="manager-detail-timeline-content">
                            <b>
                              {item.old_status &&
                              String(item.old_status).trim().toLowerCase() ===
                                String(item.new_status).trim().toLowerCase()
                                ? item.notes
                                  ? 'Catatan perkembangan'
                                  : 'Dokumentasi tambahan'
                                : item.new_status}
                            </b>

                            <small>
                              {formatDate(item.updated_at)}
                              {item.updated_by_name
                                ? ` · ${item.updated_by_name}`
                                : ''}
                            </small>

                            {item.notes && (
                              <p>{item.notes}</p>
                            )}
                          </div>
                        </div>
                      ))}
                    </div>
                  )}

                </section>

              </div>
            </>
          )}
        </div>
      )}
    </Layout>
  );
}
