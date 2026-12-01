'use client';

import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';
import type { LanguageCode, Notification, Profile } from '@/types/database';

interface PortalContextValue {
  profile: Profile | null;
  lang: LanguageCode;
  setLang: (lang: LanguageCode) => Promise<void>;
  notifications: Notification[];
  unreadCount: number;
  refreshNotifications: () => Promise<void>;
  markAllRead: () => Promise<void>;
  loadingProfile: boolean;
}

const PortalContext = createContext<PortalContextValue>({
  profile: null,
  lang: 'hi',
  setLang: async () => {},
  notifications: [],
  unreadCount: 0,
  refreshNotifications: async () => {},
  markAllRead: async () => {},
  loadingProfile: true,
});

export function PortalProvider({
  initialProfile,
  children,
}: {
  initialProfile: Profile | null;
  children: React.ReactNode;
}) {
  const [profile, setProfile] = useState<Profile | null>(initialProfile);
  const [lang, setLangState] = useState<LanguageCode>(initialProfile?.preferred_language ?? 'hi');
  const [notifications, setNotifications] = useState<Notification[]>([]);
  const [unreadCount, setUnreadCount] = useState(0);
  const [loadingProfile, setLoadingProfile] = useState(!initialProfile);

  const refreshNotifications = useCallback(async () => {
    try {
      const res = await fetch('/api/notifications');
      if (res.ok) {
        const data = (await res.json()) as { notifications: Notification[] };
        setNotifications(data.notifications);
        setUnreadCount(data.notifications.filter((n) => !n.is_read).length);
      }
    } catch {
      // Ignore network hiccup
    }
  }, []);

  useEffect(() => {
    if (!initialProfile) {
      fetch('/api/me')
        .then((r) => (r.ok ? r.json() : null))
        .then((data) => {
          if (data?.profile) {
            setProfile(data.profile);
            setLangState(data.profile.preferred_language ?? 'hi');
            setUnreadCount(data.unreadNotifications ?? 0);
          }
        })
        .finally(() => setLoadingProfile(false));
    } else {
      refreshNotifications();
    }
  }, [initialProfile, refreshNotifications]);

  const setLang = async (nextLang: LanguageCode) => {
    setLangState(nextLang);
    try {
      await fetch('/api/me', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ preferred_language: nextLang }),
      });
    } catch {
      // ignore
    }
  };

  const markAllRead = async () => {
    try {
      await fetch('/api/notifications', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ mark_all: true }),
      });
      setNotifications((prev) => prev.map((n) => ({ ...n, is_read: true })));
      setUnreadCount(0);
    } catch {
      // ignore
    }
  };

  return (
    <PortalContext.Provider
      value={{
        profile,
        lang,
        setLang,
        notifications,
        unreadCount,
        refreshNotifications,
        markAllRead,
        loadingProfile,
      }}
    >
      {children}
    </PortalContext.Provider>
  );
}

export function usePortal() {
  return useContext(PortalContext);
}
