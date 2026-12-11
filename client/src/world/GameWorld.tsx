import { OrbitControls, Text } from "@react-three/drei";
import { useFrame } from "@react-three/fiber";
import { useMemo, useRef } from "react";
import { DoubleSide, type Group, type Mesh } from "three";
import {
  CLUTCHES,
  ZONES,
  baseAnchor,
  trainerPad,
  type WorldSnapshot,
} from "@nestlock/shared";
import { FollowCamera } from "./FollowCamera";

const ZONE_LOOK: Record<
  string,
  { ground: string; accent: string; prop: string }
> = {
  meadow: {
    ground: "#b8e8c8",
    accent: "#7ed4ff",
    prop: "#5ecf8a",
  },
  shore: {
    ground: "#9ad7f5",
    accent: "#5ec8ff",
    prop: "#ffe8a8",
  },
  peak: {
    ground: "#c5d4f7",
    accent: "#8bb4ff",
    prop: "#a8b8e0",
  },
};

function hash(n: number) {
  const x = Math.sin(n * 127.1) * 43758.5453;
  return x - Math.floor(x);
}

function Ground() {
  return (
    <group>
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, -0.04, 42]} receiveShadow>
        <planeGeometry args={[90, 130]} />
        <meshStandardMaterial color="#dceef8" roughness={1} />
      </mesh>
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.01, -2]} receiveShadow>
        <planeGeometry args={[56, 24]} />
        <meshStandardMaterial color="#e8f4fc" roughness={0.92} />
      </mesh>
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.03, 6]} receiveShadow>
        <circleGeometry args={[5.5, 32]} />
        <meshStandardMaterial color="#cfe9fa" roughness={0.85} />
      </mesh>
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.025, 28]} receiveShadow>
        <planeGeometry args={[4.6, 70]} />
        <meshStandardMaterial color="#b9dff5" roughness={1} />
      </mesh>
      {ZONES.map((zone) => {
        const look = ZONE_LOOK[zone.id]!;
        const midZ = (zone.minZ + zone.maxZ) / 2;
        const depth = zone.maxZ - zone.minZ;
        const width = zone.maxX - zone.minX;
        return (
          <group key={zone.id}>
            <mesh
              rotation={[-Math.PI / 2, 0, 0]}
              position={[0, 0.02, midZ]}
              receiveShadow
            >
              <planeGeometry args={[width, depth]} />
              <meshStandardMaterial color={look.ground} roughness={0.95} />
            </mesh>
            <mesh
              rotation={[-Math.PI / 2, 0, 0]}
              position={[0, 0.04, zone.minZ + 0.6]}
              receiveShadow
            >
              <planeGeometry args={[width, 1.2]} />
              <meshStandardMaterial
                color={look.accent}
                roughness={0.75}
                emissive={look.accent}
                emissiveIntensity={0.12}
              />
            </mesh>
            <ZoneDecor zoneId={zone.id} minZ={zone.minZ} maxZ={zone.maxZ} />
          </group>
        );
      })}
    </group>
  );
}

function ZoneDecor({
  zoneId,
  minZ,
  maxZ,
}: {
  zoneId: string;
  minZ: number;
  maxZ: number;
}) {
  const look = ZONE_LOOK[zoneId]!;
  const props = useMemo(() => {
    const items: { x: number; z: number; s: number }[] = [];
    for (let i = 0; i < 18; i++) {
      const side = i % 2 === 0 ? -1 : 1;
      const x = side * (12 + hash(i + zoneId.length * 10) * 8);
      const z = minZ + 2 + hash(i * 3.7 + 2) * (maxZ - minZ - 4);
      items.push({ x, z, s: 0.6 + hash(i * 9.1) * 0.9 });
    }
    return items;
  }, [zoneId, minZ, maxZ]);

  return (
    <group>
      {props.map((p, i) => {
        if (zoneId === "meadow") {
          return (
            <group key={i} position={[p.x, 0, p.z]}>
              <mesh position={[0, p.s * 0.9, 0]} castShadow>
                <coneGeometry args={[p.s * 0.55, p.s * 1.8, 5]} />
                <meshStandardMaterial color={look.prop} roughness={0.85} />
              </mesh>
              <mesh position={[0, p.s * 0.15, 0]} castShadow>
                <cylinderGeometry args={[0.12, 0.16, p.s * 0.5, 6]} />
                <meshStandardMaterial color="#c4a882" />
              </mesh>
            </group>
          );
        }
        if (zoneId === "shore") {
          return (
            <mesh
              key={i}
              position={[p.x, p.s * 0.25, p.z]}
              rotation={[0, hash(i) * Math.PI, 0.2]}
              castShadow
            >
              <dodecahedronGeometry args={[p.s * 0.55, 0]} />
              <meshStandardMaterial color={look.prop} roughness={1} />
            </mesh>
          );
        }
        return (
          <mesh key={i} position={[p.x, p.s * 0.7, p.z]} castShadow>
            <coneGeometry args={[p.s * 0.4, p.s * 1.6, 4]} />
            <meshStandardMaterial color={look.prop} roughness={0.95} />
          </mesh>
        );
      })}
    </group>
  );
}

function EggMesh({
  color,
  scale = 1,
  bob = true,
  position = [0, 0, 0] as [number, number, number],
}: {
  color: string;
  scale?: number;
  bob?: boolean;
  position?: [number, number, number];
}) {
  const ref = useRef<Group>(null);
  useFrame(({ clock }) => {
    if (!ref.current || !bob) return;
    ref.current.position.y =
      position[1] + Math.sin(clock.elapsedTime * 2.4 + position[0]) * 0.08;
    ref.current.rotation.y = clock.elapsedTime * 0.6;
  });
  return (
    <group ref={ref} position={position} scale={scale}>
      <mesh castShadow>
        <sphereGeometry args={[0.42, 14, 14]} />
        <meshStandardMaterial
          color={color}
          emissive={color}
          emissiveIntensity={0.28}
          roughness={0.4}
        />
      </mesh>
      <mesh position={[0, 0.28, 0]} castShadow>
        <sphereGeometry args={[0.28, 12, 12]} />
        <meshStandardMaterial color={color} roughness={0.35} />
      </mesh>
      <mesh position={[0.18, 0.05, 0.28]}>
        <sphereGeometry args={[0.07, 8, 8]} />
        <meshStandardMaterial color="#2f80ed" />
      </mesh>
      <mesh position={[-0.2, -0.08, 0.25]}>
        <sphereGeometry args={[0.05, 8, 8]} />
        <meshStandardMaterial color="#2f80ed" />
      </mesh>
    </group>
  );
}

function Base({
  slot,
  pens,
  color,
  locked,
}: {
  slot: number;
  pens: WorldSnapshot["players"][0]["pens"];
  color: string;
  locked: boolean;
  name?: string;
}) {
  const a = baseAnchor(slot);
  return (
    <group position={[a.x, 0, a.z]}>
      <mesh position={[0, 0.18, -0.4]} castShadow receiveShadow>
        <boxGeometry args={[7.2, 0.36, 6.4]} />
        <meshStandardMaterial
          color={locked ? "#9fd4f5" : "#eef7fd"}
          roughness={0.8}
        />
      </mesh>
      <mesh position={[0, 0.4, -0.4]} receiveShadow>
        <boxGeometry args={[7.4, 0.08, 6.6]} />
        <meshStandardMaterial color={color} roughness={0.55} />
      </mesh>
      <mesh position={[0, 1.35, 2.55]} castShadow>
        <boxGeometry args={[7.2, 2.4, 0.35]} />
        <meshStandardMaterial color={color} roughness={0.55} />
      </mesh>
      <mesh position={[0, 2.35, 2.4]}>
        <boxGeometry args={[3.4, 0.55, 0.2]} />
        <meshStandardMaterial color="#ffffff" />
      </mesh>
      {[-3.2, 3.2].map((x) => (
        <mesh key={x} position={[x, 1.2, 2.55]} castShadow>
          <boxGeometry args={[0.35, 2.4, 0.35]} />
          <meshStandardMaterial color="#d6ebf8" />
        </mesh>
      ))}
      {[-3.3, 3.3].map((x) => (
        <mesh key={`rail-${x}`} position={[x, 0.85, -0.3]} castShadow>
          <boxGeometry args={[0.18, 1.1, 5.8]} />
          <meshStandardMaterial color="#c5e4f7" />
        </mesh>
      ))}
      {pens.map((pen, i) => {
        const col = i % 2;
        const row = Math.floor(i / 2);
        const px = -1.7 + col * 3.4;
        const pz = -2.0 - row * 2.5;
        return (
          <group key={i} position={[px, 0.2, pz]}>
            <mesh position={[0, 0.2, 0]} castShadow receiveShadow>
              <boxGeometry args={[2.5, 0.45, 2.1]} />
              <meshStandardMaterial color="#f7fbfe" roughness={0.85} />
            </mesh>
            <mesh position={[0, 0.7, 0.95]} castShadow>
              <boxGeometry args={[2.5, 0.7, 0.12]} />
              <meshStandardMaterial color="#7ec8ff" />
            </mesh>
            <mesh position={[-1.2, 0.7, 0]} castShadow>
              <boxGeometry args={[0.12, 0.7, 2.0]} />
              <meshStandardMaterial color="#7ec8ff" />
            </mesh>
            <mesh position={[1.2, 0.7, 0]} castShadow>
              <boxGeometry args={[0.12, 0.7, 2.0]} />
              <meshStandardMaterial color="#7ec8ff" />
            </mesh>
            {pen.clutch && (
              <EggMesh
                color={pen.clutch.color}
                position={[0, 1.05, 0]}
                scale={0.95}
              />
            )}
          </group>
        );
      })}
      {locked && (
        <mesh position={[0, 2.9, 2.2]}>
          <boxGeometry args={[1.2, 0.35, 0.2]} />
          <meshStandardMaterial
            color="#56ccf2"
            emissive="#3da9fc"
            emissiveIntensity={0.45}
          />
        </mesh>
      )}
    </group>
  );
}

function NestMesh({
  x,
  z,
  rarity,
  available,
  zoneId,
}: {
  x: number;
  z: number;
  rarity: keyof typeof CLUTCHES;
  available: boolean;
  zoneId: string;
}) {
  const def = CLUTCHES[rarity];
  const look = ZONE_LOOK[zoneId] ?? ZONE_LOOK.meadow!;
  return (
    <group position={[x, 0, z]}>
      <mesh position={[0, 0.18, 0]} castShadow receiveShadow>
        <cylinderGeometry args={[1.25, 1.55, 0.35, 10]} />
        <meshStandardMaterial color="#e8d5b5" roughness={1} />
      </mesh>
      <mesh position={[0, 0.42, 0]} castShadow>
        <torusGeometry args={[0.95, 0.22, 8, 14]} />
        <meshStandardMaterial color="#f0e2c4" roughness={0.9} />
      </mesh>
      {[0, 1, 2, 3].map((i) => (
        <mesh
          key={i}
          position={[
            Math.cos((i / 4) * Math.PI * 2) * 0.9,
            0.55,
            Math.sin((i / 4) * Math.PI * 2) * 0.9,
          ]}
          rotation={[0.4, i, 0.3]}
          castShadow
        >
          <boxGeometry args={[0.12, 0.12, 0.7]} />
          <meshStandardMaterial color={look.prop} />
        </mesh>
      ))}
      {available && <EggMesh color={def.color} position={[0, 0.95, 0]} scale={1.15} />}
      {!available && (
        <mesh position={[0, 0.55, 0]}>
          <cylinderGeometry args={[0.35, 0.45, 0.15, 8]} />
          <meshStandardMaterial color="#d7eaf7" />
        </mesh>
      )}
    </group>
  );
}

function GuardianMesh({
  x,
  z,
  alert,
}: {
  x: number;
  z: number;
  alert: boolean;
}) {
  const ref = useRef<Group>(null);
  const eyeL = useRef<Mesh>(null);
  const eyeR = useRef<Mesh>(null);
  useFrame(({ clock }, dt) => {
    if (ref.current) {
      ref.current.rotation.y += dt * (alert ? 3.2 : 0.9);
      ref.current.position.y =
        Math.sin(clock.elapsedTime * (alert ? 6 : 2)) * 0.08;
    }
    const glow = alert ? 0.85 : 0.2;
    if (eyeL.current) (eyeL.current.material as any).emissiveIntensity = glow;
    if (eyeR.current) (eyeR.current.material as any).emissiveIntensity = glow;
  });
  const body = alert ? "#ff7b72" : "#5ec8ff";
  return (
    <group ref={ref} position={[x, 0, z]}>
      <mesh position={[0, 1.05, 0]} castShadow>
        <boxGeometry args={[1.15, 1.55, 1.15]} />
        <meshStandardMaterial color={body} roughness={0.55} />
      </mesh>
      <mesh position={[0, 2.1, 0]} castShadow>
        <boxGeometry args={[1.0, 0.9, 1.0]} />
        <meshStandardMaterial color="#fff6ea" roughness={0.5} />
      </mesh>
      <mesh ref={eyeL} position={[-0.24, 2.2, 0.5]}>
        <boxGeometry args={[0.22, 0.22, 0.12]} />
        <meshStandardMaterial
          color="#3da9fc"
          emissive="#3da9fc"
          emissiveIntensity={0.25}
        />
      </mesh>
      <mesh ref={eyeR} position={[0.24, 2.2, 0.5]}>
        <boxGeometry args={[0.22, 0.22, 0.12]} />
        <meshStandardMaterial
          color="#3da9fc"
          emissive="#3da9fc"
          emissiveIntensity={0.25}
        />
      </mesh>
      <mesh position={[-0.85, 1.25, 0]} rotation={[0, 0, 0.35]} castShadow>
        <boxGeometry args={[0.38, 1.05, 0.38]} />
        <meshStandardMaterial color={body} />
      </mesh>
      <mesh position={[0.85, 1.25, 0]} rotation={[0, 0, -0.35]} castShadow>
        <boxGeometry args={[0.38, 1.05, 0.38]} />
        <meshStandardMaterial color={body} />
      </mesh>
    </group>
  );
}

/** Chunky bright “cloud runner” — original stylized avatar */
function PlayerMesh({
  x,
  z,
  rotY,
  color,
  carrying,
  isYou,
  rarityColor,
}: {
  x: number;
  z: number;
  rotY: number;
  color: string;
  carrying: boolean;
  isYou: boolean;
  rarityColor?: string;
}) {
  const body = useRef<Group>(null);
  const legs = useRef<Group>(null);
  useFrame(({ clock }) => {
    if (body.current) {
      body.current.position.y = Math.sin(clock.elapsedTime * 3.2 + x) * 0.05;
    }
    if (legs.current) {
      const swing = Math.sin(clock.elapsedTime * 8) * 0.18;
      legs.current.children[0]!.rotation.x = swing;
      legs.current.children[1]!.rotation.x = -swing;
    }
  });
  const shirt = color;
  const skin = "#ffe4c8";
  const pants = "#2f80ed";
  return (
    <group position={[x, 0, z]} rotation={[0, rotY, 0]}>
      <group ref={body}>
        {/* Oversized round head */}
        <mesh position={[0, 2.05, 0]} castShadow>
          <sphereGeometry args={[0.52, 16, 16]} />
          <meshStandardMaterial color={skin} roughness={0.45} />
        </mesh>
        {/* Hair cap */}
        <mesh position={[0, 2.35, -0.05]} castShadow>
          <sphereGeometry args={[0.48, 14, 14, 0, Math.PI * 2, 0, Math.PI * 0.55]} />
          <meshStandardMaterial color={shirt} roughness={0.5} />
        </mesh>
        {/* Eyes */}
        <mesh position={[-0.18, 2.1, 0.42]}>
          <sphereGeometry args={[0.1, 10, 10]} />
          <meshStandardMaterial color="#1a3a5c" />
        </mesh>
        <mesh position={[0.18, 2.1, 0.42]}>
          <sphereGeometry args={[0.1, 10, 10]} />
          <meshStandardMaterial color="#1a3a5c" />
        </mesh>
        <mesh position={[-0.15, 2.13, 0.5]}>
          <sphereGeometry args={[0.04, 8, 8]} />
          <meshStandardMaterial color="#ffffff" />
        </mesh>
        <mesh position={[0.21, 2.13, 0.5]}>
          <sphereGeometry args={[0.04, 8, 8]} />
          <meshStandardMaterial color="#ffffff" />
        </mesh>
        {/* Smile */}
        <mesh position={[0, 1.92, 0.46]} rotation={[0.3, 0, 0]}>
          <torusGeometry args={[0.12, 0.025, 8, 12, Math.PI]} />
          <meshStandardMaterial color="#e07a5f" />
        </mesh>
        {/* Chunky torso */}
        <mesh position={[0, 1.15, 0]} castShadow>
          <boxGeometry args={[0.95, 1.05, 0.65]} />
          <meshStandardMaterial
            color={shirt}
            emissive={isYou ? shirt : "#000000"}
            emissiveIntensity={isYou ? 0.22 : 0}
            roughness={0.5}
          />
        </mesh>
        {/* Collar stripe */}
        <mesh position={[0, 1.62, 0.34]}>
          <boxGeometry args={[0.7, 0.12, 0.08]} />
          <meshStandardMaterial color="#ffffff" />
        </mesh>
        {/* Arms */}
        <mesh position={[-0.68, 1.15, 0]} castShadow>
          <capsuleGeometry args={[0.18, 0.55, 4, 8]} />
          <meshStandardMaterial color={shirt} />
        </mesh>
        <mesh
          position={[0.72, carrying ? 1.5 : 1.15, carrying ? 0.28 : 0]}
          rotation={carrying ? [-0.7, 0, 0] : [0, 0, 0]}
          castShadow
        >
          <capsuleGeometry args={[0.18, 0.55, 4, 8]} />
          <meshStandardMaterial color={shirt} />
        </mesh>
        {/* Hands */}
        <mesh position={[-0.68, 0.72, 0]} castShadow>
          <sphereGeometry args={[0.16, 10, 10]} />
          <meshStandardMaterial color={skin} />
        </mesh>
        <mesh
          position={[0.72, carrying ? 1.15 : 0.72, carrying ? 0.55 : 0]}
          castShadow
        >
          <sphereGeometry args={[0.16, 10, 10]} />
          <meshStandardMaterial color={skin} />
        </mesh>
        {carrying && (
          <EggMesh
            color={rarityColor ?? "#7ec8ff"}
            position={[0.75, 1.75, 0.55]}
            scale={0.72}
            bob
          />
        )}
        {isYou && (
          <mesh position={[0, 2.75, 0]}>
            <coneGeometry args={[0.2, 0.32, 4]} />
            <meshStandardMaterial
              color="#56ccf2"
              emissive="#3da9fc"
              emissiveIntensity={0.55}
            />
          </mesh>
        )}
      </group>
      <group ref={legs}>
        <mesh position={[-0.24, 0.42, 0]} castShadow>
          <boxGeometry args={[0.32, 0.78, 0.36]} />
          <meshStandardMaterial color={pants} />
        </mesh>
        <mesh position={[0.24, 0.42, 0]} castShadow>
          <boxGeometry args={[0.32, 0.78, 0.36]} />
          <meshStandardMaterial color={pants} />
        </mesh>
        <mesh position={[-0.24, 0.08, 0.08]} castShadow>
          <boxGeometry args={[0.34, 0.16, 0.48]} />
          <meshStandardMaterial color="#ffffff" />
        </mesh>
        <mesh position={[0.24, 0.08, 0.08]} castShadow>
          <boxGeometry args={[0.34, 0.16, 0.48]} />
          <meshStandardMaterial color="#ffffff" />
        </mesh>
      </group>
    </group>
  );
}

function TrainerPad() {
  const p = trainerPad();
  const ref = useRef<Group>(null);
  useFrame(({ clock }) => {
    if (ref.current) {
      ref.current.rotation.y = clock.elapsedTime * 0.45;
      ref.current.position.y = 0.08 + Math.sin(clock.elapsedTime * 2.2) * 0.06;
    }
  });
  return (
    <group position={[p.x, 0, p.z]}>
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.02, 0]} receiveShadow>
        <circleGeometry args={[2.8, 28]} />
        <meshStandardMaterial color="#3da9fc" roughness={0.7} />
      </mesh>
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.04, 0]}>
        <ringGeometry args={[1.7, 2.35, 28]} />
        <meshStandardMaterial
          color="#ffffff"
          emissive="#5ec8ff"
          emissiveIntensity={0.35}
        />
      </mesh>
      <group ref={ref}>
        <mesh position={[0, 0.55, 0]}>
          <torusGeometry args={[1.35, 0.1, 10, 36]} />
          <meshStandardMaterial
            color="#b8e8ff"
            emissive="#3da9fc"
            emissiveIntensity={0.4}
          />
        </mesh>
        <mesh position={[0, 0.9, 0]} castShadow>
          <boxGeometry args={[0.7, 0.7, 0.7]} />
          <meshStandardMaterial color="#2f80ed" metalness={0.25} roughness={0.35} />
        </mesh>
      </group>
    </group>
  );
}

function ZoneGates() {
  return (
    <group>
      {ZONES.filter((z) => z.mobilityGate > 0).map((zone) => {
        const look = ZONE_LOOK[zone.id]!;
        return (
          <group key={zone.id} position={[0, 0, zone.minZ - 0.2]}>
            <mesh position={[-10, 1.4, 0]} castShadow>
              <boxGeometry args={[1.2, 2.8, 1.2]} />
              <meshStandardMaterial color={look.accent} />
            </mesh>
            <mesh position={[10, 1.4, 0]} castShadow>
              <boxGeometry args={[1.2, 2.8, 1.2]} />
              <meshStandardMaterial color={look.accent} />
            </mesh>
            <mesh position={[0, 2.6, 0]} castShadow>
              <boxGeometry args={[21, 0.45, 0.6]} />
              <meshStandardMaterial
                color="#ffffff"
                emissive={look.accent}
                emissiveIntensity={0.2}
              />
            </mesh>
            <Text
              position={[0, 3.2, 0.4]}
              fontSize={0.7}
              color="#1a4a7a"
              anchorX="center"
              anchorY="middle"
              outlineWidth={0.04}
              outlineColor="#ffffff"
            >
              {`${zone.name.toUpperCase()} · MOB ${zone.mobilityGate}`}
            </Text>
          </group>
        );
      })}
      <group position={[0, 0, ZONES[0]!.minZ - 0.2]}>
        <Text
          position={[0, 2.4, 0.4]}
          fontSize={0.65}
          color="#1a4a7a"
          anchorX="center"
          outlineWidth={0.035}
          outlineColor="#ffffff"
        >
          MEADOW · OPEN
        </Text>
      </group>
    </group>
  );
}

export function GameWorld({
  snapshot,
  youId,
}: {
  snapshot: WorldSnapshot | null;
  youId: string | null;
}) {
  const me = snapshot?.players.find((p) => p.id === youId);

  return (
    <>
      <color attach="background" args={["#b8e4ff"]} />
      <fog attach="fog" args={["#d4efff", 55, 135]} />
      <mesh scale={[-1, 1, 1]}>
        <sphereGeometry args={[160, 24, 16]} />
        <meshBasicMaterial color="#9ad4ff" side={DoubleSide} />
      </mesh>
      <mesh position={[0, -2, 40]} rotation={[-Math.PI / 2, 0, 0]}>
        <circleGeometry args={[170, 32]} />
        <meshBasicMaterial color="#e8f6fc" />
      </mesh>
      <ambientLight intensity={0.7} />
      <hemisphereLight args={["#ffffff", "#a8d4f0", 0.75]} />
      <directionalLight
        castShadow
        position={[24, 45, 16]}
        intensity={1.25}
        color="#fff8e8"
        shadow-mapSize-width={2048}
        shadow-mapSize-height={2048}
        shadow-camera-far={140}
        shadow-camera-left={-40}
        shadow-camera-right={40}
        shadow-camera-top={50}
        shadow-camera-bottom={-30}
      />
      <pointLight position={[0, 7, 6]} intensity={0.55} color="#7ec8ff" distance={30} />

      <Ground />
      <TrainerPad />
      <ZoneGates />

      {snapshot?.players.map((p) => (
        <Base
          key={`base-${p.id}`}
          slot={p.slot}
          pens={p.pens}
          color={p.color}
          locked={p.lockUntil > Date.now()}
          name={p.name}
        />
      ))}

      {snapshot?.nests.map((n) => (
        <NestMesh
          key={n.id}
          x={n.x}
          z={n.z}
          rarity={n.rarity}
          available={n.available}
          zoneId={n.zoneId}
        />
      ))}

      {snapshot?.guardians.map((g) => (
        <GuardianMesh key={g.id} x={g.x} z={g.z} alert={g.alert} />
      ))}

      {snapshot?.players.map((p) => (
        <PlayerMesh
          key={p.id}
          x={p.x}
          z={p.z}
          rotY={p.rotY}
          color={p.color}
          carrying={Boolean(p.carrying)}
          isYou={p.id === youId}
          rarityColor={p.carrying ? CLUTCHES[p.carrying.rarity].color : undefined}
        />
      ))}

      {me ? (
        <FollowCamera target={[me.x, 0, me.z]} />
      ) : (
        <OrbitControls maxPolarAngle={Math.PI / 2.2} />
      )}
    </>
  );
}
