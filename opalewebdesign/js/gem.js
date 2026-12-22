/* La gemme : le « O » du logo OpaleWebDesign, reconstruit en 3D.
   WebGL2 sans librairie. La page expose des emplacements (data-gem) ;
   la gemme voyage de l'un à l'autre au fil du défilement. */
(() => {
  'use strict';

  /* ---------- 1. Géométrie : les facettes exactes du logo ---------- */
  const U = 547;
  const PT = {
    a: [0, 547, 0.07], b: [176, 547, 0.07], c: [383, 337, 0.07], d: [383, 0, 0.07],
    i0: [0, 347, 0.19], i1: [148, 243, 0.19],
    m0: [126, 449, 0.27], m1: [240, 405, 0.22], m2: [280, 297, 0.27], m3: [327, 180, 0.2], m4: [253, 0, 0.29]
  };
  const at = (k, sx, sy, sz) => ({ p: [PT[k][0] / U * sx, PT[k][1] / U * sy, PT[k][2] * sz], inner: k[0] === 'i' ? 1 : 0 });

  function buildFacets() {
    const F = [];
    for (const sz of [1, -1]) {
      for (const sy of [1, -1]) {
        F.push([at('a', 1, sy, sz), at('m0', 1, sy, sz), at('i0', 1, sy, sz), at('m0', -1, sy, sz)]);
        for (const sx of [1, -1])
          for (const f of ['a b m0', 'm0 i1 i0', 'b m1 m0', 'm0 m1 m2 i1', 'b c m1', 'm1 c m2', 'm2 c m3', 'i1 m2 m3 m4', 'c d m3'])
            F.push(f.split(' ').map(k => at(k, sx, sy, sz)));
      }
      for (const sx of [1, -1]) {
        F.push([at('d', sx, 1, sz), at('m3', sx, 1, sz), at('m4', sx, 1, sz), at('m3', sx, -1, sz)]);
        F.push([at('i1', sx, 1, sz), at('m4', sx, 1, sz), at('i1', sx, -1, sz)]);
      }
    }
    const wall = (k1, k2, s1, s2) => F.push([at(k1, s1[0], s1[1], 1), at(k2, s2[0], s2[1], 1), at(k2, s2[0], s2[1], -1), at(k1, s1[0], s1[1], -1)]);
    for (const sx of [1, -1]) {
      for (const sy of [1, -1]) {
        wall('a', 'b', [sx, sy], [sx, sy]); wall('b', 'c', [sx, sy], [sx, sy]); wall('c', 'd', [sx, sy], [sx, sy]);
        wall('i0', 'i1', [sx, sy], [sx, sy]);
      }
      wall('i1', 'i1', [sx, 1], [sx, -1]);
    }
    return F;
  }

  const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
  const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
  const norm = a => { const l = Math.hypot(...a) || 1; return a.map(x => x / l); };

  function buildMesh() {
    const out = [];
    let r = 7;
    const rand = () => (r = (r * 16807) % 2147483647) / 2147483647;
    for (const f of buildFacets()) {
      const n = f.length;
      const c = [0, 1, 2].map(i => f.reduce((s, v) => s + v.p[i], 0) / n);
      let N = norm(n === 4 ? cross(sub(f[2].p, f[0].p), sub(f[3].p, f[1].p)) : cross(sub(f[1].p, f[0].p), sub(f[2].p, f[0].p)));
      const inner = f.every(v => v.inner);
      const ref = Math.abs(N[2]) > 0.05 ? [0, 0, Math.sign(c[2])] : [c[0] * (inner ? -1 : 1), c[1] * (inner ? -1 : 1), 0];
      if (N[0] * ref[0] + N[1] * ref[1] + N[2] * ref[2] < 0) N = N.map(x => -x);
      const seed = rand();
      const tris = n === 3 ? [[0, 1, 2, 0]] : [[0, 1, 2, 1], [0, 2, 3, 2]];
      for (const [i, j, k, hide] of tris) {
        // l'arête diagonale d'un quadrilatère est masquée
        const m = [0, hide === 1 ? 1 : 0, hide === 2 ? 1 : 0];
        [i, j, k].forEach((vi, q) => {
          const b = [m[0], m[1], m[2]]; b[q] += 1;
          out.push(...f[vi].p, ...N, ...c, ...b, seed, f[vi].inner);
        });
      }
    }
    return new Float32Array(out);
  }

  /* ---------- 2. Shaders ---------- */
  const VS = `#version 300 es
  precision highp float;
  layout(location=0) in vec3 aP; layout(location=1) in vec3 aN; layout(location=2) in vec3 aC;
  layout(location=3) in vec3 aB; layout(location=4) in vec2 aS;
  uniform mat3 uR; uniform vec2 uCenter, uRes; uniform float uScale, uRough, uExplode, uTime;
  out vec3 vP, vN, vV, vB; out float vSeed;
  mat3 rot(vec3 a, float t){ float c=cos(t), s=sin(t), k=1.-c;
    return mat3(c+a.x*a.x*k, a.y*a.x*k+a.z*s, a.z*a.x*k-a.y*s,
                a.x*a.y*k-a.z*s, c+a.y*a.y*k, a.z*a.y*k+a.x*s,
                a.x*a.z*k+a.y*s, a.y*a.z*k-a.x*s, c+a.z*a.z*k); }
  void main(){
    float seed=aS.x, inner=aS.y;
    vec3 p=aP;
    // pierre brute : le centre se referme, la surface se bosselle
    p.xy*=mix(1., .03, uRough*inner);
    p.z*=1.+uRough*(.6+1.9*inner);
    p+=uRough*.06*vec3(sin(p.y*7.+p.z*9.+1.), sin(p.x*8.-p.z*7.+2.), sin(p.x*6.+p.y*9.));
    p.y*=1.-.16*uRough;
    vec3 ax=normalize(vec3(seed-.5, fract(seed*7.3)-.5, fract(seed*3.7)-.45));
    mat3 r=rot(ax, uExplode*(seed-.5)*2.4 + uExplode*.12*sin(uTime*.7+seed*20.));
    vec3 c=aC;
    p=mix(p, c+r*(p-c), step(.0001,uExplode));
    vec3 dir=normalize(vec3(c.xy*1.25, 0.)+aN*.55);
    p+=dir*uExplode*(.12+.75*fract(seed*5.1));
    vec3 v=uR*p;
    vP=aP; vV=v; vB=aB; vSeed=seed;
    vN=uR*(uExplode>.0001 ? r*aN : aN);
    float w=(5.-v.z)/5.;
    vec2 ndc=(uCenter+v.xy*uScale/w)/uRes*2.-1.;
    gl_Position=vec4(ndc*w, -v.z*.25*w, w);
  }`;

  const FS = `#version 300 es
  precision highp float;
  in vec3 vP, vN, vV, vB; in float vSeed; out vec4 o;
  uniform vec3 uDeep, uMid, uLight, uFlash, uLine; uniform float uRough, uWire, uPolish, uTime, uPx;
  vec2 h2(vec2 p){ p=vec2(dot(p,vec2(127.1,311.7)),dot(p,vec2(269.5,183.3))); return fract(sin(p)*43758.5453); }
  vec3 env(vec3 d){
    float t=d.y*.5+.5;
    vec3 c=mix(uDeep, uMid, smoothstep(.12,.55,t));
    c=mix(c, uLight, smoothstep(.55,.95,t));
    float key=smoothstep(.72,.9,dot(d,normalize(vec3(-.55,.62,.56))));
    float rim=smoothstep(.8,.93,dot(d,normalize(vec3(.8,-.25,.5))));
    float strip=smoothstep(.1,.04,abs(d.x*.8+d.y*.35-.42))*smoothstep(-.3,.4,d.y+.3);
    return c+key*.95+rim*mix(uFlash,vec3(1.),.25)*.75+strip*.4;
  }
  void main(){
    vec3 N=normalize(vN);
    vec3 G=cross(dFdx(vV),dFdy(vV));
    if(uRough>.001 && dot(G,G)>0.) { G=normalize(G); if(dot(G,N)<0.) G=-G; N=normalize(mix(N,G,smoothstep(0.,.25,uRough))); }
    if(N.z<0.) N=-N;
    vec3 V=normalize(vec3(-vV.xy*.12,1.));
    float ndv=clamp(dot(N,V),0.,1.);
    float fres=.1+.9*pow(1.-ndv,4.);

    // arêtes, épaisseur constante en pixels
    vec3 e=vB/max(fwidth(vB),vec3(1e-5));
    float d=min(e.x,min(e.y,e.z));
    float w=mix(.55,1.05,uWire)*uPx;
    float line=1.-smoothstep(w-.6,w+.9,d);

    // jeu de couleurs de l'opale : des cellules internes qui s'allument selon l'angle
    vec3 T=refract(-V,N,1./1.46);
    vec2 q=(vP.xy+T.xy*.85/(-T.z)*(.5+vSeed*.5))*3.1+vP.z*1.7;
    vec2 g=floor(q), f=fract(q); float best=9., sec=9.; vec2 id=vec2(0.);
    for(int y=-1;y<=1;y++) for(int x=-1;x<=1;x++){
      vec2 k=vec2(x,y), hh=h2(g+k); float l=length(k+hh-f);
      if(l<best){ sec=best; best=l; id=hh; } else if(l<sec) sec=l;
    }
    float ph=id.x*6.28+dot(T.xy,vec2(cos(id.y*6.28),sin(id.y*6.28)))*7.+N.x*4.+N.y*3.;
    float fl=pow(.5+.5*cos(ph),2.)*smoothstep(0.,.3,sec-best);
    vec3 hue=mix(uFlash,uLight,smoothstep(.2,.8,id.y));
    hue=mix(hue, vec3(.98,.55,.72), step(.74,id.x)*.8);
    hue=mix(hue, vec3(.45,.98,.72), step(id.x,.2)*.65);

    vec3 body=env(normalize(T+vec3(0.,.5+.4*(vSeed-.5),0.)));
    body=mix(body, mix(uDeep,uMid,vSeed*1.15), .55);
    body=mix(body, uLight, .1+.16*vSeed);          // voile laiteux
    vec3 col=mix(body, hue, fl*.8);
    col=mix(col, env(reflect(-V,N)), clamp(fres+.24,0.,1.));
    col=mix(col, uLine, line*.6);

    // avant le polissage : facettes mates
    float lam=clamp(dot(N,normalize(vec3(-.45,.7,.6))),0.,1.);
    vec3 matte=mix(uDeep, uLight, .12+.72*lam*lam);
    matte=mix(matte, uLine, line*.35);
    vec3 stone=mix(uDeep, uLight, .16+.55*lam)*(.97+.06*h2(floor(vP.xy*220.)).x);
    matte=mix(matte, stone, uRough);
    col=mix(matte, col, uPolish);

    // plan : les faces disparaissent une à une, restent les arêtes
    if(uWire>.001 && vSeed<uWire*1.02){ if(line<.35) discard; o=vec4(uLine,1.)*min(1.,line*1.3); return; }
    o=vec4(clamp(col,0.,1.),1.);
  }`;

  // lumière colorée projetée sur le fond par la gemme
  const VS2 = `#version 300 es
  layout(location=0) in vec2 aQ; uniform vec2 uCenter,uRes; uniform float uScale; out vec2 v;
  void main(){ v=aQ; vec2 p=uCenter+(aQ*vec2(1.75,1.35)+vec2(.42,-.42))*uScale; gl_Position=vec4(p/uRes*2.-1.,.99,1.); }`;
  const FS2 = `#version 300 es
  precision highp float; in vec2 v; out vec4 o; uniform vec3 uFlash,uMid; uniform float uTime,uGlow;
  vec2 h2(vec2 p){ p=vec2(dot(p,vec2(127.1,311.7)),dot(p,vec2(269.5,183.3))); return fract(sin(p)*43758.5453); }
  void main(){
    vec2 u=vec2(v.x+v.y*.55, v.y)*2.3; vec2 g=floor(u),f=fract(u); float a=9.,b=9.;
    for(int y=-1;y<=1;y++) for(int x=-1;x<=1;x++){ vec2 k=vec2(x,y),h=h2(g+k); h=.5+.42*sin(uTime*.35+6.28*h); float l=length(k+h-f); if(l<a){b=a;a=l;}else if(l<b)b=l; }
    float c=smoothstep(.34,.0,b-a); c=c*c;
    float fall=smoothstep(1.,.12,length(v));
    float al=(c*.62+.13)*fall*uGlow;
    o=vec4(mix(uMid,uFlash,.75+.25*c)*al,al);
  }`;

  /* ---------- 3. Mise en place ---------- */
  const canvas = document.getElementById('gem');
  const gl = canvas && canvas.getContext('webgl2', { alpha: true, antialias: true, premultipliedAlpha: true, powerPreference: 'high-performance' });
  const Gem = window.Gem = { ok: false, look: null, setPalette() {}, kick() {} };
  if (!gl) return;

  const compile = (vs, fs) => {
    const p = gl.createProgram();
    for (const [t, s] of [[gl.VERTEX_SHADER, vs], [gl.FRAGMENT_SHADER, fs]]) {
      const sh = gl.createShader(t); gl.shaderSource(sh, s); gl.compileShader(sh);
      if (!gl.getShaderParameter(sh, gl.COMPILE_STATUS)) { console.error(gl.getShaderInfoLog(sh)); return null; }
      gl.attachShader(p, sh);
    }
    gl.linkProgram(p);
    if (!gl.getProgramParameter(p, gl.LINK_STATUS)) { console.error(gl.getProgramInfoLog(p)); return null; }
    const u = {};
    for (let i = 0, n = gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS); i < n; i++) { const a = gl.getActiveUniform(p, i).name; u[a] = gl.getUniformLocation(p, a); }
    return { p, u };
  };

  let A, B, vaoA, vaoB, count;
  function init() {
    A = compile(VS, FS); B = compile(VS2, FS2);
    if (!A || !B) return false;
    const mesh = buildMesh(), stride = 14 * 4; count = mesh.length / 14;
    vaoA = gl.createVertexArray(); gl.bindVertexArray(vaoA);
    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ARRAY_BUFFER, mesh, gl.STATIC_DRAW);
    [[3, 0], [3, 3], [3, 6], [3, 9], [2, 12]].forEach(([n, off], i) => { gl.enableVertexAttribArray(i); gl.vertexAttribPointer(i, n, gl.FLOAT, false, stride, off * 4); });
    vaoB = gl.createVertexArray(); gl.bindVertexArray(vaoB);
    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), gl.STATIC_DRAW);
    gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
    return true;
  }
  if (!init()) return;
  Gem.ok = true;
  document.documentElement.classList.add('gl');

  const calm = matchMedia('(prefers-reduced-motion: reduce)');
  const lerp = (a, b, t) => a + (b - a) * t;
  const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
  const ease = t => { t = clamp(t); return t * t * (3 - 2 * t); };

  /* Palette : suit la teinte du site, en fondu */
  const rgb = h => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16) / 255);
  const pal = { cur: null, to: null };
  Gem.setPalette = o => { pal.to = Object.fromEntries(Object.entries(o).map(([k, v]) => [k, rgb(v)])); if (!pal.cur) pal.cur = JSON.parse(JSON.stringify(pal.to)); Gem.kick(); };

  /* Allure de la gemme à chaque emplacement */
  const LOOK = {
    hero:     { yaw: -0.32, pitch: 0.1, polish: 1, glow: 1 },
    services: { yaw: 6.0, pitch: 0.08, polish: 1, glow: 0 },
    demos:    { yaw: 6.5, pitch: 0.12, polish: 1, explode: 1, glow: 0 },
    methode:  { yaw: 6.75, pitch: 0.14, polish: 1, glow: 0 },
    teinte:   { yaw: 12.3, pitch: 0.06, polish: 1, glow: 0 },
    questions:{ yaw: 12.9, pitch: 0.1, polish: 1, glow: 0 },
    contact:  { yaw: 18.6, pitch: 0.08, polish: 1, glow: 0 }
  };
  // Méthode : brut, plan, taille, assemblage, éclat
  const STEPS = [
    { rough: 1, wire: 0, explode: 0, polish: 0.0 },
    { rough: 0, wire: 1, explode: 0, polish: 0.0 },
    { rough: 0, wire: 0, explode: 0, polish: 0.12 },
    { rough: 0, wire: 0, explode: 0.62, polish: 0.75 },
    { rough: 0, wire: 0, explode: 0, polish: 1 }
  ];
  Gem.step = 0; // renseigné par main.js, valeur continue de 0 à 4

  function stepState() {
    const s = clamp(Gem.step, 0, STEPS.length - 1), i = Math.min(STEPS.length - 2, Math.floor(s)), t = ease((s - i - 0.2) / 0.6);
    const o = {}; for (const k in STEPS[0]) o[k] = lerp(STEPS[i][k], STEPS[i + 1][k], t);
    return o;
  }

  let slots = [], vw = 0, vh = 0, dpr = 1;
  function measure() {
    vw = canvas.clientWidth; vh = canvas.clientHeight;
    dpr = Math.min(devicePixelRatio || 1, vw < 700 ? 2 : 1.75);
    const W = Math.round(vw * dpr), H = Math.round(vh * dpr);
    if (canvas.width !== W || canvas.height !== H) { canvas.width = W; canvas.height = H; }
    const y = scrollY;
    slots = [...document.querySelectorAll('[data-gem]')].filter(e => e.offsetParent !== null && e.offsetHeight).map(el => {
      const r = el.getBoundingClientRect(), pin = el.closest('[data-pin]');
      let from, to;
      if (pin) { const p = pin.getBoundingClientRect(); from = p.top + y; to = p.bottom + y - innerHeight; }
      else from = to = Math.max(0, r.top + y + r.height / 2 - innerHeight / 2);
      return { el, name: el.dataset.gem, from, to: Math.max(from, to) };
    });
    Gem.kick();
  }

  const mouse = { x: 0, y: 0, sx: 0, sy: 0 };
  addEventListener('pointermove', e => { mouse.x = e.clientX / innerWidth * 2 - 1; mouse.y = e.clientY / innerHeight * 2 - 1; }, { passive: true });

  const look = { yaw: 0, pitch: 0 }; // orientation demandée par une prestation survolée
  let intro = calm.matches ? 1 : 0, last = 0, clock = 0, raf = 0, drawn = false, spin = 0;
  Gem.pulse = () => { if (!calm.matches) spin += Math.PI * 2; };

  function frame(now) {
    raf = 0;
    const dt = Math.min(0.05, (now - last) / 1000 || 0.016); last = now;
    if (!calm.matches) clock += dt;
    if (!slots.length || !pal.cur) return loop();

    const s = scrollY;
    let i = 0; while (i < slots.length - 1 && s > slots[i].to) i++;
    // i : premier emplacement non dépassé ; on interpole depuis le précédent
    let a = slots[i], b = a, u = 0;
    if (s < a.from && i > 0) { b = a; a = slots[i - 1]; 
      // deux emplacements éloignés : la gemme sort avec la page et réapparaît plus bas, sans traverser le texte
      const gap = b.from - a.to, x = (s - a.to) / gap;
      u = gap > innerHeight + (a.el.offsetHeight + b.el.offsetHeight) * 0.6 ? +(x > 0.5) : ease(x); }
    const ra = a.el.getBoundingClientRect(), rb = b === a ? ra : b.el.getBoundingClientRect();
    const cx = lerp(ra.left + ra.width / 2, rb.left + rb.width / 2, u);
    const cy = lerp(ra.top + ra.height / 2, rb.top + rb.height / 2, u);
    const h = lerp(ra.height, rb.height, u) * (1 - 0.3 * Math.sin(Math.PI * u));

    const st = n => { const l = LOOK[n]; return { rough: 0, wire: 0, explode: 0, ...l, ...(n === 'methode' ? stepState() : null) }; };
    const la = st(a.name), lb = st(b.name), S = {};
    for (const k in la) S[k] = lerp(la[k], lb[k], u);

    const k = 1 - Math.exp(-dt * 6);
    const want = Gem.look && a.name === 'services' && b === a || Gem.look && (a.name === 'services' || b.name === 'services') ? Gem.look : { yaw: 0, pitch: 0 };
    look.yaw = lerp(look.yaw, want.yaw, k); look.pitch = lerp(look.pitch, want.pitch, k);
    mouse.sx = lerp(mouse.sx, calm.matches ? 0 : mouse.x, k); mouse.sy = lerp(mouse.sy, calm.matches ? 0 : mouse.y, k);
    spin = lerp(spin, 0, 1 - Math.exp(-dt * 2.2));
    if (intro < 1) intro = Math.min(1, intro + dt / 1.7);
    const io = 1 - Math.pow(1 - intro, 4);
    for (const n in pal.to) for (let c = 0; c < 3; c++) pal.cur[n][c] = lerp(pal.cur[n][c], pal.to[n][c], 1 - Math.exp(-dt * 4));

    const yaw = S.yaw + look.yaw + spin + mouse.sx * 0.32 + Math.sin(clock * 0.55) * 0.2 - (1 - io) * 4.2;
    const pitch = S.pitch + look.pitch + mouse.sy * 0.22 + Math.sin(clock * 0.43 + 1) * 0.06;
    const size = h * 0.5 * lerp(0.3, 1, io);

    gl.viewport(0, 0, canvas.width, canvas.height);
    gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
    const seen = cy + size * 2.4 > 0 && cy - size * 2.4 < vh && size > 2;
    if (seen) {
      const cyaw = Math.cos(yaw), syaw = Math.sin(yaw), cp = Math.cos(pitch), sp = Math.sin(pitch);
      const R = [cyaw, sp * syaw, -cp * syaw, 0, cp, sp, syaw, -sp * cyaw, cp * cyaw];
      const uni = P => {
        gl.uniform2f(P.u.uCenter, cx * dpr, (vh - cy) * dpr); gl.uniform2f(P.u.uRes, canvas.width, canvas.height);
        gl.uniform1f(P.u.uScale, size * dpr); gl.uniform1f(P.u.uTime, clock);
        for (const n in pal.cur) if (P.u[n]) gl.uniform3fv(P.u[n], pal.cur[n]);
      };
      gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
      if (S.glow > 0.01) {
        gl.disable(gl.DEPTH_TEST); gl.useProgram(B.p); uni(B); gl.uniform1f(B.u.uGlow, S.glow * io);
        gl.bindVertexArray(vaoB); gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
      }
      gl.enable(gl.DEPTH_TEST); gl.useProgram(A.p); uni(A);
      gl.uniformMatrix3fv(A.u.uR, false, R);
      gl.uniform1f(A.u.uRough, S.rough); gl.uniform1f(A.u.uWire, S.wire); gl.uniform1f(A.u.uPx, dpr);
      gl.uniform1f(A.u.uExplode, calm.matches && a.name !== 'demos' ? 0 : S.explode * (vw < 760 && a.name === 'methode' ? 0.4 : 1)); gl.uniform1f(A.u.uPolish, S.polish);
      gl.bindVertexArray(vaoA); gl.drawArrays(gl.TRIANGLES, 0, count);
    }
    drawn = seen;
    loop();
  }
  let idle = 0;
  function loop() {
    if (document.hidden || raf) return;
    // au repos (mouvement réduit ou gemme hors champ), on s'arrête jusqu'au prochain événement
    idle = drawn && !calm.matches ? 0 : idle + 1;
    if (idle < 40) raf = requestAnimationFrame(frame);
  }
  Gem.kick = () => { idle = 0; if (!raf && !document.hidden) raf = requestAnimationFrame(frame); };
  addEventListener('scroll', Gem.kick, { passive: true });
  document.addEventListener('visibilitychange', Gem.kick);
  addEventListener('resize', measure);
  const watch = new ResizeObserver(measure); watch.observe(document.body); watch.observe(canvas);
  if (document.fonts) document.fonts.ready.then(measure);
  canvas.addEventListener('webglcontextlost', e => { e.preventDefault(); document.documentElement.classList.remove('gl'); });
  canvas.addEventListener('webglcontextrestored', () => { if (init()) { document.documentElement.classList.add('gl'); measure(); } });
  measure();
})();
