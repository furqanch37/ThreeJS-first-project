import { useGLTF } from "@react-three/drei";

/**
 * Simple GLTF/GLB loader component.
 * Usage: <Model scale={0.8} position={[0,-0.5,0]} />
 */
export default function Model(props) {
  const { scene } = useGLTF("/models/kitchen_chair.glb");
  return <primitive object={scene} {...props} />;
}

// Optional: prefetch the model
useGLTF.preload("/models/kitchen_chair.glb");
