import React from 'react'
import { useTranslation } from 'react-i18next'
import { ShieldCheck, Minus, Plus, Clock, AlertTriangle } from 'lucide-react'
import { useApp } from '@/context/AppContext'
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { Tooltip, TooltipContent, TooltipTrigger } from '@/components/ui/tooltip'
import { TruthIndexBadge } from '@/components/TruthIndexBadge'
import { computeTruthIndex, getResourceFreshness } from '@/services/truthIndex'
import { HOSPITAL_STATUSES, SPECIALISTS } from '@/data/constants'
import { formatMinutesAgo, formatExactTime, useLiveNow } from '@/lib/utils'
import { translateArea, translateResource } from '@/lib/i18nHelpers'
import { toast } from 'sonner'

function ResourceAgePill({ resourceKey, hospital, now }) {
  const { t, i18n } = useTranslation()
  const f = getResourceFreshness(resourceKey, hospital, now)
  const Icon = f.freshness === 'stale' ? AlertTriangle : Clock
  const color =
    f.freshness === 'fresh'
      ? 'text-emerald-400'
      : f.freshness === 'ageing'
      ? 'text-amber-400'
      : 'text-orange-400'

  return (
    <Tooltip>
      <TooltipTrigger asChild>
        <span className={`inline-flex items-center gap-1 text-[10px] font-mono cursor-help ${color}`}>
          <Icon className="h-2.5 w-2.5 shrink-0" aria-hidden="true" />
          <span>{formatMinutesAgo(f.lastUpdated, t, now)}</span>
        </span>
      </TooltipTrigger>
      <TooltipContent className="space-y-0.5 text-xs">
        <div className="font-semibold text-white">
          {translateResource(resourceKey, t)} • {t(`readiness.freshness.${f.freshness}`)}
        </div>
        <div className="text-slate-300">
          {t('readiness.tooltipExact', { exactTime: formatExactTime(f.lastUpdated, i18n.language) })}
        </div>
        <div className="text-slate-300">
          {t('readiness.tooltipSource', { source: t(`truth.sources.${f.updatedBy}`) })}
        </div>
      </TooltipContent>
    </Tooltip>
  )
}

export function HospitalManagement() {
  const { t } = useTranslation()
  const { state, dispatch } = useApp()
  const now = useLiveNow(60000)

  const adjustCount = (hosp, field, delta, maxField, resourceKey) => {
    const maxVal = hosp[maxField] ?? 99
    const nextVal = Math.max(0, Math.min(maxVal, hosp[field] + delta))
    dispatch({
      type: 'UPDATE_HOSPITAL_RESOURCES',
      payload: {
        hospitalId: hosp.id,
        updates: { [field]: nextVal },
        editedResources: [resourceKey],
      },
    })
  }

  const toggleSpecialist = (hosp, spec) => {
    const has = hosp.specialistsOnDuty.includes(spec)
    const next = has
      ? hosp.specialistsOnDuty.filter((s) => s !== spec)
      : [...hosp.specialistsOnDuty, spec]
    dispatch({
      type: 'UPDATE_HOSPITAL_RESOURCES',
      payload: {
        hospitalId: hosp.id,
        updates: { specialistsOnDuty: next },
        editedResources: [spec],
      },
    })
  }

  const cycleEquipment = (hosp, eqName) => {
    const order = ['available', 'in_use', 'unavailable']
    const cur = hosp.equipment?.[eqName] || 'unavailable'
    const next = order[(order.indexOf(cur) + 1) % order.length]
    dispatch({
      type: 'UPDATE_HOSPITAL_RESOURCES',
      payload: {
        hospitalId: hosp.id,
        updates: { equipment: { ...hosp.equipment, [eqName]: next } },
        editedResources: [eqName],
      },
    })
  }

  return (
    <div className="space-y-5">
      <p className="text-xs text-slate-400">{t('hospitals.subtitle')}</p>

      <div className="grid grid-cols-1 xl:grid-cols-2 gap-5">
        {state.hospitals.map((hosp) => {
          const truth = computeTruthIndex(hosp, now)
          const incoming = state.emergencies.filter(
            (e) => e.matchedHospitalId === hosp.id && e.status !== 'At Hospital'
          )
          const oldestUpdated = truth.oldestCritical?.lastUpdated || hosp.lastUpdated

          return (
            <Card key={hosp.id}>
              <CardHeader className="border-b border-[#1E2D4A] pb-3">
                <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3">
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <CardTitle className="text-base">{hosp.name}</CardTitle>
                    </div>
                    <CardDescription className="mt-1">
                      {translateArea(hosp.area, t)} •{' '}
                      {t('common.updated', { time: formatMinutesAgo(oldestUpdated, t, now) })} (
                      {hosp.confirmedBy})
                    </CardDescription>
                  </div>
                  <div className="flex flex-wrap items-center gap-2 shrink-0">
                    <TruthIndexBadge truth={truth} lastUpdated={hosp.lastUpdated} />
                    <Select
                      value={hosp.status}
                      onValueChange={(status) =>
                        dispatch({
                          type: 'UPDATE_HOSPITAL_RESOURCES',
                          payload: {
                            hospitalId: hosp.id,
                            updates: { status },
                            editedResources: ['ER Capacity'],
                          },
                        })
                      }
                    >
                      <SelectTrigger className="h-7 w-[125px] text-xs">
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        {Object.values(HOSPITAL_STATUSES).map((s) => (
                          <SelectItem key={s} value={s}>
                            {t(`status.hospital.${s}`, s)}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>
                </div>
              </CardHeader>

              <CardContent className="p-4 space-y-4 text-xs">
                {/* Steppers */}
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  {[
                    { label: t('hospitals.icuBeds'), field: 'icuBeds', maxField: 'icuTotal', resourceKey: 'ICU Bed' },
                    { label: t('hospitals.generalBeds'), field: 'generalBeds', maxField: 'generalTotal', resourceKey: 'General Bed' },
                    { label: t('hospitals.ventilators'), field: 'ventilators', maxField: 'ventilatorsTotal', resourceKey: 'Ventilator' },
                  ].map((item) => (
                    <div
                      key={item.field}
                      className="rounded-lg border border-[#1E2D4A] bg-[#0B1120] p-2.5 space-y-1.5"
                    >
                      <div className="flex items-center justify-between gap-1">
                        <span className="text-[11px] text-slate-400 truncate">{item.label}</span>
                        <ResourceAgePill resourceKey={item.resourceKey} hospital={hosp} now={now} />
                      </div>
                      <div className="flex items-center justify-between">
                        <div className="font-mono text-sm font-bold text-white">
                          {hosp[item.field]}
                          <span className="text-[11px] font-normal text-slate-500">
                            /{hosp[item.maxField]}
                          </span>
                        </div>
                        <div className="flex items-center gap-1">
                          <Button
                            variant="outline"
                            size="icon"
                            className="h-7 w-7"
                            aria-label={`Decrease ${item.label}`}
                            onClick={() => adjustCount(hosp, item.field, -1, item.maxField, item.resourceKey)}
                          >
                            <Minus className="h-3 w-3" />
                          </Button>
                          <Button
                            variant="outline"
                            size="icon"
                            className="h-7 w-7"
                            aria-label={`Increase ${item.label}`}
                            onClick={() => adjustCount(hosp, item.field, 1, item.maxField, item.resourceKey)}
                          >
                            <Plus className="h-3 w-3" />
                          </Button>
                        </div>
                      </div>
                    </div>
                  ))}
                </div>

                {/* Specialists */}
                <div>
                  <div className="text-[11px] font-semibold text-slate-300 mb-1.5">
                    {t('hospitals.specialistsTitle')}
                  </div>
                  <div className="flex flex-wrap gap-1.5">
                    {SPECIALISTS.map((spec) => {
                      const onDuty = hosp.specialistsOnDuty.includes(spec)
                      return (
                        <button
                          key={spec}
                          onClick={() => toggleSpecialist(hosp, spec)}
                          className={`inline-flex items-center gap-1.5 rounded-md border px-2 py-1 text-[11px] transition-colors ${
                            onDuty
                              ? 'border-emerald-500/40 bg-emerald-500/15 text-emerald-200'
                              : 'border-[#1E2D4A] bg-[#0B1120] text-slate-500 hover:text-slate-300'
                          }`}
                        >
                          <span>
                            {onDuty ? '✓ ' : ''}
                            {translateResource(spec, t)}
                          </span>
                          <ResourceAgePill resourceKey={spec} hospital={hosp} now={now} />
                        </button>
                      )
                    })}
                  </div>
                </div>

                {/* Equipment */}
                <div>
                  <div className="text-[11px] font-semibold text-slate-300 mb-1.5">
                    {t('hospitals.equipmentTitle')}
                  </div>
                  <div className="flex flex-wrap gap-1.5">
                    {Object.entries(hosp.equipment || {}).map(([eq, st]) => (
                      <button
                        key={eq}
                        onClick={() => cycleEquipment(hosp, eq)}
                        className={`inline-flex items-center gap-1.5 rounded-md border px-2 py-1 text-[11px] transition-colors ${
                          st === 'available'
                            ? 'border-emerald-500/40 bg-emerald-500/15 text-emerald-200'
                            : st === 'in_use'
                            ? 'border-amber-500/40 bg-amber-500/15 text-amber-200'
                            : 'border-red-500/30 bg-red-500/10 text-red-300'
                        }`}
                      >
                        <span>
                          {translateResource(eq, t)}: {t(`status.equipment.${st}`, st.replace('_', ' '))}
                        </span>
                        <ResourceAgePill resourceKey={eq} hospital={hosp} now={now} />
                      </button>
                    ))}
                  </div>
                </div>

                {/* Footer: Confirm + Incoming */}
                <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-[#1E2D4A]">
                  <div className="text-[11px] text-slate-400">
                    {t('hospitals.incomingEmergencies')}{' '}
                    {incoming.length > 0 ? (
                      <span className="font-mono text-blue-300">
                        {incoming.map((e) => e.id).join(', ')}
                      </span>
                    ) : (
                      <span>{t('common.none')}</span>
                    )}
                  </div>
                  <Button
                    size="sm"
                    variant="success"
                    className="h-7 text-xs"
                    onClick={() => {
                      dispatch({
                        type: 'CONFIRM_HOSPITAL_RESOURCES',
                        payload: { hospitalId: hosp.id, confirmedBy: 'Hospital Admin Console' },
                      })
                      toast.success(t('hospitals.confirmedToast', { name: hosp.name }))
                    }}
                  >
                    <ShieldCheck className="h-3.5 w-3.5 shrink-0" />
                    <span>{t('hospitals.confirmResources')}</span>
                  </Button>
                </div>
              </CardContent>
            </Card>
          )
        })}
      </div>
    </div>
  )
}
