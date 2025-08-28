import { useState, useRef, useEffect } from "react";
import { Canvas, useThree } from "@react-three/fiber";
import { OrbitControls, TransformControls } from "@react-three/drei";
import * as THREE from "three";
import { MdOpenWith, MdRotateRight, MdZoomOutMap, MdPanTool, MdZoomIn } from "react-icons/md";

// Loaders
import { GLTFLoader } from "three/examples/jsm/loaders/GLTFLoader";
import { OBJLoader } from "three/examples/jsm/loaders/OBJLoader";
import { FBXLoader } from "three/examples/jsm/loaders/FBXLoader";
import { STLLoader } from "three/examples/jsm/loaders/STLLoader";
import { ColladaLoader } from "three/examples/jsm/loaders/ColladaLoader";
import { TDSLoader } from "three/examples/jsm/loaders/TDSLoader";
import { PLYLoader } from "three/examples/jsm/loaders/PLYLoader";
import { VRMLLoader } from "three/examples/jsm/loaders/VRMLLoader";
import { AMFLoader } from "three/examples/jsm/loaders/AMFLoader";
import { DRACOLoader } from "three/examples/jsm/loaders/DRACOLoader";

export default function Scene() {
  const [uploadedModel, setUploadedModel] = useState(null);
  const [transformMode, setTransformMode] = useState("translate");
  const [orbitMode, setOrbitMode] = useState("rotate");
  const orbitRef = useRef();
  const transformRef = useRef();
  const originalTransform = useRef(null);


  const handleFileUpload = (event) => {
    const file = event.target.files[0];
    if (!file) return;

    const extension = file.name.split(".").pop().toLowerCase();
    const url = URL.createObjectURL(file);
    let loader;

    switch (extension) {
      case "glb":
      case "gltf":
        loader = new GLTFLoader();
        loader.load(url, (gltf) => handleModelLoaded(gltf.scene));
        break;

      case "obj":
        loader = new OBJLoader();
        loader.load(url, (obj) => {
          obj.traverse((child) => {
            if (child.isMesh && !child.material) {
              child.material = new THREE.MeshStandardMaterial({ color: 0xcccccc });
            }
          });
          handleModelLoaded(obj);
        });
        break;

      case "fbx":
        loader = new FBXLoader();

        loader.load(url, (fbx) => handleModelLoaded(fbx));

        break;

      case "stl":
        loader = new STLLoader();
        loader.load(url, (geometry) => {
          const material = new THREE.MeshStandardMaterial({ color: 0xcccccc });
          const mesh = new THREE.Mesh(geometry, material);
          handleModelLoaded(mesh);
        });
        break;

      case "dae":
        new ColladaLoader().load(url, (collada) => handleModelLoaded(collada.scene));

        break;

      case "3ds":
        new TDSLoader().load(url, (object) => handleModelLoaded(object));
        break;

      case "ply":
        loader = new PLYLoader();
        loader.load(url, (geometry) => {
          const points = new THREE.Points(
            geometry,
            new THREE.PointsMaterial({ size: 0.01, vertexColors: true })
          );
          handleModelLoaded(points);
        });
        break;

      case "wrl":
        new VRMLLoader().load(url, (object) => handleModelLoaded(object));
        break;

      case "amf":
        new AMFLoader().load(url, (gltf) => handleModelLoaded(gltf.scene));
        break;

      case "drc":
        loader = new DRACOLoader();
        loader.setDecoderPath("/draco/");
        loader.load(url, (geometry) => {
          const material = new THREE.MeshStandardMaterial({ color: 0xcccccc });
          handleModelLoaded(new THREE.Mesh(geometry, material));;
        });
        break;

      default:
        alert("Unsupported file format!");
    }
  };

const handleModelLoaded = (model) => {
  const pivot = wrapWithCenterPivotAndPlaceOnGround(model);

  // get bounding box center in world space
  const box = new THREE.Box3().setFromObject(model);
  const center = box.getCenter(new THREE.Vector3());

  // move pivot to ground (already in your helper)
  setUploadedModel(pivot);

  // 👇 store center for later (for TransformControls)
  pivot.userData.center = center;

  setTransformMode("translate");

  originalTransform.current = {
    position: pivot.position.clone(),
    rotation: pivot.rotation.clone(),
    scale: pivot.scale.clone(),
  };
};

  // Add reset view handler
  const handleResetView = () => {
    if (!uploadedModel || !orbitRef.current) return;

    // restore model’s original transform
    if (originalTransform.current) {
      uploadedModel.position.copy(originalTransform.current.position);
      uploadedModel.rotation.copy(originalTransform.current.rotation);
      uploadedModel.scale.copy(originalTransform.current.scale);
    }

    // reset camera view
    const box = new THREE.Box3().setFromObject(uploadedModel);
    const center = box.getCenter(new THREE.Vector3());
    const size = box.getSize(new THREE.Vector3()).length();

    orbitRef.current.target.copy(center);
    orbitRef.current.object.position.set(
      center.x + size * 0.5,
      center.y + size * 0.5,
      center.z + size * 0.5
    );
    orbitRef.current.update();
  };

  function Selection({ uploadedModel }) {
    const { camera, gl, scene } = useThree();
    const raycaster = useRef(new THREE.Raycaster());
    const mouse = useRef(new THREE.Vector2());
    const [selected, setSelected] = useState(null);

    useEffect(() => {
      const handleClick = (event) => {
        // Convert mouse pos to normalized device coords (-1 to +1)
        const rect = gl.domElement.getBoundingClientRect();
        mouse.current.x = ((event.clientX - rect.left) / rect.width) * 2 - 1;
        mouse.current.y = -((event.clientY - rect.top) / rect.height) * 2 + 1;

        raycaster.current.setFromCamera(mouse.current, camera);

        // Check intersections
        const intersects = raycaster.current.intersectObject(uploadedModel, true);

        if (intersects.length > 0) {
          const clicked = intersects[0].object;

          // Reset old selection
          if (selected && selected.material) {
            selected.material.emissive?.setHex(0x000000);
          }

          // Highlight new
          if (clicked.material) {
            if (!clicked.material.emissive) {
              clicked.material = new THREE.MeshStandardMaterial({
                color: clicked.material.color,
                emissive: 0xff0000, // highlight
              });
            } else {
              clicked.material.emissive.setHex(0xff0000);
            }
          }

          setSelected(clicked);
        }
      };

      gl.domElement.addEventListener("click", handleClick);
      return () => gl.domElement.removeEventListener("click", handleClick);
    }, [camera, gl, uploadedModel, selected]);

    return null;
  }

useEffect(() => {
  if (transformRef.current && uploadedModel) {
    const box = new THREE.Box3().setFromObject(uploadedModel);
    const center = box.getCenter(new THREE.Vector3());
    transformRef.current.position.copy(center);
  }
}, [uploadedModel, transformMode]);
  // ✅ Helper: wrap object in a pivot centered at its bounding box center and place on ground
  const wrapWithCenterPivotAndPlaceOnGround = (obj) => {
    const box = new THREE.Box3().setFromObject(obj);
    const center = box.getCenter(new THREE.Vector3());
    const size = box.getSize(new THREE.Vector3());

    // Create a pivot at world origin first
    const pivot = new THREE.Group();

    // Move the object so its bounding box center sits at the pivot origin
    obj.position.sub(center);

    // Add object under pivot
    pivot.add(obj);

    // Place the pivot so that the object's center is at (0, size.y/2, 0)
    // which positions the model on the ground and keeps controls at center
    pivot.position.set(0, size.y / 2, 0);

    return pivot;
  };


  return (
    <>
      {/* Upload button */}
      <div style={{ position: "absolute", top: 20, left: 20, zIndex: 10 }}>
        <label style={{ padding: "8px 12px", background: "white", borderRadius: "6px", cursor: "pointer", border: "1px solid #ccc" }}>
          Upload 3D Model
          <input
            type="file"
            accept=".glb,.gltf,.obj,.fbx,.stl,.dae,.3ds,.ply,.wrl,.amf,.drc"
            onChange={handleFileUpload}
            style={{ display: "none" }}
          />
        </label>
      </div>


      {/* Reset View Button */}
      <div style={{ position: "absolute", bottom: 20, right: 20, zIndex: 10 }}>
        <button
          onClick={handleResetView}
          style={{
            padding: "8px 12px",
            background: "#2196f3",
            color: "#fff",
            border: "none",
            borderRadius: "6px",
            cursor: "pointer"
          }}
        >
          Reset View
        </button>
      </div>

      {/* Transform Mode Buttons */}
      <div style={{ position: "absolute", top: 70, left: 20, zIndex: 10, display: "flex", flexDirection: "column" }}>
        <button onClick={() => setTransformMode("translate")} style={{ margin: "5px", padding: "8px", background: transformMode === "translate" ? "#4caf50" : "#fff", border: "1px solid #ccc", borderRadius: "6px", cursor: "pointer" }}>
          <MdOpenWith size={20} />
        </button>

        <button onClick={() => setTransformMode("rotate")} style={{ margin: "5px", padding: "8px", background: transformMode === "rotate" ? "#4caf50" : "#fff", border: "1px solid #ccc", borderRadius: "6px", cursor: "pointer" }}>
          <MdRotateRight size={20} />
        </button>

        <button onClick={() => setTransformMode("scale")} style={{ margin: "5px", padding: "8px", background: transformMode === "scale" ? "#4caf50" : "#fff", border: "1px solid #ccc", borderRadius: "6px", cursor: "pointer" }}>
          <MdZoomOutMap size={20} />
        </button>
      </div>

      {/* Orbit Mode Buttons */}
      <div style={{ position: "absolute", top: 70, right: 20, zIndex: 10, display: "flex", flexDirection: "column" }}>
        <button onClick={() => setOrbitMode("rotate")} style={{ margin: "5px", padding: "8px", background: orbitMode === "rotate" ? "#4caf50" : "#fff", border: "1px solid #ccc", borderRadius: "6px", cursor: "pointer" }}>
          <MdRotateRight size={20} />
        </button>

        <button onClick={() => setOrbitMode("pan")} style={{ margin: "5px", padding: "8px", background: orbitMode === "pan" ? "#4caf50" : "#fff", border: "1px solid #ccc", borderRadius: "6px", cursor: "pointer" }}>
          <MdPanTool size={20} />
        </button>

        <button onClick={() => setOrbitMode("zoom")} style={{ margin: "5px", padding: "8px", background: orbitMode === "zoom" ? "#4caf50" : "#fff", border: "1px solid #ccc", borderRadius: "6px", cursor: "pointer" }}>
          <MdZoomIn size={20} />
        </button>
      </div>

      {/* Canvas */}
      <Canvas shadows camera={{ position: [2.5, 1.6, 3.5], fov: 50 }} style={{ width: "100vw", height: "100vh" }}>
        <color attach="background" args={["#e0e0e0"]} />
        <hemisphereLight intensity={0.35} />
        <directionalLight position={[5, 5, 5]} intensity={1.2} castShadow />

        <primitive object={new THREE.GridHelper(50, 50, 0x444444, 0x888888)} />

       {uploadedModel && (
  <TransformControls
    ref={transformRef}
    mode={transformMode}
    position={uploadedModel.userData.center} // 👈 force gizmo to model center
  >
    <primitive object={uploadedModel} scale={1} />
  </TransformControls>
)}

        {/* ✅ Selection logic injected */}
        {uploadedModel && <Selection uploadedModel={uploadedModel} />}

        <OrbitControls
          ref={orbitRef}
          makeDefault
          enableRotate={orbitMode === "rotate"}
          enablePan={orbitMode === "pan"}
          enableZoom={orbitMode === "zoom"}
          mouseButtons={{
            LEFT: orbitMode === "rotate" ? THREE.MOUSE.ROTATE :
              orbitMode === "pan" ? THREE.MOUSE.PAN : null,
            RIGHT: null,
            MIDDLE: null,
          }}
        />
      </Canvas>

    </>
  );
}






