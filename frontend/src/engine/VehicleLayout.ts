// Axle and seat positions are in metres. Keep the low-detail footprint when
// replacing a car, even for the tall delivery van and short city hatchback.
import { fleet, type Kind } from './VehicleAssets';

export type CarKind = Exclude<Kind, 'bus' | 'bicycle' | 'motorcycle'>;
export type RailKind = 'cab' | 'coach' | 'power' | 'joint';
export type CloseKind = Kind | RailKind;

export function carLayout(kind: CarKind) {
  const { W, L, H, r } = fleet[kind];
  const van = kind === 'van',
    sport = kind === 'coupe';
  const hatch = van || kind === 'estate' || kind === 'suv' || kind === 'compact';
  const waist = van ? 1.23 : H * (0.91 / 1.44);
  const nose = van ? 2.14 : sport ? 1.25 : 0.2572 * L;
  const rear = hatch ? 0.5 * L - 0.205 : 0.38 * L;
  const roofStart = -rear + (van ? 0.04 : hatch ? (kind === 'compact' ? 0.31 : 0.18) : sport ? 0.96 : 0.704);
  const roofEnd = nose - (van ? 0.47 : sport ? 0.89 : kind === 'compact' ? 0.53 : 0.696);
  const scale = sport ? 0.84 : van ? 1.04 : kind === 'suv' ? 1 : 0.925;
  const hip = van ? 1.025 : H - 0.107 - 0.882 * scale;
  const front = nose - (van ? 0.86 : sport ? 0.965 : kind === 'compact' ? 0.67 : 0.78);
  const row = front - (kind === 'compact' ? 0.79 : 0.98);
  return {
    W,
    L,
    H,
    r,
    van,
    sport,
    hatch,
    waist,
    nose,
    rear,
    roofStart,
    roofEnd,
    scale,
    hip,
    front,
    row,
    offset: W * 0.212,
  };
}
