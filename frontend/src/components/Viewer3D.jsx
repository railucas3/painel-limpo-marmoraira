import React, { Suspense, useMemo, useRef } from 'react';
import { Canvas, useThree, useFrame } from '@react-three/fiber';
import { OrbitControls, ContactShadows, PerspectiveCamera } from '@react-three/drei';
import { migrateServices } from '../utils/services';

/**
 * Visualização 3D do orçamento. Lê o MESMO modelo canónico em cm do desenho 2D
 * (ver TechnicalCanvas): item.largura/altura e cada elemento com x/y/widthCm/heightCm
 * em cm relativos ao canto sup-esq da pedra. Aqui convertemos cm → metros (÷100).
 *
 * Mapeamento de eixos: 2D x (horizontal) → 3D X; 2D y (vertical/profundidade) → 3D Z.
 * A bancada fica centrada na origem; o topo da pedra em Y = THICKNESS.
 */

const CM = 0.01;            // cm → metros
const THICKNESS = 0.04;     // espessura da pedra (4 cm)

const STONE_COLORS = {
  default: '#cbd5e1',
  branco: '#e7e5e4',
  preto: '#1f2937',
  cinza: '#94a3b8',
  bege: '#d6c7a1',
};

function pickStoneColor(stone) {
  const name = `${stone?.color || stone?.name || ''}`.toLowerCase();
  if (name.includes('branco') || name.includes('white')) return STONE_COLORS.branco;
  if (name.includes('preto') || name.includes('black') || name.includes('absolut')) return STONE_COLORS.preto;
  if (name.includes('cinz') || name.includes('gray') || name.includes('grey')) return STONE_COLORS.cinza;
  if (name.includes('beige') || name.includes('bege') || name.includes('marfim')) return STONE_COLORS.bege;
  return STONE_COLORS.default;
}

// Converte (x,y,w,h) em cm (canto sup-esq, relativo à pedra) para centro 3D centrado na bancada.
function toCentered(xCm, yCm, wCm, hCm, benchW, benchD) {
  const cx = (Number(xCm || 0) + Number(wCm || 0) / 2) * CM - benchW / 2;
  const cz = (Number(yCm || 0) + Number(hCm || 0) / 2) * CM - benchD / 2;
  return [cx, cz];
}

function Bench({ widthCm, depthCm, color }) {
  const w = Number(widthCm) * CM;
  const d = Number(depthCm) * CM;
  return (
    <mesh position={[0, THICKNESS / 2, 0]} castShadow receiveShadow>
      <boxGeometry args={[w, THICKNESS, d]} />
      <meshStandardMaterial color={color} roughness={0.35} metalness={0.1} />
    </mesh>
  );
}

function Sink({ x, z, wCm, hCm }) {
  const w = Number(wCm) * CM;
  const d = Number(hCm) * CM;
  const bd = 0.18;                 // profundidade da cuba
  const wt = 0.012;                // espessura das paredes
  const iw = w * 0.86;             // largura interna
  const id = d * 0.82;             // profundidade interna
  const topY = THICKNESS + 0.006;  // rebordo um pouco acima do tampo
  const floorY = THICKNESS - bd;
  const wallH = topY - floorY;
  const wallCY = (topY + floorY) / 2;
  const steel = { color: '#b8c0c9', roughness: 0.18, metalness: 0.85 };

  return (
    <group position={[x, 0, z]}>
      {/* fundo da cuba */}
      <mesh position={[0, floorY + 0.006, 0]} receiveShadow>
        <boxGeometry args={[iw, 0.012, id]} />
        <meshStandardMaterial {...steel} />
      </mesh>
      {/* 4 paredes (cavidade aberta no topo — vê-se de cima) */}
      <mesh position={[0, wallCY, -id / 2]}><boxGeometry args={[iw + wt, wallH, wt]} /><meshStandardMaterial {...steel} /></mesh>
      <mesh position={[0, wallCY, id / 2]}><boxGeometry args={[iw + wt, wallH, wt]} /><meshStandardMaterial {...steel} /></mesh>
      <mesh position={[-iw / 2, wallCY, 0]}><boxGeometry args={[wt, wallH, id]} /><meshStandardMaterial {...steel} /></mesh>
      <mesh position={[iw / 2, wallCY, 0]}><boxGeometry args={[wt, wallH, id]} /><meshStandardMaterial {...steel} /></mesh>
      {/* ralo */}
      <mesh position={[0, floorY + 0.014, 0]} rotation={[Math.PI / 2, 0, 0]}>
        <cylinderGeometry args={[Math.min(iw, id) * 0.12, Math.min(iw, id) * 0.12, 0.006, 20]} />
        <meshStandardMaterial color="#64748b" roughness={0.3} metalness={0.8} />
      </mesh>
      {/* torneira (gooseneck) atrás da cuba */}
      <Faucet x={0} z={-d / 2 - 0.02} />
    </group>
  );
}

function Cooktop({ x, z, wCm, hCm }) {
  const w = Number(wCm) * CM;
  const d = Number(hCm) * CM;
  const r = Math.min(w, d) * 0.13;
  const burners = [
    [-w * 0.22, -d * 0.18], [w * 0.22, -d * 0.18],
    [-w * 0.22, d * 0.22], [w * 0.22, d * 0.22],
  ];
  return (
    <group position={[x, THICKNESS, z]}>
      {/* vidro preto */}
      <mesh position={[0, 0.011, 0]} castShadow>
        <boxGeometry args={[w * 0.94, 0.02, d * 0.94]} />
        <meshStandardMaterial color="#0b1220" roughness={0.15} metalness={0.6} />
      </mesh>
      {burners.map(([bx, bz], i) => (
        <group key={i} position={[bx, 0.022, bz]}>
          {/* anel exterior */}
          <mesh rotation={[Math.PI / 2, 0, 0]}>
            <torusGeometry args={[r, 0.007, 14, 32]} />
            <meshStandardMaterial color="#334155" roughness={0.4} metalness={0.7} />
          </mesh>
          {/* anel interior */}
          <mesh rotation={[Math.PI / 2, 0, 0]}>
            <torusGeometry args={[r * 0.55, 0.006, 12, 28]} />
            <meshStandardMaterial color="#475569" roughness={0.4} metalness={0.7} />
          </mesh>
          {/* centro */}
          <mesh position={[0, 0.002, 0]}>
            <cylinderGeometry args={[r * 0.2, r * 0.2, 0.01, 16]} />
            <meshStandardMaterial color="#1e293b" roughness={0.5} metalness={0.5} />
          </mesh>
        </group>
      ))}
      {/* botões à frente */}
      {[-w * 0.3, -w * 0.1, w * 0.1, w * 0.3].map((kx, i) => (
        <mesh key={`k${i}`} position={[kx, 0.024, d * 0.4]} rotation={[Math.PI / 2, 0, 0]}>
          <cylinderGeometry args={[0.012, 0.012, 0.012, 16]} />
          <meshStandardMaterial color="#94a3b8" roughness={0.3} metalness={0.7} />
        </mesh>
      ))}
    </group>
  );
}

function Zone({ x, z, wCm, hCm, color }) {
  const w = Number(wCm) * CM;
  const d = Number(hCm) * CM;
  return (
    <mesh position={[x, THICKNESS + 0.001, z]} rotation={[-Math.PI / 2, 0, 0]}>
      <planeGeometry args={[w, d]} />
      <meshStandardMaterial color={color} transparent opacity={0.35} roughness={0.6} />
    </mesh>
  );
}

function Faucet({ x, z }) {
  return (
    <group position={[x, THICKNESS, z]}>
      <mesh position={[0, 0.06, 0]}>
        <cylinderGeometry args={[0.012, 0.014, 0.12, 16]} />
        <meshStandardMaterial color="#cbd5e1" roughness={0.15} metalness={0.85} />
      </mesh>
      <mesh position={[0.03, 0.115, 0]} rotation={[0, 0, Math.PI / 2.3]}>
        <cylinderGeometry args={[0.011, 0.011, 0.08, 16]} />
        <meshStandardMaterial color="#cbd5e1" roughness={0.15} metalness={0.85} />
      </mesh>
    </group>
  );
}

function ServiceFilete({ x, z, wCm, hCm }) {
  const w = Number(wCm) * CM;
  const h = Number(hCm) * CM;
  const relief = 0.006;
  return (
    <group position={[x, THICKNESS, z]}>
      <mesh position={[0, relief / 2, 0]} castShadow>
        <boxGeometry args={[w, relief, h]} />
        <meshStandardMaterial color="#94a3b8" roughness={0.4} metalness={0.15} />
      </mesh>
    </group>
  );
}

function ServiceBorda({ x, z, wCm, hCm, tipo }) {
  const w = Number(wCm) * CM;
  const h = Number(hCm) * CM;
  const edge = 0.008;
  const tipo_val = tipo || 'reta';

  return (
    <group position={[x, THICKNESS, z]}>
      {tipo_val === 'boleada' && (
        <mesh castShadow>
          <cylinderGeometry args={[edge * 2, edge, h, 8, 1]} />
          <meshStandardMaterial color="#8b7ba8" roughness={0.3} metalness={0.2} />
        </mesh>
      )}
      {tipo_val !== 'boleada' && (
        <mesh position={[0, edge / 2, 0]} castShadow>
          <boxGeometry args={[w, edge, h]} />
          <meshStandardMaterial color="#8b7ba8" roughness={0.35} metalness={0.15} />
        </mesh>
      )}
    </group>
  );
}

function ServiceFrontao({ x, z, wCm, hCm }) {
  const w = Number(wCm) * CM;
  const h = Number(hCm) * CM;
  const height = 0.025;

  return (
    <group position={[x, THICKNESS, z]}>
      {/* Triângulo (teto) */}
      <mesh position={[0, height / 2, 0]} castShadow>
        <tetrahedronGeometry args={[Math.min(w, h) * 0.6]} />
        <meshStandardMaterial color="#2563eb" roughness={0.4} metalness={0.1} />
      </mesh>
    </group>
  );
}

function ServiceSaia({ x, z, wCm, hCm }) {
  const w = Number(wCm) * CM;
  const h = Number(hCm) * CM;
  const depth = 0.012;

  return (
    <group position={[x, THICKNESS, z]}>
      <mesh position={[0, depth / 2, 0]} castShadow>
        <boxGeometry args={[w, depth, h]} />
        <meshStandardMaterial color="#f59e0b" roughness={0.45} metalness={0.1} />
      </mesh>
    </group>
  );
}

function ServiceRodapia({ x, z, wCm, hCm }) {
  const w = Number(wCm) * CM;
  const h = Number(hCm) * CM;
  const height = 0.01;

  return (
    <group position={[x, THICKNESS + height / 2, z]}>
      <mesh castShadow>
        <boxGeometry args={[w, height, h]} />
        <meshStandardMaterial color="#06b6d4" roughness={0.4} metalness={0.12} />
      </mesh>
    </group>
  );
}

function ServiceRebaixoItaliano({ x, z, wCm, hCm }) {
  const w = Number(wCm) * CM;
  const h = Number(hCm) * CM;
  const depth = 0.008;

  return (
    <group position={[x, THICKNESS - depth / 2, z]}>
      {/* Depressão/rebaixo */}
      <mesh receiveShadow>
        <boxGeometry args={[w, depth, h]} />
        <meshStandardMaterial color="#64748b" roughness={0.5} metalness={0.08} />
      </mesh>
      {/* Borda/relevo da depressão */}
      <mesh position={[0, depth, 0]}>
        <boxGeometry args={[w + 0.004, 0.002, h + 0.004]} />
        <meshStandardMaterial color="#475569" roughness={0.35} metalness={0.15} />
      </mesh>
    </group>
  );
}

function ServiceTira({ x, z, wCm, hCm }) {
  const w = Number(wCm) * CM;
  const h = Number(hCm) * CM;
  const height = 0.007;

  return (
    <group position={[x, THICKNESS, z]}>
      <mesh position={[0, height / 2, 0]} castShadow>
        <boxGeometry args={[w, height, h]} />
        <meshStandardMaterial color="#14b8a6" roughness={0.42} metalness={0.12} />
      </mesh>
    </group>
  );
}

function ServiceRecorteCanto({ x, z }) {
  const size = 0.025;
  const thickness = 0.004;

  return (
    <group position={[x, THICKNESS, z]}>
      {/* Representa o recorte com uma pequena forma angular */}
      <mesh position={[0, thickness / 2, 0]} castShadow>
        <boxGeometry args={[size, thickness, size]} />
        <meshStandardMaterial color="#f97316" roughness={0.4} metalness={0.15} />
      </mesh>
    </group>
  );
}

function Scene({ item, stone }) {
  const benchW = Number(item?.largura || 0) * CM;
  const benchD = Number(item?.altura || 0) * CM;
  const color = pickStoneColor(stone);

  const elements = item?.canvasElements || [];
  const services = migrateServices(item);

  return (
    <>
      <PerspectiveCamera makeDefault position={[benchW * 0.9, Math.max(0.8, benchD), benchD * 1.4 + 0.6]} fov={45} />
      <OrbitControls enableDamping makeDefault target={[0, THICKNESS, 0]} />

      <ambientLight intensity={0.55} />
      <directionalLight position={[2, 4, 2]} intensity={1.1} castShadow shadow-mapSize={[1024, 1024]} />
      <directionalLight position={[-3, 2, -2]} intensity={0.4} />

      <Bench widthCm={item?.largura} depthCm={item?.altura} color={color} />

      {elements.map((el) => {
        const [x, z] = toCentered(el.x, el.y, el.widthCm, el.heightCm, benchW, benchD);
        if (el.type === 'cuba') return <Sink key={el.id} x={x} z={z} wCm={el.widthCm} hCm={el.heightCm} />;
        if (el.type === 'cooktop') return <Cooktop key={el.id} x={x} z={z} wCm={el.widthCm} hCm={el.heightCm} />;
        if (el.type === 'areaMolhada') return <Zone key={el.id} x={x} z={z} wCm={el.widthCm} hCm={el.heightCm} color="#3b82f6" />;
        if (el.type === 'areaSeca') return <Zone key={el.id} x={x} z={z} wCm={el.widthCm} hCm={el.heightCm} color="#f59e0b" />;
        return null;
      })}

      {services.map((svc) => {
        if (svc.visible === false) return null;
        const [x, z] = toCentered(svc.x, svc.y, svc.comprimento || 10, svc.altura || 10, benchW, benchD);

        if (svc.serviceKey === 'furos') {
          return <Faucet key={svc.id} x={x} z={z} />;
        } else if (svc.serviceKey === 'filete') {
          return <ServiceFilete key={svc.id} x={x} z={z} wCm={svc.comprimento} hCm={svc.altura} />;
        } else if (svc.serviceKey === 'tira') {
          return <ServiceTira key={svc.id} x={x} z={z} wCm={svc.comprimento} hCm={svc.altura} />;
        } else if (svc.serviceKey === 'borda') {
          return <ServiceBorda key={svc.id} x={x} z={z} wCm={svc.comprimento} hCm={6} tipo={svc.tipo} />;
        } else if (svc.serviceKey === 'frontao') {
          return <ServiceFrontao key={svc.id} x={x} z={z} wCm={svc.comprimento} hCm={svc.altura} />;
        } else if (svc.serviceKey === 'saia') {
          return <ServiceSaia key={svc.id} x={x} z={z} wCm={svc.comprimento} hCm={svc.altura} />;
        } else if (svc.serviceKey === 'rodapia') {
          return <ServiceRodapia key={svc.id} x={x} z={z} wCm={svc.comprimento} hCm={svc.altura} />;
        } else if (svc.serviceKey === 'rebaixoItaliano') {
          return <ServiceRebaixoItaliano key={svc.id} x={x} z={z} wCm={svc.comprimento} hCm={5} />;
        } else if (svc.serviceKey === 'recorteCanto') {
          return <ServiceRecorteCanto key={svc.id} x={x} z={z} />;
        }
        return null;
      })}

      <ContactShadows position={[0, 0, 0]} opacity={0.4} scale={Math.max(2, benchW * 2)} blur={2} far={2} />
      <gridHelper args={[Math.max(4, benchW * 3), 24, '#334155', '#1e293b']} position={[0, -0.001, 0]} />
    </>
  );
}

// Captura a imagem do canvas WebGL após alguns frames (para o PDF).
function Capturer({ onCapture }) {
  const gl = useThree((s) => s.gl);
  const frame = useRef(0);
  const done = useRef(false);
  useFrame(() => {
    if (done.current) return;
    frame.current += 1;
    if (frame.current >= 6) {
      done.current = true;
      try { onCapture(gl.domElement.toDataURL('image/png')); }
      catch (e) { onCapture(null); }
    }
  });
  return null;
}

export default function Viewer3D({ item, stones = [], onCapture }) {
  const stone = useMemo(
    () => stones.find((s) => `${s.id}` === `${item?.stone_id}`),
    [stones, item?.stone_id],
  );

  if (!Number(item?.largura) || !Number(item?.altura)) {
    return (
      <div className="flex h-[420px] items-center justify-center rounded-xl border border-dashed border-border bg-surface-muted text-center">
        <div>
          <p className="text-sm font-semibold">Informe a largura e a altura da peça</p>
          <p className="mt-1 text-xs text-muted-foreground">A visualização 3D usa as mesmas medidas do desenho técnico.</p>
        </div>
      </div>
    );
  }

  return (
    <div className="h-[480px] w-full overflow-hidden rounded-xl border border-border bg-gradient-to-b from-slate-100 to-slate-300">
      <Canvas shadows dpr={[1, 2]} gl={{ preserveDrawingBuffer: true }}>
        <Suspense fallback={null}>
          <Scene item={item} stone={stone} />
          {onCapture && <Capturer onCapture={onCapture} />}
        </Suspense>
      </Canvas>
    </div>
  );
}
