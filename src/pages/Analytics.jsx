import React, { useMemo } from 'react'
import { useTranslation } from 'react-i18next'
import {
  BarChart,
  Bar,
  LineChart,
  Line,
  PieChart,
  Pie,
  Cell,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip as RechartsTooltip,
  ResponsiveContainer,
} from 'recharts'
import { useApp } from '@/context/AppContext'
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card'
import { Badge } from '@/components/ui/badge'
import { computeTruthIndex } from '@/services/truthIndex'
import { useLiveNow } from '@/lib/utils'
import { translateArea, translateEmergencyType } from '@/lib/i18nHelpers'

const COLORS = ['#3B82F6', '#10B981', '#F59E0B', '#EF4444', '#8B5CF6']

const RESPONSE_TREND = [
  { hour: '08:00', responseMin: 5.2, arrivalMin: 16.4 },
  { hour: '10:00', responseMin: 6.1, arrivalMin: 19.2 },
  { hour: '12:00', responseMin: 5.8, arrivalMin: 18.0 },
  { hour: '14:00', responseMin: 4.9, arrivalMin: 15.5 },
  { hour: '16:00', responseMin: 6.5, arrivalMin: 21.3 },
  { hour: '18:00', responseMin: 7.1, arrivalMin: 23.0 },
  { hour: '20:00', responseMin: 5.4, arrivalMin: 17.2 },
]

export function Analytics() {
  const { t } = useTranslation()
  const { state } = useApp()
  const now = useLiveNow(60000)

  const reassignmentCount = useMemo(
    () =>
      state.emergencies.reduce(
        (acc, e) => acc + (e.reassignmentHistory?.length || 0),
        0
      ) + Object.keys(state.pendingReassignments || {}).length,
    [state.emergencies, state.pendingReassignments]
  )

  const hospitalUtilData = useMemo(
    () =>
      state.hospitals.map((h) => ({
        name: translateArea(h.area, t),
        capacity: h.emergencyCapacityPct,
      })),
    [state.hospitals, t]
  )

  const truthDistData = useMemo(() => {
    const counts = { Confirmed: 0, 'Recently Updated': 0, Outdated: 0, Unverified: 0 }
    state.hospitals.forEach((h) => {
      const truth = computeTruthIndex(h, now)
      counts[truth.state] = (counts[truth.state] || 0) + 1
    })
    return Object.entries(counts).map(([key, value]) => ({
      name: t(`truth.${key}`, key),
      value,
    }))
  }, [state.hospitals, now, t])

  const categoryData = useMemo(() => {
    const map = {}
    state.emergencies.forEach((e) => {
      const short = translateEmergencyType(e.type, t).split('/')[0].trim()
      map[short] = (map[short] || 0) + 1
    })
    return Object.entries(map).map(([name, value]) => ({ name, value }))
  }, [state.emergencies, t])

  const ambUtilData = useMemo(() => {
    const map = {}
    state.ambulances.forEach((a) => {
      const label = t(`status.ambulance.${a.status}`, a.status)
      map[label] = (map[label] || 0) + 1
    })
    return Object.entries(map).map(([name, count]) => ({ name, count }))
  }, [state.ambulances, t])

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="text-xs text-slate-400">{t('analytics.subtitle')}</p>
        <Badge variant="warning">{t('analytics.demoBadge')}</Badge>
      </div>

      {/* KPI Row */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
        <Card>
          <CardContent className="p-4">
            <div className="text-xs text-slate-400">{t('analytics.avgDispatch')}</div>
            <div className="mt-1 text-2xl font-bold font-mono text-white">5.8 min</div>
            <div className="mt-1 text-[11px] text-emerald-400">{t('analytics.vsBaseline')}</div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-4">
            <div className="text-xs text-slate-400">{t('analytics.avgArrival')}</div>
            <div className="mt-1 text-2xl font-bold font-mono text-white">18.4 min</div>
            <div className="mt-1 text-[11px] text-blue-300">{t('analytics.urbanCorridor')}</div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-4">
            <div className="text-xs text-slate-400">{t('analytics.totalVolume')}</div>
            <div className="mt-1 text-2xl font-bold font-mono text-white">{state.emergencies.length}</div>
            <div className="mt-1 text-[11px] text-slate-400">{t('analytics.activeCompleted')}</div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-4">
            <div className="text-xs text-slate-400">{t('analytics.dynamicReassign')}</div>
            <div className="mt-1 text-2xl font-bold font-mono text-amber-300">{reassignmentCount}</div>
            <div className="mt-1 text-[11px] text-slate-400">{t('analytics.autoRerouted')}</div>
          </CardContent>
        </Card>
      </div>

      {/* Charts Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        <Card>
          <CardHeader>
            <CardTitle>{t('analytics.trendTitle')}</CardTitle>
            <CardDescription>{t('analytics.trendDesc')}</CardDescription>
          </CardHeader>
          <CardContent className="h-[260px]">
            <ResponsiveContainer width="100%" height="100%">
              <LineChart data={RESPONSE_TREND}>
                <CartesianGrid strokeDasharray="3 3" stroke="#1E2D4A" />
                <XAxis dataKey="hour" stroke="#94A3B8" fontSize={11} />
                <YAxis stroke="#94A3B8" fontSize={11} />
                <RechartsTooltip
                  contentStyle={{ backgroundColor: '#111B2E', borderColor: '#1E2D4A', fontSize: 12 }}
                />
                <Line type="monotone" dataKey="responseMin" name={t('analytics.dispatchMin')} stroke="#3B82F6" strokeWidth={2} />
                <Line type="monotone" dataKey="arrivalMin" name={t('analytics.arrivalMin')} stroke="#10B981" strokeWidth={2} />
              </LineChart>
            </ResponsiveContainer>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>{t('analytics.utilTitle')}</CardTitle>
            <CardDescription>{t('analytics.utilDesc')}</CardDescription>
          </CardHeader>
          <CardContent className="h-[260px]">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={hospitalUtilData}>
                <CartesianGrid strokeDasharray="3 3" stroke="#1E2D4A" />
                <XAxis dataKey="name" stroke="#94A3B8" fontSize={11} />
                <YAxis stroke="#94A3B8" fontSize={11} domain={[0, 100]} />
                <RechartsTooltip
                  contentStyle={{ backgroundColor: '#111B2E', borderColor: '#1E2D4A', fontSize: 12 }}
                />
                <Bar dataKey="capacity" name={t('analytics.erCapPct')} fill="#3B82F6" radius={[4, 4, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>{t('analytics.truthDistTitle')}</CardTitle>
            <CardDescription>{t('analytics.truthDistDesc')}</CardDescription>
          </CardHeader>
          <CardContent className="h-[260px]">
            <ResponsiveContainer width="100%" height="100%">
              <PieChart>
                <Pie
                  data={truthDistData}
                  dataKey="value"
                  nameKey="name"
                  cx="50%"
                  cy="50%"
                  outerRadius={80}
                  label={({ name, value }) => `${name}: ${value}`}
                >
                  {truthDistData.map((_, i) => (
                    <Cell key={i} fill={COLORS[i % COLORS.length]} />
                  ))}
                </Pie>
                <RechartsTooltip
                  contentStyle={{ backgroundColor: '#111B2E', borderColor: '#1E2D4A', fontSize: 12 }}
                />
              </PieChart>
            </ResponsiveContainer>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>{t('analytics.fleetTitle')}</CardTitle>
            <CardDescription>{t('analytics.fleetDesc')}</CardDescription>
          </CardHeader>
          <CardContent className="h-[260px]">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={ambUtilData}>
                <CartesianGrid strokeDasharray="3 3" stroke="#1E2D4A" />
                <XAxis dataKey="name" stroke="#94A3B8" fontSize={11} />
                <YAxis stroke="#94A3B8" fontSize={11} allowDecimals={false} />
                <RechartsTooltip
                  contentStyle={{ backgroundColor: '#111B2E', borderColor: '#1E2D4A', fontSize: 12 }}
                />
                <Bar dataKey="count" name={t('analytics.unitsLabel')} fill="#10B981" radius={[4, 4, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </CardContent>
        </Card>
      </div>

      {/* Category summary strip */}
      <Card>
        <CardHeader className="pb-2">
          <CardTitle>{t('analytics.categoryTitle')}</CardTitle>
        </CardHeader>
        <CardContent className="flex flex-wrap gap-2">
          {categoryData.map((c) => (
            <Badge key={c.name} variant="outline" className="px-3 py-1 text-xs">
              {c.name}: <span className="ml-1 font-mono font-bold text-white">{c.value}</span>
            </Badge>
          ))}
        </CardContent>
      </Card>
    </div>
  )
}
