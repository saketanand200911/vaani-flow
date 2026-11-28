import React, { useEffect, useRef, useState } from 'react';
import { motion, useMotionValue, useSpring, useTransform } from 'framer-motion';

function usePrefersReducedOrCoarse() {
  const [simple, setSimple] = useState(false);

  useEffect(() => {
    if (typeof window === 'undefined' || !window.matchMedia) return;
    const reduced = window.matchMedia('(prefers-reduced-motion: reduce)');
    const coarse = window.matchMedia('(pointer: coarse)');
    const sync = () => setSimple(reduced.matches || coarse.matches);
    sync();
    reduced.addEventListener?.('change', sync);
    coarse.addEventListener?.('change', sync);
    return () => {
      reduced.removeEventListener?.('change', sync);
      coarse.removeEventListener?.('change', sync);
    };
  }, []);

  return simple;
}

interface InteractiveTiltCardProps {
  children: React.ReactNode;
  className?: string;
  maxTilt?: number;
  onClick?: () => void;
}

/**
 * Interactive 3D tilt card with subtle pointer-driven perspective, soft shadow lift,
 * and gentle press feedback on touch devices.
 */
export function InteractiveTiltCard({
  children,
  className = '',
  maxTilt = 4.5,
  onClick,
}: InteractiveTiltCardProps) {
  const ref = useRef<HTMLDivElement | null>(null);
  const simpleMode = usePrefersReducedOrCoarse();

  const px = useMotionValue(0);
  const py = useMotionValue(0);
  const springConfig = { stiffness: 220, damping: 24, mass: 0.6 };
  const rotateY = useSpring(useTransform(px, [-0.5, 0.5], [-maxTilt, maxTilt]), springConfig);
  const rotateX = useSpring(useTransform(py, [-0.5, 0.5], [maxTilt, -maxTilt]), springConfig);

  function handlePointerMove(e: React.PointerEvent<HTMLDivElement>) {
    if (simpleMode || e.pointerType === 'touch' || !ref.current) return;
    const rect = ref.current.getBoundingClientRect();
    const normX = (e.clientX - rect.left) / rect.width - 0.5;
    const normY = (e.clientY - rect.top) / rect.height - 0.5;
    px.set(normX);
    py.set(normY);
  }

  function handlePointerLeave() {
    px.set(0);
    py.set(0);
  }

  return (
    <motion.div
      ref={ref}
      onClick={onClick}
      onPointerMove={handlePointerMove}
      onPointerLeave={handlePointerLeave}
      style={simpleMode ? undefined : { rotateX, rotateY, transformPerspective: 900 }}
      whileHover={simpleMode ? undefined : { y: -4 }}
      whileTap={{ scale: 0.985 }}
      transition={{ duration: 0.22, ease: [0.22, 1, 0.36, 1] }}
      className={`transform-gpu will-change-transform ${className}`}
    >
      {children}
    </motion.div>
  );
}

interface MagneticButtonProps {
  children: React.ReactNode;
  className?: string;
  strength?: number;
}

/**
 * Wraps interactive CTAs with subtle magnetic pointer attraction on desktop
 * and crisp scale press feedback across all devices.
 */
export function MagneticWrap({
  children,
  className = '',
  strength = 6,
}: MagneticButtonProps) {
  const ref = useRef<HTMLDivElement | null>(null);
  const simpleMode = usePrefersReducedOrCoarse();
  const x = useMotionValue(0);
  const y = useMotionValue(0);
  const springX = useSpring(x, { stiffness: 260, damping: 22 });
  const springY = useSpring(y, { stiffness: 260, damping: 22 });

  function handlePointerMove(e: React.PointerEvent<HTMLDivElement>) {
    if (simpleMode || e.pointerType === 'touch' || !ref.current) return;
    const rect = ref.current.getBoundingClientRect();
    const dx = ((e.clientX - rect.left) / rect.width - 0.5) * strength * 2;
    const dy = ((e.clientY - rect.top) / rect.height - 0.5) * strength * 2;
    x.set(dx);
    y.set(dy);
  }

  function handlePointerLeave() {
    x.set(0);
    y.set(0);
  }

  return (
    <motion.div
      ref={ref}
      onPointerMove={handlePointerMove}
      onPointerLeave={handlePointerLeave}
      style={simpleMode ? undefined : { x: springX, y: springY }}
      whileTap={{ scale: 0.97 }}
      className={`inline-block ${className}`}
    >
      {children}
    </motion.div>
  );
}
