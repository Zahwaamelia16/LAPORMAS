import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  ArrowRight,
  Construction,
  FileCheck2,
  FileImage,
  House,
  Lightbulb,
  MapPin,
  Trash2,
  TreePine,
  Waves,
} from 'lucide-react';

import { api, formatDate, imageUrl } from '../../api';
import StaffLayout from '../../layouts/PengelolaLayout';
import PublicReportFilters from '../shared/PublicReportFilters';
import { usePublicReports } from '../shared/usePublicReports';
import { StatusBadge } from './PengelolaReports';

const categoryIcons = {
  'Sampah Menumpuk': Trash2,
  'Jalan Rusak': Construction,
  'Pohon Tumbang': TreePine,
  'Lampu Jalan Mati': Lightbulb,
  'Saluran Tersumbat': Waves,
  Banjir: Waves,
  'Fasilitas Umum Rusak': House,
  Lainnya: MapPin,
};

export default function PengelolaPublicReportsPage() {
  const {
    reports,
    areas,
    categories,
    statuses,
    filters,
    setFilters,
    loading,
  } = usePublicReports();

  const [stats, setStats] = useState({
    total: 0,
    processing: 0,
    completed: 0,
  });

  const [visibleCount, setVisibleCount] = useState(3);

  // Mengambil statistik keseluruhan dari database
  useEffect(() => {
    let active = true;

    api('/stats')
      .then((data) => {
        if (!active) return;

        const result = data.stats || {};

        setStats({
          total: Number(result.total || 0),
          processing: Number(result.processing || 0),
          completed: Number(result.completed || 0),
        });
      })
      .catch((error) => {
        console.error('Gagal memuat statistik laporan:', error);
      });

    return () => {
      active = false;
    };
  }, []);

  // Kembali menampilkan tiga laporan pertama saat filter berubah
  useEffect(() => {
    setVisibleCount(3);
  }, [filters]);

  const visibleReports = reports.slice(0, visibleCount);
  const hasMore = visibleCount < reports.length;

  return (
    <StaffLayout title="" subtitle="">
      <div className="public-reports-page manager-public-reports-page">

        {/* HERO DAN STATISTIK */}
        <section className="public-report-hero">
          <div className="container public-report-hero-inner">

            <div className="public-report-hero-copy">
              <span>TRANSPARANSI LAPORAN</span>

              <h1>Laporan Publik</h1>

              <p>
                Pantau masalah lingkungan dan proses
                penanganannya di berbagai wilayah
              </p>
            </div>

            <div className="public-report-stats">

              <div>
                <span>Total</span>
                <strong>
                  {stats.total.toLocaleString('id-ID')}
                </strong>
              </div>

              <div>
                <span>Diproses</span>
                <strong>
                  {stats.processing.toLocaleString('id-ID')}
                </strong>
              </div>

              <div>
                <span>Selesai</span>
                <strong>
                  {stats.completed.toLocaleString('id-ID')}
                </strong>
              </div>

            </div>
          </div>
        </section>

        {/* PENCARIAN, FILTER, DAN DAFTAR LAPORAN */}
        <section className="container public-listing-v2">

          <PublicReportFilters
            areas={areas}
            categories={categories}
            statuses={statuses}
            filters={filters}
            setFilters={setFilters}
          />

          <div className="public-report-results-heading">
            <span>
              Menampilkan {visibleReports.length} laporan
            </span>
          </div>

          {loading ? (
            <div className="screen-loading">
              Memuat laporan...
            </div>
          ) : (
            <>
              <ManagerPublicReportCards reports={visibleReports} />

              {hasMore && (
                <div className="public-report-load-more">
                  <button
                    type="button"
                    onClick={() =>
                      setVisibleCount((current) => current + 3)
                    }
                  >
                    Muat lebih banyak
                    <ArrowRight size={15} />
                  </button>
                </div>
              )}
            </>
          )}

        </section>
      </div>
    </StaffLayout>
  );
}

function ManagerPublicReportCards({ reports = [] }) {
  if (!reports.length) {
    return (
      <div className="public-report-empty">
        <FileCheck2 size={34} />
        <b>Belum ada laporan yang ditampilkan</b>
        <span>
          Laporan akan muncul di sini setelah tersedia
        </span>
      </div>
    );
  }

  return (
    <div className="public-report-list">
      {reports.map((report) => {
        const reportImage =
          report.images?.[0]?.image_url || report.image_url;

        const CategoryIcon =
          categoryIcons[report.category_name] || MapPin;

        const attachmentCount =
          report.images?.length || (reportImage ? 1 : 0);

        const reportCode =
          report.report_code ||
          `LPM-${String(report.report_id).padStart(5, '0')}`;

        const location = [
          report.village_name
            ? `Desa ${report.village_name}`
            : '',
          report.district_name
            ? `Kec. ${report.district_name}`
            : '',
        ]
          .filter(Boolean)
          .join(', ');

        return (
          <article
            className="public-report-card manager-public-report-card"
            key={report.report_id}
          >
            {/* FOTO LAPORAN */}
            <div className="public-report-media">
              {reportImage ? (
                <img
                  src={imageUrl(reportImage)}
                  alt={`Foto laporan ${report.title}`}
                  loading="lazy"
                />
              ) : (
                <div className="public-report-placeholder">
                  <CategoryIcon size={37} />
                  <span>Foto belum tersedia</span>
                  <small>{report.category_name}</small>
                </div>
              )}

              <div className="public-report-attachment">
                <FileImage size={13} />
                {attachmentCount} foto lampiran
              </div>
            </div>

            {/* INFORMASI LAPORAN */}
            <div className="public-report-content">

              <div className="public-report-topline">
                <div className="public-report-identity">

                  <span className="public-report-category-icon">
                    <CategoryIcon size={15} />
                  </span>

                  <div className="public-report-identity-text">
                    <span className="public-report-category">
                      {report.category_name}
                    </span>

                    <span className="public-report-code">
                      {reportCode}
                    </span>
                  </div>

                </div>

                <StatusBadge value={report.status_name} />
              </div>

              <h3>
                <Link
                  to={`/pengelola/laporan-publik/${report.report_id}`}
                >
                  {report.title}
                </Link>
              </h3>

              <p className="public-report-description">
                {report.description || 'Tidak ada deskripsi laporan.'}
              </p>

              <div className="public-report-meta">
                <span>
                  <MapPin size={14} />
                  {location || report.location || 'Lokasi belum dicantumkan'}
                </span>

                <span>
                  Dilaporkan {formatDate(report.created_at)}
                </span>
              </div>

            </div>
          </article>
        );
      })}
    </div>
  );
}
