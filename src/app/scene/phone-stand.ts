import { CylinderGeometry, Group, LatheGeometry, Mesh, MeshPhysicalMaterial, MeshStandardMaterial, QuadraticBezierCurve3, TubeGeometry, Vector3 } from 'three';
import { IPHONE } from './iphone';
import { slab, smoothProfile } from './shapes';
import { brushedMetal } from './textures';

/** Lean back from vertical, and the height of the phone's bottom edge above the desk (metres). */
const RECLINE = (17 * Math.PI) / 180;
const LEDGE_HEIGHT = 0.03;
const BASE_RADIUS = 0.043;
const PLATE_T = 0.0042;

/**
 * Machined aluminium desk stand: weighted disc, curved neck, hinge barrel and a slim back plate with two
 * padded prongs. `cradle` uses the phone's own local frame (back on y = 0, screen +y, top -z), so a phone
 * added to it touches the plate with its back and the prongs with its bottom edge.
 */
export function buildPhoneStand(): { group: Group; cradle: Group } {
  const brushed = brushedMetal();
  const metal = (name: string, u: number, v: number) => {
    const map = brushed.clone();
    map.repeat.set(u, v);
    map.needsUpdate = true;
    return new MeshPhysicalMaterial({
      name, color: 0x8f9297, metalness: 1, roughness: 0.4, roughnessMap: map, clearcoat: 0.06, clearcoatRoughness: 0.5, envMapIntensity: 1,
    });
  };
  const turned = metal('stand-aluminium-turned', 1, 1.6); // lathe UVs: fine concentric tool marks
  const milled = metal('stand-aluminium-milled', 12, 12); // metre UVs: straight brushing
  const rubber = new MeshStandardMaterial({ name: 'stand-silicone', color: 0x17181a, roughness: 0.85 });

  const group = new Group();
  group.name = 'phone-stand';
  const add = (parent: Group, mesh: Mesh) => {
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    parent.add(mesh);
    return mesh;
  };

  // Weighted base on a thin rubber foot, with an eased, polished rim.
  const foot = add(group, new Mesh(new CylinderGeometry(BASE_RADIUS - 0.002, BASE_RADIUS - 0.002, 0.0008, 96), rubber));
  foot.position.y = 0.0004;
  const R = BASE_RADIUS;
  add(group, new Mesh(
    new LatheGeometry(smoothProfile([[R - 0.0016, 0.0008], [R - 0.0003, 0.0014], [R, 0.003], [R, 0.0056], [R - 0.0004, 0.0068], [R - 0.0016, 0.0077], [R - 0.004, 0.008], [0.02, 0.0081], [0.0001, 0.0081]], 40), 96),
    turned,
  )).name = 'stand-base';

  // Cradle: the phone's centre sits over the base so the assembly balances.
  const cradle = new Group();
  cradle.name = 'stand-cradle';
  cradle.rotation.x = Math.PI / 2 - RECLINE;
  cradle.position.set(0, LEDGE_HEIGHT + Math.cos(RECLINE) * (IPHONE.height / 2), 0.004);
  group.add(cradle);

  const bottom = IPHONE.height / 2;
  const plateLen = 0.072;
  const plate = add(cradle, new Mesh(slab(0.05, plateLen, PLATE_T, 0.009, 0.0011).rotateX(-Math.PI / 2), milled));
  plate.name = 'stand-plate';
  plate.position.set(0, -PLATE_T / 2 - 0.0002, bottom + 0.0042 - plateLen / 2);

  // Two prongs carry the bottom edge and leave the USB-C port free; each has a silicone pad under the phone.
  const reach = IPHONE.thickness + 0.0026; // from the plate past the front glass
  for (const side of [-1, 1]) {
    const x = side * 0.0165;
    const shelf = add(cradle, new Mesh(slab(0.0105, reach + PLATE_T, 0.0034, 0.0016, 0.0009).rotateX(Math.PI), milled));
    shelf.position.set(x, (reach - PLATE_T) / 2, bottom + 0.0008 + 0.0017);
    const lip = add(cradle, new Mesh(slab(0.0105, 0.0058, 0.0022, 0.0016, 0.0008).rotateX(-Math.PI / 2), milled));
    lip.position.set(x, reach - 0.0011, bottom + 0.0042 - 0.0029);
    const pad = add(cradle, new Mesh(slab(0.0085, IPHONE.thickness - 0.001, 0.0009, 0.0012, 0.0002), rubber));
    pad.position.set(x, IPHONE.thickness / 2, bottom + 0.00045);
  }

  // Hinge barrel on the plate's back, and one continuous neck from the base into it.
  group.updateMatrixWorld(true);
  const hinge = cradle.localToWorld(new Vector3(0, -PLATE_T - 0.0046, bottom - 0.036));
  const barrel = add(group, new Mesh(
    new LatheGeometry(smoothProfile([[0.0001, -0.0135], [0.0042, -0.0135], [0.0051, -0.0131], [0.0055, -0.0122], [0.0055, 0], [0.0055, 0.0122], [0.0051, 0.0131], [0.0042, 0.0135], [0.0001, 0.0135]], 32), 32).rotateZ(Math.PI / 2),
    turned,
  ));
  barrel.name = 'stand-hinge';
  barrel.position.copy(hinge);
  const root = new Vector3(0, 0.0075, -0.016);
  const neck = add(group, new Mesh(new TubeGeometry(new QuadraticBezierCurve3(root, new Vector3(0, hinge.y * 0.62, -0.021), hinge), 24, 0.0046, 24, false), milled));
  neck.name = 'stand-neck';
  // Collar where the neck enters the base.
  const collar = add(group, new Mesh(new LatheGeometry(smoothProfile([[0.0076, 0], [0.0076, 0.0012], [0.0068, 0.0022], [0.0054, 0.0027], [0.0044, 0.0028]], 20), 64), turned));
  collar.position.set(root.x, 0.008, root.z);
  return { group, cradle };
}
