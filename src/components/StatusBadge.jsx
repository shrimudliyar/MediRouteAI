import React from 'react'
import { useTranslation } from 'react-i18next'
import {
  AlertOctagon,
  AlertTriangle,
  Activity,
  CheckCircle2,
  Navigation,
  BellRing,
  Building2,
  RefreshCw,
  XCircle,
  Clock,
} from 'lucide-react'
import { Badge } from '@/components/ui/badge'
import { EMERGENCY_STATUS, PRIORITIES } from '@/data/constants'

export function PriorityBadge({ priority }) {
  const { t } = useTranslation()
  const map = {
    [PRIORITIES.CRITICAL]: { variant: 'critical', icon: AlertOctagon },
    [PRIORITIES.HIGH]: { variant: 'warning', icon: AlertTriangle },
    [PRIORITIES.MODERATE]: { variant: 'default', icon: Activity },
    [PRIORITIES.LOW]: { variant: 'neutral', icon: Clock },
  }
  const cfg = map[priority] || map[PRIORITIES.MODERATE]
  const Icon = cfg.icon
  return (
    <Badge variant={cfg.variant} className="whitespace-nowrap">
      <Icon className="h-3 w-3 shrink-0" aria-hidden="true" />
      <span>{t(`status.priority.${priority}`, priority)}</span>
    </Badge>
  )
}

export function EmergencyStatusBadge({ status }) {
  const { t } = useTranslation()
  const map = {
    [EMERGENCY_STATUS.REGISTERED]: { variant: 'warning', icon: Clock },
    [EMERGENCY_STATUS.HOSPITAL_MATCHED]: { variant: 'default', icon: Building2 },
    [EMERGENCY_STATUS.DESTINATION_CONFIRMED]: { variant: 'default', icon: CheckCircle2 },
    [EMERGENCY_STATUS.PRE_ALERT_SENT]: { variant: 'warning', icon: BellRing },
    [EMERGENCY_STATUS.HOSPITAL_ACCEPTED]: { variant: 'success', icon: CheckCircle2 },
    [EMERGENCY_STATUS.EN_ROUTE]: { variant: 'default', icon: Navigation },
    [EMERGENCY_STATUS.AT_HOSPITAL]: { variant: 'success', icon: CheckCircle2 },
    [EMERGENCY_STATUS.HOSPITAL_UNAVAILABLE]: { variant: 'critical', icon: AlertTriangle },
    [EMERGENCY_STATUS.REASSIGNED]: { variant: 'warning', icon: RefreshCw },
    [EMERGENCY_STATUS.CANCELLED]: { variant: 'neutral', icon: XCircle },
  }
  const cfg = map[status] || { variant: 'neutral', icon: Clock }
  const Icon = cfg.icon
  return (
    <Badge variant={cfg.variant} className="whitespace-nowrap">
      <Icon className="h-3 w-3 shrink-0" aria-hidden="true" />
      <span>{t(`status.${status}`, status)}</span>
    </Badge>
  )
}
