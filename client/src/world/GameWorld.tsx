import { OrbitControls } from "@react-three/drei";
import { useFrame } from "@react-three/fiber";
import { useRef } from "react";
import type { Group } from "three";
import {
  CLUTCHES,
  ZONES,
  baseAnchor,
  trainerPad,
  type WorldSnapshot,
} from "@nestlock/shared";
import { FollowCamera } from "./FollowCamera";

function Ground() {
  return (
    <group>
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, -0.02, 40]} receiveShadow>
        <planeGeometry args={[70, 120]} />
        <meshStandardMaterial color="#1f2d26" />
      </mesh>
      {/* Hub strip */}
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.01, -2]} receiveShadow>
        <planeGeometry args={[52, 22]} />
        <meshStandardMaterial color="#33463c" />
      </mesh>
      {ZONES.map((zone) => (
        <mesh
          key={zone.id}
          rotation={[-Math.PI / 2, 0, 0]}
          position={[0, 0.02, (zone.minZ + zone.maxZ) / 2]}
          receiveShadow
        >
          <planeGeometry args={[zone.maxX - zone.minX, zone.maxZ - zone.minZ]} />
          <meshStandardMaterial color={zone.color} transparent opacity={0.85} />
        </mesh>
      ))}
    </group>
  );
}

function Base({
  slot,
  pens,
  color,
  locked,
  name,
}: {
  slot: number;
  pens: WorldSnapshot["players"][0]["pens"];
  color: string;
  locked: boolean;
  name: string;
}) {
  const a = baseAnchor(slot);
  return (
    <group position={[a.x, 0, a.z]}>
      <mesh position={[0, 0.15, 0]} castShadow receiveShadow>
        <boxGeometry args={[6.2, 0.3, 5.2]} />
        <meshStandardMaterial color={locked ? "#5a6e62" : "#3d4f45"} />
      </mesh>
      <mesh position={[0, 1.1, 2.2]} castShadow>
        <boxGeometry args={[6.2, 2, 0.25]} />
        <meshStandardMaterial color={color} />
      </mesh>
      {pens.map((pen, i) => {
        const col = i % 2;
        const row = Math.floor(i / 2);
        const px = -1.6 + col * 3.2;
        const pz = -2.2 - row * 2.4;
        return (
          <group key={i} position={[px, 0, pz]}>
            <mesh position={[0, 0.35, 0]} castShadow>
              <boxGeometry args={[2.2, 0.7, 1.8]} />
              <meshStandardMaterial color="#2a3530" />
            </mesh>
            {pen.clutch && (
              <mesh position={[0, 1.1, 0]} castShadow>
                <sphereGeometry args={[0.45, 16, 16]} />
                <meshStandardMaterial
                  color={pen.clutch.color}
                  emissive={pen.clutch.color}
                  emissiveIntensity={0.25}
                />
              </mesh>
            )}
          </group>
        );
      })}
      {/* Name plate */}
      <mesh position={[0, 2.4, 2.2]}>
        <boxGeometry args={[2.4, 0.35, 0.08]} />
        <meshStandardMaterial color="#111814" />
      </mesh>
    </group>
  );
}

function NestMesh({
  x,
  z,
  rarity,
  available,
}: {
  x: number;
  z: number;
  rarity: keyof typeof CLUTCHES;
  available: boolean;
}) {
  const def = CLUTCHES[rarity];
  return (
    <group position={[x, 0, z]}>
      <mesh position={[0, 0.2, 0]} castShadow>
        <cylinderGeometry args={[1.1, 1.3, 0.4, 10]} />
        <meshStandardMaterial color="#5a4634" />
      </mesh>
      {available && (
        <mesh position={[0, 0.85, 0]} castShadow>
          <sphereGeometry args={[0.55, 16, 16]} />
          <meshStandardMaterial
            color={def.color}
            emissive={def.color}
            emissiveIntensity={0.35}
          />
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
  useFrame((_, dt) => {
    if (ref.current) ref.current.rotation.y += dt * (alert ? 4 : 1.2);
  });
  return (
    <group ref={ref} position={[x, 0, z]}>
      <mesh position={[0, 1.1, 0]} castShadow>
        <coneGeometry args={[0.7, 2.2, 5]} />
        <meshStandardMaterial
          color={alert ? "#c0392b" : "#6c3483"}
          emissive={alert ? "#c0392b" : "#000000"}
          emissiveIntensity={alert ? 0.4 : 0}
        />
      </mesh>
      <mesh position={[0, 2.3, 0]}>
        <sphereGeometry args={[0.35, 12, 12]} />
        <meshStandardMaterial color="#f5e6c8" />
      </mesh>
    </group>
  );
}

function PlayerMesh({
  x,
  z,
  rotY,
  color,
  carrying,
  isYou,
}: {
  x: number;
  z: number;
  rotY: number;
  color: string;
  carrying: boolean;
  isYou: boolean;
}) {
  return (
    <group position={[x, 0, z]} rotation={[0, rotY, 0]}>
      <mesh position={[0, 0.9, 0]} castShadow>
        <capsuleGeometry args={[0.35, 0.9, 4, 8]} />
        <meshStandardMaterial
          color={color}
          emissive={isYou ? color : "#000000"}
          emissiveIntensity={isYou ? 0.2 : 0}
        />
      </mesh>
      <mesh position={[0, 1.85, 0]} castShadow>
        <sphereGeometry args={[0.32, 12, 12]} />
        <meshStandardMaterial color="#f0e6d8" />
      </mesh>
      {carrying && (
        <mesh position={[0.45, 1.35, 0.2]} castShadow>
          <sphereGeometry args={[0.28, 12, 12]} />
          <meshStandardMaterial color="#e8c07a" emissive="#e8c07a" emissiveIntensity={0.3} />
        </mesh>
      )}
    </group>
  );
}

function TrainerPad() {
  const p = trainerPad();
  const ref = useRef<Group>(null);
  useFrame(({ clock }) => {
    if (ref.current) {
      ref.current.position.y = 0.05 + Math.sin(clock.elapsedTime * 2) * 0.05;
    }
  });
  return (
    <group ref={ref} position={[p.x, 0, p.z]}>
      <mesh rotation={[-Math.PI / 2, 0, 0]} receiveShadow>
        <circleGeometry args={[2.4, 24]} />
        <meshStandardMaterial color="#c45c26" />
      </mesh>
      <mesh position={[0, 0.4, 0]}>
        <torusGeometry args={[1.5, 0.08, 8, 32]} />
        <meshStandardMaterial color="#f2cc8f" emissive="#c45c26" emissiveIntensity={0.3} />
      </mesh>
    </group>
  );
}

function ZoneGates() {
  return (
    <group>
      {ZONES.filter((z) => z.mobilityGate > 0).map((zone) => (
        <mesh
          key={zone.id}
          position={[0, 1.2, zone.minZ - 0.4]}
          rotation={[0, 0, 0]}
        >
          <boxGeometry args={[44, 2.4, 0.25]} />
          <meshStandardMaterial
            color="#1a2421"
            transparent
            opacity={0.35}
            wireframe
          />
        </mesh>
      ))}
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
      <color attach="background" args={["#87a090"]} />
      <fog attach="fog" args={["#9bb5a4", 45, 130]} />
      <ambientLight intensity={0.55} />
      <directionalLight
        castShadow
        position={[20, 40, 10]}
        intensity={1.15}
        shadow-mapSize-width={2048}
        shadow-mapSize-height={2048}
      />
      <hemisphereLight args={["#dcead8", "#3a2e22", 0.45]} />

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
