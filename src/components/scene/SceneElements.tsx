import { Html } from '@react-three/drei';
import { useFrame } from '@react-three/fiber';
import { useMemo, useRef } from 'react';
import {
  AdditiveBlending,
  NormalBlending,
  BufferAttribute,
  BufferGeometry,
  CanvasTexture,
  Color,
  DoubleSide,
  Group,
  LineBasicMaterial,
  LineLoop,
  Mesh,
  MeshBasicMaterial,
  Points,
  PointsMaterial,
  ShaderMaterial,
  Vector3,
} from 'three';
import { formatEuroCompact } from '../../lib/format';
import { damp } from '../../lib/math';

/* ─────────────────────────────────────────────────────────────────────────────
 * Lab floor — concentric graduations, radial ticks and a soft core glow (shader).
 * ──────────────────────────────────────────────────────────────────────────── */

const floorVertex = /* glsl */ `
  varying vec3 vWorld;
  void main() {
    vec4 w = modelMatrix * vec4(position, 1.0);
    vWorld = w.xyz;
    gl_Position = projectionMatrix * viewMatrix * w;
  }
`;

const floorFragment = /* glsl */ `
  uniform float uTime;
  uniform float uScan;
  uniform vec3 uInk;
  uniform vec3 uAccent;
  varying vec3 vWorld;

  float line(float d, float w) {
    float fw = fwidth(d);
    return 1.0 - smoothstep(w * fw, (w + 1.2) * fw, abs(d));
  }

  void main() {
    vec2 p = vWorld.xz;
    float r = length(p);
    float a = atan(p.y, p.x);

    // Concentric rings every 0.5 unit, stronger every 2 units.
    float minor = line(fract(r * 2.0 + 0.5) - 0.5, 0.6) * 0.16;
    float major = line(fract(r * 0.5 + 0.5) - 0.5, 0.8) * 0.42;

    // Radial ticks (every 5°) on an outer graduated band.
    float tickA = fract(a / 6.28318 * 72.0 + 0.5) - 0.5;
    float tickBand = step(3.6, r) * step(r, 3.9);
    float ticks = line(tickA, 0.7) * tickBand * 0.55;
    float tickA2 = fract(a / 6.28318 * 12.0 + 0.5) - 0.5;
    float bigTicks = line(tickA2, 0.9) * step(3.6, r) * step(r, 4.3) * 0.8;

    // Cross-hair axes.
    float axes = (line(p.x, 0.6) + line(p.y, 0.6)) * 0.12 * smoothstep(7.5, 1.5, r);

    // Slow scanning sweep.
    float sweep = pow(max(0.0, cos(a - uTime * 0.35)), 24.0) * smoothstep(6.5, 0.5, r) * 0.22;

    float fade = smoothstep(8.5, 1.2, r);
    float grid = (minor + major + ticks + bigTicks + axes) * fade;
    vec3 col = uInk * grid + uAccent * sweep;

    // Core glow under the tower.
    float core = exp(-r * r * 0.55);
    col += uAccent * core * 0.13;
    // Scan ring pulsing outward during time-lapse.
    float ring = line(r - uScan, 2.5) * smoothstep(6.0, 0.0, uScan) * step(0.01, uScan);
    col += uAccent * ring * 0.5;

    float alpha = clamp(grid + sweep + core * 0.25 + ring, 0.0, 1.0);
    gl_FragColor = vec4(col, alpha);
  }
`;

export function LabFloor({ playing, light = false }: { playing: boolean; light?: boolean }) {
  const material = useMemo(
    () =>
      new ShaderMaterial({
        vertexShader: floorVertex,
        fragmentShader: floorFragment,
        transparent: true,
        depthWrite: false,
        uniforms: {
          uTime: { value: 0 },
          uScan: { value: 0 },
          uInk: { value: new Color(light ? '#2a2e36' : '#e6e8ec') },
          uAccent: { value: new Color(light ? '#3a5cf5' : '#6f87ff') },
        },
      }),
    [light],
  );
  const scan = useRef(0);
  useFrame((state, delta) => {
    material.uniforms.uTime.value = state.clock.elapsedTime;
    if (playing) {
      scan.current = (scan.current + delta * 1.6) % 6.5;
    } else {
      scan.current = scan.current > 0 && scan.current < 6.5 ? scan.current + delta * 2.2 : 0;
      if (scan.current >= 6.5) scan.current = 0;
    }
    material.uniforms.uScan.value = scan.current;
  });
  return (
    <mesh rotation-x={-Math.PI / 2} position-y={-0.002} material={material} renderOrder={-1}>
      <planeGeometry args={[18, 18, 1, 1]} />
    </mesh>
  );
}

/** Transparent plane that only shows the shadows cast by the tower. */
export function ShadowCatcher() {
  return (
    <mesh rotation-x={-Math.PI / 2} position-y={0} receiveShadow>
      <planeGeometry args={[12, 12]} />
      <shadowMaterial transparent opacity={0.45} />
    </mesh>
  );
}

/* ─────────────────────────────────────────────────────────────────────────────
 * Corner brackets framing the footprint — "crop marks" of the lab bench.
 * ──────────────────────────────────────────────────────────────────────────── */

export function FootprintBrackets({ size, light = false }: { size: number; light?: boolean }) {
  const group = useRef<Group>(null);
  const target = useRef(size);
  target.current = size;
  const geometry = useMemo(() => {
    const g = new BufferGeometry();
    const L = 0.22;
    const pts: number[] = [];
    for (const [sx, sz] of [
      [1, 1],
      [1, -1],
      [-1, 1],
      [-1, -1],
    ]) {
      pts.push(sx, 0, sz, sx - sx * L, 0, sz);
      pts.push(sx, 0, sz, sx, 0, sz - sz * L);
    }
    g.setAttribute('position', new BufferAttribute(new Float32Array(pts), 3));
    return g;
  }, []);
  useFrame((_, delta) => {
    const g = group.current;
    if (!g) return;
    const half = target.current / 2 + 0.18;
    const k = damp(6, delta);
    g.scale.x += (half - g.scale.x) * k;
    g.scale.z += (half - g.scale.z) * k;
  });
  return (
    <group ref={group} position-y={0.004} scale={[size / 2, 1, size / 2]}>
      <lineSegments geometry={geometry}>
        <lineBasicMaterial color={light ? '#2a2e36' : '#e6e8ec'} transparent opacity={light ? 0.6 : 0.55} />
      </lineSegments>
    </group>
  );
}

/* ─────────────────────────────────────────────────────────────────────────────
 * Monte Carlo halo — translucent prism between P10 and P90, rings + labels.
 * ──────────────────────────────────────────────────────────────────────────── */

interface HaloProps {
  p10: number;
  p50: number;
  p90: number;
  h10: number;
  h50: number;
  h90: number;
  width: number;
  visible: boolean;
  light?: boolean;
}

function ringGeometry(): BufferGeometry {
  const g = new BufferGeometry();
  g.setAttribute(
    'position',
    new BufferAttribute(new Float32Array([-0.5, 0, -0.5, 0.5, 0, -0.5, 0.5, 0, 0.5, -0.5, 0, 0.5]), 3),
  );
  return g;
}

export function ProbabilityHalo({ p10, p50, p90, h10, h50, h90, width, visible, light = false }: HaloProps) {
  const accent = light ? '#3a5cf5' : '#6f87ff';
  const ink = light ? '#2a2e36' : '#e6e8ec';
  const prism = useRef<Mesh>(null);
  const rings = useRef<(Group | null)[]>([]);
  const fade = useRef(0);
  const anim = useRef({ h10, h50, h90, w: width });
  const geo = useMemo(ringGeometry, []);
  const mats = useMemo(
    () => [
      new LineBasicMaterial({ color: accent, transparent: true, opacity: 0.6 }),
      new LineBasicMaterial({ color: ink, transparent: true, opacity: 0.7 }),
      new LineBasicMaterial({ color: accent, transparent: true, opacity: 0.6 }),
    ],
    [accent, ink],
  );
  const loops = useMemo(() => mats.map((m) => new LineLoop(geo, m)), [geo, mats]);
  const prismMat = useMemo(
    () =>
      new MeshBasicMaterial({
        color: accent,
        transparent: true,
        opacity: 0.05,
        depthWrite: false,
        side: DoubleSide,
        blending: light ? NormalBlending : AdditiveBlending,
      }),
    [accent, light],
  );
  const labelRefs = useRef<(HTMLDivElement | null)[]>([]);
  const labelFade = useRef([0, 0, 0]);
  const probe = useMemo(() => new Vector3(), []);

  useFrame(({ camera, size }, delta) => {
    const k = damp(7, delta);
    const a = anim.current;
    a.h10 += (h10 - a.h10) * k;
    a.h50 += (h50 - a.h50) * k;
    a.h90 += (h90 - a.h90) * k;
    a.w += (width + 0.55 - a.w) * k;
    fade.current += ((visible ? 1 : 0) - fade.current) * damp(6, delta);
    const f = fade.current;
    const heights = [a.h10, a.h50, a.h90];
    rings.current.forEach((g, i) => {
      if (!g) return;
      g.position.y = heights[i];
      g.scale.set(a.w, 1, a.w);
      g.visible = f > 0.01;
    });
    mats.forEach((m, i) => {
      m.opacity = (i === 1 ? 0.75 : 0.55) * f;
    });
    // Label declutter, in screen space: the median always wins; P10 / P90 only show when
    // they are far enough from it, and every label steps aside from the bottom band of the
    // hero where the time-lapse bar and legends live.
    const screenY = heights.map((h) => {
      probe.set(a.w * 0.5, h, a.w * 0.5).project(camera);
      return ((1 - probe.y) / 2) * size.height;
    });
    const floorBand = size.height - Math.min(170, size.height * 0.3);
    const minGap = 17;
    labelRefs.current.forEach((el, i) => {
      if (!el) return;
      const clearOfMedian = i === 1 || Math.abs(screenY[i] - screenY[1]) > minGap;
      const show = clearOfMedian && screenY[i] < floorBand && screenY[i] > 24;
      labelFade.current[i] += ((show ? 1 : 0) - labelFade.current[i]) * damp(10, delta);
      el.style.opacity = String(f * labelFade.current[i]);
    });
    const p = prism.current;
    if (p) {
      const h = Math.max(0.001, a.h90 - a.h10);
      p.scale.set(a.w, h, a.w);
      p.position.y = a.h10 + h / 2;
      p.visible = f > 0.01;
      prismMat.opacity = (light ? 0.045 : 0.025) * f;
    }
  });

  const labels = [
    { text: `P10 · ${formatEuroCompact(p10)}`, tone: 'text-volt' },
    { text: `Médiane · ${formatEuroCompact(p50)}`, tone: 'text-bone' },
    { text: `P90 · ${formatEuroCompact(p90)}`, tone: 'text-volt' },
  ];

  return (
    <group>
      <mesh ref={prism} material={prismMat}>
        <boxGeometry args={[1, 1, 1]} />
      </mesh>
      {loops.map((loop, i) => (
        <group
          key={i}
          ref={(g) => {
            rings.current[i] = g;
          }}
        >
          <primitive object={loop} />
          <Html position={[0.5, 0, 0.5]} zIndexRange={[20, 0]} style={{ pointerEvents: 'none' }}>
            <div
              ref={(el) => {
                labelRefs.current[i] = el;
              }}
              className={`tnum translate-x-2 -translate-y-1/2 whitespace-nowrap rounded-md bg-ink-950/70 px-1.5 py-0.5 font-mono text-[10px] backdrop-blur-sm ${labels[i].tone}`}
            >
              {labels[i].text}
            </div>
          </Html>
        </group>
      ))}
    </group>
  );
}

/* ─────────────────────────────────────────────────────────────────────────────
 * Floating dust — slow ascending particles giving depth to the stage.
 * ──────────────────────────────────────────────────────────────────────────── */

function dotTexture(): CanvasTexture {
  const c = document.createElement('canvas');
  c.width = c.height = 64;
  const ctx = c.getContext('2d')!;
  const g = ctx.createRadialGradient(32, 32, 0, 32, 32, 32);
  g.addColorStop(0, 'rgba(255,255,255,1)');
  g.addColorStop(0.35, 'rgba(255,255,255,0.55)');
  g.addColorStop(1, 'rgba(255,255,255,0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 64, 64);
  return new CanvasTexture(c);
}

export function Dust({ count = 420, speed = 1, light = false }: { count?: number; speed?: number; light?: boolean }) {
  const { points, positions, seeds } = useMemo(() => {
    const positions = new Float32Array(count * 3);
    const seeds = new Float32Array(count);
    for (let i = 0; i < count; i++) {
      const r = 1.6 + Math.random() * 6;
      const a = Math.random() * Math.PI * 2;
      positions[i * 3] = Math.cos(a) * r;
      positions[i * 3 + 1] = Math.random() * 9;
      positions[i * 3 + 2] = Math.sin(a) * r;
      seeds[i] = 0.2 + Math.random() * 0.8;
    }
    const geometry = new BufferGeometry();
    geometry.setAttribute('position', new BufferAttribute(positions, 3));
    const material = new PointsMaterial({
      size: 0.05,
      map: dotTexture(),
      color: light ? '#6b717d' : '#c8cbd2',
      transparent: true,
      opacity: light ? 0.28 : 0.5,
      depthWrite: false,
      blending: light ? NormalBlending : AdditiveBlending,
      sizeAttenuation: true,
    });
    return { points: new Points(geometry, material), positions, seeds };
  }, [count, light]);

  useFrame((_, delta) => {
    const dt = Math.min(delta, 0.05) * speed;
    for (let i = 0; i < count; i++) {
      let y = positions[i * 3 + 1] + dt * 0.18 * seeds[i];
      if (y > 9) y = 0;
      positions[i * 3 + 1] = y;
    }
    (points.geometry.attributes.position as BufferAttribute).needsUpdate = true;
    points.rotation.y += dt * 0.02;
  });

  return <primitive object={points} />;
}
