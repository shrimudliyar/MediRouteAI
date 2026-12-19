import { TRUTH_STATES, SPECIALISTS } from '@/data/constants'

const SLOW_CHANGING_RESOURCES = new Set([
  'CT Scanner',
  'Cath Lab',
  'Trauma Bay',
  'Stroke Unit',
  'NICU / PICU',
  'Blood Bank',
])

const CRITICAL_RESOURCES = [
  'ER Capacity',
  'ICU Bed',
  'Ventilator',
  'Cath Lab',
  'CT Scanner',
  'Trauma Bay',
  'Stroke Unit',
  ...SPECIALISTS,
]

export function getResourceVolatility(resourceKey) {
  return SLOW_CHANGING_RESOURCES.has(resourceKey) ? 'slow' : 'fast'
}

export function getResourceFreshness(resourceKey, hospital, nowMs = Date.now()) {
  const meta = hospital?.resourceMeta?.[resourceKey]
  const lastUpdated = meta?.lastUpdated || hospital?.lastUpdated
  const updatedBy =
    meta?.updatedBy ||
    (hospital?.truthState === TRUTH_STATES.CONFIRMED ? 'staff_confirmed' : 'system_estimate')

  const ageMinutes = lastUpdated
    ? Math.max(0, Math.floor((nowMs - new Date(lastUpdated).getTime()) / 60000))
    : 999

  const volatility = getResourceVolatility(resourceKey)
  const freshMax = volatility === 'fast' ? 15 : 120
  const ageingMax = volatility === 'fast' ? 45 : 360

  let freshness = 'fresh'
  if (ageMinutes > ageingMax) {
    freshness = 'stale'
  } else if (ageMinutes >= freshMax) {
    freshness = 'ageing'
  }

  return {
    resourceKey,
    lastUpdated,
    updatedBy,
    ageMinutes,
    volatility,
    freshness,
  }
}

function scoreResourceFreshness(info) {
  const { volatility, ageMinutes, updatedBy } = info
  let score
  if (volatility === 'fast') {
    if (ageMinutes < 15) score = 98 - ageMinutes * 0.5
    else if (ageMinutes <= 45) score = 84 - (ageMinutes - 15) * 0.8
    else score = Math.max(15, 58 - (ageMinutes - 45) * 0.35)
  } else {
    if (ageMinutes < 120) score = 96 - ageMinutes * 0.08
    else if (ageMinutes <= 360) score = 84 - (ageMinutes - 120) * 0.12
    else score = Math.max(20, 52 - (ageMinutes - 360) * 0.1)
  }
  if (updatedBy === 'system_estimate') {
    score = Math.max(12, score - 8)
  }
  return score
}

/**
 * Computes the Truth Index score (0-100) and metadata for a hospital's resource data
 * using per-resource ages weighted by volatility (fast-changing resources count more).
 */
export function computeTruthIndex(hospital, nowMs = Date.now()) {
  const metaKeys = Object.keys(hospital?.resourceMeta || {})
  const keysToScore = metaKeys.length > 0 ? metaKeys : CRITICAL_RESOURCES

  let weightedSum = 0
  let totalWeight = 0
  let oldestCritical = null
  let staffConfirmedCount = 0

  keysToScore.forEach((key) => {
    const info = getResourceFreshness(key, hospital, nowMs)
    const weight = info.volatility === 'fast' ? 3 : 1
    weightedSum += scoreResourceFreshness(info) * weight
    totalWeight += weight

    if (info.updatedBy === 'staff_confirmed') {
      staffConfirmedCount += 1
    }

    const isCritical = info.volatility === 'fast' || CRITICAL_RESOURCES.includes(key)
    if (isCritical && (!oldestCritical || info.ageMinutes > oldestCritical.ageMinutes)) {
      oldestCritical = {
        resourceKey: key,
        ageMinutes: info.ageMinutes,
        lastUpdated: info.lastUpdated,
      }
    }
  })

  const score = totalWeight > 0 ? Math.round(weightedSum / totalWeight) : 20

  let effectiveState = TRUTH_STATES.UNVERIFIED
  if (staffConfirmedCount === 0 && score < 40) {
    effectiveState = TRUTH_STATES.UNVERIFIED
  } else if (score >= 85) {
    effectiveState = TRUTH_STATES.CONFIRMED
  } else if (score >= 60) {
    effectiveState = TRUTH_STATES.RECENTLY_UPDATED
  } else if (score >= 35) {
    effectiveState = TRUTH_STATES.OUTDATED
  } else {
    effectiveState = TRUTH_STATES.UNVERIFIED
  }

  const needsConfirmation =
    effectiveState === TRUTH_STATES.OUTDATED ||
    effectiveState === TRUTH_STATES.UNVERIFIED ||
    effectiveState === TRUTH_STATES.RECENTLY_UPDATED

  const isLowTrust =
    effectiveState === TRUTH_STATES.OUTDATED || effectiveState === TRUTH_STATES.UNVERIFIED

  const descriptionMap = {
    [TRUTH_STATES.CONFIRMED]: 'Critical resources verified by hospital staff within freshness thresholds.',
    [TRUTH_STATES.RECENTLY_UPDATED]: 'Resources updated recently, some ageing data awaiting staff confirmation.',
    [TRUTH_STATES.OUTDATED]: 'One or more critical resources are stale and may have changed.',
    [TRUTH_STATES.UNVERIFIED]: 'Resource data is significantly stale or lacks staff confirmation.',
  }

  return {
    score,
    state: effectiveState,
    ageMinutes: oldestCritical?.ageMinutes ?? 0,
    oldestCritical: oldestCritical || {
      resourceKey: 'ICU Bed',
      ageMinutes: 0,
      lastUpdated: hospital?.lastUpdated,
    },
    needsConfirmation,
    isLowTrust,
    description: descriptionMap[effectiveState] || '',
  }
}
