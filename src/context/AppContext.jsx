import React, { createContext, useContext, useReducer, useEffect } from 'react'
import {
  SEED_HOSPITALS,
  SEED_AMBULANCES,
  SEED_EMERGENCIES,
  SEED_ACTIVITY,
  SEED_AUDIT_LOG,
} from '@/data/seedData'
import {
  EMERGENCY_STATUS,
  TRUTH_STATES,
  AMBULANCE_STATUSES,
  HOSPITAL_STATUSES,
} from '@/data/constants'
import { rankHospitalsForEmergency, haversineKm } from '@/services/matchingEngine'
import { generateSimulatedRoutes } from '@/services/routeSimulator'

const STORAGE_KEY = 'mediroute_ai_state_v1'

function buildChecklistForEmergency(emergency) {
  const items = []
  const reqs = emergency.requiredFacilities || []
  if (reqs.includes('ICU Bed')) items.push({ id: 'c-icu', label: 'Prepare & hold ICU Bed', done: false })
  if (reqs.includes('Cath Lab')) items.push({ id: 'c-cath', label: 'Ready Cath Lab & team', done: false })
  if (reqs.includes('CT Scanner')) items.push({ id: 'c-ct', label: 'Clear CT Scanner immediate slot', done: false })
  if (reqs.includes('Trauma Bay')) items.push({ id: 'c-trauma', label: 'Prepare Trauma Bay', done: false })
  if (reqs.includes('Ventilator')) items.push({ id: 'c-vent', label: 'Place Ventilator on standby', done: false })
  if (reqs.includes('Stroke Unit')) items.push({ id: 'c-stroke', label: 'Ready Stroke Unit bay', done: false })
  if (emergency.requiredSpecialist) {
    items.push({ id: 'c-spec', label: `Alert ${emergency.requiredSpecialist} on call`, done: false })
  }
  if (items.length === 0) {
    items.push({ id: 'c-er', label: 'Prepare Emergency Triage Bay', done: false })
  }
  return items
}

function getInitialState() {
  const base = {
    hospitals: SEED_HOSPITALS,
    ambulances: SEED_AMBULANCES,
    emergencies: SEED_EMERGENCIES,
    activityLog: SEED_ACTIVITY,
    notifications: SEED_ACTIVITY.map((a) => ({ ...a, read: false })),
    auditLog: SEED_AUDIT_LOG,
    activeEmergencyId: 'EMR-2026-101',
    persistState: true,
    pendingReassignments: {}, // emergencyId -> { oldHospitalId, oldEta, newHospitalId, newEta, newRoute, explanation }
    demoGuide: { open: false, step: 0 },
  }

  try {
    const raw = localStorage.getItem(STORAGE_KEY)
    if (raw) {
      const parsed = JSON.parse(raw)
      if (parsed && parsed.persistState !== false && Array.isArray(parsed.emergencies)) {
        const mergedHospitals = (parsed.hospitals || SEED_HOSPITALS).map((h) => {
          if (h.resourceMeta) return h
          const seedMatch = SEED_HOSPITALS.find((s) => s.id === h.id)
          return {
            ...h,
            resourceMeta: seedMatch?.resourceMeta || {},
          }
        })
        return {
          ...base,
          ...parsed,
          hospitals: mergedHospitals,
          demoGuide: { open: false, step: 0 },
        }
      }
    }
  } catch {
    // Ignore corrupt localStorage
  }
  return base
}

function addActivityAndNotif(
  state,
  type,
  title,
  detail,
  titleKey = null,
  titleParams = null,
  detailKey = null,
  detailParams = null
) {
  const entry = {
    id: `ACT-${Date.now()}-${Math.floor(Math.random() * 1000)}`,
    timestamp: new Date().toISOString(),
    type,
    title,
    detail,
    titleKey,
    titleParams,
    detailKey,
    detailParams,
  }
  return {
    activityLog: [entry, ...state.activityLog].slice(0, 50),
    notifications: [{ ...entry, read: false }, ...state.notifications].slice(0, 20),
  }
}

function reducer(state, action) {
  const now = new Date().toISOString()

  switch (action.type) {
    case 'SET_ACTIVE_EMERGENCY':
      return { ...state, activeEmergencyId: action.id }

    case 'REGISTER_EMERGENCY': {
      const newEmr = {
        ...action.payload,
        status: EMERGENCY_STATUS.REGISTERED,
        assignedAmbulanceId: null,
        matchedHospitalId: null,
        selectedRouteId: null,
        etaMinutes: null,
        createdAt: now,
        stageTimestamps: { registered: now },
        preAlert: null,
        reassignmentHistory: [],
      }
      const logs = addActivityAndNotif(
        state,
        'emergency',
        `New ${newEmr.priority} Case: ${newEmr.id}`,
        `${newEmr.type} at ${newEmr.area}. Registered for hospital matching.`,
        'activity.newCaseTitle',
        { priority: newEmr.priority, id: newEmr.id },
        'activity.newCaseDetail',
        { type: newEmr.type, area: newEmr.area }
      )
      return {
        ...state,
        emergencies: [newEmr, ...state.emergencies],
        activeEmergencyId: newEmr.id,
        ...logs,
      }
    }

    case 'SELECT_HOSPITAL': {
      const { emergencyId, hospitalId, recommendedHospitalId, isOverride, reason, note } = action.payload
      const emergency = state.emergencies.find((e) => e.id === emergencyId)
      const chosenHosp = state.hospitals.find((h) => h.id === hospitalId)
      const recHosp = state.hospitals.find((h) => h.id === recommendedHospitalId)
      if (!emergency || !chosenHosp) return state

      // Assign nearest available ambulance if none assigned yet
      let assignedAmbId = emergency.assignedAmbulanceId
      let updatedAmbulances = state.ambulances
      if (!assignedAmbId) {
        const available = state.ambulances.filter((a) => a.status === AMBULANCE_STATUSES.AVAILABLE)
        if (available.length > 0) {
          available.sort(
            (a, b) =>
              haversineKm(a.lat, a.lng, emergency.lat, emergency.lng) -
              haversineKm(b.lat, b.lng, emergency.lat, emergency.lng)
          )
          assignedAmbId = available[0].id
          updatedAmbulances = state.ambulances.map((a) =>
            a.id === assignedAmbId
              ? {
                  ...a,
                  status: AMBULANCE_STATUSES.ASSIGNED,
                  assignedEmergencyId: emergencyId,
                  destinationHospitalId: hospitalId,
                  crewStatus: 'Dispatched to Pickup',
                }
              : a
          )
        }
      }

      const auditEntry = {
        id: `AUD-${Date.now()}`,
        timestamp: now,
        dispatcher: 'Dispatcher A. Deshmukh',
        emergencyId,
        recommendedHospital: recHosp?.name || chosenHosp.name,
        chosenHospital: chosenHosp.name,
        isOverride: Boolean(isOverride),
        reason: reason || 'Accepted top AI recommendation',
        note: note || '',
      }

      const logs = addActivityAndNotif(
        state,
        'hospital',
        `Hospital Matched: ${chosenHosp.name}`,
        `${emergencyId} matched${assignedAmbId ? ` with ${assignedAmbId}` : ''}. Ready for route confirmation.`,
        'activity.matchedTitle',
        { hospital: chosenHosp.name },
        'activity.matchedDetail',
        { id: emergencyId, unit: assignedAmbId ? ` (${assignedAmbId})` : '' }
      )

      return {
        ...state,
        ambulances: updatedAmbulances,
        emergencies: state.emergencies.map((e) =>
          e.id === emergencyId
            ? {
                ...e,
                matchedHospitalId: hospitalId,
                assignedAmbulanceId: assignedAmbId,
                status: EMERGENCY_STATUS.HOSPITAL_MATCHED,
                stageTimestamps: { ...e.stageTimestamps, matched: now },
              }
            : e
        ),
        auditLog: [auditEntry, ...state.auditLog],
        ...logs,
      }
    }

    case 'CONFIRM_DESTINATION_AND_PREALERT': {
      const { emergencyId, routeId, etaMinutes } = action.payload
      const emergency = state.emergencies.find((e) => e.id === emergencyId)
      if (!emergency) return state
      const hospital = state.hospitals.find((h) => h.id === emergency.matchedHospitalId)

      const updatedAmbulances = state.ambulances.map((a) =>
        a.id === emergency.assignedAmbulanceId
          ? {
              ...a,
              status: AMBULANCE_STATUSES.EN_ROUTE,
              destinationHospitalId: emergency.matchedHospitalId,
              etaMinutes,
              routeProgress: Math.max(a.routeProgress || 0, 0.2),
              crewStatus: 'En Route with Patient',
            }
          : a
      )

      const logs = addActivityAndNotif(
        state,
        'prealert',
        `Destination Confirmed & Pre-Alert Sent`,
        `${emergencyId} → ${hospital?.name || 'Hospital'} (ETA ${etaMinutes} min).`,
        'activity.destConfirmedTitle',
        {},
        'activity.destConfirmedDetail',
        { id: emergencyId, hospital: hospital?.name || 'Hospital', eta: etaMinutes }
      )

      return {
        ...state,
        ambulances: updatedAmbulances,
        emergencies: state.emergencies.map((e) =>
          e.id === emergencyId
            ? {
                ...e,
                selectedRouteId: routeId,
                etaMinutes,
                status: EMERGENCY_STATUS.PRE_ALERT_SENT,
                stageTimestamps: {
                  ...e.stageTimestamps,
                  confirmed: now,
                  preAlertSent: now,
                  enRoute: now,
                },
                preAlert: {
                  sentAt: now,
                  seenAt: now,
                  acceptedAt: null,
                  checklist: buildChecklistForEmergency(e),
                },
              }
            : e
        ),
        ...logs,
      }
    }

    case 'TOGGLE_PREALERT_ITEM': {
      const { emergencyId, itemId } = action.payload
      return {
        ...state,
        emergencies: state.emergencies.map((e) => {
          if (e.id !== emergencyId || !e.preAlert) return e
          return {
            ...e,
            preAlert: {
              ...e.preAlert,
              checklist: e.preAlert.checklist.map((item) =>
                item.id === itemId ? { ...item, done: !item.done } : item
              ),
            },
          }
        }),
      }
    }

    case 'ACCEPT_PREALERT': {
      const { emergencyId } = action.payload
      const emergency = state.emergencies.find((e) => e.id === emergencyId)
      if (!emergency) return state
      const hospital = state.hospitals.find((h) => h.id === emergency.matchedHospitalId)

      const logs = addActivityAndNotif(
        state,
        'hospital',
        `Pre-Alert Accepted: ${hospital?.name || 'Hospital'}`,
        `${emergencyId} accepted. Receiving team preparing for arrival (ETA ${emergency.etaMinutes || 8} min).`,
        'activity.preAlertAcceptedTitle',
        { hospital: hospital?.name || 'Hospital' },
        'activity.preAlertAcceptedDetail',
        { id: emergencyId, eta: emergency.etaMinutes || 8 }
      )

      return {
        ...state,
        emergencies: state.emergencies.map((e) =>
          e.id === emergencyId
            ? {
                ...e,
                status: EMERGENCY_STATUS.EN_ROUTE,
                stageTimestamps: { ...e.stageTimestamps, accepted: now, enRoute: e.stageTimestamps?.enRoute || now },
                preAlert: e.preAlert
                  ? { ...e.preAlert, acceptedAt: now }
                  : null,
              }
            : e
        ),
        ...logs,
      }
    }

    case 'MARK_HOSPITAL_UNAVAILABLE': {
      const { hospitalId, emergencyId } = action.payload
      const failedHosp = state.hospitals.find((h) => h.id === hospitalId)
      const updatedHospitals = state.hospitals.map((h) =>
        h.id === hospitalId ? { ...h, status: HOSPITAL_STATUSES.UNAVAILABLE, lastUpdated: now } : h
      )

      // Find affected emergencies
      const affected = state.emergencies.filter(
        (e) =>
          (emergencyId ? e.id === emergencyId : true) &&
          e.matchedHospitalId === hospitalId &&
          e.status !== EMERGENCY_STATUS.AT_HOSPITAL &&
          e.status !== EMERGENCY_STATUS.CANCELLED
      )

      const newPending = { ...state.pendingReassignments }
      const updatedEmergencies = state.emergencies.map((e) => {
        const isAffected = affected.some((a) => a.id === e.id)
        if (!isAffected) return e

        const amb = state.ambulances.find((a) => a.id === e.assignedAmbulanceId)
        const origin = amb ? { lat: amb.lat, lng: amb.lng } : { lat: e.lat, lng: e.lng }
        const { eligible } = rankHospitalsForEmergency(e, updatedHospitals, origin, [hospitalId])
        const bestAlt = eligible[0] || null
        const newRoute = bestAlt ? generateSimulatedRoutes(origin, bestAlt.hospital, 1)[0] : null

        const staleResources = (bestAlt?.readiness?.staleEssentialItems || []).map((i) => i.resourceKey)

        newPending[e.id] = {
          oldHospitalId: hospitalId,
          oldHospitalName: failedHosp?.name || hospitalId,
          oldEta: e.etaMinutes || 10,
          newHospitalId: bestAlt?.hospital.id || null,
          newHospitalName: bestAlt?.hospital.name || 'No Ready Alternative',
          newEta: newRoute?.etaMinutes || bestAlt?.travelMinutes || null,
          newRoute,
          score: bestAlt?.score || 0,
          staleResources,
          truthState: bestAlt?.truth?.state || null,
          icuBeds: bestAlt?.hospital?.icuBeds ?? 0,
          explanation: bestAlt
            ? `${failedHosp?.name} became Unavailable. Re-ranked from ambulance's live position; ${bestAlt.hospital.name} is Fully Ready with ${bestAlt.hospital.icuBeds} ICU beds & ${bestAlt.truth.state} data.${
                staleResources.length > 0
                  ? ` Relies on stale resource data (${staleResources.join(', ')}).`
                  : ''
              }`
            : 'No ready alternative hospital found automatically.',
        }

        return {
          ...e,
          status: EMERGENCY_STATUS.HOSPITAL_UNAVAILABLE,
        }
      })

      const logs = addActivityAndNotif(
        state,
        'alert',
        `Hospital Unavailable: ${failedHosp?.name || hospitalId}`,
        affected.length > 0
          ? `Dynamic Reassignment triggered for ${affected.map((a) => a.id).join(', ')}.`
          : `Hospital marked Unavailable.`,
        'activity.hospUnavailableTitle',
        { hospital: failedHosp?.name || hospitalId },
        affected.length > 0 ? 'activity.hospUnavailableDetail' : 'activity.hospUnavailableSingleDetail',
        affected.length > 0 ? { ids: affected.map((a) => a.id).join(', ') } : {}
      )

      return {
        ...state,
        hospitals: updatedHospitals,
        emergencies: updatedEmergencies,
        pendingReassignments: newPending,
        ...logs,
      }
    }

    case 'CONFIRM_REASSIGNMENT': {
      const { emergencyId, newHospitalId } = action.payload
      const pending = state.pendingReassignments[emergencyId]
      const emergency = state.emergencies.find((e) => e.id === emergencyId)
      const targetHospId = newHospitalId || pending?.newHospitalId
      const newHosp = state.hospitals.find((h) => h.id === targetHospId)
      if (!emergency || !newHosp) return state

      const amb = state.ambulances.find((a) => a.id === emergency.assignedAmbulanceId)
      const origin = amb ? { lat: amb.lat, lng: amb.lng } : { lat: emergency.lat, lng: emergency.lng }
      const route =
        pending?.newHospitalId === targetHospId && pending?.newRoute
          ? pending.newRoute
          : generateSimulatedRoutes(origin, newHosp, 2)[0]

      const nextPending = { ...state.pendingReassignments }
      delete nextPending[emergencyId]

      const updatedAmbulances = state.ambulances.map((a) =>
        a.id === emergency.assignedAmbulanceId
          ? {
              ...a,
              destinationHospitalId: newHosp.id,
              etaMinutes: route.etaMinutes,
              status: AMBULANCE_STATUSES.EN_ROUTE,
            }
          : a
      )

      const logs = addActivityAndNotif(
        state,
        'reassignment',
        `Reassigned ${emergencyId} → ${newHosp.name}`,
        `Previous Pre-Alert cancelled. New Pre-Alert sent (ETA ${route.etaMinutes} min).`,
        'activity.reassignedTitle',
        { id: emergencyId, hospital: newHosp.name },
        'activity.reassignedDetail',
        { eta: route.etaMinutes }
      )

      const auditEntry = {
        id: `AUD-${Date.now()}`,
        timestamp: now,
        dispatcher: 'Dispatcher A. Deshmukh',
        emergencyId,
        recommendedHospital: pending?.newHospitalName || newHosp.name,
        chosenHospital: newHosp.name,
        isOverride: Boolean(pending?.newHospitalId && pending.newHospitalId !== newHosp.id),
        reason: 'Dynamic Reassignment after hospital unavailability',
        note: `Switched from ${pending?.oldHospitalName || 'previous hospital'}`,
      }

      return {
        ...state,
        ambulances: updatedAmbulances,
        pendingReassignments: nextPending,
        auditLog: [auditEntry, ...state.auditLog],
        emergencies: state.emergencies.map((e) =>
          e.id === emergencyId
            ? {
                ...e,
                matchedHospitalId: newHosp.id,
                selectedRouteId: route.id,
                etaMinutes: route.etaMinutes,
                status: EMERGENCY_STATUS.REASSIGNED,
                stageTimestamps: { ...e.stageTimestamps, reassigned: now, preAlertSent: now },
                preAlert: {
                  sentAt: now,
                  seenAt: now,
                  acceptedAt: null,
                  checklist: buildChecklistForEmergency(e),
                },
                reassignmentHistory: [
                  ...(e.reassignmentHistory || []),
                  {
                    timestamp: now,
                    fromHospital: pending?.oldHospitalName || 'Previous',
                    toHospital: newHosp.name,
                    oldEta: pending?.oldEta,
                    newEta: route.etaMinutes,
                  },
                ],
              }
            : e
        ),
        ...logs,
      }
    }

    case 'CONFIRM_HOSPITAL_RESOURCES': {
      const { hospitalId, confirmedBy } = action.payload
      const hosp = state.hospitals.find((h) => h.id === hospitalId)
      const logs = addActivityAndNotif(
        state,
        'truth',
        `Truth Index Confirmed: ${hosp?.name || hospitalId}`,
        `Resource availability verified by ${confirmedBy || 'Hospital Duty Officer'}.`,
        'activity.truthConfirmedTitle',
        { hospital: hosp?.name || hospitalId },
        'activity.truthConfirmedDetail',
        { by: confirmedBy || 'Hospital Duty Officer' }
      )
      return {
        ...state,
        hospitals: state.hospitals.map((h) => {
          if (h.id !== hospitalId) return h
          const nextMeta = { ...(h.resourceMeta || {}) }
          Object.keys(nextMeta).forEach((k) => {
            nextMeta[k] = { lastUpdated: now, updatedBy: 'staff_confirmed' }
          })
          return {
            ...h,
            truthState: TRUTH_STATES.CONFIRMED,
            lastUpdated: now,
            confirmedBy: confirmedBy || 'Duty Officer (Live Verification)',
            resourceMeta: nextMeta,
          }
        }),
        ...logs,
      }
    }

    case 'VERIFY_HOSPITAL_RESOURCE': {
      const { hospitalId, resourceKey } = action.payload
      const hosp = state.hospitals.find((h) => h.id === hospitalId)
      const logs = addActivityAndNotif(
        state,
        'truth',
        `Resource Verified: ${resourceKey}`,
        `${hosp?.name || hospitalId} — ${resourceKey} confirmed live by staff.`,
        'activity.resourceVerifiedTitle',
        { resource: resourceKey },
        'activity.resourceVerifiedDetail',
        { hospital: hosp?.name || hospitalId, resource: resourceKey }
      )
      return {
        ...state,
        hospitals: state.hospitals.map((h) => {
          if (h.id !== hospitalId) return h
          return {
            ...h,
            resourceMeta: {
              ...(h.resourceMeta || {}),
              [resourceKey]: { lastUpdated: now, updatedBy: 'staff_confirmed' },
            },
          }
        }),
        ...logs,
      }
    }

    case 'UPDATE_HOSPITAL_RESOURCES': {
      const { hospitalId, updates, editedResources = [] } = action.payload
      return {
        ...state,
        hospitals: state.hospitals.map((h) => {
          if (h.id !== hospitalId) return h
          const nextMeta = { ...(h.resourceMeta || {}) }
          editedResources.forEach((resKey) => {
            nextMeta[resKey] = { lastUpdated: now, updatedBy: 'staff_confirmed' }
          })
          return {
            ...h,
            ...updates,
            lastUpdated: now,
            resourceMeta: nextMeta,
          }
        }),
      }
    }

    case 'UPDATE_AMBULANCE_STATUS': {
      const { ambulanceId, status } = action.payload
      return {
        ...state,
        ambulances: state.ambulances.map((a) =>
          a.id === ambulanceId ? { ...a, status } : a
        ),
      }
    }

    case 'ADVANCE_SIMULATION': {
      let arrivedCount = 0
      const arrivedEmergencyIds = []

      const updatedAmbulances = state.ambulances.map((amb) => {
        if (amb.status !== AMBULANCE_STATUSES.EN_ROUTE || !amb.destinationHospitalId) {
          return amb
        }
        const dest = state.hospitals.find((h) => h.id === amb.destinationHospitalId)
        if (!dest) return amb

        const nextProgress = Math.min(1, (amb.routeProgress || 0.2) + 0.35)
        const nextLat = amb.lat + (dest.lat - amb.lat) * 0.45
        const nextLng = amb.lng + (dest.lng - amb.lng) * 0.45
        const nextEta = nextProgress >= 1 ? 0 : Math.max(1, (amb.etaMinutes || 6) - 3)

        if (nextProgress >= 1) {
          arrivedCount += 1
          if (amb.assignedEmergencyId) arrivedEmergencyIds.push(amb.assignedEmergencyId)
          return {
            ...amb,
            lat: dest.lat,
            lng: dest.lng,
            etaMinutes: 0,
            routeProgress: 1,
            status: AMBULANCE_STATUSES.AT_HOSPITAL,
            crewStatus: 'Arrived at ER Bay',
          }
        }

        return {
          ...amb,
          lat: Number(nextLat.toFixed(5)),
          lng: Number(nextLng.toFixed(5)),
          etaMinutes: nextEta,
          routeProgress: nextProgress,
        }
      })

      const updatedEmergencies = state.emergencies.map((e) => {
        if (arrivedEmergencyIds.includes(e.id)) {
          return {
            ...e,
            etaMinutes: 0,
            status: EMERGENCY_STATUS.AT_HOSPITAL,
            stageTimestamps: { ...e.stageTimestamps, atHospital: now },
          }
        }
        const matchedAmb = updatedAmbulances.find((a) => a.id === e.assignedAmbulanceId)
        if (matchedAmb && e.status === EMERGENCY_STATUS.EN_ROUTE) {
          return { ...e, etaMinutes: matchedAmb.etaMinutes }
        }
        return e
      })

      const logs =
        arrivedCount > 0
          ? addActivityAndNotif(
              state,
              'ambulance',
              `Ambulance Arrived at Hospital`,
              `${arrivedEmergencyIds.join(', ')} reached destination ER.`,
              'activity.ambArrivedTitle',
              {},
              'activity.ambArrivedDetail',
              { ids: arrivedEmergencyIds.join(', ') }
            )
          : {}

      return {
        ...state,
        ambulances: updatedAmbulances,
        emergencies: updatedEmergencies,
        ...logs,
      }
    }

    case 'MARK_NOTIFICATIONS_READ':
      return {
        ...state,
        notifications: state.notifications.map((n) => ({ ...n, read: true })),
      }

    case 'SET_PERSISTENCE':
      return { ...state, persistState: action.enabled }

    case 'SET_DEMO_GUIDE':
      return { ...state, demoGuide: { ...state.demoGuide, ...action.payload } }

    case 'RESET_DEMO': {
      try {
        localStorage.removeItem(STORAGE_KEY)
      } catch {
        // Ignore
      }
      return {
        hospitals: SEED_HOSPITALS,
        ambulances: SEED_AMBULANCES,
        emergencies: SEED_EMERGENCIES,
        activityLog: SEED_ACTIVITY,
        notifications: SEED_ACTIVITY.map((a) => ({ ...a, read: false })),
        auditLog: SEED_AUDIT_LOG,
        activeEmergencyId: 'EMR-2026-101',
        persistState: state.persistState,
        pendingReassignments: {},
        demoGuide: { open: false, step: 0 },
      }
    }

    default:
      return state
  }
}

const AppContext = createContext(null)

export function AppProvider({ children }) {
  const [state, dispatch] = useReducer(reducer, undefined, getInitialState)

  useEffect(() => {
    if (!state.persistState) {
      localStorage.removeItem(STORAGE_KEY)
      return
    }
    try {
      const toSave = {
        hospitals: state.hospitals,
        ambulances: state.ambulances,
        emergencies: state.emergencies,
        activityLog: state.activityLog,
        notifications: state.notifications,
        auditLog: state.auditLog,
        activeEmergencyId: state.activeEmergencyId,
        persistState: state.persistState,
        pendingReassignments: state.pendingReassignments,
      }
      localStorage.setItem(STORAGE_KEY, JSON.stringify(toSave))
    } catch {
      // Ignore quota errors
    }
  }, [
    state.hospitals,
    state.ambulances,
    state.emergencies,
    state.activityLog,
    state.notifications,
    state.auditLog,
    state.activeEmergencyId,
    state.persistState,
    state.pendingReassignments,
  ])

  return <AppContext.Provider value={{ state, dispatch }}>{children}</AppContext.Provider>
}

export function useApp() {
  const ctx = useContext(AppContext)
  if (!ctx) throw new Error('useApp must be used inside AppProvider')
  return ctx
}
