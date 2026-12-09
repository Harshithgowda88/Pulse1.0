/**
 * Pulse Live Geolocation & Reverse Geocoding Service
 * Handles browser GPS acquisition (high-accuracy + fallback), permission detection,
 * continuous watching, and OpenStreetMap reverse geocoding via central server.
 */

export interface LiveCoordinates {
  lat: number;
  lng: number;
  accuracy: number;
  timestamp: number;
  source: 'gps-high' | 'gps-standard' | 'ip-fallback';
}

export type GeolocationErrorReason = 'unsupported' | 'denied' | 'unavailable' | 'timeout';

export interface GeolocationResult {
  success: boolean;
  coords?: LiveCoordinates;
  reason?: GeolocationErrorReason;
  message?: string;
}

/**
 * Query browser geolocation permission state if supported
 */
export async function checkLocationPermission(): Promise<'granted' | 'prompt' | 'denied' | 'unknown'> {
  if (typeof navigator === 'undefined' || !navigator.permissions) {
    return 'unknown';
  }
  try {
    const status = await navigator.permissions.query({ name: 'geolocation' as PermissionName });
    return status.state;
  } catch {
    return 'unknown';
  }
}

/**
 * Acquire current device location with automatic high-accuracy -> standard-accuracy fallback
 */
export function getCurrentLivePosition(): Promise<GeolocationResult> {
  return new Promise((resolve) => {
    if (typeof navigator === 'undefined' || !navigator.geolocation) {
      resolve({
        success: false,
        reason: 'unsupported',
        message: 'Geolocation is not supported by your browser.',
      });
      return;
    }

    // Attempt 1: High Accuracy GPS
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        resolve({
          success: true,
          coords: {
            lat: pos.coords.latitude,
            lng: pos.coords.longitude,
            accuracy: Math.round(pos.coords.accuracy || 15),
            timestamp: pos.timestamp || Date.now(),
            source: 'gps-high',
          },
        });
      },
      (err) => {
        if (err.code === err.PERMISSION_DENIED) {
          resolve({
            success: false,
            reason: 'denied',
            message: 'Browser location permission was denied. Allow location access in site settings or select manually on the map.',
          });
          return;
        }

        // Attempt 2: Network / Standard Accuracy fallback (much faster on laptops/indoors)
        navigator.geolocation.getCurrentPosition(
          (fallbackPos) => {
            resolve({
              success: true,
              coords: {
                lat: fallbackPos.coords.latitude,
                lng: fallbackPos.coords.longitude,
                accuracy: Math.round(fallbackPos.coords.accuracy || 100),
                timestamp: fallbackPos.timestamp || Date.now(),
                source: 'gps-standard',
              },
            });
          },
          (fallbackErr) => {
            const reason: GeolocationErrorReason =
              fallbackErr.code === fallbackErr.PERMISSION_DENIED
                ? 'denied'
                : fallbackErr.code === fallbackErr.TIMEOUT
                ? 'timeout'
                : 'unavailable';

            resolve({
              success: false,
              reason,
              message:
                reason === 'denied'
                  ? 'Browser location permission was denied. Allow location access in site settings.'
                  : reason === 'timeout'
                  ? 'GPS signal request timed out. Please retry or select origin on the map.'
                  : 'GPS hardware unavailable. Select your position on the map or try again.',
            });
          },
          { enableHighAccuracy: false, timeout: 10000, maximumAge: 60000 }
        );
      },
      { enableHighAccuracy: true, timeout: 8000, maximumAge: 15000 }
    );
  });
}

/**
 * Subscribe to continuous live GPS location updates
 */
export function watchLivePosition(
  onUpdate: (coords: LiveCoordinates) => void,
  onError?: (reason: GeolocationErrorReason, message: string) => void
): () => void {
  if (typeof navigator === 'undefined' || !navigator.geolocation) {
    return () => {};
  }

  const watchId = navigator.geolocation.watchPosition(
    (pos) => {
      onUpdate({
        lat: pos.coords.latitude,
        lng: pos.coords.longitude,
        accuracy: Math.round(pos.coords.accuracy || 15),
        timestamp: pos.timestamp || Date.now(),
        source: (pos.coords.accuracy || 100) <= 50 ? 'gps-high' : 'gps-standard',
      });
    },
    (err) => {
      if (!onError) return;
      if (err.code === err.PERMISSION_DENIED) {
        onError('denied', 'Browser location permission denied.');
      } else if (err.code === err.TIMEOUT) {
        onError('timeout', 'GPS update timed out.');
      } else {
        onError('unavailable', 'GPS position temporarily unavailable.');
      }
    },
    { enableHighAccuracy: true, timeout: 20000, maximumAge: 5000 }
  );

  return () => {
    navigator.geolocation.clearWatch(watchId);
  };
}

/**
 * Fetch human-readable address label from central server reverse-geocoding endpoint
 */
export async function reverseGeocodeCoords(lat: number, lng: number): Promise<string | null> {
  try {
    const apiBase = import.meta.env.VITE_API_BASE_URL || '';
    const res = await fetch(`${apiBase}/api/location/reverse?lat=${encodeURIComponent(lat)}&lng=${encodeURIComponent(lng)}`);
    if (!res.ok) return null;
    const data = await res.json();
    return data.label || null;
  } catch {
    return null;
  }
}
