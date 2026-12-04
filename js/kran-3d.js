    import * as THREE from 'three';
    import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
    import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

    const story = document.querySelector('.story');
    const canvas = story.querySelector('canvas');
    let mobile = innerWidth <= 768;
    const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;

    let renderer;
    try {
      renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true, powerPreference: 'high-performance' });
    } catch (e) {
      story.classList.add('no-webgl');
      throw e;
    }
    renderer.setPixelRatio(Math.min(devicePixelRatio, mobile ? 1.5 : 2));
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.05;
    renderer.shadowMap.enabled = !mobile;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;

    const scene = new THREE.Scene();
    const pmrem = new THREE.PMREMGenerator(renderer);
    scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
    scene.environmentIntensity = 0.55;

    const camera = new THREE.PerspectiveCamera(30, 1, 0.5, 500);

    /* ---------- svetlo ---------- */
    const sun = new THREE.DirectionalLight(0xfff0d8, 2.6);
    sun.position.set(-22, 46, 26);
    sun.castShadow = true;
    sun.shadow.mapSize.set(mobile ? 1024 : 2048, mobile ? 1024 : 2048);
    Object.assign(sun.shadow.camera, { left: -34, right: 34, top: 44, bottom: -14, near: 1, far: 140 });
    sun.shadow.bias = -0.0004;
    sun.shadow.normalBias = 0.03;
    scene.add(sun);
    const rim = new THREE.DirectionalLight(0x9fb6cc, 1.1);
    rim.position.set(30, 18, -34);
    scene.add(rim);
    scene.add(new THREE.HemisphereLight(0xdfe6ee, 0x15181b, 0.35));

    /* ---------- materijali ---------- */
    const M = {
      paint:    new THREE.MeshStandardMaterial({ color: 0xF2A400, metalness: 0.35, roughness: 0.42 }),
      steel:    new THREE.MeshStandardMaterial({ color: 0x2b3035, metalness: 0.75, roughness: 0.38 }),
      bright:   new THREE.MeshStandardMaterial({ color: 0xbfc4ca, metalness: 1.0, roughness: 0.26 }),
      concrete: new THREE.MeshStandardMaterial({ color: 0x8d8a84, roughness: 0.95 }),
      glass:    new THREE.MeshStandardMaterial({ color: 0x0b141a, metalness: 0.9, roughness: 0.06 }),
      cab:      new THREE.MeshStandardMaterial({ color: 0xE9E7E2, metalness: 0.2, roughness: 0.5 }),
    };

    /* ---------- pomoćne funkcije za geometriju ---------- */
    const V = (x, y, z) => new THREE.Vector3(x, y, z);
    const UP = V(0, 1, 0);
    function bar(a, b, t) {
      const d = new THREE.Vector3().subVectors(b, a);
      const g = new THREE.BoxGeometry(t, d.length(), t);
      g.applyMatrix4(new THREE.Matrix4().compose(
        new THREE.Vector3().addVectors(a, b).multiplyScalar(0.5),
        new THREE.Quaternion().setFromUnitVectors(UP, d.normalize()),
        V(1, 1, 1)));
      return g;
    }
    function rod(a, b, r) {
      const d = new THREE.Vector3().subVectors(b, a);
      const g = new THREE.CylinderGeometry(r, r, d.length(), 8);
      g.applyMatrix4(new THREE.Matrix4().compose(
        new THREE.Vector3().addVectors(a, b).multiplyScalar(0.5),
        new THREE.Quaternion().setFromUnitVectors(UP, d.normalize()),
        V(1, 1, 1)));
      return g;
    }
    function box(w, h, d, x = 0, y = 0, z = 0) {
      const g = new THREE.BoxGeometry(w, h, d);
      g.translate(x, y, z);
      return g;
    }
    function mesh(geos, mat) {
      const m = new THREE.Mesh(mergeGeometries(geos.map(g => g.index ? g.toNonIndexed() : g)), mat);
      m.castShadow = true;
      m.receiveShadow = true;
      return m;
    }

    /* ---------- model krana ---------- */
    const SEC_W = 1.7, SEC_H = 2.6, N_SEC = 9;
    const MAST_H = SEC_H * N_SEC;   // 23.4
    const crane = new THREE.Group();
    scene.add(crane);
    const parts = [];   // { obj, from, to, off, rot, scale }

    function part(obj, from, to, off, rot = [0, 0, 0], opts = {}) {
      obj.userData.home = obj.position.clone();
      obj.userData.homeQ = obj.quaternion.clone();
      parts.push({ obj, from, to, off: V(...off), rotQ: new THREE.Quaternion().setFromEuler(new THREE.Euler(...rot)), seed: parts.length, ...opts });
    }

    // temelj
    const found = mesh([box(5.2, 1.2, 5.2, 0, -0.6, 0), box(2.6, 0.3, 2.6, 0, 0.15, 0)], M.concrete);
    crane.add(found);

    // sekcija stuba
    function mastSection() {
      const w = SEC_W / 2, h = SEC_H, g = [];
      const c = [[-w, -w], [w, -w], [w, w], [-w, w]];
      c.forEach(([x, z]) => g.push(bar(V(x, 0, z), V(x, h, z), 0.16)));
      for (let i = 0; i < 4; i++) {
        const [x0, z0] = c[i], [x1, z1] = c[(i + 1) % 4];
        g.push(bar(V(x0, h, z0), V(x1, h, z1), 0.1));
        g.push(bar(V(x0, 0.05, z0), V(x1, h / 2, z1), 0.07));
        g.push(bar(V(x1, h / 2, z1), V(x0, h - 0.05, z0), 0.07));
      }
      return mesh(g, M.paint);
    }
    for (let i = 0; i < N_SEC; i++) {
      const s = mastSection();
      s.position.set(0, 0.3 + i * SEC_H, 0);
      crane.add(s);
      const a = i * 2.39996;
      part(s, 0.12 + i * 0.028, 0.2 + i * 0.028,
        [Math.cos(a) * (5 + i * 0.4), 3 + i * 0.7, Math.sin(a) * (5 + i * 0.4)],
        [Math.sin(i) * 0.6, a, Math.cos(i * 1.3) * 0.5]);
    }

    // gornji, okretni deo
    const TOP = 0.3 + MAST_H;
    const upper = new THREE.Group();
    upper.position.y = TOP;
    crane.add(upper);

    const ring = mesh([
      new THREE.CylinderGeometry(1.15, 1.15, 0.45, 32).translate(0, 0.22, 0),
      box(3.4, 0.3, 2.6, 0, 0.6, 0),
    ], M.steel);
    upper.add(ring);
    part(ring, 0.39, 0.45, [0, 5, -2], [0.3, 1.2, 0]);

    const cabGroup = new THREE.Group();
    cabGroup.add(mesh([box(1.6, 1.8, 1.7, 0, 0, 0)], M.cab));
    cabGroup.add(mesh([box(0.06, 1.0, 1.4, 0.81, 0.25, 0), box(1.3, 1.0, 0.06, 0.05, 0.25, 0.86)], M.glass));
    cabGroup.add(mesh([box(1.64, 0.14, 1.74, 0, -0.75, 0)], M.paint));
    cabGroup.position.set(1.15, 1.75, 1.75);
    upper.add(cabGroup);
    part(cabGroup, 0.43, 0.5, [6, 3, 4], [0.4, -1, 0.3]);

    // glava (A-ram)
    const APEX = V(0, 7.2, 0);
    const headG = [];
    const hc = [[-0.85, -0.85], [0.85, -0.85], [0.85, 0.85], [-0.85, 0.85]];
    hc.forEach(([x, z]) => headG.push(bar(V(x, 0.75, z), APEX, 0.16)));
    [2.6, 4.8].forEach(y => {
      const k = 1 - (y - 0.75) / (APEX.y - 0.75);
      for (let i = 0; i < 4; i++) {
        const [x0, z0] = hc[i], [x1, z1] = hc[(i + 1) % 4];
        headG.push(bar(V(x0 * k, y, z0 * k), V(x1 * k, y, z1 * k), 0.09));
      }
    });
    const head = mesh(headG, M.paint);
    upper.add(head);
    part(head, 0.47, 0.55, [0, 9, 0], [0, 0.8, 0.5]);

    // strela: trouglasti presek, 4 dela
    const JIB_Y = 0.75, JIB_TOP = 2.2, JIB_HALF = 0.8, SEG_L = 6.5, N_JIB = 4, JIB_X0 = 1.0;
    function jibSegment(len, tip) {
      const g = [], step = 1.3;
      g.push(bar(V(0, 0, -JIB_HALF), V(len, 0, -JIB_HALF), 0.14));
      g.push(bar(V(0, 0, JIB_HALF), V(len, 0, JIB_HALF), 0.14));
      g.push(bar(V(0, JIB_TOP - JIB_Y, 0), V(len, JIB_TOP - JIB_Y, 0), 0.14));
      for (let x = 0; x < len - 0.01; x += step) {
        const x2 = Math.min(x + step, len), top = JIB_TOP - JIB_Y;
        g.push(bar(V(x, 0, -JIB_HALF), V(x, 0, JIB_HALF), 0.07));
        g.push(bar(V(x, 0, -JIB_HALF), V((x + x2) / 2, top, 0), 0.07));
        g.push(bar(V(x, 0, JIB_HALF), V((x + x2) / 2, top, 0), 0.07));
        g.push(bar(V((x + x2) / 2, top, 0), V(x2, 0, -JIB_HALF), 0.07));
        g.push(bar(V((x + x2) / 2, top, 0), V(x2, 0, JIB_HALF), 0.07));
      }
      if (tip) g.push(bar(V(len, 0, -JIB_HALF), V(len, 0, JIB_HALF), 0.12));
      return mesh(g, M.paint);
    }
    for (let k = 0; k < N_JIB; k++) {
      const s = jibSegment(SEG_L, k === N_JIB - 1);
      s.position.set(JIB_X0 + k * SEG_L, JIB_Y, 0);
      upper.add(s);
      part(s, 0.6 + k * 0.035, 0.68 + k * 0.035, [2 + k * 1.6, 2 + k * 0.5, (k % 2 ? 4 : -4)], [0.3 * (k % 2 ? 1 : -1), 0.4, 0.25]);
    }
    const JIB_END = JIB_X0 + N_JIB * SEG_L;

    // kontrastrela sa stazom i ogradom
    const CJ_L = 9.5, cjG = [];
    cjG.push(bar(V(-0.9, 0, -1), V(-CJ_L, 0, -1), 0.15));
    cjG.push(bar(V(-0.9, 0, 1), V(-CJ_L, 0, 1), 0.15));
    cjG.push(bar(V(-0.9, 1.0, -1), V(-CJ_L, 1.0, -1), 0.06));
    cjG.push(bar(V(-0.9, 1.0, 1), V(-CJ_L, 1.0, 1), 0.06));
    for (let x = -0.9; x >= -CJ_L; x -= 1.2) {
      cjG.push(bar(V(x, 0, -1), V(x, 0, 1), 0.08));
      cjG.push(bar(V(x, 0, -1), V(x, 1.0, -1), 0.05));
      cjG.push(bar(V(x, 0, 1), V(x, 1.0, 1), 0.05));
    }
    const cjib = new THREE.Group();
    cjib.add(mesh(cjG, M.paint));
    cjib.add(mesh([box(CJ_L - 1, 0.06, 1.7, -(CJ_L + 0.9) / 2, 0.05, 0)], M.steel));
    cjib.add(mesh([new THREE.CylinderGeometry(0.55, 0.55, 1.4, 20).rotateX(Math.PI / 2).translate(-4.6, 0.7, 0), box(1.2, 0.8, 1.2, -5.8, 0.45, 0)], M.steel));
    cjib.position.y = JIB_Y;
    upper.add(cjib);
    part(cjib, 0.56, 0.63, [-5, 4, -2], [0.2, -0.6, -0.3]);

    // betonski tegovi
    for (let j = 0; j < 4; j++) {
      const w = mesh([box(0.5, 2.8, 2.1)], M.concrete);
      w.position.set(-CJ_L + 0.4 + j * 0.56, JIB_Y - 1.0, 0);
      upper.add(w);
      part(w, 0.66 + j * 0.02, 0.72 + j * 0.02, [-2 - j * 0.8, 5 + j * 1.2, (j % 2 ? 2.5 : -2.5)], [0.4, j * 0.7, 0.3]);
    }

    // zatege (kreću od vrha glave)
    const pendMat = M.steel.clone();
    function pendant(to) { return mesh([rod(APEX, to, 0.05)], pendMat); }
    const pendants = new THREE.Group();
    pendants.add(pendant(V(JIB_X0 + 9, JIB_TOP, 0)));
    pendants.add(pendant(V(JIB_X0 + 18, JIB_TOP, 0)));
    pendants.add(pendant(V(-CJ_L + 0.3, JIB_Y + 1.0, -0.9)));
    pendants.add(pendant(V(-CJ_L + 0.3, JIB_Y + 1.0, 0.9)));
    upper.add(pendants);
    parts.push({ obj: pendants, from: 0.74, to: 0.8, fade: true, seed: 99 });

    // mačka, uže i kuka
    const trolley = new THREE.Group();
    trolley.add(mesh([box(1.3, 0.45, 1.9, 0, 0, 0)], M.steel));
    const ROPE_L = 12;
    const rope = mesh([rod(V(-0.12, 0, 0), V(-0.12, -ROPE_L, 0), 0.03), rod(V(0.12, 0, 0), V(0.12, -ROPE_L, 0), 0.03)], M.steel);
    trolley.add(rope);
    const hook = new THREE.Group();
    hook.add(mesh([box(0.9, 1.0, 0.55, 0, 0, 0)], M.paint));
    hook.add(mesh([new THREE.CylinderGeometry(0.34, 0.34, 0.6, 20).rotateX(Math.PI / 2).translate(0, 0.25, 0)], M.steel));
    hook.add(mesh([new THREE.TorusGeometry(0.3, 0.075, 10, 24, Math.PI * 1.45).rotateZ(-Math.PI * 0.2).translate(0.02, -0.95, 0), rod(V(0, -0.5, 0), V(0, -0.7, 0), 0.07)], M.bright));
    hook.position.y = -ROPE_L - 0.5;
    trolley.add(hook);
    trolley.position.set(JIB_X0 + 12, JIB_Y - 0.25, 0);
    upper.add(trolley);
    parts.push({ obj: trolley, from: 0.8, to: 0.9, trolley: true, seed: 100 });
    trolley.userData.home = trolley.position.clone();

    /* ---------- tlo ---------- */
    const shadowPlane = new THREE.Mesh(new THREE.PlaneGeometry(240, 240), new THREE.ShadowMaterial({ opacity: 0.38 }));
    shadowPlane.rotation.x = -Math.PI / 2;
    shadowPlane.position.y = -1.2;
    shadowPlane.receiveShadow = true;
    scene.add(shadowPlane);
    const glowC = document.createElement('canvas');
    glowC.width = glowC.height = 256;
    const gx = glowC.getContext('2d');
    const grd = gx.createRadialGradient(128, 128, 0, 128, 128, 128);
    grd.addColorStop(0, 'rgba(255,255,255,0.09)');
    grd.addColorStop(1, 'rgba(255,255,255,0)');
    gx.fillStyle = grd;
    gx.fillRect(0, 0, 256, 256);
    const glow = new THREE.Mesh(new THREE.CircleGeometry(34, 48), new THREE.MeshBasicMaterial({ map: new THREE.CanvasTexture(glowC), transparent: true, depthWrite: false }));
    glow.rotation.x = -Math.PI / 2;
    glow.position.y = -1.19;
    scene.add(glow);

    /* ---------- animacija po skrolu ---------- */
    const clamp = v => Math.max(0, Math.min(1, v));
    const easeOut = t => 1 - Math.pow(1 - t, 3);
    const easeIO = t => t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
    const tmpQ = new THREE.Quaternion();

    function apply(p, time) {
      for (const pt of parts) {
        const t = easeOut(clamp((p - pt.from) / (pt.to - pt.from)));
        const o = pt.obj;
        if (pt.fade) {
          o.visible = t > 0.001;
          pendMat.transparent = t < 1;
          pendMat.opacity = t;
          continue;
        }
        if (pt.trolley) {
          o.visible = t > 0.001;
          o.position.x = o.userData.home.x - (1 - t) * 10;
          rope.scale.y = Math.max(0.001, t);
          hook.position.y = -(ROPE_L * t) - 0.5;
          hook.rotation.z = reduce ? 0 : Math.sin(time * 0.9) * 0.025 * t;
          continue;
        }
        const k = 1 - t;
        const float = reduce ? 0 : Math.sin(time * 0.7 + pt.seed * 1.7) * 0.35 * k;
        o.position.copy(o.userData.home).addScaledVector(pt.off, k);
        o.position.y += float;
        tmpQ.identity().slerp(pt.rotQ, k);
        o.quaternion.copy(o.userData.homeQ).multiply(tmpQ);
      }
      // kad je sve sklopljeno, kran se lagano okrene
      upper.rotation.y = -0.35 * easeIO(clamp((p - 0.9) / 0.1));
    }

    /* ---------- kamera ---------- */
    let W = 1, H = 1;
    function resize() {
      W = canvas.clientWidth; H = canvas.clientHeight;
      mobile = W <= 768;
      renderer.setSize(W, H, false);
      camera.aspect = W / H;
      if (W > 768) camera.setViewOffset(W, H, -W * 0.17, H * 0.04, W, H);
      else camera.setViewOffset(W, H, 0, H * 0.16, W, H);
      camera.updateProjectionMatrix();
    }
    resize();
    addEventListener('resize', resize);

    const target = V(0, 0, 0);
    function placeCamera(p) {
      const th = 0.95 - 1.25 * easeIO(p);
      const r = mobile ? 150 - 20 * p : 82 - 8 * p;
      const h = 9 - 4 * p;
      target.set((mobile ? 7 : 4) + 3 * p, 13.5, 0);
      camera.position.set(target.x + Math.sin(th) * r, target.y + h, target.z + Math.cos(th) * r);
      camera.lookAt(target);
    }

    /* ---------- petlja: crta samo dok je sekcija na ekranu ---------- */
    let visible = true;
    new IntersectionObserver(es => { visible = es[0].isIntersecting; }).observe(story);
    let shown = 0, time = 0;
    const clock = new THREE.Clock();
    function frame() {
      requestAnimationFrame(frame);
      if (!visible) return;
      const dt = Math.min(clock.getDelta(), 0.1);
      time += dt;
      shown += ((story._p || 0) - shown) * (1 - Math.exp(-dt * 7));   // malo ublaži skrol
      apply(shown, time);
      placeCamera(shown);
      renderer.render(scene, camera);
      if (!story.dataset.ready) { story.dataset.ready = '1'; story.classList.remove('no-webgl'); }
    }
    frame();
