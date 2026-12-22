import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useRef,
  useState,
  type ReactNode,
} from 'react';
import { apiRequest, getStoredToken, getWsUrl, setStoredToken } from '../api/client';
import type { AppNotification, User } from '../types';
import { useToast } from './ToastContext';

interface AuthContextValue {
  user: User | null;
  loading: boolean;
  notifications: AppNotification[];
  unreadCount: number;
  login: (email: string, password: string) => Promise<User>;
  register: (input: {
    name: string;
    email: string;
    password: string;
    city: string;
    phone?: string;
  }) => Promise<User>;
  logout: () => Promise<void>;
  refreshNotifications: () => Promise<void>;
  markAllNotificationsRead: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [loading, setLoading] = useState(true);
  const [notifications, setNotifications] = useState<AppNotification[]>([]);
  const [unreadCount, setUnreadCount] = useState(0);
  const wsRef = useRef<WebSocket | null>(null);
  const { addToast } = useToast();

  const refreshNotifications = useCallback(async () => {
    try {
      const res = await apiRequest<{ notifications: AppNotification[]; unreadCount: number }>(
        '/notifications'
      );
      setNotifications(res.notifications);
      setUnreadCount(res.unreadCount);
    } catch {
      // ignore if unauthenticated
    }
  }, []);

  const markAllNotificationsRead = useCallback(async () => {
    await apiRequest('/notifications/read-all', { method: 'POST' });
    setNotifications((prev) => prev.map((n) => ({ ...n, isRead: true })));
    setUnreadCount(0);
  }, []);

  useEffect(() => {
    let active = true;
    const bootstrap = async () => {
      try {
        const res = await apiRequest<{ user: User }>('/auth/me');
        if (active) {
          setUser(res.user);
        }
      } catch {
        if (active) {
          setStoredToken(null);
          setUser(null);
        }
      } finally {
        if (active) setLoading(false);
      }
    };
    bootstrap();
    return () => {
      active = false;
    };
  }, []);

  // Connect WebSocket for live real-time notifications when signed in
  useEffect(() => {
    if (!user) {
      wsRef.current?.close();
      wsRef.current = null;
      setNotifications([]);
      setUnreadCount(0);
      return;
    }

    refreshNotifications();

    const token = getStoredToken();
    if (!token || typeof WebSocket === 'undefined') return;

    let socket: WebSocket | null = null;
    try {
      socket = new WebSocket(getWsUrl(token));
      wsRef.current = socket;
      socket.onmessage = (event) => {
        try {
          const msg = JSON.parse(event.data);
          if (msg.event === 'notification' && msg.data) {
            const incoming: AppNotification = {
              id: msg.data.id,
              userId: msg.data.user_id,
              type: msg.data.type,
              title: msg.data.title,
              message: msg.data.message,
              isRead: Boolean(msg.data.is_read),
              createdAt: msg.data.created_at,
            };
            setNotifications((prev) => [incoming, ...prev]);
            setUnreadCount((c) => c + 1);
            addToast(incoming.title, incoming.type);
          }
        } catch {
          // ignore malformed messages
        }
      };
    } catch {
      // gracefully degrade if WS unavailable
    }

    return () => {
      socket?.close();
      wsRef.current = null;
    };
  }, [user, refreshNotifications, addToast]);

  const login = useCallback(async (email: string, password: string) => {
    const res = await apiRequest<{ token: string; user: User }>('/auth/login', {
      method: 'POST',
      body: JSON.stringify({ email, password }),
    });
    setStoredToken(res.token);
    setUser(res.user);
    return res.user;
  }, []);

  const register = useCallback(
    async (input: { name: string; email: string; password: string; city: string; phone?: string }) => {
      const res = await apiRequest<{ token: string; user: User }>('/auth/register', {
        method: 'POST',
        body: JSON.stringify(input),
      });
      setStoredToken(res.token);
      setUser(res.user);
      return res.user;
    },
    []
  );

  const logout = useCallback(async () => {
    try {
      await apiRequest('/auth/logout', { method: 'POST' });
    } catch {
      // ignore
    }
    setStoredToken(null);
    setUser(null);
    wsRef.current?.close();
  }, []);

  return (
    <AuthContext.Provider
      value={{
        user,
        loading,
        notifications,
        unreadCount,
        login,
        register,
        logout,
        refreshNotifications,
        markAllNotificationsRead,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used within AuthProvider');
  return ctx;
}
