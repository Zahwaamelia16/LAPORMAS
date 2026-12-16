import { ArrowLeft, FileImage } from 'lucide-react';

import { formatDate, imageUrl } from '../api';
import ReportLocationMap from './ReportLocationMap';

/*
 * Komponen tampilan Detail Laporan yang dipakai bersama
 * oleh halaman warga/publik, pengelola, dan admin
 * agar semua detail laporan tampil seragam.
 */

export function ReportStatus({ value }) {
  const key = (value || 'diterima').toLowerCase().replaceAll(' ', '-');

  return (
    <span className={`status status-${key}`}>
      {value || 'Diterima'}
    </span>
  );
}

export function getReportArea(report) {
  return [
    report?.village_name,
    report?.district_name,
    report?.regency_name,
  ].filter(Boolean).join(', ');
}

// Gabungkan foto sesudah dari seluruh riwayat penanganan.
export function getAfterImages(report) {
  return (report?.updates || []).flatMap((update) =>
    (Array.isArray(update.after_images) ? update.after_images : []).map(
      (image) => ({
        ...image,
        updateStatus: update.new_status,
        updateDate: image.uploaded_at || update.updated_at,
      })
    )
  );
}

function getUpdateTitle(update) {
  const sameStatus =
    update.old_status &&
    String(update.old_status).trim().toLowerCase() ===
      String(update.new_status).trim().toLowerCase();

  if (!sameStatus) return update.new_status;

  return update.has_note || update.notes
    ? 'Catatan perkembangan'
    : 'Dokumentasi tambahan';
}

/* HEADER HALAMAN DETAIL */

export function ReportDetailHero({
  eyebrow = 'DETAIL LAPORAN',
  title = 'Detail Laporan',
  description = 'Pantau status dan perkembangan laporan ini',
  report,
  onBack,
  backLabel = 'Kembali ke daftar laporan',
}) {
  const subtitle = report
    ? `${report.report_code || `LPM-${report.report_id}`} | ${getReportArea(report)}`
    : 'Informasi laporan dan riwayat penanganan.';

  return (
    <section className="public-detail-hero">
      <div className="container public-detail-hero-inner">
        <button
          type="button"
          className="public-detail-back"
          onClick={onBack}
          aria-label="Kembali ke halaman sebelumnya"
        >
          <ArrowLeft size={15} />
          {backLabel}
        </button>

        <div className="public-detail-hero-copy">
          <span>{eyebrow}</span>
          <h1>{title}</h1>
          <p>{description}</p>
          <small>{subtitle}</small>
        </div>
      </div>
    </section>
  );
}

/* CARD INFORMASI, PETA, DAN DOKUMENTASI */

export function ReportDetailOverview({ report, extraInfo = [], children }) {
  const afterImages = getAfterImages(report);
  const beforeImages = Array.isArray(report.images) ? report.images : [];

  const isRejected =
    String(report.status_name || '').toLowerCase() === 'ditolak';

  const rejectionUpdate = (report.updates || []).find(
    (update) =>
      String(update.new_status || '').trim().toLowerCase() === 'ditolak'
  );

  const rejectionReason =
    report.rejection_reason || rejectionUpdate?.notes || '';

  const infoItems = [
    { label: 'Kategori', value: report.category_name || '-' },
    { label: 'Lokasi kejadian', value: report.location || '-' },
    { label: 'Wilayah terdeteksi', value: getReportArea(report) || '-' },
    ...extraInfo.filter((item) => item && item.value),
  ];

  return (
    <section className="detail-main public-detail-overview">
      <div className="detail-status-row">
        <ReportStatus value={report.status_name} />
        <span>Dikirim {formatDate(report.created_at)}</span>
      </div>

      {isRejected && (
        <div className="public-detail-rejection-notice">
          <b>Laporan tidak dapat ditindaklanjuti</b>
          <span>Alasan penolakan dari pengelola:</span>
          <p>
            {rejectionReason ||
              'Pengelola belum memberikan keterangan penolakan.'}
          </p>
        </div>
      )}

      <h2>{report.title}</h2>
      <p>{report.description || 'Tidak ada deskripsi laporan.'}</p>

      <div className="detail-info-grid public-detail-info-grid">
        {infoItems.map((item) => (
          <div key={item.label}>
            <span>{item.label}</span>
            <b>{item.value}</b>
          </div>
        ))}
      </div>

      {/* PETA DAN FOTO BUKTI LAPORAN */}
      <div className="public-detail-visual-grid">
        <section className="public-detail-map-card">
          <ReportLocationMap
            latitude={report.latitude}
            longitude={report.longitude}
            location={report.location}
          />
        </section>

        <section className="public-detail-gallery-card">
          <div className="public-detail-gallery-heading">
            <div>
              <h3>Dokumentasi Sebelum & Sesudah</h3>
              <p>Lihat perbandingan kondisi awal dan hasil penanganan.</p>
            </div>

            <span>{beforeImages.length + afterImages.length} foto</span>
          </div>

          <div className="public-detail-photo-group">
            <div className="public-detail-photo-group-heading">
              <h4>Sebelum Penanganan</h4>
              <span>Foto yang diunggah warga</span>
            </div>

            {beforeImages.length > 0 ? (
              <div className="public-detail-images">
                {beforeImages.map((image, index) => (
                  <img
                    key={image.image_id || index}
                    src={imageUrl(image.image_url)}
                    alt={`Foto sebelum penanganan ${index + 1}`}
                    loading="lazy"
                  />
                ))}
              </div>
            ) : (
              <div className="public-detail-photo-empty">
                <FileImage size={23} />
                <span>Belum ada foto awal dari warga.</span>
              </div>
            )}
          </div>

          <div className="public-detail-photo-group">
            <div className="public-detail-photo-group-heading">
              <h4>Sesudah Penanganan</h4>
              <span>Foto hasil penanganan pengelola</span>
            </div>

            {afterImages.length > 0 ? (
              <div className="public-detail-after-images">
                {afterImages.map((image, index) => (
                  <figure
                    className="public-detail-after-image"
                    key={image.image_id || index}
                  >
                    <img
                      src={imageUrl(image.image_url)}
                      alt={`Foto sesudah penanganan ${index + 1}`}
                      loading="lazy"
                    />
                    <figcaption>
                      {image.updateStatus || 'Hasil penanganan'}
                      {' · '}
                      {formatDate(image.updateDate)}
                    </figcaption>
                  </figure>
                ))}
              </div>
            ) : (
              <div className="public-detail-photo-empty">
                <FileImage size={23} />
                <span>Foto hasil penanganan belum diunggah pengelola.</span>
              </div>
            )}
          </div>
        </section>
      </div>

      {children}
    </section>
  );
}

/* RIWAYAT PENANGANAN */

export function ReportDetailTimeline({
  report,
  showNotes = false,
  showUpdater = false,
  description = 'Pantau setiap perkembangan laporan yang telah kamu kirim.',
}) {
  return (
    <aside className="timeline-panel public-detail-timeline">
      <div className="public-detail-timeline-heading">
        <span>RIWAYAT LAPORAN</span>
        <h3>Riwayat Penanganan</h3>
        <p>{description}</p>
      </div>

      <div className="timeline">
        <div className="timeline-item">
          <span className="timeline-dot done" />
          <div>
            <b>Laporan diterima</b>
            <small>{formatDate(report.created_at)}</small>
          </div>
        </div>

        {(report.updates || []).map((update, index) => (
          <div className="timeline-item" key={update.update_id || index}>
            <span className="timeline-dot" />
            <div>
              <b>{getUpdateTitle(update)}</b>

              <small>
                {formatDate(update.updated_at)}
                {showUpdater && update.updated_by_name
                  ? ` · ${update.updated_by_name}`
                  : ''}
              </small>

              {showNotes && update.notes && <p>{update.notes}</p>}
            </div>
          </div>
        ))}
      </div>
    </aside>
  );
}
