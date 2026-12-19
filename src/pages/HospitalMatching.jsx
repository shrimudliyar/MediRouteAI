import React, { useMemo, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import {
  XCircle,
  AlertTriangle,
  Info,
  ShieldCheck,
  ArrowRight,
  GitCompare,
  History,
  Loader2,
  Clock,
} from 'lucide-react'
import { useApp } from '@/context/AppContext'
import { Card, CardContent } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { Badge } from '@/components/ui/badge'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { Sheet, SheetContent, SheetHeader, SheetTitle, SheetDescription } from '@/components/ui/sheet'
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription, DialogFooter } from '@/components/ui/dialog'
import { Tooltip, TooltipContent, TooltipTrigger } from '@/components/ui/tooltip'
import { Input } from '@/components/ui/input'
import { PriorityBadge, EmergencyStatusBadge } from '@/components/StatusBadge'
import { TruthIndexBadge } from '@/components/TruthIndexBadge'
import { GoldenHourClock } from '@/components/GoldenHourClock'
import { ReadinessChecklist } from '@/components/ReadinessChecklist'
import { rankHospitalsForEmergency } from '@/services/matchingEngine'
import { OVERRIDE_REASONS, READINESS_LEVELS } from '@/data/constants'
import { formatMinutesAgo, useLiveNow } from '@/lib/utils'
import { translateArea, translateEmergencyType, translateResource } from '@/lib/i18nHelpers'
import { toast } from 'sonner'

export function HospitalMatching() {
  const { t } = useTranslation()
  const { state, dispatch } = useApp()
  const navigate = useNavigate()
  const now = useLiveNow(60000)

  const activeEmergency =
    state.emergencies.find((e) => e.id === state.activeEmergencyId) || state.emergencies[0]

  const [confirmingId, setConfirmingId] = useState(null)
  const [explainHospitalId, setExplainHospitalId] = useState(null)
  const [compareIds, setCompareIds] = useState([])
  const [compareOpen, setCompareOpen] = useState(false)
  const [auditOpen, setAuditOpen] = useState(false)

  // Override modal state
  const [overrideTarget, setOverrideTarget] = useState(null)
  const [overrideReason, setOverrideReason] = useState(OVERRIDE_REASONS[0])
  const [overrideNote, setOverrideNote] = useState('')

  const { eligible, excluded } = useMemo(() => {
    if (!activeEmergency) return { eligible: [], excluded: [] }
    return rankHospitalsForEmergency(activeEmergency, state.hospitals, null, [], now)
  }, [activeEmergency, state.hospitals, now])

  const topRecommendation = eligible[0] || null
  const explainItem = useMemo(
    () => eligible.find((e) => e.hospital.id === explainHospitalId) || null,
    [eligible, explainHospitalId]
  )

  const handleRequestConfirmation = (hospitalId, hospitalName) => {
    setConfirmingId(hospitalId)
    setTimeout(() => {
      dispatch({
        type: 'CONFIRM_HOSPITAL_RESOURCES',
        payload: { hospitalId, confirmedBy: 'ER Duty Officer (Live Ping)' },
      })
      setConfirmingId(null)
      toast.success(t('matching.confirmedToast', { name: hospitalName }))
    }, 650)
  }

  const handleSelectHospital = (candidate) => {
    const isOverride = topRecommendation && candidate.hospital.id !== topRecommendation.hospital.id
    if (isOverride) {
      setOverrideTarget(candidate)
      return
    }
    dispatch({
      type: 'SELECT_HOSPITAL',
      payload: {
        emergencyId: activeEmergency.id,
        hospitalId: candidate.hospital.id,
        recommendedHospitalId: topRecommendation?.hospital.id,
        isOverride: false,
      },
    })
    toast.success(
      t('matching.matchedToast', { emrId: activeEmergency.id, hospName: candidate.hospital.name })
    )
    navigate('/routes')
  }

  const handleConfirmOverride = () => {
    if (!overrideTarget) return
    dispatch({
      type: 'SELECT_HOSPITAL',
      payload: {
        emergencyId: activeEmergency.id,
        hospitalId: overrideTarget.hospital.id,
        recommendedHospitalId: topRecommendation?.hospital.id,
        isOverride: true,
        reason: overrideReason,
        note: overrideNote,
      },
    })
    toast.success(t('matching.overrideToast', { hospName: overrideTarget.hospital.name }))
    setOverrideTarget(null)
    setOverrideNote('')
    navigate('/routes')
  }

  const toggleCompare = (id) => {
    setCompareIds((prev) =>
      prev.includes(id) ? prev.filter((x) => x !== id) : prev.length < 3 ? [...prev, id] : prev
    )
  }

  if (!activeEmergency) {
    return (
      <Card>
        <CardContent className="p-8 text-center text-sm text-slate-400">
          {t('matching.noEmergencies')}
        </CardContent>
      </Card>
    )
  }

  const comparedCandidates = eligible.filter((e) => compareIds.includes(e.hospital.id))

  return (
    <div className="space-y-5">
      {/* Emergency Selector & Summary */}
      <Card>
        <CardContent className="p-4 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div className="space-y-1.5 min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <Select
                value={activeEmergency.id}
                onValueChange={(id) => dispatch({ type: 'SET_ACTIVE_EMERGENCY', id })}
              >
                <SelectTrigger className="w-[190px] h-8 font-mono text-xs text-blue-300">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {state.emergencies.map((e) => (
                    <SelectItem key={e.id} value={e.id}>
                      {e.id} — {translateEmergencyType(e.type, t).split('/')[0]}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
              <PriorityBadge priority={activeEmergency.priority} />
              <EmergencyStatusBadge status={activeEmergency.status} />
              <GoldenHourClock emergency={activeEmergency} />
            </div>
            <div className="text-sm font-semibold text-white">
              {translateEmergencyType(activeEmergency.type, t)} •{' '}
              <span className="text-slate-300 font-normal">
                {translateArea(activeEmergency.area, t)}
              </span>
            </div>
            <div className="flex flex-wrap items-center gap-1.5 text-xs text-slate-400">
              <span>{t('matching.required')}</span>
              {activeEmergency.requiredSpecialist && (
                <Badge variant="default">
                  {translateResource(activeEmergency.requiredSpecialist, t)}
                </Badge>
              )}
              {(activeEmergency.requiredFacilities || []).map((f) => (
                <Badge key={f} variant="neutral">
                  {translateResource(f, t)}
                </Badge>
              ))}
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {compareIds.length >= 2 && (
              <Button variant="outline" size="sm" onClick={() => setCompareOpen(true)}>
                <GitCompare className="h-4 w-4 text-blue-400" />
                <span>{t('matching.compare', { count: compareIds.length })}</span>
              </Button>
            )}
            <Button variant="outline" size="sm" onClick={() => setAuditOpen(true)}>
              <History className="h-4 w-4 text-slate-400" />
              <span>{t('matching.auditTrail', { count: state.auditLog.length })}</span>
            </Button>
          </div>
        </CardContent>
      </Card>

      {/* Formula Bar */}
      <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-[#1E2D4A] bg-[#080D18] px-4 py-2 text-[11px] text-slate-400">
        <span>
          <strong className="text-slate-200">{t('matching.formulaLabel')}</strong>{' '}
          {t('matching.formulaText')}
        </span>
        <span className="text-blue-300">{t('matching.gateActive')}</span>
      </div>

      {/* Eligible Ranked Hospitals */}
      <div className="space-y-3">
        <h2 className="text-sm font-semibold text-white">
          {t('matching.eligibleHospitals', { count: eligible.length })}
        </h2>

        {eligible.length === 0 ? (
          <Card>
            <CardContent className="p-6 text-center text-xs text-amber-300">
              {t('matching.noEligible')}
            </CardContent>
          </Card>
        ) : (
          eligible.map((item, idx) => {
            const { hospital, score, distanceKm, travelMinutes, readiness, truth, components, confidence } = item
            const isTop = idx === 0
            const isConfirming = confirmingId === hospital.id

            const oldestTime = formatMinutesAgo(truth.oldestCritical?.lastUpdated || hospital.lastUpdated, t, now)
            const oldestResourceName = translateResource(truth.oldestCritical?.resourceKey || 'ICU Bed', t)

            const cContrib = Number((components.C * 0.35).toFixed(1))
            const rContrib = Number((components.R * 0.30).toFixed(1))
            const tContrib = Number((components.T * 0.25).toFixed(1))
            const fContrib = Number((components.F * 0.10).toFixed(1))

            return (
              <Card
                key={hospital.id}
                className={isTop ? 'border-blue-500/50 bg-[#111B2E]' : ''}
              >
                <CardContent className="p-4 space-y-3">
                  <div className="flex flex-col lg:flex-row lg:items-start justify-between gap-4">
                    <div className="space-y-1.5 min-w-0">
                      <div className="flex flex-wrap items-center gap-2">
                        {isTop && <Badge variant="default">{t('matching.topRecommendation')}</Badge>}
                        <Badge
                          variant={
                            readiness.level === READINESS_LEVELS.FULLY_READY ? 'success' : 'warning'
                          }
                        >
                          {t(`status.readiness.${readiness.level}`)}
                        </Badge>
                        <TruthIndexBadge truth={truth} lastUpdated={hospital.lastUpdated} />
                        <Tooltip>
                          <TooltipTrigger asChild>
                            <span className="inline-flex items-center gap-1 text-[11px] text-slate-400 cursor-help">
                              <Clock className="h-3 w-3 text-slate-500" aria-hidden="true" />
                              <span>{t('common.updated', { time: oldestTime })}</span>
                            </span>
                          </TooltipTrigger>
                          <TooltipContent>
                            {t('truth.oldestCritical', {
                              resource: oldestResourceName,
                              time: oldestTime,
                            })}
                          </TooltipContent>
                        </Tooltip>
                      </div>

                      <h3 className="text-base font-semibold text-white">{hospital.name}</h3>
                      <p className="text-xs text-slate-400">
                        {translateArea(hospital.area, t)} •{' '}
                        <span className="text-slate-200">{t('common.km', { value: distanceKm })}</span> •{' '}
                        <span className="text-blue-300 font-medium">
                          {t('common.etaSimulated', { minutes: travelMinutes })}
                        </span>{' '}
                        • {t('matching.confidence')}{' '}
                        <span className={confidence === 'Low' ? 'text-amber-300 font-medium' : 'text-slate-200'}>
                          {t(`status.confidence.${confidence}`)}
                        </span>
                      </p>
                    </div>

                    {/* Score Box */}
                    <div className="flex items-center gap-4 shrink-0">
                      <div className="text-right">
                        <div className="text-[10px] uppercase tracking-wider text-slate-400">
                          {t('matching.suitability')}
                        </div>
                        <div className="text-2xl font-bold font-mono text-white">
                          {score}
                          <span className="text-xs font-normal text-slate-400">/100</span>
                        </div>
                      </div>
                      <Button onClick={() => handleSelectHospital(item)}>
                        <span>{t('matching.selectHospital')}</span>
                        <ArrowRight className="h-4 w-4" />
                      </Button>
                    </div>
                  </div>

                  {/* Truth Index Confirmation Prompt */}
                  {truth.needsConfirmation && (
                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 rounded-lg border border-amber-500/30 bg-amber-500/10 px-3 py-2 text-xs text-amber-200">
                      <div className="flex items-center gap-2">
                        <AlertTriangle className="h-4 w-4 text-amber-400 shrink-0" />
                        <span>
                          {t('matching.truthPrompt', {
                            state: t(`truth.${truth.state}`),
                            score: truth.score,
                          })}
                        </span>
                      </div>
                      <Button
                        size="sm"
                        variant="warning"
                        disabled={isConfirming}
                        onClick={() => handleRequestConfirmation(hospital.id, hospital.name)}
                        className="shrink-0 h-7 text-xs"
                      >
                        {isConfirming ? (
                          <>
                            <Loader2 className="h-3.5 w-3.5 animate-spin" />
                            <span>{t('matching.verifying')}</span>
                          </>
                        ) : (
                          <>
                            <ShieldCheck className="h-3.5 w-3.5" />
                            <span>{t('matching.requestConfirmation')}</span>
                          </>
                        )}
                      </Button>
                    </div>
                  )}

                  {/* Readiness Checklist & Score Breakdown */}
                  <div className="grid grid-cols-1 lg:grid-cols-2 gap-3 pt-1">
                    <div className="rounded-lg border border-[#1E2D4A] bg-[#0B1120] p-2.5">
                      <div className="text-[11px] font-semibold text-slate-300 mb-2">
                        {t('readiness.title')}
                      </div>
                      <ReadinessChecklist
                        checklist={readiness.checklist}
                        hospitalId={hospital.id}
                        hospitalName={hospital.name}
                        allowVerify={true}
                      />
                    </div>

                    <div className="rounded-lg border border-[#1E2D4A] bg-[#0B1120] p-2.5 flex flex-col justify-between gap-3">
                      <div className="space-y-2">
                        <div className="flex items-center justify-between">
                          <span className="text-[11px] font-semibold text-slate-300">
                            {t('matching.scoreBreakdown')}
                          </span>
                          <span className="font-mono text-[11px] text-slate-400">{score}/100</span>
                        </div>

                        {/* Stacked weighted contribution bar */}
                        <div className="space-y-1.5">
                          <div className="h-2.5 w-full rounded-full bg-[#111B2E] border border-[#1E2D4A] overflow-hidden flex">
                            <div
                              className="h-full bg-blue-500 transition-all"
                              style={{ width: `${cContrib}%` }}
                              title={`${t('matching.clinicalWeight')}: +${cContrib}`}
                            />
                            <div
                              className="h-full bg-emerald-500 transition-all"
                              style={{ width: `${rContrib}%` }}
                              title={`${t('matching.resourceWeight')}: +${rContrib}`}
                            />
                            <div
                              className="h-full bg-cyan-400 transition-all"
                              style={{ width: `${tContrib}%` }}
                              title={`${t('matching.travelWeight')}: +${tContrib}`}
                            />
                            <div
                              className="h-full bg-amber-400 transition-all"
                              style={{ width: `${fContrib}%` }}
                              title={`${t('matching.truthWeight')}: +${fContrib}`}
                            />
                          </div>
                          <div className="flex flex-wrap items-center justify-between gap-2 text-[10px] text-slate-400 font-mono">
                            <span className="flex items-center gap-1">
                              <span className="h-2 w-2 rounded-full bg-blue-500" />+{cContrib}
                            </span>
                            <span className="flex items-center gap-1">
                              <span className="h-2 w-2 rounded-full bg-emerald-500" />+{rContrib}
                            </span>
                            <span className="flex items-center gap-1">
                              <span className="h-2 w-2 rounded-full bg-cyan-400" />+{tContrib}
                            </span>
                            <span className="flex items-center gap-1">
                              <span className="h-2 w-2 rounded-full bg-amber-400" />+{fContrib}
                            </span>
                          </div>
                        </div>
                      </div>

                      <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 text-center text-xs">
                        <div className="rounded bg-[#111B2E] p-1.5 border border-blue-500/20">
                          <div className="text-[10px] text-slate-400 truncate">{t('matching.clinicalWeight')}</div>
                          <div className="font-mono font-semibold text-blue-300">{components.C}</div>
                        </div>
                        <div className="rounded bg-[#111B2E] p-1.5 border border-emerald-500/20">
                          <div className="text-[10px] text-slate-400 truncate">{t('matching.resourceWeight')}</div>
                          <div className="font-mono font-semibold text-emerald-300">{components.R}</div>
                        </div>
                        <div className="rounded bg-[#111B2E] p-1.5 border border-cyan-500/20">
                          <div className="text-[10px] text-slate-400 truncate">{t('matching.travelWeight')}</div>
                          <div className="font-mono font-semibold text-cyan-300">{components.T}</div>
                        </div>
                        <div className="rounded bg-[#111B2E] p-1.5 border border-amber-500/20">
                          <div className="text-[10px] text-slate-400 truncate">{t('matching.truthWeight')}</div>
                          <div className="font-mono font-semibold text-amber-300">{components.F}</div>
                        </div>
                      </div>
                    </div>
                  </div>

                  {/* Footer Actions */}
                  <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
                    <label className="flex items-center gap-2 text-xs text-slate-400 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={compareIds.includes(hospital.id)}
                        onChange={() => toggleCompare(hospital.id)}
                        className="rounded border-slate-700 bg-[#0B1120]"
                      />
                      <span>{t('matching.compareSideBySide')}</span>
                    </label>
                    <Button
                      variant="ghost"
                      size="sm"
                      className="h-7 text-xs"
                      onClick={() => setExplainHospitalId(hospital.id)}
                    >
                      <Info className="h-3.5 w-3.5 text-blue-400" />
                      <span>{t('matching.whyThisHospital')}</span>
                    </Button>
                  </div>
                </CardContent>
              </Card>
            )
          })
        )}
      </div>

      {/* Excluded Hospitals */}
      {excluded.length > 0 && (
        <div className="space-y-3 pt-2">
          <h2 className="text-sm font-semibold text-slate-300">
            {t('matching.excludedHospitals', { count: excluded.length })}
          </h2>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            {excluded.map(({ hospital, distanceKm, travelMinutes, readiness, exclusionReasons, exclusionReasonKeys, truth }) => (
              <Card key={hospital.id} className="border-red-500/25 bg-[#0B1120]">
                <CardContent className="p-4 space-y-2">
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <div className="flex flex-wrap items-center gap-2">
                        <Badge variant="critical">{t(`status.readiness.${readiness.level}`)}</Badge>
                        <TruthIndexBadge truth={truth} lastUpdated={hospital.lastUpdated} compact />
                      </div>
                      <h3 className="mt-1.5 text-sm font-semibold text-slate-200">{hospital.name}</h3>
                      <p className="text-[11px] text-slate-400">
                        {translateArea(hospital.area, t)} • {t('common.km', { value: distanceKm })} (
                        {t('common.etaMinutesFull', { minutes: travelMinutes })})
                      </p>
                    </div>
                  </div>
                  <div className="rounded-lg border border-red-500/20 bg-red-500/5 p-2.5 space-y-1">
                    <div className="text-[11px] font-semibold text-red-300">
                      {t('matching.exclusionReasons')}
                    </div>
                    {(exclusionReasonKeys && exclusionReasonKeys.length > 0
                      ? exclusionReasonKeys.map((rk) =>
                          t(rk.key, {
                            ...rk.params,
                            specialist: rk.params?.specialist
                              ? translateResource(rk.params.specialist, t)
                              : undefined,
                            facility: rk.params?.facility
                              ? translateResource(rk.params.facility, t)
                              : undefined,
                          })
                        )
                      : exclusionReasons
                    ).map((r, i) => (
                      <div key={i} className="flex items-center gap-1.5 text-xs text-red-200/90">
                        <XCircle className="h-3.5 w-3.5 text-red-400 shrink-0" />
                        <span>{r}</span>
                      </div>
                    ))}
                  </div>
                </CardContent>
              </Card>
            ))}
          </div>
        </div>
      )}

      {/* "Why this hospital?" Explainability Drawer */}
      <Sheet open={Boolean(explainItem)} onOpenChange={(o) => !o && setExplainHospitalId(null)}>
        <SheetContent>
          {explainItem && (
            <>
              <SheetHeader>
                <SheetTitle>{t('matching.whyTitle', { name: explainItem.hospital.name })}</SheetTitle>
                <SheetDescription>{t('matching.whySubtitle')}</SheetDescription>
              </SheetHeader>
              <div className="space-y-4 overflow-y-auto pr-1 text-xs mt-4">
                <div className="rounded-lg border border-[#1E2D4A] bg-[#0B1120] p-3 space-y-1">
                  <div className="text-slate-400">{t('matching.compositeScore')}</div>
                  <div className="text-2xl font-bold font-mono text-white">{explainItem.score}/100</div>
                  <div className="text-slate-300">
                    {t('matching.readinessLabel')}{' '}
                    <strong>{t(`status.readiness.${explainItem.readiness.level}`)}</strong> •{' '}
                    {t('matching.confidence')}{' '}
                    <strong>{t(`status.confidence.${explainItem.confidence}`)}</strong>
                  </div>
                </div>

                <div className="space-y-2">
                  <div className="font-semibold text-white">{t('matching.componentContributions')}</div>
                  <div className="space-y-1.5 text-slate-300">
                    <div className="flex justify-between">
                      <span>{t('matching.clinicalCap')}</span>
                      <span className="font-mono">{explainItem.components.C}/100</span>
                    </div>
                    <div className="flex justify-between">
                      <span>{t('matching.resourceDepth')}</span>
                      <span className="font-mono">{explainItem.components.R}/100</span>
                    </div>
                    <div className="flex justify-between">
                      <span>{t('matching.normalizedTravel')}</span>
                      <span className="font-mono">{explainItem.components.T}/100</span>
                    </div>
                    <div className="flex justify-between">
                      <span>{t('matching.truthReliability')}</span>
                      <span className="font-mono">
                        {explainItem.components.F}/100 ({t(`truth.${explainItem.truth.state}`)})
                      </span>
                    </div>
                  </div>
                </div>

                <div className="space-y-2">
                  <div className="font-semibold text-white">{t('readiness.checklistTitle')}</div>
                  <ReadinessChecklist
                    checklist={explainItem.readiness.checklist}
                    hospitalId={explainItem.hospital.id}
                    hospitalName={explainItem.hospital.name}
                    allowVerify={true}
                  />
                </div>

                {excluded.length > 0 && (
                  <div className="space-y-1.5">
                    <div className="font-semibold text-slate-200">{t('matching.whyCloserExcluded')}</div>
                    {excluded.map((ex) => (
                      <div key={ex.hospital.id} className="rounded border border-red-500/20 bg-red-500/5 p-2 text-[11px] text-red-200">
                        <strong>{ex.hospital.name}:</strong>{' '}
                        {(ex.exclusionReasonKeys || [])
                          .map((rk) =>
                            t(rk.key, {
                              ...rk.params,
                              specialist: rk.params?.specialist
                                ? translateResource(rk.params.specialist, t)
                                : undefined,
                              facility: rk.params?.facility
                                ? translateResource(rk.params.facility, t)
                                : undefined,
                            })
                          )
                          .join('; ')}
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </>
          )}
        </SheetContent>
      </Sheet>

      {/* Override Reason Dialog */}
      <Dialog open={Boolean(overrideTarget)} onOpenChange={(o) => !o && setOverrideTarget(null)}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>{t('matching.overrideTitle')}</DialogTitle>
            <DialogDescription>
              {t('matching.overrideDesc', {
                chosen: overrideTarget?.hospital.name,
                recommended: topRecommendation?.hospital.name,
              })}
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-3">
            <div>
              <label className="block text-xs font-medium text-slate-300 mb-1.5">
                {t('matching.overrideReasonLabel')}
              </label>
              <Select value={overrideReason} onValueChange={setOverrideReason}>
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {OVERRIDE_REASONS.map((r) => (
                    <SelectItem key={r} value={r}>
                      {t(`constants.overrideReasons.${r}`, r)}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-300 mb-1.5">
                {t('matching.optionalNote')}
              </label>
              <Input
                value={overrideNote}
                onChange={(e) => setOverrideNote(e.target.value)}
                placeholder={t('matching.notePlaceholder')}
              />
            </div>
          </div>
          <DialogFooter className="flex justify-end gap-2 pt-2">
            <Button variant="outline" onClick={() => setOverrideTarget(null)}>
              {t('common.cancel')}
            </Button>
            <Button onClick={handleConfirmOverride}>{t('matching.confirmOverride')}</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Side-by-Side Compare Dialog */}
      <Dialog open={compareOpen} onOpenChange={setCompareOpen}>
        <DialogContent className="max-w-3xl">
          <DialogHeader>
            <DialogTitle>{t('matching.compareTitle')}</DialogTitle>
            <DialogDescription>{t('matching.compareDesc')}</DialogDescription>
          </DialogHeader>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            {comparedCandidates.map((c) => (
              <div key={c.hospital.id} className="rounded-lg border border-[#1E2D4A] bg-[#0B1120] p-3 space-y-2 text-xs">
                <div className="font-semibold text-white">{c.hospital.name}</div>
                <div className="text-blue-300 font-mono text-lg font-bold">{c.score}/100</div>
                <div className="text-slate-400">
                  {t('matching.etaLabel')} {t('common.etaMinutesFull', { minutes: c.travelMinutes })} (
                  {t('common.km', { value: c.distanceKm })})
                </div>
                <div className="text-slate-300">
                  {t('matching.icuBedsLabel')} {c.hospital.icuBeds}/{c.hospital.icuTotal}
                </div>
                <div className="text-slate-300">
                  {t('matching.ventilatorsLabel')} {c.hospital.ventilators}
                </div>
                <TruthIndexBadge truth={c.truth} lastUpdated={c.hospital.lastUpdated} compact />
              </div>
            ))}
          </div>
        </DialogContent>
      </Dialog>

      {/* Audit Trail Dialog */}
      <Dialog open={auditOpen} onOpenChange={setAuditOpen}>
        <DialogContent className="max-w-2xl">
          <DialogHeader>
            <DialogTitle>{t('matching.auditTitle')}</DialogTitle>
            <DialogDescription>{t('matching.auditDesc')}</DialogDescription>
          </DialogHeader>
          <div className="max-h-80 space-y-2 overflow-y-auto">
            {state.auditLog.map((a) => (
              <div key={a.id} className="rounded-lg border border-[#1E2D4A] bg-[#0B1120] p-3 text-xs space-y-1">
                <div className="flex items-center justify-between gap-2">
                  <span className="font-mono text-blue-300 font-semibold">{a.emergencyId}</span>
                  <Badge variant={a.isOverride ? 'warning' : 'success'}>
                    {a.isOverride ? t('matching.humanOverride') : t('matching.aiAccepted')}
                  </Badge>
                </div>
                <div className="text-slate-200">
                  {t('matching.chosen')} <strong>{a.chosenHospital}</strong>
                  {a.isOverride && (
                    <span className="text-slate-400">
                      {' '}
                      ({t('matching.recommended')} {a.recommendedHospital})
                    </span>
                  )}
                </div>
                <div className="text-slate-400">
                  {a.dispatcher} • {t(`constants.overrideReasons.${a.reason}`, a.reason)}{' '}
                  {a.note ? `— "${a.note}"` : ''}
                </div>
              </div>
            ))}
          </div>
        </DialogContent>
      </Dialog>
    </div>
  )
}
