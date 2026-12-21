import { BufferGeometry, DirectionalLight, InstancedMesh, Material, Mesh, Object3D, Texture } from 'three';

const TEXTURE_KEYS = ['map', 'normalMap', 'roughnessMap', 'metalnessMap', 'aoMap', 'emissiveMap', 'alphaMap'] as const;

/** Releases GPU resources of an object tree exactly once (shared resources are de-duplicated). */
export function disposeTree(root: Object3D): void {
  const geometries = new Set<BufferGeometry>();
  const materials = new Set<Material>();
  const textures = new Set<Texture>();
  root.traverse((obj) => {
    if (obj instanceof Mesh || obj instanceof InstancedMesh) {
      geometries.add(obj.geometry);
      const mats = Array.isArray(obj.material) ? obj.material : [obj.material];
      for (const m of mats) {
        materials.add(m);
        for (const key of TEXTURE_KEYS) {
          const t = (m as unknown as Record<string, unknown>)[key];
          if (t instanceof Texture) textures.add(t);
        }
      }
      if (obj instanceof InstancedMesh) obj.dispose();
    }
    if (obj instanceof DirectionalLight) obj.shadow.map?.dispose();
  });
  geometries.forEach((g) => g.dispose());
  materials.forEach((m) => m.dispose());
  textures.forEach((t) => t.dispose());
}
