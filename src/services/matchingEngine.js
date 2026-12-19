import { evaluateHospitalReadiness } from './readinessEngine'
import { computeTruthIndex } from './truthIndex'

/**
 * Haversine distance in km between two coordinates.
 */
export function haversineKm(lat1, lng1, lat2, lng2) {
  const R = 6371
  const dLat = ((lat2 - lat1) * Math.PI) / 180
  const dLng = ((lng2 - lng1) * Math.PI) / 180
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos((lat1 * Math.PI) / 180) *
      Math.cos((lat2 * Math.PI) / 180) *
      Math.sin(dLng / 2) ** 2
  return R * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a))
}

/**
 * Simulated Mumbai urban travel time in minutes (accounts for road winding + traffic).
 */
export function estimateTravelMinutes(distanceKm) {
  const roadKm = distanceKm * 1.28
  const avgSpeedKmh = 26 // Simulated Mumbai arterial speed
  return Math.max(4, Math.round((roadKm / avgSpeedKmh) * 60))
}

/**
 * Ranks hospitals for an emergency using:
 * Score = 0.35*C + 0.30*R + 0.25*T + 0.10*F
 * Separates eligible hospitals from excluded ones with clear reasons.
 */
export function rankHospitalsForEmergency(
  emergency,
  hospitals,
  originCoords = null,
  excludeHospitalIds = [],
  nowMs = Date.now()
) {
  const originLat = originCoords?.lat ?? emergency.lat
  const originLng = originCoords?.lng ?? emergency.lng

  const evaluated = hospitals.map((hospital) => {
    const distanceKm = Number((haversineKm(originLat, originLng, hospital.lat, hospital.lng) * 1.28).toFixed(1))
    const travelMinutes = estimateTravelMinutes(
      haversineKm(originLat, originLng, hospital.lat, hospital.lng)
    )
    const readiness = evaluateHospitalReadiness(emergency, hospital, nowMs)
    const truth = computeTruthIndex(hospital, nowMs)

    const manualExcluded = excludeHospitalIds.includes(hospital.id)
    const isEligible = readiness.isEligible && !manualExcluded
    const exclusionReasons = manualExcluded
      ? ['Excluded due to active unavailability / reassignment', ...readiness.exclusionReasons]
      : readiness.exclusionReasons
    const exclusionReasonKeys = manualExcluded
      ? [{ key: 'exclusion.manualExcluded', params: {} }, ...(readiness.exclusionReasonKeys || [])]
      : readiness.exclusionReasonKeys || []

    // C: Clinical capability match (0-100)
    const totalChecks = Math.max(1, readiness.checklist.length)
    const passedChecks = readiness.checklist.filter((c) => c.status === 'pass').length
    const limitedChecks = readiness.checklist.filter((c) => c.status === 'limited').length
    const clinicalScore = Math.round(((passedChecks + limitedChecks * 0.5) / totalChecks) * 100)

    // R: Resource availability (0-100) based on emergency adequacy + ER headroom
    const icuAdequacy =
      hospital.icuBeds <= 0 ? 0 : Math.min(1, 0.45 + (hospital.icuBeds / 4) * 0.55)
    const ventAdequacy =
      hospital.ventilators <= 0 ? 0 : Math.min(1, 0.45 + (hospital.ventilators / 4) * 0.55)
    const capFree = Math.max(0, 100 - hospital.emergencyCapacityPct) / 100
    const resourceScore = Math.round(
      (icuAdequacy * 0.45 + ventAdequacy * 0.25 + capFree * 0.3) * 100
    )

    // F: Truth Index (0-100)
    const reliabilityScore = truth.score

    return {
      hospital,
      distanceKm,
      travelMinutes,
      readiness,
      truth,
      isEligible,
      exclusionReasons,
      exclusionReasonKeys,
      components: {
        C: clinicalScore,
        R: Math.min(100, Math.max(15, resourceScore)),
        T: 0, // Normalized below across eligible candidates
        F: reliabilityScore,
      },
    }
  })

  const eligible = evaluated.filter((e) => e.isEligible)
  const excluded = evaluated.filter((e) => !e.isEligible)

  // Normalize T (Travel Time) against fastest and slowest eligible candidates
  if (eligible.length > 0) {
    const times = eligible.map((e) => e.travelMinutes)
    const minT = Math.min(...times)
    const maxT = Math.max(...times)

    eligible.forEach((item) => {
      if (maxT === minT) {
        item.components.T = 92
      } else {
        item.components.T = Math.round(
          100 - ((item.travelMinutes - minT) / (maxT - minT)) * 65
        )
      }
      const { C, R, T, F } = item.components
      item.score = Math.round(0.35 * C + 0.3 * R + 0.25 * T + 0.1 * F)

      let conf =
        item.truth.state === 'Confirmed'
          ? 'High'
          : item.truth.state === 'Recently Updated'
          ? 'Moderate'
          : 'Low'

      // Lower Confidence label if any essential requirement relies on a stale resource
      if (item.readiness.hasStaleEssential) {
        if (conf === 'High') conf = 'Moderate'
        else if (conf === 'Moderate') conf = 'Low'
      }
      item.confidence = conf
    })

    eligible.sort((a, b) => b.score - a.score)
  }

  // Also compute a reference T for excluded hospitals for display
  excluded.forEach((item) => {
    item.components.T = Math.max(20, 100 - item.travelMinutes * 2)
    item.score = 0
    item.confidence = 'Excluded'
  })

  return { eligible, excluded }
}
