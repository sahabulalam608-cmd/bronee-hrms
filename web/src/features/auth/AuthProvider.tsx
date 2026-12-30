import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { api } from '@/lib/api';
import type { SessionUser } from '@shared/types';

interface AuthContextValue {
  user: SessionUser | null;
  loading: boolean;
  signIn: (email: string, password: string) => Promise<SessionUser>;
  signOut: () => Promise<void>;
  refresh: () => Promise<void>;
  homePath: string;
}

const AuthContext = createContext<AuthContextValue | null>(null);

function sameUser(a: SessionUser | null, b: SessionUser | null): boolean {
  if (a === b) return true;
  if (!a || !b) return false;
  return (
    a.id === b.id &&
    a.employeeId === b.employeeId &&
    a.fullName === b.fullName &&
    a.email === b.email &&
    a.designation === b.designation &&
    a.departmentId === b.departmentId &&
    a.departmentName === b.departmentName &&
    a.subDepartmentId === b.subDepartmentId &&
    a.subDepartmentName === b.subDepartmentName &&
    a.reportingManager === b.reportingManager &&
    a.joiningDate === b.joiningDate &&
    a.shiftCode === b.shiftCode &&
    a.shiftName === b.shiftName &&
    a.status === b.status &&
    a.portal === b.portal &&
    a.role === b.role &&
    Boolean(a.hrAccess) === Boolean(b.hrAccess) &&
    (a.profilePhotoUrl ?? null) === (b.profilePhotoUrl ?? null) &&
    a.baseSalary === b.baseSalary &&
    a.permissions.length === b.permissions.length &&
    a.permissions.every((permission, index) => permission === b.permissions[index])
  );
}

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<SessionUser | null>(null);
  const [loading, setLoading] = useState(true);
  const navigate = useNavigate();

  const refresh = useCallback(async () => {
    try {
      const me = await api.me();
      setUser((prev) => (sameUser(prev, me) ? prev : me));
    } catch {
      setUser(null);
    } finally {
      setLoading(false);
    }
  }, []);

  // re-read on navigation and on return to the tab, so granted or removed HR access shows up
  const { pathname } = useLocation();
  useEffect(() => {
    void refresh();
    const onFocus = () => void refresh();
    window.addEventListener('focus', onFocus);
    return () => window.removeEventListener('focus', onFocus);
  }, [refresh, pathname]);

  const signIn = useCallback(
    async (email: string, password: string) => {
      const result = await api.login(email, password);
      setUser(result.user);
      return result.user;
    },
    [],
  );

  const signOut = useCallback(async () => {
    await api.logout();
    setUser(null);
    navigate('/login', { replace: true });
  }, [navigate]);

  const homePath = user?.portal === 'HR' ? '/hr/dashboard' : '/employee/dashboard';

  const value = useMemo(
    () => ({ user, loading, signIn, signOut, refresh, homePath }),
    [user, loading, signIn, signOut, refresh, homePath],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used inside <AuthProvider>');
  return ctx;
}
