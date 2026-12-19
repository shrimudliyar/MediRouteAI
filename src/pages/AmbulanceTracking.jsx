import React from 'react'
import { useTranslation } from 'react-i18next'
import { Play, Ambulance as AmbulanceIcon } from 'lucide-react'
import { useApp } from '@/context/AppContext'
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { Badge } from '@/components/ui/badge'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { MumbaiMap } from '@/components/maps/MumbaiMap'
import { AMBULANCE_STATUSES } from '@/data/constants'
import { translateArea } from '@/lib/i18nHelpers'
import { toast } from 'sonner'

export function AmbulanceTracking() {
  const { t } = useTranslation()
  const { state, dispatch } = useApp()

  const handleAdvance = () => {
    const enRoute = state.ambulances.filter((a) => a.status === AMBULANCE_STATUSES.EN_ROUTE)
    if (enRoute.length === 0) {
      toast.info(t('ambulances.noEnRoute'))
      return
    }
    dispatch({ type: 'ADVANCE_SIMULATION' })
    toast.success(t('ambulances.advancedToast', { count: enRoute.length }))
  }

  return (
    <div className="space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <p className="text-xs text-slate-400">{t('ambulances.subtitle')}</p>
        <Button onClick={handleAdvance} size="sm">
          <Play className="h-4 w-4 shrink-0" />
          <span>{t('ambulances.advanceSim')}</span>
        </Button>
      </div>

      <Card>
        <CardHeader className="pb-3 flex flex-row items-center justify-between space-y-0">
          <div>
            <CardTitle>{t('ambulances.liveFleetMap')}</CardTitle>
            <CardDescription>{t('ambulances.mapDesc')}</CardDescription>
          </div>
          <Badge variant="neutral" className="whitespace-nowrap">{t('common.simulatedGps')}</Badge>
        </CardHeader>
        <CardContent>
          <MumbaiMap
            hospitals={state.hospitals}
            ambulances={state.ambulances}
            emergencies={state.emergencies.filter((e) => e.status !== 'At Hospital')}
            heightClass="h-[320px]"
          />
        </CardContent>
      </Card>

      <Card>
        <CardHeader className="pb-3">
          <CardTitle>{t('ambulances.fleetTitle', { count: state.ambulances.length })}</CardTitle>
        </CardHeader>
        <CardContent className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="border-b border-[#1E2D4A] text-slate-400">
              <tr>
                <th className="py-2.5 pr-4 font-medium">{t('ambulances.colUnit')}</th>
                <th className="py-2.5 pr-4 font-medium">{t('ambulances.colStatus')}</th>
                <th className="py-2.5 pr-4 font-medium">{t('ambulances.colCrew')}</th>
                <th className="py-2.5 pr-4 font-medium">{t('ambulances.colLocation')}</th>
                <th className="py-2.5 pr-4 font-medium">{t('ambulances.colCase')}</th>
                <th className="py-2.5 pr-4 font-medium">{t('ambulances.colDestination')}</th>
                <th className="py-2.5 font-medium">{t('ambulances.colEta')}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#1E2D4A]/60">
              {state.ambulances.map((amb) => {
                const dest = state.hospitals.find((h) => h.id === amb.destinationHospitalId)
                return (
                  <tr key={amb.id} className="hover:bg-[#0B1120]/60">
                    <td className="py-3 pr-4">
                      <div className="flex items-center gap-2 font-medium text-white">
                        <AmbulanceIcon className="h-4 w-4 text-blue-400 shrink-0" />
                        <div>
                          <div>{amb.callSign}</div>
                          <div className="font-mono text-[10px] text-slate-400">{amb.id}</div>
                        </div>
                      </div>
                    </td>
                    <td className="py-3 pr-4">
                      <Select
                        value={amb.status}
                        onValueChange={(status) =>
                          dispatch({
                            type: 'UPDATE_AMBULANCE_STATUS',
                            payload: { ambulanceId: amb.id, status },
                          })
                        }
                      >
                        <SelectTrigger className="h-7 w-[135px] text-xs">
                          <SelectValue />
                        </SelectTrigger>
                        <SelectContent>
                          {Object.values(AMBULANCE_STATUSES).map((s) => (
                            <SelectItem key={s} value={s}>
                              {t(`status.ambulance.${s}`, s)}
                            </SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                    </td>
                    <td className="py-3 pr-4 text-slate-300">{amb.crewStatus}</td>
                    <td className="py-3 pr-4 text-slate-300">{translateArea(amb.area, t)}</td>
                    <td className="py-3 pr-4 font-mono text-blue-300">
                      {amb.assignedEmergencyId || '—'}
                    </td>
                    <td className="py-3 pr-4 text-slate-300">{dest?.name || '—'}</td>
                    <td className="py-3 font-mono text-slate-200 whitespace-nowrap">
                      {amb.etaMinutes !== null ? t('common.etaMinutes', { minutes: amb.etaMinutes }) : '—'}
                    </td>
                  </tr>
                )
              })}
            </tbody>
          </table>
        </CardContent>
      </Card>
    </div>
  )
}
