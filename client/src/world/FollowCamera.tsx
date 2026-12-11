import { useFrame, useThree } from "@react-three/fiber";
import { useRef } from "react";
import * as THREE from "three";

export function FollowCamera({ target }: { target: [number, number, number] }) {
  const { camera } = useThree();
  const desired = useRef(new THREE.Vector3());
  const look = useRef(new THREE.Vector3());

  useFrame(() => {
    desired.current.set(target[0], target[1] + 18, target[2] + 14);
    camera.position.lerp(desired.current, 0.08);
    look.current.set(target[0], 0.5, target[2]);
    camera.lookAt(look.current);
  });

  return null;
}
