import React, { useEffect, useRef, useState } from 'react';
import { motion, useMotionTemplate, useMotionValue, useSpring, useTransform } from 'framer-motion';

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
 * Interactive 3D tilt card with pointer-driven perspective, soft shadow lift,
 * subtle champagne/sage hover sheen, and gentle tap feedback on touch devices.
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
  const glareX = useMotionValue(50);
  const glareY = useMotionValue(50);
  const [hovered, setHovered] = useState(false);

  const springConfig = { stiffness: 220, damping: 24, mass: 0.6 };
  const rotateY = useSpring(useTransform(px, [-0.5, 0.5], [-maxTilt, maxTilt]), springConfig);
  const rotateX = useSpring(useTransform(py, [-0.5, 0.5], [maxTilt, -maxTilt]), springConfig);
  const sheenBg = useMotionTemplate`radial-gradient(240px circle at ${glareX}% ${glareY}%, rgba(234, 224, 212, 0.38), rgba(220, 233, 221, 0.14) 45%, transparent 72%)`;

  function handlePointerMove(e: React.PointerEvent<HTMLDivElement>) {
    if (simpleMode || e.pointerType === 'touch' || !ref.current) return;
    const rect = ref.current.getBoundingClientRect();
    const normX = (e.clientX - rect.left) / rect.width - 0.5;
    const normY = (e.clientY - rect.top) / rect.height - 0.5;
    px.set(normX);
    py.set(normY);
    glareX.set((normX + 0.5) * 100);
    glareY.set((normY + 0.5) * 100);
    if (!hovered) setHovered(true);
  }

  function handlePointerLeave() {
    px.set(0);
    py.set(0);
    setHovered(false);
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
      className={`relative transform-gpu will-change-transform ${className}`}
    >
      {children}
      {!simpleMode && (
        <motion.span
          aria-hidden="true"
          style={{ background: sheenBg }}
          animate={{ opacity: hovered ? 1 : 0 }}
          transition={{ duration: 0.2 }}
          className="pointer-events-none absolute inset-0 rounded-2xl"
        />
      )}
    </motion.div>
  );
}

interface MagneticButtonProps {
  children: React.ReactNode;
  className?: string;
  strength?: number;
}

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
