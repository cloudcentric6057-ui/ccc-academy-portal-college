import React, { useState, useEffect, useRef } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import Icon from '../components/common/Icon.jsx';
import { Avatar } from '../components/common/Avatar.jsx';
import { useAuth, ROLE_LABELS, homePathForRole } from '../contexts/AuthContext.jsx';
import { useToast } from '../context/ToastContext.jsx';
import { notificationsService } from '../services/portal.service.js';
import { btnClass } from '../utils/uiClasses.js';

export default function Topbar({ title, onToggleNav }) {
  const { user, roleCode, logout } = useAuth();
  const showToast = useToast();
  const navigate = useNavigate();

  const [menuOpen, setMenuOpen] = useState(false);
  const [notifOpen, setNotifOpen] = useState(false);
  const [notifications, setNotifications] = useState([]);
  const menuRef = useRef(null);
  const notifRef = useRef(null);

  useEffect(() => {
    notificationsService.list().then(setNotifications).catch(() => {});
  }, []);

  useEffect(() => {
    const onDocClick = (e) => {
      if (menuRef.current && !menuRef.current.contains(e.target)) setMenuOpen(false);
      if (notifRef.current && !notifRef.current.contains(e.target)) setNotifOpen(false);
    };
    const onKey = (e) => {
      if (e.key === 'Escape') {
        setMenuOpen(false);
        setNotifOpen(false);
      }
    };
    document.addEventListener('click', onDocClick);
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('click', onDocClick);
      document.removeEventListener('keydown', onKey);
    };
  }, []);

  const unreadCount = notifications.filter((n) => !n.isRead).length;

  const handleMarkAllRead = async () => {
    await notificationsService.markAllRead();
    setNotifications((prev) => prev.map((n) => ({ ...n, isRead: true })));
  };

  const handleLogout = async () => {
    setMenuOpen(false);
    await logout();
    navigate('/login');
    showToast('You have been signed out.');
  };

  const isAdmin = roleCode === 'ADMIN' || roleCode === 'SUPER_ADMIN';
  const showMobileBrandLogo = roleCode === 'STUDENT' || roleCode === 'COLLEGE_COORDINATOR';

  return (
    <header className="h-[68px] bg-white/92 backdrop-blur-[8px] border-b border-[#dfe8ed] flex items-center gap-4 px-7 max-lg:px-4 sticky top-0 z-50">
      <button
        type="button"
        className={`${btnClass('ghost', { icon: true })} lg:!hidden`}
        aria-label="Open navigation"
        onClick={onToggleNav}
      >
        <Icon name="menu" size={22} />
      </button>

      {!isAdmin ? (
        <>
          <Link
            to={homePathForRole(roleCode)}
            className={`${
              showMobileBrandLogo ? 'inline-flex lg:hidden' : 'inline-flex'
            } items-center shrink-0 hover:!no-underline`}
            aria-label="CloudCentric Academy Dashboard"
          >
            <img
              src="/assets/cloudcentric-academy-logo.png"
              alt="CloudCentric Academy"
              className="h-[28px] sm:h-[30px] w-auto object-contain"
            />
          </Link>

          <div
            className={`h-5 w-px bg-[#dfe8ef] shrink-0 ${
              showMobileBrandLogo ? 'block lg:hidden' : 'hidden sm:block'
            }`}
            aria-hidden="true"
          />
        </>
      ) : null}

      <div className="text-[13px] text-[#4d595e] font-semibold truncate">
        {ROLE_LABELS[roleCode] || roleCode} <span aria-hidden="true">/</span>{' '}
        <b className="text-[#1b2124]">{title || ''}</b>
      </div>

      <div className="ml-auto flex items-center gap-2">
        <div className="relative" ref={notifRef}>
          <button
            type="button"
            className={`${btnClass('ghost', { icon: true })} relative`}
            aria-label="Notifications"
            onClick={() => setNotifOpen((o) => !o)}
          >
            <Icon name="bell" size={18} />
            {unreadCount > 0 ? (
              <span className="absolute -top-0.5 -right-0.5 min-w-[16px] h-4 px-1 rounded-full bg-[#e5484d] text-white text-[10px] font-bold grid place-items-center">
                {unreadCount}
              </span>
            ) : null}
          </button>
          {notifOpen ? (
            <div className="absolute right-0 top-[calc(100%+8px)] bg-white border border-[#dfe8ed] rounded-[14px] shadow-[var(--shadow-1)] w-[320px] p-3 z-[70]">
              <div className="flex items-center justify-between mb-2">
                <b className="text-[13px]">Notifications</b>
                {unreadCount > 0 ? (
                  <button
                    type="button"
                    className="text-[12px] text-[#1a6fe0] font-semibold bg-transparent border-0"
                    onClick={handleMarkAllRead}
                  >
                    Mark all read
                  </button>
                ) : null}
              </div>
              <div className="max-h-[260px] overflow-y-auto space-y-2">
                {notifications.length ? (
                  notifications.slice(0, 8).map((n) => (
                    <div
                      key={n.id}
                      className={`p-2 rounded-[8px] text-[12px] ${n.isRead ? 'bg-[#f8fbfc]' : 'bg-[#e6f0fe]'}`}
                    >
                      <b className="block text-[#1b2124]">{n.title}</b>
                      <p className="text-[#4d595e] mt-0.5">{n.message}</p>
                    </div>
                  ))
                ) : (
                  <p className="text-[12px] text-[#4d595e] py-3 text-center">No notifications</p>
                )}
              </div>
            </div>
          ) : null}
        </div>

        <div className="relative" ref={menuRef}>
          <button
            type="button"
            className="flex items-center gap-2.5 bg-transparent border-0 py-1 pr-1.5 pl-1 rounded-[50px] hover:bg-[#ebf2f5]"
            aria-haspopup="true"
            aria-expanded={menuOpen}
            onClick={() => setMenuOpen((o) => !o)}
          >
            <Avatar name={user?.fullName || 'User'} />
            <span className="text-left leading-[1.25] max-sm:hidden">
              <b className="block text-[13px]">{user?.fullName}</b>
              <span className="text-[11px] text-[#4d595e]">{ROLE_LABELS[roleCode] || roleCode}</span>
            </span>
          </button>
          <div
            className={`absolute right-0 top-[calc(100%+8px)] bg-white border border-[#dfe8ed] rounded-[14px] shadow-[var(--shadow-1)] min-w-[210px] p-1.5 z-[70] ${
              menuOpen ? 'block' : 'hidden'
            }`}
            role="menu"
          >
            <Link
              to="/profile"
              role="menuitem"
              className="flex items-center gap-2.5 w-full text-left px-3 py-[9px] rounded-[8px] bg-transparent border-0 text-[#1b2124] font-semibold hover:bg-[#ebf2f5] hover:!no-underline"
              onClick={() => setMenuOpen(false)}
            >
              <Icon name="user" size={16} /> My profile
            </Link>
            <button
              type="button"
              role="menuitem"
              className="flex items-center gap-2.5 w-full text-left px-3 py-[9px] rounded-[8px] bg-transparent border-0 text-[#1b2124] font-semibold hover:bg-[#ebf2f5]"
              onClick={handleLogout}
            >
              <Icon name="logout" size={16} /> Sign out
            </button>
          </div>
        </div>
      </div>
    </header>
  );
}
