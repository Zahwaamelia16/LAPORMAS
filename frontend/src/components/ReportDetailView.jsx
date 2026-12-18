import {
  ArrowLeft,
  Building2,
  CalendarDays,
  Clock3,
  FileImage,
  MapPin,
  Tag,
  UserRound,
} from 'lucide-react';

import { formatDate, imageUrl } from '../api';
import ReportLocationMap from './ReportLocationMap';

export function ReportStatus({ value }) {
  const key = String(value || 'Menunggu')
    .toLowerCase()
    .replaceAll(' ', '-');

  return (
    <span className={`report-detail-status status-${key}`}>
      <Clock3 size={13} />
      {value || 'Menunggu'}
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

  if (!sameStatus) return update.new_status || 'Pembaruan laporan';

  return update.has_note || update.notes
    ? 'Catatan perkembangan'
    : 'Dokumentasi tambahan';
}

function getStatusDescription(status) {
  const value = String(status || '').toLowerCase();

  if (value === 'menunggu') {
    return 'Laporan sedang menunggu pemeriksaan oleh pengelola.';
  }

  if (value === 'diverifikasi') {
    return 'Laporan telah diperiksa dan diverifikasi oleh pengelola.';
  }

  if (value === 'diproses') {
    return 'Laporan sedang ditangani oleh pihak terkait.';
  }

  if (value === 'selesai') {
    return 'Penanganan laporan telah diselesaikan.';
  }

  if (value === 'ditolak') {
    return 'Laporan tidak dapat ditindaklanjuti.';
  }

  return 'Perkembangan laporan dapat dilihat melalui riwayat penanganan.';
}

/* =====================================================
   HEADER DETAIL LAPORAN
   ===================================================== */

export function ReportDetailHero({
  eyebrow = 'DETAIL LAPORAN',
  title,
  report,
  onBack,
  backLabel = 'Kembali ke daftar laporan',
}) {
  const area = [
    report?.village_name
      ? `Desa ${String(report.village_name).replace(/^Desa\s+/i, '')}`
      : null,
    report?.district_name
      ? `Kec. ${String(report.district_name).replace(/^Kec\.?\s+/i, '')}`
      : null,
  ].filter(Boolean).join(', ');

  const reportCode =
    report?.report_code ||
    (report?.report_id ? `LPM-${report.report_id}` : '-');

  return (
    <section className="report-detail-hero">
      <div className="report-detail-hero-inner">

        <button
          type="button"
          className="report-detail-back"
          onClick={onBack}
        >
          <ArrowLeft size={15} />
          {backLabel}
        </button>

        <div className="report-detail-identity">
          <span className="report-detail-eyebrow">
            {eyebrow}
          </span>

          <span className="report-detail-code">
            {reportCode}
          </span>
        </div>

        <h1>{title || report?.title || 'Detail Laporan'}</h1>

        <div className="report-detail-hero-meta">
          <span>
            <MapPin size={14} />
            {area || report?.location || '-'}
          </span>

          <span>
            <CalendarDays size={14} />
            Dilaporkan {formatDate(report?.created_at)}
          </span>
        </div>

      </div>
    </section>
  );
}

/* =====================================================
   KOLOM KIRI: DESKRIPSI, LOKASI, DAN FOTO
   ===================================================== */

export function ReportDetailOverview({ report, children }) {
  if (!report) return null;

  const beforeImages = Array.isArray(report.images)
    ? report.images
    : [];

  const afterImages = getAfterImages(report);

  const isRejected =
    String(report.status_name || '').toLowerCase() === 'ditolak';

  const rejectionUpdate = (report.updates || []).find(
    (update) =>
      String(update.new_status || '').trim().toLowerCase() === 'ditolak'
  );

  const rejectionReason =
    report.rejection_reason || rejectionUpdate?.notes || '';

  return (
    <div className="report-detail-left">

      {/* DESKRIPSI LAPORAN */}
      <section className="report-detail-card report-detail-description">
        <h3>Deskripsi laporan</h3>

        <p>
          {report.description || 'Tidak ada deskripsi laporan.'}
        </p>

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
      </section>

      {/* LOKASI KEJADIAN */}
      <section className="report-detail-card report-detail-location">
        <ReportLocationMap
          latitude={report.latitude}
          longitude={report.longitude}
          location={report.location}
        />
      </section>

      {/* FOTO SEBELUM DAN SESUDAH */}
      <section className="report-detail-card report-detail-gallery">

        <h3>Foto lampiran</h3>

        <div className="report-detail-photo-grid">

          {/* FOTO SEBELUM */}
          <div className="report-detail-photo-column">

            <div className="report-detail-photo-heading">
              <span>01</span>
              <b>Sebelum ditangani</b>
            </div>

            {beforeImages.length > 0 ? (
              <div className="report-detail-photo-list">
                {beforeImages.map((image, index) => (
                  <img
                    key={image.image_id || index}
                    src={imageUrl(image.image_url)}
                    alt={`Foto laporan warga ${index + 1}`}
                    loading="lazy"
                  />
                ))}
              </div>
            ) : (
              <div className="report-detail-photo-empty">
                <FileImage size={24} />
                <b>Belum ada foto</b>
                <span>Foto laporan warga belum tersedia.</span>
              </div>
            )}

          </div>

          {/* FOTO SESUDAH */}
          <div className="report-detail-photo-column">

            <div className="report-detail-photo-heading">
              <span>02</span>
              <b>Sesudah ditangani</b>
            </div>

            {afterImages.length > 0 ? (
              <div className="report-detail-photo-list">
                {afterImages.map((image, index) => (
                  <figure
                    key={image.image_id || index}
                    className="report-detail-after-photo"
                  >
                    <img
                      src={imageUrl(image.image_url)}
                      alt={`Foto hasil penanganan ${index + 1}`}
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
              <div className="report-detail-photo-empty">
                <FileImage size={24} />
                <b>Belum ada foto</b>
                <span>
                  Foto hasil penanganan akan tampil di sini setelah diunggah.
                </span>
              </div>
            )}

          </div>

        </div>

        <p className="report-detail-photo-note">
          Foto dari laporan warga dan dokumentasi hasil penanganan pengelola.
        </p>

      </section>

      {/* FORM KHUSUS PENGELOLA */}
      {children}

    </div>
  );
}

/* =====================================================
   KOLOM KANAN: STATUS, INFORMASI, DAN RIWAYAT
   ===================================================== */

export function ReportDetailTimeline({
  report,
  extraInfo = [],
  showNotes = false,
  showUpdater = false,
  description = 'Pantau perkembangan penanganan laporan.',
}) {
  if (!report) return null;

  const status = report.status_name || 'Menunggu';

  const assignments = Array.isArray(report.assignments)
    ? report.assignments
    : [];

  const assignedUnit = assignments[0] || null;

  const infoItems = [
    {
      label: 'Kategori',
      value: report.category_name || '-',
      Icon: Tag,
    },
    {
      label: 'Wilayah Terdeteksi',
      value: getReportArea(report) || '-',
      Icon: MapPin,
    },
    {
      label: 'Tanggal dilaporkan',
      value: formatDate(report.created_at),
      Icon: CalendarDays,
    },
    {
      label: 'Unit Penanggung Jawab',
      value: assignedUnit?.unit_name ||
        'Belum ada unit penanggung jawab yang ditetapkan.',
      detail: assignedUnit?.assigned_at
        ? `Ditetapkan ${formatDate(assignedUnit.assigned_at)}`
        : '',
      muted: !assignedUnit,
      Icon: Building2,
    },
    ...extraInfo
      .filter((item) => item && item.value)
      .map((item) => ({
        ...item,
        Icon: UserRound,
      })),
  ];

  const updates = [...(report.updates || [])].sort(
    (a, b) =>
      new Date(b.updated_at).getTime() -
      new Date(a.updated_at).getTime()
  );

  return (
    <aside className="report-detail-right">

      {/* STATUS LAPORAN */}
      <section className="report-detail-card report-detail-status-card">
        <h3>Status laporan</h3>

        <ReportStatus value={status} />

        <p>{getStatusDescription(status)}</p>
      </section>

      {/* INFORMASI LAPORAN */}
      <section className="report-detail-card report-detail-information">
        <h3>Informasi laporan</h3>

        <div className="report-detail-information-list">
          {infoItems.map((item, index) => {
            const Icon = item.Icon;

            return (
              <div
                className="report-detail-information-item"
                key={`${item.label}-${index}`}
              >
                <span className="report-detail-information-icon">
                  <Icon size={16} />
                </span>

                <div>
                  <span>{item.label}</span>
                  <b className={item.muted ? 'is-muted' : ''}>
                    {item.value}
                  </b>
                  {item.detail && (
                    <small className="report-detail-information-detail">
                      {item.detail}
                    </small>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      </section>

      {/* RIWAYAT PENANGANAN */}
      <section className="report-detail-card report-detail-history">

        <h3>Riwayat penanganan</h3>

        <div className="report-detail-timeline">

          {updates.map((update, index) => (
            <div
              className={`report-detail-timeline-item ${
                index === 0 ? 'current' : ''
              }`}
              key={update.update_id || index}
            >
              <span className="report-detail-timeline-dot" />

              <div className="report-detail-timeline-content">

                <div className="report-detail-timeline-title">
                  <b>{getUpdateTitle(update)}</b>

                  {index === 0 && (
                    <span>Saat ini</span>
                  )}
                </div>

                <small>
                  {formatDate(update.updated_at)}
                  {showUpdater && update.updated_by_name
                    ? ` · ${update.updated_by_name}`
                    : ''}
                </small>

                {showNotes && update.notes && (
                  <p>{update.notes}</p>
                )}

              </div>
            </div>
          ))}

          <div className="report-detail-timeline-item">
            <span className="report-detail-timeline-dot done" />

            <div className="report-detail-timeline-content">
              <b>Laporan diterima</b>
              <small>{formatDate(report.created_at)}</small>
            </div>
          </div>

        </div>

      </section>

    </aside>
  );
}
