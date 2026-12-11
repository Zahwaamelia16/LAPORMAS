import { useToast } from '../../components/ToastProvider';
import { useEffect, useRef, useState } from 'react';
import {
  AlertTriangle,
  Camera,
  CheckCircle2,
  KeyRound,
  Pencil,
  ShieldCheck,
  X,
} from 'lucide-react';

import { api, imageUrl } from '../../api';
import { useAuth } from '../../auth';
import AdminLayout from '../../layouts/AdminLayout';
import '../../styles/profile.css';

const emptyPasswordForm = {
  current_password: '',
  new_password: '',
  confirm_password: '',
};

function profileFormFrom(user) {
  return {
    name: user?.name || '',
    phone: user?.phone || user?.citizen_phone || '',
  };
}

function ProfileMessage({ message }) {
  if (!message) return null;

  const Icon =
    message.type === 'success' ? CheckCircle2 : AlertTriangle;

  return (
    <div className={`notice ${message.type}`} role="status">
      <Icon size={17} />
      <span>{message.text}</span>
    </div>
  );
}

export default function AdminProfilePage() {
  const { showToast } = useToast();
  const { user, setUser } = useAuth();
  const avatarInputRef = useRef(null);

  const [form, setForm] = useState(() => profileFormFrom(user));
  const [passwordForm, setPasswordForm] = useState(emptyPasswordForm);

  const [profileModalOpen, setProfileModalOpen] = useState(false);
  const [passwordModalOpen, setPasswordModalOpen] = useState(false);

  const [saving, setSaving] = useState(false);
  const [changingPassword, setChangingPassword] = useState(false);
  const [avatarUploading, setAvatarUploading] = useState(false);

  const [profileMessage, setProfileMessage] = useState(null);
  const [avatarMessage, setAvatarMessage] = useState(null);
  const [passwordMessage, setPasswordMessage] = useState(null);
  const [avatarPreview, setAvatarPreview] = useState('');
  const [toast, setToast] = useState('');
  const toastTimerRef = useRef(null);


  const initial =
    user?.name?.trim()?.charAt(0)?.toUpperCase() || 'A';

  const avatarSrc =
    avatarPreview ||
    (user?.avatar_url ? imageUrl(user.avatar_url) : '');

  // Menampilkan notifikasi sukses sementara.
  const showSuccessToast = (message) => {
    if (toastTimerRef.current) {
      window.clearTimeout(toastTimerRef.current);
    }

    const cleanMessage = String(message || '')
      .trim()
      .replace(/[.!?…]+$/, '');

    setToast(cleanMessage);

    toastTimerRef.current = window.setTimeout(() => {
      setToast('');
      toastTimerRef.current = null;
    }, 3500);
  };

  // Membersihkan timer saat halaman ditutup.
  useEffect(() => {
    return () => {
      if (toastTimerRef.current) {
        window.clearTimeout(toastTimerRef.current);
      }
    };
  }, []);

  // Memuat profil terbaru dari server.
  useEffect(() => {
    let active = true;

    api('/auth/me')
      .then((data) => {
        if (active && data?.user) {
          setUser(data.user);
        }
      })
      .catch((error) => {
        if (active) {
          setProfileMessage({
            type: 'error',
            text: error.message || 'Gagal memuat profil administrator.',
          });
        }
      });

    return () => {
      active = false;
    };
  }, [setUser]);

  // Sinkronisasi form profil.
  useEffect(() => {
    if (!profileModalOpen) {
      setForm(profileFormFrom(user));
    }
  }, [user, profileModalOpen]);

  // Membersihkan URL foto sementara.
  useEffect(() => {
    return () => {
      if (avatarPreview.startsWith('blob:')) {
        URL.revokeObjectURL(avatarPreview);
      }
    };
  }, [avatarPreview]);

  // Menutup modal dengan tombol Escape.
  useEffect(() => {
    if (!profileModalOpen && !passwordModalOpen) return;

    const handleEscape = (event) => {
      if (
        event.key === 'Escape' &&
        !saving &&
        !changingPassword
      ) {
        closeModals();
      }
    };

    const previousOverflow = document.body.style.overflow;

    document.body.style.overflow = 'hidden';
    window.addEventListener('keydown', handleEscape);

    return () => {
      window.removeEventListener('keydown', handleEscape);
      document.body.style.overflow = previousOverflow;
    };
  }, [
    profileModalOpen,
    passwordModalOpen,
    saving,
    changingPassword,
  ]);

  const closeModals = () => {
    if (saving || changingPassword) return;

    setProfileModalOpen(false);
    setPasswordModalOpen(false);
    setProfileMessage(null);
    setPasswordMessage(null);
  };

  const updateField = (key, value) => {
    setForm((current) => ({
      ...current,
      [key]: value,
    }));
  };

  const startEdit = () => {
    setForm(profileFormFrom(user));
    setProfileMessage(null);
    setProfileModalOpen(true);
  };

  // Memperbarui nama dan nomor telepon.
  const saveProfile = async (event) => {
    event.preventDefault();
    setProfileMessage(null);

    if (!form.name.trim()) {
      setProfileMessage({
        type: 'error',
        text: 'Nama lengkap wajib diisi.',
      });
      return;
    }

    setSaving(true);

    try {
      const data = await api('/auth/me', {
        method: 'PATCH',
        body: {
          name: form.name.trim(),
          phone: form.phone.trim(),
        },
      });

      setUser(data.user);
      setProfileModalOpen(false);

      setProfileMessage(null);
      showSuccessToast(
        data.message || 'Profil berhasil diperbarui.'
      );
    } catch (error) {
      setProfileMessage({
        type: 'error',
        text: error.message || 'Gagal memperbarui profil.',
      });
    } finally {
      setSaving(false);
    }
  };

  // Mengunggah foto profil admin.
  const handleAvatarUpload = async (event) => {
    const file = event.target.files?.[0];
    event.target.value = '';

    if (!file) return;

    const allowedTypes = [
      'image/jpeg',
      'image/png',
      'image/webp',
    ];

    if (!allowedTypes.includes(file.type)) {
      setAvatarMessage({
        type: 'error',
        text: 'Foto harus berformat JPG, PNG, atau WEBP.',
      });
      return;
    }

    if (file.size > 5 * 1024 * 1024) {
      setAvatarMessage({
        type: 'error',
        text: 'Ukuran foto maksimal 5 MB.',
      });
      return;
    }

    setAvatarPreview(URL.createObjectURL(file));
    setAvatarMessage(null);
    setAvatarUploading(true);

    try {
      const body = new FormData();
      body.append('avatar', file);

      const data = await api('/auth/me/avatar', {
        method: 'POST',
        body,
      });

      setUser(data.user);

      setAvatarMessage(null);
      showSuccessToast(
        data.message || 'Foto profil berhasil diperbarui.'
      );
    } catch (error) {
      setAvatarMessage({
        type: 'error',
        text: error.message || 'Gagal mengunggah foto profil.',
      });
    } finally {
      setAvatarPreview('');
      setAvatarUploading(false);
    }
  };

  const openPasswordModal = () => {
    setPasswordForm(emptyPasswordForm);
    setPasswordMessage(null);
    setPasswordModalOpen(true);
  };

  // Mengganti kata sandi administrator.
  const savePassword = async (event) => {
    event.preventDefault();
    setPasswordMessage(null);

    if (!passwordForm.current_password) {
      setPasswordMessage({
        type: 'error',
        text: 'Masukkan kata sandi lama.',
      });
      return;
    }

    if (passwordForm.new_password.length < 8) {
      setPasswordMessage({
        type: 'error',
        text: 'Kata sandi baru minimal 8 karakter.',
      });
      return;
    }

    if (
      passwordForm.new_password !==
      passwordForm.confirm_password
    ) {
      setPasswordMessage({
        type: 'error',
        text: 'Konfirmasi kata sandi baru belum sama.',
      });
      return;
    }

    setChangingPassword(true);

    try {
      const data = await api('/auth/me/password', {
        method: 'PATCH',
        body: {
          current_password: passwordForm.current_password,
          new_password: passwordForm.new_password,
        },
      });

      setPasswordForm(emptyPasswordForm);
      setPasswordModalOpen(false);

      setProfileMessage(null);
      showSuccessToast(
        data.message || 'Kata sandi berhasil diganti.'
      );
    } catch (error) {
      setPasswordMessage({
        type: 'error',
        text: error.message || 'Gagal mengganti kata sandi.',
      });
    } finally {
      setChangingPassword(false);
    }
  };

  return (
    <AdminLayout
      title="Profil Saya"
      subtitle="Kelola informasi dan identitas akun administrator LAPORMAS"
      heroContent={
        <div className="profile-hero-account admin-profile-hero-account">
          <div className="profile-hero-avatar-wrap">
            <div className="profile-hero-avatar">
              {avatarSrc ? (
                <img
                  src={avatarSrc}
                  alt="Foto profil administrator"
                />
              ) : (
                initial
              )}
            </div>

            <input
              ref={avatarInputRef}
              type="file"
              accept="image/jpeg,image/png,image/webp"
              onChange={handleAvatarUpload}
              hidden
            />
          </div>

          <div className="profile-hero-identity">
            <b>{user?.name || 'Administrator LAPORMAS'}</b>
            <span>
              Administrator | {user?.email || '-'}
            </span>
          </div>

          <button
            type="button"
            className="profile-photo-action"
            onClick={() => avatarInputRef.current?.click()}
            disabled={avatarUploading}
          >
            {avatarUploading ? (
              <span className="profile-upload-spinner" />
            ) : (
              <Camera size={14} />
            )}
            {avatarUploading ? 'Mengunggah...' : 'Ubah foto'}
          </button>
        </div>
      }
    >
      {toast && (
        <div
          className="admin-profile-toast"
          role="status"
          aria-live="polite"
          key={toast}
        >
          <span className="admin-profile-toast-icon">
            <CheckCircle2 size={21} />
          </span>

          <span className="admin-profile-toast-copy">
            <b>Berhasil!</b>
            <small>{toast}</small>
          </span>

          <button
            type="button"
            aria-label="Tutup notifikasi"
            onClick={() => {
              if (toastTimerRef.current) {
                window.clearTimeout(toastTimerRef.current);
              }

              toastTimerRef.current = null;
              setToast('');
            }}
          >
            <X size={15} />
          </button>
        </div>
      )}

      <div className="profile-page admin-profile-page">

        <ProfileMessage message={avatarMessage} />

        {/* INFORMASI ADMINISTRATOR */}
        <section className="profile-card profile-information-card">
          <div className="profile-card-heading">
            <div>
              <span className="profile-section-eyebrow">
                INFORMASI ADMINISTRATOR
              </span>
              <h2>Informasi Akun</h2>
              <p>
                Informasi identitas dan akses administrator LAPORMAS.
              </p>
            </div>

            <button
              type="button"
              className="profile-edit-button"
              onClick={startEdit}
            >
              <Pencil size={14} />
              Ubah Profil
            </button>
          </div>

          <ProfileMessage message={profileMessage} />

          <div className="profile-grid">
            <div>
              <span>Nama lengkap</span>
              <b>{user?.name || '-'}</b>
            </div>

            <div>
              <span>Email</span>
              <b>{user?.email || '-'}</b>
            </div>

            <div>
              <span>Nomor telepon</span>
              <b>{user?.phone || user?.citizen_phone || '-'}</b>
            </div>

            <div>
              <span>Role akun</span>
              <b>Administrator</b>
            </div>

            <div>
              <span>ID pengguna</span>
              <b>{user?.user_id || '-'}</b>
            </div>

            <div>
              <span>Status akun</span>
              <b>
                {user?.is_active === false ? 'Nonaktif' : 'Aktif'}
              </b>
            </div>
          </div>

          <div className="notice info admin-profile-info-note">
            <ShieldCheck size={17} />
            <span>
              Akun administrator memiliki akses pengawasan laporan,
              verifikasi pengelola, dan manajemen pengguna.
              Email akun tidak dapat diubah melalui halaman profil.
            </span>
          </div>
        </section>

        {/* KEAMANAN AKUN */}
        <section className="profile-security-card">
          <div className="profile-security-information">
            <span className="profile-security-icon">
              <KeyRound size={19} />
            </span>

            <div>
              <h3>Keamanan Akun</h3>
              <p>
                Perbarui kata sandi secara berkala untuk menjaga
                keamanan akses administrator.
              </p>
            </div>
          </div>

          <button
            type="button"
            className="profile-security-button"
            onClick={openPasswordModal}
          >
            <KeyRound size={14} />
            Ganti Kata Sandi
          </button>
        </section>
      </div>

      {/* MODAL EDIT PROFIL */}
      {profileModalOpen && (
        <div
          className="profile-modal-backdrop"
          onMouseDown={(event) => {
            if (
              event.target === event.currentTarget &&
              !saving
            ) {
              closeModals();
            }
          }}
        >
          <section
            className="profile-modal"
            role="dialog"
            aria-modal="true"
            aria-labelledby="admin-profile-edit-title"
          >
            <div className="profile-modal-heading">
              <div>
                <span className="profile-section-eyebrow">
                  PENGATURAN AKUN
                </span>
                <h2 id="admin-profile-edit-title">Ubah Profil</h2>
                <p>Perbarui informasi pribadi administrator.</p>
              </div>

              <button
                type="button"
                className="profile-modal-close"
                onClick={closeModals}
                disabled={saving}
                aria-label="Tutup"
              >
                <X size={19} />
              </button>
            </div>

            <ProfileMessage message={profileMessage} />

            <form
              className="form-stack profile-modal-form"
              onSubmit={saveProfile}
            >
              <label>
                Nama lengkap *
                <input
                  value={form.name}
                  onChange={(event) =>
                    updateField('name', event.target.value)
                  }
                  maxLength={150}
                  required
                />
              </label>

              <label>
                Email
                <input value={user?.email || ''} disabled />
                <small className="field-note">
                  Email administrator tidak dapat diubah.
                </small>
              </label>

              <label>
                Nomor telepon
                <input
                  value={form.phone}
                  onChange={(event) =>
                    updateField('phone', event.target.value)
                  }
                  placeholder="Contoh: 081234567890"
                  inputMode="tel"
                />
              </label>

              <div className="profile-modal-actions">
                <button
                  type="button"
                  className="btn btn-ghost"
                  onClick={closeModals}
                  disabled={saving}
                >
                  Batal
                </button>

                <button
                  type="submit"
                  className="btn btn-primary"
                  disabled={saving}
                >
                  {saving ? 'Menyimpan...' : 'Simpan Perubahan'}
                </button>
              </div>
            </form>
          </section>
        </div>
      )}

      {/* MODAL GANTI KATA SANDI */}
      {passwordModalOpen && (
        <div
          className="profile-modal-backdrop"
          onMouseDown={(event) => {
            if (
              event.target === event.currentTarget &&
              !changingPassword
            ) {
              closeModals();
            }
          }}
        >
          <section
            className="profile-modal profile-password-modal"
            role="dialog"
            aria-modal="true"
            aria-labelledby="admin-password-title"
          >
            <div className="profile-modal-heading">
              <div>
                <span className="profile-section-eyebrow">
                  KEAMANAN AKUN
                </span>
                <h2 id="admin-password-title">Ganti Kata Sandi</h2>
                <p>
                  Buat kata sandi baru untuk akun administrator.
                </p>
              </div>

              <button
                type="button"
                className="profile-modal-close"
                onClick={closeModals}
                disabled={changingPassword}
                aria-label="Tutup"
              >
                <X size={19} />
              </button>
            </div>

            <ProfileMessage message={passwordMessage} />

            <form
              className="form-stack profile-modal-form"
              onSubmit={savePassword}
            >
              <label>
                Kata sandi lama
                <input
                  type="password"
                  autoComplete="current-password"
                  value={passwordForm.current_password}
                  onChange={(event) =>
                    setPasswordForm((current) => ({
                      ...current,
                      current_password: event.target.value,
                    }))
                  }
                  placeholder="Masukkan kata sandi lama"
                  required
                />
              </label>

              <label>
                Kata sandi baru
                <input
                  type="password"
                  autoComplete="new-password"
                  value={passwordForm.new_password}
                  onChange={(event) =>
                    setPasswordForm((current) => ({
                      ...current,
                      new_password: event.target.value,
                    }))
                  }
                  placeholder="Minimal 8 karakter"
                  minLength={8}
                  required
                />
              </label>

              <label>
                Konfirmasi kata sandi baru
                <input
                  type="password"
                  autoComplete="new-password"
                  value={passwordForm.confirm_password}
                  onChange={(event) =>
                    setPasswordForm((current) => ({
                      ...current,
                      confirm_password: event.target.value,
                    }))
                  }
                  placeholder="Ulangi kata sandi baru"
                  required
                />
              </label>

              <div className="profile-modal-actions">
                <button
                  type="button"
                  className="btn btn-ghost"
                  onClick={closeModals}
                  disabled={changingPassword}
                >
                  Batal
                </button>

                <button
                  type="submit"
                  className="btn btn-primary"
                  disabled={changingPassword}
                >
                  {changingPassword
                    ? 'Menyimpan...'
                    : 'Simpan Kata Sandi'}
                </button>
              </div>
            </form>
          </section>
        </div>
      )}
    </AdminLayout>
  );
}
