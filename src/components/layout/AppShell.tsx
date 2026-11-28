import React, { useState } from 'react';
import {
  Bell,
  BookOpen,
  Calendar,
  ChevronLeft,
  ChevronRight,
  Compass,
  LayoutDashboard,
  LogIn,
  LogOut,
  Menu,
  PackageSearch,
  Sparkles,
  User,
  X,
} from 'lucide-react';
import { useCampus } from '../../context/CampusContext.tsx';
import type { NavModule, UserRole } from '../../types/campus.ts';

interface NavItem {
  id: NavModule;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
}

const NAV_ITEMS: NavItem[] = [
  { id: 'dashboard', label: 'Dashboard', icon: LayoutDashboard },
  { id: 'timetable', label: 'Timetable', icon: Calendar },
  { id: 'events', label: 'Campus Events', icon: Compass },
  { id: 'lost-found', label: 'Lost & Found', icon: PackageSearch },
  { id: 'ai-study', label: 'AI Study Tutor', icon: Sparkles },
  { id: 'notifications', label: 'Notifications', icon: Bell },
  { id: 'profile', label: 'Profile & Settings', icon: User },
];

const MODULE_TITLES: Record<NavModule, string> = {
  dashboard: 'Dashboard',
  timetable: 'Smart Timetable',
  events: 'Campus Events',
  'lost-found': 'Lost & Found Hub',
  'ai-study': 'AI Study Assistant',
  notifications: 'Notifications',
  profile: 'Profile & Settings',
};

const ROLE_OPTIONS: Array<{ value: UserRole; label: string }> = [
  { value: 'student', label: 'Student' },
  { value: 'organizer', label: 'Organizer' },
  { value: 'admin', label: 'Admin' },
];

export function AppShell({ children }: { children: React.ReactNode }) {
  const {
    activeModule,
    setActiveModule,
    isPreviewMode,
    profile,
    colleges,
    activeCollege,
    notifications,
    signInWithGoogle,
    logout,
    setPreviewRole,
    switchCollege,
  } = useCampus();

  const [collapsed, setCollapsed] = useState(false);
  const [mobileDrawerOpen, setMobileDrawerOpen] = useState(false);

  const unreadCount = notifications.filter((n) => !n.isRead).length;

  const handleNavSelect = (id: NavModule) => {
    setActiveModule(id);
    setMobileDrawerOpen(false);
  };

  return (
    <div className="min-h-screen bg-[#0B0D12] text-[#F8FAFC] flex">
      {/* Desktop Sidebar */}
      <aside
        className={`hidden lg:flex flex-col shrink-0 bg-[#12151E] border-r border-[#232838] transition-[width] duration-200 sticky top-0 h-screen ${
          collapsed ? 'w-[76px]' : 'w-[256px]'
        }`}
      >
        <div className="h-16 px-4 flex items-center justify-between border-b border-[#232838]">
          <button
            type="button"
            onClick={() => handleNavSelect('dashboard')}
            className="flex items-center gap-2.5 text-left min-w-0"
          >
            <span className="w-8 h-8 rounded-lg bg-[#6366F1] flex items-center justify-center shrink-0">
              <BookOpen className="w-4 h-4 text-white" />
            </span>
            {!collapsed && (
              <span className="font-display text-base font-semibold tracking-tight text-white whitespace-nowrap truncate">
                Campus Buddy
              </span>
            )}
          </button>
          <button
            type="button"
            onClick={() => setCollapsed((v) => !v)}
            aria-label={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
            className="p-1.5 rounded-lg text-[#64748B] hover:text-[#F8FAFC] hover:bg-[#181C28] transition-colors"
          >
            {collapsed ? <ChevronRight className="w-4 h-4" /> : <ChevronLeft className="w-4 h-4" />}
          </button>
        </div>

        {/* Active College Selector inside sidebar */}
        {!collapsed && (
          <div className="px-3 pt-4 pb-2">
            <label
              htmlFor="sidebar-college-select"
              className="block text-[11px] font-medium text-[#64748B] mb-1.5 px-1"
            >
              Active Institution
            </label>
            <select
              id="sidebar-college-select"
              value={activeCollege.id}
              onChange={(e) => switchCollege(e.target.value)}
              className="w-full bg-[#0B0D12] border border-[#232838] rounded-lg px-2.5 py-2 text-xs font-medium text-[#E2E8F0] focus:outline-none focus:border-[#6366F1] transition-colors"
            >
              {colleges.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name}
                </option>
              ))}
            </select>
          </div>
        )}

        <nav aria-label="Primary Navigation" className="flex-1 px-3 py-3 space-y-1 overflow-y-auto">
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const active = activeModule === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => handleNavSelect(item.id)}
                title={collapsed ? item.label : undefined}
                className={`w-full flex items-center justify-between gap-3 px-3 py-2.5 rounded-lg text-sm font-medium transition-colors whitespace-nowrap ${
                  active
                    ? 'bg-[#6366F1]/15 text-white border border-[#6366F1]/30'
                    : 'text-[#94A3B8] hover:text-[#F8FAFC] hover:bg-[#181C28] border border-transparent'
                }`}
              >
                <span className="flex items-center gap-3 min-w-0">
                  <Icon className={`w-4 h-4 shrink-0 ${active ? 'text-[#818CF8]' : 'text-[#64748B]'}`} />
                  {!collapsed && <span className="truncate">{item.label}</span>}
                </span>
                {!collapsed && item.id === 'notifications' && unreadCount > 0 && (
                  <span className="font-mono tabular-nums text-xs text-[#818CF8]">{unreadCount}</span>
                )}
              </button>
            );
          })}
        </nav>

        {/* Sidebar Footer Account Card */}
        <div className="p-3 border-t border-[#232838]">
          {!collapsed ? (
            <div className="flex items-center justify-between gap-2 px-2 py-1.5">
              <button
                type="button"
                onClick={() => handleNavSelect('profile')}
                className="flex items-center gap-2.5 min-w-0 text-left group"
              >
                {profile.avatarUrl ? (
                  <img
                    src={profile.avatarUrl}
                    alt={profile.fullName}
                    referrerPolicy="no-referrer"
                    className="w-8 h-8 rounded-lg object-cover border border-[#232838] shrink-0"
                  />
                ) : (
                  <div className="w-8 h-8 rounded-lg bg-[#181C28] border border-[#232838] flex items-center justify-center text-xs font-semibold text-[#818CF8] shrink-0">
                    {profile.fullName
                      .split(' ')
                      .map((p) => p[0])
                      .slice(0, 2)
                      .join('')}
                  </div>
                )}
                <div className="min-w-0">
                  <p className="text-xs font-medium text-[#F8FAFC] truncate group-hover:text-white">
                    {profile.fullName}
                  </p>
                  <p className="text-[11px] text-[#64748B] truncate capitalize">
                    {profile.role} {isPreviewMode ? '· Preview' : ''}
                  </p>
                </div>
              </button>
              {!isPreviewMode && (
                <button
                  type="button"
                  onClick={logout}
                  title="Sign out"
                  aria-label="Sign out"
                  className="p-1.5 rounded-lg text-[#64748B] hover:text-rose-400 hover:bg-[#181C28] transition-colors shrink-0"
                >
                  <LogOut className="w-4 h-4" />
                </button>
              )}
            </div>
          ) : (
            <button
              type="button"
              onClick={() => handleNavSelect('profile')}
              aria-label="Profile"
              className="w-full flex items-center justify-center py-2 text-[#94A3B8] hover:text-white rounded-lg hover:bg-[#181C28]"
            >
              <User className="w-4 h-4" />
            </button>
          )}
        </div>
      </aside>

      {/* Main Content Column */}
      <div className="flex-1 flex flex-col min-w-0 pb-16 lg:pb-0">
        {/* Top Header Bar */}
        <header className="sticky top-0 z-30 h-14 lg:h-16 bg-[#0B0D12]/90 backdrop-blur-md border-b border-[#232838] px-4 lg:px-8 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setMobileDrawerOpen(true)}
              aria-label="Open navigation menu"
              className="lg:hidden p-2 -ml-2 rounded-lg text-[#94A3B8] hover:text-white hover:bg-[#181C28]"
            >
              <Menu className="w-5 h-5" />
            </button>

            <div className="flex items-center gap-2 text-sm min-w-0">
              <span className="text-[#64748B] hidden sm:inline whitespace-nowrap">Campus Buddy</span>
              <span className="text-[#475569] hidden sm:inline" aria-hidden="true">
                /
              </span>
              <h1 className="font-display font-semibold text-white truncate">
                {MODULE_TITLES[activeModule]}
              </h1>
            </div>
          </div>

          {/* Right controls: Preview Role Switcher + Notifications + Sign In */}
          <div className="flex items-center gap-3 shrink-0">
            {isPreviewMode && (
              <div
                role="group"
                aria-label="Preview role switcher"
                className="hidden sm:flex items-center gap-1 p-1 bg-[#12151E] border border-[#232838] rounded-lg"
              >
                {ROLE_OPTIONS.map((opt) => (
                  <button
                    key={opt.value}
                    type="button"
                    onClick={() => setPreviewRole(opt.value)}
                    className={`px-2.5 py-1 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 ${
                      profile.role === opt.value
                        ? 'bg-[#6366F1] text-white'
                        : 'text-[#94A3B8] hover:text-white'
                    }`}
                  >
                    {opt.label}
                  </button>
                ))}
              </div>
            )}

            <button
              type="button"
              onClick={() => handleNavSelect('notifications')}
              aria-label={`Notifications (${unreadCount} unread)`}
              className="relative p-2 rounded-lg border border-[#232838] bg-[#12151E] text-[#94A3B8] hover:text-white hover:border-[#333A52] transition-colors"
            >
              <Bell className="w-4 h-4" />
              {unreadCount > 0 && (
                <span className="absolute -top-1 -right-1 min-w-[18px] h-[18px] px-1 rounded-full bg-[#6366F1] text-[10px] font-mono tabular-nums font-semibold text-white flex items-center justify-center">
                  {unreadCount}
                </span>
              )}
            </button>

            {isPreviewMode ? (
              <button
                type="button"
                onClick={signInWithGoogle}
                className="flex items-center gap-2 px-3.5 py-2 text-xs sm:text-sm font-medium rounded-lg bg-[#6366F1] hover:bg-[#4F46E5] text-white transition-colors whitespace-nowrap shrink-0"
              >
                <LogIn className="w-4 h-4" />
                <span>Sign In</span>
              </button>
            ) : (
              <button
                type="button"
                onClick={() => handleNavSelect('profile')}
                className="flex items-center gap-2 px-3 py-1.5 text-xs font-medium rounded-lg border border-[#232838] bg-[#12151E] text-[#E2E8F0] hover:border-[#333A52] whitespace-nowrap shrink-0"
              >
                <span className="capitalize">{profile.role}</span>
                <span className="text-[#475569]">·</span>
                <span className="font-mono text-[#94A3B8]">{activeCollege.shortCode}</span>
              </button>
            )}
          </div>
        </header>

        {/* Main Workspace Canvas */}
        <main className="flex-1 w-full max-w-[1280px] mx-auto px-4 sm:px-6 lg:px-8 py-6">
          {children}
        </main>
      </div>

      {/* Mobile Slide-Over Drawer */}
      {mobileDrawerOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex">
          <div
            className="fixed inset-0 bg-black/70 backdrop-blur-xs"
            onClick={() => setMobileDrawerOpen(false)}
          />
          <div className="relative w-72 max-w-[85vw] bg-[#12151E] border-r border-[#232838] h-full flex flex-col z-10">
            <div className="h-14 px-4 flex items-center justify-between border-b border-[#232838]">
              <span className="font-display text-base font-semibold text-white">Campus Buddy</span>
              <button
                type="button"
                onClick={() => setMobileDrawerOpen(false)}
                aria-label="Close navigation menu"
                className="p-2 rounded-lg text-[#94A3B8] hover:text-white"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="p-4 space-y-3 border-b border-[#232838]">
              <div>
                <label className="block text-xs text-[#64748B] mb-1.5">Institution</label>
                <select
                  value={activeCollege.id}
                  onChange={(e) => switchCollege(e.target.value)}
                  className="w-full bg-[#0B0D12] border border-[#232838] rounded-lg px-3 py-2 text-sm text-[#F8FAFC]"
                >
                  {colleges.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.name}
                    </option>
                  ))}
                </select>
              </div>

              {isPreviewMode && (
                <div>
                  <span className="block text-xs text-[#64748B] mb-1.5">Preview Role</span>
                  <div className="grid grid-cols-3 gap-1 p-1 bg-[#0B0D12] border border-[#232838] rounded-lg">
                    {ROLE_OPTIONS.map((opt) => (
                      <button
                        key={opt.value}
                        type="button"
                        onClick={() => setPreviewRole(opt.value)}
                        className={`py-1.5 text-xs font-medium rounded-md ${
                          profile.role === opt.value
                            ? 'bg-[#6366F1] text-white'
                            : 'text-[#94A3B8]'
                        }`}
                      >
                        {opt.label}
                      </button>
                    ))}
                  </div>
                </div>
              )}
            </div>

            <nav className="flex-1 p-3 space-y-1 overflow-y-auto">
              {NAV_ITEMS.map((item) => {
                const Icon = item.icon;
                const active = activeModule === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => handleNavSelect(item.id)}
                    className={`w-full flex items-center justify-between px-3 py-3 rounded-lg text-sm font-medium ${
                      active
                        ? 'bg-[#6366F1]/15 text-white border border-[#6366F1]/30'
                        : 'text-[#94A3B8] hover:text-white hover:bg-[#181C28]'
                    }`}
                  >
                    <span className="flex items-center gap-3">
                      <Icon className="w-4 h-4" />
                      <span>{item.label}</span>
                    </span>
                    {item.id === 'notifications' && unreadCount > 0 && (
                      <span className="font-mono text-xs text-[#818CF8]">{unreadCount}</span>
                    )}
                  </button>
                );
              })}
            </nav>

            <div className="p-4 border-t border-[#232838]">
              {isPreviewMode ? (
                <button
                  type="button"
                  onClick={() => {
                    setMobileDrawerOpen(false);
                    signInWithGoogle();
                  }}
                  className="w-full flex items-center justify-center gap-2 py-2.5 rounded-lg bg-[#6366F1] text-sm font-medium text-white"
                >
                  <LogIn className="w-4 h-4" />
                  <span>Sign In with Google</span>
                </button>
              ) : (
                <button
                  type="button"
                  onClick={() => {
                    setMobileDrawerOpen(false);
                    logout();
                  }}
                  className="w-full flex items-center justify-center gap-2 py-2.5 rounded-lg border border-[#232838] text-sm font-medium text-rose-400"
                >
                  <LogOut className="w-4 h-4" />
                  <span>Sign Out</span>
                </button>
              )}
            </div>
          </div>
        </div>
      )}

      {/* Mobile Bottom Navigation Bar (4 primary tabs + Menu, <= 56px height) */}
      <nav
        aria-label="Mobile quick navigation"
        className="lg:hidden fixed bottom-0 inset-x-0 z-30 h-14 bg-[#12151E]/95 backdrop-blur-md border-t border-[#232838] grid grid-cols-5"
      >
        {(
          [
            { id: 'dashboard', label: 'Home', icon: LayoutDashboard },
            { id: 'timetable', label: 'Classes', icon: Calendar },
            { id: 'events', label: 'Events', icon: Compass },
            { id: 'lost-found', label: 'Items', icon: PackageSearch },
            { id: 'ai-study', label: 'Tutor', icon: Sparkles },
          ] as NavItem[]
        ).map((item) => {
          const Icon = item.icon;
          const active = activeModule === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => handleNavSelect(item.id)}
              className={`flex flex-col items-center justify-center gap-0.5 text-[11px] font-medium min-h-[44px] ${
                active ? 'text-[#818CF8]' : 'text-[#64748B]'
              }`}
            >
              <Icon className="w-4 h-4" />
              <span>{item.label}</span>
            </button>
          );
        })}
      </nav>
    </div>
  );
}
