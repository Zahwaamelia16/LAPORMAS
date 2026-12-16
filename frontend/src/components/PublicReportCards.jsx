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

import { formatDate, imageUrl } from '../api';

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

export default function PublicReportCards({
  reports = [],
  detailBasePath = '/laporan',
}) {
  if (!reports.length) {
    return (
      <div className="public-report-empty">
        <FileCheck2 size={34} />
        <b>Belum ada laporan yang ditampilkan</b>
        <span>Laporan akan muncul di sini setelah tersedia</span>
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
          report.village_name ? `Desa ${report.village_name}` : '',
          report.district_name ? `Kec. ${report.district_name}` : '',
        ].filter(Boolean).join(', ');

        const detailPath = `${detailBasePath}/${report.report_id}`;
        const statusLabel = report.status_name || 'Diterima';
        const statusKey = statusLabel.toLowerCase().replaceAll(' ', '-');

        return (
          <article className="public-report-card" key={report.report_id}>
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

                <span className={`status status-${statusKey}`}>
                  {statusLabel}
                </span>
              </div>

              <h3>
                <Link to={detailPath}>{report.title}</Link>
              </h3>

              <p className="public-report-description">
                {report.description || 'Tidak ada deskripsi laporan.'}
              </p>

              <div className="public-report-footer">
                <div className="public-report-meta">
                  <span>
                    <MapPin size={14} />
                    {location || report.location || 'Lokasi belum dicantumkan'}
                  </span>
                  <span>Dilaporkan {formatDate(report.created_at)}</span>
                </div>

                <Link to={detailPath} className="public-report-detail">
                  Lihat detail
                  <ArrowRight size={14} />
                </Link>
              </div>
            </div>
          </article>
        );
      })}
    </div>
  );
}
