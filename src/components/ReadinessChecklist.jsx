import React, { useState } from 'react'
import { useTranslation } from 'react-i18next'
import {
  CheckCircle2,
  AlertTriangle,
  XCircle,
  Clock,
  ShieldCheck,
  Loader2,
} from 'lucide-react'
import { useApp } from '@/context/AppContext'
import { Tooltip, TooltipContent, TooltipTrigger } from '@/components/ui/tooltip'
import { formatMinutesAgo, formatExactTime, useLiveNow, cn } from '@/lib/utils'
import { translateResource } from '@/lib/i18nHelpers'
import { toast } from 'sonner'

const FRESHNESS_STYLES = {
  fresh: {
    icon: Clock,
    color: 'text-emerald-400',
  },
  ageing: {
    icon: Clock,
    color: 'text-amber-400',
  },
  stale: {
    icon: AlertTriangle,
    color: 'text-orange-400',
  },
}

export function ReadinessChecklist({
  checklist = [],
  hospitalId,
  hospitalName,
  allowVerify = true,
  compact = false,
}) {
  const { t, i18n } = useTranslation()
  const { dispatch } = useApp()
  const now = useLiveNow(60000)
  const [verifyingKey, setVerifyingKey] = useState(null)

  const handleVerify = (resourceKey) => {
    if (!hospitalId) return
    setVerifyingKey(resourceKey)
    setTimeout(() => {
      dispatch({
        type: 'VERIFY_HOSPITAL_RESOURCE',
        payload: { hospitalId, resourceKey },
      })
      setVerifyingKey(null)
      toast.success(
        t('readiness.verifiedToast', {
          resource: translateResource(resourceKey, t),
          hospital: hospitalName || hospitalId,
        })
      )
    }, 450)
  }

  return (
    <div className="space-y-1.5">
      {checklist.map((c, i) => {
        const freshness = c.freshness || 'fresh'
        const fCfg = FRESHNESS_STYLES[freshness] || FRESHNESS_STYLES.fresh
        const FreshIcon = fCfg.icon
        const isStale = freshness === 'stale'
        const isVerifying = verifyingKey === c.resourceKey
        const resourceLabel = translateResource(c.item, t)
        const detailText = c.detailKey ? t(c.detailKey, c.detailParams) : c.detail
        const sourceLabel = t(`truth.sources.${c.updatedBy || 'system_estimate'}`)
        const ruleText = t(`readiness.rules.${c.volatility || 'fast'}`)

        return (
          <div
            key={c.resourceKey || i}
            className={cn(
              'flex items-center justify-between gap-2 rounded-md px-2 py-1 text-xs',
              compact ? 'bg-transparent px-0 py-0.5' : 'border border-[#1E2D4A]/70 bg-[#111B2E]/60'
            )}
          >
            <div className="flex items-center gap-1.5 min-w-0">
              {c.status === 'pass' ? (
                <CheckCircle2 className="h-3.5 w-3.5 text-emerald-400 shrink-0" aria-hidden="true" />
              ) : c.status === 'limited' ? (
                <AlertTriangle className="h-3.5 w-3.5 text-amber-400 shrink-0" aria-hidden="true" />
              ) : (
                <XCircle className="h-3.5 w-3.5 text-red-400 shrink-0" aria-hidden="true" />
              )}
              <span className="text-slate-200 truncate">
                <span className="font-medium">{resourceLabel}:</span>{' '}
                <span className={c.isStaleEssential ? 'text-orange-300' : 'text-slate-400'}>
                  {c.isStaleEssential && c.status === 'pass'
                    ? `${detailText} · ${t('readiness.mayHaveChanged')}`
                    : isStale && c.status !== 'fail'
                    ? `${detailText} · ${t('readiness.mayHaveChanged')}`
                    : detailText}
                </span>
              </span>
            </div>

            <div className="flex items-center gap-1.5 shrink-0">
              {allowVerify && isStale && hospitalId && (
                <button
                  type="button"
                  disabled={isVerifying}
                  onClick={() => handleVerify(c.resourceKey)}
                  className="inline-flex items-center gap-1 rounded border border-orange-500/40 bg-orange-500/10 px-1.5 py-0.5 text-[10px] font-medium text-orange-200 hover:bg-orange-500/20 disabled:opacity-50"
                >
                  {isVerifying ? (
                    <Loader2 className="h-2.5 w-2.5 animate-spin" aria-hidden="true" />
                  ) : (
                    <ShieldCheck className="h-2.5 w-2.5" aria-hidden="true" />
                  )}
                  <span>{isVerifying ? t('readiness.verifying') : t('readiness.verify')}</span>
                </button>
              )}

              <Tooltip>
                <TooltipTrigger asChild>
                  <span
                    className={cn(
                      'inline-flex items-center gap-1 text-[11px] font-mono cursor-help',
                      fCfg.color
                    )}
                  >
                    <FreshIcon className="h-3 w-3 shrink-0" aria-hidden="true" />
                    <span>{formatMinutesAgo(c.lastUpdated, t, now)}</span>
                  </span>
                </TooltipTrigger>
                <TooltipContent className="space-y-1 max-w-xs">
                  <div className="font-semibold text-white">
                    {resourceLabel} • {t(`readiness.freshness.${freshness}`)}
                  </div>
                  <div className="text-slate-300">
                    {t('readiness.tooltipExact', {
                      exactTime: formatExactTime(c.lastUpdated, i18n.language),
                    })}
                  </div>
                  <div className="text-slate-300">
                    {t('readiness.tooltipSource', { source: sourceLabel })}
                  </div>
                  <div className="text-[11px] text-slate-400 border-t border-slate-800 pt-1">
                    {ruleText}
                  </div>
                </TooltipContent>
              </Tooltip>
            </div>
          </div>
        )
      })}
    </div>
  )
}
