import { Html, OrbitControls } from '@react-three/drei';
import { Canvas, useFrame, useThree } from '@react-three/fiber';
import { Bloom, EffectComposer, ToneMapping, Vignette } from '@react-three/postprocessing';
import { ToneMappingMode } from 'postprocessing';
import { useEffect, useMemo, useRef } from 'react';
import { Vector3 } from 'three';
import type { OrbitControls as OrbitControlsImpl } from 'three-stdlib';
import { ASSET_META } from '../../lib/finance/defaults';
import type { AssetKey } from '../../lib/finance/types';
import { formatEuroCompact } from '../../lib/format';
import { clamp, damp } from '../../lib/math';
import { useSceneBus } from '../../state/sceneBus';
import { Dust, FootprintBrackets, LabFloor, ProbabilityHalo, ShadowCatcher } from './SceneElements';
import { EXPLODE_TWIST, PITCH, heightForValue, type TowerLayout } from './towerLayout';
import { VoxelTower } from './VoxelTower';

export interface SceneProps {
  layout: TowerLayout;
  /** Height of the tower at the end of the horizon — used for stable camera framing. */
  finalHeight: number;
  volatility: Record<AssetKey, number>;
  classValues: Record<AssetKey, number>;
  bands: { p10: number; p50: number; p90: number } | null;
  unit: number;
  exploded: boolean;
  autoOrbit: boolean;
  playing: boolean;
  reducedMotion: boolean;
  active: boolean;
}

const BASE_DIR = new Vector3(0.78, 0.52, 1).normalize();

/** Smooth dolly / target follow / reset, on top of OrbitControls' inertial damping. */
function CameraRig({ focusY, baseDistance, playing }: { focusY: number; baseDistance: number; playing: boolean }) {
  const controls = useThree((s) => s.controls) as unknown as OrbitControlsImpl | null;
  const camera = useThree((s) => s.camera);
  const gl = useThree((s) => s.gl);
  const desired = useRef(baseDistance);
  const resetting = useRef(false);
  const userDistance = useRef<number | null>(null);
  const command = useSceneBus((s) => s.command);

  useEffect(() => {
    if (!command) return;
    const current = userDistance.current ?? baseDistance;
    if (command.type === 'zoomIn') userDistance.current = clamp(current * 0.8, baseDistance * 0.35, baseDistance * 2.4);
    if (command.type === 'zoomOut') userDistance.current = clamp(current * 1.25, baseDistance * 0.35, baseDistance * 2.4);
    if (command.type === 'reset') {
      userDistance.current = null;
      resetting.current = true;
    }
  }, [command, baseDistance]);

  // Ctrl / ⌘ + wheel (and trackpad pinch) zooms; a plain wheel keeps scrolling the page.
  useEffect(() => {
    const el = gl.domElement;
    const onWheel = (e: WheelEvent) => {
      if (!e.ctrlKey && !e.metaKey) return;
      e.preventDefault();
      const current = userDistance.current ?? baseDistance;
      userDistance.current = clamp(current * Math.exp(e.deltaY * 0.0025), baseDistance * 0.35, baseDistance * 2.4);
    };
    el.addEventListener('wheel', onWheel, { passive: false });
    return () => el.removeEventListener('wheel', onWheel);
  }, [gl, baseDistance]);

  useFrame((_, delta) => {
    if (!controls) return;
    const k = damp(3.2, delta);
    // Follow the tower's centre of mass.
    controls.target.y += (focusY - controls.target.y) * k;
    desired.current = userDistance.current ?? baseDistance * (playing ? 0.92 : 1);
    const offset = camera.position.clone().sub(controls.target);
    if (resetting.current) {
      const goal = BASE_DIR.clone().multiplyScalar(desired.current);
      offset.lerp(goal, damp(4, delta));
      if (offset.distanceTo(goal) < 0.02) resetting.current = false;
    } else {
      const len = offset.length();
      offset.setLength(len + (desired.current - len) * damp(4.5, delta));
    }
    camera.position.copy(controls.target).add(offset);
  });
  return null;
}

function StrataLabels({ layout, exploded, values }: { layout: TowerLayout; exploded: boolean; values: Record<AssetKey, number> }) {
  const refs = useRef<(HTMLDivElement | null)[]>([]);
  const fade = useRef(0);
  useFrame((_, delta) => {
    fade.current += ((exploded ? 1 : 0) - fade.current) * damp(5, delta);
    refs.current.forEach((el) => {
      if (el) el.style.opacity = String(fade.current);
    });
  });
  const r = layout.footprint / 2 + 0.35;
  return (
    <>
      {layout.strata.map((s) => {
        if (s.count === 0) return null;
        const angle = (s.index - 1) * EXPLODE_TWIST;
        const x = Math.cos(angle) * r;
        const z = -Math.sin(angle) * r;
        return (
          <Html key={s.key} position={[x, s.base + s.height / 2, z]} zIndexRange={[30, 0]} style={{ pointerEvents: 'none' }}>
            <div
              ref={(el) => {
                refs.current[s.index] = el;
              }}
              className="flex -translate-y-1/2 items-center gap-2 whitespace-nowrap opacity-0"
            >
              <span className="h-px w-8 bg-bone/40" />
              <span className="rounded-md bg-ink-950/75 px-2 py-1 backdrop-blur-sm">
                <span className="mr-1.5 inline-block h-1.5 w-1.5 rounded-full align-middle" style={{ background: ASSET_META[s.key].color }} />
                <span className="text-[11px] font-medium text-bone">{ASSET_META[s.key].short}</span>
                <span className="tnum ml-1.5 font-mono text-[10.5px] text-mute">{formatEuroCompact(values[s.key])}</span>
              </span>
            </div>
          </Html>
        );
      })}
    </>
  );
}

function Lights() {
  return (
    <>
      <ambientLight intensity={0.28} />
      <hemisphereLight args={['#dfe9ff', '#1a1208', 0.5]} />
      <directionalLight
        position={[5, 9, 4]}
        intensity={2.3}
        color="#fff4e2"
        castShadow
        shadow-mapSize={[1024, 1024]}
        shadow-camera-left={-5}
        shadow-camera-right={5}
        shadow-camera-top={6}
        shadow-camera-bottom={-5}
        shadow-camera-near={1}
        shadow-camera-far={30}
        shadow-bias={-0.0004}
      />
      <directionalLight position={[-6, 4, -5]} intensity={1.1} color="#7fc9ff" />
      <pointLight position={[0, 1.2, 3.5]} intensity={6} distance={9} color="#c8f05a" />
    </>
  );
}

export function WealthScene({
  layout,
  finalHeight,
  volatility,
  classValues,
  bands,
  unit,
  exploded,
  autoOrbit,
  playing,
  reducedMotion,
  active,
}: SceneProps) {
  const frameHeight = Math.max(finalHeight, layout.height, 1.2);
  const explodedHeight = layout.strata.reduce((acc, s) => Math.max(acc, s.base + s.height), 0);
  const focusY = exploded ? explodedHeight * 0.45 : frameHeight * 0.42;
  const baseDistance = Math.max(frameHeight * (exploded ? 2.0 : 1.75), layout.footprint * 2.6, 5.2) + 2.4;

  const halo = useMemo(() => {
    if (!bands) return null;
    return {
      ...bands,
      h10: heightForValue(bands.p10, unit, layout.perLayer),
      h50: heightForValue(bands.p50, unit, layout.perLayer),
      h90: heightForValue(bands.p90, unit, layout.perLayer),
    };
  }, [bands, unit, layout.perLayer]);

  const initialPos = useMemo(() => {
    const d = BASE_DIR.clone().multiplyScalar(baseDistance);
    return [d.x, d.y + frameHeight * 0.42, d.z] as [number, number, number];
    // Only used for the very first frame.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  return (
    <Canvas
      shadows
      dpr={[1, 1.75]}
      frameloop={active ? 'always' : 'never'}
      camera={{ position: initialPos, fov: 32, near: 0.1, far: 80 }}
      gl={{ antialias: false, powerPreference: 'high-performance', stencil: false }}
      onCreated={({ gl }) => gl.setClearColor('#07080b', 1)}
      aria-label="Visualisation 3D du patrimoine"
    >
      <fog attach="fog" args={['#07080b', 14, 34]} />
      <Lights />
      <LabFloor playing={playing} />
      <ShadowCatcher />
      <FootprintBrackets size={layout.footprint} />
      <VoxelTower layout={layout} volatility={volatility} exploded={exploded} reducedMotion={reducedMotion} />
      {halo && (
        <ProbabilityHalo
          {...halo}
          width={layout.footprint}
          visible={!exploded && halo.h90 - halo.h10 > PITCH * 0.5}
        />
      )}
      <StrataLabels layout={layout} exploded={exploded} values={classValues} />
      <Dust speed={playing ? 3 : 1} />
      <OrbitControls
        makeDefault
        enableDamping
        dampingFactor={0.06}
        rotateSpeed={0.7}
        enableZoom={false}
        enablePan={false}
        autoRotate={(autoOrbit || playing) && !reducedMotion}
        autoRotateSpeed={playing ? 1.4 : 0.55}
        minPolarAngle={0.2}
        maxPolarAngle={Math.PI / 2 - 0.06}
        target={[0, frameHeight * 0.42, 0]}
      />
      <CameraRig focusY={focusY} baseDistance={baseDistance} playing={playing} />
      <EffectComposer multisampling={4} enableNormalPass={false}>
        <Bloom mipmapBlur intensity={0.95} luminanceThreshold={0.62} luminanceSmoothing={0.2} radius={0.72} />
        <Vignette offset={0.28} darkness={0.72} />
        <ToneMapping mode={ToneMappingMode.ACES_FILMIC} />
      </EffectComposer>
    </Canvas>
  );
}
