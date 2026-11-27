export interface Vec3Tuple {
  x: number;
  y: number;
  z: number;
}

export interface CameraPresetConfig {
  id: 'hero' | 'territory' | 'core' | 'orbit';
  label: string;
  position: Vec3Tuple;
  target: Vec3Tuple;
}

export interface PlaceLeadInput {
  placeId: string;
  displayName: string;
  formattedAddress?: string;
  rating?: number | null;
  userRatingCount?: number | null;
  businessStatus?: string | null;
  city: string;
  category: string;
}

export interface QueuedCrmLead extends PlaceLeadInput {
  fitScore: number;
  priorityTier: 'Hot' | 'Warm' | 'Nurture';
  addedAtIso: string;
}

export interface DemoBookingPayload {
  fullName: string;
  companyName: string;
  whatsappPhone: string;
  city: string;
  primaryTool: string;
}

export interface DemoBookingValidation {
  valid: boolean;
  errors: Partial<Record<keyof DemoBookingPayload, string>>;
}

export const CAMERA_PRESETS: Record<CameraPresetConfig['id'], CameraPresetConfig> = {
  hero: {
    id: 'hero',
    label: 'Hero View',
    position: { x: 8.1, y: 5.0, z: 9.6 },
    target: { x: 0, y: 1.25, z: 0 },
  },
  territory: {
    id: 'territory',
    label: 'Territory Deck',
    position: { x: 0.4, y: 8.6, z: 5.2 },
    target: { x: 0, y: 0.6, z: 0 },
  },
  core: {
    id: 'core',
    label: 'Core Close-Up',
    position: { x: 3.6, y: 2.8, z: 4.4 },
    target: { x: 0, y: 2.15, z: 0 },
  },
  orbit: {
    id: 'orbit',
    label: 'Module Ring',
    position: { x: -6.8, y: 3.6, z: 7.2 },
    target: { x: 0, y: 1.85, z: 0 },
  },
};

/**
 * Frame-rate-independent exponential damping identical to THREE.MathUtils.damp.
 */
export function dampValue(current: number, target: number, lambda: number, dt: number): number {
  const safeDt = Math.max(0, Math.min(dt, 0.25));
  return current + (target - current) * (1 - Math.exp(-lambda * safeDt));
}

/**
 * Computes orbital position for each of the 7 GrowthOS module satellites,
 * expanding smoothly outward and upward as `explodeFactor` goes from 0 to 1.
 */
export function computeSatellitePosition(
  index: number,
  total: number,
  explodeFactor: number,
  phaseRadians = 0,
): Vec3Tuple {
  const clampedExplode = Math.max(0, Math.min(1, explodeFactor));
  const safeTotal = Math.max(1, total);
  const angle = -Math.PI / 2 + (index * Math.PI * 2) / safeTotal + phaseRadians;
  const baseRadius = 3.55;
  const radius = baseRadius + clampedExplode * 1.45;
  const baseY = 2.05 + Math.sin(index * 1.35) * 0.28;
  const y = baseY + clampedExplode * (0.65 + (index % 2) * 0.35);

  return {
    x: Math.cos(angle) * radius,
    y,
    z: Math.sin(angle) * radius,
  };
}

/**
 * Projects an Indian geographic coordinate (lat 8..36, lng 68..97) onto a local
 * 3D territory disc of radius `discRadius` centered at (0, 0).
 */
export function projectIndiaGeoToDisc(
  lat: number,
  lng: number,
  discRadius = 2.4,
): { x: number; z: number } {
  const minLat = 8.0;
  const maxLat = 36.0;
  const minLng = 68.0;
  const maxLng = 97.0;

  const normX = ((lng - minLng) / (maxLng - minLng)) * 2 - 1;
  const normZ = -(((lat - minLat) / (maxLat - minLat)) * 2 - 1);

  // Keep points safely inside the circular bezel radius
  const radialScale = discRadius * 0.82;
  let x = normX * radialScale;
  let z = normZ * radialScale;
  const dist = Math.hypot(x, z);
  const maxAllowed = discRadius * 0.88;
  if (dist > maxAllowed && dist > 0) {
    const k = maxAllowed / dist;
    x *= k;
    z *= k;
  }

  return { x, z };
}

/**
 * Computes an objective commercial readiness score (0-100) from real Google Places
 * response attributes (rating, review volume, operational status).
 */
export function computePlaceFitScore(input: {
  rating?: number | null;
  userRatingCount?: number | null;
  businessStatus?: string | null;
}): { score: number; tier: 'Hot' | 'Warm' | 'Nurture' } {
  let score = 45;

  if (input.businessStatus === 'OPERATIONAL') {
    score += 15;
  } else if (input.businessStatus === 'CLOSED_TEMPORARILY') {
    score -= 10;
  } else if (input.businessStatus === 'CLOSED_PERMANENTLY') {
    score -= 30;
  }

  if (typeof input.rating === 'number' && Number.isFinite(input.rating)) {
    const clampedRating = Math.max(0, Math.min(5, input.rating));
    score += Math.round((clampedRating / 5) * 20);
  }

  if (typeof input.userRatingCount === 'number' && input.userRatingCount > 0) {
    // Logarithmic boost capped at +20 for high-footfall merchants
    const volumeBoost = Math.min(20, Math.round(Math.log10(input.userRatingCount + 1) * 7.5));
    score += volumeBoost;
  }

  const bounded = Math.max(10, Math.min(99, score));
  const tier: 'Hot' | 'Warm' | 'Nurture' =
    bounded >= 82 ? 'Hot' : bounded >= 65 ? 'Warm' : 'Nurture';

  return { score: bounded, tier };
}

/**
 * Adds a discovered place into the WhatsApp CRM outreach queue without duplicates.
 */
export function addLeadToCrmQueue(
  currentQueue: QueuedCrmLead[],
  lead: PlaceLeadInput,
  nowIso = new Date().toISOString(),
): { queue: QueuedCrmLead[]; added: boolean } {
  if (currentQueue.some((item) => item.placeId === lead.placeId)) {
    return { queue: currentQueue, added: false };
  }

  const { score, tier } = computePlaceFitScore({
    rating: lead.rating,
    userRatingCount: lead.userRatingCount,
    businessStatus: lead.businessStatus,
  });

  const entry: QueuedCrmLead = {
    ...lead,
    fitScore: score,
    priorityTier: tier,
    addedAtIso: nowIso,
  };

  return { queue: [entry, ...currentQueue], added: true };
}

/**
 * Validates demo booking submissions without substituting fallback values.
 */
export function validateDemoBooking(payload: DemoBookingPayload): DemoBookingValidation {
  const errors: Partial<Record<keyof DemoBookingPayload, string>> = {};

  if (!payload.fullName.trim() || payload.fullName.trim().length < 2) {
    errors.fullName = 'Enter your full name (at least 2 characters).';
  }
  if (!payload.companyName.trim() || payload.companyName.trim().length < 2) {
    errors.companyName = 'Enter your company or store name.';
  }

  const digits = payload.whatsappPhone.replace(/\D/g, '');
  if (digits.length < 10 || digits.length > 15) {
    errors.whatsappPhone = 'Enter a valid 10-to-15 digit WhatsApp phone number.';
  }

  if (!payload.city.trim()) {
    errors.city = 'Enter your target city or operating region.';
  }

  return {
    valid: Object.keys(errors).length === 0,
    errors,
  };
}
