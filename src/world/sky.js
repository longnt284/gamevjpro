import * as THREE from 'three';
import { clamp, sstep, lerp, VOLCANO } from './terrain.js';
import { weatherAt, dayTime } from './clock.js';

const C = (h) => new THREE.Color(h);
// sun height -> [zenith, horizon, light colour, light power, ambient sky, ambient ground, ambient power]
const KEY = [
  [-.35, 0x070d1f, 0x16243c, 0x9db8f0, 1.7, 0x5a78ac, 0x2c3432, 2.1], [-.12, 0x12224a, 0x46466a, 0x9db8f0, 1.5, 0x5f74a4, 0x383430, 1.9], [0, 0x2c4a7c, 0xe08a52, 0xff9a55, 1.3, 0x8a88a4, 0x4a3a2a, 1.4],
  [.16, 0x3a74b4, 0xe6c49a, 0xffcf94, 2.7, 0xa9bcd2, 0x6a5a40, 1.25], [.5, 0x2f78c4, 0xbcd8e2, 0xfff0d8, 3.7, 0xbfd8ee, 0x74684a, 1.45], [1, 0x2a70c0, 0xc2dde6, 0xfff6e6, 4.0, 0xc8def0, 0x786c4c, 1.5]].map((k) => [k[0], C(k[1]), C(k[2]), C(k[3]), k[4], C(k[5]), C(k[6]), k[7]]);
const tmp = new THREE.Color();
export class Sky {
  constructor(scene, noiseTex) {
    this.env = { sun: new THREE.Vector3(), light: new THREE.Vector3(), zenith: C(0), horizon: C(0), sunCol: C(0), fog: C(0), night: 0, wet: 0, wind: .3, rain: 0, flash: 0, ash: 0, day: .5, h: 1 };
    this.scene = scene; scene.fog = new THREE.FogExp2(0xffffff, .002);
    this.hemi = new THREE.HemisphereLight(0xffffff, 0x444422, 1); this.sun = new THREE.DirectionalLight(0xffffff, 3); this.sun.castShadow = true; const s = this.sun.shadow; s.mapSize.set(2048, 2048); s.bias = -.0004; s.normalBias = .05; s.camera.near = 1; s.camera.far = 420; this.setShadow(45); scene.add(this.hemi, this.sun, this.sun.target);
    this.u = { tNoise: { value: noiseTex }, uSun: { value: this.env.sun }, uZen: { value: this.env.zenith }, uHor: { value: this.env.horizon }, uSunCol: { value: this.env.sunCol }, uCloud: { value: .3 }, uNight: { value: 0 }, uT: { value: 0 }, uFlash: { value: 0 }, uAsh: { value: 0 }, uFogC: { value: this.env.fog }, uFogA: { value: 0 } };
    this.dome = new THREE.Mesh(new THREE.SphereGeometry(1, 40, 24), new THREE.ShaderMaterial({ side: THREE.BackSide, depthWrite: false, depthTest: false, fog: false, uniforms: this.u, vertexShader: 'varying vec3 vD; void main(){ vD = position; vec4 p = projectionMatrix * mat4(mat3(viewMatrix)) * vec4(position * 100., 1.); gl_Position = p.xyww; }',
      fragmentShader: /* glsl */`
      varying vec3 vD; uniform sampler2D tNoise; uniform vec3 uSun, uZen, uHor, uSunCol, uFogC; uniform float uCloud, uNight, uT, uFlash, uAsh, uFogA;
      float h1(vec3 p){ p = fract(p * .3183 + .1); p *= 17.; return fract(p.x*p.y*p.z*(p.x+p.y+p.z)); }
      void main(){
        vec3 d = normalize(vD); float y = max(d.y, 0.); vec3 col = mix(uHor, uZen, pow(smoothstep(0., .75, y), .62)); float sd = max(dot(d, uSun), 0.);
        col += uSunCol * (pow(sd, 6.) * .16 + pow(sd, 60.) * .35) * (1. - uCloud * .75) * (1. - uNight); col += uSunCol * smoothstep(.99935, .9996, sd) * 9. * (1. - smoothstep(.75, 1., uCloud)) * step(-.02, uSun.y);
        // stars, milky way, moon
        if (uNight > .01) { vec3 q = d * 190.; vec3 c = floor(q); float s = h1(c); float st = step(.9962, s) * smoothstep(.55, .1, length(fract(q) - .5)) * (.5 + .5 * sin(uT * 2. + s * 900.)); float mw = pow(max(0., 1. - abs(dot(d, normalize(vec3(.5, .35, -.8)))) * 3.2), 2.) * texture2D(tNoise, d.xz * .9 + d.y).r; col += (vec3(.85, .9, 1.) * st * 1.5 + vec3(.16, .17, .26) * mw) * uNight * smoothstep(0., .25, d.y);
          vec3 m = -uSun; float md = dot(d, m); vec3 mt = normalize(cross(m, vec3(0., 1., .01))); vec2 mp = vec2(dot(d, mt), dot(d, cross(mt, m))) / .034; float r = length(mp); float lit = smoothstep(-.2, .5, mp.x * .8 + sqrt(max(0., 1. - r * r)) * .6); col = mix(col, vec3(.95, .93, .85) * (.6 + .6 * texture2D(tNoise, mp * .16 + .3).g) * lit * 1.5 + .02, smoothstep(1., .94, r) * uNight); col += vec3(.32, .4, .6) * pow(max(md, 0.), 90.) * .5 * uNight; }
        // two cloud decks
        float cv = 0., lit2 = 0.; if (d.y > .015) { vec2 p = d.xz / (d.y + .12); float a = texture2D(tNoise, p * .055 + uT * .0011).r * .6 + texture2D(tNoise, p * .15 - uT * .0017).g * .28 + texture2D(tNoise, p * .42 + uT * .003).b * .12; float a2 = texture2D(tNoise, (p + uSun.xz * .35) * .055 + uT * .0011).r * .6 + texture2D(tNoise, (p + uSun.xz * .2) * .15 - uT * .0017).g * .28 + .06; float th = mix(.66, .22, uCloud); cv = smoothstep(th, th + .24, a) * smoothstep(.015, .16, d.y); lit2 = clamp((a - a2) * 3.4 + .5, 0., 1.); }
        vec3 cc = mix(mix(uHor, uZen, .45) * .62, uHor * .55 + uSunCol * .3, lit2); cc = mix(cc, vec3(dot(cc, vec3(.33))) * .62, smoothstep(.6, 1., uCloud)); cc += uSunCol * pow(sd, 12.) * .5 * (1. - cv * .8); cc = mix(cc, vec3(.2, .15, .13) * (1. - uNight * .8), uAsh * .75);
        col = mix(col, cc, cv * .93); col += vec3(.62, .7, 1.) * uFlash * (.35 + cv);
        col = mix(col, uFogC, clamp(uFogA + (1. - smoothstep(-.02, .2 + uFogA * .3, d.y)) * .82, 0., 1.)); gl_FragColor = vec4(col, 1.);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }` }));
    this.dome.renderOrder = -10; this.dome.frustumCulled = false; scene.add(this.dome);
    this.wet = 0; this.boltT = 4; this.onThunder = () => {}; this.initRain(scene); this.initPlume(scene, noiseTex); this.initBolt(scene);
  }
  setShadow(r) { if (this.sr === r) return; this.sr = r; const c = this.sun.shadow.camera; c.left = c.bottom = -r; c.right = c.top = r; c.updateProjectionMatrix(); this.sun.shadow.normalBias = r * .0011; }
  initRain(scene) {
    const n = 3200, g = new THREE.InstancedBufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute([-.5, 0, 0, .5, 0, 0, -.5, 1, 0, .5, 1, 0], 3)); g.setIndex([0, 1, 2, 1, 3, 2]); const s = new Float32Array(n * 4); for (let i = 0; i < n * 4; i++) s[i] = Math.random(); g.setAttribute('aS', new THREE.InstancedBufferAttribute(s, 4)); g.instanceCount = 0; this.rainN = n;
    this.ru = { uT: { value: 0 }, uC: { value: new THREE.Vector3() }, uCol: { value: C(0xffffff) }, uA: { value: 0 }, uW: { value: .2 }, uAsh: { value: 0 }, uS: { value: 1 } };
    this.rain = new THREE.Mesh(g, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: this.ru, side: THREE.DoubleSide, vertexShader: /* glsl */`
      attribute vec4 aS; uniform float uT, uW, uAsh, uS; uniform vec3 uC; varying float vA; varying vec2 vP;
      void main(){ float sp = mix(26. + aS.w * 9., 1.1 + aS.w, uAsh); vec3 box = vec3(38., 24., 38.) * uS; vec3 vel = vec3(uW * mix(9., 1.8, uAsh), -sp, uW * 3.); vec3 p = aS.xyz * box + vel * uT + (uAsh > .5 ? vec3(sin(uT + aS.x * 40.), 0., cos(uT * .8 + aS.y * 40.)) * .5 : vec3(0.)); p = mod(p - uC, box) - box * .5 + uC; vec3 dir = normalize(vel); vec3 toC = normalize(cameraPosition - p); vec3 side = normalize(cross(dir, toC)); float L = mix(.75, .05, uAsh) * uS, w = mix(.012, .05, uAsh) * uS;
        vec3 q = p + side * position.x * w - dir * position.y * L; vP = position.xy; vA = smoothstep(19. * uS, 11. * uS, length(p - uC)); gl_Position = projectionMatrix * viewMatrix * vec4(q, 1.); }`,
      fragmentShader: 'uniform vec3 uCol; uniform float uA; varying float vA; varying vec2 vP; void main(){ gl_FragColor = vec4(uCol, uA * vA * (1. - abs(vP.x) * 1.4)); }' })); this.rain.frustumCulled = false; this.rain.renderOrder = 5; scene.add(this.rain);
  }
  initPlume(scene, tex) {
    const n = 46, g = new THREE.InstancedBufferGeometry(); g.copy(new THREE.PlaneGeometry(1, 1)); const s = new Float32Array(n * 4); for (let i = 0; i < n; i++) { s[i * 4] = i / n; s[i * 4 + 1] = Math.random(); s[i * 4 + 2] = Math.random(); s[i * 4 + 3] = Math.random(); } g.setAttribute('aS', new THREE.InstancedBufferAttribute(s, 4)); g.instanceCount = n;
    this.pu = { uT: { value: 0 }, tNoise: { value: tex }, uCol: { value: C(0x555555) }, uGlow: { value: 1 }, uP: { value: new THREE.Vector3(VOLCANO.x, 78, VOLCANO.z) }, uFogC: { value: this.env.fog }, uFogD: { value: .001 } };
    const m = new THREE.Mesh(g, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: this.pu, vertexShader: /* glsl */`attribute vec4 aS; uniform float uT; uniform vec3 uP; varying vec2 vU; varying float vL, vK, vD; void main(){ float l = fract(aS.x + uT * .016); vL = l; vK = aS.y; vec3 p = uP + vec3((aS.y - .5) * 26. + l * l * 210., 10. + pow(l, .72) * 190., (aS.z - .5) * 26. + l * l * 80.); float s = 26. + l * 150.; vU = position.xy + .5; float a = aS.w * 6.28 + uT * .05 * (aS.y - .5); vec2 q = mat2(cos(a), -sin(a), sin(a), cos(a)) * position.xy * s; vec4 mv = viewMatrix * vec4(p, 1.); mv.xy += q; vD = -mv.z; gl_Position = projectionMatrix * mv; }`,
      fragmentShader: /* glsl */`uniform sampler2D tNoise; uniform vec3 uCol, uFogC; uniform float uGlow, uT, uFogD; varying vec2 vU; varying float vL, vK, vD; void main(){ float r = length(vU - .5) * 2.; float n = texture2D(tNoise, vU * .5 + vK).r; float a = smoothstep(1., .25, r + (n - .5) * .9) * smoothstep(0., .05, vL) * smoothstep(1., .5, vL) * .5; vec3 c = uCol * (.55 + .75 * n) + vec3(1.5, .42, .08) * uGlow * smoothstep(.16, 0., vL); float f = exp(-uFogD * uFogD * vD * vD); gl_FragColor = vec4(mix(uFogC, c, f), a * mix(.35, 1., f));
      #include <tonemapping_fragment>
      #include <colorspace_fragment>
      }` })); m.frustumCulled = false; m.renderOrder = 2; scene.add(m);
    this.lava = new THREE.Mesh(new THREE.CircleGeometry(VOLCANO.crater * .82, 32).rotateX(-Math.PI / 2), new THREE.ShaderMaterial({ uniforms: { uT: this.pu.uT, tNoise: { value: tex } }, vertexShader: 'varying vec2 v; void main(){ v = position.xz; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }', fragmentShader: `uniform sampler2D tNoise; uniform float uT; varying vec2 v; void main(){ float n = texture2D(tNoise, v * .012 + uT * .004).r + texture2D(tNoise, v * .03 - uT * .006).g - 1.; gl_FragColor = vec4(mix(vec3(.12, .03, .02), vec3(2.6, .75, .1), smoothstep(-.12, .16, n)), 1.);
      #include <tonemapping_fragment>
      #include <colorspace_fragment>
      }` })); this.lava.position.set(VOLCANO.x, 100, VOLCANO.z); scene.add(this.lava);
  }
  initBolt(scene) { this.bolt = new THREE.Mesh(new THREE.BufferGeometry(), new THREE.MeshBasicMaterial({ color: 0xdfe8ff, fog: false, transparent: true })); this.bolt.material.color.multiplyScalar(4); this.bolt.visible = false; this.bolt.frustumCulled = false; scene.add(this.bolt); }
  strike(cam) {
    const a = Math.random() * 6.28, d = 160 + Math.random() * 260, x = cam.x + Math.sin(a) * d, z = cam.z + Math.cos(a) * d, v = [], path = (x0, y0, z0, y1, w, br) => { let px = x0, py = y0, pz = z0; const n = Math.ceil((y0 - y1) / 9); for (let i = 0; i < n; i++) { const nx = px + (Math.random() - .5) * 13, ny = py - 9, nz = pz + (Math.random() - .5) * 13, k = w * (1 - (i / n) * .5); v.push(px - k, py, pz, px + k, py, pz, nx, ny, nz, px, py, pz - k, px, py, pz + k, nx, ny, nz); if (br && Math.random() < .16) path(nx, ny, nz, ny - 40, w * .45, 0); px = nx; py = ny; pz = nz; } };
    path(x, 210, z, 0, .9, 1); this.bolt.geometry.dispose(); this.bolt.geometry = new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute(v, 3)); this.bolt.visible = true; this.bolt.material.side = THREE.DoubleSide; this.env.flash = 1; this.onThunder(d);
  }
  update(dt, time, cam, focus, size) {
    const e = this.env, W = weatherAt(time), d = dayTime(time), a = (d - .25) * 2 * Math.PI, h = Math.sin(a); e.day = d; e.h = h; e.W = W; e.sun.set(Math.cos(a) * .86, h, .42 * Math.cos(a * .5 + .4) + .12).normalize(); const sy = e.sun.y;
    let i = 0; while (i < KEY.length - 2 && sy > KEY[i + 1][0]) i++; const A = KEY[i], B = KEY[i + 1], k = clamp((sy - A[0]) / (B[0] - A[0])); e.zenith.lerpColors(A[1], B[1], k); e.horizon.lerpColors(A[2], B[2], k); e.sunCol.lerpColors(A[3], B[3], k); const pw = lerp(A[4], B[4], k), grey = W.cloud * .75; e.night = sstep(.05, -.2, sy);
    const lum = (c) => c.r * .3 + c.g * .55 + c.b * .15, mute = (c, q, m) => { const l = lum(c) * m; c.lerp(tmp.setRGB(l, l * 1.02, l * 1.06), q); }; mute(e.zenith, grey * .85, .82); mute(e.horizon, grey * .6, .84); if (W.ash) { e.horizon.lerp(tmp.setRGB(.28, .19, .15).multiplyScalar(lerp(1, .12, e.night)), W.ash * .75); e.zenith.lerp(tmp.setRGB(.13, .1, .1).multiplyScalar(lerp(1, .2, e.night)), W.ash * .7); }
    e.fog.copy(e.horizon).lerp(e.zenith, .12); this.scene.fog.color.copy(e.fog); this.scene.fog.density = lerp(.0021, .0098, W.fog) * (1 + .25 * e.night) + (sstep(.22, .02, Math.abs(sy - .06)) * .0011);
    e.flash = Math.max(0, e.flash - dt * 3.6); if (e.flash < .35) this.bolt.visible = false; else this.bolt.material.opacity = e.flash; if (W.bolt > .5) { this.boltT -= dt; if (this.boltT <= 0) { this.boltT = 3 + Math.random() * 9; this.strike(cam.position); } }
    e.wet = this.wet = clamp(this.wet + (W.rain > .1 ? dt * .06 * (1 + W.rain) : -dt * .022)); e.rain = W.rain; e.wind = W.wind; e.ash = W.ash;
    e.light.copy(e.sun); if (sy < -.03) e.light.negate(); const L = this.sun; const dir = e.light; if (dir.y < .14) { dir.y = .14; dir.normalize(); } const fade = sstep(.0, .09, Math.abs(sy + .03)); L.color.copy(e.sunCol); L.intensity = pw * (1 - W.cloud * .62) * (1 - W.ash * .4) * lerp(.25, 1, fade); this.hemi.color.lerpColors(A[5], B[5], k); this.hemi.groundColor.lerpColors(A[6], B[6], k); mute(this.hemi.color, grey * .5, 1); this.hemi.intensity = lerp(A[7], B[7], k) * (1 + W.cloud * .12) + e.flash * 2.2;
    const r = this.sr, tx = (r * 2) / 2048; L.target.position.copy(focus); // snap to texels so shadows stay calm
    L.target.position.x = Math.round(focus.x / tx / 4) * tx * 4; L.target.position.z = Math.round(focus.z / tx / 4) * tx * 4; L.position.copy(L.target.position).addScaledVector(dir, 200);
    const u = this.u; u.uCloud.value = W.cloud; u.uNight.value = e.night; u.uT.value = time; u.uFlash.value = e.flash; u.uAsh.value = W.ash; u.uFogA.value = W.fog * .62;
    const p = Math.max(W.rain, W.ash), ash = W.ash > W.rain ? 1 : 0; this.rain.geometry.instanceCount = Math.round(this.rainN * p * (this.quality ?? 1)); this.rain.visible = p > .02; this.ru.uT.value = time % 1000; this.ru.uC.value.copy(cam.position); this.ru.uW.value = W.wind; this.ru.uAsh.value = ash; this.ru.uS.value = clamp(size / 3, .5, 2.4); this.ru.uA.value = ash ? .7 : .34; this.ru.uCol.value.copy(ash ? tmp.setRGB(.22, .2, .19) : e.horizon).multiplyScalar(ash ? 1 : 1.25);
    this.pu.uT.value = time; this.pu.uCol.value.setRGB(.34, .32, .32).multiplyScalar(lerp(.85, .14, e.night)); this.pu.uGlow.value = lerp(.35, 1.3, e.night); this.pu.uFogD.value = this.scene.fog.density * .55;
  }
}
