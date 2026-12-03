import { Html, OrbitControls } from '@react-three/drei';
import { Canvas, useFrame, useThree } from '@react-three/fiber';
import { Bloom, EffectComposer, ToneMapping, Vignette } from '@react-three/postprocessing';
import { ToneMappingMode } from 'postprocessing';
import { useEffect, useMemo, useRef, useState } from 'react';
import { Group, PerspectiveCamera, Vector3 } from 'three';
import type { OrbitControls as OrbitControlsImpl } from 'three-stdlib';
import { ASSET_META } from '../../lib/finance/defaults';
import type { AssetKey } from '../../lib/finance/types';
import { formatEuroCompact } from '../../lib/format';
import { clamp, cn, damp } from '../../lib/math';
import { useSceneBus } from '../../state/sceneBus';
import { Dust, FootprintBrackets, LabFloor, ProbabilityHalo, ShadowCatcher } from './SceneElements';
import { PITCH, heightForValue, type TowerLayout } from './towerLayout';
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
  theme?: 'light' | 'dark';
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
  const size = useThree((s) => s.size);

  // Lens shift: keep orbiting around the tower while composing it right of the headline.
  // On narrow stages the headline spans the full width, so the tower steps back and down.
  const wide = size.width > 520;
  const framing = wide ? 1 : 1.3;
  useEffect(() => {
    if (!(camera instanceof PerspectiveCamera)) return;
    camera.setViewOffset(
      size.width,
      size.height,
      wide ? -size.width * 0.17 : 0,
      -size.height * (wide ? 0.07 : 0.17),
      size.width,
      size.height,
    );
    camera.updateProjectionMatrix();
  }, [camera, size, wide]);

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
    desired.current = userDistance.current ?? baseDistance * framing * (playing ? 0.92 : 1);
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
  const groups = useRef<(Group | null)[]>([]);
  const fade = useRef(0);
  const [side, setSide] = useState<'left' | 'right'>('right');
  const sideRef = useRef(side);
  const tmp = useMemo(() => ({ right: new Vector3(), center: new Vector3() }), []);

  useFrame(({ camera, size }, delta) => {
    fade.current += ((exploded ? 1 : 0) - fade.current) * damp(5, delta);
    refs.current.forEach((el) => {
      if (el) el.style.opacity = String(fade.current);
    });
    if (fade.current < 0.002) return;
    // Anchor labels on the tower's silhouette, on whichever side of the screen has room.
    tmp.center.set(0, layout.height * 0.5, 0).project(camera);
    const centerX = ((tmp.center.x + 1) / 2) * size.width;
    const wanted = centerX > size.width * 0.55 ? 'left' : 'right';
    if (wanted !== sideRef.current) {
      sideRef.current = wanted;
      setSide(wanted);
    }
    tmp.right.setFromMatrixColumn(camera.matrixWorld, 0);
    tmp.right.y = 0;
    tmp.right.normalize().multiplyScalar((layout.footprint * 0.72 + 0.3) * (sideRef.current === 'left' ? -1 : 1));
    layout.strata.forEach((s) => {
      const g = groups.current[s.index];
      if (g) g.position.set(tmp.right.x, s.base + s.height / 2, tmp.right.z);
    });
  });

  return (
    <>
      {layout.strata.map((s) => {
        if (s.count === 0) return null;
        return (
          <group
            key={s.key}
            ref={(g) => {
              groups.current[s.index] = g;
            }}
          >
            <Html zIndexRange={[30, 0]} style={{ pointerEvents: 'none' }}>
              <div
                ref={(el) => {
                  refs.current[s.index] = el;
                }}
                className={cn(
                  'flex -translate-y-1/2 items-center gap-2 whitespace-nowrap opacity-0',
                  side === 'left' && '-translate-x-full flex-row-reverse',
                )}
              >
                <span className="h-px w-8 bg-bone/40" />
                <span className="rounded-md bg-ink-950/75 px-2 py-1 backdrop-blur-sm">
                  <span className="mr-1.5 inline-block h-1.5 w-1.5 rounded-full align-middle" style={{ background: ASSET_META[s.key].color }} />
                  <span className="text-[11px] font-medium text-bone">{ASSET_META[s.key].short}</span>
                  <span className="tnum ml-1.5 font-mono text-[10.5px] text-mute">{formatEuroCompact(values[s.key])}</span>
                </span>
              </div>
            </Html>
          </group>
        );
      })}
    </>
  );
}

/** Keeps the renderer's clear colour in sync with the theme. */
function ClearColor({ color }: { color: string }) {
  const gl = useThree((st) => st.gl);
  useEffect(() => {
    gl.setClearColor(color, 1);
  }, [gl, color]);
  return null;
}

function Lights({ light }: { light: boolean }) {
  return (
    <>
      <ambientLight intensity={light ? 0.32 : 0.2} />
      <hemisphereLight args={light ? ['#ffffff', '#b8c0cc', 0.62] : ['#e6ebff', '#14161b', 0.45]} />
      <directionalLight
        position={[5, 9, 4]}
        intensity={light ? 1.5 : 1.55}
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
      <directionalLight position={[-6, 4, -5]} intensity={light ? 0.6 : 0.9} color="#7fc9ff" />
      {!light && <pointLight position={[0, 1.2, 3.5]} intensity={3.5} distance={9} color="#6f87ff" />}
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
  theme = 'dark',
}: SceneProps) {
  const light = theme === 'light';
  const clear = light ? '#ffffff' : '#15171c';
  const frameHeight = Math.max(finalHeight, layout.height, 1.2);
  const explodedHeight = layout.strata.reduce((acc, s) => Math.max(acc, s.base + s.height), 0);
  const focusY = exploded ? explodedHeight * 0.45 : frameHeight * 0.42;
  const baseDistance = Math.max(frameHeight * (exploded ? 2.15 : 2.0), layout.footprint * 2.8, 5.6) + 2.6;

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
      onCreated={({ gl }) => gl.setClearColor(clear, 1)}
      aria-label="Visualisation 3D du patrimoine"
    >
      <ClearColor color={clear} />
      <fog attach="fog" args={[clear, 14, 34]} />
      <Lights light={light} />
      <LabFloor playing={playing} light={light} />
      <ShadowCatcher />
      <FootprintBrackets size={layout.footprint} light={light} />
      <VoxelTower layout={layout} volatility={volatility} exploded={exploded} reducedMotion={reducedMotion} />
      {halo && (
        <ProbabilityHalo
          {...halo}
          width={layout.footprint}
          light={light}
          visible={!exploded && halo.h90 - halo.h10 > PITCH * 0.5}
        />
      )}
      <StrataLabels layout={layout} exploded={exploded} values={classValues} />
      <Dust speed={playing ? 3 : 1} light={light} />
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
        <Bloom mipmapBlur intensity={light ? 0.35 : 0.85} luminanceThreshold={light ? 0.96 : 0.78} luminanceSmoothing={0.18} radius={0.68} />
        <Vignette offset={0.28} darkness={light ? 0 : 0.6} />
        <ToneMapping mode={light ? ToneMappingMode.NEUTRAL : ToneMappingMode.ACES_FILMIC} />
      </EffectComposer>
    </Canvas>
  );
}
