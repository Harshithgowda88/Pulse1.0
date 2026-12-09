/**
 * Pulse Data Models & Type Definitions
 * Adheres strictly to Section 3: Shared Data Model
 */

export type UserRole = 'driver' | 'hospital' | 'admin';
export type ApprovalStatus = 'pending' | 'approved' | 'rejected' | 'correction_needed';

export interface UserAccount {
  id: string;
  role: UserRole;
  identifier: string; // Phone for driver, 10-digit ID for hospital, email for admin
  name: string;
  approvalStatus: ApprovalStatus;
  createdAt: string;
  updatedAt: string;
}

export interface DriverProfile {
  id: string;
  userId: string;
  fullName: string;
  vehicleNumber: string;
  phoneNumber: string;
  approvalStatus: ApprovalStatus;
  correctionReason?: string;
  submissionTime: string;
  decisionTime?: string;
  decidedByAdminId?: string;
  activeJourneyId?: string;
  currentLocation?: {
    lat: number;
    lng: number;
    accuracy?: number;
    lastUpdated: string;
    isManual?: boolean;
  };
}

export interface HospitalProfile {
  id: string;
  userId: string;
  hospitalName: string;
  identificationNumber: string; // Exactly 10 digits as text
  contactPhone: string;
  email: string;
  fullAddress: string;
  location: {
    lat: number;
    lng: number;
    originalLink?: string;
    confirmedAt: string;
  };
  departments: string[];
  facilities: string[];
  emergencyHours: string;
  is24HourEmergency: boolean;
  shortDescription?: string;
  supportingDocName?: string;
  supportingDocUrl?: string;
  approvalStatus: ApprovalStatus;
  correctionReason?: string;
  submissionTime: string;
  decisionTime?: string;
  decidedByAdminId?: string;
}

export interface HospitalSearchResult extends HospitalProfile {
  distanceGeographicKm: number;
  distanceRoadKm?: number;
  estimatedDurationMinutes?: number;
  matchedDepartments: string[];
  matchedFacilities: string[];
  suggestedDepartment?: string;
  matchReason?: string;
}

export interface ActiveJourney {
  id: string;
  driverId: string;
  hospitalId: string;
  driverName: string;
  vehicleNumber: string;
  driverPhone: string;
  originLat: number;
  originLng: number;
  destinationLat: number;
  destinationLng: number;
  status: 'active' | 'completed' | 'cancelled';
  roadDistanceKm: number;
  remainingDurationMinutes: number;
  estimatedArrivalTime: string; // ISO string
  estimateLastUpdated: string; // ISO string
  routeGeometry?: [number, number][]; // [lat, lng] array
  createdAt: string;
  updatedAt: string;
}

export interface IncomingCaseNotification {
  id: string;
  journeyId: string;
  driverAccountId: string;
  destinationHospitalId: string;
  driverName: string;
  vehicleNumber: string;
  contactNumber: string;
  reportedEmergency: string;
  availableEta: string;
  remainingDurationMinutes: number;
  timeSent: string; // ISO timestamp
  lastUpdated: string;
  isRead: boolean;
  readAt?: string;
}

export interface TrafficSignalJunction {
  id: string;
  label: string; // "Signal A", "Signal B", etc.
  name: string;
  lat: number;
  lng: number;
  approachRadiusMeters: number;
  roadName?: string;
  osmNodeId?: string;
  status: 'idle' | 'approaching' | 'activated' | 'passed' | 'cleared';
  lastActivatedAt?: string;
}

export interface WarningBoardEvent {
  id: string;
  boardId: string;
  journeyId: string;
  signalId: string;
  action: 'ACTIVATE' | 'CLEAR';
  message: string;
  timestamp: string;
  direction?: string;
  acknowledged: boolean;
}

export interface RoadsideDeviceCommand {
  boardId: string;
  journeyId: string;
  alertId: string;
  action: 'ACTIVATE' | 'CLEAR';
  direction: string;
  timestamp: string;
  expiry: string;
}

export interface RoadsideDeviceResponse {
  boardId: string;
  alertId: string;
  acknowledgedAction: 'ACTIVATE' | 'CLEAR';
  timestamp: string;
  error?: string;
}

export interface RouteGeometry {
  coordinates: [number, number][]; // [lat, lng]
  distanceKm: number;
  durationMinutes: number;
  summary: string;
}

export interface BackendStatus {
  online: boolean;
  mode: 'central-server' | 'fastapi-backend';
  apiBaseUrl: string;
  wsBaseUrl: string;
  wsConnected: boolean;
  latencyMs: number;
  dbType: 'postgresql' | 'sqlite' | 'in-memory-central';
  stats: {
    driversCount: number;
    hospitalsCount: number;
    notificationsCount: number;
    activeJourneysCount: number;
  };
}
