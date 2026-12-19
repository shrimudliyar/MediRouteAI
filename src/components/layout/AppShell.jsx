import React, { useState } from 'react'
import { NavLink, useLocation, useNavigate } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import {
  LayoutDashboard,
  ClipboardList,
  GitCompareArrows,
  Route as RouteIcon,
  Ambulance,
  Building2,
  BellRing,
  BarChart3,
  Settings,
  Bell,
  Menu,
  RotateCcw,
  Plus,
  PlayCircle,
  ShieldAlert,
  Radio,
  ChevronRight,
  User,
  Languages,
} from 'lucide-react'
import { useApp } from '@/context/AppContext'
import { Button } from '@/components/ui/button'
import { Sheet, SheetContent, SheetHeader, SheetTitle } from '@/components/ui/sheet'
import { cn, formatMinutesAgo, useLiveNow } from '@/lib/utils'
import { translateActivity } from '@/lib/i18nHelpers'
import { SUPPORTED_LANGUAGES } from '@/i18n'
import { toast } from 'sonner'

const NAV_ITEMS = [
  { path: '/', labelKey: 'nav.dashboard', icon: LayoutDashboard },
  { path: '/requests', labelKey: 'nav.requests', icon: ClipboardList },
  { path: '/matching', labelKey: 'nav.matchingNav', icon: GitCompareArrows },
  { path: '/routes', labelKey: 'nav.routes', icon: RouteIcon },
  { path: '/ambulances', labelKey: 'nav.ambulances', icon: Ambulance },
  { path: '/hospitals', labelKey: 'nav.hospitals', icon: Building2 },
  { path: '/pre-alerts', labelKey: 'nav.preAlerts', icon: BellRing },
  { path: '/analytics', labelKey: 'nav.analytics', icon: BarChart3 },
  { path: '/settings', labelKey: 'nav.settings', icon: Settings },
]

const ROUTE_TITLE_KEYS = {
  '/': 'nav.dashboard',
  '/register': 'nav.register',
  '/requests': 'nav.requests',
  '/matching': 'nav.matching',
  '/routes': 'nav.routes',
  '/ambulances': 'nav.ambulances',
  '/hospitals': 'nav.hospitals',
  '/pre-alerts': 'nav.preAlerts',
  '/analytics': 'nav.analyticsTitle',
  '/settings': 'nav.settingsTitle',
}

function SidebarContent({ onNavigate }) {
  const { t } = useTranslation()
  const { state } = useApp()
  const pendingPreAlerts = state.emergencies.filter(
    (e) => e.status === 'Pre-Alert Sent' || e.status === 'Reassigned'
  ).length
  const reassignmentAlerts = Object.keys(state.pendingReassignments || {}).length

  return (
    <div className="flex h-full flex-col bg-[#080D18] text-slate-200">
      {/* Brand */}
      <div className="flex items-center gap-3 border-b border-[#1E2D4A] px-4 py-4">
        <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-red-600/20 border border-red-500/40 text-red-400">
          <Radio className="h-5 w-5" aria-hidden="true" />
        </div>
        <div className="min-w-0">
          <div className="flex items-center gap-1.5">
            <span className="text-sm font-bold tracking-tight text-white">{t('common.appName')}</span>
            <span className="rounded bg-blue-500/20 px-1.5 py-0.5 text-[10px] font-semibold text-blue-300 border border-blue-500/30">
              {t('common.aiTag')}
            </span>
          </div>
          <p className="truncate text-[11px] text-slate-400">{t('common.opsSubtitle')}</p>
        </div>
      </div>

      {/* Quick Action */}
      <div className="px-3 pt-3 pb-1">
        <NavLink to="/register" onClick={onNavigate}>
          <Button variant="destructive" className="w-full justify-start gap-2 font-semibold">
            <Plus className="h-4 w-4 shrink-0" aria-hidden="true" />
            <span className="truncate">{t('common.newEmergency')}</span>
          </Button>
        </NavLink>
      </div>

      {/* Navigation */}
      <nav className="flex-1 space-y-1 overflow-y-auto px-3 py-2" aria-label="Main Navigation">
        {NAV_ITEMS.map((item) => {
          const Icon = item.icon
          const badgeCount =
            item.path === '/pre-alerts'
              ? pendingPreAlerts
              : item.path === '/routes'
              ? reassignmentAlerts
              : 0

          return (
            <NavLink
              key={item.path}
              to={item.path}
              end={item.path === '/'}
              onClick={onNavigate}
              className={({ isActive }) =>
                cn(
                  'flex items-center justify-between rounded-lg px-3 py-2 text-xs font-medium transition-colors',
                  isActive
                    ? 'bg-[#16223A] text-white border border-[#2A3F66]'
                    : 'text-slate-400 hover:bg-[#111B2E] hover:text-slate-100 border border-transparent'
                )
              }
            >
              <span className="flex items-center gap-2.5 min-w-0">
                <Icon className="h-4 w-4 shrink-0" aria-hidden="true" />
                <span className="truncate">{t(item.labelKey)}</span>
              </span>
              {badgeCount > 0 && (
                <span className="ml-2 inline-flex h-5 min-w-5 shrink-0 items-center justify-center rounded-full bg-red-500/20 px-1.5 text-[10px] font-bold text-red-300 border border-red-500/40">
                  {badgeCount}
                </span>
              )}
            </NavLink>
          )
        })}
      </nav>

      {/* Footer status */}
      <div className="border-t border-[#1E2D4A] p-3">
        <div className="rounded-lg border border-[#1E2D4A] bg-[#0B1120] p-2.5">
          <div className="flex items-center justify-between gap-2 text-[11px]">
            <span className="text-slate-400 shrink-0">{t('nav.sector')}</span>
            <span className="font-medium text-slate-200 truncate">{t('nav.greaterMumbai')}</span>
          </div>
          <div className="mt-1 flex items-center justify-between gap-2 text-[11px]">
            <span className="text-slate-400 shrink-0">{t('nav.protocolMode')}</span>
            <span className="text-blue-300 font-medium truncate">{t('nav.humanInLoop')}</span>
          </div>
        </div>
      </div>
    </div>
  )
}

export function AppShell({ children }) {
  const { t, i18n } = useTranslation()
  const { state, dispatch } = useApp()
  const location = useLocation()
  const navigate = useNavigate()
  const now = useLiveNow(60000)
  const [mobileOpen, setMobileOpen] = useState(false)
  const [notifOpen, setNotifOpen] = useState(false)
  const [userMenuOpen, setUserMenuOpen] = useState(false)

  const titleKey = ROUTE_TITLE_KEYS[location.pathname]
  const pageTitle = titleKey ? t(titleKey) : t('common.commandCentre')
  const unreadCount = state.notifications.filter((n) => !n.read).length

  const handleResetDemo = () => {
    dispatch({ type: 'RESET_DEMO' })
    setUserMenuOpen(false)
    toast.success(t('common.demoRestoredToast'))
    navigate('/')
  }

  const handleStartDemoGuide = () => {
    dispatch({ type: 'SET_DEMO_GUIDE', payload: { open: true, step: 0 } })
    navigate('/')
  }

  return (
    <div className="flex min-h-screen bg-[#0B1120] text-slate-100">
      {/* Desktop Sidebar */}
      <aside className="hidden lg:flex lg:w-64 lg:flex-col lg:fixed lg:inset-y-0 border-r border-[#1E2D4A] z-30">
        <SidebarContent />
      </aside>

      {/* Mobile Drawer */}
      <Sheet open={mobileOpen} onOpenChange={setMobileOpen}>
        <SheetContent side="left" className="p-0 w-72 bg-[#080D18]">
          <SheetHeader className="sr-only">
            <SheetTitle>{t('nav.openMenu')}</SheetTitle>
          </SheetHeader>
          <SidebarContent onNavigate={() => setMobileOpen(false)} />
        </SheetContent>
      </Sheet>

      {/* Main Content Area */}
      <div className="flex flex-1 flex-col lg:pl-64 min-w-0">
        {/* Slim Persistent Demo Banner */}
        <div className="flex items-center justify-center gap-2 border-b border-amber-500/20 bg-amber-500/10 px-3 py-1 text-[11px] font-medium text-amber-200 text-center">
          <ShieldAlert className="h-3.5 w-3.5 text-amber-400 shrink-0" aria-hidden="true" />
          <span>{t('common.demoBanner')}</span>
        </div>

        {/* Top Navbar */}
        <header className="sticky top-0 z-20 flex h-14 items-center justify-between gap-2 border-b border-[#1E2D4A] bg-[#0B1120]/95 backdrop-blur px-3 sm:px-4 lg:px-6">
          <div className="flex items-center gap-2.5 min-w-0">
            <Button
              variant="ghost"
              size="icon"
              className="lg:hidden shrink-0"
              onClick={() => setMobileOpen(true)}
              aria-label={t('nav.openMenu')}
            >
              <Menu className="h-5 w-5" />
            </Button>

            <div className="min-w-0">
              <div className="flex items-center gap-1.5 text-[11px] text-slate-400">
                <span className="truncate">{t('common.mumbaiOperations')}</span>
                <ChevronRight className="h-3 w-3 shrink-0" aria-hidden="true" />
                <span className="text-slate-300 truncate">{pageTitle}</span>
              </div>
              <h1 className="text-sm sm:text-base font-semibold text-white truncate">
                {pageTitle}
              </h1>
            </div>
          </div>

          <div className="flex items-center gap-1.5 sm:gap-2.5 shrink-0">
            {/* System status */}
            <div className="hidden xl:flex items-center gap-2 rounded-full border border-emerald-500/30 bg-emerald-500/10 px-2.5 py-1 text-[11px] font-medium text-emerald-300 whitespace-nowrap">
              <span className="h-2 w-2 rounded-full bg-emerald-400" aria-hidden="true" />
              <span>{t('common.commandOnline')}</span>
            </div>

            {/* Language Switcher (EN | हिन्दी) */}
            <div
              className="inline-flex items-center rounded-lg border border-[#1E2D4A] bg-[#111B2E] p-0.5 text-[11px]"
              role="group"
              aria-label={t('nav.language')}
            >
              <Languages className="h-3.5 w-3.5 text-slate-400 mx-1.5 hidden sm:block shrink-0" aria-hidden="true" />
              {SUPPORTED_LANGUAGES.map((lang) => {
                const active = i18n.language === lang.code
                return (
                  <button
                    key={lang.code}
                    type="button"
                    onClick={() => i18n.changeLanguage(lang.code)}
                    className={cn(
                      'rounded-md px-2 py-1 font-medium transition-colors whitespace-nowrap',
                      active
                        ? 'bg-blue-600 text-white'
                        : 'text-slate-400 hover:text-slate-100'
                    )}
                  >
                    {lang.label}
                  </button>
                )
              })}
            </div>

            {/* Run Demo Scenario */}
            <Button
              variant="outline"
              size="sm"
              onClick={handleStartDemoGuide}
              className="hidden md:inline-flex border-blue-500/40 bg-blue-500/10 text-blue-200 hover:bg-blue-500/20 whitespace-nowrap"
            >
              <PlayCircle className="h-3.5 w-3.5 text-blue-400 shrink-0" aria-hidden="true" />
              <span>{t('common.runDemoScenario')}</span>
            </Button>

            {/* Notifications */}
            <div className="relative">
              <Button
                variant="outline"
                size="icon"
                aria-label={t('nav.notifications')}
                onClick={() => {
                  setNotifOpen((o) => !o)
                  setUserMenuOpen(false)
                  if (!notifOpen && unreadCount > 0) {
                    dispatch({ type: 'MARK_NOTIFICATIONS_READ' })
                  }
                }}
              >
                <Bell className="h-4 w-4" />
                {unreadCount > 0 && (
                  <span className="absolute -right-1 -top-1 flex h-4 min-w-4 items-center justify-center rounded-full bg-red-600 px-1 text-[10px] font-bold text-white">
                    {unreadCount}
                  </span>
                )}
              </Button>

              {notifOpen && (
                <div className="absolute right-0 mt-2 w-80 max-w-[90vw] rounded-xl border border-[#1E2D4A] bg-[#111B2E] p-3 shadow-2xl z-50">
                  <div className="flex items-center justify-between border-b border-[#1E2D4A] pb-2 mb-2">
                    <span className="text-xs font-semibold text-white">{t('common.recentActivity')}</span>
                    <button
                      onClick={() => setNotifOpen(false)}
                      className="text-[11px] text-slate-400 hover:text-white"
                    >
                      {t('common.close')}
                    </button>
                  </div>
                  <div className="max-h-72 space-y-2 overflow-y-auto">
                    {state.notifications.slice(0, 8).map((n) => {
                      const { title, detail } = translateActivity(n, t)
                      return (
                        <div
                          key={n.id}
                          className="rounded-lg border border-[#1E2D4A] bg-[#0B1120] p-2 text-xs"
                        >
                          <div className="font-medium text-slate-100">{title}</div>
                          <div className="mt-0.5 text-[11px] text-slate-400">{detail}</div>
                          <div className="mt-1 text-[10px] text-slate-500">
                            {formatMinutesAgo(n.timestamp, t, now)}
                          </div>
                        </div>
                      )
                    })}
                  </div>
                </div>
              )}
            </div>

            {/* Dispatcher Avatar Menu */}
            <div className="relative">
              <button
                onClick={() => {
                  setUserMenuOpen((o) => !o)
                  setNotifOpen(false)
                }}
                aria-label={t('nav.dispatcherMenu')}
                className="flex items-center gap-2 rounded-lg border border-[#1E2D4A] bg-[#111B2E] px-2.5 py-1.5 text-xs hover:bg-[#16223A]"
              >
                <div className="flex h-6 w-6 items-center justify-center rounded-full bg-blue-600/30 text-blue-300 shrink-0">
                  <User className="h-3.5 w-3.5" aria-hidden="true" />
                </div>
                <span className="hidden md:inline font-medium text-slate-200 whitespace-nowrap">
                  {t('common.dispatcherName')}
                </span>
              </button>

              {userMenuOpen && (
                <div className="absolute right-0 mt-2 w-56 rounded-xl border border-[#1E2D4A] bg-[#111B2E] p-2 shadow-2xl z-50">
                  <div className="px-2 py-1.5 border-b border-[#1E2D4A] mb-1">
                    <div className="text-xs font-semibold text-white">{t('common.dispatcherName')}</div>
                    <div className="text-[11px] text-slate-400">{t('common.shift')}</div>
                  </div>
                  <button
                    onClick={handleResetDemo}
                    className="flex w-full items-center gap-2 rounded-lg px-2 py-1.5 text-xs text-amber-300 hover:bg-[#16223A]"
                  >
                    <RotateCcw className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                    <span>{t('common.resetDemoData')}</span>
                  </button>
                  <button
                    onClick={() => {
                      setUserMenuOpen(false)
                      navigate('/settings')
                    }}
                    className="flex w-full items-center gap-2 rounded-lg px-2 py-1.5 text-xs text-slate-300 hover:bg-[#16223A]"
                  >
                    <Settings className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                    <span>{t('nav.settings')}</span>
                  </button>
                </div>
              )}
            </div>
          </div>
        </header>

        {/* Page Body */}
        <main className="flex-1 p-4 lg:p-6 min-w-0">{children}</main>
      </div>
    </div>
  )
}
