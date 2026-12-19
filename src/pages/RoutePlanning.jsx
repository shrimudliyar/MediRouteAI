import React, { useEffect, useMemo, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import {
  RefreshCw,
  AlertTriangle,
  CloudRain,
  CheckCircle2,
  ArrowRight,
  BellRing,
  Loader2,
  ShieldAlert,
} from 'lucide-react'
import { useApp } from '@/context/AppContext'
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { Badge } from '@/components/ui/badge'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { MumbaiMap } from '@/components/maps/MumbaiMap'
import { PriorityBadge, EmergencyStatusBadge } from '@/components/StatusBadge'
import { GoldenHourClock } from '@/components/GoldenHourClock'
import { generateSimulatedRoutes } from '@/services/routeSimulator'
import { EMERGENCY_STATUS } from '@/data/constants'
import { translateArea, translateEmergencyType, translateResource } from '@/lib/i18nHelpers'
import { toast } from 'sonner'

export function RoutePlanning() {
  const { t } = useTranslation()
  const { state, dispatch } = useApp()
  const navigate = useNavigate()

  const activeEmergency =
    state.emergencies.find((e) => e.id === state.activeEmergencyId) || state.emergencies[0]

  const matchedHospital = state.hospitals.find(
    (h) => h.id === activeEmergency?.matchedHospitalId
  )
  const assignedAmbulance = state.ambulances.find(
    (a) => a.id === activeEmergency?.assignedAmbulanceId
  )

  const [jitterSeed, setJitterSeed] = useState(0)
  const [recalculating, setRecalculating] = useState(false)
  const [selectedRouteId, setSelectedRouteId] = useState(null)

  const pendingReassign = activeEmergency
    ? state.pendingReassignments?.[activeEmergency.id]
    : null

  const routes = useMemo(() => {
    if (!activeEmergency) return []
    const targetHospital = pendingReassign
      ? state.hospitals.find((h) => h.id === pendingReassign.newHospitalId)
      : matchedHospital
    if (!targetHospital) return []

    const origin = assignedAmbulance
      ? { lat: assignedAmbulance.lat, lng: assignedAmbulance.lng }
      : { lat: activeEmergency.lat, lng: activeEmergency.lng }

    return generateSimulatedRoutes(origin, targetHospital, jitterSeed)
  }, [activeEmergency, matchedHospital, assignedAmbulance, pendingReassign, state.hospitals, jitterSeed])

  useEffect(() => {
    if (routes.length > 0) {
      setSelectedRouteId(routes[0].id)
    }
  }, [routes])

  const selectedRoute = routes.find((r) => r.id === selectedRouteId) || routes[0]

  const handleRecalculate = () => {
    setRecalculating(true)
    setTimeout(() => {
      setJitterSeed((s) => s + 1)
      setRecalculating(false)
      toast.info(t('routes.recalculatedToast'))
    }, 600)
  }

  const handleConfirmDestination = () => {
    if (!activeEmergency || !matchedHospital || !selectedRoute) return
    dispatch({
      type: 'CONFIRM_DESTINATION_AND_PREALERT',
      payload: {
        emergencyId: activeEmergency.id,
        routeId: selectedRoute.id,
        etaMinutes: selectedRoute.etaMinutes,
      },
    })
    toast.success(t('routes.preAlertSentToast', { name: matchedHospital.name }))
    navigate('/pre-alerts')
  }

  const handleSimulateUnavailable = () => {
    if (!activeEmergency || !matchedHospital) return
    dispatch({
      type: 'MARK_HOSPITAL_UNAVAILABLE',
      payload: {
        hospitalId: matchedHospital.id,
        emergencyId: activeEmergency.id,
      },
    })
    toast.error(t('routes.unavailableToast', { name: matchedHospital.name }))
  }

  const handleConfirmReassignment = () => {
    if (!activeEmergency || !pendingReassign) return
    dispatch({
      type: 'CONFIRM_REASSIGNMENT',
      payload: {
        emergencyId: activeEmergency.id,
        newHospitalId: pendingReassign.newHospitalId,
      },
    })
    toast.success(t('routes.reassignedToast', { name: pendingReassign.newHospitalName }))
    navigate('/pre-alerts')
  }

  if (!activeEmergency) {
    return (
      <Card>
        <CardContent className="p-8 text-center text-sm text-slate-400">
          {t('routes.noEmergency')}
        </CardContent>
      </Card>
    )
  }

  return (
    <div className="space-y-5">
      {/* Header Bar */}
      <Card>
        <CardContent className="p-4 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div className="space-y-1">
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
                      {e.id} — {t(`status.${e.status}`, e.status)}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
              <PriorityBadge priority={activeEmergency.priority} />
              <EmergencyStatusBadge status={activeEmergency.status} />
              <GoldenHourClock emergency={activeEmergency} />
            </div>
            <div className="text-xs text-slate-400">
              {translateEmergencyType(activeEmergency.type, t)} • {t('routes.pickup')}{' '}
              <span className="text-slate-200">{translateArea(activeEmergency.area, t)}</span>
              {assignedAmbulance && (
                <>
                  {' '}
                  • {t('routes.unit')}{' '}
                  <span className="font-mono text-blue-300">{assignedAmbulance.id}</span>
                </>
              )}
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {matchedHospital &&
              !pendingReassign &&
              activeEmergency.status !== EMERGENCY_STATUS.AT_HOSPITAL && (
                <Button variant="destructive" size="sm" onClick={handleSimulateUnavailable}>
                  <ShieldAlert className="h-4 w-4 shrink-0" />
                  <span>{t('routes.simulateUnavailable')}</span>
                </Button>
              )}
            <Button
              variant="outline"
              size="sm"
              onClick={handleRecalculate}
              disabled={recalculating || !matchedHospital}
            >
              {recalculating ? (
                <Loader2 className="h-4 w-4 animate-spin shrink-0" />
              ) : (
                <RefreshCw className="h-4 w-4 shrink-0" />
              )}
              <span>{t('routes.recalculateRoute')}</span>
            </Button>
          </div>
        </CardContent>
      </Card>

      {/* Dynamic Reassignment Before/After Panel */}
      {pendingReassign && (
        <Card className="border-red-500/50 bg-red-500/5">
          <CardHeader className="pb-3">
            <div className="flex items-center gap-2 text-red-300">
              <AlertTriangle className="h-5 w-5 text-red-400 shrink-0" />
              <CardTitle className="text-red-200">{t('routes.reassignTitle')}</CardTitle>
            </div>
            <CardDescription className="text-red-200/80">
              {pendingReassign.explanation}
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div className="rounded-lg border border-red-500/30 bg-[#0B1120] p-3.5 space-y-1">
                <div className="text-[11px] font-semibold uppercase text-red-400">
                  {t('routes.previousDest')}
                </div>
                <div className="text-sm font-semibold text-slate-300 line-through">
                  {pendingReassign.oldHospitalName}
                </div>
                <div className="text-xs text-slate-400">
                  {t('routes.previousEta', { eta: pendingReassign.oldEta })}
                </div>
              </div>

              <div className="rounded-lg border border-emerald-500/40 bg-[#0B1120] p-3.5 space-y-1">
                <div className="text-[11px] font-semibold uppercase text-emerald-400">
                  {t('routes.newDest')}
                </div>
                <div className="text-sm font-semibold text-white">
                  {pendingReassign.newHospitalName}
                </div>
                <div className="text-xs text-emerald-300">
                  {t('routes.recalculatedEta', {
                    eta: pendingReassign.newEta,
                    score: pendingReassign.score,
                  })}
                </div>
                {pendingReassign.staleResources && pendingReassign.staleResources.length > 0 && (
                  <div className="mt-1.5 flex items-center gap-1.5 text-[11px] text-amber-300">
                    <AlertTriangle className="h-3.5 w-3.5 shrink-0" />
                    <span>
                      {t('routes.staleWarning', {
                        resources: pendingReassign.staleResources
                          .map((r) => translateResource(r, t))
                          .join(', '),
                      })}
                    </span>
                  </div>
                )}
              </div>
            </div>

            <div className="flex flex-wrap justify-end gap-3">
              <Button variant="outline" size="sm" onClick={() => navigate('/matching')}>
                {t('routes.chooseDifferent')}
              </Button>
              <Button variant="success" size="sm" onClick={handleConfirmReassignment}>
                <CheckCircle2 className="h-4 w-4 shrink-0" />
                <span>{t('routes.confirmReassignBtn')}</span>
              </Button>
            </div>
          </CardContent>
        </Card>
      )}

      {!matchedHospital && !pendingReassign ? (
        <Card>
          <CardContent className="p-8 text-center space-y-3">
            <p className="text-sm text-slate-300">
              {t('routes.notMatchedMsg', { id: activeEmergency.id })}
            </p>
            <Button onClick={() => navigate('/matching')}>
              <span>{t('routes.goToMatching')}</span>
              <ArrowRight className="h-4 w-4 shrink-0" />
            </Button>
          </CardContent>
        </Card>
      ) : (
        <div className="grid grid-cols-1 xl:grid-cols-3 gap-5">
          {/* Map */}
          <Card className="xl:col-span-2">
            <CardHeader className="pb-3 flex flex-row items-center justify-between space-y-0">
              <div>
                <CardTitle>{t('routes.routeMapTitle')}</CardTitle>
                <CardDescription>
                  {assignedAmbulance ? assignedAmbulance.callSign : t('dashboard.pickup')} →{' '}
                  {pendingReassign ? pendingReassign.newHospitalName : matchedHospital?.name}
                </CardDescription>
              </div>
              <Badge variant="neutral" className="whitespace-nowrap">{t('common.simulated')}</Badge>
            </CardHeader>
            <CardContent>
              <MumbaiMap
                hospitals={state.hospitals}
                ambulances={assignedAmbulance ? [assignedAmbulance] : []}
                emergencies={[activeEmergency]}
                routes={routes}
                selectedRouteId={selectedRouteId}
                heightClass="h-[400px]"
              />
            </CardContent>
          </Card>

          {/* Route Comparison Cards */}
          <div className="space-y-3">
            <h2 className="text-sm font-semibold text-white">{t('routes.routesHeader')}</h2>
            {routes.map((route) => {
              const isSelected = route.id === selectedRouteId
              return (
                <Card
                  key={route.id}
                  onClick={() => setSelectedRouteId(route.id)}
                  className={`cursor-pointer transition-colors ${
                    isSelected ? 'border-blue-500 bg-[#16223A]' : 'hover:border-slate-600'
                  }`}
                >
                  <CardContent className="p-3.5 space-y-2">
                    <div className="flex items-start justify-between gap-2">
                      <div className="space-y-0.5 min-w-0">
                        <div className="flex flex-wrap items-center gap-1.5">
                          {route.isRecommended && <Badge variant="default">{t('routes.recommended')}</Badge>}
                          <Badge
                            variant={
                              route.trafficLevel === 'Light'
                                ? 'success'
                                : route.trafficLevel === 'Moderate'
                                ? 'warning'
                                : 'critical'
                            }
                          >
                            {t('routes.traffic')}{' '}
                            {t(`routes.trafficLevels.${route.trafficLevel}`, route.trafficLevel)}
                          </Badge>
                        </div>
                        <div className="text-xs font-semibold text-white pt-1">
                          {t(`routes.routeNames.${route.name}`, route.name)}
                        </div>
                      </div>
                      <div className="text-right shrink-0">
                        <div className="text-lg font-bold font-mono text-blue-300">
                          {route.etaMinutes}m
                        </div>
                        <div className="text-[11px] text-slate-400">
                          {t('common.km', { value: route.distanceKm })}
                        </div>
                      </div>
                    </div>

                    {route.alerts.map((a, i) => (
                      <div
                        key={i}
                        className="flex items-center gap-1.5 rounded bg-[#0B1120] px-2 py-1 text-[11px] text-amber-300"
                      >
                        {a.type === 'flood' ? (
                          <CloudRain className="h-3.5 w-3.5 text-blue-400 shrink-0" />
                        ) : (
                          <AlertTriangle className="h-3.5 w-3.5 text-amber-400 shrink-0" />
                        )}
                        <span>{t(`routes.routeAlerts.${a.text}`, a.text)}</span>
                      </div>
                    ))}
                  </CardContent>
                </Card>
              )
            })}

            {!pendingReassign && (
              <Button
                className="w-full"
                size="lg"
                onClick={handleConfirmDestination}
                disabled={!selectedRoute}
              >
                <BellRing className="h-4 w-4 shrink-0" />
                <span>{t('routes.confirmDestBtn')}</span>
              </Button>
            )}
          </div>
        </div>
      )}
    </div>
  )
}
