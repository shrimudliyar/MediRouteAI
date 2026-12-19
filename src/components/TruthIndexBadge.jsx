import React from 'react'
import { useTranslation } from 'react-i18next'
import { ShieldCheck, Clock, AlertTriangle, HelpCircle } from 'lucide-react'
import { TRUTH_STATES } from '@/data/constants'
import { Tooltip, TooltipContent, TooltipTrigger } from '@/components/ui/tooltip'
import { formatMinutesAgo, useLiveNow, cn } from '@/lib/utils'
import { translateResource } from '@/lib/i18nHelpers'

const STATE_CONFIG = {
  [TRUTH_STATES.CONFIRMED]: {
    icon: ShieldCheck,
    classes: 'border-emerald-500/40 bg-emerald-500/15 text-emerald-300',
  },
  [TRUTH_STATES.RECENTLY_UPDATED]: {
    icon: Clock,
    classes: 'border-blue-500/40 bg-blue-500/15 text-blue-300',
  },
  [TRUTH_STATES.OUTDATED]: {
    icon: AlertTriangle,
    classes: 'border-amber-500/40 bg-amber-500/15 text-amber-300',
  },
  [TRUTH_STATES.UNVERIFIED]: {
    icon: HelpCircle,
    classes: 'border-red-500/40 bg-red-500/15 text-red-300',
  },
}

export function TruthIndexBadge({ truth, lastUpdated, showScore = true, compact = false }) {
  const { t } = useTranslation()
  const now = useLiveNow(60000)
  const cfg = STATE_CONFIG[truth.state] || STATE_CONFIG[TRUTH_STATES.UNVERIFIED]
  const Icon = cfg.icon

  const fullLabel = t(`truth.${truth.state}`)
  const displayLabel =
    compact && truth.state === TRUTH_STATES.RECENTLY_UPDATED
      ? t('truth.RecentShort')
      : fullLabel

  const oldest = truth.oldestCritical
  const oldestUpdated = oldest?.lastUpdated || lastUpdated

  return (
    <Tooltip>
      <TooltipTrigger asChild>
        <span
          className={cn(
            'inline-flex items-center gap-1.5 rounded-md border px-2 py-0.5 text-[11px] font-medium cursor-help whitespace-nowrap',
            cfg.classes
          )}
        >
          <Icon className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
          <span>{displayLabel}</span>
          {showScore && <span className="font-mono opacity-85">({truth.score})</span>}
        </span>
      </TooltipTrigger>
      <TooltipContent className="space-y-1 max-w-xs">
        <div className="font-semibold text-white">
          {t('truth.tooltipTitle', { score: truth.score, state: fullLabel })}
        </div>
        <div className="text-slate-300">{t(`truth.desc.${truth.state}`)}</div>
        {oldest ? (
          <div className="text-[11px] text-slate-400">
            {t('truth.oldestCritical', {
              resource: translateResource(oldest.resourceKey, t),
              time: formatMinutesAgo(oldestUpdated, t, now),
            })}
          </div>
        ) : (
          <div className="text-[11px] text-slate-400">
            {t('truth.lastUpdated', { time: formatMinutesAgo(lastUpdated, t, now) })}
          </div>
        )}
      </TooltipContent>
    </Tooltip>
  )
}
