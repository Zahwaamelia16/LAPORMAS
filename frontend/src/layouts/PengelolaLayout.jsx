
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
  X,
} from 'lucide-react';

import { useAuth } from '../auth';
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
  }, [location.pathname]);

  const handleLogout = () => {
    logout();
    navigate('/');
  };

  const isDesignedPage = [
    'dashboard pengelola',
    'laporan masuk',
    'panduan',
  ].includes(String(title || '').toLowerCase());

  return (
    <div className="manager-shell">
      <header className="manager-navbar">
        <div className="manager-nav-inner">

          {/* LOGO LAPORMAS */}
          <Link
            to="/pengelola"
            className="manager-brand"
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
            className="manager-mobile-menu"
            onClick={() => setMenuOpen((value) => !value)}
            aria-label={menuOpen ? 'Tutup menu' : 'Buka menu'}
            aria-expanded={menuOpen}
          >
            {menuOpen ? <X size={21} /> : <Menu size={21} />}
          </button>

          {/* NAVIGASI PENGELOLA */}
          <nav
            className={`manager-nav-links ${menuOpen ? 'is-open' : ''}`}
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

          {/* PROFIL DAN AREA TUGAS */}
          <div className="manager-nav-account">
            <div
              className="manager-account-label"
              title={`Pengelola · ${taskArea}`}
            >
              <MapPin size={14} />
              <span>Pengelola · {taskArea}</span>
            </div>

            <div className="manager-profile-pill">
              <span className="manager-account-avatar">
                {userInitial}
              </span>

              <span className="manager-profile-name">
                {firstName}
              </span>

              <ChevronDown size={15} />
            </div>

            <button
              type="button"
              className="manager-logout-button"
              onClick={handleLogout}
              aria-label="Keluar"
              title={`Keluar dari ${displayName}`}
            >
              <LogOut size={16} />
            </button>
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
