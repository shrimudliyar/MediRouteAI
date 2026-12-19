import React, { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import { ShieldAlert, CheckCircle2, MapPin, Sparkles, ArrowRight } from 'lucide-react'
import { useApp } from '@/context/AppContext'
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Textarea } from '@/components/ui/textarea'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { PriorityBadge } from '@/components/StatusBadge'
import { MumbaiMap } from '@/components/maps/MumbaiMap'
import {
  EMERGENCY_TYPES,
  PRIORITIES,
  SPECIALISTS,
  FACILITIES,
  MUMBAI_AREAS,
} from '@/data/constants'
import { translateArea, translateEmergencyType, translateResource } from '@/lib/i18nHelpers'
import { toast } from 'sonner'

export function EmergencyRegistration() {
  const { t } = useTranslation()
  const { state, dispatch } = useApp()
  const navigate = useNavigate()

  const nextSeq = 101 + state.emergencies.length
  const [emergencyId] = useState(`EMR-2026-${nextSeq}`)
  const [type, setType] = useState(EMERGENCY_TYPES[0])
  const [priority, setPriority] = useState(PRIORITIES.CRITICAL)
  const [observations, setObservations] = useState('')
  const [area, setArea] = useState(MUMBAI_AREAS[0].name)
  const [coords, setCoords] = useState({ lat: MUMBAI_AREAS[0].lat, lng: MUMBAI_AREAS[0].lng })
  const [requiredFacilities, setRequiredFacilities] = useState(['ICU Bed', 'Cath Lab'])
  const [requiredSpecialist, setRequiredSpecialist] = useState('Cardiologist')
  const [notes, setNotes] = useState('')
  const [errors, setErrors] = useState({})
  const [submittedId, setSubmittedId] = useState(null)

  const handleAreaChange = (val) => {
    setArea(val)
    const found = MUMBAI_AREAS.find((a) => a.name === val)
    if (found) setCoords({ lat: found.lat, lng: found.lng })
  }

  const handleMapClick = ({ lat, lng }) => {
    setCoords({ lat: Number(lat.toFixed(5)), lng: Number(lng.toFixed(5)) })
    setArea(`Custom Pin (${lat.toFixed(3)}, ${lng.toFixed(3)})`)
  }

  const toggleFacility = (fac) => {
    setRequiredFacilities((prev) =>
      prev.includes(fac) ? prev.filter((f) => f !== fac) : [...prev, fac]
    )
  }

  const fillBandraCardiacPreset = () => {
    setType('Cardiac Arrest / STEMI')
    setPriority(PRIORITIES.CRITICAL)
    setObservations('Adult male, acute chest pain radiating to left arm, diaphoresis, protocol STEMI alert.')
    handleAreaChange('Bandra West (Linking Rd)')
    setRequiredFacilities(['ICU Bed', 'Cath Lab'])
    setRequiredSpecialist('Cardiologist')
    setNotes('Heavy evening traffic on Linking Rd / SV Rd.')
    setErrors({})
    toast.info(t('register.presetToast'))
  }

  const validate = () => {
    const next = {}
    if (!observations.trim() || observations.trim().length < 10) {
      next.observations = t('validation.observationsMin')
    }
    if (!area.trim()) {
      next.area = t('validation.areaRequired')
    }
    if (requiredFacilities.length === 0) {
      next.facilities = t('validation.facilitiesRequired')
    }
    setErrors(next)
    return Object.keys(next).length === 0
  }

  const handleSubmit = (e) => {
    e.preventDefault()
    if (!validate()) {
      toast.error(t('register.fixErrorsToast'))
      return
    }
    dispatch({
      type: 'REGISTER_EMERGENCY',
      payload: {
        id: emergencyId,
        type,
        priority,
        observations: observations.trim(),
        area,
        lat: coords.lat,
        lng: coords.lng,
        requiredFacilities,
        requiredSpecialist,
        notes: notes.trim(),
      },
    })
    setSubmittedId(emergencyId)
    toast.success(t('register.registeredToast', { id: emergencyId }))
  }

  if (submittedId) {
    return (
      <Card className="max-w-2xl mx-auto mt-6">
        <CardContent className="p-8 text-center space-y-4">
          <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-emerald-500/20 border border-emerald-500/40 text-emerald-400">
            <CheckCircle2 className="h-6 w-6" />
          </div>
          <h2 className="text-lg font-semibold text-white">
            {t('register.successTitle', { id: submittedId })}
          </h2>
          <p className="text-xs text-slate-400 max-w-md mx-auto">
            {t('register.successDesc')}
          </p>
          <div className="flex flex-wrap items-center justify-center gap-3 pt-2">
            <Button onClick={() => navigate('/matching')}>
              <span>{t('register.goToMatching')}</span>
              <ArrowRight className="h-4 w-4" />
            </Button>
            <Button variant="outline" onClick={() => navigate('/')}>
              {t('register.returnDashboard')}
            </Button>
          </div>
        </CardContent>
      </Card>
    )
  }

  return (
    <div className="space-y-5">
      {/* Protocol Notice */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 rounded-xl border border-blue-500/30 bg-blue-500/10 p-3.5">
        <div className="flex items-start gap-2.5 text-xs text-blue-200">
          <ShieldAlert className="h-4 w-4 text-blue-400 shrink-0 mt-0.5" />
          <span>{t('register.protocolNotice')}</span>
        </div>
        <Button type="button" variant="outline" size="sm" onClick={fillBandraCardiacPreset} className="shrink-0">
          <Sparkles className="h-3.5 w-3.5 text-blue-400 shrink-0" />
          <span>{t('register.loadPreset')}</span>
        </Button>
      </div>

      <form onSubmit={handleSubmit} className="grid grid-cols-1 xl:grid-cols-3 gap-5">
        <Card className="xl:col-span-2">
          <CardHeader>
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <CardTitle>{t('register.title')}</CardTitle>
                <CardDescription>{t('register.subtitle')}</CardDescription>
              </div>
              <div className="flex items-center gap-2">
                <span className="text-xs text-slate-400">{t('register.livePriority')}</span>
                <PriorityBadge priority={priority} />
              </div>
            </div>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              <div>
                <label className="block text-xs font-medium text-slate-300 mb-1.5">
                  {t('register.emergencyId')}
                </label>
                <Input value={emergencyId} readOnly className="font-mono text-blue-300 bg-[#080D18]" />
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-300 mb-1.5">
                  {t('register.emergencyType')}
                </label>
                <Select value={type} onValueChange={setType}>
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {EMERGENCY_TYPES.map((et) => (
                      <SelectItem key={et} value={et}>
                        {translateEmergencyType(et, t)}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-300 mb-1.5">
                  {t('register.severityPriority')}
                </label>
                <Select value={priority} onValueChange={setPriority}>
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {Object.values(PRIORITIES).map((p) => (
                      <SelectItem key={p} value={p}>
                        {t(`status.priority.${p}`, p)}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-300 mb-1.5">
                {t('register.observations')} <span className="text-red-400">*</span>
              </label>
              <Textarea
                value={observations}
                onChange={(e) => setObservations(e.target.value)}
                placeholder={t('register.observationsPlaceholder')}
                rows={3}
              />
              {errors.observations && (
                <p className="mt-1 text-xs text-red-400">{errors.observations}</p>
              )}
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-medium text-slate-300 mb-1.5">
                  {t('register.pickupArea')} <span className="text-red-400">*</span>
                </label>
                <Select
                  value={MUMBAI_AREAS.some((a) => a.name === area) ? area : 'CUSTOM'}
                  onValueChange={(v) => {
                    if (v !== 'CUSTOM') handleAreaChange(v)
                  }}
                >
                  <SelectTrigger>
                    <SelectValue placeholder={t('register.selectArea')} />
                  </SelectTrigger>
                  <SelectContent>
                    {MUMBAI_AREAS.map((a) => (
                      <SelectItem key={a.name} value={a.name}>
                        {translateArea(a.name, t)}
                      </SelectItem>
                    ))}
                    {!MUMBAI_AREAS.some((a) => a.name === area) && (
                      <SelectItem value="CUSTOM">{area}</SelectItem>
                    )}
                  </SelectContent>
                </Select>
                {errors.area && <p className="mt-1 text-xs text-red-400">{errors.area}</p>}
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-300 mb-1.5">
                  {t('register.requiredSpecialist')}
                </label>
                <Select value={requiredSpecialist} onValueChange={setRequiredSpecialist}>
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {SPECIALISTS.map((s) => (
                      <SelectItem key={s} value={s}>
                        {translateResource(s, t)}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-300 mb-1.5">
                {t('register.requiredFacilities')} <span className="text-red-400">*</span>
              </label>
              <div className="flex flex-wrap gap-2">
                {FACILITIES.map((fac) => {
                  const active = requiredFacilities.includes(fac)
                  return (
                    <button
                      type="button"
                      key={fac}
                      onClick={() => toggleFacility(fac)}
                      className={`rounded-lg border px-3 py-1.5 text-xs font-medium transition-colors ${
                        active
                          ? 'border-blue-500/60 bg-blue-500/20 text-blue-200'
                          : 'border-[#1E2D4A] bg-[#0B1120] text-slate-400 hover:text-slate-200'
                      }`}
                    >
                      {active ? '✓ ' : '+ '}
                      {translateResource(fac, t)}
                    </button>
                  )
                })}
              </div>
              {errors.facilities && (
                <p className="mt-1 text-xs text-red-400">{errors.facilities}</p>
              )}
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-300 mb-1.5">
                {t('register.notes')}
              </label>
              <Input
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                placeholder={t('register.notesPlaceholder')}
              />
            </div>

            <div className="flex justify-end gap-3 pt-2 border-t border-[#1E2D4A]">
              <Button type="button" variant="outline" onClick={() => navigate('/')}>
                {t('common.cancel')}
              </Button>
              <Button type="submit" variant="destructive">
                {t('register.registerBtn')}
              </Button>
            </div>
          </CardContent>
        </Card>

        {/* Map Pickup Picker */}
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <MapPin className="h-4 w-4 text-red-400 shrink-0" />
              <span>{t('register.mapPickerTitle')}</span>
            </CardTitle>
            <CardDescription>{t('register.mapPickerDesc')}</CardDescription>
          </CardHeader>
          <CardContent className="space-y-3">
            <MumbaiMap
              hospitals={state.hospitals}
              customPin={coords}
              onMapClick={handleMapClick}
              center={[coords.lat, coords.lng]}
              zoom={12}
              heightClass="h-[320px]"
            />
            <div className="rounded-lg border border-[#1E2D4A] bg-[#0B1120] p-2.5 text-xs space-y-1">
              <div className="text-slate-400">
                {t('register.pickupArea')}:{' '}
                <span className="text-white font-medium">{translateArea(area, t)}</span>
              </div>
              <div className="font-mono text-[11px] text-slate-400">
                {t('register.coordsLabel')} {coords.lat}, {coords.lng} ({t('common.simulated')})
              </div>
            </div>
          </CardContent>
        </Card>
      </form>
    </div>
  )
}
