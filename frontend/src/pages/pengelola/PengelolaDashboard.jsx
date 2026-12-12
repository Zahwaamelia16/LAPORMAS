import { useToast } from '../../components/ToastProvider';

import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  ArrowRight,
  Bell,
  CalendarDays,
  CheckCircle2,
  ClipboardList,
  Clock3,
  MapPin,
  Settings,
  ShieldCheck,
} from 'lucide-react';

import { api, formatDate } from '../../api';
import { useAuth } from '../../auth';
import StaffLayout from '../../layouts/PengelolaLayout';
import { StaffReportsTable } from './PengelolaReports';

function normalizeStatus(value) {
  const status = String(value || '').trim().toLowerCase();

  if (status === 'diterima') return 'menunggu';
  return status;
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

function StatCard({ label, value, tone, icon: Icon }) {
  return (
    <article className={`manager-stat-card manager-stat-${tone}`}>
      <div className="manager-stat-top">
        <span>{label}</span>
        <Icon size={17} />
      </div>
      <strong>{value.toLocaleString('id-ID')}</strong>
    </article>
  );
}

function getActivityText(activity) {
  if (activity.type === 'created') {
    return `Laporan baru ${activity.reportCode} masuk`;
  }

  return `${activity.reportCode} diperbarui menjadi ${activity.status}`;
}

export default function StaffDashboardPage() {
  const { showToast } = useToast();
  const { user } = useAuth();

  const [reports, setReports] = useState([]);
  const [activities, setActivities] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    let active = true;

    async function loadDashboard() {
      try {
        const data = await api('/reports/assigned');
        const reportList = Array.isArray(data.reports) ? data.reports : [];

        if (!active) return;

        setReports(reportList);

        // Ambil riwayat dari beberapa laporan terbaru.
        // Endpoint detail sudah menyediakan report.updates.
        const latestDetails = await Promise.all(
          reportList.slice(0, 5).map(async (report) => {
            try {
              return await api(`/reports/assigned/${report.report_id}`);
            } catch {
              return null;
            }
          })
        );

        if (!active) return;

        const events = [];

        reportList.slice(0, 6).forEach((report) => {
          events.push({
            type: 'created',
            reportCode: report.report_code || `LPM-${report.report_id}`,
            date: report.created_at,
            status: 'Menunggu',
          });
        });

        latestDetails.forEach((detail) => {
          const report = detail?.report;
          if (!report) return;

          (report.updates || []).forEach((update) => {
            events.push({
              type: 'updated',
              reportCode:
                report.report_code || `LPM-${report.report_id}`,
              date: update.updated_at,
              status: update.new_status,
            });
          });
        });

        events.sort(
          (a, b) => new Date(b.date) - new Date(a.date)
        );

        setActivities(events.slice(0, 4));
      } catch (err) {
        if (active) {
          setError(err.message || 'Gagal memuat dashboard pengelola.');
        }
      } finally {
        if (active) setLoading(false);
      }
    }

    loadDashboard();

    return () => {
      active = false;
    };
  }, []);

  const counts = reports.reduce(
    (result, report) => {
      const status = normalizeStatus(report.status_name);

      result.total += 1;

      if (status === 'menunggu') result.menunggu += 1;
      if (status === 'diverifikasi') result.diverifikasi += 1;
      if (status === 'diproses') result.diproses += 1;
      if (status === 'selesai') result.selesai += 1;

      return result;
    },
    {
      total: 0,
      menunggu: 0,
      diverifikasi: 0,
      diproses: 0,
      selesai: 0,
    }
  );

  const pendingReports = reports
    .filter((report) =>
      ['menunggu', 'diterima'].includes(
        normalizeStatus(report.status_name)
      )
    )
    .sort(
      (a, b) => new Date(a.created_at) - new Date(b.created_at)
    );

  const oldestPending = pendingReports[0];

  const categories = Object.values(
    reports.reduce((result, report) => {
      const name = report.category_name || 'Lainnya';
      result[name] = result[name] || { name, count: 0 };
      result[name].count += 1;
      return result;
    }, {})
  ).sort((a, b) => b.count - a.count).slice(0, 4);

  const maxCategoryCount = Math.max(
    1,
    ...categories.map((category) => category.count)
  );

  const taskArea = [
    user?.task_village,
    user?.task_district,
  ].filter(Boolean).join(', ') || 'Area tugas belum ditentukan';

  return (
    <StaffLayout
      title="Dashboard Pengelola"
      subtitle="Kelola laporan warga di area tugasmu: verifikasi, proses, dan tandai selesai."
    >
      <section className="manager-hero">
        <div className="manager-container manager-hero-inner">
          <div className="manager-hero-heading">
            <div>
              <span className="manager-eyebrow">AREA KERJA PENGELOLA</span>
              <h1>Dashboard Pengelola</h1>
              <p>
                Kelola laporan warga di area tugasmu: verifikasi,
                proses, dan tandai selesai.
              </p>
              <span className="manager-hero-location">
                <MapPin size={14} /> {taskArea}
              </span>
            </div>


          </div>

          <div className="manager-hero-stat-row">
            <div className="manager-stat-grid">
              <StatCard label="Total" value={counts.total} tone="total" icon={ClipboardList} />
              <StatCard label="Menunggu" value={counts.menunggu} tone="waiting" icon={Clock3} />
              <StatCard label="Diverifikasi" value={counts.diverifikasi} tone="verified" icon={ShieldCheck} />
              <StatCard label="Diproses" value={counts.diproses} tone="processing" icon={Settings} />
              <StatCard label="Selesai" value={counts.selesai} tone="completed" icon={CheckCircle2} />
            </div>

            <Link
              to="/pengelola/laporan"
              className="manager-primary-button"
            >
              <ClipboardList size={16} />
              Tinjau Laporan Baru
            </Link>
          </div>
        </div>
      </section>

      <div className="manager-container manager-dashboard-content">
        {error && (
          <div className="manager-error" role="alert">
            {error}
          </div>
        )}

        {oldestPending && (
          <section className="manager-pending-alert">
            <div className="manager-alert-icon">
              <Bell size={19} />
            </div>

            <div className="manager-alert-copy">
              <b>{counts.menunggu} laporan menunggu verifikasi</b>
              <span>
                Laporan tertua masuk {relativeTime(oldestPending.created_at)}.
                Periksa kelengkapan bukti dan lokasi sebelum meneruskannya.
              </span>
            </div>

            <Link to="/pengelola/laporan">
              Tinjau sekarang <ArrowRight size={15} />
            </Link>
          </section>
        )}

        <div className="manager-dashboard-grid">
          <section className="manager-panel">
            <div className="manager-panel-heading">
              <div>
                <h2>Ringkasan kategori</h2>
                <p>Laporan masuk di area tugasmu</p>
              </div>
            </div>

            {loading ? (
              <div className="manager-loading">Memuat kategori...</div>
            ) : categories.length ? (
              <div className="manager-category-list">
                {categories.map((category, index) => (
                  <div className="manager-category-row" key={category.name}>
                    <span>{category.name}</span>
                    <div className="manager-category-track">
                      <span
                        className={`manager-category-fill tone-${index + 1}`}
                        style={{
                          width: `${(category.count / maxCategoryCount) * 100}%`,
                        }}
                      />
                    </div>
                    <b>{category.count}</b>
                  </div>
                ))}
              </div>
            ) : (
              <div className="manager-empty-small">Belum ada data kategori.</div>
            )}
          </section>

          <section className="manager-panel">
            <div className="manager-panel-heading">
              <div>
                <h2>Aktivitas terbaru</h2>
                <p>Pembaruan dari area tugasmu</p>
              </div>
            </div>

            {loading ? (
              <div className="manager-loading">Memuat aktivitas...</div>
            ) : activities.length ? (
              <div className="manager-activity-list">
                {activities.map((activity, index) => (
                  <div className="manager-activity-item" key={`${activity.reportCode}-${activity.date}-${index}`}>
                    <span className={`manager-activity-dot tone-${normalizeStatus(activity.status)}`} />
                    <span className="manager-activity-text">
                      {getActivityText(activity)}
                    </span>
                    <time>{relativeTime(activity.date)}</time>
                  </div>
                ))}
              </div>
            ) : (
              <div className="manager-empty-small">Belum ada aktivitas.</div>
            )}
          </section>
        </div>

        <section className="manager-panel manager-dashboard-table-panel">
          <div className="manager-panel-heading">
            <div>
              <h2>Laporan masuk</h2>
              <p>
                Menampilkan {Math.min(reports.length, 6)} dari {reports.length} laporan di area tugasmu
              </p>
            </div>

            <Link to="/pengelola/laporan" className="manager-text-link">
              Lihat semua <ArrowRight size={15} />
            </Link>
          </div>

          {loading ? (
            <div className="manager-loading">Memuat laporan...</div>
          ) : (
            <StaffReportsTable reports={reports.slice(0, 6)} />
          )}
        </section>
      </div>
    </StaffLayout>
  );
}
