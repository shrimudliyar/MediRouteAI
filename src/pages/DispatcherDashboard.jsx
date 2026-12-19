import React, { useMemo, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import {
  Activity,
  Ambulance,
  Building2,
  AlertOctagon,
  Plus,
  PlayCircle,
  ArrowRight,
  AlertTriangle,
  Clock,
  ShieldCheck,
} from 'lucide-react'
import { useApp } from '@/context/AppContext'
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { Badge } from '@/components/ui/badge'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { MumbaiMap } from '@/components/maps/MumbaiMap'
import { PriorityBadge, EmergencyStatusBadge } from '@/components/StatusBadge'
import { TruthIndexBadge } from '@/components/TruthIndexBadge'
import { GoldenHourClock } from '@/components/GoldenHourClock'
import { computeTruthIndex } from '@/services/truthIndex'
import { EMERGENCY_STATUS, PRIORITIES, AMBULANCE_STATUSES, HOSPITAL_STATUSES, TRUTH_STATES } from '@/data/constants'
import { formatMinutesAgo, useLiveNow } from '@/lib/utils'
import { translateActivity, translateArea, translateEmergencyType, translateResource } from '@/lib/i18nHelpers'

export function DispatcherDashboard() {
  const { t } = useTranslation()
  const { state, dispatch } = useApp()
  const navigate = useNavigate()
  const now = useLiveNow(60000)
  const [priorityFilter, setPriorityFilter] = useState('ALL')
  const [statusFilter, setStatusFilter] = useState('ACTIVE')

  const activeEmergencies = useMemo(
    () =>
      state.emergencies.filter(
        (e) =>
          e.status !== EMERGENCY_STATUS.AT_HOSPITAL &&
          e.status !== EMERGENCY_STATUS.CANCELLED
      ),
    [state.emergencies]
  )

  const filteredEmergencies = useMemo(() => {
    return state.emergencies.filter((e) => {
      if (priorityFilter !== 'ALL' && e.priority !== priorityFilter) return false
      if (statusFilter === 'ACTIVE') {
        return (
          e.status !== EMERGENCY_STATUS.AT_HOSPITAL &&
          e.status !== EMERGENCY_STATUS.CANCELLED
        )
      }
      if (statusFilter !== 'ALL' && e.status !== statusFilter) return false
      return true
    })
  }, [state.emergencies, priorityFilter, statusFilter])

  const availableAmbulances = state.ambulances.filter(
    (a) => a.status === AMBULANCE_STATUSES.AVAILABLE
  ).length
  const readyHospitals = state.hospitals.filter(
    (h) => h.status === HOSPITAL_STATUSES.READY
  ).length
  const criticalCases = activeEmergencies.filter(
    (e) => e.priority === PRIORITIES.CRITICAL
  ).length

  const pendingReassignList = Object.entries(state.pendingReassignments || {})

  // Truth Index summary counts
  const truthSummary = useMemo(() => {
    const counts = { Confirmed: 0, Recent: 0, Outdated: 0, Unverified: 0 }
    state.hospitals.forEach((h) => {
      const truth = computeTruthIndex(h, now)
      if (truth.state === TRUTH_STATES.CONFIRMED) counts.Confirmed++
      else if (truth.state === TRUTH_STATES.RECENTLY_UPDATED) counts.Recent++
      else if (truth.state === TRUTH_STATES.OUTDATED) counts.Outdated++
      else counts.Unverified++
    })
    return counts
  }, [state.hospitals, now])

  const handleOpenCaseAction = (emergency) => {
    dispatch({ type: 'SET_ACTIVE_EMERGENCY', id: emergency.id })
    if (emergency.status === EMERGENCY_STATUS.REGISTERED) {
      navigate('/matching')
    } else if (
      emergency.status === EMERGENCY_STATUS.HOSPITAL_MATCHED ||
      emergency.status === EMERGENCY_STATUS.HOSPITAL_UNAVAILABLE
    ) {
      navigate('/routes')
    } else if (
      emergency.status === EMERGENCY_STATUS.PRE_ALERT_SENT ||
      emergency.status === EMERGENCY_STATUS.REASSIGNED
    ) {
      navigate('/pre-alerts')
    } else {
      navigate('/routes')
    }
  }

  return (
    <div className="space-y-5">
      {/* Top Action Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <p className="text-xs text-slate-400">{t('dashboard.subtitle')}</p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <Button
            variant="outline"
            size="sm"
            onClick={() => dispatch({ type: 'SET_DEMO_GUIDE', payload: { open: true, step: 0 } })}
            className="border-blue-500/40 bg-blue-500/10 text-blue-200 hover:bg-blue-500/20"
          >
            <PlayCircle className="h-4 w-4 text-blue-400 shrink-0" />
            <span>{t('common.runDemoScenario')}</span>
          </Button>
          <Button variant="destructive" size="sm" onClick={() => navigate('/register')}>
            <Plus className="h-4 w-4 shrink-0" />
            <span>{t('common.newEmergency')}</span>
          </Button>
        </div>
      </div>

      {/* Dynamic Reassignment Alert Banner */}
      {pendingReassignList.length > 0 && (
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 rounded-xl border border-red-500/40 bg-red-500/10 p-4">
          <div className="flex items-start gap-3">
            <AlertTriangle className="h-5 w-5 text-red-400 shrink-0 mt-0.5" />
            <div>
              <div className="text-sm font-semibold text-red-200">
                {t('dashboard.reassignBannerTitle', { count: pendingReassignList.length })}
              </div>
              <p className="text-xs text-red-300/90 mt-0.5">
                {pendingReassignList
                  .map(([id, info]) =>
                    t('dashboard.reassignBannerItem', {
                      id,
                      oldHospital: info.oldHospitalName,
                      newHospital: info.newHospitalName,
                    })
                  )
                  .join(' | ')}
              </p>
            </div>
          </div>
          <Button
            variant="destructive"
            size="sm"
            onClick={() => {
              dispatch({ type: 'SET_ACTIVE_EMERGENCY', id: pendingReassignList[0][0] })
              navigate('/routes')
            }}
          >
            <span>{t('dashboard.reviewConfirmReassign')}</span>
            <ArrowRight className="h-4 w-4 shrink-0" />
          </Button>
        </div>
      )}

      {/* 4 Metric Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
        <Card>
          <CardContent className="p-4 flex items-center justify-between gap-2">
            <div className="min-w-0">
              <p className="text-xs font-medium text-slate-400 truncate">{t('dashboard.activeEmergencies')}</p>
              <p className="mt-1 text-2xl font-bold text-white font-mono">{activeEmergencies.length}</p>
              <p className="mt-1 text-[11px] text-slate-400">
                {t('dashboard.totalToday', { count: state.emergencies.length })}
              </p>
            </div>
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-blue-500/15 border border-blue-500/30 text-blue-400">
              <Activity className="h-5 w-5" />
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardContent className="p-4 flex items-center justify-between gap-2">
            <div className="min-w-0">
              <p className="text-xs font-medium text-slate-400 truncate">{t('dashboard.availableAmbulances')}</p>
              <p className="mt-1 text-2xl font-bold text-white font-mono">
                {availableAmbulances}
                <span className="text-sm font-normal text-slate-400">/{state.ambulances.length}</span>
              </p>
              <p className="mt-1 text-[11px] text-emerald-400">{t('dashboard.alsBlsReady')}</p>
            </div>
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-emerald-500/15 border border-emerald-500/30 text-emerald-400">
              <Ambulance className="h-5 w-5" />
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardContent className="p-4 flex items-center justify-between gap-2">
            <div className="min-w-0">
              <p className="text-xs font-medium text-slate-400 truncate">{t('dashboard.readyHospitals')}</p>
              <p className="mt-1 text-2xl font-bold text-white font-mono">
                {readyHospitals}
                <span className="text-sm font-normal text-slate-400">/{state.hospitals.length}</span>
              </p>
              <p className="mt-1 text-[11px] text-slate-400">{t('dashboard.verifiedNodes')}</p>
            </div>
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-emerald-500/15 border border-emerald-500/30 text-emerald-400">
              <Building2 className="h-5 w-5" />
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardContent className="p-4 flex items-center justify-between gap-2">
            <div className="min-w-0">
              <p className="text-xs font-medium text-slate-400 truncate">{t('dashboard.criticalCases')}</p>
              <p className="mt-1 text-2xl font-bold text-red-400 font-mono">{criticalCases}</p>
              <p className="mt-1 text-[11px] text-red-300/80">{t('dashboard.priorityDispatchActive')}</p>
            </div>
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-red-500/15 border border-red-500/30 text-red-400">
              <AlertOctagon className="h-5 w-5" />
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Main Grid: Map + Hospital Readiness */}
      <div className="grid grid-cols-1 xl:grid-cols-3 gap-5">
        <Card className="xl:col-span-2">
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-3">
            <div>
              <CardTitle>{t('dashboard.mapTitle')}</CardTitle>
              <CardDescription>{t('dashboard.mapSubtitle')}</CardDescription>
            </div>
            <Badge variant="neutral" className="whitespace-nowrap">{t('common.simulatedGps')}</Badge>
          </CardHeader>
          <CardContent>
            <MumbaiMap
              hospitals={state.hospitals}
              ambulances={state.ambulances}
              emergencies={activeEmergencies}
              heightClass="h-[360px]"
            />
          </CardContent>
        </Card>

        {/* Hospital Readiness & Truth Index Panel */}
        <Card className="flex flex-col">
          <CardHeader className="pb-2">
            <div className="flex items-center justify-between gap-2">
              <CardTitle>{t('dashboard.hospitalReadiness')}</CardTitle>
              <Button variant="ghost" size="sm" className="h-7 text-xs" onClick={() => navigate('/hospitals')}>
                {t('common.manage')}
              </Button>
            </div>
            <CardDescription>{t('dashboard.liveCapacityTruth')}</CardDescription>
            {/* Truth Index Summary Strip */}
            <div className="mt-2 flex flex-wrap items-center gap-1.5 rounded-lg border border-[#1E2D4A] bg-[#0B1120] p-2 text-[11px]">
              <ShieldCheck className="h-3.5 w-3.5 text-emerald-400 shrink-0" />
              <span className="text-slate-400 mr-1">{t('truth.title')}:</span>
              <span className="text-emerald-300 font-medium">{truthSummary.Confirmed} {t('truth.Confirmed')}</span>
              <span className="text-slate-600">•</span>
              <span className="text-blue-300 font-medium">{truthSummary.Recent} {t('truth.RecentShort')}</span>
              <span className="text-slate-600">•</span>
              <span className="text-amber-300 font-medium">{truthSummary.Outdated} {t('truth.Outdated')}</span>
              <span className="text-slate-600">•</span>
              <span className="text-red-300 font-medium">{truthSummary.Unverified} {t('truth.Unverified')}</span>
            </div>
          </CardHeader>
          <CardContent className="flex-1 space-y-2.5 overflow-y-auto max-h-[320px]">
            {state.hospitals.map((h) => {
              const truth = computeTruthIndex(h, now)
              return (
                <div
                  key={h.id}
                  className="rounded-lg border border-[#1E2D4A] bg-[#0B1120] p-2.5 space-y-1.5"
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <div className="text-xs font-semibold text-white truncate">{h.name}</div>
                      <div className="text-[11px] text-slate-400">{translateArea(h.area, t)}</div>
                    </div>
                    <Badge
                      className="whitespace-nowrap"
                      variant={
                        h.status === HOSPITAL_STATUSES.READY
                          ? 'success'
                          : h.status === HOSPITAL_STATUSES.BUSY
                          ? 'warning'
                          : 'critical'
                      }
                    >
                      {t(`status.hospital.${h.status}`, h.status)}
                    </Badge>
                  </div>
                  <div className="flex flex-wrap items-center justify-between gap-2 text-[11px]">
                    <div className="text-slate-300">
                      {t('dashboard.icuLabel')}: <span className="font-mono font-semibold text-white">{h.icuBeds}/{h.icuTotal}</span>
                      <span className="mx-1.5 text-slate-600">|</span>
                      {t('dashboard.erCapLabel')}: <span className="font-mono">{h.emergencyCapacityPct}%</span>
                    </div>
                    <TruthIndexBadge truth={truth} lastUpdated={h.lastUpdated} compact />
                  </div>
                </div>
              )
            })}
          </CardContent>
        </Card>
      </div>

      {/* Bottom Grid: Active Emergencies + Activity Feed */}
      <div className="grid grid-cols-1 xl:grid-cols-3 gap-5">
        <Card className="xl:col-span-2">
          <CardHeader className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3">
            <div>
              <CardTitle>{t('dashboard.emergencyQueue')}</CardTitle>
              <CardDescription>{t('dashboard.queueSubtitle')}</CardDescription>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <Select value={priorityFilter} onValueChange={setPriorityFilter}>
                <SelectTrigger className="w-[140px] h-8 text-xs" aria-label={t('requests.colPriority')}>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="ALL">{t('dashboard.allPriorities')}</SelectItem>
                  <SelectItem value={PRIORITIES.CRITICAL}>{t('status.priority.Critical')}</SelectItem>
                  <SelectItem value={PRIORITIES.HIGH}>{t('status.priority.High')}</SelectItem>
                  <SelectItem value={PRIORITIES.MODERATE}>{t('status.priority.Moderate')}</SelectItem>
                </SelectContent>
              </Select>
              <Select value={statusFilter} onValueChange={setStatusFilter}>
                <SelectTrigger className="w-[155px] h-8 text-xs" aria-label={t('requests.colStatus')}>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="ACTIVE">{t('dashboard.activeCases')}</SelectItem>
                  <SelectItem value="ALL">{t('dashboard.allStatuses')}</SelectItem>
                  <SelectItem value={EMERGENCY_STATUS.REGISTERED}>{t('status.Registered')}</SelectItem>
                  <SelectItem value={EMERGENCY_STATUS.HOSPITAL_MATCHED}>{t('status.Hospital Matched')}</SelectItem>
                  <SelectItem value={EMERGENCY_STATUS.PRE_ALERT_SENT}>{t('status.Pre-Alert Sent')}</SelectItem>
                  <SelectItem value={EMERGENCY_STATUS.EN_ROUTE}>{t('status.En Route')}</SelectItem>
                </SelectContent>
              </Select>
            </div>
          </CardHeader>
          <CardContent className="space-y-3">
            {filteredEmergencies.length === 0 ? (
              <div className="rounded-lg border border-dashed border-[#1E2D4A] p-8 text-center text-xs text-slate-400">
                {t('dashboard.noMatchingCases')}
              </div>
            ) : (
              filteredEmergencies.map((emr) => {
                const hospital = state.hospitals.find((h) => h.id === emr.matchedHospitalId)
                const pendingReassign = state.pendingReassignments?.[emr.id]
                return (
                  <div
                    key={emr.id}
                    className="rounded-xl border border-[#1E2D4A] bg-[#0B1120] p-3.5 hover:border-slate-600 transition-colors"
                  >
                    <div className="flex flex-wrap items-start justify-between gap-2">
                      <div className="space-y-1 min-w-0">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="font-mono text-xs font-semibold text-blue-300">{emr.id}</span>
                          <PriorityBadge priority={emr.priority} />
                          <EmergencyStatusBadge status={emr.status} />
                        </div>
                        <div className="text-sm font-semibold text-white">
                          {translateEmergencyType(emr.type, t)}
                        </div>
                        <div className="text-xs text-slate-400">
                          {t('dashboard.pickup')}: <span className="text-slate-200">{translateArea(emr.area, t)}</span>
                          {hospital && (
                            <>
                              <span className="mx-1.5 text-slate-600">→</span>
                              {t('dashboard.hospital')}: <span className="text-emerald-300">{hospital.name}</span>
                            </>
                          )}
                        </div>
                      </div>

                      <div className="flex flex-col items-end gap-2">
                        <GoldenHourClock emergency={emr} />
                        <div className="flex items-center gap-2 text-[11px] text-slate-400">
                          {emr.assignedAmbulanceId && (
                            <span className="font-mono text-slate-300">{emr.assignedAmbulanceId}</span>
                          )}
                          {emr.etaMinutes !== null && emr.etaMinutes !== undefined && (
                            <span className="text-blue-300 font-medium">
                              {t('common.etaMinutes', { minutes: emr.etaMinutes })}
                            </span>
                          )}
                        </div>
                      </div>
                    </div>

                    {pendingReassign && (
                      <div className="mt-2.5 flex flex-wrap items-center justify-between gap-2 rounded-lg border border-red-500/30 bg-red-500/10 px-3 py-1.5 text-xs text-red-200">
                        <span>{t('dashboard.reassignNeeded', { hospital: pendingReassign.oldHospitalName })}</span>
                        <Button
                          size="sm"
                          variant="destructive"
                          className="h-7 text-xs"
                          onClick={() => handleOpenCaseAction(emr)}
                        >
                          {t('dashboard.reassignNow')}
                        </Button>
                      </div>
                    )}

                    <div className="mt-3 flex flex-wrap items-center justify-between gap-2 border-t border-[#1E2D4A]/70 pt-2.5">
                      <div className="flex flex-wrap gap-1.5">
                        {emr.requiredSpecialist && (
                          <Badge variant="outline">{translateResource(emr.requiredSpecialist, t)}</Badge>
                        )}
                        {(emr.requiredFacilities || []).map((f) => (
                          <Badge key={f} variant="neutral">{translateResource(f, t)}</Badge>
                        ))}
                      </div>
                      <Button size="sm" variant="secondary" className="h-7 text-xs" onClick={() => handleOpenCaseAction(emr)}>
                        <span>
                          {emr.status === EMERGENCY_STATUS.REGISTERED
                            ? t('dashboard.matchHospital')
                            : emr.status === EMERGENCY_STATUS.HOSPITAL_MATCHED
                            ? t('dashboard.planRoute')
                            : emr.status === EMERGENCY_STATUS.PRE_ALERT_SENT || emr.status === EMERGENCY_STATUS.REASSIGNED
                            ? t('dashboard.viewPreAlert')
                            : t('dashboard.openRoute')}
                        </span>
                        <ArrowRight className="h-3.5 w-3.5 shrink-0" />
                      </Button>
                    </div>
                  </div>
                )
              })
            )}
          </CardContent>
        </Card>

        {/* Recent Activity Feed */}
        <Card>
          <CardHeader className="pb-3">
            <CardTitle>{t('dashboard.activityLogTitle')}</CardTitle>
            <CardDescription>{t('dashboard.activityLogSubtitle')}</CardDescription>
          </CardHeader>
          <CardContent className="space-y-2.5 max-h-[460px] overflow-y-auto">
            {state.activityLog.slice(0, 12).map((act) => {
              const { title, detail } = translateActivity(act, t)
              return (
                <div
                  key={act.id}
                  className="rounded-lg border border-[#1E2D4A] bg-[#0B1120] p-2.5 text-xs"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-semibold text-slate-100">{title}</span>
                    <span className="flex items-center gap-1 text-[10px] text-slate-500 shrink-0">
                      <Clock className="h-3 w-3" />
                      {formatMinutesAgo(act.timestamp, t, now)}
                    </span>
                  </div>
                  <p className="mt-1 text-[11px] text-slate-400">{detail}</p>
                </div>
              )
            })}
          </CardContent>
        </Card>
      </div>
    </div>
  )
}
