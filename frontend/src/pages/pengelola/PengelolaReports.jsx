import { useToast } from '../../components/ToastProvider';
import CustomSelect from '../../components/CustomSelect';

import { useEffect, useMemo, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  ArrowRight,
  CalendarDays,
  Clock3,
  ClipboardList,
  Eye,
  FileImage,
  FileText,
  MapPin,
  Search,
  UserRound,
  X,
  XCircle,
  AlertTriangle,
  Check,
  ChevronDown,
} from 'lucide-react';

import { api, formatDate, imageUrl } from '../../api';
import StaffLayout from '../../layouts/PengelolaLayout';

const REJECTION_REASONS = [
  'Laporan duplikat',
  'Lokasi tidak sesuai',
  'Informasi tidak lengkap atau tidak jelas',
  'Di luar cakupan LAPORMAS',
  'Kategori laporan tidak sesuai',
  'Lainnya',
];

function normalizeStatus(value) {
  const status = String(value || '').trim().toLowerCase();

  if (status === 'diterima') return 'menunggu';
  return status;
}

function canonicalStatus(value) {
  const key = normalizeStatus(value);

  if (key === 'menunggu') return 'Menunggu';
  if (key === 'diverifikasi') return 'Diverifikasi';
  if (key === 'diproses') return 'Diproses';
  if (key === 'selesai') return 'Selesai';
  if (key === 'ditolak') return 'Ditolak';

  return value || 'Menunggu';
}

function getStatusClass(value) {
  return normalizeStatus(value).replaceAll(' ', '-');
}

function relativeTime(value) {
  if (!value) return 'Tanggal tidak tersedia';

  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return 'Tanggal tidak tersedia';

  const days = Math.floor((Date.now() - date.getTime()) / 86400000);

  if (days <= 0) return 'Hari ini';
  if (days === 1) return '1 hari lalu';
  return `${days} hari lalu`;
}

function getActionLabel(status) {
  const key = normalizeStatus(status);

  if (key === 'menunggu') return 'Verifikasi';
  if (key === 'diverifikasi') return 'Mulai proses';
  if (key === 'diproses') return 'Selesaikan laporan';

  return 'Lihat detail';
}

// Status tujuan ketika tombol tindakan utama pada card diklik.
function getActionStatus(status) {
  const key = normalizeStatus(status);

  if (key === 'menunggu') return 'Diverifikasi';
  if (key === 'diverifikasi') return 'Diproses';
  if (key === 'diproses') return 'Selesai';

  return null;
}

// Badge status laporan
export function StatusBadge({ value }) {
  const label = canonicalStatus(value);

  return (
    <span className={`manager-status manager-status-${getStatusClass(label)}`}>
      {label}
    </span>
  );
}

// Tombol aksi tabel mengikuti status laporan.
function ManagerTableAction({ report }) {
  const status = canonicalStatus(report.status_name);
  const targetStatus = getActionStatus(status);

  return (
    <Link
      to={`/pengelola/laporan/${report.report_id}`}
      state={targetStatus ? { targetStatus } : undefined}
      className={
        targetStatus
          ? 'manager-action-primary'
          : 'manager-action-outline'
      }
    >
      {getActionLabel(status)}
    </Link>
  );
}

// Tabel ringkas untuk bagian Dashboard Pengelola
export function StaffReportsTable({ reports = [] }) {
  if (!reports.length) {
    return (
      <div className="manager-empty-state">
        <FileText size={28} />
        <b>Belum ada laporan di wilayah tugas</b>
        <span>
          Laporan baru akan muncul setelah warga mengirim laporan pada area ini.
        </span>
      </div>
    );
  }

  return (
    <div className="manager-table-wrap">
      <table className="manager-table">
        <thead>
          <tr>
            <th>No. Laporan</th>
            <th>Laporan</th>
            <th>Lokasi</th>
            <th>Tanggal</th>
            <th>Status</th>
            <th>Aksi</th>
          </tr>
        </thead>

        <tbody>
          {reports.map((report) => (
            <tr key={report.report_id}>
              <td>
                <b className="manager-table-code">
                  {report.report_code || `LPM-${report.report_id}`}
                </b>
              </td>

              <td>
                <div className="manager-table-report">
                  <b>{report.title}</b>
                  <span>{report.category_name || 'Lainnya'}</span>
                </div>
              </td>

              <td>
                {report.village_name || report.location || '—'}
              </td>

              <td>{formatDate(report.created_at)}</td>

              <td>
                <StatusBadge value={report.status_name} />
              </td>

              <td>
                <ManagerTableAction report={report} />
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

// Kartu laporan untuk halaman Laporan Masuk
function ManagerReportCard({ report, onReject }) {
  const images = Array.isArray(report.images) ? report.images : [];
  const firstImage = images[0]?.image_url;
  const status = canonicalStatus(report.status_name);
  const targetStatus = getActionStatus(status);

  const location = [
    report.village_name,
    report.district_name,
  ].filter(Boolean).join(', ') || report.location || 'Lokasi tidak tersedia';

  return (
    <article className="manager-report-card">
      <div className="manager-report-image">
        {firstImage ? (
          <img
            src={imageUrl(firstImage)}
            alt={`Bukti laporan ${report.title}`}
          />
        ) : (
          <div className="manager-report-no-image">
            <FileImage size={30} />
            <span>Foto belum tersedia</span>
          </div>
        )}

        {images.length > 0 && (
          <span className="manager-image-count">
            <FileImage size={13} />
            {images.length} foto lampiran
          </span>
        )}
      </div>

      <div className="manager-report-body">
        <div className="manager-report-heading">
          <div className="manager-report-identity">
            <span className="manager-report-category-icon">
              <FileText size={16} />
            </span>

            <div>
              <b>{report.category_name || 'Lainnya'}</b>
              <span>{report.report_code || `LPM-${report.report_id}`}</span>
            </div>
          </div>

          <div className="manager-report-status-area">
            <span className="manager-report-age">
              <Clock3 size={12} />
              Masuk {relativeTime(report.created_at)}
            </span>
            <StatusBadge value={status} />
          </div>
        </div>

        <h2>{report.title}</h2>

        <p className="manager-report-description">
          {report.description || 'Tidak ada deskripsi laporan.'}
        </p>

        <div className="manager-reporter-info">
          <span>
            <UserRound size={13} />
            Pelapor: {report.reporter_name || 'Warga LAPORMAS'}
          </span>
          <small>
            <Eye size={12} />
            Hanya terlihat oleh pengelola
          </small>
        </div>

        <div className="manager-report-footer">
          <div className="manager-report-meta">
            <span>
              <MapPin size={13} />
              {location}
            </span>

            <span>
              <CalendarDays size={13} />
              {formatDate(report.created_at)}
            </span>

            <span>
              <FileImage size={13} />
              {images.length} foto lampiran
            </span>
          </div>

          <div className="manager-report-actions">
            {targetStatus && (
              <Link
                to={`/pengelola/laporan/${report.report_id}`}
                state={{ targetStatus }}
                className="manager-action-primary"
              >
                {getActionLabel(status)}
              </Link>
            )}

            {status === 'Menunggu' && (
              <button
                type="button"
                className="manager-action-reject"
                onClick={() => onReject(report)}
              >
                <XCircle size={13} />
                Tolak
              </button>
            )}

            <Link
              to={`/pengelola/laporan/${report.report_id}`}
              className="manager-action-outline"
              aria-label={`Lihat detail ${report.report_code}`}
            >
              Lihat detail
            </Link>
          </div>
        </div>
      </div>
    </article>
  );
}

// Halaman Laporan Masuk Pengelola
export default function StaffReportsPage() {
  const { showToast } = useToast();
  const [reports, setReports] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const [search, setSearch] = useState('');
  const [activeStatus, setActiveStatus] = useState('Semua');
  const [categoryFilter, setCategoryFilter] = useState('');
  const [villageFilter, setVillageFilter] = useState('');
  const [sortOrder, setSortOrder] = useState('terbaru');
  const [visibleCount, setVisibleCount] = useState(4);

  const [rejectingReport, setRejectingReport] = useState(null);
  const [rejectReason, setRejectReason] = useState('');
  const [rejectDropdownOpen, setRejectDropdownOpen] = useState(false);
  const rejectDropdownRef = useRef(null);

  // Tutup dropdown ketika klik di luar atau menekan Escape.
  useEffect(() => {
    if (!rejectDropdownOpen) return undefined;

    const handleOutsideClick = (event) => {
      if (!rejectDropdownRef.current?.contains(event.target)) {
        setRejectDropdownOpen(false);
      }
    };

    const handleEscape = (event) => {
      if (event.key === 'Escape') {
        setRejectDropdownOpen(false);
        rejectDropdownRef.current
          ?.querySelector('.manager-reject-select-trigger')
          ?.focus();
      }
    };

    document.addEventListener('mousedown', handleOutsideClick);
    document.addEventListener('touchstart', handleOutsideClick);
    document.addEventListener('keydown', handleEscape);

    return () => {
      document.removeEventListener('mousedown', handleOutsideClick);
      document.removeEventListener('touchstart', handleOutsideClick);
      document.removeEventListener('keydown', handleEscape);
    };
  }, [rejectDropdownOpen]);
  const [rejectDetails, setRejectDetails] = useState('');
  const [rejectBusy, setRejectBusy] = useState(false);

  useEffect(() => {
    let active = true;

    api('/reports/assigned')
      .then((data) => {
        if (active) {
          setReports(Array.isArray(data.reports) ? data.reports : []);
        }
      })
      .catch((err) => {
        if (active) {
          setError(err.message || 'Gagal memuat laporan area tugas.');
        }
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, []);

  const categories = useMemo(
    () => [...new Set(reports.map((r) => r.category_name).filter(Boolean))].sort(),
    [reports]
  );

  const villages = useMemo(
    () => [...new Set(reports.map((r) => r.village_name).filter(Boolean))].sort(),
    [reports]
  );

  const counts = useMemo(() => {
    return reports.reduce(
      (result, report) => {
        const status = normalizeStatus(report.status_name);

        result.Semua += 1;
        if (status === 'menunggu') result.Menunggu += 1;
        if (status === 'diverifikasi') result.Diverifikasi += 1;
        if (status === 'diproses') result.Diproses += 1;
        if (status === 'selesai') result.Selesai += 1;
        if (status === 'ditolak') result.Ditolak += 1;

        return result;
      },
      {
        Semua: 0,
        Menunggu: 0,
        Diverifikasi: 0,
        Diproses: 0,
        Selesai: 0,
        Ditolak: 0,
      }
    );
  }, [reports]);

  const filteredReports = useMemo(() => {
    const keyword = search.trim().toLowerCase();

    const result = reports.filter((report) => {
      const matchesStatus =
        activeStatus === 'Semua' ||
        normalizeStatus(report.status_name) === normalizeStatus(activeStatus);

      const matchesCategory =
        !categoryFilter || report.category_name === categoryFilter;

      const matchesVillage =
        !villageFilter || report.village_name === villageFilter;

      const matchesSearch =
        !keyword ||
        [
          report.report_code,
          report.title,
          report.description,
          report.location,
          report.village_name,
          report.category_name,
          report.reporter_name,
        ].some((value) =>
          String(value || '').toLowerCase().includes(keyword)
        );

      return (
        matchesStatus &&
        matchesCategory &&
        matchesVillage &&
        matchesSearch
      );
    });

    return result.sort((a, b) => {
      const aFinal = ['selesai', 'ditolak'].includes(
        normalizeStatus(a.status_name)
      );
      const bFinal = ['selesai', 'ditolak'].includes(
        normalizeStatus(b.status_name)
      );

      // Laporan dengan status akhir ditempatkan paling bawah.
      if (aFinal !== bFinal) {
        return aFinal ? 1 : -1;
      }

      // Urutkan berdasarkan tanggal sesuai pilihan pengguna.
      const difference =
        new Date(b.created_at) - new Date(a.created_at);

      return sortOrder === 'terlama' ? -difference : difference;
    });
  }, [
    reports,
    search,
    activeStatus,
    categoryFilter,
    villageFilter,
    sortOrder,
  ]);

  const visibleReports = filteredReports.slice(0, visibleCount);

  const updateFilter = (setter, value) => {
    setter(value);
    setVisibleCount(4);
  };

  const openRejectModal = (report) => {
    setRejectingReport(report);
    setRejectReason('');
    setRejectDetails('');
    setRejectDropdownOpen(false);
  };

  const closeRejectModal = () => {
    if (rejectBusy) return;
    setRejectingReport(null);
    setRejectReason('');
    setRejectDetails('');
    setRejectDropdownOpen(false);
  };

  const submitRejection = async () => {
    if (!rejectingReport || !rejectReason || !rejectDetails.trim()) {
      showToast('Pilih alasan dan isi keterangan penolakan terlebih dahulu.', 'error');
      return;
    }

    const notes =
      `Alasan penolakan: ${rejectReason}\n` +
      `Keterangan: ${rejectDetails.trim()}`;

    setRejectBusy(true);

    try {
      const data = await api(
        `/reports/${rejectingReport.report_id}/status`,
        {
          method: 'PATCH',
          body: {
            status_name: 'Ditolak',
            notes,
          },
        }
      );

      setReports((current) =>
        current.map((item) =>
          Number(item.report_id) === Number(rejectingReport.report_id)
            ? (data.report || { ...item, status_name: 'Ditolak' })
            : item
        )
      );

      setRejectingReport(null);
      setRejectReason('');
      setRejectDetails('');

      showToast(
        data?.message || 'Laporan berhasil ditolak.',
        'success'
      );
    } catch (err) {
      showToast(err.message || 'Gagal menolak laporan.', 'error');
    } finally {
      setRejectBusy(false);
    }
  };

  return (
    <StaffLayout
      title="Laporan Masuk"
      subtitle="Periksa, verifikasi, dan tangani laporan warga yang masuk ke area tugasmu."
    >
      <section className="manager-listing-hero">
        <div className="manager-container">
          <span className="manager-eyebrow">PENANGANAN LAPORAN</span>
          <h1>Laporan Masuk</h1>
          <p>
            Periksa, verifikasi, dan tangani laporan warga
            yang masuk ke area tugasmu.
          </p>
        </div>
      </section>

      <div className="manager-container manager-reports-content">
        <div className="manager-filter-toolbar">
          <label className="manager-search">
            <Search size={16} />
            <input
              type="search"
              value={search}
              onChange={(e) => updateFilter(setSearch, e.target.value)}
              placeholder="Cari judul, lokasi, atau nomor laporan"
              aria-label="Cari laporan"
            />
          </label>

          <CustomSelect
            className="manager-filter-select"
            value={categoryFilter}
            onChange={(e) => updateFilter(setCategoryFilter, e.target.value)}
            aria-label="Filter kategori"
          >
            <option value="">Semua kategori</option>
            {categories.map((category) => (
              <option key={category} value={category}>{category}</option>
            ))}
          </CustomSelect>

          <CustomSelect
            className="manager-filter-select"
            value={villageFilter}
            onChange={(e) => updateFilter(setVillageFilter, e.target.value)}
            aria-label="Filter desa atau kelurahan"
          >
            <option value="">Semua desa/kelurahan</option>
            {villages.map((village) => (
              <option key={village} value={village}>{village}</option>
            ))}
          </CustomSelect>

          <CustomSelect
            className="manager-filter-select manager-sort-select"
            value={sortOrder}
            onChange={(e) => updateFilter(setSortOrder, e.target.value)}
            aria-label="Urutkan laporan"
          >
            <option value="terbaru">Terbaru</option>
            <option value="terlama">Terlama</option>
          </CustomSelect>
        </div>

        <div className="manager-status-tabs">
          {Object.entries(counts).map(([status, count]) => (
            <button
              type="button"
              key={status}
              className={activeStatus === status ? 'active' : ''}
              onClick={() => updateFilter(setActiveStatus, status)}
            >
              {status} <span>{count}</span>
            </button>
          ))}
        </div>

        <div className="manager-results-heading">
          <b>
            Menampilkan {visibleReports.length} dari {filteredReports.length} laporan
          </b>
          {activeStatus !== 'Semua' && (
            <span>yang berstatus {activeStatus.toLowerCase()}</span>
          )}
        </div>

        {loading ? (
          <div className="manager-loading">Memuat laporan area tugas...</div>
        ) : error ? (
          <div className="manager-error" role="alert">{error}</div>
        ) : visibleReports.length ? (
          <div className="manager-report-list">
            {visibleReports.map((report) => (
              <ManagerReportCard
                key={report.report_id}
                report={report}
                onReject={openRejectModal}
              />
            ))}
          </div>
        ) : (
          <div className="manager-empty-state">
            <ClipboardList size={30} />
            <b>Tidak ada laporan ditemukan</b>
            <span>
              Coba ubah kata kunci pencarian atau filter yang digunakan.
            </span>
          </div>
        )}

        {!loading && !error && visibleCount < filteredReports.length && (
          <div className="manager-load-more">
            <button
              type="button"
              onClick={() => setVisibleCount((current) => current + 4)}
            >
              Muat lebih banyak <ArrowRight size={15} />
            </button>
          </div>
        )}
      </div>

      {rejectingReport && (
        <div
          className="manager-reject-backdrop"
          role="presentation"
          onMouseDown={(event) => {
            if (
              event.target === event.currentTarget &&
              !rejectBusy
            ) {
              closeRejectModal();
            }
          }}
        >
          <section
            className="manager-reject-dialog"
            role="dialog"
            aria-modal="true"
            aria-labelledby="manager-reject-title"
          >
            <div className="manager-reject-heading">
              <span className="manager-reject-icon">
                <AlertTriangle size={21} />
              </span>

              <div>
                <h2 id="manager-reject-title">Tolak laporan?</h2>
                <p>
                  Laporan {rejectingReport.report_code} akan ditandai
                  sebagai Ditolak.
                </p>
              </div>

              <button
                type="button"
                className="manager-reject-close"
                onClick={closeRejectModal}
                disabled={rejectBusy}
                aria-label="Tutup modal"
              >
                <X size={18} />
              </button>
            </div>

            <div className="manager-reject-report-info">
              <b>{rejectingReport.title}</b>
              <span>
                Pelapor: {rejectingReport.reporter_name || 'Warga LAPORMAS'}
              </span>
            </div>

            <div className="manager-reject-field">
              <span>Alasan penolakan <em>Wajib diisi</em></span>

              <div
                className="manager-reject-select-wrap"
                ref={rejectDropdownRef}
              >
                <button
                  type="button"
                  className="manager-reject-select-trigger"
                  onClick={() =>
                    setRejectDropdownOpen((current) => !current)
                  }
                  disabled={rejectBusy}
                  aria-label="Pilih alasan penolakan"
                  aria-haspopup="listbox"
                  aria-expanded={rejectDropdownOpen}
                >
                  <span className={!rejectReason ? 'is-placeholder' : ''}>
                    {rejectReason || 'Pilih alasan penolakan'}
                  </span>

                  <ChevronDown
                    size={16}
                    className={rejectDropdownOpen ? 'is-open' : ''}
                  />
                </button>

                {rejectDropdownOpen && (
                  <div
                    className="manager-reject-select-menu"
                    role="listbox"
                    aria-label="Daftar alasan penolakan"
                  >
                    {REJECTION_REASONS.map((reason) => (
                      <button
                        type="button"
                        key={reason}
                        role="option"
                        aria-selected={rejectReason === reason}
                        className={`manager-reject-select-option ${
                          rejectReason === reason ? 'selected' : ''
                        }`}
                        disabled={rejectBusy}
                        onClick={() => {
                          setRejectReason(reason);
                          setRejectDropdownOpen(false);
                        }}
                      >
                        <span>{reason}</span>
                        {rejectReason === reason && <Check size={15} />}
                      </button>
                    ))}
                  </div>
                )}
              </div>
            </div>

            <label className="manager-reject-field">
              <span>Keterangan untuk warga <em>Wajib diisi</em></span>
              <textarea
                rows={4}
                maxLength={800}
                value={rejectDetails}
                onChange={(event) => setRejectDetails(event.target.value)}
                disabled={rejectBusy}
                placeholder="Jelaskan alasan penolakan dengan bahasa yang sopan dan mudah dipahami warga..."
              />
              <small>{rejectDetails.length}/800 karakter</small>
            </label>

            <div className="manager-reject-note">
              Warga dapat melihat alasan dan keterangan ini pada detail
              laporan. Laporan yang ditolak tidak dapat diproses kembali.
            </div>

            <div className="manager-reject-actions">
              <button
                type="button"
                className="manager-reject-cancel"
                onClick={closeRejectModal}
                disabled={rejectBusy}
              >
                Batal
              </button>

              <button
                type="button"
                className="manager-reject-submit"
                onClick={submitRejection}
                disabled={
                  rejectBusy ||
                  !rejectReason ||
                  !rejectDetails.trim()
                }
              >
                {rejectBusy ? 'Menyimpan...' : 'Tolak Laporan'}
              </button>
            </div>
          </section>
        </div>
      )}
    </StaffLayout>
  );
}
