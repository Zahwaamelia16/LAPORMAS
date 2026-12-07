import CustomSelect from '../../components/CustomSelect';

import { useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  Ban,
  Check,
  CheckCircle2,
  Eye,
  Pencil,
  RotateCcw,
  Search,
  Users,
  X,
} from 'lucide-react';

import { api, formatDate } from '../../api';
import AdminLayout from '../../layouts/AdminLayout';
import AdminActionModal from '../../components/AdminActionModal';

export default function AdminUsersPage() {
  const [users, setUsers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [toast, setToast] = useState(null);
  const [search, setSearch] = useState('');
  const [roleFilter, setRoleFilter] = useState('semua');
  const [statusFilter, setStatusFilter] = useState('semua');
  const [modal, setModal] = useState(null);
  const [form, setForm] = useState({
    name: '',
    email: '',
    phone: '',
    address: '',
  });
  const [saving, setSaving] = useState(false);
  const [busyUserId, setBusyUserId] = useState(null);
  const [statusAction, setStatusAction] = useState(null);
  const [reloadKey, setReloadKey] = useState(0);

  const toastTimerRef = useRef(null);

  const dismissToast = () => {
    if (toastTimerRef.current) {
      window.clearTimeout(toastTimerRef.current);
      toastTimerRef.current = null;
    }

    setToast(null);
  };

  const showToast = (type, message) => {
    if (toastTimerRef.current) {
      window.clearTimeout(toastTimerRef.current);
    }

    const cleanMessage = String(message || '')
      .trim()
      .replace(/[.!?…]+$/, '');

    setToast({ type, message: cleanMessage });

    toastTimerRef.current = window.setTimeout(() => {
      setToast(null);
      toastTimerRef.current = null;
    }, type === 'error' ? 5000 : 3500);
  };

  useEffect(() => {
    return () => {
      if (toastTimerRef.current) {
        window.clearTimeout(toastTimerRef.current);
      }
    };
  }, []);


  useEffect(() => {
    let cancelled = false;

    setLoading(true);
    setError('');

    api('/admin/users')
      .then((data) => {
        if (!cancelled) {
          setUsers(Array.isArray(data.users) ? data.users : []);
        }
      })
      .catch((err) => {
        if (!cancelled) {
          setError(err.message || 'Gagal memuat data pengguna.');
        }
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [reloadKey]);

  const filteredUsers = useMemo(() => {
    const keyword = search.trim().toLowerCase();

    return users
      .filter((user) => {
        const matchesSearch =
          !keyword ||
          [user.name, user.email, user.phone, user.village_name]
            .filter(Boolean)
            .some((value) => String(value).toLowerCase().includes(keyword));

        const role = user.role === 'petugas' ? 'pengelola' : user.role;
        const matchesRole =
          roleFilter === 'semua' || role === roleFilter;

        const isActive = user.is_active !== false;
        const matchesStatus =
          statusFilter === 'semua' ||
          (statusFilter === 'aktif' && isActive) ||
          (statusFilter === 'nonaktif' && !isActive);

        return matchesSearch && matchesRole && matchesStatus;
      })
      .sort((a, b) => {
        const inactiveA = a.is_active === false ? 1 : 0;
        const inactiveB = b.is_active === false ? 1 : 0;

        // Akun aktif selalu berada di atas.
        if (inactiveA !== inactiveB) {
          return inactiveA - inactiveB;
        }

        // Dalam kelompok yang sama, akun terbaru di atas.
        const dateA = Date.parse(a.created_at || '') || 0;
        const dateB = Date.parse(b.created_at || '') || 0;

        return dateB - dateA;
      });
  }, [users, search, roleFilter, statusFilter]);

  function openDetail(user) {
    setModal({ type: 'detail', user });
  }

  function openEdit(user) {
    setForm({
      name: user.name || '',
      email: user.email || '',
      phone: user.phone || '',
      address: user.address || '',
    });

    setModal({ type: 'edit', user });
    setError('');
    dismissToast();
  }

  function closeModal() {
    if (!saving) setModal(null);
  }

  async function handleSave(event) {
    event.preventDefault();
    if (!modal?.user) return;

    setSaving(true);
    setError('');
    dismissToast();

    try {
      const data = await api(`/admin/users/${modal.user.user_id}`, {
        method: 'PATCH',
        body: {
          name: form.name,
          email: form.email,
          phone: form.phone,
          address: form.address,
        },
      });

      showToast('success', data.message || 'Data pengguna berhasil diperbarui.');
      setModal(null);
      setReloadKey((value) => value + 1);
    } catch (err) {
      showToast('error', err.message || 'Gagal memperbarui data pengguna.');
    } finally {
      setSaving(false);
    }
  }

  // Membuka modal konfirmasi perubahan status akun.
  function handleToggleStatus(user) {
    const isCurrentlyActive = user.is_active !== false;

    setError('');
    dismissToast();

    setStatusAction({
      user,
      nextStatus: !isCurrentlyActive,
    });
  }

  // Menjalankan perubahan status setelah dikonfirmasi.
  async function confirmToggleStatus() {
    if (!statusAction) return;

    const { user, nextStatus } = statusAction;

    setBusyUserId(user.user_id);
    setError('');
    dismissToast();

    try {
      const data = await api(
        `/admin/users/${user.user_id}/status`,
        {
          method: 'PATCH',
          body: { is_active: nextStatus },
        }
      );

      setStatusAction(null);
      showToast(
        'success',
        data.message ||
        (nextStatus
          ? 'Akun berhasil diaktifkan kembali.'
          : 'Akun berhasil dinonaktifkan.')
      );

      setReloadKey((value) => value + 1);
    } catch (err) {
      setStatusAction(null);
      showToast('error', err.message || 'Gagal mengubah status akun.');
    } finally {
      setBusyUserId(null);
    }
  }

  return (
    <AdminLayout
      title="Data pengguna"
      subtitle="Kelola akun warga, pengelola, dan administrator LAPORMAS."
    >
      {error && (
        <div className="notice error" role="alert">
          <AlertTriangle size={18} />
          <span>{error}</span>
        </div>
      )}

      {toast && (
        <div
          className={`admin-profile-toast ${
            toast.type === 'error' ? 'is-error' : 'is-success'
          }`}
          role={toast.type === 'error' ? 'alert' : 'status'}
          aria-live="polite"
        >
          <span className="admin-profile-toast-icon">
            {toast.type === 'error' ? (
              <AlertTriangle size={21} />
            ) : (
              <CheckCircle2 size={21} />
            )}
          </span>

          <span className="admin-profile-toast-copy">
            <b>{toast.type === 'error' ? 'Gagal!' : 'Berhasil!'}</b>
            <small>{toast.message}</small>
          </span>

          <button
            type="button"
            aria-label="Tutup notifikasi"
            onClick={dismissToast}
          >
            <X size={15} />
          </button>
        </div>
      )}

      <div className="panel admin-user-panel admin-filter-panel">
        <div className="panel-heading admin-user-heading">
          <div>
            <h2>Daftar pengguna</h2>
            <p>
              Informasi dan pengelolaan akun yang terdaftar di LAPORMAS.
            </p>
          </div>

          <span className="area-chip">
            <Users size={15} />
            {users.length} pengguna
          </span>
        </div>

        <div className="admin-user-filters">
          <div className="admin-user-search">
            <Search size={17} />
            <input
              type="search"
              value={search}
              onChange={(event) => setSearch(event.target.value)}
              placeholder="Cari nama, email, telepon..."
              aria-label="Cari pengguna"
            />
          </div>

          <CustomSelect
            className="admin-filter-select"
            value={roleFilter}
            onChange={(event) => setRoleFilter(event.target.value)}
            aria-label="Filter role"
          >
            <option value="semua">Semua role</option>
            <option value="warga">Warga</option>
            <option value="pengelola">Pengelola</option>
            <option value="admin">Admin</option>
          </CustomSelect>

          <CustomSelect
            className="admin-filter-select"
            value={statusFilter}
            onChange={(event) => setStatusFilter(event.target.value)}
            aria-label="Filter status akun"
          >
            <option value="semua">Semua status</option>
            <option value="aktif">Aktif</option>
            <option value="nonaktif">Nonaktif</option>
          </CustomSelect>
        </div>

        {loading ? (
          <div className="screen-loading">
            Memuat data pengguna...
          </div>
        ) : filteredUsers.length > 0 ? (
          <div className="table-wrap">
            <table className="admin-user-table">
              <thead>
                <tr>
                  <th>Nama</th>
                  <th>Email</th>
                  <th>Telepon</th>
                  <th>Role</th>
                  <th>Wilayah</th>
                  <th>Status</th>
                  <th>Terdaftar</th>
                  <th>Aksi</th>
                </tr>
              </thead>

              <tbody>
                {filteredUsers.map((user) => {
                  const isActive = user.is_active !== false;
                  const role =
                    user.role === 'petugas' ? 'pengelola' : user.role;

                  return (
                    <tr key={user.user_id}>
                      <td>{user.name}</td>
                      <td>{user.email}</td>
                      <td>{user.phone || '-'}</td>

                      <td>
                        <span className={`role-pill role-${role}`}>{role}</span>
                      </td>

                      <td>
                        {[
                          user.village_name,
                          user.district_name,
                        ].filter(Boolean).join(', ') || '-'}
                      </td>

                      <td>
                        <span
                          className={`admin-user-status ${
                            isActive ? 'is-active' : 'is-inactive'
                          }`}
                        >
                          {isActive ? 'Aktif' : 'Nonaktif'}
                        </span>
                      </td>

                      <td>{formatDate(user.created_at)}</td>

                      <td>
                        <div className="admin-report-actions">
                          <button
                            type="button"
                            className="admin-report-action detail"
                            onClick={() => openDetail(user)}
                            title="Lihat detail pengguna"
                          >
                            <Eye size={14} />
                            Detail
                          </button>

                          <button
                            type="button"
                            className="admin-report-action edit"
                            onClick={() => openEdit(user)}
                            title="Edit pengguna"
                          >
                            <Pencil size={14} />
                            Edit
                          </button>

                          <button
                            type="button"
                            className={`admin-report-action ${
                              isActive ? 'deactivate' : 'activate'
                            }`}
                            onClick={() => handleToggleStatus(user)}
                            disabled={busyUserId === user.user_id}
                            title={
                              isActive
                                ? 'Nonaktifkan akun'
                                : 'Aktifkan akun'
                            }
                          >
                            {isActive ? (
                              <Ban size={14} />
                            ) : (
                              <RotateCcw size={14} />
                            )}
                            {isActive ? 'Nonaktifkan' : 'Aktifkan'}
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        ) : (
          <div className="empty-state">
            <Users />
            <b>
              {users.length === 0
                ? 'Belum ada data pengguna'
                : 'Pengguna tidak ditemukan'}
            </b>
            <span>
              {users.length === 0
                ? 'Data pengguna akan muncul setelah tersedia.'
                : 'Coba ubah kata kunci atau filter pencarian.'}
            </span>
          </div>
        )}

        {!loading && users.length > 0 && (
          <div className="admin-user-footer">
            Menampilkan {filteredUsers.length} dari {users.length} pengguna
          </div>
        )}
      </div>

      {modal && (
        <div
          className="admin-user-modal-backdrop"
          onMouseDown={(event) => {
            if (event.target === event.currentTarget) closeModal();
          }}
        >
          <div
            className="admin-user-modal"
            role="dialog"
            aria-modal="true"
            aria-labelledby="admin-user-modal-title"
          >
            <div className="admin-user-modal-header">
              <div>
                <h2 id="admin-user-modal-title">
                  {modal.type === 'edit'
                    ? 'Edit pengguna'
                    : 'Detail pengguna'}
                </h2>
                <p>
                  {modal.type === 'edit'
                    ? 'Perbarui informasi akun pengguna.'
                    : 'Informasi akun yang terdaftar di LAPORMAS.'}
                </p>
              </div>

              <button
                type="button"
                className="admin-user-modal-close"
                onClick={closeModal}
                disabled={saving}
                aria-label="Tutup"
              >
                <X size={20} />
              </button>
            </div>

            {modal.type === 'detail' ? (
              <div className="admin-user-detail">
                <div>
                  <span>Nama lengkap</span>
                  <b>{modal.user.name || '-'}</b>
                </div>
                <div>
                  <span>Email</span>
                  <b>{modal.user.email || '-'}</b>
                </div>
                <div>
                  <span>Nomor telepon</span>
                  <b>{modal.user.phone || '-'}</b>
                </div>
                <div>
                  <span>Role</span>
                  <b>
                    {modal.user.role === 'petugas'
                      ? 'Pengelola'
                      : modal.user.role}
                  </b>
                </div>
                <div>
                  <span>Alamat</span>
                  <b>{modal.user.address || '-'}</b>
                </div>
                <div>
                  <span>Wilayah</span>
                  <b>
                    {[
                      modal.user.village_name,
                      modal.user.district_name,
                      modal.user.regency_name,
                    ]
                      .filter(Boolean)
                      .join(', ') || '-'}
                  </b>
                </div>
                <div>
                  <span>Status akun</span>
                  <b>
                    {modal.user.is_active === false ? 'Nonaktif' : 'Aktif'}
                  </b>
                </div>
                <div>
                  <span>Tanggal terdaftar</span>
                  <b>{formatDate(modal.user.created_at)}</b>
                </div>

                <div className="admin-user-modal-footer">
                  <button
                    type="button"
                    className="admin-user-secondary-btn"
                    onClick={closeModal}
                  >
                    Tutup
                  </button>
                  <button
                    type="button"
                    className="admin-user-primary-btn"
                    onClick={() => openEdit(modal.user)}
                  >
                    <Pencil size={16} />
                    Edit data
                  </button>
                </div>
              </div>
            ) : (
              <form onSubmit={handleSave}>
                <div className="admin-user-form">
                  <label>
                    Nama lengkap
                    <input
                      type="text"
                      value={form.name}
                      onChange={(event) =>
                        setForm({ ...form, name: event.target.value })
                      }
                      required
                      maxLength={150}
                    />
                  </label>

                  <label>
                    Email
                    <input
                      type="email"
                      value={form.email}
                      onChange={(event) =>
                        setForm({ ...form, email: event.target.value })
                      }
                      required
                      maxLength={255}
                    />
                  </label>

                  <label>
                    Nomor telepon
                    <input
                      type="tel"
                      value={form.phone}
                      onChange={(event) =>
                        setForm({ ...form, phone: event.target.value })
                      }
                      maxLength={30}
                    />
                  </label>

                  <label>
                    Alamat
                    <textarea
                      rows={3}
                      value={form.address}
                      onChange={(event) =>
                        setForm({ ...form, address: event.target.value })
                      }
                      maxLength={1000}
                    />
                  </label>

                  <div className="admin-user-readonly">
                    Role akun: <b>
                      {modal.user.role === 'petugas'
                        ? 'Pengelola'
                        : modal.user.role}
                    </b>
                    <span>
                      Role tidak dapat diubah melalui formulir ini.
                    </span>
                  </div>
                </div>

                <div className="admin-user-modal-footer">
                  <button
                    type="button"
                    className="admin-user-secondary-btn"
                    onClick={closeModal}
                    disabled={saving}
                  >
                    Batal
                  </button>
                  <button
                    type="submit"
                    className="admin-user-primary-btn"
                    disabled={saving}
                  >
                    <Check size={16} />
                    {saving ? 'Menyimpan...' : 'Simpan perubahan'}
                  </button>
                </div>
              </form>
            )}
          </div>
        </div>
      )}
      {/* MODAL KONFIRMASI STATUS AKUN */}
      <AdminActionModal
        open={Boolean(statusAction)}
        title={
          statusAction?.nextStatus
            ? 'Aktifkan kembali akun?'
            : 'Nonaktifkan akun pengguna?'
        }
        description={
          statusAction?.nextStatus
            ? `Akun ${statusAction?.user?.name || 'pengguna'} akan dapat login dan menggunakan LAPORMAS kembali.`
            : `Akun ${statusAction?.user?.name || 'pengguna'} tidak akan bisa login, tetapi riwayat laporan dan datanya tetap tersimpan.`
        }
        tone={statusAction?.nextStatus ? 'success' : 'danger'}
        confirmLabel={
          statusAction?.nextStatus
            ? 'Aktifkan akun'
            : 'Nonaktifkan akun'
        }
        cancelLabel="Batal"
        onConfirm={confirmToggleStatus}
        onClose={() => {
          if (busyUserId === null) {
            setStatusAction(null);
          }
        }}
        loading={
          Boolean(
            statusAction &&
            busyUserId === statusAction.user.user_id
          )
        }
      />
    </AdminLayout>
  );
}
