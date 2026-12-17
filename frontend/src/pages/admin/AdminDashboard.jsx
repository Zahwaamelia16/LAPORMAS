import { useToast } from '../../components/ToastProvider';

import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';

import {
  ArrowRight,
  AlertTriangle,
  BadgeCheck,
  ClipboardList,
  Clock3,
  Settings,
  CheckCircle2,
  Eye,
  ShieldCheck,
  Users,
  BarChart3,
  PieChart,
} from 'lucide-react';

import { api, formatDate, imageUrl } from '../../api';
import AdminLayout from '../../layouts/AdminLayout';
import AdminActionModal from '../../components/AdminActionModal';

// Notifikasi
function Notice({ children }) {
  if (!children) return null;

  return (
    <div className="notice error" role="status">
      <AlertTriangle size={18} />
      <span>{children}</span>
    </div>
  );
}

// Kartu statistik
function StatCard({ label, value, icon: Icon }) {
  return (
    <div className="stat-card admin-stat-card">
      <div className="stat-card-icon">
        <Icon size={20} />
      </div>
      <span>{label}</span>
      <strong>{value}</strong>
    </div>
  );
}

// Tabel laporan terbaru
function AdminRecentReports({ reports = [] }) {
  if (!reports.length) {
    return (
      <div className="empty-state compact">
        <ClipboardList />
        <b>Belum ada laporan</b>
        <span>Laporan akan muncul setelah tersedia</span>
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
            <th></th>
          </tr>
        </thead>

        <tbody>
          {reports.map((report) => (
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
                <span className={`status status-${(report.status_name || 'diterima').toLowerCase().replaceAll(' ', '-')}`}>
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
                </div>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}


function AdminReportTrendChart({ data = [] }) {
  const [activePointIndex, setActivePointIndex] = useState(null);

  const width = 900;
  const height = 300;

  const left = 48;
  const right = 22;
  const top = 27;
  const bottom = 43;

  const plotWidth = width - left - right;
  const plotHeight = height - top - bottom;
  const plotBottom = height - bottom;

  const values = data.map((item) => Number(item.total) || 0);

  const total = values.reduce((sum, value) => sum + value, 0);
  const peak = Math.max(0, ...values);

  const average = data.length
    ? (total / data.length).toFixed(1)
    : '0';

  // Berikan ruang di atas titik tertinggi agar grafik tidak menempel.
  const maxY = Math.max(5, Math.ceil(peak / 5) * 5);

  const points = data.map((item, index) => {
    const x = data.length <= 1
      ? left + plotWidth / 2
      : left + (index / (data.length - 1)) * plotWidth;

    const y = plotBottom - (
      (Number(item.total) || 0) / maxY
    ) * plotHeight;

    return { x, y, item };
  });

  const linePoints = points
    .map((point) => `${point.x},${point.y}`)
    .join(' ');

  const areaPath = points.length
    ? `M ${points[0].x} ${plotBottom}
       L ${points.map((point) => `${point.x} ${point.y}`).join(' L ')}
       L ${points[points.length - 1].x} ${plotBottom} Z`
    : '';

  // Batasi label tanggal agar sumbu X tetap mudah dibaca.
  const labelCount = Math.min(6, data.length);

  const labelIndexes = Array.from(
    { length: labelCount },
    (_, index) => Math.round(
      index * (data.length - 1) /
      Math.max(labelCount - 1, 1)
    )
  );

  const activePoint =
    activePointIndex !== null
      ? points[activePointIndex]
      : null;

  // Posisi tooltip dijaga agar tetap di dalam area grafik.
  const tooltipWidth = 164;
  const tooltipHeight = 57;

  const tooltipX = activePoint
    ? Math.max(
        left,
        Math.min(
          activePoint.x - tooltipWidth / 2,
          width - right - tooltipWidth
        )
      )
    : 0;

  const tooltipBelow = activePoint
    ? activePoint.y < top + tooltipHeight + 24
    : false;

  const tooltipY = activePoint
    ? (
        tooltipBelow
          ? Math.min(
              plotBottom - tooltipHeight - 4,
              activePoint.y + 19
            )
          : activePoint.y - tooltipHeight - 19
      )
    : 0;

  const tooltipPointerX = activePoint
    ? Math.max(
        tooltipX + 13,
        Math.min(activePoint.x, tooltipX + tooltipWidth - 13)
      )
    : 0;

  return (
    <div className="admin-chart-content">

      {/* Ringkasan periode */}
      <div className="admin-chart-metrics">
        <div>
          <span>Total laporan</span>
          <strong>{total.toLocaleString('id-ID')}</strong>
        </div>

        <div>
          <span>Rata-rata per periode</span>
          <strong>{average}</strong>
        </div>

        <div>
          <span>Laporan tertinggi</span>
          <strong>{peak.toLocaleString('id-ID')}</strong>
        </div>
      </div>

      {data.length === 0 ? (
        <div className="empty-state compact">
          <BarChart3 />
          <b>Belum ada data grafik</b>
          <span>Data akan muncul setelah tersedia</span>
        </div>
      ) : (
        <div className="admin-chart-svg-wrap">
          <svg
            viewBox={`0 0 ${width} ${height}`}
            role="group"
            aria-label="Grafik tren jumlah laporan. Arahkan kursor atau fokuskan titik untuk melihat detail."
            className="admin-chart-svg"
            onMouseLeave={() => setActivePointIndex(null)}
          >
            <defs>
              <linearGradient
                id="admin-chart-gradient"
                x1="0"
                y1="0"
                x2="0"
                y2="1"
              >
                <stop
                  offset="0%"
                  stopColor="#23834D"
                  stopOpacity=".20"
                />
                <stop
                  offset="85%"
                  stopColor="#23834D"
                  stopOpacity=".025"
                />
                <stop
                  offset="100%"
                  stopColor="#23834D"
                  stopOpacity="0"
                />
              </linearGradient>
            </defs>

            {/* Garis bantu dan angka sumbu Y */}
            {Array.from({ length: 6 }, (_, index) => {
              const y = top + (index / 5) * plotHeight;
              const value = Math.round(maxY * (1 - index / 5));

              return (
                <g key={index}>
                  <line
                    x1={left}
                    y1={y}
                    x2={width - right}
                    y2={y}
                    stroke="#EAF0EB"
                    strokeWidth="1"
                    strokeDasharray="4 6"
                  />

                  <text
                    x={left - 13}
                    y={y + 4}
                    textAnchor="end"
                    fontSize="11"
                    fill="#91A096"
                  >
                    {value}
                  </text>
                </g>
              );
            })}

            {/* Area gradasi */}
            <path
              d={areaPath}
              fill="url(#admin-chart-gradient)"
            />

            {/* Garis vertikal saat titik dipilih */}
            {activePoint && (
              <line
                x1={activePoint.x}
                y1={top}
                x2={activePoint.x}
                y2={plotBottom}
                stroke="#75A987"
                strokeWidth="1.5"
                strokeDasharray="4 5"
                opacity=".8"
                pointerEvents="none"
              />
            )}

            {/* Garis tren */}
            <polyline
              points={linePoints}
              fill="none"
              stroke="#23834D"
              strokeWidth="3.5"
              strokeLinecap="round"
              strokeLinejoin="round"
            />

            {/* Titik interaktif */}
            {points.map((point, index) => {
              const isActive = activePointIndex === index;
              const pointTotal = Number(point.item.total) || 0;

              return (
                <g key={index}>
                  {/* Area transparan untuk memudahkan hover */}
                  <circle
                    className="admin-chart-point-hit"
                    cx={point.x}
                    cy={point.y}
                    r="11"
                    fill="transparent"
                    role="button"
                    tabIndex="0"
                    aria-label={`${point.item.label}: ${pointTotal} laporan`}
                    onMouseEnter={() => setActivePointIndex(index)}
                    onFocus={() => setActivePointIndex(index)}
                    onBlur={() => setActivePointIndex(null)}
                    onKeyDown={(event) => {
                      if (event.key === 'Enter' || event.key === ' ') {
                        event.preventDefault();
                        setActivePointIndex(index);
                      }
                    }}
                  />

                  {/* Lingkaran data */}
                  <circle
                    cx={point.x}
                    cy={point.y}
                    r={isActive ? 6 : 3.2}
                    fill={isActive ? '#23834D' : '#FFFFFF'}
                    stroke="#23834D"
                    strokeWidth={isActive ? 3 : 2}
                    pointerEvents="none"
                    className="admin-chart-point-marker"
                  />
                </g>
              );
            })}

            {/* Label tanggal sumbu X */}
            {labelIndexes.map((index) => {
              const point = points[index];

              return (
                <text
                  key={index}
                  x={point.x}
                  y={height - 12}
                  textAnchor={
                    index === 0
                      ? 'start'
                      : index === labelIndexes[labelIndexes.length - 1]
                        ? 'end'
                        : 'middle'
                  }
                  fontSize="11"
                  fill="#819087"
                >
                  {point.item.label}
                </text>
              );
            })}

            {/* Tooltip informasi titik */}
            {activePoint && (
              <g
                className="admin-chart-tooltip"
                pointerEvents="none"
              >
                {tooltipBelow ? (
                  <path
                    d={`M ${tooltipPointerX - 6} ${tooltipY}
                        L ${tooltipPointerX} ${tooltipY - 8}
                        L ${tooltipPointerX + 6} ${tooltipY} Z`}
                    fill="#143B2A"
                  />
                ) : (
                  <path
                    d={`M ${tooltipPointerX - 6} ${tooltipY + tooltipHeight}
                        L ${tooltipPointerX} ${tooltipY + tooltipHeight + 8}
                        L ${tooltipPointerX + 6} ${tooltipY + tooltipHeight} Z`}
                    fill="#143B2A"
                  />
                )}

                <rect
                  x={tooltipX}
                  y={tooltipY}
                  width={tooltipWidth}
                  height={tooltipHeight}
                  rx="9"
                  fill="#143B2A"
                />

                <text
                  x={tooltipX + 13}
                  y={tooltipY + 21}
                  fill="#BBD6C2"
                  fontSize="10"
                  fontWeight="600"
                >
                  {activePoint.item.label}
                </text>

                <text
                  x={tooltipX + 13}
                  y={tooltipY + 42}
                  fill="#FFFFFF"
                  fontSize="14"
                  fontWeight="800"
                >
                  {Number(activePoint.item.total) || 0} laporan
                </text>
              </g>
            )}
          </svg>
        </div>
      )}
    </div>
  );
}

// Diagram distribusi status laporan berdasarkan data aktual.
function AdminReportStatusDonut({ reports = [] }) {
  const statusDefinitions = [
    { key: 'menunggu', label: 'Menunggu', color: '#D5A344' },
    { key: 'diverifikasi', label: 'Diverifikasi', color: '#8066A8' },
    { key: 'diproses', label: 'Diproses', color: '#4B8ABF' },
    { key: 'selesai', label: 'Selesai', color: '#3F9562' },
    { key: 'ditolak', label: 'Ditolak', color: '#D96B63' },
  ];

  const counts = Object.fromEntries(
    statusDefinitions.map((item) => [item.key, 0])
  );

  reports.forEach((report) => {
    const value = String(report.status_name || '')
      .trim()
      .toLowerCase();

    let key = null;

    if (
      value.includes('menunggu') ||
      value === 'diterima' ||
      value === 'pending' ||
      value === 'received'
    ) {
      key = 'menunggu';
    } else if (value.includes('diverifikasi')) {
      key = 'diverifikasi';
    } else if (value.includes('proses')) {
      key = 'diproses';
    } else if (value.includes('selesai')) {
      key = 'selesai';
    } else if (
      value.includes('ditolak') ||
      value.includes('rejected')
    ) {
      key = 'ditolak';
    }

    // Hanya hitung status yang termasuk dalam lima kategori utama.
    if (key) {
      counts[key] += 1;
    }
  });

  const total = Object.values(counts).reduce(
    (sum, count) => sum + count,
    0
  );
  const radius = 61;
  const circumference = 2 * Math.PI * radius;

  let offset = 0;

  const segments = statusDefinitions.map((item) => {
    const count = counts[item.key];
    const length = total > 0
      ? (count / total) * circumference
      : 0;

    const segment = {
      ...item,
      count,
      percentage: total > 0
        ? (count / total) * 100
        : 0,
      length,
      offset,
    };

    offset += length;
    return segment;
  });

  return (
    <div className="admin-donut-layout">
      <div className="admin-donut-chart">
        <svg
          viewBox="0 0 180 180"
          role="img"
          aria-label="Diagram distribusi status seluruh laporan"
        >
          <circle
            cx="90"
            cy="90"
            r={radius}
            fill="none"
            stroke="#EDF2EE"
            strokeWidth="17"
          />

          {total > 0 && segments.map((item) => (
            item.count > 0 && (
              <circle
                key={item.key}
                cx="90"
                cy="90"
                r={radius}
                fill="none"
                stroke={item.color}
                strokeWidth="17"
                strokeDasharray={`${item.length} ${circumference - item.length}`}
                strokeDashoffset={-item.offset}
                transform="rotate(-90 90 90)"
              >
                <title>
                  {item.label}: {item.count} laporan
                </title>
              </circle>
            )
          ))}
        </svg>

        <div className="admin-donut-center">
          <strong>{total.toLocaleString('id-ID')}</strong>
          <span>Total laporan</span>
        </div>
      </div>

      <div className="admin-donut-legend">
        {segments.map((item) => (
          <div className="admin-donut-legend-item" key={item.key}>
            <span
              className="admin-donut-dot"
              style={{ backgroundColor: item.color }}
            />

            <span className="admin-donut-label">
              {item.label}
            </span>

            <span className="admin-donut-value">
              <b>{item.count.toLocaleString('id-ID')}</b>
              <small>{item.percentage.toFixed(0)}%</small>
            </span>
          </div>
        ))}
      </div>
    </div>
  );
}

// Dashboard Admin
export default function AdminDashboardPage() {
  const { showToast } = useToast();
  const [summary, setSummary] = useState(null);
  const [requests, setRequests] = useState([]);
  const [reports, setReports] = useState([]);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(true);
  const [trendPeriod, setTrendPeriod] = useState('month');
  const [trend, setTrend] = useState([]);
  const [trendLoading, setTrendLoading] = useState(true);
  const [trendError, setTrendError] = useState('');
  const [actionModal, setActionModal] = useState(null);
  const [actionBusy, setActionBusy] = useState(false);

  const reload = () => {
    return Promise.all([
      api('/admin/summary'),
      api('/admin/staff-requests?status=pending'),
      api('/admin/reports'),
    ])
    .then(([summaryData, requestData, reportData]) => {
      setSummary(summaryData.summary || {});
      setRequests(requestData.requests || []);
      setReports(reportData.reports || []);
      setError('');
    })
      .catch((requestError) => {
        setError(requestError.message);
      })
      .finally(() => {
        setLoading(false);
      });
  };

  useEffect(() => {
    reload();
  }, []);

useEffect(() => {
  let active = true;

  setTrendLoading(true);
  setTrendError('');

  api(`/admin/report-trends?period=${trendPeriod}`)
    .then((data) => {
      if (active) {
        setTrend(data.trend || []);
      }
    })
    .catch((err) => {
      if (active) {
        setTrendError(err.message);
      }
    })
    .finally(() => {
      if (active) {
        setTrendLoading(false);
      }
    });

  return () => {
    active = false;
  };
}, [trendPeriod]);

  // Membuka modal konfirmasi persetujuan atau penolakan.
  const decide = (id, decision) => {
    setError('');
    setActionModal({ id, decision });
  };

  // Mengirim keputusan setelah admin mengonfirmasi melalui modal.
  const confirmDecision = async (note) => {
    if (!actionModal) return;

    const { id, decision } = actionModal;

    const finalNote = note || (
      decision === 'rejected'
        ? 'Pengajuan belum memenuhi persyaratan.'
        : 'Bukti penugasan telah diverifikasi.'
    );

    setActionBusy(true);
    setError('');

    try {
      await api(`/admin/staff-requests/${id}`, {
        method: 'PATCH',
        body: {
          decision,
          admin_note: finalNote,
        },
      });

      setActionModal(null);
      await reload();

      showToast(
        decision === 'approved'
          ? 'Pengajuan pengelola berhasil disetujui.'
          : 'Pengajuan pengelola berhasil ditolak.',
        'success'
      );
    } catch (requestError) {
      setActionModal(null);
      setError(requestError.message || 'Gagal memproses pengajuan.');
      showToast(
        requestError.message || 'Gagal memproses pengajuan.',
        'error'
      );
    } finally {
      setActionBusy(false);
    }
  };

  return (
    <AdminLayout
      title="Dashboard admin"
      subtitle="Pantau keseluruhan laporan dan verifikasi akun pengelola"
    >
      {error && <Notice>{error}</Notice>}

      {loading ? (
        <div className="screen-loading">
          Memuat data...
        </div>
      ) : (
        <>
          {/* Statistik */}
          <div className="stat-cards admin-stat-cards">
            <StatCard
              label="Total laporan"
              value={summary?.total || 0}
              icon={ClipboardList}
            />

            <StatCard
              label="Laporan diterima"
              value={summary?.received || 0}
              icon={Clock3}
            />

            <StatCard
              label="Sedang diproses"
              value={summary?.processing || 0}
              icon={Settings}
            />

            <StatCard
              label="Selesai"
              value={summary?.completed || 0}
              icon={CheckCircle2}
            />

            <StatCard
              label="Pengajuan pengelola"
              value={summary?.pending_staff || 0}
              icon={ShieldCheck}
            />

            <StatCard
              label="Warga terdaftar"
              value={summary?.citizens || 0}
              icon={Users}
            />
          </div>

          {/* ANALITIK LAPORAN */}
          <div className="admin-analytics-grid">

            {/* GRAFIK TREN LAPORAN */}
            <section className="panel admin-panel admin-trend-panel">
              <div className="panel-heading admin-trend-heading">
                <div>
                  <h2>
                    <BarChart3 size={19} />
                    Tren laporan
                  </h2>

                  <p>
                    Perkembangan jumlah laporan yang masuk ke LAPORMAS
                  </p>
                </div>

                <div className="admin-chart-filters">
                  {[
                    { value: 'week', label: '7 Hari' },
                    { value: 'month', label: '30 Hari' },
                    { value: 'year', label: '12 Bulan' },
                  ].map((item) => (
                    <button
                      type="button"
                      key={item.value}
                      className={
                        trendPeriod === item.value ? 'active' : ''
                      }
                      onClick={() => setTrendPeriod(item.value)}
                    >
                      {item.label}
                    </button>
                  ))}
                </div>
              </div>

              {trend.length > 0 ? (
                <div
                  className="admin-chart-stage"
                  aria-busy={trendLoading}
                >
                  <div className="admin-chart-status" aria-live="polite">
                    {trendLoading && (
                      <span className="admin-chart-updating">
                        <span className="admin-chart-spinner" />
                        Memperbarui grafik...
                      </span>
                    )}

                    {!trendLoading && trendError && (
                      <span className="admin-chart-error">
                        Gagal memperbarui grafik. Data sebelumnya tetap ditampilkan
                      </span>
                    )}
                  </div>

                  <div
                    className="admin-chart-transition"
                    key={JSON.stringify(trend)}
                  >
                    <AdminReportTrendChart data={trend} />
                  </div>
                </div>
              ) : trendError ? (
                <div className="notice error">
                  <AlertTriangle size={18} />
                  <span>{trendError}</span>
                </div>
              ) : (
                <div className="admin-chart-initial-loading">
                  <span className="admin-chart-spinner" />
                  Memuat grafik laporan...
                </div>
              )}
            </section>

            {/* DISTRIBUSI STATUS LAPORAN */}
            <section className="panel admin-panel admin-status-panel">
              <div className="panel-heading admin-status-heading">
                <div>
                  <h2>
                    <PieChart size={19} />
                    Status laporan
                  </h2>

                  <p>
                    Distribusi laporan berdasarkan progres penanganan
                  </p>
                </div>
              </div>

              <AdminReportStatusDonut reports={reports} />
            </section>

          </div>

          {/* Pengajuan pengelola */}
          <div className="panel admin-panel">
            <div className="panel-heading">
              <div>
                <h2>Pengajuan pengelola</h2>
                <p>
                  Periksa bukti penugasan sebelum memberikan akses pengelola
                </p>
              </div>

              <Link
                to="/admin/verifikasi"
                className="text-link"
              >
                Lihat semua <ArrowRight size={15} />
              </Link>
            </div>

            {requests.length > 0 ? (
              <div className="request-list">
                {requests.slice(0, 4).map((request) => (
                  <div
                    className="request-item"
                    key={request.request_id}
                  >
                    <div className="request-avatar">
                      {request.name?.trim()?.charAt(0).toUpperCase() || 'P'}
                    </div>

                    <div className="request-info">
                      <b>{request.name}</b>

                      <span>
                        {request.agency} | {request.unit_name}
                      </span>

                      <small>
                        {request.village_name}, {request.district_name},{' '}
                        {request.regency_name}
                      </small>
                    </div>

                    <div className="request-actions">
                      <a
                        href={imageUrl(request.proof_url)}
                        target="_blank"
                        rel="noreferrer"
                        className="btn btn-outline btn-small"
                      >
                        Bukti tugas
                      </a>

                      <button
                        className="btn btn-primary btn-small"
                        onClick={() =>
                          decide(request.request_id, 'approved')
                        }
                      >
                        Setujui
                      </button>

                      <button
                        className="btn btn-danger btn-small"
                        onClick={() =>
                          decide(request.request_id, 'rejected')
                        }
                      >
                        Tolak
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            ) : (
              <div className="empty-state compact">
                <BadgeCheck />
                <b>Tidak ada pengajuan menunggu</b>
                <span>
                  Semua pengajuan pengelola sudah diproses
                </span>
              </div>
            )}
          </div>

          {/* Laporan terbaru */}
          <div className="panel admin-panel">
            <div className="panel-heading">
              <div>
                <h2>Laporan terbaru seluruh wilayah</h2>
                <p>
                  Admin dapat memantau dan meninjau laporan dari semua area
                </p>
              </div>

              <Link
                to="/admin/laporan"
                className="text-link"
              >
                Kelola laporan <ArrowRight size={15} />
              </Link>
            </div>

            <AdminRecentReports reports={reports.slice(0, 5)} />
          </div>
        </>
      )}

      <AdminActionModal
        open={Boolean(actionModal)}
        title={
          actionModal?.decision === 'rejected'
            ? 'Tolak pengajuan pengelola?'
            : 'Setujui pengajuan pengelola?'
        }
        description={
          actionModal?.decision === 'rejected'
            ? 'Tuliskan alasan penolakan agar pengaju dapat memahami keputusan admin.'
            : 'Pastikan dokumen penugasan sudah diperiksa sebelum menyetujui pengajuan.'
        }
        tone={
          actionModal?.decision === 'rejected'
            ? 'danger'
            : 'success'
        }
        showNote={actionModal?.decision === 'rejected'}
        noteLabel="Alasan penolakan"
        notePlaceholder="Tuliskan alasan penolakan..."
        confirmLabel={
          actionModal?.decision === 'rejected'
            ? 'Tolak pengajuan'
            : 'Setujui pengajuan'
        }
        onConfirm={confirmDecision}
        onClose={() => {
          if (!actionBusy) setActionModal(null);
        }}
        loading={actionBusy}
      />
    </AdminLayout>
  );
}
