import { haversineKm, estimateTravelMinutes } from './matchingEngine'

/**
 * Generates plausible simulated Mumbai road polylines between two coordinates.
 * Never depends on external routing APIs.
 */
function buildRoadWaypoints(startLat, startLng, endLat, endLng, bendFactor = 0.008) {
  const mid1Lat = startLat + (endLat - startLat) * 0.33 + bendFactor
  const mid1Lng = startLng + (endLng - startLng) * 0.33 - bendFactor * 0.6
  const mid2Lat = startLat + (endLat - startLat) * 0.68 - bendFactor * 0.5
  const mid2Lng = startLng + (endLng - startLng) * 0.68 + bendFactor * 0.8

  return [
    [startLat, startLng],
    [Number(mid1Lat.toFixed(5)), Number(mid1Lng.toFixed(5))],
    [Number(mid2Lat.toFixed(5)), Number(mid2Lng.toFixed(5))],
    [endLat, endLng],
  ]
}

export function generateSimulatedRoutes(origin, hospital, jitterSeed = 0) {
  const distBase = haversineKm(origin.lat, origin.lng, hospital.lat, hospital.lng) * 1.28
  const baseEta = estimateTravelMinutes(haversineKm(origin.lat, origin.lng, hospital.lat, hospital.lng))

  const trafficOffset = jitterSeed % 3

  return [
    {
      id: `RT-${hospital.id}-MAIN`,
      name: 'Western Express / Arterial Corridor (Simulated)',
      isRecommended: true,
      distanceKm: Number(distBase.toFixed(1)),
      etaMinutes: Math.max(4, baseEta + trafficOffset),
      trafficLevel: 'Moderate',
      alerts: [
        { type: 'closure', text: 'Simulated: Minor lane restriction near Flyover Junction' },
      ],
      polyline: buildRoadWaypoints(origin.lat, origin.lng, hospital.lat, hospital.lng, 0.005),
    },
    {
      id: `RT-${hospital.id}-ALT1`,
      name: 'Coastal / Sea Link Bypass (Simulated)',
      isRecommended: false,
      distanceKm: Number((distBase * 1.18).toFixed(1)),
      etaMinutes: Math.max(5, baseEta + 3 + trafficOffset),
      trafficLevel: 'Light',
      alerts: [
        { type: 'flood', text: 'Simulated: Monsoon waterlogging caution at low-lying underpass' },
      ],
      polyline: buildRoadWaypoints(origin.lat, origin.lng, hospital.lat, hospital.lng, -0.011),
    },
    {
      id: `RT-${hospital.id}-ALT2`,
      name: 'SV Road / Inner City Route (Simulated)',
      isRecommended: false,
      distanceKm: Number((distBase * 0.96).toFixed(1)),
      etaMinutes: Math.max(6, baseEta + 6 + trafficOffset),
      trafficLevel: 'Heavy',
      alerts: [
        { type: 'closure', text: 'Simulated: Signal congestion at Metro work zone' },
      ],
      polyline: buildRoadWaypoints(origin.lat, origin.lng, hospital.lat, hospital.lng, 0.013),
    },
  ]
}
