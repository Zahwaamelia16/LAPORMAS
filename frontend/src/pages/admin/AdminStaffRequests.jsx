import { useToast } from '../../components/ToastProvider';
import CustomSelect from '../../components/CustomSelect';
import { useEffect, useState } from 'react';
import {
  AlertTriangle,
  Building2,
  Briefcase,
  CalendarDays,
  CheckCircle2,
  Clock3,
  Eye,
  FileText,
  MapPin,
  ShieldCheck,
  XCircle,
} from 'lucide-react';

import { api, formatDate, imageUrl } from '../../api';
import AdminLayout from '../../layouts/AdminLayout';
import AdminActionModal from '../../components/AdminActionModal';

export default function AdminStaffRequestsPage() {
  const { showToast } = useToast();
  const [requests, setRequests] = useState([]);
  const [status, setStatus] = useState('semua');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(true);
  const [actionModal, setActionModal] = useState(null);
  const [actionBusy, setActionBusy] = useState(false);

  // Mengambil data pengajuan sesuai filter.
  const load = async () => {
    setLoading(true);
    setError('');

    try {
      const data = await api(
        `/admin/staff-requests?status=${status}`
      );

      setRequests(Array.isArray(data.requests) ? data.requests : []);
    } catch (requestError) {
      setError(requestError.message || 'Gagal memuat pengajuan.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load();
  }, [status]);

  // Prioritas status: pengajuan yang belum diperiksa selalu di atas.
  const statusPriority = {
    pending: 0,
    approved: 1,
    rejected: 2,
  };

  const sortedRequests = [...requests].sort((a, b) => {
    const priorityA = statusPriority[a.status] ?? 99;
    const priorityB = statusPriority[b.status] ?? 99;

    if (priorityA !== priorityB) {
      return priorityA - priorityB;
    }

    const dateA = Date.parse(a.created_at || '') || 0;
    const dateB = Date.parse(b.created_at || '') || 0;

    return dateB - dateA;
  });

  const getStatusLabel = (value) => {
    if (value === 'pending') return 'Menunggu';
    if (value === 'approved') return 'Disetujui';
    if (value === 'rejected') return 'Ditolak';

    return value || 'Tidak diketahui';
  };

  const getStatusIcon = (value) => {
    if (value === 'pending') return <Clock3 size={13} />;
    if (value === 'approved') return <CheckCircle2 size={13} />;
    if (value === 'rejected') return <XCircle size={13} />;

    return <FileText size={13} />;
  };

  // Membuka modal persetujuan atau penolakan.
  const decide = (id, decision) => {
    setError('');
    setActionModal({ id, decision });
  };

  // Mengirim keputusan admin.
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
      await load();
    } catch (requestError) {
      setActionModal(null);
      setError(requestError.message || 'Gagal memproses pengajuan.');
    } finally {
      setActionBusy(false);
    }
  };

  return (
    <AdminLayout
      title="Verifikasi pengelola"
      subtitle="Setujui atau tolak pengajuan berdasarkan bukti penugasan"
    >
      {error && (
        <div className="notice error" role="alert">
          <AlertTriangle size={18} />
          <span>{error}</span>
        </div>
      )}

      <div className="panel admin-filter-panel admin-staff-requests-panel">
        <div className="panel-heading admin-staff-requests-heading">
          <div>
            <h2>Daftar pengajuan</h2>
            <p>
              Pengajuan yang menunggu verifikasi ditampilkan lebih dahulu.
            </p>
          </div>

          <CustomSelect
            className="select-compact admin-filter-select"
            value={status}
            onChange={(event) => setStatus(event.target.value)}
            aria-label="Filter status pengajuan"
          >
            <option value="semua">Semua</option>
            <option value="pending">Menunggu</option>
            <option value="approved">Disetujui</option>
            <option value="rejected">Ditolak</option>
          </CustomSelect>
        </div>

        {loading ? (
          <div className="screen-loading">
            Memuat pengajuan...
          </div>
        ) : sortedRequests.length > 0 ? (
          <div className="admin-staff-request-list">
            {sortedRequests.map((request) => {
              const isPending = request.status === 'pending';

              const workplace = [
                request.agency,
                request.unit_name,
              ].filter(Boolean).join(' / ');

              const area = [
                request.village_name,
                request.district_name,
                request.regency_name,
              ].filter(Boolean).join(', ');

              return (
                <article
                  className={`admin-staff-request-card status-${request.status}`}
                  key={request.request_id}
                >
                  <div className="admin-staff-request-top">
                    <div className="admin-staff-request-profile">
                      <div className="admin-staff-request-avatar">
                        {(request.name || '?').slice(0, 1).toUpperCase()}
                      </div>

                      <div className="admin-staff-request-identity">
                        <div className="admin-staff-request-name-row">
                          <h3>{request.name || 'Nama tidak tersedia'}</h3>

                          <span
                            className={`admin-staff-request-status ${request.status}`}
                          >
                            {getStatusIcon(request.status)}
                            {getStatusLabel(request.status)}
                          </span>
                        </div>

                        <div className="admin-staff-request-contact">
                          <span>{request.email || '-'}</span>
                          {request.phone && (
                            <>
                              <span className="admin-staff-request-separator">
                                ·
                              </span>
                              <span>{request.phone}</span>
                            </>
                          )}
                        </div>
                      </div>
                    </div>

                    <div className="admin-staff-request-date">
                      <CalendarDays size={14} />
                      <span>
                        Diajukan {formatDate(request.created_at)}
                      </span>
                    </div>
                  </div>

                  <div className="admin-staff-request-details">
                    <div className="admin-staff-request-detail">
                      <span>
                        <Building2 size={14} />
                        Instansi / Unit kerja
                      </span>
                      <b>{workplace || '-'}</b>
                    </div>

                    <div className="admin-staff-request-detail">
                      <span>
                        <Briefcase size={14} />
                        Jabatan
                      </span>
                      <b>{request.jabatan || '-'}</b>
                    </div>

                    <div className="admin-staff-request-detail">
                      <span>
                        <FileText size={14} />
                        ID pegawai (NIP)
                      </span>
                      <b>{request.nip || '-'}</b>
                    </div>

                    <div className="admin-staff-request-detail">
                      <span>
                        <MapPin size={14} />
                        Wilayah penugasan
                      </span>
                      <b>{area || '-'}</b>
                    </div>

                    {request.office_address && (
                      <div className="admin-staff-request-detail full">
                        <span>
                          <MapPin size={14} />
                          Alamat kantor
                        </span>
                        <b>{request.office_address}</b>
                      </div>
                    )}
                  </div>

                  {!isPending && request.admin_note && (
                    <div
                      className={`admin-staff-request-note ${request.status}`}
                    >
                      <b>Catatan keputusan admin</b>
                      <p>{request.admin_note}</p>
                    </div>
                  )}

                  <div className="admin-staff-request-actions">
                    <a
                      href={imageUrl(request.proof_url)}
                      target="_blank"
                      rel="noreferrer"
                      className="admin-staff-request-action evidence"
                    >
                      <Eye size={14} />
                      Lihat bukti
                    </a>

                    {isPending && (
                      <>
                        <button
                          type="button"
                          className="admin-staff-request-action approve"
                          onClick={() =>
                            decide(request.request_id, 'approved')
                          }
                          disabled={actionBusy}
                        >
                          <CheckCircle2 size={14} />
                          Setujui
                        </button>

                        <button
                          type="button"
                          className="admin-staff-request-action reject"
                          onClick={() =>
                            decide(request.request_id, 'rejected')
                          }
                          disabled={actionBusy}
                        >
                          <XCircle size={14} />
                          Tolak
                        </button>
                      </>
                    )}
                  </div>
                </article>
              );
            })}
          </div>
        ) : (
          <div className="empty-state">
            <ShieldCheck />
            <b>Tidak ada data pengajuan</b>
            <span>
              {status === 'semua'
                ? 'Belum ada pengajuan pengelola yang tersedia.'
                : `Belum ada pengajuan dengan status ${getStatusLabel(status).toLowerCase()}.`}
            </span>
          </div>
        )}
      </div>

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
