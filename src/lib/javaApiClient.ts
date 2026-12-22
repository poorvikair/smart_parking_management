import type {
  BackendConnectionMode,
  ReliabilityReport,
  RescueAlternative,
  RescueReason,
  RescueRequestItem,
  VehicleCategory,
} from '../types/parking.ts';

const JAVA_API_BASE = (import.meta.env.VITE_JAVA_API_URL || 'http://localhost:8080').replace(/\/$/, '');

export function getJavaApiBaseUrl(): string {
  return JAVA_API_BASE;
}

export async function probeJavaBackend(timeoutMs = 1400): Promise<BackendConnectionMode> {
  const controller = new AbortController();
  const timer = window.setTimeout(() => controller.abort(), timeoutMs);
  try {
    const res = await fetch(`${JAVA_API_BASE}/api/parking/facilities`, {
      method: 'GET',
      signal: controller.signal,
    });
    return res.ok ? 'JAVA_CONNECTED' : 'DEMO_MODE';
  } catch {
    return 'DEMO_MODE';
  } finally {
    window.clearTimeout(timer);
  }
}

async function requestJson<T>(path: string, init: RequestInit = {}): Promise<T> {
  const res = await fetch(`${JAVA_API_BASE}${path}`, {
    ...init,
    headers: {
      'Content-Type': 'application/json',
      ...(init.headers ?? {}),
    },
  });
  if (!res.ok) {
    let msg = `Java backend request failed (${res.status})`;
    try {
      const err = (await res.json()) as { message?: string };
      if (err.message) msg = err.message;
    } catch {
      // ignore json parse failure
    }
    throw new Error(msg);
  }
  return (await res.json()) as T;
}

export const javaApi = {
  getFacilities: (search = '') =>
    requestJson<unknown[]>(
      search.trim()
        ? `/api/parking/facilities?search=${encodeURIComponent(search.trim())}`
        : '/api/parking/facilities'
    ),

  getAvailableSlots: (facilityId?: number, vehicleCategory?: VehicleCategory) => {
    const params = new URLSearchParams();
    if (facilityId) params.set('facilityId', String(facilityId));
    if (vehicleCategory) params.set('vehicleCategory', vehicleCategory);
    const qs = params.toString();
    return requestJson<unknown[]>(`/api/parking/available-slots${qs ? `?${qs}` : ''}`);
  },

  getReliability: () => requestJson<ReliabilityReport[]>('/api/parking/reliability'),

  createBooking: (payload: {
    customerName: string;
    customerEmail: string;
    facilityId: number;
    slotId: number;
    vehicleNumber: string;
    vehicleCategory: VehicleCategory;
    entryTime: string;
    durationHours: number;
  }) =>
    requestJson<Record<string, unknown>>('/api/bookings', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  getBooking: (id: number) => requestJson<Record<string, unknown>>(`/api/bookings/${id}`),

  reportRescueFailure: (payload: {
    bookingId: number;
    reason: RescueReason;
    customerNotes: string;
    confirmedByCustomer: boolean;
    preferAccessible: boolean;
    preferCovered: boolean;
  }) =>
    requestJson<RescueRequestItem>('/api/rescue/report', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  verifyRescue: (
    rescueId: number,
    approved: boolean,
    simulationMode: boolean,
    note = '',
    demoRole = 'ADMIN'
  ) =>
    requestJson<RescueRequestItem>(
      `/api/rescue/${rescueId}/verify?approved=${approved}&simulationMode=${simulationMode}&note=${encodeURIComponent(note)}`,
      {
        method: 'POST',
        headers: { 'X-Demo-Role': demoRole },
      }
    ),

  getRescueAlternatives: (rescueId: number) =>
    requestJson<RescueAlternative[]>(`/api/rescue/${rescueId}/alternatives`),

  transferRescueBooking: (rescueId: number, replacementSlotId: number, acceptPriceDifference = false) =>
    requestJson<{ message: string; rescue: RescueRequestItem }>(`/api/rescue/${rescueId}/transfer`, {
      method: 'POST',
      body: JSON.stringify({ replacementSlotId, acceptPriceDifference }),
    }),

  getRescueRequests: () => requestJson<RescueRequestItem[]>('/api/rescue/requests'),
  getRescueHistory: () => requestJson<RescueRequestItem[]>('/api/rescue/history'),
};
