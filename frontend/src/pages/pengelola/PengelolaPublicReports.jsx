import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight } from 'lucide-react';

import { api } from '../../api';
import StaffLayout from '../../layouts/PengelolaLayout';
import PublicReportCards from '../../components/PublicReportCards';
import PublicReportFilters from '../shared/PublicReportFilters';
import { usePublicReports } from '../shared/usePublicReports';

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
              <PublicReportCards
                reports={visibleReports}
                detailBasePath="/pengelola/laporan-publik"
              />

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
