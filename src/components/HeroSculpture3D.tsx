import React, { Component, useEffect, useMemo, useRef, useState } from 'react';
import { Canvas, useFrame, useThree } from '@react-three/fiber';
import { ContactShadows, Environment, Float, Lightformer } from '@react-three/drei';
import * as THREE from 'three';

function supportsWebGL(): boolean {
  if (typeof document === 'undefined') return false;
  try {
    const canvas = document.createElement('canvas');
    return Boolean(
      window.WebGLRenderingContext &&
        (canvas.getContext('webgl2') || canvas.getContext('webgl')),
    );
  } catch {
    return false;
  }
}

class CanvasErrorBoundary extends Component<
  { fallback: React.ReactNode; children: React.ReactNode },
  { hasError: boolean }
> {
  state = { hasError: false };

  static getDerivedStateFromError() {
    return { hasError: true };
  }

  render() {
    if (this.state.hasError) return this.props.fallback;
    return this.props.children;
  }
}

interface SculptureSceneProps {
  pointerRef: React.MutableRefObject<{ x: number; y: number }>;
  scrollRef: React.MutableRefObject<number>;
  hoveredRef: React.MutableRefObject<boolean>;
  ambientMode: boolean;
}

function LiquidGlassSculpture({
  pointerRef,
  scrollRef,
  hoveredRef,
  ambientMode,
}: SculptureSceneProps) {
  const groupRef = useRef<THREE.Group>(null);
  const outerRingRef = useRef<THREE.Mesh>(null);
  const innerCoreRef = useRef<THREE.Mesh>(null);
  const dynamicLightRef = useRef<THREE.PointLight>(null);
  const { camera } = useThree();

  const ribbonCurve = useMemo(() => {
    const points: THREE.Vector3[] = [];
    const steps = 64;
    for (let i = 0; i < steps; i += 1) {
      const t = (i / steps) * Math.PI * 2;
      const x = Math.sin(t) * 1.18 + Math.sin(t * 2) * 0.28;
      const y = Math.cos(t * 2) * 0.42 + Math.sin(t * 3) * 0.14;
      const z = Math.cos(t) * 0.92;
      points.push(new THREE.Vector3(x, y, z));
    }
    return new THREE.CatmullRomCurve3(points, true, 'catmullrom', 0.5);
  }, []);

  const pearlOffsets = useMemo(
    () => [
      { pos: [1.55, 0.72, 0.35] as [number, number, number], r: 0.11 },
      { pos: [-1.45, -0.58, 0.52] as [number, number, number], r: 0.085 },
      { pos: [0.35, 1.25, -0.45] as [number, number, number], r: 0.07 },
    ],
    [],
  );

  useFrame((state, delta) => {
    const dt = Math.min(delta, 0.05);
    const t = state.clock.getElapsedTime();
    const px = pointerRef.current.x;
    const py = pointerRef.current.y;
    const scroll = scrollRef.current;
    const hovered = hoveredRef.current;
    const motionFactor = ambientMode ? 0.45 : 1;

    if (groupRef.current) {
      const targetRotY = t * (ambientMode ? 0.1 : 0.16) + px * 0.42 * motionFactor + scroll * 0.95;
      const targetRotX = 0.24 + py * 0.28 * motionFactor - scroll * 0.25;
      const targetPosX = px * 0.16 * motionFactor;
      const targetPosY = Math.sin(t * 0.65) * 0.07 - py * 0.1 * motionFactor;
      const targetScale = hovered && !ambientMode ? 1.04 : ambientMode ? 0.92 : 1;

      groupRef.current.rotation.y = THREE.MathUtils.lerp(groupRef.current.rotation.y, targetRotY, dt * 3);
      groupRef.current.rotation.x = THREE.MathUtils.lerp(groupRef.current.rotation.x, targetRotX, dt * 3);
      groupRef.current.position.x = THREE.MathUtils.lerp(groupRef.current.position.x, targetPosX, dt * 3);
      groupRef.current.position.y = THREE.MathUtils.lerp(groupRef.current.position.y, targetPosY, dt * 3);
      const nextScale = THREE.MathUtils.lerp(groupRef.current.scale.x, targetScale, dt * 4);
      groupRef.current.scale.setScalar(nextScale);
    }

    if (outerRingRef.current) {
      outerRingRef.current.rotation.z = t * 0.12 + px * 0.2 * motionFactor;
      outerRingRef.current.rotation.x = Math.PI * 0.38 + py * 0.16 * motionFactor;
    }

    if (innerCoreRef.current) {
      innerCoreRef.current.rotation.y = -t * 0.2;
      innerCoreRef.current.rotation.z = Math.sin(t * 0.4) * 0.12;
    }

    if (dynamicLightRef.current) {
      dynamicLightRef.current.position.x = THREE.MathUtils.lerp(
        dynamicLightRef.current.position.x,
        px * 3.8 + 1.5,
        dt * 4,
      );
      dynamicLightRef.current.position.y = THREE.MathUtils.lerp(
        dynamicLightRef.current.position.y,
        py * 3.2 + 2.0,
        dt * 4,
      );
    }

    camera.position.x = THREE.MathUtils.lerp(camera.position.x, px * 0.26 * motionFactor, dt * 2.5);
    camera.position.y = THREE.MathUtils.lerp(camera.position.y, 0.2 + py * 0.18 * motionFactor, dt * 2.5);
    camera.lookAt(0, 0, 0);
  });

  return (
    <>
      <ambientLight intensity={1.15} color="#FAF6EF" />
      <directionalLight position={[4, 6, 5]} intensity={1.8} color="#FFF8EC" />
      <directionalLight position={[-4, -2, 3]} intensity={1.0} color="#DCE9DD" />
      <pointLight ref={dynamicLightRef} position={[2, 2, 3.5]} intensity={2.35} color="#668875" />

      <Environment resolution={256} frames={1}>
        <Lightformer
          form="rect"
          intensity={2.4}
          color="#FFF7E8"
          position={[0, 5, 2]}
          rotation={[Math.PI / 2, 0, 0]}
          scale={[10, 6, 1]}
        />
        <Lightformer
          form="ring"
          intensity={1.7}
          color="#DCE9DD"
          position={[-4, 1, 3]}
          rotation={[0, Math.PI / 3, 0]}
          scale={[4, 4, 1]}
        />
        <Lightformer
          form="rect"
          intensity={1.8}
          color="#294B38"
          position={[4, -2, -2]}
          rotation={[0, -Math.PI / 3, 0]}
          scale={[6, 3, 1]}
        />
        <Lightformer
          form="circle"
          intensity={1.5}
          color="#E8D8C3"
          position={[-3, 3, -3]}
          rotation={[0, Math.PI / 4, 0]}
          scale={[5, 5, 1]}
        />
      </Environment>

      <Float speed={1.2} rotationIntensity={0.1} floatIntensity={0.18}>
        <group ref={groupRef}>
          <mesh>
            <tubeGeometry args={[ribbonCurve, 160, 0.24, 32, true]} />
            <meshPhysicalMaterial
              color="#F5F1EA"
              transmission={0.82}
              thickness={1.45}
              roughness={0.08}
              metalness={0.03}
              ior={1.46}
              clearcoat={1}
              clearcoatRoughness={0.06}
              attenuationColor="#668875"
              attenuationDistance={1.95}
              sheen={0.6}
              sheenColor="#294B38"
              iridescence={0.2}
            />
          </mesh>

          <mesh ref={innerCoreRef} scale={0.6}>
            <torusKnotGeometry args={[0.92, 0.13, 160, 24, 2, 3]} />
            <meshPhysicalMaterial
              color="#294B38"
              roughness={0.22}
              metalness={0.5}
              clearcoat={0.85}
              clearcoatRoughness={0.12}
              sheen={0.4}
              sheenColor="#E8D8C3"
            />
          </mesh>

          <mesh ref={outerRingRef} rotation={[Math.PI * 0.38, 0.2, 0]}>
            <torusGeometry args={[1.66, 0.032, 20, 128]} />
            <meshPhysicalMaterial
              color="#E8D8C3"
              transmission={0.68}
              thickness={0.65}
              roughness={0.1}
              ior={1.44}
              attenuationColor="#668875"
              attenuationDistance={2.2}
            />
          </mesh>

          {!ambientMode &&
            pearlOffsets.map((p, idx) => (
              <mesh key={idx} position={p.pos}>
                <sphereGeometry args={[p.r, 24, 24]} />
                <meshPhysicalMaterial
                  color="#EAE0D4"
                  transmission={0.76}
                  thickness={0.85}
                  roughness={0.06}
                  ior={1.48}
                  attenuationColor="#668875"
                  attenuationDistance={1.2}
                />
              </mesh>
            ))}
        </group>
      </Float>

      {!ambientMode && (
        <ContactShadows
          position={[0, -1.78, 0]}
          opacity={0.18}
          scale={7}
          blur={2.8}
          far={3.5}
          color="#382820"
        />
      )}
    </>
  );
}

function SculptureFallback() {
  return (
    <div className="relative flex h-full w-full items-center justify-center">
      <svg viewBox="0 0 320 320" className="h-full w-full max-w-[320px] opacity-90">
        <defs>
          <linearGradient id="ribbonFallback" x1="40" y1="40" x2="280" y2="280" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stopColor="#F5F1EA" stopOpacity="0.95" />
            <stop offset="48%" stopColor="#DCE9DD" stopOpacity="0.9" />
            <stop offset="100%" stopColor="#668875" stopOpacity="0.85" />
          </linearGradient>
          <linearGradient id="ribbonCore" x1="80" y1="80" x2="240" y2="240" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stopColor="#294B38" />
            <stop offset="100%" stopColor="#668875" />
          </linearGradient>
        </defs>
        <ellipse
          cx="160"
          cy="160"
          rx="120"
          ry="74"
          transform="rotate(-24 160 160)"
          fill="none"
          stroke="#B7A394"
          strokeOpacity="0.45"
          strokeWidth="3.5"
        />
        <path
          d="M72 162C72 106 124 72 172 96C220 120 250 184 204 218C158 252 94 218 112 158C130 98 214 96 238 148"
          fill="none"
          stroke="url(#ribbonFallback)"
          strokeWidth="26"
          strokeLinecap="round"
        />
        <path
          d="M98 164C108 126 154 114 188 136C216 154 208 202 168 206C136 210 124 176 146 154"
          fill="none"
          stroke="url(#ribbonCore)"
          strokeWidth="9"
          strokeLinecap="round"
        />
      </svg>
    </div>
  );
}

interface HeroSculpture3DProps {
  className?: string;
  variant?: 'hero' | 'ambient';
}

export default function HeroSculpture3D({
  className = '',
  variant = 'hero',
}: HeroSculpture3DProps) {
  const [canRender3D, setCanRender3D] = useState(false);
  const [isCompactViewport, setIsCompactViewport] = useState(false);
  const pointerRef = useRef({ x: 0, y: 0 });
  const scrollRef = useRef(0);
  const hoveredRef = useRef(false);
  const ambientMode = variant === 'ambient';

  useEffect(() => {
    const reduced =
      typeof window !== 'undefined' &&
      window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
    const compact = typeof window !== 'undefined' && window.innerWidth < 768;
    setIsCompactViewport(compact);
    setCanRender3D(!reduced && supportsWebGL());
  }, []);

  useEffect(() => {
    function handlePointerMove(e: PointerEvent) {
      const factor = e.pointerType === 'touch' ? 0.45 : 1;
      const nx = ((e.clientX / Math.max(window.innerWidth, 1)) * 2 - 1) * factor;
      const ny = (-((e.clientY / Math.max(window.innerHeight, 1)) * 2 - 1)) * factor;
      pointerRef.current.x = Math.max(-1, Math.min(1, nx));
      pointerRef.current.y = Math.max(-1, Math.min(1, ny));
    }

    function handleScroll() {
      const maxScroll = Math.max(document.documentElement.scrollHeight - window.innerHeight, 1);
      scrollRef.current = Math.min(1, Math.max(0, window.scrollY / maxScroll));
    }

    window.addEventListener('pointermove', handlePointerMove, { passive: true });
    window.addEventListener('scroll', handleScroll, { passive: true });
    handleScroll();
    return () => {
      window.removeEventListener('pointermove', handlePointerMove);
      window.removeEventListener('scroll', handleScroll);
    };
  }, []);

  return (
    <div
      onMouseEnter={() => {
        hoveredRef.current = true;
      }}
      onMouseLeave={() => {
        hoveredRef.current = false;
      }}
      className={`relative select-none ${className}`}
    >
      {!ambientMode && (
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-6 rounded-full bg-[radial-gradient(circle_at_50%_48%,rgba(220,233,221,0.48)_0%,rgba(234,224,212,0.34)_48%,rgba(245,241,234,0)_74%)]"
        />
      )}

      {canRender3D ? (
        <CanvasErrorBoundary fallback={<SculptureFallback />}>
          <Canvas
            dpr={isCompactViewport ? [1, 1.25] : ambientMode ? [1, 1.5] : [1, 2]}
            camera={{ position: [0, 0.2, 4.75], fov: 38 }}
            gl={{
              alpha: true,
              antialias: true,
              powerPreference: ambientMode ? 'default' : 'high-performance',
            }}
            className="h-full w-full"
          >
            <LiquidGlassSculpture
              pointerRef={pointerRef}
              scrollRef={scrollRef}
              hoveredRef={hoveredRef}
              ambientMode={ambientMode}
            />
          </Canvas>
        </CanvasErrorBoundary>
      ) : (
        <SculptureFallback />
      )}
    </div>
  );
}
