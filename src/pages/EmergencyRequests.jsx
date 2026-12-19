import React, { useMemo, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import { Search, ArrowRight, Plus } from 'lucide-react'
import { useApp } from '@/context/AppContext'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { PriorityBadge, EmergencyStatusBadge } from '@/components/StatusBadge'
import { GoldenHourClock } from '@/components/GoldenHourClock'
import { EMERGENCY_STATUS, PRIORITIES } from '@/data/constants'
import { translateArea, translateEmergencyType } from '@/lib/i18nHelpers'

export function EmergencyRequests() {
  const { t } = useTranslation()
  const { state, dispatch } = useApp()
  const navigate = useNavigate()
  const [query, setQuery] = useState('')
  const [priority, setPriority] = useState('ALL')
  const [status, setStatus] = useState('ALL')

  const filtered = useMemo(() => {
    return state.emergencies.filter((e) => {
      if (priority !== 'ALL' && e.priority !== priority) return false
      if (status !== 'ALL' && e.status !== status) return false
      if (query.trim()) {
        const q = query.toLowerCase()
        return (
          e.id.toLowerCase().includes(q) ||
          e.type.toLowerCase().includes(q) ||
          e.area.toLowerCase().includes(q) ||
          translateEmergencyType(e.type, t).toLowerCase().includes(q) ||
          translateArea(e.area, t).toLowerCase().includes(q)
        )
      }
      return true
    })
  }, [state.emergencies, query, priority, status, t])

  const openCase = (emr) => {
    dispatch({ type: 'SET_ACTIVE_EMERGENCY', id: emr.id })
    if (emr.status === EMERGENCY_STATUS.REGISTERED) navigate('/matching')
    else if (emr.status === EMERGENCY_STATUS.PRE_ALERT_SENT || emr.status === EMERGENCY_STATUS.REASSIGNED) navigate('/pre-alerts')
    else navigate('/routes')
  }

  return (
    <div className="space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2 flex-1">
          <div className="relative flex-1 min-w-[200px] max-w-xs">
            <Search className="absolute left-3 top-2.5 h-4 w-4 text-slate-500" />
            <Input
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder={t('requests.searchPlaceholder')}
              className="pl-9"
            />
          </div>
          <Select value={priority} onValueChange={setPriority}>
            <SelectTrigger className="w-[140px] text-xs">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="ALL">{t('requests.allPriorities')}</SelectItem>
              {Object.values(PRIORITIES).map((p) => (
                <SelectItem key={p} value={p}>
                  {t(`status.priority.${p}`, p)}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
          <Select value={status} onValueChange={setStatus}>
            <SelectTrigger className="w-[170px] text-xs">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="ALL">{t('requests.allStatuses')}</SelectItem>
              {Object.values(EMERGENCY_STATUS).map((s) => (
                <SelectItem key={s} value={s}>
                  {t(`status.${s}`, s)}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>

        <Button variant="destructive" size="sm" onClick={() => navigate('/register')}>
          <Plus className="h-4 w-4 shrink-0" />
          <span>{t('common.newEmergency')}</span>
        </Button>
      </div>

      <Card>
        <CardHeader className="pb-3">
          <CardTitle>{t('requests.allCases', { count: filtered.length })}</CardTitle>
        </CardHeader>
        <CardContent className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="border-b border-[#1E2D4A] text-slate-400">
              <tr>
                <th className="py-2.5 pr-4 font-medium">{t('requests.colCaseId')}</th>
                <th className="py-2.5 pr-4 font-medium">{t('requests.colCategoryArea')}</th>
                <th className="py-2.5 pr-4 font-medium">{t('requests.colPriority')}</th>
                <th className="py-2.5 pr-4 font-medium">{t('requests.colStatus')}</th>
                <th className="py-2.5 pr-4 font-medium">{t('requests.colGoldenHour')}</th>
                <th className="py-2.5 pr-4 font-medium">{t('requests.colAssigned')}</th>
                <th className="py-2.5 font-medium text-right">{t('requests.colAction')}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#1E2D4A]/60">
              {filtered.map((emr) => {
                const hosp = state.hospitals.find((h) => h.id === emr.matchedHospitalId)
                return (
                  <tr key={emr.id} className="hover:bg-[#0B1120]/60">
                    <td className="py-3 pr-4 font-mono font-semibold text-blue-300 whitespace-nowrap">{emr.id}</td>
                    <td className="py-3 pr-4">
                      <div className="font-medium text-white">{translateEmergencyType(emr.type, t)}</div>
                      <div className="text-[11px] text-slate-400">{translateArea(emr.area, t)}</div>
                    </td>
                    <td className="py-3 pr-4"><PriorityBadge priority={emr.priority} /></td>
                    <td className="py-3 pr-4"><EmergencyStatusBadge status={emr.status} /></td>
                    <td className="py-3 pr-4"><GoldenHourClock emergency={emr} compact /></td>
                    <td className="py-3 pr-4 text-slate-300">
                      <div>{hosp?.name || t('requests.unmatched')}</div>
                      <div className="font-mono text-[10px] text-slate-400">
                        {emr.assignedAmbulanceId || t('requests.noUnitYet')}
                      </div>
                    </td>
                    <td className="py-3 text-right">
                      <Button size="sm" variant="secondary" className="h-7 text-xs" onClick={() => openCase(emr)}>
                        <span>{t('common.open')}</span>
                        <ArrowRight className="h-3.5 w-3.5 shrink-0" />
                      </Button>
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
