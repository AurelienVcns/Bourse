import { useFrame } from '@react-three/fiber';
import { useEffect, useMemo, useRef } from 'react';
import {
  Color,
  DynamicDrawUsage,
  InstancedBufferAttribute,
  InstancedMesh,
  MeshStandardMaterial,
  type WebGLProgramParametersWithUniforms,
} from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import { ASSET_META } from '../../lib/finance/defaults';
import { STRATA_ORDER, type AssetKey } from '../../lib/finance/types';
import { damp } from '../../lib/math';
import {
  EXPLODE_TWIST,
  KIND_GAIN,
  KIND_LOSS,
  VOXEL_CAPACITY,
  VOXEL_SIZE,
  type TowerLayout,
} from './towerLayout';

const GOLD = new Color('#22c55e');
const LOSS = new Color('#ef5350');

interface Palette {
  contrib: Color[];
  gain: Color[];
}

function buildPalette(): Palette {
  const contrib = STRATA_ORDER.map((k) => new Color(ASSET_META[k].color));
  const gain = STRATA_ORDER.map((k) => new Color(ASSET_META[k].color).lerp(GOLD, 0.78));
  return { contrib, gain };
}

interface VoxelTowerProps {
  layout: TowerLayout;
  /** Volatility (in %) per asset class drives the "breathing" of each stratum. */
  volatility: Record<AssetKey, number>;
  exploded: boolean;
  reducedMotion: boolean;
}

/**
 * The wealth tower: up to 3 600 instanced, rounded voxels. Each voxel = a fixed amount of
 * euros. Contributions are matte, compound gains glow (custom emissive channel injected in
 * the standard PBR shader), losses appear as shrunken red cells. Every instance is
 * individually spring-animated (drop-in, morph, explode, breathing).
 */
export function VoxelTower({ layout, volatility, exploded, reducedMotion }: VoxelTowerProps) {
  const palette = useMemo(buildPalette, []);

  const { mesh, glowAttr, glowUniform } = useMemo(() => {
    const geometry = new RoundedBoxGeometry(VOXEL_SIZE, VOXEL_SIZE, VOXEL_SIZE, 2, VOXEL_SIZE * 0.14);
    const glowArray = new Float32Array(VOXEL_CAPACITY);
    const glowAttr = new InstancedBufferAttribute(glowArray, 1);
    glowAttr.setUsage(DynamicDrawUsage);
    geometry.setAttribute('aGlow', glowAttr);

    const glowUniform = { value: 0.6 };
    const material = new MeshStandardMaterial({ roughness: 0.42, metalness: 0.18, envMapIntensity: 0.6 });
    material.onBeforeCompile = (shader: WebGLProgramParametersWithUniforms) => {
      shader.uniforms.uGlow = glowUniform;
      shader.vertexShader = shader.vertexShader
        .replace('#include <common>', '#include <common>\nattribute float aGlow;\nvarying float vGlow;')
        .replace('#include <begin_vertex>', '#include <begin_vertex>\n vGlow = aGlow;');
      shader.fragmentShader = shader.fragmentShader
        .replace('#include <common>', '#include <common>\nvarying float vGlow;\nuniform float uGlow;')
        .replace(
          '#include <emissivemap_fragment>',
          '#include <emissivemap_fragment>\n totalEmissiveRadiance += vColor.rgb * vGlow * uGlow;',
        );
    };

    const mesh = new InstancedMesh(geometry, material, VOXEL_CAPACITY);
    mesh.instanceMatrix.setUsage(DynamicDrawUsage);
    (mesh.instanceMatrix.array as Float32Array).fill(0);
    mesh.instanceColor =new InstancedBufferAttribute(new Float32Array(VOXEL_CAPACITY * 3), 3);
    mesh.instanceColor.setUsage(DynamicDrawUsage);
    mesh.frustumCulled = false;
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    mesh.count = 0;
    return { mesh, glowAttr, glowUniform };
  }, []);

  useEffect(
    () => () => {
      mesh.geometry.dispose();
      (mesh.material as MeshStandardMaterial).dispose();
      mesh.dispose();
    },
    [mesh],
  );

  // Per-instance animation state.
  const state = useMemo(
    () => ({
      cur: new Float32Array(VOXEL_CAPACITY * 3),
      scale: new Float32Array(VOXEL_CAPACITY),
      color: new Float32Array(VOXEL_CAPACITY * 3),
      glow: new Float32Array(VOXEL_CAPACITY),
      tColor: new Float32Array(VOXEL_CAPACITY * 3),
      tGlow: new Float32Array(VOXEL_CAPACITY),
      tScale: new Float32Array(VOXEL_CAPACITY),
      phase: Float32Array.from({ length: VOXEL_CAPACITY }, () => Math.random() * Math.PI * 2),
      active: new Uint8Array(VOXEL_CAPACITY),
      live: 0,
      explode: 0,
      initialised: false,
    }),
    [],
  );

  // React to a new layout: retarget every instance, make new ones drop from the sky.
  useEffect(() => {
    const s = state;
    const n = layout.activeCount;
    for (let i = 0; i < VOXEL_CAPACITY; i++) {
      const isActive = i < n;
      if (isActive) {
        const st = layout.stratum[i];
        const kd = layout.kind[i];
        const col = kd === KIND_GAIN ? palette.gain[st] : kd === KIND_LOSS ? LOSS : palette.contrib[st];
        s.tColor[i * 3] = col.r;
        s.tColor[i * 3 + 1] = col.g;
        s.tColor[i * 3 + 2] = col.b;
        s.tGlow[i] = kd === KIND_GAIN ? 1 : kd === KIND_LOSS ? 0.35 : 0;
        s.tScale[i] = kd === KIND_LOSS ? 0.62 : 1;
        if (!s.active[i]) {
          const e = s.explode;
          const x = layout.compact[i * 3] * (1 - e) + layout.exploded[i * 3] * e;
          const y = layout.compact[i * 3 + 1] * (1 - e) + layout.exploded[i * 3 + 1] * e;
          const z = layout.compact[i * 3 + 2] * (1 - e) + layout.exploded[i * 3 + 2] * e;
          const drop = s.initialised ? 1.6 + Math.random() * 1.2 : 0.6 + Math.random() * 3.5;
          s.cur[i * 3] = x;
          s.cur[i * 3 + 1] = y + drop;
          s.cur[i * 3 + 2] = z;
          s.scale[i] = 0;
          s.color[i * 3] = s.tColor[i * 3];
          s.color[i * 3 + 1] = s.tColor[i * 3 + 1];
          s.color[i * 3 + 2] = s.tColor[i * 3 + 2];
          s.glow[i] = s.tGlow[i] * 2.5;
        }
        s.active[i] = 1;
      } else {
        s.tScale[i] = 0;
        s.active[i] = 0;
      }
    }
    s.initialised = true;
  }, [layout, palette, state]);

  const volRef = useRef(volatility);
  volRef.current = volatility;

  useFrame((frame, delta) => {
    const s = state;
    const dt = Math.min(delta, 1 / 20);
    const time = frame.clock.elapsedTime;
    s.explode += ((exploded ? 1 : 0) - s.explode) * damp(5.5, dt);
    const e = s.explode;

    const kPos = damp(9, dt);
    const kScale = damp(11, dt);
    const kColor = damp(6, dt);
    const arr = mesh.instanceMatrix.array as Float32Array;
    const colors = mesh.instanceColor!.array as Float32Array;
    const glows = glowAttr.array as Float32Array;

    const amp = STRATA_ORDER.map((k) => (reducedMotion ? 0 : Math.min(0.03, (volRef.current[k] / 100) * 0.07)));
    const twist = [-EXPLODE_TWIST * e, 0, EXPLODE_TWIST * e];
    const cosT = twist.map(Math.cos);
    const sinT = twist.map(Math.sin);

    let live = 0;
    for (let i = 0; i < VOXEL_CAPACITY; i++) {
      const target = s.tScale[i];
      if (target === 0 && s.scale[i] < 0.002) {
        if (s.scale[i] !== 0) {
          s.scale[i] = 0;
          arr.fill(0, i * 16, i * 16 + 16);
        }
        continue;
      }
      live = i + 1;
      const st = layout.stratum[i];
      let tx = layout.compact[i * 3] * (1 - e) + layout.exploded[i * 3] * e;
      let ty = layout.compact[i * 3 + 1] * (1 - e) + layout.exploded[i * 3 + 1] * e;
      let tz = layout.compact[i * 3 + 2] * (1 - e) + layout.exploded[i * 3 + 2] * e;
      // Twist the stratum around the vertical axis in exploded view.
      const c = cosT[st];
      const sn = sinT[st];
      const rx = tx * c - tz * sn;
      const rz = tx * sn + tz * c;
      tx = rx;
      tz = rz;
      ty += Math.sin(time * 1.6 + s.phase[i]) * amp[st] * (1 - e * 0.4);

      const ci = i * 3;
      s.cur[ci] += (tx - s.cur[ci]) * kPos;
      s.cur[ci + 1] += (ty - s.cur[ci + 1]) * kPos;
      s.cur[ci + 2] += (tz - s.cur[ci + 2]) * kPos;
      s.scale[i] += (target - s.scale[i]) * kScale;
      s.color[ci] += (s.tColor[ci] - s.color[ci]) * kColor;
      s.color[ci + 1] += (s.tColor[ci + 1] - s.color[ci + 1]) * kColor;
      s.color[ci + 2] += (s.tColor[ci + 2] - s.color[ci + 2]) * kColor;
      s.glow[i] += (s.tGlow[i] - s.glow[i]) * kColor;

      const sc = s.scale[i];
      const o = i * 16;
      arr[o] = c * sc;
      arr[o + 1] = 0;
      arr[o + 2] = -sn * sc;
      arr[o + 3] = 0;
      arr[o + 4] = 0;
      arr[o + 5] = sc;
      arr[o + 6] = 0;
      arr[o + 7] = 0;
      arr[o + 8] = sn * sc;
      arr[o + 9] = 0;
      arr[o + 10] = c * sc;
      arr[o + 11] = 0;
      arr[o + 12] = s.cur[ci];
      arr[o + 13] = s.cur[ci + 1];
      arr[o + 14] = s.cur[ci + 2];
      arr[o + 15] = 1;
      colors[ci] = s.color[ci];
      colors[ci + 1] = s.color[ci + 1];
      colors[ci + 2] = s.color[ci + 2];
      glows[i] = s.glow[i];
    }
    s.live = live;
    mesh.count = live;
    mesh.instanceMatrix.needsUpdate = true;
    mesh.instanceColor!.needsUpdate = true;
    glowAttr.needsUpdate = true;
    // Soft global "heartbeat" of the compound-interest glow.
    glowUniform.value = reducedMotion ? 0.6 : 0.58 + Math.sin(time * 1.3) * 0.09;
  });

  return <primitive object={mesh} />;
}
