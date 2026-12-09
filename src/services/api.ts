/**
 * Pulse API Client Service
 * Connects to Central Server or separately configured Python FastAPI backend via VITE_API_BASE_URL
 */

import {
  DriverProfile,
  HospitalProfile,
  HospitalSearchResult,
  ActiveJourney,
  IncomingCaseNotification,
  BackendStatus,
  TrafficSignalJunction,
  WarningBoardEvent,
  RouteGeometry,
} from '../types/pulse';

const API_BASE_URL = import.meta.env.VITE_API_BASE_URL || '';

async function request<T>(endpoint: string, options: RequestInit = {}): Promise<T> {
  const url = `${API_BASE_URL}${endpoint}`;
  const headers = {
    'Content-Type': 'application/json',
    ...(options.headers || {}),
  };

  const response = await fetch(url, { ...options, headers });
  if (!response.ok) {
    let errorMsg = `API Error: ${response.status} ${response.statusText}`;
    try {
      const errorData = await response.json();
      if (errorData && (errorData.error || errorData.detail || errorData.message)) {
        errorMsg = errorData.error || errorData.detail || errorData.message;
      }
    } catch (e) {
      // ignore
    }
    throw new Error(errorMsg);
  }

  return response.json();
}

export const pulseApi = {
  // System Health
  async checkHealth(): Promise<BackendStatus> {
    const start = performance.now();
    const data = await request<any>('/api/health');
    const latency = Math.round(performance.now() - start);
    return {
      online: true,
      mode: data.mode || 'central-server',
      apiBaseUrl: API_BASE_URL || window.location.origin,
      wsBaseUrl: import.meta.env.VITE_WS_BASE_URL || (window.location.protocol === 'https:' ? `wss://${window.location.host}/ws` : `ws://${window.location.host}/ws`),
      wsConnected: false,
      latencyMs: latency,
      dbType: data.dbType || 'in-memory-central',
      stats: data.stats || {
        driversCount: 0,
        hospitalsCount: 0,
        notificationsCount: 0,
        activeJourneysCount: 0,
      },
    };
  },

  // Database Reset / Seed for testing
  async resetDatabase(): Promise<{ success: boolean; message: string }> {
    return request('/api/dev/reset-database', { method: 'POST' });
  },

  async seedSample(): Promise<{ success: boolean; seeded: any }> {
    return request('/api/dev/seed-sample', { method: 'POST' });
  },

  // Driver Auth
  async requestDriverOtp(phoneNumber: string): Promise<{ success: boolean; devCode?: string; message: string }> {
    return request('/api/auth/driver/otp/request', {
      method: 'POST',
      body: JSON.stringify({ phoneNumber }),
    });
  },

  async registerDriver(data: {
    fullName: string;
    vehicleNumber: string;
    phoneNumber?: string;
    otpCode?: string;
  }): Promise<{ success: boolean; driver: DriverProfile; token: string }> {
    return request('/api/auth/driver/register', {
      method: 'POST',
      body: JSON.stringify(data),
    });
  },

  async loginDriver(data: {
    vehicleNumber: string;
    phoneNumber?: string;
    otpCode?: string;
  }): Promise<{ success: boolean; driver: DriverProfile; token: string }> {
    return request('/api/auth/driver/login', {
      method: 'POST',
      body: JSON.stringify(data),
    });
  },

  async getDriver(driverId: string): Promise<DriverProfile> {
    return request(`/api/drivers/${driverId}`);
  },

  async updateDriverLocation(driverId: string, coords: { lat: number; lng: number; accuracy?: number; isManual?: boolean }) {
    return request(`/api/drivers/${driverId}/location`, {
      method: 'POST',
      body: JSON.stringify(coords),
    });
  },

  // Hospital Auth & Profile
  async registerHospital(data: any): Promise<{ success: boolean; hospital: HospitalProfile; token: string }> {
    return request('/api/auth/hospital/register', {
      method: 'POST',
      body: JSON.stringify(data),
    });
  },

  async loginHospital(data: { identificationNumber: string; password: string }): Promise<{ success: boolean; hospital: HospitalProfile; token: string }> {
    return request('/api/auth/hospital/login', {
      method: 'POST',
      body: JSON.stringify(data),
    });
  },

  async getHospital(hospitalId: string): Promise<HospitalProfile> {
    return request(`/api/hospitals/${hospitalId}`);
  },

  async updateHospitalProfile(hospitalId: string, profileData: Partial<HospitalProfile>): Promise<{ success: boolean; hospital: HospitalProfile }> {
    return request(`/api/hospitals/${hospitalId}/profile`, {
      method: 'PUT',
      body: JSON.stringify(profileData),
    });
  },

  async resolveLocationLink(url: string): Promise<{ success: boolean; candidateLocation?: { lat: number; lng: number }; message?: string }> {
    return request('/api/location/resolve-link', {
      method: 'POST',
      body: JSON.stringify({ url }),
    });
  },

  // Admin APIs
  async loginAdmin(data: { email: string; password: string }): Promise<{ success: boolean; admin: any; token: string }> {
    return request('/api/auth/admin/login', {
      method: 'POST',
      body: JSON.stringify(data),
    });
  },

  async getDriverApplications(): Promise<DriverProfile[]> {
    return request('/api/admin/drivers');
  },

  async decideDriverApplication(driverId: string, decision: 'approved' | 'rejected' | 'correction_needed', reason?: string): Promise<{ success: boolean; driver: DriverProfile }> {
    return request(`/api/admin/drivers/${driverId}/decision`, {
      method: 'POST',
      body: JSON.stringify({ decision, reason }),
    });
  },

  async getHospitalApplications(): Promise<HospitalProfile[]> {
    return request('/api/admin/hospitals');
  },

  async decideHospitalApplication(hospitalId: string, decision: 'approved' | 'rejected' | 'correction_needed', reason?: string): Promise<{ success: boolean; hospital: HospitalProfile }> {
    return request(`/api/admin/hospitals/${hospitalId}/decision`, {
      method: 'POST',
      body: JSON.stringify({ decision, reason }),
    });
  },

  // Hospital Search
  async searchHospitals(params: {
    originLat?: number;
    originLng?: number;
    query?: string;
    radiusKm?: number | null;
    departments?: string[];
    facilities?: string[];
    limit?: number;
  }): Promise<{
    total: number;
    results: HospitalSearchResult[];
    suggestedDepartment?: string;
    suggestedDepartments?: string[];
    interpretedRequirements?: {
      departments: string[];
      facilities: string[];
      primaryDepartment?: string;
      explanation?: string;
    };
  }> {
    return request('/api/search/hospitals', {
      method: 'POST',
      body: JSON.stringify(params),
    });
  },

  // Routing
  async getRoute(params: {
    originLat: number;
    originLng: number;
    destinationLat: number;
    destinationLng: number;
  }): Promise<RouteGeometry & { provider: string }> {
    return request('/api/routing/route', {
      method: 'POST',
      body: JSON.stringify(params),
    });
  },

  // Journeys
  async createJourney(journeyData: any): Promise<ActiveJourney> {
    return request('/api/journeys', {
      method: 'POST',
      body: JSON.stringify(journeyData),
    });
  },

  async refreshJourneyEta(journeyId: string, durationMinutes?: number, roadDistanceKm?: number): Promise<{ success: boolean; journey: ActiveJourney; linkedNotification?: IncomingCaseNotification }> {
    return request(`/api/journeys/${journeyId}/refresh-eta`, {
      method: 'POST',
      body: JSON.stringify({ durationMinutes, roadDistanceKm }),
    });
  },

  // Notifications
  async sendNotification(notificationData: any): Promise<{ success: boolean; notification: IncomingCaseNotification }> {
    return request('/api/notifications', {
      method: 'POST',
      body: JSON.stringify(notificationData),
    });
  },

  async getHospitalNotifications(hospitalId: string): Promise<IncomingCaseNotification[]> {
    return request(`/api/hospitals/${hospitalId}/notifications`);
  },

  async markNotificationRead(notificationId: string): Promise<{ success: boolean; notification: IncomingCaseNotification }> {
    return request(`/api/notifications/${notificationId}/read`, {
      method: 'PATCH',
    });
  },

  // Signals
  async queryRouteSignals(coordinates: [number, number][]): Promise<{ source: string; signals: TrafficSignalJunction[] }> {
    return request('/api/signals/query-route', {
      method: 'POST',
      body: JSON.stringify({ coordinates }),
    });
  },

  async sendRoadsideBoardCommand(command: {
    boardId: string;
    journeyId?: string;
    alertId?: string;
    action: 'ACTIVATE' | 'CLEAR';
    direction?: string;
  }): Promise<{ success: boolean; protocol: string; response: any }> {
    return request('/api/signals/board-command', {
      method: 'POST',
      body: JSON.stringify(command),
    });
  },

  async getSignalEvents(): Promise<WarningBoardEvent[]> {
    return request('/api/signals/events');
  },

  // Voice Query Interpretation
  async interpretVoiceTranscript(transcript: string, language?: 'en' | 'kn'): Promise<{
    transcript: string;
    language?: 'en' | 'kn';
    interpretedSummary: string;
    requiredDepartments: string[];
    requiredFacilities: string[];
  }> {
    return request('/api/voice/interpret', {
      method: 'POST',
      body: JSON.stringify({ transcript, language }),
    });
  },
};
