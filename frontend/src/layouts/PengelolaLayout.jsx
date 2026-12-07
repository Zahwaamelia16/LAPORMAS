
import { useEffect, useState } from 'react';
import {
  Link,
  NavLink,
  useLocation,
  useNavigate,
} from 'react-router-dom';
import {
  ChevronDown,
  LogOut,
  MapPin,
  Menu,
  UserRound,
  X,
} from 'lucide-react';

import { useAuth } from '../auth';
import { imageUrl } from '../api';
import '../styles/pengelola.css';
import SiteFooter from '../components/SiteFooter';

const pengelolaLinks = [
  { to: '/pengelola', label: 'Dashboard', end: true },
  { to: '/pengelola/laporan', label: 'Laporan Masuk' },
  { to: '/pengelola/laporan-publik', label: 'Laporan Publik' },
  { to: '/pengelola/panduan', label: 'Panduan' },
];

export default function PengelolaLayout({ title, subtitle, children }) {
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();

  const [menuOpen, setMenuOpen] = useState(false);
  const [profileOpen, setProfileOpen] = useState(false);

  const userInitial =
    user?.name?.trim()?.charAt(0).toUpperCase() || 'P';

  const firstName =
    user?.name?.trim()?.split(' ')[0] || 'Pengelola';

  const displayName = user?.name || 'Pengelola LAPORMAS';

  const taskArea = [
    user?.task_district,
    user?.task_village,
  ].filter(Boolean).join(', ') || 'Area tugas';

  useEffect(() => {
    setMenuOpen(false);
    setProfileOpen(false);
  }, [location.pathname]);

  const handleLogout = () => {
    setProfileOpen(false);
    logout();
    navigate('/');
  };

  const isDesignedPage = [
    'dashboard pengelola',
    'laporan masuk',
    'panduan',
    'profil saya',
  ].includes(String(title || '').toLowerCase());

  return (
    <div className="manager-shell">
      <header className="site-header manager-navbar">
        <div className="container nav-inner manager-nav-inner">

          {/* LOGO LAPORMAS */}
          <Link
            to="/pengelola"
            className="brand brand-mark manager-brand"
            aria-label="Dashboard Pengelola LAPORMAS"
          >
            <img
              src="/images/logo utama.png"
              alt="LAPORMAS"
            />
          </Link>

          {/* MENU MOBILE */}
          <button
            type="button"
            className="mobile-menu manager-mobile-menu"
            onClick={() => setMenuOpen((value) => !value)}
            aria-label={menuOpen ? 'Tutup menu' : 'Buka menu'}
            aria-expanded={menuOpen}
          >
            {menuOpen ? <X size={21} /> : <Menu size={21} />}
          </button>

          {/* NAVIGASI PENGELOLA */}
          <nav
            className={`nav-links manager-nav-links ${menuOpen ? 'open is-open' : ''}`}
            aria-label="Navigasi pengelola"
          >
            {pengelolaLinks.map(({ to, label, end }) => (
              <NavLink
                to={to}
                end={end}
                key={to}
                onClick={() => setMenuOpen(false)}
                className={({ isActive }) =>
                  `manager-nav-link ${isActive ? 'active' : ''}`
                }
              >
                {label}
              </NavLink>
            ))}
          </nav>

          {/* LOKASI DAN DROPDOWN PROFIL */}
          <div className="nav-actions manager-nav-account">

            <div
              className="manager-account-label"
              title={`Area tugas: ${taskArea}`}
            >
              <MapPin size={14} />
              <span>{taskArea}</span>
            </div>

            <div className="nav-profile manager-profile-dropdown">
              <button
                type="button"
                className="nav-profile-trigger manager-profile-pill"
                onClick={() => setProfileOpen((value) => !value)}
                aria-expanded={profileOpen}
                aria-haspopup="menu"
                aria-label="Menu profil pengelola"
              >
                <span className="nav-profile-avatar manager-account-avatar">
                  {user?.avatar_url ? (
                    <img
                      src={imageUrl(user.avatar_url)}
                      alt=""
                    />
                  ) : (
                    userInitial
                  )}
                </span>

                <span className="nav-profile-name manager-profile-name">
                  {firstName}
                </span>

                <ChevronDown size={15} />
              </button>

              {profileOpen && (
                <div className="nav-profile-menu manager-profile-menu" role="menu">
                  <div className="nav-profile-menu-user manager-profile-menu-user">
                    <b>{displayName}</b>
                    <span>
                      {user?.email || 'Akun Pengelola LAPORMAS'}
                    </span>
                  </div>

                  <Link
                    to="/pengelola/profil"
                    className="manager-profile-menu-link"
                    role="menuitem"
                    onClick={() => setProfileOpen(false)}
                  >
                    <UserRound size={16} />
                    Profil Saya
                  </Link>

                  <button
                    type="button"
                    className="manager-profile-menu-logout"
                    onClick={handleLogout}
                    role="menuitem"
                  >
                    <LogOut size={16} />
                    Keluar
                  </button>
                </div>
              )}
            </div>

          </div>

        </div>
      </header>

      <main className="manager-main">
        {!isDesignedPage && title && (
          <div className="manager-route-heading">
            <h1>{title}</h1>
            <p>{subtitle}</p>
          </div>
        )}

        {children}
      </main>
      <SiteFooter />
    </div>
  );
}
