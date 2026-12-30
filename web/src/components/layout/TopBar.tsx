import { useEffect, useState } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { ArrowRight, Bell, ChevronDown, LogOut, Menu, ShieldCheck, User } from 'lucide-react';
import { motion, AnimatePresence } from 'framer-motion';
import { api } from '@/lib/api';
import { cn } from '@/lib/cn';
import { formatDate, formatDateTime, formatTimeSeconds } from '@/lib/time';
import { Avatar, Badge } from '@/components/ui/primitives';
import { useAuth } from '@/features/auth/AuthProvider';
import type { Notification } from '@shared/types';

export function BdClock({ className }: { className?: string }) {
  const [now, setNow] = useState(() => new Date());
  useEffect(() => {
    const timer = setInterval(() => setNow(new Date()), 1000);
    return () => clearInterval(timer);
  }, []);
  return (
    <div className={cn('flex flex-col items-end leading-tight', className)}>
      <span className="font-mono text-[13px] font-semibold tabular-nums text-ink">
        {formatTimeSeconds(now)}
      </span>
      <span className="text-[11px] text-ink-faint">{formatDate(now)}</span>
    </div>
  );
}

export function TopBar({
  onOpenMobileNav,
  unreadNotifications = 0,
  notificationsTo = '/employee/notifications',
}: {
  onOpenMobileNav: () => void;
  unreadNotifications?: number;
  notificationsTo?: string;
}) {
  const { user, signOut } = useAuth();
  const inHr = useLocation().pathname.startsWith('/hr');
  const [menuOpen, setMenuOpen] = useState(false);
  const [bellOpen, setBellOpen] = useState(false);
  const [summary, setSummary] = useState<Notification[]>([]);

  useEffect(() => {
    if (!menuOpen && !bellOpen) return;
    const close = () => {
      setMenuOpen(false);
      setBellOpen(false);
    };
    window.addEventListener('click', close);
    return () => window.removeEventListener('click', close);
  }, [menuOpen, bellOpen]);

  /**
   * The bell opens a short summary of the latest notifications. The full
   * details live on the notifications page the bell links to.
   */
  useEffect(() => {
    if (!bellOpen) return;
    let cancelled = false;
    void (async () => {
      try {
        const items = await api.employeeNotifications();
        if (!cancelled) setSummary(items.slice(0, 5));
      } catch {
        /* the summary is decorative — a failure must not break the shell */
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [bellOpen]);

  if (!user) return null;
  const totalUnread = unreadNotifications;

  return (
    <header className="sticky top-0 z-30 flex h-[68px] items-center gap-3 border-b border-line bg-surface/85 px-4 backdrop-blur-xl sm:px-6">
      <button
        type="button"
        onClick={onOpenMobileNav}
        className="btn-icon lg:hidden"
        aria-label="Open navigation"
      >
        <Menu size={19} />
      </button>

      <div className="min-w-0 flex-1">
        <p className="truncate text-[15px] font-semibold tracking-[-0.01em] text-ink">
          {user.fullName}
        </p>
        <p className="truncate text-[11.5px] text-ink-faint">
          {user.designation} · {user.departmentName}
          {user.subDepartmentName ? ` · ${user.subDepartmentName}` : ''}
        </p>
      </div>

      {user.portal === 'EMPLOYEE' && user.hrAccess && (
        <Link to={inHr ? '/employee/dashboard' : '/hr/dashboard'} className="btn-secondary shrink-0 whitespace-nowrap">
          {inHr ? 'My portal' : 'HR Portal'}
        </Link>
      )}

      <div className="hidden md:block">
        <BdClock />
      </div>

      <div className="relative">
        <button
          type="button"
          aria-expanded={bellOpen}
          aria-label={`Notifications${totalUnread ? ` (${totalUnread} unread)` : ''}`}
          onClick={(e) => {
            e.stopPropagation();
            setBellOpen((v) => !v);
          }}
          className="btn-icon relative"
        >
          <Bell size={19} />
          {totalUnread > 0 && (
            <span className="absolute right-1.5 top-1.5 grid h-4 min-w-4 place-items-center rounded-full bg-brand-600 px-1 text-[10px] font-bold text-white">
              {totalUnread > 9 ? '9+' : totalUnread}
            </span>
          )}
        </button>

        <AnimatePresence>
          {bellOpen && (
            <motion.div
              initial={{ opacity: 0, y: 6, scale: 0.97 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: 4, scale: 0.98 }}
              transition={{ duration: 0.16 }}
              onClick={(e) => e.stopPropagation()}
              className="absolute right-0 top-full z-40 mt-2 w-[340px] overflow-hidden rounded-2xl border border-line bg-surface shadow-lift"
            >
              <div className="flex items-center justify-between border-b border-line px-4 py-3">
                <p className="text-[13.5px] font-semibold text-ink">Notifications</p>
                {totalUnread > 0 && (
                  <span className="text-[11.5px] text-ink-faint">{totalUnread} unread</span>
                )}
              </div>
              {summary.length === 0 ? (
                <p className="px-4 py-6 text-center text-[12.5px] text-ink-faint">
                  No notifications yet.
                </p>
              ) : (
                <ul className="max-h-80 divide-y divide-line overflow-y-auto">
                  {summary.map((notification) => (
                    <li key={notification.id} className="flex gap-2.5 px-4 py-3">
                      <span
                        className={cn(
                          'mt-1.5 h-2 w-2 shrink-0 rounded-full',
                          notification.read ? 'bg-transparent' : 'bg-brand-600',
                        )}
                      />
                      <div className="min-w-0">
                        <p className="text-[13px] font-semibold text-ink">{notification.title}</p>
                        <p className="mt-0.5 line-clamp-2 text-[12px] leading-relaxed text-ink-muted">
                          {notification.message}
                        </p>
                        <p className="mt-1 text-[11px] text-ink-faint">
                          {formatDateTime(notification.createdAt)}
                        </p>
                      </div>
                    </li>
                  ))}
                </ul>
              )}
              <div className="border-t border-line">
                <Link
                  to={notificationsTo}
                  onClick={() => setBellOpen(false)}
                  className="flex items-center justify-center gap-1.5 px-4 py-3 text-[12.5px] font-semibold text-brand-700 transition-colors hover:bg-surface-sunken"
                >
                  View all notifications
                  <ArrowRight size={14} />
                </Link>
              </div>
            </motion.div>
          )}
        </AnimatePresence>
      </div>

      <div className="relative">
        <button
          type="button"
          aria-label="Account menu"
          aria-expanded={menuOpen}
          onClick={(e) => {
            e.stopPropagation();
            setMenuOpen((v) => !v);
          }}
          className="flex items-center gap-2 rounded-xl px-1.5 py-1 transition-colors hover:bg-surface-sunken"
        >
          <Avatar name={user.fullName} size={34} />
          <ChevronDown size={15} className="hidden text-ink-faint sm:block" />
        </button>

        <AnimatePresence>
          {menuOpen && (
            <motion.div
              initial={{ opacity: 0, y: 6, scale: 0.97 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: 4, scale: 0.98 }}
              transition={{ duration: 0.16 }}
              onClick={(e) => e.stopPropagation()}
              className="absolute right-0 top-full z-40 mt-2 w-64 overflow-hidden rounded-2xl border border-line bg-surface shadow-lift"
            >
              <div className="flex items-center gap-3 border-b border-line px-4 py-3.5">
                <Avatar name={user.fullName} size={40} />
                <div className="min-w-0">
                  <p className="truncate text-[13.5px] font-semibold text-ink">{user.fullName}</p>
                  <p className="truncate text-[12px] text-ink-faint">{user.email}</p>
                </div>
              </div>
              <div className="px-4 py-2.5">
                <Badge tone="brand" dot>
                  {user.portal === 'HR' ? 'HR & Management Portal' : 'Employee Portal'}
                </Badge>
                <p className="mt-1.5 text-[11.5px] text-ink-faint">
                  Employee ID {user.employeeId} · {user.departmentName}
                </p>
              </div>
              <div className="border-t border-line py-1.5">
                <Link
                  to={user.portal === 'HR' ? '/hr/settings' : '/employee/profile'}
                  onClick={() => setMenuOpen(false)}
                  className="flex items-center gap-2.5 px-4 py-2.5 text-[13px] text-ink-soft transition-colors hover:bg-surface-sunken"
                >
                  <User size={15} className="text-ink-faint" />
                  My Profile
                </Link>
                {user.portal === 'HR' && (
                  <Link
                    to="/hr/audit"
                    onClick={() => setMenuOpen(false)}
                    className="flex items-center gap-2.5 px-4 py-2.5 text-[13px] text-ink-soft transition-colors hover:bg-surface-sunken"
                  >
                    <ShieldCheck size={15} className="text-ink-faint" />
                    Audit Logs
                  </Link>
                )}
                <button
                  type="button"
                  onClick={() => void signOut()}
                  className="flex w-full items-center gap-2.5 px-4 py-2.5 text-left text-[13px] text-bad transition-colors hover:bg-bad-soft"
                >
                  <LogOut size={15} />
                  Sign out
                </button>
              </div>
            </motion.div>
          )}
        </AnimatePresence>
      </div>
    </header>
  );
}
