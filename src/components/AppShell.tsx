'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { usePathname, useRouter, useSearchParams } from 'next/navigation';
import {
  BarChart3,
  Bell,
  CheckCircle2,
  Clock,
  FilePlus2,
  FileText,
  FolderOpen,
  Languages,
  LayoutDashboard,
  LogOut,
  Menu,
  Scale,
  Settings,
  Shield,
  Users,
  X,
} from 'lucide-react';
import { createBrowserSupabaseClient } from '@/lib/supabase/client';
import { ROLE_LABELS } from '@/lib/constants/workflow';
import { UI_TEXT, t } from '@/lib/i18n/translations';
import { usePortal } from './PortalContext';

export function AppShell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const router = useRouter();
  const { profile, lang, setLang, notifications, unreadCount, markAllRead } = usePortal();
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [notifOpen, setNotifOpen] = useState(false);

  const viewParam = searchParams.get('view');

  const navItems = [
    {
      href: '/dashboard',
      label: t(UI_TEXT.nav.dashboard, lang),
      icon: LayoutDashboard,
      active: pathname === '/dashboard',
    },
    {
      href: '/cases/new/133',
      label: t(UI_TEXT.nav.new133, lang),
      icon: FilePlus2,
      active: pathname === '/cases/new/133',
      roles: ['operator', 'io_si', 'sho', 'admin'],
    },
    {
      href: '/cases/new/145',
      label: t(UI_TEXT.nav.new145, lang),
      icon: Scale,
      active: pathname === '/cases/new/145',
      roles: ['operator', 'io_si', 'sho', 'admin'],
    },
    {
      href: '/cases',
      label: t(UI_TEXT.nav.allCases, lang),
      icon: FolderOpen,
      active: pathname === '/cases' && !viewParam,
    },
    {
      href: '/cases?view=pending',
      label: t(UI_TEXT.nav.pendingReports, lang),
      icon: Clock,
      active: pathname === '/cases' && viewParam === 'pending',
    },
    {
      href: '/cases?view=approved',
      label: t(UI_TEXT.nav.approvedReports, lang),
      icon: CheckCircle2,
      active: pathname === '/cases' && viewParam === 'approved',
    },
    {
      href: '/reports',
      label: t(UI_TEXT.nav.reportGenerator, lang),
      icon: FileText,
      active: pathname.startsWith('/reports'),
    },
    {
      href: '/documents',
      label: t(UI_TEXT.nav.documents, lang),
      icon: FolderOpen,
      active: pathname.startsWith('/documents'),
    },
    {
      href: '/statistics',
      label: t(UI_TEXT.nav.statistics, lang),
      icon: BarChart3,
      active: pathname.startsWith('/statistics'),
    },
    {
      href: '/admin/users',
      label: t(UI_TEXT.nav.userManagement, lang),
      icon: Users,
      active: pathname.startsWith('/admin/users'),
      roles: ['admin'],
    },
    {
      href: '/settings',
      label: t(UI_TEXT.nav.settings, lang),
      icon: Settings,
      active: pathname.startsWith('/settings'),
    },
  ].filter((item) => !item.roles || !profile || item.roles.includes(profile.role));

  const handleSignOut = async () => {
    const supabase = createBrowserSupabaseClient();
    await supabase.auth.signOut();
    router.push('/login');
    router.refresh();
  };

  return (
    <div className="min-h-screen flex bg-[#f4f6fa] text-slate-900">
      {/* Mobile Overlay */}
      {sidebarOpen && (
        <div
          className="fixed inset-0 z-30 bg-black/50 lg:hidden no-print"
          onClick={() => setSidebarOpen(false)}
        />
      )}

      {/* Sidebar */}
      <aside
        className={`fixed inset-y-0 left-0 z-40 w-72 bg-[#0f2544] text-white flex flex-col transition-transform duration-200 lg:static lg:translate-x-0 no-print ${
          sidebarOpen ? 'translate-x-0' : '-translate-x-full'
        }`}
      >
        <div className="px-5 py-4 border-b border-white/10 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-lg bg-[#c28e2b]/20 border border-[#c28e2b]/60 flex items-center justify-center shrink-0">
              <Shield className="w-6 h-6 text-[#eab308]" />
            </div>
            <div>
              <div className="text-sm font-bold tracking-wide text-white">UTTAR PRADESH POLICE</div>
              <div className="text-[11px] text-blue-200">दं०प्र०सं० 133/145 • भा०ना०सु०सं० 152/164</div>
            </div>
          </div>
          <button className="lg:hidden text-white/70" onClick={() => setSidebarOpen(false)}>
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Jurisdiction Badge */}
        {profile && (
          <div className="mx-4 mt-4 p-3 rounded-lg bg-[#16345f] border border-white/10 text-xs">
            <div className="font-semibold text-white truncate">
              {lang === 'hi' && profile.full_name_hi ? profile.full_name_hi : profile.full_name}
            </div>
            <div className="text-amber-300 text-[11px] mt-0.5">
              {ROLE_LABELS[profile.role]?.[lang] ?? profile.designation}
            </div>
            <div className="text-blue-200/90 text-[11px] mt-1 truncate">
              {profile.district
                ? lang === 'hi'
                  ? profile.district.name_hi
                  : profile.district.name_en
                : 'State / Admin'}
              {profile.police_station
                ? ` • ${lang === 'hi' ? profile.police_station.name_hi : profile.police_station.name_en}`
                : ''}
            </div>
          </div>
        )}

        <nav className="flex-1 overflow-y-auto px-3 py-4 space-y-1">
          {navItems.map((item) => {
            const Icon = item.icon;
            return (
              <Link
                key={item.href}
                href={item.href}
                onClick={() => setSidebarOpen(false)}
                className={`flex items-center gap-3 px-3.5 py-2.5 rounded-lg text-sm font-medium transition-colors ${
                  item.active
                    ? 'bg-white text-[#0f2544] shadow-sm'
                    : 'text-blue-100 hover:bg-white/10 hover:text-white'
                }`}
              >
                <Icon className="w-4 h-4 shrink-0" />
                <span className="truncate">{item.label}</span>
              </Link>
            );
          })}
        </nav>

        <div className="p-4 border-t border-white/10">
          <button
            onClick={handleSignOut}
            className="w-full flex items-center justify-center gap-2 px-4 py-2 rounded-lg bg-white/10 hover:bg-red-600/80 text-white text-sm font-medium transition-colors"
          >
            <LogOut className="w-4 h-4" />
            <span>{t(UI_TEXT.nav.signOut, lang)}</span>
          </button>
        </div>
      </aside>

      {/* Main Content */}
      <div className="flex-1 flex flex-col min-w-0">
        {/* Top Header */}
        <header className="sticky top-0 z-20 bg-white border-b border-slate-200 px-4 lg:px-8 py-3 flex items-center justify-between gap-4 no-print">
          <div className="flex items-center gap-3 min-w-0">
            <button
              onClick={() => setSidebarOpen(true)}
              className="lg:hidden p-2 rounded-lg border border-slate-200 text-slate-700"
              aria-label="Open menu"
            >
              <Menu className="w-5 h-5" />
            </button>
            <div className="min-w-0">
              <h1 className="text-sm sm:text-base font-bold text-[#0f2544] truncate">
                {t(UI_TEXT.portalTitle, lang)}
              </h1>
              <p className="text-xs text-slate-500 hidden sm:block truncate">
                {t(UI_TEXT.portalSubtitle, lang)}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2 sm:gap-3 shrink-0">
            {/* Language Switcher */}
            <button
              onClick={() => setLang(lang === 'hi' ? 'en' : 'hi')}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-300 bg-slate-50 hover:bg-slate-100 text-xs font-semibold text-[#0f2544]"
              title="Switch Language / भाषा बदलें"
            >
              <Languages className="w-4 h-4" />
              <span>{lang === 'hi' ? 'हिन्दी / EN' : 'EN / हिन्दी'}</span>
            </button>

            {/* Notifications */}
            <div className="relative">
              <button
                onClick={() => setNotifOpen((v) => !v)}
                className="relative p-2 rounded-lg border border-slate-300 bg-white hover:bg-slate-50 text-slate-700"
                aria-label="Notifications"
              >
                <Bell className="w-4 h-4" />
                {unreadCount > 0 && (
                  <span className="absolute -top-1 -right-1 w-4 h-4 rounded-full bg-red-600 text-white text-[10px] font-bold flex items-center justify-center">
                    {unreadCount > 9 ? '9+' : unreadCount}
                  </span>
                )}
              </button>

              {notifOpen && (
                <div className="absolute right-0 mt-2 w-80 bg-white rounded-xl shadow-xl border border-slate-200 z-50 overflow-hidden">
                  <div className="px-4 py-2.5 bg-slate-50 border-b border-slate-200 flex items-center justify-between">
                    <span className="text-xs font-bold text-[#0f2544]">
                      {lang === 'hi' ? 'सूचनाएँ' : 'Notifications'}
                    </span>
                    {unreadCount > 0 && (
                      <button
                        onClick={markAllRead}
                        className="text-[11px] font-medium text-blue-700 hover:underline"
                      >
                        {lang === 'hi' ? 'सभी पठित करें' : 'Mark all read'}
                      </button>
                    )}
                  </div>
                  <div className="max-h-72 overflow-y-auto divide-y divide-slate-100">
                    {notifications.length === 0 ? (
                      <div className="p-4 text-xs text-slate-500 text-center">
                        {lang === 'hi' ? 'कोई सूचना उपलब्ध नहीं है।' : 'No notifications.'}
                      </div>
                    ) : (
                      notifications.map((n) => (
                        <Link
                          key={n.id}
                          href={n.case_id ? `/cases/${n.case_id}` : '/dashboard'}
                          onClick={() => setNotifOpen(false)}
                          className={`block p-3 hover:bg-slate-50 ${!n.is_read ? 'bg-blue-50/50' : ''}`}
                        >
                          <div className="text-xs font-semibold text-slate-900">{n.title}</div>
                          <div className="text-[11px] text-slate-600 mt-0.5">{n.message}</div>
                        </Link>
                      ))
                    )}
                  </div>
                </div>
              )}
            </div>
          </div>
        </header>

        <main className="flex-1 p-4 lg:p-8 max-w-[1440px] w-full mx-auto">{children}</main>
      </div>
    </div>
  );
}
