import { useState } from 'react';
import { Link, NavLink, useNavigate } from 'react-router-dom';
import {
  LayoutDashboard,
  ClipboardList,
  ShieldCheck,
  Users,
  Settings,
  UserRound,
  LogOut,
  ChevronLeft,
  ChevronRight,
} from 'lucide-react';
import { useAuth } from '../auth';
import { imageUrl } from '../api';

const adminLinks = [
  ['/admin', 'Dashboard', LayoutDashboard],
  ['/admin/laporan', 'Manajemen laporan', ClipboardList],
  ['/admin/verifikasi', 'Verifikasi pengelola', ShieldCheck],
  ['/admin/pengguna', 'Manajemen pengguna', Users],
  ['/admin/data-master', 'Pengelolaan Data', Settings],
];

export default function AdminLayout({
  title,
  subtitle,
  heroContent,
  hideHero = false,
  contentClassName = '',
  children,
}) {
  const { user, logout } = useAuth();
  const navigate = useNavigate();

  const [collapsed, setCollapsed] = useState(() => {
    try {
      return localStorage.getItem('lapormas-admin-sidebar') === 'collapsed';
    } catch {
      return false;
    }
  });

  const [sidebarTransitioning, setSidebarTransitioning] = useState(false);

  const toggleSidebar = () => {
    setSidebarTransitioning(true);
    setCollapsed((current) => {
      const next = !current;

      try {
        localStorage.setItem(
          'lapormas-admin-sidebar',
          next ? 'collapsed' : 'expanded'
        );
      } catch {
        // Sidebar tetap dapat digunakan meskipun storage tidak tersedia.
      }

      return next;
    });
  };

  const positionSidebarTooltip = (event) => {
    if (!collapsed) return;

    const rect = event.currentTarget.getBoundingClientRect();

    event.currentTarget.style.setProperty(
      '--admin-tooltip-top',
      `${rect.top + rect.height / 2}px`
    );
  };

  const handleLogout = () => {
    logout();
    navigate('/');
  };

  return (
    <div
      className={`workspace admin-workspace ${
        collapsed ? 'admin-sidebar-collapsed' : ''
      } ${sidebarTransitioning ? 'admin-sidebar-transitioning' : ''}`}
    >
      {/* SIDEBAR ADMIN */}
      <aside
        className="workspace-sidebar admin-sidebar"
        onTransitionEnd={(event) => {
          if (
            event.target === event.currentTarget &&
            event.propertyName === 'width'
          ) {
            setSidebarTransitioning(false);
          }
        }}
        onTransitionCancel={(event) => {
          if (
            event.target === event.currentTarget &&
            event.propertyName === 'width'
          ) {
            setSidebarTransitioning(false);
          }
        }}
      >

        {/* LOGO DAN TOMBOL SIDEBAR */}
        <div className="admin-sidebar-header">
          <Link to="/admin" className="brand admin-brand">
            <img
              src="/images/logo.png"
              alt="LAPORMAS"
            />
          </Link>

          <button
            type="button"
            className="admin-sidebar-toggle"
            onClick={toggleSidebar}
            aria-label={collapsed ? 'Buka sidebar' : 'Tutup sidebar'}
            aria-expanded={!collapsed}
            title={collapsed ? 'Buka sidebar' : 'Tutup sidebar'}
          >
            {collapsed
              ? <ChevronRight size={19} />
              : <ChevronLeft size={19} />
            }
          </button>
        </div>

        {/* PROFIL ADMIN DI SIDEBAR */}
        <Link
          to="/admin/profil"
          className="workspace-user admin-sidebar-profile"
          aria-label="Profil administrator"
          data-sidebar-tooltip="Profil administrator"
          onMouseEnter={positionSidebarTooltip}
          onFocus={positionSidebarTooltip}
        >
          <div className="avatar admin-profile-avatar">
            {user?.avatar_url ? (
              <img
                src={imageUrl(user.avatar_url)}
                alt="Foto profil administrator"
              />
            ) : (
              <UserRound size={21} aria-hidden="true" />
            )}
          </div>

          <div>
            <b>{user?.name || 'Admin LAPORMAS'}</b>

          </div>
        </Link>

        <div className="admin-nav-label">
          MENU UTAMA
        </div>

        <nav
          id="admin-navigation"
          aria-label="Navigasi administrator"
        >
          {adminLinks.map(([to, label, Icon]) => (
            <NavLink
              end
              to={to}
              key={to}
              aria-label={label}
              data-sidebar-tooltip={label}
              onMouseEnter={positionSidebarTooltip}
              onFocus={positionSidebarTooltip}
            >
              <Icon size={19} aria-hidden="true" />
              <span>{label}</span>
            </NavLink>
          ))}
        </nav>

        {/* KELUAR */}
        <div className="sidebar-bottom">
          <button
            type="button"
            onClick={handleLogout}
            aria-label="Keluar"
            data-sidebar-tooltip="Keluar"
            onMouseEnter={positionSidebarTooltip}
            onFocus={positionSidebarTooltip}
          >
            <LogOut size={18} aria-hidden="true" />
            <span>Keluar</span>
          </button>
        </div>

      </aside>

      {/* AREA UTAMA ADMIN */}
      <main className="workspace-main admin-main">

        {/* HEADER DASHBOARD */}
        {!hideHero && (
          <header
            className={`admin-hero ${
              heroContent ? 'admin-hero-with-content' : ''
            }`}
          >
            <div className="admin-hero-inner">
              <div className="admin-hero-copy">
                <h1>{title}</h1>
                <p>{subtitle}</p>
              </div>

              {heroContent && (
                <div className="admin-hero-content">
                  {heroContent}
                </div>
              )}
            </div>
          </header>
        )}

        {/* KONTEN HALAMAN */}
        <div className={`workspace-content admin-content ${contentClassName}`.trim()}>
          {children}
        </div>

      </main>
    </div>
  );
}
