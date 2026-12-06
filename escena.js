/* Escena 3D de la portada: vehículos modelados por código (sin fotos ni modelos de terceros).
   Todos miran hacia +x. Unidades: metros. */
import * as THREE from "three";
import { RoundedBoxGeometry } from "three/addons/geometries/RoundedBoxGeometry.js";
import { RoomEnvironment } from "three/addons/environments/RoomEnvironment.js";
import { toCreasedNormals } from "three/addons/utils/BufferGeometryUtils.js";

const { lerp, clamp, smoothstep, damp } = THREE.MathUtils;
const V = (x, y, z) => new THREE.Vector3(x, y, z);

/* ---------- materiales ---------- */
const M = {
  blanco: new THREE.MeshPhysicalMaterial({ color: 0xe6e4de, roughness: .36, clearcoat: .7, clearcoatRoughness: .25 }),
  negro: new THREE.MeshPhysicalMaterial({ color: 0x141518, roughness: .34, clearcoat: 1, clearcoatRoughness: .16 }),
  mate: new THREE.MeshStandardMaterial({ color: 0x1d1e22, roughness: .75 }),
  vidrio: new THREE.MeshPhysicalMaterial({ color: 0x20262e, roughness: .08, clearcoat: 1, clearcoatRoughness: .04, metalness: .25 }),
  llanta: new THREE.MeshStandardMaterial({ color: 0x18191b, roughness: .9 }),
  aro: new THREE.MeshStandardMaterial({ color: 0xd5d7da, roughness: .32, metalness: .75 }),
  disco: new THREE.MeshStandardMaterial({ color: 0x8d9198, roughness: .4, metalness: .8 }),
  faro: new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: .2, emissive: 0xfff3cf, emissiveIntensity: .25 }),
  stop: new THREE.MeshStandardMaterial({ color: 0xc81e1e, roughness: .3, emissive: 0xff1a1a, emissiveIntensity: .15 }),
  ambar: new THREE.MeshStandardMaterial({ color: 0xff9a1f, roughness: .3, emissive: 0xff8a00, emissiveIntensity: .25 })
};

/* ---------- geometría ---------- */
// Silueta lateral con esquinas redondeadas. Punto: [x, y, radio]. Arco de rueda: { c:[x, y], r }
function silueta(pts) {
  const s = new THREE.Shape(), n = pts.length; let y0 = pts[0][1], ini = false;
  const ir = (x, y) => { ini ? s.lineTo(x, y) : s.moveTo(x, y); ini = true; };
  const vec = i => { let k = i; const d = i > 0 ? 1 : 1; while (!Array.isArray(pts[(k + n) % n])) k += d; return pts[(k + n) % n]; };
  for (let i = 0; i < n; i++) {
    const p = pts[i];
    if (!Array.isArray(p)) {
      if (y0 < p.c[1]) { ir(p.c[0] - p.r, y0); s.lineTo(p.c[0] - p.r, p.c[1]); s.absarc(p.c[0], p.c[1], p.r, Math.PI, 0, true); s.lineTo(p.c[0] + p.r, y0); continue; }
      const a = Math.asin(clamp((y0 - p.c[1]) / p.r, -1, 1));
      ir(p.c[0] - p.r * Math.cos(a), y0); s.absarc(p.c[0], p.c[1], p.r, Math.PI - a, a, true); continue;
    }
    let j = i - 1; while (!Array.isArray(pts[(j + n) % n])) j--;
    const A = pts[(j + n) % n], B = vec(i + 1), r = p[2] || 0;
    const da = Math.hypot(A[0] - p[0], A[1] - p[1]), db = Math.hypot(B[0] - p[0], B[1] - p[1]);
    const ra = Math.min(r, da * .48), rb = Math.min(r, db * .48);
    ir(p[0] + (A[0] - p[0]) / da * ra, p[1] + (A[1] - p[1]) / da * ra);
    s.quadraticCurveTo(p[0], p[1], p[0] + (B[0] - p[0]) / db * rb, p[1] + (B[1] - p[1]) / db * rb);
  }
  s.closePath(); return s;
}
// Extruye la silueta a lo ancho; "cierra" estrecha la parte de arriba (como una cabina real)
function cuerpo(pts, ancho, mat, { bisel = .06, cierra = null, z = 0 } = {}) {
  const g0 = new THREE.ExtrudeGeometry(silueta(pts), { depth: ancho - bisel * 2, bevelEnabled: bisel > 0, bevelSize: bisel, bevelThickness: bisel, bevelOffset: -bisel, bevelSegments: 5, curveSegments: 18 });
  g0.translate(0, 0, -(ancho - bisel * 2) / 2);
  if (cierra) { const p = g0.attributes.position; for (let i = 0; i < p.count; i++) p.setZ(i, p.getZ(i) * lerp(1, cierra[2], clamp((p.getY(i) - cierra[0]) / (cierra[1] - cierra[0]), 0, 1))); }
  const m = new THREE.Mesh(toCreasedNormals(g0, .55), mat); m.position.z = z; m.castShadow = m.receiveShadow = true; return m;
}
function caja(l, h, w, x, y, z, mat, r = .04) {
  const m = new THREE.Mesh(new RoundedBoxGeometry(l, h, w, 4, Math.min(r, l / 2.01, h / 2.01, w / 2.01)), mat);
  m.position.set(x, y, z); m.castShadow = m.receiveShadow = true; return m;
}
function rueda(r, w, pesada) {
  const g = new THREE.Group(), gira = new THREE.Group();
  const b = r * .13, perfil = [[r * .6, -w / 2], [r - b, -w / 2], [r, -w / 2 + b], [r, w / 2 - b], [r - b, w / 2], [r * .6, w / 2]].map(p => new THREE.Vector2(p[0], p[1]));
  const ll = new THREE.Mesh(new THREE.LatheGeometry(perfil, 48), M.llanta); ll.rotation.x = Math.PI / 2; ll.castShadow = true; gira.add(ll);
  for (const s of [1, -1]) {
    const d = new THREE.Mesh(new THREE.CylinderGeometry(r * .62, r * .62, .02, 40), M.disco); d.rotation.x = Math.PI / 2; d.position.z = s * w * .2; gira.add(d);
    const aro = new THREE.Mesh(new THREE.TorusGeometry(r * .6, r * .045, 10, 48), M.aro); aro.position.z = s * w * .44; gira.add(aro);
    const n = pesada ? 8 : 5;
    for (let i = 0; i < n; i++) {
      const a = i / n * Math.PI * 2;
      if (pesada) { const t = new THREE.Mesh(new THREE.CylinderGeometry(r * .05, r * .05, .05, 10), M.aro); t.rotation.x = Math.PI / 2; t.position.set(Math.cos(a) * r * .3, Math.sin(a) * r * .3, s * w * .4); gira.add(t); }
      else { const t = new THREE.Mesh(new RoundedBoxGeometry(r * .56, r * .17, .035, 3, .015), M.aro); t.position.set(Math.cos(a) * r * .33, Math.sin(a) * r * .33, s * w * .42); t.rotation.z = a; gira.add(t); }
    }
    const c = new THREE.Mesh(new THREE.CylinderGeometry(r * (pesada ? .2 : .13), r * (pesada ? .24 : .15), pesada ? .12 : .05, 24), M.aro); c.rotation.x = Math.PI / 2 * s; c.position.z = s * w * .42; gira.add(c);
    if (pesada) { const p = new THREE.Mesh(new THREE.RingGeometry(r * .24, r * .58, 40), M.aro); p.position.z = s * w * .36; if (s < 0) p.rotation.y = Math.PI; gira.add(p); }
  }
  g.add(gira); g.userData = { gira, r }; return g;
}
let texLogo;
function calcomania(d, x, y, z, frente = 1) {
  const m = new THREE.Mesh(new THREE.CircleGeometry(d / 2, 64), new THREE.MeshStandardMaterial({ map: texLogo, transparent: true, roughness: .5, polygonOffset: true, polygonOffsetFactor: -2 }));
  m.position.set(x, y, z); if (frente < 0) m.rotation.y = Math.PI; return m;
}
function ejes(g, lista, ancho, r, w, pesada) {
  const fr = lista[0], at = lista[lista.length - 1]; g.add(caja(fr - at + r * 1.9, r * 1.85, ancho - w * 2.3, (fr + at) / 2, r * 1.425, 0, M.mate, .03));
  g.userData.ruedas = []; g.userData.dir = [];
  lista.forEach((x, i) => [1, -1].forEach(s => {
    const q = rueda(r, w, pesada); q.position.set(x, r, s * (ancho / 2 - w / 2)); g.add(q); g.userData.ruedas.push(q); if (i === 0) g.userData.dir.push(q);
  }));
}

/* ---------- vehículos ---------- */
function cabinaCamion(g, mat) {
  const c = new THREE.Group();
  c.add(cuerpo([[2.12, .62, .1], { c: [3.02, .52], r: .68 }, [4.1, .62, .12], [4.16, 1.6, .2], [3.92, 2.86, .32], [2.12, 2.94, .16]], 2.4, mat, { bisel: .11, cierra: [1.7, 3, .95] }));
  c.add(cuerpo([[4.02, 1.66, .06], [4.2, 1.66, .05], [3.985, 2.66, .08], [3.82, 2.66, .06]], 2.12, M.vidrio, { bisel: .03, cierra: [1.7, 3, .95] }));
  c.add(cuerpo([[2.85, 1.62, .1], [3.86, 1.62, .1], [3.7, 2.52, .16], [2.85, 2.52, .12]], 2.43, M.vidrio, { bisel: .02, cierra: [1.7, 3, .95] }));
  c.add(caja(.1, .62, 1.5, 4.12, 1.2, 0, M.mate, .05));
  for (let i = 0; i < 3; i++) c.add(caja(.05, .05, 1.36, 4.18, 1.02 + i * .17, 0, M.aro, .02));
  c.add(caja(.3, .36, 2.42, 4.1, .6, 0, M.mate, .1));
  for (const s of [1, -1]) {
    c.add(caja(.12, .2, .46, 4.2, .66, s * .88, M.faro, .05)); c.add(caja(.08, .07, .3, 4.17, 1.5, s * .9, M.ambar, .03));
    c.add(caja(.1, .56, .24, 3.98, 2.12, s * 1.42, M.mate, .05)); c.add(caja(.05, .05, .3, 3.96, 2.36, s * 1.27, M.mate, .02));
    c.add(caja(.3, .035, .05, 2.98, 1.5, s * 1.2, M.aro, .015)); c.add(caja(.42, .1, .2, 2.28, .5, s * 1.05, M.mate, .04));
  }
  for (const z of [-.7, 0, .7]) c.add(caja(.14, .06, .16, 3.72, 2.93, z, M.ambar, .025));
  g.add(c);
}
const HACER = {
  camion() {
    const g = new THREE.Group(); cabinaCamion(g, M.negro);
    g.add(caja(6.1, .24, .95, -1, .86, 0, M.mate, .04));
    g.add(caja(5.85, 2.62, 2.5, -1.02, 2.42, 0, M.blanco, .07));
    for (const s of [1, -1]) {
      g.add(caja(5.85, .07, .05, -1.02, 1.16, s * 1.24, M.mate, .02)); g.add(caja(5.85, .05, .05, -1.02, 3.7, s * 1.24, M.aro, .02));
      g.add(caja(1.35, .5, .5, .95, .74, s * .95, M.aro, .2)); g.add(calcomania(1.95, -1.02, 2.42, s * 1.256, s));
      g.add(caja(.07, .16, .34, -3.98, .98, s * .95, M.stop, .03));
    }
    g.add(caja(.12, .14, 2.3, -3.9, .62, 0, M.mate, .03));
    ejes(g, [3.02, -1.75, -2.9], 2.42, .52, .36, true);
    return pon(g, { l: 8.4, h: 3.75, w: 2.5, faros: [4.28, .66, .88], escape: [-3.95, .5, .8], marco: 1 });
  },
  plataforma() {
    const g = new THREE.Group(); cabinaCamion(g, M.negro);
    g.add(caja(6.6, .24, .95, -1.2, .86, 0, M.mate, .04)); g.add(caja(6.5, .18, 2.5, -1.3, 1.16, 0, M.blanco, .05)); g.add(caja(.12, 1.25, 2.4, 1.88, 1.85, 0, M.mate, .04));
    for (const s of [1, -1]) { g.add(caja(1.35, .5, .5, .95, .68, s * .95, M.aro, .2)); for (let i = 0; i < 6; i++) g.add(caja(.1, .1, .05, -4.1 + i * 1.1, 1.14, s * 1.26, M.ambar, .02)); }
    ejes(g, [3.02, -1.95, -3.1], 2.42, .52, .36, true);
    return pon(g, { l: 8.8, h: 2.95, w: 2.5, faros: [4.28, .66, .88], escape: [-4.4, .5, .8], marco: 1 });
  },
  bus() {
    const g = new THREE.Group(), a = [[-4.75, .42, .12], { c: [-2.7, .5], r: .64 }, { c: [3.05, .5], r: .64 }, [4.7, .42, .16], [4.86, 1.25, .3], [4.52, 3.28, .42], [-4.65, 3.32, .28], [-4.85, 1.2, .2]];
    g.add(cuerpo(a, 2.5, M.blanco, { bisel: .13, cierra: [1.8, 3.4, .95] }));
    g.add(cuerpo([[-4.45, 1.72, .16], [4.16, 1.72, .12], [4.0, 2.82, .2], [-4.45, 2.82, .2]], 2.53, M.vidrio, { bisel: .02, cierra: [1.8, 3.4, .95] }));
    g.add(cuerpo([[4.6, 1.3, .06], [4.885, 1.3, .06], [4.62, 2.96, .1], [4.4, 2.96, .06]], 2.2, M.vidrio, { bisel: .04, cierra: [1.8, 3.4, .95] }));
    g.add(caja(3.2, .2, 1.5, -.6, 3.38, 0, M.blanco, .09)); g.add(caja(.14, .28, 2.3, 4.76, .56, 0, M.mate, .06));
    for (const s of [1, -1]) {
      for (let i = 0; i < 5; i++) g.add(caja(.07, 1.12, .02, -3 + i * 1.5, 2.27, s * 1.235, M.mate, .005));
      g.add(caja(.14, .2, .42, 4.8, .92, s * .86, M.faro, .07)); g.add(caja(.12, .52, .2, 4.86, 2.3, s * 1.34, M.mate, .05)); g.add(caja(.3, .05, .05, 4.66, 2.6, s * 1.25, M.mate, .02));
      g.add(caja(.08, .5, .22, -4.82, 1.3, s * .98, M.stop, .04)); g.add(calcomania(.98, .25, 1.12, s * 1.256, s));
    }
    ejes(g, [3.05, -2.7], 2.44, .5, .34, true);
    return pon(g, { l: 9.75, h: 3.45, w: 2.5, faros: [4.88, .92, .86], escape: [-4.8, .42, .7], marco: 1.08 });
  },
  camioneta() {
    const g = new THREE.Group();
    g.add(cuerpo([[-2.62, .46, .08], { c: [-1.62, .4], r: .5 }, { c: [1.66, .4], r: .5 }, [2.56, .44, .12], [2.66, .9, .14], [2.5, 1.12, .16], [1.12, 1.2, .16], [-2.64, 1.16, .07]], 1.9, M.negro, { bisel: .09 }));
    g.add(cuerpo([[-.92, 1.1, .05], [1.42, 1.1, .08], [.5, 1.8, .22], [-.74, 1.82, .16]], 1.78, M.negro, { bisel: .07, cierra: [1.1, 1.85, .82] }));
    g.add(cuerpo([[-.76, 1.2, .05], [.1, 1.2, .04], [.1, 1.7, .05], [-.64, 1.7, .09]], 1.8, M.vidrio, { bisel: .015, cierra: [1.1, 1.85, .82] }));
    g.add(cuerpo([[.18, 1.2, .04], [1.13, 1.2, .06], [.46, 1.7, .1], [.18, 1.7, .05]], 1.8, M.vidrio, { bisel: .015, cierra: [1.1, 1.85, .82] }));
    g.add(cuerpo([[1.22, 1.16, .02], [1.4, 1.16, .02], [.6, 1.765, .03], [.46, 1.74, .02]], 1.58, M.vidrio, { bisel: .02, cierra: [1.1, 1.85, .84] }));
    g.add(caja(1.5, .03, 1.5, -1.75, 1.155, 0, M.mate, .01)); g.add(caja(.1, .34, 1.1, 2.62, .88, 0, M.mate, .05)); g.add(caja(.04, .05, 1.0, 2.675, .9, 0, M.aro, .02)); g.add(caja(.22, .2, 1.86, 2.58, .5, 0, M.mate, .07));
    for (const s of [1, -1]) {
      g.add(caja(.14, .18, .34, 2.58, .95, s * .74, M.faro, .05)); g.add(caja(.07, .4, .13, -2.63, .92, s * .84, M.stop, .03)); g.add(caja(.16, .16, .2, .98, 1.28, s * .99, M.negro, .05));
      g.add(caja(.2, .03, .03, -.42, 1.06, s * .95, M.aro, .012)); g.add(caja(.2, .03, .03, .48, 1.06, s * .95, M.aro, .012)); g.add(caja(1.9, .06, .16, .05, .4, s * .92, M.mate, .03));
    }
    g.add(new THREE.Mesh(new THREE.TorusGeometry(.4, .035, 10, 24, Math.PI), M.aro).translateX(-1.06).translateY(1.2).rotateY(Math.PI / 2).translateZ(0));
    ejes(g, [1.66, -1.62], 1.88, .41, .27);
    return pon(g, { l: 5.35, h: 1.85, w: 1.95, faros: [2.68, .95, .74], escape: [-2.6, .36, .55], marco: .9 });
  },
  auto(taxi) {
    const g = new THREE.Group(), C = M.blanco;
    g.add(cuerpo([[-2.12, .28, .1], { c: [-1.32, .34], r: .41 }, { c: [1.36, .34], r: .41 }, [2.1, .26, .12], [2.22, .62, .2], [1.98, .84, .26], [.98, .98, .3], [-1.5, 1.02, .24], [-2.14, .96, .2], [-2.22, .6, .16]], 1.78, C, { bisel: .05, cierra: [.6, 1.1, .95] }));
    g.add(cuerpo([[-1.92, .92, .1], [1.22, .92, .1], [.26, 1.46, .34], [-1.02, 1.47, .34]], 1.6, C, { bisel: .08, cierra: [.95, 1.5, .78] }));
    g.add(cuerpo([[-1.36, 1.02, .05], [-.32, 1.02, .04], [-.32, 1.385, .05], [-.92, 1.385, .14]], 1.62, M.vidrio, { bisel: .015, cierra: [.95, 1.5, .78] }));
    g.add(cuerpo([[-.24, 1.02, .04], [.88, 1.02, .06], [.22, 1.385, .12], [-.24, 1.385, .05]], 1.62, M.vidrio, { bisel: .015, cierra: [.95, 1.5, .78] }));
    g.add(cuerpo([[1.0, .99, .02], [1.16, .99, .02], [.36, 1.44, .03], [.24, 1.41, .02]], 1.38, M.vidrio, { bisel: .02, cierra: [.95, 1.5, .8] }));
    g.add(cuerpo([[-1.82, .99, .02], [-1.7, .99, .02], [-1.0, 1.42, .02], [-1.1, 1.44, .02]], 1.34, M.vidrio, { bisel: .015, cierra: [.95, 1.5, .8] }));
    g.add(caja(.1, .16, 1.0, 2.15, .42, 0, M.mate, .05));
    for (const s of [1, -1]) {
      const f = caja(.26, .12, .36, 2.06, .7, s * .64, M.faro, .05); f.rotation.y = -s * .35; g.add(f);
      const t = caja(.12, .14, .4, -2.14, .8, s * .62, M.stop, .05); t.rotation.y = -s * .2; g.add(t);
      g.add(caja(.14, .11, .18, .84, 1.08, s * .9, taxi ? M.mate : C, .04)); g.add(caja(.17, .025, .025, -.52, .86, s * .885, M.aro, .01)); g.add(caja(.17, .025, .025, .4, .86, s * .885, M.aro, .01));
      if (taxi) for (let i = 0; i < 20; i++) for (let k = 0; k < 2; k++) if ((i + k) % 2) g.add(caja(.085, .07, .008, -.82 + i * .085, .6 + k * .07, s * .891, M.negro, .002));
    }
    if (taxi) {
      const cv = document.createElement("canvas"); cv.width = 256; cv.height = 96; const x = cv.getContext("2d"); x.fillStyle = "#141518"; x.fillRect(0, 0, 256, 96); x.fillStyle = "#ffdf1b"; x.font = "900 70px Archivo, Arial"; x.textAlign = "center"; x.textBaseline = "middle"; x.fillText("TAXI", 128, 52);
      const tx = new THREE.CanvasTexture(cv); tx.colorSpace = THREE.SRGBColorSpace; const mt = new THREE.MeshStandardMaterial({ map: tx, roughness: .4 });
      g.add(caja(.2, .2, .62, -.3, 1.56, 0, M.negro, .05)); const a = new THREE.Mesh(new THREE.PlaneGeometry(.54, .18), mt); a.rotation.y = Math.PI / 2; a.position.set(-.196, 1.56, 0); g.add(a);
    }
    ejes(g, [1.36, -1.32], 1.74, .345, .22);
    return pon(g, { l: 4.45, h: taxi ? 1.66 : 1.48, w: 1.8, faros: [2.2, .7, .64], escape: [-2.16, .28, .5], marco: .86 });
  },
  taxi() { return HACER.auto(true); }
};
function pon(g, d) { Object.assign(g.userData, d); const k = d.h > 2.5 ? 1 : .6, t = new THREE.Mesh(new THREE.CylinderGeometry(.07 * k, .07 * k, .5 * k, 20), M.aro); t.rotation.z = Math.PI / 2; t.position.set(d.escape[0] + .12, d.escape[1], d.escape[2]); g.add(t); return g; }

/* ---------- escena ---------- */
export async function crearEscena(canvas, { logo, quieto = false }) {
  const R = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true, powerPreference: "high-performance" });
  R.toneMapping = THREE.NeutralToneMapping; R.toneMappingExposure = 1.02; R.shadowMap.enabled = true; R.shadowMap.type = THREE.PCFSoftShadowMap;
  texLogo = await new THREE.TextureLoader().loadAsync(logo); texLogo.colorSpace = THREE.SRGBColorSpace; texLogo.anisotropy = 8;
  const S = new THREE.Scene(), cam = new THREE.PerspectiveCamera(22, 1, .5, 120);
  const pm = new THREE.PMREMGenerator(R); S.environment = pm.fromScene(new RoomEnvironment(), .03).texture; S.environmentIntensity = .62;
  const sol = new THREE.DirectionalLight(0xfffaf0, 2); sol.castShadow = true; sol.shadow.mapSize.set(2048, 2048); sol.shadow.radius = 7; sol.shadow.bias = -.0004; sol.shadow.normalBias = .03;
  Object.assign(sol.shadow.camera, { left: -9, right: 9, top: 8, bottom: -5, near: 1, far: 40 }); sol.position.set(-4, 13, 8); const contra = new THREE.DirectionalLight(0xbfd2ff, 0); contra.position.set(-7, 6, -6); S.add(sol, sol.target, contra);
  const sombra = new THREE.Mesh(new THREE.PlaneGeometry(80, 80), new THREE.ShadowMaterial({ color: 0x3d2f00, opacity: .34, depthWrite: false })); sombra.rotation.x = -Math.PI / 2; sombra.receiveShadow = true; S.add(sombra);
  // sombra de contacto suave bajo el vehículo
  const cs = document.createElement("canvas"); cs.width = cs.height = 256; const q = cs.getContext("2d"), gr = q.createRadialGradient(128, 128, 10, 128, 128, 128); gr.addColorStop(0, "rgba(30,22,0,.75)"); gr.addColorStop(.55, "rgba(30,22,0,.42)"); gr.addColorStop(1, "rgba(30,22,0,0)"); q.fillStyle = gr; q.fillRect(0, 0, 256, 256);
  const contacto = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.MeshBasicMaterial({ map: new THREE.CanvasTexture(cs), transparent: true, depthWrite: false })); contacto.rotation.x = -Math.PI / 2; contacto.position.y = .006;
  // haces de luz
  const haz = () => { const g = new THREE.ConeGeometry(1.15, 9, 40, 1, true); g.translate(0, -4.5, 0); g.rotateZ(Math.PI / 2); const c = new THREE.Mesh(g, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, uniforms: { k: { value: 0 } }, vertexShader: "varying float d;varying vec3 n,v;void main(){d=position.x/9.;vec4 p=modelViewMatrix*vec4(position,1.);n=normalMatrix*normal;v=-p.xyz;gl_Position=projectionMatrix*p;}", fragmentShader: "varying float d;varying vec3 n,v;uniform float k;void main(){float e=abs(dot(normalize(n),normalize(v)));gl_FragColor=vec4(1.,.93,.72,pow(max(0.,1.-d),1.8)*pow(e,2.4)*k);}" })); c.rotation.z = -.05; return c; };
  const haces = [haz(), haz()];
  const punto = (c, fin) => { const k = document.createElement("canvas"); k.width = k.height = 128; const x = k.getContext("2d"), g = x.createRadialGradient(64, 64, 0, 64, 64, 64); g.addColorStop(0, `rgba(${c},1)`); g.addColorStop(.45, `rgba(${c},${fin})`); g.addColorStop(1, `rgba(${c},0)`); x.fillStyle = g; x.fillRect(0, 0, 128, 128); return new THREE.CanvasTexture(k); };
  const charco = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.MeshBasicMaterial({ map: punto("255,232,170", .4), transparent: true, opacity: 0, depthWrite: false, toneMapped: false })); charco.rotation.x = -Math.PI / 2; charco.position.y = .01;
  // arco de escaneo
  const arco = new THREE.Group(), mArco = new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0 }), mVelo = new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0, side: THREE.DoubleSide, depthWrite: false });
  const b1 = new THREE.Mesh(new THREE.BoxGeometry(.07, 1, .07), mArco), b2 = b1.clone(), b3 = new THREE.Mesh(new THREE.BoxGeometry(.07, .07, 1), mArco), velo = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), mVelo); velo.rotation.y = Math.PI / 2; arco.add(b1, b2, b3, velo); arco.visible = false; S.add(arco);
  // humo
  const tHumo = punto("255,255,255", .62), humo = [...Array(16)].map((_, i) => { const m = new THREE.Sprite(new THREE.SpriteMaterial({ map: tHumo, transparent: true, depthWrite: false, toneMapped: false })); m.userData.f = i / 16; return m; });

  const cache = {}; let act = null, id = null, sale = null, t0 = 0, noche = 0, paso = 0, pasoV = 0, mx = 0, my = 0, rx = 0, ry = 0, giroBase = 0, gAct = 0, scan = -1, scanOk = null, W = 1, H = 1, vel = 0;
  const pivote = new THREE.Group(); S.add(pivote);
  const traer = k => { if (cache[k]) return cache[k]; const c = new THREE.Group(), g = HACER[k](); c.add(g); c.userData = g.userData; c.userData.g = g; return cache[k] = c; };
  const ENTRA = 1500, easeOut = t => 1 - Math.pow(1 - t, 4);
  function ver(k, sinAnim) {
    if (k === id) return; if (sale) { pivote.remove(sale); sale.position.x = 0; } sale = act; if (sale) sale.userData.x0 = sale.position.x; act = traer(k); id = k; t0 = performance.now() - (sinAnim || quieto ? 1e5 : 0); pivote.add(act); act.add(contacto, charco, ...haces, ...humo);
    const u = act.userData; contacto.scale.set(u.l * 1.16, u.w * 1.75, 1); charco.scale.set(8, u.w * 2, 1); charco.position.x = u.faros[0] + 3.9; haces.forEach((h, i) => h.position.set(u.faros[0], u.faros[1], u.faros[2] * (i ? -1 : 1)));
    act.position.x = sinAnim || quieto ? 0 : -26; pedir();
  }
  const escanear = () => new Promise(ok => { if (quieto || paso > .3) return ok(); scan = 0; scanOk = ok; const u = act.userData, h = u.h + .5, w = u.w + .9; b1.scale.y = b2.scale.y = h; b1.position.set(0, h / 2, w / 2); b2.position.set(0, h / 2, -w / 2); b3.scale.z = w; b3.position.y = h; velo.scale.set(w, h, 1); velo.position.y = h / 2; arco.visible = true; pedir(); });

  // Tomas de cámara: [objetivo, dirección, distancia que abarca, desplazamiento en pantalla x/y]
  function toma(n, u, alto) {
    const r = u.ruedas[0].position;
    if (n <= 0) return { o: V(0, u.h * .46, 0), d: alto ? V(.98, .34, 1) : V(.66, .25, 1), a: alto ? (u.l * .72 + u.w * .72) / u.marco * 1.1 : (u.l * .84 + u.w * .5) / u.marco * 1.3, al: (u.h + u.l * (alto ? .2 : .14)) * 1.12 / u.marco / libre, x: alto ? 0 : .07, y: 0 };
    const esc = u.h > 2.5 ? 1 : .62, L = { x: alto ? 0 : .2, y: alto ? .12 : 0 };
    if (n === 1) return { o: V(r.x, r.y * 1.5, -r.z), d: V(.3, .1, -1), a: alto ? 2.9 * esc : 4.9 * esc, al: 2.3 * esc, ...L };
    if (n === 2) return { o: V(r.x + .2, u.h * .46, 0), d: V(1, .16, -.42), a: alto ? 4.4 * esc : 9 * esc, al: 3.9 * esc, ...L };
    if (n === 3) return { o: V(u.faros[0] - (alto ? 0 : .6), u.h * .42, 0), d: V(.8, .24, -1), a: alto ? 6.4 * esc : 11.5 * esc, al: 4.6 * esc, ...L };
    return { o: V(u.escape[0] + (alto ? .2 : .5), u.h * .46, 0), d: V(-1, .2, .8), a: alto ? 5.4 * esc : 10 * esc, al: 4.2 * esc, ...L };
  }
  const O = V(0, 1, 0), P = V(0, 0, 0), u1 = V(0, 0, 0);
  function camara() {
    const u = act.userData, alto = W / H < .9, n = Math.floor(pasoV), f = smoothstep(pasoV - n, 0, 1), A = toma(n, u, alto), B = toma(Math.min(4, n + 1), u, alto);
    // interpola por ángulo para que la cámara rodee el vehículo en vez de atravesarlo
    const aA = Math.atan2(A.d.z, A.d.x), aB = Math.atan2(B.d.z, B.d.x), an = lerp(aA, aB, f), eA = A.d.y / Math.hypot(A.d.x, A.d.z), eB = B.d.y / Math.hypot(B.d.x, B.d.z);
    O.lerpVectors(A.o, B.o, f); u1.set(Math.cos(an), lerp(eA, eB, f), Math.sin(an)).normalize();
    const tg = Math.tan(cam.fov * Math.PI / 360), dist = t => Math.max(t.a / (2 * tg * (W / H)), t.al / (2 * tg));
    const dd = lerp(dist(A), dist(B), f) + Math.sin(f * Math.PI) * 1.2 + (u.w / 2);
    P.copy(O).addScaledVector(u1, dd); cam.position.copy(P); cam.position.y = Math.max(.25, cam.position.y); cam.lookAt(O);
    cam.setViewOffset(W, H, -lerp(A.x, B.x, f) * W, lerp(A.y, B.y, f) * H + desY * (1 - clamp(pasoV, 0, 1)), W, H);
  }
  let desY = 0, libre = .6, corriendo = false, visible = true, ult = 0, noc = 0;
  function cuadro(t) {
    corriendo = false; if (!visible || !act) return; const dt = Math.min(.05, (t - ult) / 1000 || .016); ult = t; let vivo = false;
    const k = clamp((t - t0) / ENTRA, 0, 1), u = act.userData, xa = act.position.x; act.position.x = lerp(-26, 0, easeOut(k)); const dx = act.position.x - xa;
    if (k < 1) vivo = true; u.ruedas.forEach(r => r.userData.gira.rotation.z -= dx / r.userData.r);
    vel = damp(vel, dx / dt, 8, dt); u.g.rotation.z = quieto ? 0 : -clamp((k < 1 ? Math.sin(smoothstep(k, .25, 1) * Math.PI) : 0) * .022, 0, .03);
    if (sale) { const s = clamp((t - t0) / 900, 0, 1); sale.position.x = sale.userData.x0 + s * s * s * (30 - sale.userData.x0); sale.userData.ruedas.forEach(r => r.userData.gira.rotation.z -= .25); if (s >= 1 || quieto) { pivote.remove(sale); sale.position.x = 0; sale = null; } else vivo = true; }
    pasoV = quieto ? Math.round(paso) : damp(pasoV, paso, 7, dt); if (Math.abs(pasoV - paso) > .0015) vivo = true; else pasoV = paso;
    const ini = 1 - clamp(pasoV, 0, 1); rx = damp(rx, mx, 5, dt); ry = damp(ry, my, 5, dt); gAct = damp(gAct, giroBase, 6, dt); if (Math.abs(rx - mx) + Math.abs(gAct - giroBase) > .002) vivo = true;
    pivote.rotation.y = (rx * .16 + gAct) * ini;
    // dirección y suspensión
    const e2 = clamp(1 - Math.abs(pasoV - 2) * 1.6, 0, 1), e1 = clamp(1 - Math.abs(pasoV - 1) * 1.6, 0, 1), e4 = clamp(1 - Math.abs(pasoV - 4) * 1.5, 0, 1); if (!quieto && (e1 || e2 || e4) > 0) vivo = true;
    u.dir.forEach(r => r.rotation.y = e2 * Math.sin(t / 620) * .42); u.g.position.y = quieto ? 0 : e2 * Math.abs(Math.sin(t / 310)) * .035; if (!quieto && e1) u.ruedas.forEach(r => r.userData.gira.rotation.z -= e1 * dt * 2.6);
    // luces
    noc = damp(noc, noche, quieto ? 99 : 6, dt); if (Math.abs(noc - noche) > .003) vivo = true; else noc = noche;
    sol.intensity = lerp(2, .1, noc); S.environmentIntensity = lerp(.56, .2, noc); contra.intensity = noc * 2.2; sombra.material.opacity = lerp(.34, 0, noc); M.faro.emissiveIntensity = lerp(.25, 7, noc); M.stop.emissiveIntensity = lerp(.15, 3, noc); M.ambar.emissiveIntensity = lerp(.25, 2.6, noc); haces.forEach(h => { h.material.uniforms.k.value = noc * .5; h.visible = noc > .02; }); contacto.material.opacity = 1 - noc; charco.material.opacity = noc * .5; charco.visible = noc > .02;
    // humo
    humo.forEach(h => { const f = quieto ? h.userData.f : (h.userData.f + t / 2600) % 1; h.visible = e4 > .02; const z = u.h > 2.5 ? 1 : .6; h.position.set(u.escape[0] - .15 - f * 2.6 * z, u.escape[1] + (f * .25 + f * f * 1.3) * z, u.escape[2] + Math.sin(f * 5 + h.userData.f * 40) * .22 * f); h.scale.setScalar((.28 + f * 1.5) * z); h.material.opacity = e4 * Math.min(1, f * 9) * Math.pow(1 - f, 1.1) * .85; });
    if (scan >= 0) { scan += dt / 1.15; const s = scan; arco.position.x = lerp(u.l / 2 + .7, -u.l / 2 - .7, smoothstep(s, 0, 1)); arco.rotation.y = 0; const o = Math.sin(clamp(s, 0, 1) * Math.PI); mArco.opacity = Math.min(1, o * 3); mVelo.opacity = Math.min(.3, o * .5); vivo = true; if (s >= 1) { scan = -1; arco.visible = false; scanOk && scanOk(); } }
    arco.parent === pivote || pivote.add(arco);
    camara(); R.render(S, cam); if (vivo) pedir();
  }
  function pedir() { if (!corriendo) { corriendo = true; requestAnimationFrame(cuadro); } }
  function medir() { const b = canvas.getBoundingClientRect(); W = b.width || 1; H = b.height || 1; R.setPixelRatio(Math.min(devicePixelRatio, 2)); R.setSize(W, H, false); cam.aspect = W / H; pedir(); }
  new ResizeObserver(medir).observe(canvas); medir();
  return {
    ver, escanear, pedir,
    paso(p) { paso = clamp(p, 0, 4); noche = clamp(1 - Math.abs(paso - 3) * 2.2, 0, 1) > .05 ? 1 : 0; pedir(); return noche; },
    mirar(x, y) { if (!quieto) { mx = x; my = y; pedir(); } }, girar(d) { giroBase += d; pedir(); }, centrar() { giroBase = Math.round(giroBase / (Math.PI * 2)) * Math.PI * 2; pedir(); },
    visible(v) { visible = v; if (v) pedir(); }, encuadre(px, f) { desY = px; libre = Math.max(.2, f); pedir(); }, animando: () => corriendo
  };
}
