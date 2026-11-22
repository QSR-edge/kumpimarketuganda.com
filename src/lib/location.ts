/**
 * Uganda Location & Geolocation (GPS / GPRS) Resolver
 * Maps GPS coordinates to nearest Ugandan districts & cities
 */

export interface UgandaDistrictCoords {
  name: string;
  region: 'Central' | 'Eastern' | 'Northern' | 'Western';
  lat: number;
  lng: number;
}

// Centroids for major Ugandan districts and key cities
export const UGANDA_DISTRICT_COORDS: UgandaDistrictCoords[] = [
  // Central Region
  { name: 'Kampala Capital City', region: 'Central', lat: 0.3476, lng: 32.5825 },
  { name: 'Wakiso', region: 'Central', lat: 0.4044, lng: 32.4811 },
  { name: 'Mukono', region: 'Central', lat: 0.3544, lng: 32.7553 },
  { name: 'Entebbe', region: 'Central', lat: 0.0512, lng: 32.4637 },
  { name: 'Masaka City', region: 'Central', lat: -0.3411, lng: 31.7361 },
  { name: 'Luweero', region: 'Central', lat: 0.8492, lng: 32.4731 },
  { name: 'Mpigi', region: 'Central', lat: 0.2255, lng: 32.3136 },
  { name: 'Mityana', region: 'Central', lat: 0.4019, lng: 32.0428 },
  { name: 'Mubende', region: 'Central', lat: 0.5585, lng: 31.3949 },
  { name: 'Kayunga', region: 'Central', lat: 0.7025, lng: 32.8886 },

  // Northern Region
  { name: 'Lira City', region: 'Northern', lat: 2.2472, lng: 32.9000 },
  { name: 'Gulu City', region: 'Northern', lat: 2.7747, lng: 32.2990 },
  { name: 'Arua City', region: 'Northern', lat: 3.0303, lng: 30.9073 },
  { name: 'Kitgum', region: 'Northern', lat: 3.2783, lng: 32.8867 },
  { name: 'Apac', region: 'Northern', lat: 1.9756, lng: 32.5386 },
  { name: 'Oyam', region: 'Northern', lat: 2.3811, lng: 32.5008 },
  { name: 'Dokolo', region: 'Northern', lat: 1.9189, lng: 33.1764 },
  { name: 'Nebbi', region: 'Northern', lat: 2.4783, lng: 31.0889 },
  { name: 'Koboko', region: 'Northern', lat: 3.4144, lng: 30.9600 },
  { name: 'Moroto', region: 'Northern', lat: 2.5345, lng: 34.6666 },
  { name: 'Kotido', region: 'Northern', lat: 2.9806, lng: 34.1331 },

  // Eastern Region
  { name: 'Jinja City', region: 'Eastern', lat: 0.4428, lng: 33.2039 },
  { name: 'Mbale City', region: 'Eastern', lat: 1.0784, lng: 34.1754 },
  { name: 'Soroti City', region: 'Eastern', lat: 1.7146, lng: 33.6111 },
  { name: 'Tororo', region: 'Eastern', lat: 0.6928, lng: 34.1809 },
  { name: 'Iganga', region: 'Eastern', lat: 0.6094, lng: 33.4686 },
  { name: 'Busia', region: 'Eastern', lat: 0.4681, lng: 34.0908 },
  { name: 'Kamuli', region: 'Eastern', lat: 0.9472, lng: 33.1197 },
  { name: 'Kapchorwa', region: 'Eastern', lat: 1.3917, lng: 34.4506 },
  { name: 'Kumi', region: 'Eastern', lat: 1.4889, lng: 33.9358 },

  // Western Region
  { name: 'Mbarara City', region: 'Western', lat: -0.6072, lng: 30.6545 },
  { name: 'Fort Portal City', region: 'Western', lat: 0.6545, lng: 30.2744 },
  { name: 'Kabale', region: 'Western', lat: -1.2486, lng: 29.9892 },
  { name: 'Kasese', region: 'Western', lat: 0.1833, lng: 30.0833 },
  { name: 'Hoima City', region: 'Western', lat: 1.4331, lng: 31.3524 },
  { name: 'Bushenyi', region: 'Western', lat: -0.5422, lng: 30.1878 },
  { name: 'Masindi', region: 'Western', lat: 1.6744, lng: 31.7150 },
  { name: 'Ntungamo', region: 'Western', lat: -0.8794, lng: 30.2642 },
  { name: 'Kisoro', region: 'Western', lat: -1.2825, lng: 29.6850 },
  { name: 'Rukungiri', region: 'Western', lat: -0.8411, lng: 29.9419 }
];

/**
 * Haversine distance in kilometers between two lat/lng points
 */
export function calculateHaversineDistanceKm(
  lat1: number,
  lon1: number,
  lat2: number,
  lon2: number
): number {
  const R = 6371; // Earth radius in km
  const dLat = ((lat2 - lat1) * Math.PI) / 180;
  const dLon = ((lon2 - lon1) * Math.PI) / 180;
  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos((lat1 * Math.PI) / 180) *
      Math.cos((lat2 * Math.PI) / 180) *
      Math.sin(dLon / 2) *
      Math.sin(dLon / 2);
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  return R * c;
}

/**
 * Find the nearest Ugandan district / city from coordinates
 */
export function getNearestUgandaDistrict(
  lat: number,
  lng: number
): { district: UgandaDistrictCoords; distanceKm: number } {
  let nearest = UGANDA_DISTRICT_COORDS[0];
  let minDistance = calculateHaversineDistanceKm(lat, lng, nearest.lat, nearest.lng);

  for (let i = 1; i < UGANDA_DISTRICT_COORDS.length; i++) {
    const candidate = UGANDA_DISTRICT_COORDS[i];
    const dist = calculateHaversineDistanceKm(lat, lng, candidate.lat, candidate.lng);
    if (dist < minDistance) {
      minDistance = dist;
      nearest = candidate;
    }
  }

  return {
    district: nearest,
    distanceKm: Math.round(minDistance)
  };
}

export interface GpsDetectionResult {
  district: string;
  latitude: number;
  longitude: number;
  accuracyMeters?: number;
  distanceToCenterKm: number;
  source: 'gps' | 'manual' | 'simulated';
}

/**
 * Normalizes district names for robust comparison
 * e.g., "Kampala Capital City" -> "kampala", "Lira City" -> "lira"
 */
export function normalizeDistrict(d?: string): string {
  if (!d) return '';
  return d
    .toLowerCase()
    .replace(/\b(city|capital|district)\b/g, '')
    .trim();
}

/**
 * Checks if two district strings match or belong to same area
 */
export function isSameDistrict(d1?: string, d2?: string): boolean {
  if (!d1 || !d2) return false;
  const n1 = normalizeDistrict(d1);
  const n2 = normalizeDistrict(d2);
  if (!n1 || !n2) return false;
  return n1 === n2 || n1.includes(n2) || n2.includes(n1);
}

/**
 * Request real GPS / GPRS location from browser Geolocation API
 * Gracefully resolves null if permission is denied or device GPS is unavailable
 */
export function detectBrowserGpsLocation(): Promise<GpsDetectionResult | null> {
  return new Promise((resolve) => {
    if (typeof window === 'undefined' || !navigator.geolocation) {
      resolve(null);
      return;
    }

    let settled = false;
    const finish = (val: GpsDetectionResult | null) => {
      if (settled) return;
      settled = true;
      resolve(val);
    };

    const guardTimer = setTimeout(() => finish(null), 2000);

    try {
      navigator.geolocation.getCurrentPosition(
        (pos) => {
          clearTimeout(guardTimer);
          const { latitude, longitude, accuracy } = pos.coords;
          const nearest = getNearestUgandaDistrict(latitude, longitude);

          finish({
            district: nearest.district.name,
            latitude,
            longitude,
            accuracyMeters: Math.round(accuracy),
            distanceToCenterKm: nearest.distanceKm,
            source: 'gps'
          });
        },
        () => {
          clearTimeout(guardTimer);
          finish(null);
        },
        {
          enableHighAccuracy: false,
          timeout: 1800,
          maximumAge: 300000
        }
      );
    } catch {
      clearTimeout(guardTimer);
      finish(null);
    }
  });
}

/**
 * Automatically detect the user's device location (GPS first, then network/IP geolocation fallback)
 * Always resolves a valid Ugandan district without requiring manual selection.
 */
export async function detectDeviceLocationAuto(): Promise<{
  district: string;
  source: 'gps' | 'network';
  accuracyMeters?: number;
}> {
  // 1. Try browser Geolocation API (device GPS / Wi-Fi / cell positioning)
  const gpsResult = await detectBrowserGpsLocation();
  if (gpsResult && gpsResult.district) {
    return {
      district: gpsResult.district,
      source: 'gps',
      accuracyMeters: gpsResult.accuracyMeters
    };
  }

  // 2. Automatic network/IP geolocation fallback when device GPS is unavailable/blocked
  try {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 1600);
    const resp = await fetch('https://get.geojs.io/v1/ip/geo.json', {
      signal: controller.signal
    });
    clearTimeout(timer);
    if (resp.ok) {
      const data = await resp.json();
      const lat = parseFloat(data.latitude);
      const lng = parseFloat(data.longitude);
      if (!isNaN(lat) && !isNaN(lng)) {
        const nearest = getNearestUgandaDistrict(lat, lng);
        // Only apply nearest coordinate match if device is within East Africa (~800 km)
        if (nearest.distanceKm <= 800) {
          return {
            district: nearest.district.name,
            source: 'network'
          };
        }
      }
    }
  } catch {
    // Silent fallback
  }

  // 3. Default regional hub fallback when offline
  return {
    district: 'Kampala Capital City',
    source: 'network'
  };
}

/**
 * Pre-defined simulation profiles for testing Kampala vs Lira recommendations easily
 */
export const GPS_SIMULATION_PRESETS: { label: string; district: string; lat: number; lng: number }[] = [
  { label: 'Kampala (Central)', district: 'Kampala Capital City', lat: 0.3476, lng: 32.5825 },
  { label: 'Lira (Northern)', district: 'Lira City', lat: 2.2472, lng: 32.9000 },
  { label: 'Gulu (Northern)', district: 'Gulu City', lat: 2.7747, lng: 32.2990 },
  { label: 'Jinja (Eastern)', district: 'Jinja City', lat: 0.4428, lng: 33.2039 },
  { label: 'Mbarara (Western)', district: 'Mbarara City', lat: -0.6072, lng: 30.6545 }
];
