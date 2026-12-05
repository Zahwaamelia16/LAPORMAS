
import CustomSelect from '../../components/CustomSelect';

import { useEffect, useRef, useState } from 'react';
import { useLocation, useNavigate, useParams } from 'react-router-dom';
import {
  AlertTriangle,
  ArrowLeft,
  CalendarDays,
  CheckCircle2,
  FileImage,
  FileText,
  MapPin,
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
  const { id } = useParams();
  const navigate = useNavigate();
  const location = useLocation();
  const targetStatus = location.state?.targetStatus;

  const [report, setReport] = useState(null);
  const [error, setError] = useState('');
  const [status, setStatus] = useState('');
  const [notes, setNotes] = useState('');
  const [busy, setBusy] = useState(false);
  const [success, setSuccess] = useState('');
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
      .catch((err) => setError(err.message));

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
      setError(
        'Catatan penanganan wajib diisi sebelum menyimpan pembaruan.'
      );
      setSuccess('');
      return;
    }

    setBusy(true);
    setError('');
    setSuccess('');

    try {
      const data = await api(`/reports/${id}/status`, {
        method: 'PATCH',
        body: {
          status_name: status,
          notes,
        },
      });

      if (data?.report) {
        setReport(data.report);
        setStatus(data.report.status_name);
      } else {
        await load();
      }

      setNotes('');
      setSuccess(
        data?.message || 'Status laporan berhasil diperbarui.'
      );

    } catch (err) {
      setError(err.message);

    } finally {
      setBusy(false);
    }
  };

  return (
    <Layout
      title={admin ? 'Kelola laporan' : ''}
      subtitle={
        admin
          ? 'Tinjau laporan dan perbarui status penanganan lintas wilayah.'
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
            className="text-link back-inline"
            onClick={() => navigate('/admin/laporan')}
          >
            <ArrowLeft size={15} aria-hidden="true" />
            Kembali ke daftar laporan
          </button>

          {error && (
            <div className="notice error" role="status">
              <AlertTriangle size={18} />
              <span>{error}</span>
            </div>
          )}

          {!report ? (
            <div className="screen-loading">
              Memuat laporan...
            </div>
          ) : (
            <div className="detail-work-grid">
              <section className="panel">
                <div className="detail-status-row">
                  <StatusBadge value={report.status_name} />
                  <span>
                    {report.report_code} · {formatDate(report.created_at)}
                  </span>
                </div>

                <h2>{report.title}</h2>
                <p>{report.description}</p>

                <div className="detail-info-grid">
                  <div>
                    <span>Kategori</span>
                    <b>{report.category_name}</b>
                  </div>

                  <div>
                    <span>Lokasi</span>
                    <b>{report.location}</b>
                  </div>

                  <div>
                    <span>Area kejadian</span>
                    <b>
                      {report.village_name}, {report.district_name}
                    </b>
                  </div>
                </div>

                {reportImages.length > 0 && (
                  <div className="detail-images">
                    {reportImages.map((img, index) => (
                      <img
                        key={index}
                        src={imageUrl(img.image_url)}
                        alt={`Bukti ${index + 1}`}
                      />
                    ))}
                  </div>
                )}
              </section>

              <aside className="panel update-panel">
                <h3>Perbarui penanganan</h3>

                {success && (
                  <div className="notice success" role="status">
                    <CheckCircle2 size={18} />
                    <span>{success}</span>
                  </div>
                )}

                <label>
                  Status terbaru
                  <CustomSelect
                    value={status}
                    onChange={(e) => setStatus(e.target.value)}
                  >
                    {statusOptions.map((item) => (
                      <option key={item}>{item}</option>
                    ))}
                  </CustomSelect>
                </label>

                <label>
                  Catatan penanganan
                  <textarea
                    rows="5"
                    maxLength={1000}
                    value={notes}
                    onChange={(e) => setNotes(e.target.value)}
                    placeholder="Tuliskan hasil verifikasi atau perkembangan..."
                  />
                </label>

                <button
                  className="btn btn-primary btn-block"
                  disabled={busy}
                  onClick={save}
                >
                  {busy ? 'Menyimpan...' : 'Simpan pembaruan'}
                </button>

                <div className="timeline compact-timeline">
                  <b>Riwayat penanganan</b>

                  {!reportUpdates.length && (
                    <small>
                      Belum ada pembaruan. Laporan masih berstatus awal.
                    </small>
                  )}

                  {reportUpdates.map((item, index) => (
                    <div className="timeline-item" key={index}>
                      <span className="timeline-dot" />
                      <div>
                        <b>{item.new_status}</b>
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
              </aside>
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
            error ? (
              <div className="manager-detail-notice error" role="alert">
                <AlertTriangle size={17} />
                <span>{error}</span>
              </div>
            ) : (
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

                  {success && (
                    <div
                      className="manager-detail-notice success"
                      role="status"
                    >
                      <CheckCircle2 size={17} />
                      <span>{success}</span>
                    </div>
                  )}
                  {error && (
                    <div className="manager-detail-notice error" role="alert">
                      <AlertTriangle size={17} />
                      <span>{error}</span>
                    </div>
                  )}
                  <label className="manager-detail-field">
                    Status terbaru

                    <CustomSelect
                      value={status}
                      onChange={(e) => setStatus(e.target.value)}
                    >
                      {statusOptions.map((item) => (
                        <option key={item} value={item}>
                          {item}
                        </option>
                      ))}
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
                            <b>{item.new_status}</b>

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
