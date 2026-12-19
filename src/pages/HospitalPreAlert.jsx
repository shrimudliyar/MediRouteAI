import React, { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import {
  CheckCircle2,
  Ambulance,
  MapPin,
  ShieldAlert,
} from 'lucide-react'
import { useApp } from '@/context/AppContext'
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { Badge } from '@/components/ui/badge'
import { PriorityBadge, EmergencyStatusBadge } from '@/components/StatusBadge'
import { GoldenHourClock } from '@/components/GoldenHourClock'
import { ReadinessChecklist } from '@/components/ReadinessChecklist'
import { evaluateHospitalReadiness } from '@/services/readinessEngine'
import { EMERGENCY_STATUS, SPECIALISTS } from '@/data/constants'
import { formatMinutesAgo, useLiveNow } from '@/lib/utils'
import { translateArea, translateEmergencyType, translateResource } from '@/lib/i18nHelpers'
import { toast } from 'sonner'

export function HospitalPreAlert() {
  const { t } = useTranslation()
  const { state, dispatch } = useApp()
  const navigate = useNavigate()
  const now = useLiveNow(60000)

  const preAlertCases = state.emergencies.filter(
    (e) =>
      e.preAlert ||
      e.status === EMERGENCY_STATUS.PRE_ALERT_SENT ||
      e.status === EMERGENCY_STATUS.REASSIGNED ||
      e.status === EMERGENCY_STATUS.HOSPITAL_ACCEPTED ||
      e.status === EMERGENCY_STATUS.EN_ROUTE
  )

  const [selectedId, setSelectedId] = useState(
    preAlertCases.find((e) => e.id === state.activeEmergencyId)?.id || preAlertCases[0]?.id || null
  )

  const selected = preAlertCases.find((e) => e.id === selectedId) || preAlertCases[0] || null
  const hospital = selected ? state.hospitals.find((h) => h.id === selected.matchedHospitalId) : null
  const readiness = selected && hospital ? evaluateHospitalReadiness(selected, hospital, now) : null

  const translateChecklistLabel = (label) => {
    const exact = t(`preAlerts.checklistItems.${label}`)
    if (exact !== `preAlerts.checklistItems.${label}`) return exact
    const matchedSpec = SPECIALISTS.find((s) => label === `Alert ${s} on call`)
    if (matchedSpec) {
      return t('preAlerts.checklistItems.Alert {{spec}} on call', {
        spec: translateResource(matchedSpec, t),
      })
    }
    return label
  }

  const handleAccept = () => {
    if (!selected) return
    dispatch({ type: 'ACCEPT_PREALERT', payload: { emergencyId: selected.id } })
    toast.success(
      t('preAlerts.acceptedToast', {
        name: hospital?.name || 'Hospital',
        id: selected.id,
      })
    )
  }

  const handleMarkUnavailable = () => {
    if (!selected || !hospital) return
    dispatch({
      type: 'MARK_HOSPITAL_UNAVAILABLE',
      payload: { hospitalId: hospital.id, emergencyId: selected.id },
    })
    toast.error(t('preAlerts.unavailableToast', { name: hospital.name }))
    dispatch({ type: 'SET_ACTIVE_EMERGENCY', id: selected.id })
    navigate('/routes')
  }

  const checklistDoneCount = selected?.preAlert?.checklist.filter((c) => c.done).length || 0
  const checklistTotal = selected?.preAlert?.checklist.length || 0

  return (
    <div className="space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
        <p className="text-xs text-slate-400">{t('preAlerts.subtitle')}</p>
        <Badge variant="neutral" className="whitespace-nowrap">{t('preAlerts.terminalBadge')}</Badge>
      </div>

      {preAlertCases.length === 0 ? (
        <Card>
          <CardContent className="p-8 text-center text-sm text-slate-400">
            {t('preAlerts.noActive')}
          </CardContent>
        </Card>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
          {/* Incoming Alert List */}
          <Card className="lg:col-span-1">
            <CardHeader className="pb-3">
              <CardTitle>{t('preAlerts.incomingTitle', { count: preAlertCases.length })}</CardTitle>
              <CardDescription>{t('preAlerts.incomingDesc')}</CardDescription>
            </CardHeader>
            <CardContent className="space-y-2.5">
              {preAlertCases.map((emr) => {
                const hosp = state.hospitals.find((h) => h.id === emr.matchedHospitalId)
                const isSelected = selected?.id === emr.id
                return (
                  <button
                    key={emr.id}
                    onClick={() => setSelectedId(emr.id)}
                    className={`w-full text-left rounded-xl border p-3 transition-colors ${
                      isSelected
                        ? 'border-blue-500 bg-[#16223A]'
                        : 'border-[#1E2D4A] bg-[#0B1120] hover:border-slate-600'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-mono text-xs font-semibold text-blue-300">{emr.id}</span>
                      <PriorityBadge priority={emr.priority} />
                    </div>
                    <div className="mt-1 text-xs font-semibold text-white">
                      {translateEmergencyType(emr.type, t)}
                    </div>
                    <div className="mt-1 text-[11px] text-slate-400 truncate">
                      {t('preAlerts.toLabel')} {hosp?.name || t('common.pending')}
                    </div>
                    <div className="mt-2 flex flex-wrap items-center justify-between gap-1.5">
                      <EmergencyStatusBadge status={emr.status} />
                      <span className="text-[11px] font-mono text-blue-300">
                        {emr.etaMinutes !== null && emr.etaMinutes !== undefined
                          ? t('common.etaMinutes', { minutes: emr.etaMinutes })
                          : '—'}
                      </span>
                    </div>
                  </button>
                )
              })}
            </CardContent>
          </Card>

          {/* Detail View */}
          {selected && (
            <Card className="lg:col-span-2">
              <CardHeader className="border-b border-[#1E2D4A] pb-4">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <div>
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-mono text-sm font-bold text-blue-300">{selected.id}</span>
                      <PriorityBadge priority={selected.priority} />
                      <EmergencyStatusBadge status={selected.status} />
                    </div>
                    <CardTitle className="text-lg mt-1.5">
                      {translateEmergencyType(selected.type, t)}
                    </CardTitle>
                    <CardDescription className="mt-0.5">
                      {t('preAlerts.receivingFacility')}{' '}
                      <strong className="text-slate-200">{hospital?.name}</strong>
                    </CardDescription>
                  </div>
                  <div className="flex flex-col items-end gap-1.5">
                    <GoldenHourClock emergency={selected} />
                    <div className="text-sm font-mono font-bold text-blue-300">
                      {t('preAlerts.liveEta', { eta: selected.etaMinutes ?? '—' })}
                    </div>
                  </div>
                </div>
              </CardHeader>

              <CardContent className="p-5 space-y-5">
                {/* Protocol Summary & Dispatch Info */}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
                  <div className="rounded-lg border border-[#1E2D4A] bg-[#0B1120] p-3 space-y-1.5">
                    <div className="font-semibold text-slate-300">{t('preAlerts.protocolSummary')}</div>
                    <p className="text-slate-400">{selected.observations}</p>
                    <div className="flex flex-wrap gap-1 pt-1">
                      {selected.requiredSpecialist && (
                        <Badge variant="default">
                          {translateResource(selected.requiredSpecialist, t)}
                        </Badge>
                      )}
                      {(selected.requiredFacilities || []).map((f) => (
                        <Badge key={f} variant="neutral">{translateResource(f, t)}</Badge>
                      ))}
                    </div>
                  </div>

                  <div className="rounded-lg border border-[#1E2D4A] bg-[#0B1120] p-3 space-y-2">
                    <div className="font-semibold text-slate-300">{t('preAlerts.incomingUnit')}</div>
                    <div className="flex items-center gap-2 text-slate-300">
                      <Ambulance className="h-4 w-4 text-blue-400 shrink-0" />
                      <span className="font-mono">
                        {selected.assignedAmbulanceId || t('preAlerts.unitAssigned')}
                      </span>
                    </div>
                    <div className="flex items-center gap-2 text-slate-300">
                      <MapPin className="h-4 w-4 text-red-400 shrink-0" />
                      <span>{translateArea(selected.area, t)}</span>
                    </div>
                    {readiness && (
                      <div className="pt-1 text-[11px] text-emerald-300">
                        {t('matching.readinessLabel')}{' '}
                        <strong>{t(`status.readiness.${readiness.level}`)}</strong>
                      </div>
                    )}
                  </div>
                </div>

                {/* Per-Resource Readiness Intelligence */}
                {readiness && hospital && (
                  <div className="rounded-xl border border-[#1E2D4A] bg-[#0B1120] p-4 space-y-2">
                    <div className="text-xs font-semibold text-white">{t('readiness.title')}</div>
                    <ReadinessChecklist
                      checklist={readiness.checklist}
                      hospitalId={hospital.id}
                      hospitalName={hospital.name}
                      allowVerify={true}
                    />
                  </div>
                )}

                {/* Preparation Checklist */}
                <div className="rounded-xl border border-[#1E2D4A] bg-[#0B1120] p-4 space-y-3">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="text-xs font-semibold text-white">
                      {t('preAlerts.prepChecklist', {
                        done: checklistDoneCount,
                        total: checklistTotal,
                      })}
                    </div>
                    <span className="text-[11px] text-slate-400">
                      {t('preAlerts.visibleToDispatcher')}
                    </span>
                  </div>
                  <div className="space-y-2">
                    {(selected.preAlert?.checklist || []).map((item) => (
                      <label
                        key={item.id}
                        className="flex items-center gap-3 rounded-lg border border-[#1E2D4A] bg-[#111B2E] px-3 py-2 text-xs cursor-pointer hover:border-slate-600"
                      >
                        <input
                          type="checkbox"
                          checked={item.done}
                          onChange={() =>
                            dispatch({
                              type: 'TOGGLE_PREALERT_ITEM',
                              payload: { emergencyId: selected.id, itemId: item.id },
                            })
                          }
                          className="h-4 w-4 rounded border-slate-600 bg-[#0B1120]"
                        />
                        <span className={item.done ? 'line-through text-slate-400' : 'text-slate-100'}>
                          {translateChecklistLabel(item.label)}
                        </span>
                      </label>
                    ))}
                  </div>
                </div>

                {/* Pre-arrival Activation Timeline */}
                <div className="rounded-xl border border-[#1E2D4A] bg-[#0B1120] p-4 space-y-2.5">
                  <div className="text-xs font-semibold text-white">{t('preAlerts.timelineTitle')}</div>
                  <div className="grid grid-cols-2 sm:grid-cols-6 gap-2 text-[11px]">
                    {[
                      { label: t('preAlerts.steps.alertSent'), ts: selected.preAlert?.sentAt },
                      { label: t('preAlerts.steps.seen'), ts: selected.preAlert?.seenAt },
                      { label: t('preAlerts.steps.accepted'), ts: selected.preAlert?.acceptedAt },
                      {
                        label: t('preAlerts.steps.preparing'),
                        ts: checklistDoneCount > 0 ? selected.preAlert?.sentAt : null,
                      },
                      {
                        label: t('preAlerts.steps.ready'),
                        ts:
                          checklistTotal > 0 && checklistDoneCount === checklistTotal
                            ? selected.preAlert?.sentAt
                            : null,
                      },
                      { label: t('preAlerts.steps.arrived'), ts: selected.stageTimestamps?.atHospital },
                    ].map((step, i) => (
                      <div
                        key={i}
                        className={`rounded-lg border p-2 ${
                          step.ts
                            ? 'border-emerald-500/40 bg-emerald-500/10 text-emerald-200'
                            : 'border-[#1E2D4A] bg-[#111B2E] text-slate-500'
                        }`}
                      >
                        <div className="font-semibold">{step.label}</div>
                        <div className="mt-0.5 text-[10px]">
                          {step.ts ? formatMinutesAgo(step.ts, t, now) : t('common.pending')}
                        </div>
                      </div>
                    ))}
                  </div>
                </div>

                {/* Actions */}
                <div className="flex flex-wrap items-center justify-between gap-3 pt-2 border-t border-[#1E2D4A]">
                  <Button
                    variant="destructive"
                    onClick={handleMarkUnavailable}
                    disabled={selected.status === EMERGENCY_STATUS.AT_HOSPITAL}
                  >
                    <ShieldAlert className="h-4 w-4 shrink-0" />
                    <span>{t('preAlerts.markUnavailable')}</span>
                  </Button>

                  <Button
                    variant="success"
                    onClick={handleAccept}
                    disabled={Boolean(selected.preAlert?.acceptedAt)}
                  >
                    <CheckCircle2 className="h-4 w-4 shrink-0" />
                    <span>{t('preAlerts.acceptEmergency')}</span>
                  </Button>
                </div>
              </CardContent>
            </Card>
          )}
        </div>
      )}
    </div>
  )
}
