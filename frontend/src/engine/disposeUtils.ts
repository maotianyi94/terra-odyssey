import * as T from 'three';

const TEX_SLOTS = [
  'map',
  'normalMap',
  'roughnessMap',
  'metalnessMap',
  'emissiveMap',
  'aoMap',
  'alphaMap',
  'bumpMap',
  'envMap',
] as const;

/**
 * Safely traverses a Three.js Object3D subtree and disposes all geometries, materials,
 * owned material textures, InstancedMesh buffers, and SkinnedMesh skeletons.
 * Pass `excludeTextures` to preserve module-cached shared textures.
 */
export function disposeObjectTree(
  root: T.Object3D,
  excludeTextures?: ReadonlySet<T.Texture>
): void {
  const geos = new Set<T.BufferGeometry>();
  const mats = new Set<T.Material>();
  const texs = new Set<T.Texture>();
  const skeletons = new Set<T.Skeleton>();

  root.traverse((obj) => {
    if (obj instanceof T.SkinnedMesh && obj.skeleton) {
      skeletons.add(obj.skeleton);
    }
    if (obj instanceof T.InstancedMesh) {
      obj.dispose();
    }
    if (obj instanceof T.Mesh || obj instanceof T.Points || obj instanceof T.Line) {
      if (obj.geometry) geos.add(obj.geometry);
      const list = Array.isArray(obj.material) ? obj.material : [obj.material];
      for (const m of list) {
        if (!m) continue;
        mats.add(m);
        const rec = m as unknown as Record<string, unknown>;
        for (const slot of TEX_SLOTS) {
          const val = rec[slot];
          if (val instanceof T.Texture && (!excludeTextures || !excludeTextures.has(val))) {
            texs.add(val);
          }
        }
      }
    }
  });

  for (const s of skeletons) s.dispose();
  for (const t of texs) t.dispose();
  for (const m of mats) m.dispose();
  for (const g of geos) g.dispose();
}
