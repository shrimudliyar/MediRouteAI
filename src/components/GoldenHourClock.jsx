import React, { useEffect, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { Timer } from 'lucide-react'
import { formatElapsedSeconds, cn } from '@/lib/utils'
import { Tooltip, TooltipContent, TooltipTrigger } from '@/components/ui/tooltip'
import { EMERGENCY_STATUS } from '@/data/constants'

export function GoldenHourClock({ emergency, compact = false }) {
  const { t } = useTranslation()
  const [now, setNow] = useState(Date.now())

  const isClosed =
    emergency.status === EMERGENCY_STATUS.AT_HOSPITAL ||
    emergency.status === EMERGENCY_STATUS.CANCELLED

  useEffect(() => {
    if (isClosed) return
    const id = setInterval(() => setNow(Date.now()), 1000)
    return () => clearInterval(id)
  }, [isClosed])

  const endMs =
    isClosed && emergency.stageTimestamps?.atHospital
      ? new Date(emergency.stageTimestamps.atHospital).getTime()
      : now

  const elapsedSec = Math.max(
    0,
    Math.floor((endMs - new Date(emergency.createdAt).getTime()) / 1000)
  )
  const elapsedMin = elapsedSec / 60

  const stateColor = isClosed
    ? 'border-emerald-500/30 bg-emerald-500/10 text-emerald-300'
    : elapsedMin >= 35
    ? 'border-red-500/40 bg-red-500/15 text-red-300'
    : elapsedMin >= 20
    ? 'border-amber-500/40 bg-amber-500/15 text-amber-300'
    : 'border-blue-500/30 bg-blue-500/10 text-blue-300'

  const ts = emergency.stageTimestamps || {}
  const calcSplit = (start, end) => {
    if (!start || !end) return '—'
    const mins = Math.max(0, Math.round((new Date(end) - new Date(start)) / 60000))
    return `${mins}m`
  }

  return (
    <Tooltip>
      <TooltipTrigger asChild>
        <div
          className={cn(
            'inline-flex items-center gap-1.5 rounded-md border px-2 py-0.5 font-mono text-xs font-medium cursor-help whitespace-nowrap',
            stateColor
          )}
        >
          <Timer className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
          <span>{formatElapsedSeconds(elapsedSec)}</span>
          {!compact && <span className="text-[10px] font-sans opacity-80">/ 60m</span>}
        </div>
      </TooltipTrigger>
      <TooltipContent className="space-y-1.5 w-64">
        <div className="font-semibold text-white">{t('dashboard.goldenHourTitle')}</div>
        <div className="text-[11px] text-slate-400">{t('dashboard.goldenHourDesc')}</div>
        <div className="grid grid-cols-2 gap-1 pt-1 text-[11px] border-t border-slate-800">
          <span className="text-slate-400">{t('dashboard.splitMatch')}</span>
          <span className="font-mono text-right text-slate-200">{calcSplit(ts.registered, ts.matched)}</span>
          <span className="text-slate-400">{t('dashboard.splitRoute')}</span>
          <span className="font-mono text-right text-slate-200">{calcSplit(ts.matched, ts.preAlertSent)}</span>
          <span className="text-slate-400">{t('dashboard.splitAccept')}</span>
          <span className="font-mono text-right text-slate-200">{calcSplit(ts.preAlertSent, ts.accepted)}</span>
          <span className="text-slate-400">{t('dashboard.splitTransit')}</span>
          <span className="font-mono text-right text-slate-200">{calcSplit(ts.enRoute, ts.atHospital)}</span>
        </div>
      </TooltipContent>
    </Tooltip>
  )
}
