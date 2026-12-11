import { useToast } from '../../components/ToastProvider';

import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  AlertTriangle,
  CheckCircle2,
  ClipboardList,
  Eye,
  Search,
  Trash2,
  X,
} from 'lucide-react';
import CustomSelect from '../../components/CustomSelect';

import { api, formatDate } from '../../api';
import AdminLayout from '../../layouts/AdminLayout';

// Komponen tabel laporan Admin
function AdminReportsTable({
  reports = [],
  emptyMessage = 'Belum terdapat laporan yang tersedia.',
  onDelete,
}) {
  if (!reports.length) {
    return (
      <div className="empty-state">
        <ClipboardList />
        <b>Belum ada laporan</b>
        <span>{emptyMessage}</span>
      </div>
    );
  }

  return (
    <div className="table-wrap admin-table-wrap">
      <table>
        <thead>
          <tr>
            <th>Nomor / Judul</th>
            <th>Kategori</th>
            <th>Area</th>
            <th>Tanggal</th>
            <th>Status</th>
            <th>Aksi</th>
          </tr>
        </thead>

        <tbody>
          {reports.map((report) => {
            const statusKey = (
              report.status_name || 'Diterima'
            ).toLowerCase().replaceAll(' ', '-');

            return (
              <tr key={report.report_id}>
                <td>
                  <b>{report.report_code}</b>
                  <span>{report.title}</span>
                </td>

                <td>{report.category_name}</td>

                <td>
                  {report.village_name}, {report.district_name}
                </td>

                <td>{formatDate(report.created_at)}</td>

                <td>
                  <span className={`status status-${statusKey}`}>
                    {report.status_name || 'Diterima'}
                  </span>
                </td>

                <td>
                  <div className="admin-report-actions">
                    <Link
                      to={`/admin/laporan/${report.report_id}`}
                      className="admin-report-action detail"
                      title="Lihat detail laporan"
                    >
                      <Eye size={14} />
                      Detail
                    </Link>

                    <button
                      type="button"
                      className="admin-report-action delete"
                      onClick={() => onDelete(report)}
                      title="Hapus laporan"
                    >
                      <Trash2 size={14} />
                      Hapus
                    </button>
                  </div>
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}

// Halaman Semua Laporan Admin
export default function AdminReportsPage() {
  const { showToast } = useToast();
  const [reports, setReports] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [searchTerm, setSearchTerm] = useState('');
  const [statusFilter, setStatusFilter] = useState('semua');
  const [categoryFilter, setCategoryFilter] = useState('semua');

  const [selectedReport, setSelectedReport] = useState(null);
  const [deleting, setDeleting] = useState(false);
  const [deleteError, setDeleteError] = useState('');
  const [notice, setNotice] = useState(null);

  useEffect(() => {
    api('/reports')
      .then((data) => {
        setReports(data.reports);
      })
      .catch((err) => {
        setError(err.message || 'Gagal memuat laporan.');
      })
      .finally(() => {
        setLoading(false);
      });
  }, []);

  const handleDeleteReport = async () => {
    if (!selectedReport || deleting) return;

    setDeleting(true);
    setDeleteError('');

    try {
      await api(`/reports/${selectedReport.report_id}`, {
        method: 'DELETE',
      });

      const deletedCode = selectedReport.report_code ||
        `LPM-${String(selectedReport.report_id).padStart(5, '0')}`;

      setReports((current) =>
        current.filter(
          (item) => item.report_id !== selectedReport.report_id
        )
      );

      setSelectedReport(null);
      setNotice({
        type: 'success',
        text: `Laporan ${deletedCode} berhasil dihapus.`,
      });
      setError('');
    } catch (err) {
      setDeleteError(err.message || 'Gagal menghapus laporan.');
    } finally {
      setDeleting(false);
    }
  };

  const statusOptions = [
    ...new Set(
      reports
        .map((report) => String(report.status_name || 'Diterima').trim())
        .filter(Boolean)
    ),
  ].sort((a, b) => a.localeCompare(b, 'id'));

  const categoryOptions = [
    ...new Set(
      reports
        .map((report) => String(report.category_name || '').trim())
        .filter(Boolean)
    ),
  ].sort((a, b) => a.localeCompare(b, 'id'));

  const filteredReports = reports.filter((report) => {
    const query = searchTerm.trim().toLocaleLowerCase('id-ID');

    const status = String(report.status_name || 'Diterima').trim();
    const category = String(report.category_name || '').trim();

    const searchableText = [
      report.report_code,
      report.title,
      report.category_name,
      report.village_name,
      report.district_name,
      report.status_name,
    ]
      .filter(Boolean)
      .join(' ')
      .toLocaleLowerCase('id-ID');

    const matchesSearch = !query || searchableText.includes(query);

    const matchesStatus =
      statusFilter === 'semua' ||
      status.toLocaleLowerCase('id-ID') ===
        statusFilter.toLocaleLowerCase('id-ID');

    const matchesCategory =
      categoryFilter === 'semua' ||
      category.toLocaleLowerCase('id-ID') ===
        categoryFilter.toLocaleLowerCase('id-ID');

    return matchesSearch && matchesStatus && matchesCategory;
  });

  return (
    <AdminLayout
      title="Semua laporan" 
      subtitle="Pantau laporan publik dan area kejadian secara menyeluruh"
    >
      {error && (
        <div className="notice error">
          {error}
        </div>
      )}

      {notice && (
        <div className="admin-report-notice" role="status">
          <CheckCircle2 size={17} />
          <span>{notice.text}</span>
          <button
            type="button"
            onClick={() => setNotice(null)}
            aria-label="Tutup notifikasi"
          >
            <X size={15} />
          </button>
        </div>
      )}

      <div className="panel admin-panel admin-reports-panel admin-filter-panel">

        {/* JUDUL DAN DESKRIPSI */}
        <div className="panel-heading admin-reports-heading">
          <div>
            <h2>Daftar laporan</h2>
            <p>
              Telusuri dan pantau laporan publik dari seluruh wilayah LAPORMAS
            </p>
          </div>
        </div>

        {/* PENCARIAN DAN FILTER */}
        <div className="admin-reports-filters">

          <label className="admin-reports-filter-search">
            <Search size={18} aria-hidden="true" />
            <input
              type="search"
              aria-label="Cari laporan"
              placeholder="Cari nomor laporan, judul, atau area..."
              value={searchTerm}
              onChange={(event) => setSearchTerm(event.target.value)}
            />
          </label>

          <CustomSelect
            className="admin-filter-select admin-reports-filter-select"
            aria-label="Filter status laporan"
            value={statusFilter}
            onChange={(event) => setStatusFilter(event.target.value)}
          >
            <option value="semua">Semua status</option>
            {statusOptions.map((status) => (
              <option value={status} key={status}>
                {status}
              </option>
            ))}
          </CustomSelect>

          <CustomSelect
            className="admin-filter-select admin-reports-filter-select"
            aria-label="Filter kategori laporan"
            value={categoryFilter}
            onChange={(event) => setCategoryFilter(event.target.value)}
          >
            <option value="semua">Semua kategori</option>
            {categoryOptions.map((category) => (
              <option value={category} key={category}>
                {category}
              </option>
            ))}
          </CustomSelect>

        </div>

        {loading ? (
          <div className="screen-loading">
            Memuat laporan...
          </div>
        ) : (
          <>
            <div className="admin-reports-result-count">
              Menampilkan {filteredReports.length} dari {reports.length} laporan
            </div>

            <AdminReportsTable
              reports={filteredReports}
              onDelete={(report) => {
                setDeleteError('');
                setSelectedReport(report);
              }}
              emptyMessage={
                reports.length > 0
                  ? 'Tidak ada laporan yang sesuai dengan pencarian atau filter.'
                  : 'Belum terdapat laporan yang tersedia.'
              }
            />
          </>
        )}
      </div>

      {/* MODAL KONFIRMASI HAPUS LAPORAN */}
      {selectedReport && (
        <div
          className="admin-report-delete-backdrop"
          onMouseDown={(event) => {
            if (
              event.target === event.currentTarget &&
              !deleting
            ) {
              setSelectedReport(null);
              setDeleteError('');
            }
          }}
        >
          <section
            className="admin-report-delete-modal"
            role="dialog"
            aria-modal="true"
            aria-labelledby="admin-report-delete-title"
          >
            <div className="admin-report-delete-heading">
              <span className="admin-report-delete-icon">
                <AlertTriangle size={22} />
              </span>

              <button
                type="button"
                className="admin-report-delete-close"
                onClick={() => {
                  if (!deleting) {
                    setSelectedReport(null);
                    setDeleteError('');
                  }
                }}
                disabled={deleting}
                aria-label="Tutup"
              >
                <X size={18} />
              </button>
            </div>

            <span className="admin-report-delete-eyebrow">
              KONFIRMASI TINDAKAN
            </span>

            <h2 id="admin-report-delete-title">
              Hapus laporan ini?
            </h2>

            <p className="admin-report-delete-description">
              Laporan berikut akan dihapus dari sistem. Tindakan ini
              bersifat permanen dan tidak dapat dibatalkan melalui halaman ini.
            </p>

            <div className="admin-report-delete-preview">
              <span>Nomor laporan</span>
              <b>
                {selectedReport.report_code ||
                  `LPM-${String(selectedReport.report_id).padStart(5, '0')}`}
              </b>

              <span>Judul laporan</span>
              <b>{selectedReport.title || '-'}</b>
            </div>

            {deleteError && (
              <div className="notice error admin-report-delete-error" role="alert">
                <AlertTriangle size={16} />
                <span>{deleteError}</span>
              </div>
            )}

            <div className="admin-report-delete-actions">
              <button
                type="button"
                className="admin-report-delete-cancel"
                onClick={() => {
                  setSelectedReport(null);
                  setDeleteError('');
                }}
                disabled={deleting}
              >
                Batal
              </button>

              <button
                type="button"
                className="admin-report-delete-confirm"
                onClick={handleDeleteReport}
                disabled={deleting}
              >
                <Trash2 size={15} />
                {deleting ? 'Menghapus...' : 'Ya, Hapus Laporan'}
              </button>
            </div>
          </section>
        </div>
      )}

    </AdminLayout>
  );
}
