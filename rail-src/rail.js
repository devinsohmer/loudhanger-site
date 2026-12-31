// The Loud Rail: a clothes rail you can shove. Loaded only when it is needed (see index.html).
import {
  WebGLRenderer, MeshLambertMaterial, Scene, PerspectiveCamera, SpotLight, HemisphereLight, Group, Mesh, BufferGeometry, BufferAttribute,
  MeshStandardMaterial, MeshPhysicalMaterial, MeshDepthMaterial, MeshBasicMaterial, RGBADepthPacking, PlaneGeometry, CylinderGeometry, SphereGeometry,
  TorusGeometry, BoxGeometry, TextureLoader, SRGBColorSpace, RepeatWrapping, NeutralToneMapping, PCFShadowMap, PMREMGenerator,
  DoubleSide, BackSide, Color, Vector2, Vector3, DataTexture, RGBAFormat, LinearFilter, LinearMipmapLinearFilter,
} from 'three';

const NAMES = ['tee', 'hoodie', 'tote', 'towel', 'socks'];
const WEAVE = { tee: ['jersey', 34, .35], hoodie: ['jersey', 24, .6], tote: ['canvas', 26, .7], towel: ['terry', 9, 1], socks: ['jersey', 16, .7] };
const SIZE = { tee: [1, .74], hoodie: [1, .74], tote: [.8, .42], towel: [.33, 1.18], socks: [.6, .47] };
const HALF = [.27, .29, .19, .17, .19];           // half width, for tapping
const G = 9.81, LEN = .5, GAP = .078, WALL_Z = -.40, DADO = -.70;
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const damp = (a, b, k, dt) => a + (b - a) * (1 - Math.exp(-k * dt));

// Cloth follows its hanger late: the lower the thread, the later it arrives.
const BEND_PARS = `
uniform vec4 uBend; // x: side lag, y: front lag, z: twist lag, w: flutter
uniform float uTime;
void clothBend(inout vec3 p, inout vec3 n){
  float d = clamp((-p.y - .17) / .62, 0., 1.); float e = d * d * (3. - 2. * d);
  float a = uBend.z * e; float c = cos(a), s = sin(a);
  p.xz = mat2(c, -s, s, c) * p.xz; n.xz = mat2(c, -s, s, c) * n.xz;
  float bx = uBend.x * e, bz = uBend.y * e, h = p.y + .17;
  p.x += -h * sin(bx); p.z += -h * sin(bz); p.y += -h * (cos(bx) * cos(bz) - 1.) * -1.;
  n.xy += vec2(-n.y * bx, n.x * bx) * .8; n.yz += vec2(n.z * bz, -n.y * bz) * .8;
  float w = sin(p.y * 13. - uTime * 8. + p.x * 9.) + .6 * sin(p.y * 21. - uTime * 11. - p.x * 15.);
  p.z += w * uBend.w * d; n.y += cos(p.y * 13. - uTime * 8. + p.x * 9.) * uBend.w * 9. * d;
}`;

export default async function start({ stage, canvas, base, reduced, onPick, onFrame, onReady }) { // if even the smallest picture is slow, 'lite' stops the motion and draws single frames
  const renderer = new WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance', failIfMajorPerformanceCaveat: !/[?&]rail=force/.test(location.search) });
  renderer.toneMapping = NeutralToneMapping;
  renderer.toneMappingExposure = 1.1;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = PCFShadowMap;
  const scene = new Scene();
  const cam = new PerspectiveCamera(22, 1, .1, 20);

  // ---------- assets
  const tl = new TextureLoader();
  const tex = (n, srgb, rep) => tl.loadAsync(base + n + '.webp').then(t => {
    if (srgb) t.colorSpace = SRGBColorSpace;
    if (rep) t.wrapS = t.wrapT = RepeatWrapping;
    t.anisotropy = Math.min(8, renderer.capabilities.getMaxAnisotropy());
    return t;
  });
  const T = {};
  const jobs = NAMES.flatMap(n => [tex(n + '-c', true).then(t => { T[n + 'c'] = t; }), tex(n + '-n').then(t => { T[n + 'n'] = t; })]);
  ['jersey', 'canvas', 'terry'].forEach(n => jobs.push(tex(n, false, true).then(t => { T[n] = t; })));
  jobs.push(tex('plaster', false, true).then(t => { T.plaster = t; }));
  let buf;
  jobs.push(fetch(base + 'rail.bin').then(r => { if (!r.ok) throw new Error('rail.bin'); return r.arrayBuffer(); }).then(b => { buf = b; }));
  await Promise.all(jobs);
  const hl = new DataView(buf).getUint32(0, true);
  const head = JSON.parse(new TextDecoder().decode(new Uint8Array(buf, 4, hl)));
  const O = 4 + hl;
  const geom = d => {
    const g = new BufferGeometry();
    const p16 = new Int16Array(buf, O + d.p, d.v * 4), p = new Float32Array(d.v * 3);
    for (let i = 0; i < d.v; i++) { p[i * 3] = p16[i * 4] / 32767; p[i * 3 + 1] = p16[i * 4 + 1] / 32767; p[i * 3 + 2] = p16[i * 4 + 2] / 32767; }
    g.setAttribute('position', new BufferAttribute(p, 3));
    g.setAttribute('normal', new BufferAttribute(new Int8Array(buf, O + d.n, d.v * 4), 4, true));
    g.setAttribute('uv', new BufferAttribute(new Uint16Array(buf, O + d.u, d.v * 2), 2, true));
    g.setAttribute('color', new BufferAttribute(new Uint8Array(buf, O + d.a, d.v * 4), 4, true));
    g.setIndex(new BufferAttribute(new Uint16Array(buf, O + d.x, d.i), 1));
    return g;
  };

  // ---------- light. The room is reflected in the metal; the lamp throws the shadows.
  const room = new Scene();
  const glow = (w, h, x, y, z, c, k) => { const m = new Mesh(new PlaneGeometry(w, h), new MeshBasicMaterial({ color: new Color(c).multiplyScalar(k), side: DoubleSide })); m.position.set(x, y, z); m.lookAt(0, 0, 0); room.add(m); };
  room.add(new Mesh(new SphereGeometry(9, 24, 16), new MeshBasicMaterial({ color: '#6b4a2a', side: BackSide })));
  glow(4, 2.2, -5, 5, 4, '#fff1d6', 9); glow(1, 5, 6, 1, 4, '#ffe3c0', 5); glow(.5, 5, 3.4, 1, 6, '#ffffff', 5);
  glow(14, 5, 0, -5, 3, '#3a0f3f', .7); glow(14, 8, 0, 1, -7, '#ffb000', 1.1); glow(3, .8, 1, 7, 1, '#cfe6ff', 6);
  const pm = new PMREMGenerator(renderer); scene.environment = pm.fromScene(room, .03).texture; pm.dispose();
  scene.environmentIntensity = .42;
  scene.add(new HemisphereLight('#fffdf8', '#a56a5c', 1.05));
  const lamp = new SpotLight('#fff9f1', 50, 0, .62, .75, 2);
  lamp.position.set(-1.25, 1.35, 2.7); lamp.target.position.set(.05, -.5, -.2);
  lamp.castShadow = true; lamp.shadow.bias = -.0006; lamp.shadow.normalBias = .012; lamp.shadow.radius = 5;
  lamp.shadow.camera.near = 1.5; lamp.shadow.camera.far = 5;
  scene.add(lamp, lamp.target);

  // ---------- wall: marigold plaster above, plum gloss below, with a painted edge
  T.plaster.repeat.set(8, 4);
  const wall = new Mesh(new PlaneGeometry(8, 4), new MeshLambertMaterial({ color: '#f0b106', normalMap: T.plaster, normalScale: new Vector2(.26, .26) }));
  wall.position.set(0, DADO + 2, WALL_Z); wall.receiveShadow = true; scene.add(wall);
  const pl2 = T.plaster.clone(); pl2.repeat.set(8, 2);
  const dado = new Mesh(new PlaneGeometry(8, 2), new MeshStandardMaterial({ color: '#3a0f3f', roughness: .5, normalMap: pl2, normalScale: new Vector2(.14, .14), envMapIntensity: .6 }));
  dado.position.set(0, DADO - 1, WALL_Z + .002); dado.receiveShadow = true; scene.add(dado);
  const lip = new Mesh(new BoxGeometry(8, .022, .02), new MeshStandardMaterial({ color: '#4a1650', roughness: .32 }));
  lip.position.set(0, DADO, WALL_Z + .01); lip.receiveShadow = lip.castShadow = true; scene.add(lip);

  // ---------- rail
  const chrome = new MeshStandardMaterial({ color: '#e9e6e6', metalness: 1, roughness: .16, envMapIntensity: 2.1 });
  const pole = new Mesh(new CylinderGeometry(.0155, .0155, 6, 24, 1), chrome);
  pole.rotation.z = Math.PI / 2; pole.position.y = -.0195; pole.castShadow = true; scene.add(pole);
  const wood = new MeshPhysicalMaterial({ color: '#4b1552', roughness: .3, clearcoat: 1, clearcoatRoughness: .12, envMapIntensity: 1.4 });
  const stops = [-1, 1].map(s => {
    const g = new Group();
    const arm = new Mesh(new CylinderGeometry(.013, .013, -WALL_Z, 16), chrome); arm.rotation.x = Math.PI / 2; arm.position.set(0, -.0195, WALL_Z / 2);
    const ring = new Mesh(new TorusGeometry(.02, .0085, 12, 28), chrome); ring.rotation.y = Math.PI / 2; ring.position.y = -.0195;
    const cup = new Mesh(new SphereGeometry(.046, 32, 16, 0, Math.PI * 2, 0, Math.PI / 2), wood); cup.scale.y = .42; cup.rotation.x = Math.PI / 2; cup.position.set(0, -.0195, WALL_Z + .008);
    g.add(arm, ring, cup); g.traverse(o => { o.castShadow = true; }); g.userData.s = s; scene.add(g); return g;
  });

  // ---------- clothes
  const cord = new MeshStandardMaterial({ color: '#3a0f3f', roughness: .8 });
  const items = NAMES.map((name, i) => {
    const u = { uBend: { value: { x: 0, y: 0, z: 0, w: 0 } }, uTime: { value: 0 } };
    const [wv, rep, ws] = WEAVE[name], sz = SIZE[name];
    const patch = (sh, cloth) => {
      Object.assign(sh.uniforms, u);
      sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\n' + BEND_PARS);
      if (cloth === null) { sh.vertexShader = sh.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\nvec3 nn=vec3(0.,1.,0.); clothBend(transformed, nn);'); return; }
      sh.vertexShader = sh.vertexShader
        .replace('#include <beginnormal_vertex>', '#include <beginnormal_vertex>\nvec3 bp = position; clothBend(bp, objectNormal); objectNormal = normalize(objectNormal);')
        .replace('#include <begin_vertex>', 'vec3 transformed = bp;');
      if (!cloth) return;
      sh.uniforms.uWeave = { value: T[wv] }; sh.uniforms.uRep = { value: new Vector2(rep * sz[0], rep * sz[1]) };
      sh.fragmentShader = sh.fragmentShader
        .replace('#include <common>', '#include <common>\nuniform sampler2D uWeave; uniform vec2 uRep;')
        // fuzz: cloth catches light at its edges
        .replace('#include <opaque_fragment>', 'outgoingLight += diffuseColor.rgb * pow(1. - abs(dot(normal, normalize(vViewPosition))), 3.) * .2;\n#include <opaque_fragment>')
        // vertex colour is baked contact shade: keep it for the folds, never tint
        .replace('#include <color_fragment>', `float ao = vColor.r; diffuseColor.rgb *= mix(vec3(.36,.24,.30), vec3(1.), smoothstep(.05, .95, ao));
          if (!gl_FrontFacing) diffuseColor.rgb ${name === 'towel' ? '= vec3(.93,.90,.86) * mix(.55,1.,ao)' : name === 'hoodie' ? '*= (vMapUv.x > .667 && vMapUv.y < .5) ? 1. : .55' : '*= .55'};`)
        .replace('vec3 mapN = texture2D( normalMap, vNormalMapUv ).xyz * 2.0 - 1.0;', `vec3 mapN = texture2D( normalMap, vNormalMapUv ).xyz * 2.0 - 1.0; mapN.xy += (texture2D(uWeave, vNormalMapUv * uRep).xy * 2. - 1.) * ${ws.toFixed(2)};`);
    };
    const cloth = new MeshLambertMaterial({ map: T[name + 'c'], normalMap: T[name + 'n'], normalScale: new Vector2(.9, .9), vertexColors: true, side: DoubleSide });
    cloth.onBeforeCompile = sh => patch(sh, true); cloth.customProgramCacheKey = () => name;
    const soft = cord.clone(); soft.onBeforeCompile = sh => patch(sh, false); soft.customProgramCacheKey = () => 'cord' + name;
    const dep = new MeshDepthMaterial({ depthPacking: RGBADepthPacking, side: DoubleSide }); dep.onBeforeCompile = sh => patch(sh, null); dep.customProgramCacheKey = () => 'dep' + name;
    const outer = new Group(), inner = new Group(); outer.add(inner); scene.add(outer);
    for (const [k, d] of Object.entries(head[name])) {
      const m = new Mesh(geom(d), k === 'metal' ? chrome : k === 'wood' ? wood : k === 'cord' ? soft : cloth);
      m.castShadow = true; m.receiveShadow = k !== 'metal'; m.frustumCulled = false;
      if (k === 'cloth' || k === 'strap' || k === 'cord') m.customDepthMaterial = dep;
      inner.add(m);
    }
    return { name, i, u, outer, inner, x: 0, v: 0, home: 0, sw: 0, swv: 0, lag: 0, lagv: 0, fb: 0, fbv: 0, fl: 0, flv: 0, yaw: 1, yv: 0, yl: 1, ylv: 0, tw: 0, out: 0, ov: 0, flut: 0, px: 0 };
  });

  // ---------- layout
  let W = 1, H = 1, wide = false, spacing = .2, limit = 1, openX = 0, pick = -1, visW = 1, dprCap = 2, slow = 0;
  function layout() {
    W = stage.clientWidth; H = stage.clientHeight; if (!W || !H) return;
    wide = W >= 860;
    renderer.setPixelRatio(Math.min(devicePixelRatio || 1, dprCap)); renderer.setSize(W, H, false);
    const railPx = parseFloat(getComputedStyle(stage).getPropertyValue('--rail-y')) || 200;
    const pxm = wide ? (H - railPx - 88) / .87 : (H - railPx - 80) / .87;      // pixels per metre at the rail
    const visH = H / pxm; visW = W / pxm;
    cam.aspect = W / H; const dist = visH / 2 / Math.tan(cam.fov * Math.PI / 360);
    cam.position.set(0, -(H / 2 - railPx) / pxm + .10, dist); cam.lookAt(0, -(H / 2 - railPx) / pxm, 0); cam.updateProjectionMatrix();
    spacing = wide ? clamp((visW - .7) / 4.6, .2, .36) : clamp((visW - .36) / 4, .12, .2);
    limit = wide ? Math.min(visW / 2 - .10, 1.35) : visW / 2 - .05;
    openX = wide ? -Math.min(.42, visW * .19) : 0;
    stops.forEach(g => { g.position.x = g.userData.s * (limit + (wide ? .02 : .02)); });
    lamp.angle = wide ? .72 : .5;
    lamp.shadow.mapSize.set(1024, 1024);
    setHomes(); wake();
  }
  function setHomes() {
    items.forEach((it, i) => {
      if (pick < 0) { it.home = (i - 2) * spacing; return; }
      const nl = pick, nr = 4 - pick, edge = limit - .03;
      if (i < pick) it.home = Math.max(-edge + i * GAP * 1.25, -edge) ;
      else if (i > pick) it.home = edge - (4 - i) * GAP * 1.25;
      else it.home = openX;
      if (wide && i < pick) it.home = Math.max(it.home, openX - .42 - (nl - 1 - i) * .13);
      if (wide && i > pick) it.home = Math.min(it.home, openX + .42 + (nr - (4 - i) - 1) * .13);
    });
  }
  const restYaw = gap => Math.acos(clamp(gap / .43, .16, .93));

  // ---------- movement
  let idle = 9, held = null, holdX = 0, dragSpeed = 0, lampX = 0, lampT = 0, t = 0, knock = 0;
  function step(dt) {
    idle += dt;
    const free = items.filter(it => it.i !== pick);
    for (const it of items) {
      const v0 = it.v, chosen = it.i === pick;
      if (it === held) it.v = clamp((holdX - it.x) * 22, -7, 7);
      else {
        const k = chosen ? 46 : pick >= 0 ? 30 : idle > .9 ? Math.min(9, (idle - .9) * 7) : 0;
        it.v += ((it.home - it.x) * k - it.v * (chosen ? 11 : pick >= 0 ? 8 : k ? 3.6 : 1.5)) * dt;
      }
      it.x += it.v * dt; it.dv = it.v - v0;
      const goal = chosen ? 1 : 0; it.ov += ((goal - it.out) * 52 - it.ov * 11.5) * dt; it.out += it.ov * dt;
    }
    // hangers knock into each other and into the end brackets
    for (let n = 0; n < 2; n++) {
      for (let a = 0; a < free.length - 1; a++) {
        const p = free[a], q = free[a + 1], over = GAP - (q.x - p.x);
        if (over > 0) {
          const mp = p === held ? 0 : q === held ? 1 : .5; p.x -= over * mp; q.x += over * (1 - mp);
          const rel = p.v - q.v;
          if (rel > 0) {
            const j = rel * 1.35; const dp = -j * mp, dq = j * (1 - mp); p.v += dp; q.v += dq; p.dv += dp; q.dv += dq;
            if (rel > .25) { knock = Math.min(1, rel / 3); p.yv += rel * 1.6; q.yv += rel * 1.6; p.fbv += rel * .35; q.fbv -= rel * .3; }
          }
        }
      }
      const edge = limit - .03;
      free.forEach((it, a) => {
        const lo = -edge + a * GAP, hi = edge - (free.length - 1 - a) * GAP;
        if (it.x < lo) { it.x = lo; if (it.v < 0) { it.dv -= it.v * 1.3; it.yv -= it.v; it.v *= -.3; } }
        if (it.x > hi) { it.x = hi; if (it.v > 0) { it.dv -= it.v * 1.3; it.yv += it.v; it.v *= -.3; } }
      });
    }
    for (const it of items) {
      const o = clamp(it.out, 0, 1);
      const stiff = 1 + 5 * it.sw * it.sw; // heavy cotton: the further it swings, the harder it pulls back
      it.swv += -it.dv / LEN * .40 + (-G / LEN * Math.sin(it.sw) * stiff - it.swv * (o > .5 ? 4.2 : 2.3)) * dt; it.sw = clamp(it.sw + it.swv * dt, -.62, .62);
      it.fbv += (-G / LEN * it.fb - it.fbv * 2.1 + (it.ov * -3.2)) * dt; it.fb = clamp(it.fb + it.fbv * dt, -.5, .5);
      it.lagv += ((it.sw - it.lag) * 95 - it.lagv * 8) * dt; it.lag += it.lagv * dt;
      it.flv += ((it.fb - it.fl) * 80 - it.flv * 7) * dt; it.fl += it.flv * dt;
      const a = free.indexOf(it), l = a > 0 ? it.x - free[a - 1].x : 9, r = a >= 0 && a < free.length - 1 ? free[a + 1].x - it.x : 9;
      const gap = Math.min(l, r), tgt = (1 - o) * restYaw(gap) + o * (wide ? .10 : -.06);
      it.yv += ((tgt - it.yaw) * 60 - it.yv * 9 + it.v * 1.2) * dt; it.yaw = clamp(it.yaw + it.yv * dt, -.5, 1.62);
      it.ylv += ((it.yaw - it.yl) * 110 - it.ylv * 9) * dt; it.yl += it.ylv * dt;
      const sp = Math.min(1, Math.abs(it.v) * .32 + Math.abs(it.swv) * .16 + Math.abs(it.fbv) * .2 + Math.abs(it.yv) * .05);
      it.flut = damp(it.flut, sp * .02, sp * .02 > it.flut ? 14 : 3.2, dt);
    }
    lampX = damp(lampX, lampT, 4, dt); knock *= Math.exp(-6 * dt);
  }
  const energy = () => items.reduce((s, i) => s + Math.abs(i.v) + Math.abs(i.swv) * .4 + Math.abs(i.fbv) * .4 + Math.abs(i.yv) * .3 + Math.abs(i.lagv) * .3 + Math.abs(i.ov) + Math.abs(i.home - i.x) * .6 + Math.abs((i.i === pick ? 1 : 0) - i.out), 0) + Math.abs(lampX - lampT);
  function settle() { // reduced motion: straight to the final pose
    items.forEach(i => { i.x = i === held ? holdX : i.home; i.v = i.sw = i.swv = i.lag = i.lagv = i.fb = i.fbv = i.fl = i.flv = i.yv = i.ylv = i.ov = i.flut = i.dv = 0; i.out = i.i === pick ? 1 : 0; });
    const free = items.filter(i => i.i !== pick), h = free.indexOf(held);
    if (h >= 0) { for (let a = h + 1; a < free.length; a++) free[a].x = Math.max(free[a].x, free[a - 1].x + GAP); for (let a = h - 1; a >= 0; a--) free[a].x = Math.min(free[a].x, free[a + 1].x - GAP); }
    items.forEach(i => { const a = free.indexOf(i); const g = Math.min(a > 0 ? i.x - free[a - 1].x : 9, a >= 0 && a < free.length - 1 ? free[a + 1].x - i.x : 9); i.yaw = i.yl = i.i === pick ? 0 : restYaw(g); });
    lampX = lampT;
  }
  const anchor = new Vector3();
  const TIE = { tee: -.43, hoodie: -.72, tote: -.36, towel: -.50, socks: -.26 }; // height of the knot; it sits on the outermost thread there
  function pose() {
    for (const it of items) {
      const o = it.out;
      it.outer.position.set(it.x, Math.sin(Math.min(1, Math.max(0, o)) * Math.PI) * .03 - (wide ? .0 : .015) * o, o * (wide ? .55 : .42));
      it.outer.rotation.set(-it.fb, 0, it.sw);
      it.inner.rotation.y = it.yaw * (it.i % 2 ? .96 : 1.02);
      const c = Math.cos(it.yaw), s = Math.sin(it.yaw), ex = it.lag - it.sw, ez = it.fl - it.fb, b = it.u.uBend.value;
      b.x = clamp((ex * c + ez * s) * .95, -.42, .42); b.y = clamp((ex * s - ez * c) * -.95, -.42, .42); b.z = clamp((it.yaw - it.yl) * 1.3, -.9, .9); b.w = it.flut;
      it.u.uTime.value = t;
    }
    lamp.position.x = -1.25 + lampX * .85; lamp.position.y = 1.35 + Math.abs(lampX) * .1;
    scene.environmentRotation.y = lampX * .5;
  }
  items.forEach(it => {
    const p = it.inner.children.find(m => m.material.map).geometry.attributes.position; it.tie = [[9, 0, 0], [-9, 0, 0]];
    for (let k = 0; k < p.count; k++) if (Math.abs(p.getY(k) - TIE[it.name]) < .012) { const v = [p.getX(k), p.getY(k), p.getZ(k)]; if (v[0] < it.tie[0][0]) it.tie[0] = v; if (v[0] > it.tie[1][0]) it.tie[1] = v; }
  });
  function anchorOf(i) { // where the hang tag is tied, in stage pixels
    const it = items[i]; it.outer.updateMatrixWorld(true);
    const [ax, ay, az] = it.tie[wide ? 1 : 0], b = it.u.uBend.value, d = clamp((-ay - .17) / .62, 0, 1), e = d * d * (3 - 2 * d), h = ay + .17, a = b.z * e;
    const ca = Math.cos(a), sa = Math.sin(a);
    anchor.set(ax * ca - az * sa - h * Math.sin(b.x * e), ay, ax * sa + az * ca - h * Math.sin(b.y * e)).applyMatrix4(it.inner.matrixWorld).project(cam);
    return [(anchor.x * .5 + .5) * W, (-anchor.y * .5 + .5) * H, it.sw + it.lag];
  }

  // ---------- frame loop: runs only while something moves and the rail is on screen
  let lite = false, heavy = 0; const calmUser = reduced; reduced = () => lite || calmUser();
  let raf = 0, last = 0, onScreen = true, ready = false, acc = 0, calm = 0; const stats = { frames: 0, ms: 0, worst: 0 };
  function frame(now) {
    raf = 0; const real = last ? now - last : 16.7; last = now; const dt = Math.min(.05, real / 1000), t0 = performance.now();
    if (reduced()) settle(); else { t += dt; acc += dt; while (acc > 1 / 120) { step(1 / 120); acc -= 1 / 120; } }
    pose(); renderer.render(scene, cam); if (onFrame) onFrame(pick < 0 ? null : anchorOf(pick), knock);
    const ms = performance.now() - t0; stats.frames++; stats.ms += ms; stats.worst = Math.max(stats.worst, ms);
    // a phone that can't keep up gets fewer pixels, never fewer frames
    heavy = real > 45 && real < 1000 ? heavy + 1 : Math.max(0, heavy - 1);
    if (heavy > 7) { if (dprCap > 1) dprCap = 1; else if (dprCap > .8) dprCap = .8; else lite = true; heavy = slow = 0; renderer.setPixelRatio(Math.min(devicePixelRatio || 1, dprCap)); renderer.setSize(W, H, false); }
    slow = real > 19.5 && real < 200 ? slow + 1 : Math.max(0, slow - .35);
    if (slow > 9 && dprCap > .8) { dprCap = Math.max(.8, Math.min(dprCap, devicePixelRatio || 1) * .8); slow = 0; renderer.setPixelRatio(Math.min(devicePixelRatio || 1, dprCap)); renderer.setSize(W, H, false); }
    calm = energy() < .012 ? calm + 1 : 0;
    if (!reduced() && calm < 12 || held) wake();
    else last = 0;
  }
  function wake() { if (!raf && onScreen && ready && !document.hidden) raf = requestAnimationFrame(frame); }
  new IntersectionObserver(e => { onScreen = e[e.length - 1].isIntersecting; if (onScreen) wake(); else { cancelAnimationFrame(raf); raf = 0; last = 0; } }).observe(stage);
  document.addEventListener('visibilitychange', () => { last = 0; if (document.hidden) { cancelAnimationFrame(raf); raf = 0; } else wake(); });
  new ResizeObserver(() => { if (stage.clientWidth !== W || stage.clientHeight !== H) layout(); }).observe(stage);

  // ---------- hands
  const toX = px => (px / W - .5) * visW;
  const near = px => items.filter(i => i.i !== pick).reduce((b, i) => Math.abs(i.x - toX(px)) < Math.abs(b.x - toX(px)) ? i : b);
  let down = null;
  const local = e => { const r = canvas.getBoundingClientRect(); return [e.clientX - r.left, e.clientY - r.top]; };
  canvas.addEventListener('pointerdown', e => { if (e.button) return; const [x, y] = local(e); down = { x, y, id: e.pointerId, moved: false, off: 0 }; });
  addEventListener('pointermove', e => {
    if (e.pointerType === 'mouse' && !reduced() && e.target === canvas) { const [x] = local(e); lampT = clamp(x / W * 2 - 1, -1, 1); idle = Math.max(idle, 0); wake(); }
    if (!down || e.pointerId !== down.id) return;
    const [x] = local(e);
    if (!down.moved && Math.abs(x - down.x) > 7) {
      down.moved = true; held = near(down.x); down.off = held.x - toX(down.x); canvas.setPointerCapture?.(e.pointerId); stage.classList.add('is-held');
    }
    if (down.moved) { holdX = clamp(toX(x) + down.off, -limit, limit); lampT = clamp(x / W * 2 - 1, -1, 1) * .8; idle = 0; wake(); }
  });
  const up = e => {
    if (!down || e.pointerId !== down.id) return; const d = down; down = null; stage.classList.remove('is-held');
    if (d.moved) { held = null; idle = 0; wake(); return; }
    if (e.type === 'pointercancel') return;
    // tap: the item whose cloth is under the finger
    const X = toX(d.x); let best = null, bd = 9;
    items.forEach(it => { const hw = Math.max(.07, Math.cos(it.yaw) * HALF[it.i]) * (1 + it.out * .25), k = Math.abs(it.x - X); if (k < hw + .03 && k - it.out < bd) { bd = k - it.out; best = it; } });
    const top = parseFloat(getComputedStyle(stage).getPropertyValue('--rail-y')) - 14;
    if (best && d.y > top) onPick(best.i);
  };
  addEventListener('pointerup', up); addEventListener('pointercancel', up);
  let sy = scrollY, st = 0;
  addEventListener('scroll', () => { // scrolling the page draws a breeze past the rail
    const n = performance.now(), v = clamp((scrollY - sy) / Math.max(8, n - st), -4, 4); sy = scrollY; st = n;
    if (reduced() || !onScreen) return; items.forEach((i, k) => { i.fbv += v * (.10 + k % 2 * .05); i.swv += v * (k % 2 ? .05 : -.06); }); wake();
  }, { passive: true });

  const api = {
    select(i) { pick = i; setHomes(); idle = 0; wake(); },
    shove(p = 2.6) { if (reduced()) return; items.forEach((it, k) => { it.v += p * (1 - k * .05); }); idle = 0; wake(); },
    jolt(i) { if (reduced()) return; const it = items[i]; it.fbv -= 1.5; it.yv += 1.2; wake(); },
    enter() { if (reduced()) return; items.forEach((it, k) => { it.x = it.home - spacing * .55 * (1 - k * .12); it.v = 1.9; }); idle = .5; wake(); },
    advance(sec) { cancelAnimationFrame(raf); raf = -1; for (let n = Math.round(sec * 120); n > 0; n--) { t += 1 / 120; step(1 / 120); } pose(); renderer.render(scene, cam); if (onFrame) onFrame(pick < 0 ? null : anchorOf(pick), knock); raf = 0; }, // for tests: move time by hand
    reset() { items.forEach(it => { it.x = it.home; }); settle(); }, layout, stats, items, anchorOf: () => pick < 0 ? null : anchorOf(pick),
    get dpr() { return renderer.getPixelRatio(); }, get running() { return !!raf; }, renderer, scene, wall, lamp,
  };
  ready = true; layout(); api.reset(); pose();
  if (renderer.compileAsync) await renderer.compileAsync(scene, cam);
  renderer.render(scene, cam); onReady(api); wake();
  return api;
}
