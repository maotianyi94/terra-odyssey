import * as T from 'three';
import type { SeasonId } from '../types';
import type { WorldSeat } from './WorldArchitectures';
import { buildArcDeTriomphe } from './ArcDeTriomphe';
import { buildEiffelTower } from './EiffelTower';
import { buildParisSquares } from './ParisSquares';
import { buildParisFlora } from './ParisFlora';
import { buildParisLandmarks } from './ParisLandmarks';
import { buildParisEast } from './ParisEast';
import { buildParisHorizon } from './ParisHorizon';
import { buildParisPanorama } from './ParisPanorama';
import { buildParisStreetLife } from './ParisStreetLife';

// Async lazy-loaded chunk containing all heavy Paris exterior 3D monument geometry builders.
// Keeps the initial index.js bundle lean while loading seamlessly as the player steps outside
// or teleports to any Parisian landmark.

export interface BuiltParisSkylineBundle {
  seats: WorldSeat[];
  update(x: number, z: number, economy?: boolean): void;
  tick(elapsed: number): void;
  setNight(night: number): void;
  applySeason(season: SeasonId): void;
}

export function buildParisSkylineBundle(
  city: T.Group,
  mineral: T.Texture,
  initialNight: number,
  initialSeason: SeasonId
): BuiltParisSkylineBundle {
  const horizon = buildParisHorizon(city);
  horizon.setNight(initialNight);

  const panorama = buildParisPanorama(city, mineral);
  panorama.setNight(initialNight);

  const arc = buildArcDeTriomphe(city, mineral);
  arc.setNight?.(initialNight);
  const eiffel = buildEiffelTower(city, mineral);
  eiffel.setNight(initialNight);

  const squares = buildParisSquares(city, mineral);
  const streetLife = buildParisStreetLife(city);
  streetLife.setNight(initialNight);

  const flora = buildParisFlora(city);
  flora.applySeason(initialSeason);

  const landmarks = buildParisLandmarks(city, mineral);
  landmarks.setNight(initialNight);

  const eastParis = buildParisEast(city, mineral);
  eastParis.setNight(initialNight);

  return {
    seats: [...squares.seats, ...streetLife.seats],
    update(x: number, z: number, economy = false) {
      arc.update(x, z);
      streetLife.update(x, z, economy);
    },
    tick(elapsed: number) {
      arc.tick(elapsed);
      eiffel.tick(elapsed);
      panorama.tick(elapsed);
      squares.tick(elapsed);
      flora.tick(elapsed);
      eastParis.tick(elapsed);
    },
    setNight(night: number) {
      horizon.setNight(night);
      panorama.setNight(night);
      arc.setNight?.(night);
      eiffel.setNight(night);
      streetLife.setNight(night);
      landmarks.setNight(night);
      eastParis.setNight(night);
    },
    applySeason(season: SeasonId) {
      flora.applySeason(season);
    },
  };
}
