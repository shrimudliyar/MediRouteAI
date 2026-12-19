import { HOSPITAL_STATUSES, READINESS_LEVELS } from '@/data/constants'
import { getResourceFreshness } from './truthIndex'

/**
 * Evaluates whether a hospital is clinically & operationally ready
 * for a specific emergency, producing a requirement checklist with per-resource freshness
 * and an eligibility gate.
 */
export function evaluateHospitalReadiness(emergency, hospital, nowMs = Date.now()) {
  const checklist = []
  const exclusionReasons = []
  const exclusionReasonKeys = []

  const makeEntry = (resourceKey, status, detail, detailKey, detailParams, isEssential) => {
    const f = getResourceFreshness(resourceKey, hospital, nowMs)
    const isStaleEssential = Boolean(isEssential && status !== 'fail' && f.freshness === 'stale')
    return {
      resourceKey,
      item: resourceKey,
      status,
      detail,
      detailKey,
      detailParams,
      isEssential,
      freshness: f.freshness,
      lastUpdated: f.lastUpdated,
      updatedBy: f.updatedBy,
      volatility: f.volatility,
      ageMinutes: f.ageMinutes,
      isStaleEssential,
    }
  }

  // 1. Hospital overall status gate
  if (hospital.status === HOSPITAL_STATUSES.UNAVAILABLE) {
    exclusionReasons.push('Hospital marked Unavailable for incoming emergencies')
    exclusionReasonKeys.push({ key: 'exclusion.hospitalUnavailable', params: {} })
  }

  // 2. Emergency capacity check (essential)
  if (hospital.emergencyCapacityPct >= 95) {
    checklist.push(
      makeEntry(
        'ER Capacity',
        'fail',
        `${hospital.emergencyCapacityPct}% occupied (critical saturation)`,
        'readiness.detail.erCritical',
        { pct: hospital.emergencyCapacityPct },
        true
      )
    )
    exclusionReasons.push(`ER capacity at ${hospital.emergencyCapacityPct}%`)
    exclusionReasonKeys.push({ key: 'exclusion.erCritical', params: { pct: hospital.emergencyCapacityPct } })
  } else if (hospital.emergencyCapacityPct >= 85) {
    checklist.push(
      makeEntry(
        'ER Capacity',
        'limited',
        `${hospital.emergencyCapacityPct}% occupied (high load)`,
        'readiness.detail.erHigh',
        { pct: hospital.emergencyCapacityPct },
        true
      )
    )
  } else {
    const freePct = 100 - hospital.emergencyCapacityPct
    checklist.push(
      makeEntry(
        'ER Capacity',
        'pass',
        `${freePct}% capacity free`,
        'readiness.detail.erFree',
        { pct: freePct },
        true
      )
    )
  }

  const reqFacilities = emergency.requiredFacilities || []

  // 3. ICU Bed check (essential if required)
  const needsIcu = reqFacilities.includes('ICU Bed')
  if (needsIcu) {
    if (hospital.icuBeds <= 0) {
      checklist.push(
        makeEntry('ICU Bed', 'fail', '0 ICU beds available', 'readiness.detail.icuZero', {}, true)
      )
      exclusionReasons.push('0 ICU beds available')
      exclusionReasonKeys.push({ key: 'exclusion.icuZero', params: {} })
    } else {
      checklist.push(
        makeEntry(
          'ICU Bed',
          'pass',
          `${hospital.icuBeds} available`,
          'readiness.detail.icuAvail',
          { count: hospital.icuBeds },
          true
        )
      )
    }
  } else {
    checklist.push(
      makeEntry(
        'ICU Bed',
        hospital.icuBeds > 0 ? 'pass' : 'limited',
        `${hospital.icuBeds} available (not required)`,
        'readiness.detail.icuNotReq',
        { count: hospital.icuBeds },
        false
      )
    )
  }

  // 4. Required Specialist check (essential)
  if (emergency.requiredSpecialist) {
    const hasSpec = hospital.specialistsOnDuty.includes(emergency.requiredSpecialist)
    if (!hasSpec) {
      checklist.push(
        makeEntry(
          emergency.requiredSpecialist,
          'fail',
          'Not on duty',
          'readiness.detail.specNotOnDuty',
          {},
          true
        )
      )
      exclusionReasons.push(`${emergency.requiredSpecialist} not on duty`)
      exclusionReasonKeys.push({
        key: 'exclusion.specNotOnDuty',
        params: { specialist: emergency.requiredSpecialist },
      })
    } else {
      checklist.push(
        makeEntry(
          emergency.requiredSpecialist,
          'pass',
          'On duty in ER',
          'readiness.detail.specOnDuty',
          {},
          true
        )
      )
    }
  }

  // 5. Required Equipment / Facilities check (excluding ICU Bed already checked)
  reqFacilities
    .filter((f) => f !== 'ICU Bed')
    .forEach((facility) => {
      if (facility === 'Ventilator') {
        if (hospital.ventilators <= 0) {
          checklist.push(
            makeEntry('Ventilator', 'fail', '0 available', 'readiness.detail.ventZero', {}, true)
          )
          exclusionReasons.push('No ventilators available')
          exclusionReasonKeys.push({ key: 'exclusion.ventZero', params: {} })
        } else {
          checklist.push(
            makeEntry(
              'Ventilator',
              'pass',
              `${hospital.ventilators} available`,
              'readiness.detail.ventAvail',
              { count: hospital.ventilators },
              true
            )
          )
        }
        return
      }

      const eqState = hospital.equipment?.[facility] || 'unavailable'
      if (eqState === 'available') {
        checklist.push(
          makeEntry(facility, 'pass', 'Operational & ready', 'readiness.detail.eqReady', {}, true)
        )
      } else if (eqState === 'in_use') {
        const eta = hospital.equipmentEtaMinutes?.[facility] || 20
        checklist.push(
          makeEntry(
            facility,
            'limited',
            `In use, free in ~${eta} min`,
            'readiness.detail.eqInUse',
            { eta },
            true
          )
        )
        if (facility === 'Cath Lab' || facility === 'Trauma Bay' || facility === 'Stroke Unit') {
          exclusionReasons.push(`${facility} currently in use (~${eta} min wait)`)
          exclusionReasonKeys.push({
            key: 'exclusion.eqInUse',
            params: { facility, eta },
          })
        }
      } else {
        checklist.push(
          makeEntry(facility, 'fail', 'Unavailable at facility', 'readiness.detail.eqUnavail', {}, true)
        )
        exclusionReasons.push(`${facility} unavailable`)
        exclusionReasonKeys.push({
          key: 'exclusion.eqUnavail',
          params: { facility },
        })
      }
    })

  const hasFail =
    checklist.some((c) => c.status === 'fail') || hospital.status === HOSPITAL_STATUSES.UNAVAILABLE
  const hasLimited = checklist.some((c) => c.status === 'limited')
  const staleEssentialItems = checklist.filter((c) => c.isStaleEssential)
  const hasStaleEssential = staleEssentialItems.length > 0

  let level = READINESS_LEVELS.FULLY_READY
  if (hasFail || exclusionReasons.length > 0) {
    level = READINESS_LEVELS.NOT_READY
  } else if (hasLimited) {
    level = READINESS_LEVELS.PARTIALLY_READY
  }

  return {
    level,
    isEligible: exclusionReasons.length === 0,
    checklist,
    exclusionReasons,
    exclusionReasonKeys,
    hasStaleEssential,
    staleEssentialItems,
  }
}
