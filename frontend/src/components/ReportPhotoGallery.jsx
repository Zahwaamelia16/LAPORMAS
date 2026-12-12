import { FileImage } from 'lucide-react';
import { formatDate, imageUrl } from '../api';

export default function ReportPhotoGallery({ images = [], updates = [] }) {
  const beforeImages = Array.isArray(images) ? images : [];

  const afterImages = (Array.isArray(updates) ? updates : []).flatMap(
    (update) =>
      (Array.isArray(update.after_images) ? update.after_images : []).map(
        (image) => ({
          ...image,
          updateStatus: update.new_status,
          updateDate: image.uploaded_at || update.updated_at,
        })
      )
  );

  return (
    <section className="report-photo-comparison">
      <div className="report-photo-comparison-heading">
        <div>
          <h3>Dokumentasi Sebelum & Sesudah Penanganan</h3>
          <p>Seluruh bukti foto laporan dan hasil penanganan.</p>
        </div>
        <span>{beforeImages.length + afterImages.length} foto</span>
      </div>

      <div className="report-photo-comparison-grid">
        <section className="report-photo-group">
          <div className="report-photo-group-heading">
            <h4>Sebelum Penanganan</h4>
            <span>Foto yang diunggah warga</span>
          </div>

          {beforeImages.length > 0 ? (
            <div className="report-photo-items">
              {beforeImages.map((image, index) => (
                <figure
                  className="report-photo-item"
                  key={image.image_id || `${image.image_url}-${index}`}
                >
                  <img
                    src={imageUrl(image.image_url)}
                    alt={`Foto sebelum penanganan ${index + 1}`}
                    loading="lazy"
                  />
                  <figcaption>Foto awal {index + 1}</figcaption>
                </figure>
              ))}
            </div>
          ) : (
            <div className="report-photo-empty">
              <FileImage size={22} />
              <span>Belum ada foto awal dari warga.</span>
            </div>
          )}
        </section>

        <section className="report-photo-group">
          <div className="report-photo-group-heading">
            <h4>Sesudah Penanganan</h4>
            <span>Foto hasil penanganan pengelola</span>
          </div>

          {afterImages.length > 0 ? (
            <div className="report-photo-items">
              {afterImages.map((image, index) => (
                <figure
                  className="report-photo-item"
                  key={image.image_id || `${image.image_url}-${index}`}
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
            <div className="report-photo-empty">
              <FileImage size={22} />
              <span>Foto hasil penanganan belum diunggah pengelola.</span>
            </div>
          )}
        </section>
      </div>
    </section>
  );
}
