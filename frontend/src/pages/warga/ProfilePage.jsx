
import CustomSelect from '../../components/CustomSelect';

import { useEffect, useRef, useState } from 'react';
import {
  AlertTriangle,
  Camera,
  CheckCircle2,
  KeyRound,
  MapPin,
  Pencil,
  UserRound,
  X,
} from 'lucide-react';

import { api, imageUrl } from '../../api';
import { useAuth } from '../../auth';
import CitizenLayout from '../../layouts/WargaLayout';
import '../../styles/profile.css';

function profileFormFrom(user) {
  return {
    name: user?.name || '',
    phone: user?.citizen_phone || user?.phone || '',
    address: user?.address || '',
    area_id: user?.citizen_area_id || user?.area_id || '',
  };
}

const emptyPasswordForm = {
  current_password: '',
  new_password: '',
  confirm_password: '',
};

function normalizeUser(user) {
  return {
    ...user,
    role: user?.role === 'petugas' ? 'pengelola' : user?.role,
  };
}

function Message({ message }) {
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

export default function ProfilePageModule() {
  const { user, setUser } = useAuth();

  const avatarInputRef = useRef(null);

  const [areas, setAreas] = useState([]);
  const [profileModalOpen, setProfileModalOpen] = useState(false);
  const [passwordModalOpen, setPasswordModalOpen] = useState(false);

  const [form, setForm] = useState(() => profileFormFrom(user));
  const [saving, setSaving] = useState(false);
  const [profileMessage, setProfileMessage] = useState(null);

  const [avatarPreview, setAvatarPreview] = useState('');
  const [avatarUploading, setAvatarUploading] = useState(false);
  const [avatarMessage, setAvatarMessage] = useState(null);

  const [passwordForm, setPasswordForm] = useState(emptyPasswordForm);
  const [changingPassword, setChangingPassword] = useState(false);
  const [passwordMessage, setPasswordMessage] = useState(null);

  const initial =
    user?.name?.trim()?.charAt(0)?.toUpperCase() || 'W';

  const avatarSrc =
    avatarPreview ||
    (user?.avatar_url ? imageUrl(user.avatar_url) : '');

  const areaLabel = user?.village_name
    ? [user.village_name, user.district_name]
        .filter(Boolean)
        .join(', ')
    : '-';

  // Mengambil informasi profil dan daftar wilayah.
  useEffect(() => {
    let active = true;

    api('/auth/me')
      .then((data) => {
        if (active && data?.user) {
          setUser(normalizeUser(data.user));
        }
      })
      .catch(() => {});

    api('/areas')
      .then((data) => {
        if (active) setAreas(data.areas || []);
      })
      .catch(() => {
        if (active) setAreas([]);
      });

    return () => {
      active = false;
    };
  }, []);

  // Sinkronisasi data form ketika informasi pengguna berubah.
  useEffect(() => {
    if (!profileModalOpen) {
      setForm(profileFormFrom(user));
    }
  }, [user, profileModalOpen]);

  // Membersihkan URL preview foto sementara.
  useEffect(() => {
    return () => {
      if (avatarPreview?.startsWith('blob:')) {
        URL.revokeObjectURL(avatarPreview);
      }
    };
  }, [avatarPreview]);

  // Menutup overlay dengan tombol Escape.
  useEffect(() => {
    if (!profileModalOpen && !passwordModalOpen) return;

    const handleEscape = (event) => {
      if (event.key === 'Escape' && !saving && !changingPassword) {
        closeModals();
      }
    };

    window.addEventListener('keydown', handleEscape);

    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';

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

  // Membuka modal edit profil.
  const startEdit = () => {
    setForm(profileFormFrom(user));
    setProfileMessage(null);
    setProfileModalOpen(true);
  };

  // Menyimpan perubahan data profil.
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
          address: form.address.trim(),
          area_id: form.area_id
            ? Number(form.area_id)
            : null,
        },
      });

      setUser(normalizeUser(data.user));
      setProfileModalOpen(false);

      setProfileMessage({
        type: 'success',
        text: data.message || 'Profil berhasil diperbarui.',
      });
    } catch (error) {
      setProfileMessage({
        type: 'error',
        text: error.message,
      });
    } finally {
      setSaving(false);
    }
  };

  // Memilih dan mengunggah foto profil.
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

    const previewUrl = URL.createObjectURL(file);

    setAvatarPreview(previewUrl);
    setAvatarMessage(null);
    setAvatarUploading(true);

    try {
      const body = new FormData();
      body.append('avatar', file);

      const data = await api('/auth/me/avatar', {
        method: 'POST',
        body,
      });

      setUser(normalizeUser(data.user));

      setAvatarMessage({
        type: 'success',
        text: data.message || 'Foto profil berhasil diperbarui.',
      });
    } catch (error) {
      setAvatarMessage({
        type: 'error',
        text: error.message,
      });
    } finally {
      setAvatarPreview('');
      setAvatarUploading(false);
    }
  };

  // Membuka modal ganti kata sandi.
  const openPasswordModal = () => {
    setPasswordForm(emptyPasswordForm);
    setPasswordMessage(null);
    setPasswordModalOpen(true);
  };

  // Menyimpan kata sandi baru.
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

      setPasswordMessage({
        type: 'success',
        text: data.message || 'Kata sandi berhasil diganti.',
      });
    } catch (error) {
      setPasswordMessage({
        type: 'error',
        text: error.message,
      });
    } finally {
      setChangingPassword(false);
    }
  };

  return (
    <CitizenLayout
      title="Profil Saya"
      subtitle="Kelola informasi dan identitas akunmu di LAPORMAS"
      heroVariant="profile"
      heroContent={
        <div className="profile-hero-account">

        <div className="profile-hero-avatar-wrap">
          <div className="profile-hero-avatar">
            {avatarSrc ? (
              <img src={avatarSrc} alt="Foto profil pengguna" />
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
            <b>{user?.name || 'Warga LAPORMAS'}</b>
            <span>Warga terdaftar</span>
          </div>

          <button
            type="button"
            className="profile-photo-action"
            onClick={() => avatarInputRef.current?.click()}
            disabled={avatarUploading}
          >
            <Camera size={14} />
            {avatarUploading ? 'Mengunggah...' : 'Ubah foto'}
          </button>

        </div>
      }
    >
      <div className="profile-page">

        <Message message={avatarMessage} />

        {/* INFORMASI AKUN */}
        <section className="profile-card profile-information-card">

          <div className="profile-card-heading">
            <div>
              <span className="profile-section-eyebrow">
                INFORMASI PENGGUNA
              </span>
              <h2>Informasi Akun</h2>
              <p>
                Informasi pribadi yang terhubung dengan akun LAPORMAS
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

          <Message message={profileMessage} />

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
              <b>
                {user?.citizen_phone || user?.phone || '-'}
              </b>
            </div>

            <div>
              <span>Alamat</span>
              <b>{user?.address || '-'}</b>
            </div>

            <div>
              <span>Area tempat tinggal</span>
              <b>{areaLabel}</b>
            </div>

            <div>
              <span>Status area</span>
              <b>
                {user?.citizen_area_id || user?.area_id
                  ? 'Sudah dipilih'
                  : 'Belum dipilih'}
              </b>
            </div>
          </div>

          <div className="notice info profile-location-note">
            <MapPin size={17} />
            <span>
              Area profil digunakan sebagai informasi tempat tinggal,
              Setiap laporan tetap menggunakan GPS lokasi kejadian
              saat laporan dibuat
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
                Jaga keamanan akun dengan memperbarui kata sandi
                secara berkala.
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
            aria-labelledby="profile-edit-title"
          >
            <div className="profile-modal-heading">
              <div>
                <span className="profile-section-eyebrow">
                  PENGATURAN AKUN
                </span>
                <h2 id="profile-edit-title">Ubah Profil</h2>
                <p>Perbarui informasi pribadi akunmu</p>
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

            <Message message={profileMessage} />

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

              <div className="field-grid">
                <label>
                  Email
                  <input value={user?.email || ''} disabled />
                  <small className="field-note">
                    Email tidak dapat diubah.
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
              </div>

              <label>
                Alamat
                <textarea
                  rows="3"
                  value={form.address}
                  onChange={(event) =>
                    updateField('address', event.target.value)
                  }
                  placeholder="Nama jalan, nomor rumah, RT/RW"
                />
              </label>

              <label>
                Area tempat tinggal
                <CustomSelect
                  value={form.area_id}
                  onChange={(event) =>
                    updateField('area_id', event.target.value)
                  }
                >
                  <option value="">Pilih desa/kelurahan</option>
                  {areas.map((area) => (
                    <option
                      key={area.area_id}
                      value={area.area_id}
                    >
                      {area.village_name}, {area.district_name} (
                      {area.regency_name})
                    </option>
                  ))}
                </CustomSelect>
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
            aria-labelledby="profile-password-title"
          >
            <div className="profile-modal-heading">
              <div>
                <span className="profile-section-eyebrow">
                  KEAMANAN AKUN
                </span>
                <h2 id="profile-password-title">
                  Ganti Kata Sandi
                </h2>
                <p>
                  Buat kata sandi baru untuk menjaga keamanan akunmu.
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

            <Message message={passwordMessage} />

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

    </CitizenLayout>
  );
}
