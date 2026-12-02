import { motion, useReducedMotion, useSpring } from 'framer-motion';
import { useRef, type CSSProperties, type PointerEvent, type ReactNode } from 'react';
import { cn } from '../../lib/math';

interface SpotlightCardProps {
  children: ReactNode;
  className?: string;
  /** Glow colour of the cursor spotlight (any CSS colour). */
  glow?: string;
  /** Maximum tilt in degrees. 0 disables the 3D tilt. */
  tilt?: number;
  style?: CSSProperties;
  as?: 'div' | 'section' | 'article';
}

/**
 * Card reacting to the cursor: radial light following the pointer, a lit border segment
 * and a subtle spring-driven 3D tilt.
 */
export function SpotlightCard({
  children,
  className,
  glow = 'color-mix(in oklab, var(--color-volt) 9%, transparent)',
  tilt = 2.2,
  style,
  as = 'div',
}: SpotlightCardProps) {
  const ref = useRef<HTMLDivElement>(null);
  const reduce = useReducedMotion();
  const rx = useSpring(0, { stiffness: 180, damping: 18, mass: 0.6 });
  const ry = useSpring(0, { stiffness: 180, damping: 18, mass: 0.6 });

  const onMove = (e: PointerEvent<HTMLDivElement>) => {
    const el = ref.current;
    if (!el) return;
    const r = el.getBoundingClientRect();
    const x = e.clientX - r.left;
    const y = e.clientY - r.top;
    el.style.setProperty('--mx', `${x}px`);
    el.style.setProperty('--my', `${y}px`);
    if (!reduce && tilt > 0 && e.pointerType === 'mouse') {
      ry.set(((x / r.width) - 0.5) * tilt * 2);
      rx.set(-((y / r.height) - 0.5) * tilt * 2);
    }
  };

  const onLeave = () => {
    rx.set(0);
    ry.set(0);
  };

  const Comp = motion[as];

  return (
    <Comp
      ref={ref}
      onPointerMove={onMove}
      onPointerLeave={onLeave}
      style={{ rotateX: rx, rotateY: ry, transformPerspective: 1100, ...style }}
      className={cn('panel group/spot isolate overflow-hidden', className)}
    >
      <div
        aria-hidden
        className="pointer-events-none absolute inset-0 -z-10 opacity-0 transition-opacity duration-500 group-hover/spot:opacity-100"
        style={{ background: `radial-gradient(520px circle at var(--mx, 50%) var(--my, 0%), ${glow}, transparent 42%)` }}
      />
      <div
        aria-hidden
        className="pointer-events-none absolute inset-0 rounded-[inherit] p-px opacity-0 transition-opacity duration-500 group-hover/spot:opacity-100"
        style={{
          background:
            'radial-gradient(240px circle at var(--mx, 50%) var(--my, 0%), color-mix(in oklab, var(--color-volt) 50%, transparent), rgb(var(--ink) / 0.08) 45%, transparent 70%)',
          WebkitMask: 'linear-gradient(#000 0 0) content-box, linear-gradient(#000 0 0)',
          WebkitMaskComposite: 'xor',
          maskComposite: 'exclude',
        }}
      />
      {children}
    </Comp>
  );
}
