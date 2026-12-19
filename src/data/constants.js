export const EMERGENCY_STATUS = {
  REGISTERED: 'Registered',
  HOSPITAL_MATCHED: 'Hospital Matched',
  DESTINATION_CONFIRMED: 'Destination Confirmed',
  PRE_ALERT_SENT: 'Pre-Alert Sent',
  HOSPITAL_ACCEPTED: 'Hospital Accepted',
  EN_ROUTE: 'En Route',
  AT_HOSPITAL: 'At Hospital',
  HOSPITAL_UNAVAILABLE: 'Hospital Unavailable',
  REASSIGNED: 'Reassigned',
  CANCELLED: 'Cancelled',
}

export const STATUS_ORDER = [
  EMERGENCY_STATUS.REGISTERED,
  EMERGENCY_STATUS.HOSPITAL_MATCHED,
  EMERGENCY_STATUS.DESTINATION_CONFIRMED,
  EMERGENCY_STATUS.PRE_ALERT_SENT,
  EMERGENCY_STATUS.HOSPITAL_ACCEPTED,
  EMERGENCY_STATUS.EN_ROUTE,
  EMERGENCY_STATUS.AT_HOSPITAL,
]

export const PRIORITIES = {
  CRITICAL: 'Critical',
  HIGH: 'High',
  MODERATE: 'Moderate',
  LOW: 'Low',
}

export const EMERGENCY_TYPES = [
  'Cardiac Arrest / STEMI',
  'Polytrauma / Road Accident',
  'Acute Stroke / Neurological',
  'Respiratory Distress',
  'Obstetric / Maternal Emergency',
  'Severe Burns / Industrial',
  'Pediatric Critical Care',
]

export const SPECIALISTS = [
  'Cardiologist',
  'Trauma Surgeon',
  'Neurologist',
  'Pulmonologist',
  'Obstetrician',
  'Emergency Physician',
  'Pediatric Intensivist',
]

export const FACILITIES = [
  'ICU Bed',
  'Cath Lab',
  'CT Scanner',
  'Trauma Bay',
  'Ventilator',
  'Stroke Unit',
  'NICU / PICU',
  'Blood Bank',
]

export const TRUTH_STATES = {
  CONFIRMED: 'Confirmed',
  RECENTLY_UPDATED: 'Recently Updated',
  OUTDATED: 'Outdated',
  UNVERIFIED: 'Unverified',
}

export const READINESS_LEVELS = {
  FULLY_READY: 'Fully Ready',
  PARTIALLY_READY: 'Partially Ready',
  NOT_READY: 'Not Ready',
}

export const AMBULANCE_STATUSES = {
  AVAILABLE: 'Available',
  ASSIGNED: 'Assigned',
  EN_ROUTE: 'En Route',
  AT_HOSPITAL: 'At Hospital',
  OFFLINE: 'Offline',
}

export const HOSPITAL_STATUSES = {
  READY: 'Ready',
  BUSY: 'Busy',
  UNAVAILABLE: 'Unavailable',
}

export const OVERRIDE_REASONS = [
  'Hospital closer to family / prior medical record',
  'Dispatcher local traffic / monsoon insight',
  'Specialist verbal confirmation via hotline',
  'Protocol escalation / bed hold arrangement',
  'Other operational reason',
]

export const MUMBAI_AREAS = [
  { name: 'Bandra West (Linking Rd)', lat: 19.0596, lng: 72.8295 },
  { name: 'Andheri West (SV Rd)', lat: 19.1197, lng: 72.8464 },
  { name: 'Dadar TT Circle', lat: 19.0178, lng: 72.8478 },
  { name: 'Kurla West (LBS Marg)', lat: 19.0726, lng: 72.8794 },
  { name: 'Sion Junction', lat: 19.0434, lng: 72.8647 },
  { name: 'Powai (Hiranandani)', lat: 19.1176, lng: 72.9060 },
  { name: 'Worli Sea Face', lat: 19.0096, lng: 72.8156 },
  { name: 'Fort (Horniman Circle)', lat: 18.9322, lng: 72.8347 },
]
