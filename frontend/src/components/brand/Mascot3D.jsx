import React, { useRef, useMemo, useEffect, Suspense } from 'react';
import { Canvas, useFrame, useThree } from '@react-three/fiber';
import { ContactShadows, useGLTF, useAnimations } from '@react-three/drei';
import { clone as cloneSkinned } from 'three/examples/jsm/utils/SkeletonUtils.js';
import * as THREE from 'three';

/**
 * Mascot3D — carrega o mascote .glb (public/mascote.glb) em 3D real e toca as
 * animações embutidas. Fica sentado sobre o wordmark "zetto".
 *
 * - SitDangle em loop (sentado, pernas balançando).
 * - Segue o mouse; encara o formulário no foco; vira de costas na senha.
 * - Comemora (clapping) quando o login dá certo.
 *
 * Props: focusField ('email'|'password'|null), coverEyes, peek, celebrate.
 */

const MODEL_URL = '/mascote.glb';
const TARGET_HEIGHT = 3.2;

const prefersReduced = () =>
  typeof window !== 'undefined' &&
  window.matchMedia &&
  window.matchMedia('(prefers-reduced-motion: reduce)').matches;

const damp = THREE.MathUtils.damp;
const clamp = THREE.MathUtils.clamp;

function pick(names, ...patterns) {
  for (const p of patterns) {
    const hit = names.find((n) => p.test(n));
    if (hit) return hit;
  }
  return null;
}

function CatModel({ focusField = null, coverEyes = false, celebrate = false }) {
  const { gl } = useThree();
  const reduced = useRef(prefersReduced());
  const { scene, animations } = useGLTF(MODEL_URL);

  // clone correto p/ malha skinada + sombras + normaliza escala/posição
  const obj = useMemo(() => {
    const c = cloneSkinned(scene);
    c.traverse((o) => {
      if (o.isMesh) {
        o.castShadow = true;
        o.receiveShadow = true;
        o.frustumCulled = false;
        const mats = Array.isArray(o.material) ? o.material : [o.material];
        mats.forEach((m) => {
          if (!m) return;
          m.transparent = false; // o glb veio com opacity 0 (bug da conversão FBX→glTF)
          m.opacity = 1;
          m.depthWrite = true;
          if (m.metalness !== undefined) m.metalness = Math.min(m.metalness, 0.15);
          if (m.roughness !== undefined) m.roughness = Math.max(m.roughness, 0.55);
          m.needsUpdate = true;
        });
      }
    });
    c.updateMatrixWorld(true); // essencial: aplica os ossos antes de medir (malha skinada)
    const box = new THREE.Box3().setFromObject(c);
    const size = new THREE.Vector3();
    const center = new THREE.Vector3();
    box.getSize(size);
    box.getCenter(center);
    const s = size.y > 0 ? TARGET_HEIGHT / size.y : 1;
    c.scale.setScalar(s);
    c.position.set(-center.x * s, -box.min.y * s, -center.z * s);
    return c;
  }, [scene]);

  const rot = useRef();
  const { actions, names } = useAnimations(animations, rot);

  const idleName = useMemo(() => pick(names, /dangle/i, /idle(?!.*hold)/i, /sit(?!ting)/i) || names[0], [names]);
  const celebName = useMemo(() => pick(names, /clap/i, /jump(?!.*run)/i, /dance/i), [names]);

  useEffect(() => {
    const a = actions[idleName];
    if (a) a.reset().setEffectiveWeight(1).fadeIn(0.4).play();
    return () => { if (a) a.fadeOut(0.2); };
  }, [actions, idleName]);

  useEffect(() => {
    if (!celebrate) return;
    const idle = actions[idleName];
    const cel = actions[celebName];
    if (!cel) return;
    cel.reset();
    cel.setLoop(THREE.LoopOnce, 1);
    cel.clampWhenFinished = true;
    if (idle) idle.fadeOut(0.2);
    cel.setEffectiveWeight(1).fadeIn(0.2).play();
    const dur = (cel.getClip().duration || 1.6) * 1000;
    const t = setTimeout(() => {
      cel.fadeOut(0.3);
      if (idle) idle.reset().fadeIn(0.3).play();
    }, dur);
    return () => clearTimeout(t);
  }, [celebrate, actions, celebName, idleName]);

  const s = useRef({ tx: 0, focus: null, cover: false });
  useEffect(() => { s.current.focus = focusField; }, [focusField]);
  useEffect(() => { s.current.cover = coverEyes; }, [coverEyes]);

  useEffect(() => {
    if (reduced.current) return;
    let raf = 0;
    const onMove = (e) => {
      cancelAnimationFrame(raf);
      raf = requestAnimationFrame(() => {
        const r = gl.domElement.getBoundingClientRect();
        const cx = r.left + r.width / 2;
        s.current.tx = clamp((e.clientX - cx) / (r.width / 2), -1.4, 1.4);
      });
    };
    window.addEventListener('mousemove', onMove);
    return () => { window.removeEventListener('mousemove', onMove); cancelAnimationFrame(raf); };
  }, [gl]);

  useFrame((_, dt) => {
    const c = s.current;
    const k = Math.min(dt, 0.05);
    let ry = 0;
    if (c.cover) ry = Math.PI * 0.85;
    else if (c.focus) ry = 0.55;
    else ry = clamp(c.tx, -1, 1) * 0.5;
    if (rot.current) rot.current.rotation.y = damp(rot.current.rotation.y, ry, 6, k);
  });

  return (
    <group ref={rot}>
      <primitive object={obj} />
    </group>
  );
}

useGLTF.preload(MODEL_URL);

export default function Mascot3D({ focusField = null, coverEyes = false, peek = false, celebrate = false }) {
  return (
    <div className="relative mx-auto w-fit select-none">
      <div className="relative z-10 mx-auto" style={{ width: 'min(80vw, 360px)', height: 360, marginBottom: '-2.4rem' }}>
        <Canvas
          shadows
          dpr={[1, 2]}
          gl={{ antialias: true, alpha: true }}
          camera={{ position: [0, 1.85, 6.6], fov: 30 }}
          onCreated={({ camera }) => camera.lookAt(0, 1.55, 0)}
        >
          <ambientLight intensity={1.0} />
          <directionalLight position={[4, 8, 6]} intensity={1.6} castShadow shadow-mapSize-width={1024} shadow-mapSize-height={1024} />
          <directionalLight position={[-5, 4, 3]} intensity={0.6} color="#cfe0ff" />
          <directionalLight position={[0, 3, 9]} intensity={0.95} color="#ffffff" />
          <directionalLight position={[0, 2, -6]} intensity={0.5} color="#fff3e6" />

          <Suspense fallback={null}>
            <CatModel focusField={focusField} coverEyes={coverEyes} celebrate={celebrate} />
          </Suspense>

          <ContactShadows position={[0, 0.01, 0]} opacity={0.4} scale={7} blur={2.6} far={4} resolution={512} color="#000000" />
        </Canvas>
      </div>

      {/* Wordmark "zetto" (o mascote senta em cima) */}
      <div className="relative text-center font-semibold leading-none tracking-tight text-foreground text-[72px] sm:text-[96px] md:text-[112px]">
        <span className="relative inline-block">
          zetto
          <span className="pointer-events-none absolute inset-x-2 bottom-2 -z-10 h-[6px] rounded-full bg-accent/40 blur-[2px]" />
        </span>
      </div>
    </div>
  );
}
