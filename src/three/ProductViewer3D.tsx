import React, { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import type { GarmentModelType } from '../types/store';
import { buildGarmentModel } from './garmentBuilder';
import {
  afterDraw,
  createProceduralTextures,
  detectSoftwareGl,
  isWebGLAvailable,
  prefersReducedMotion,
} from './webglUtils';

interface ProductViewer3DProps {
  modelType: GarmentModelType;
  colorHex: string;
  fallbackImage: string;
  productName: string;
}

export const ProductViewer3D: React.FC<ProductViewer3DProps> = ({
  modelType,
  colorHex,
  fallbackImage,
  productName,
}) => {
  const mountRef = useRef<HTMLDivElement | null>(null);
  const [fallback, setFallback] = useState(false);
  const setterRef = useRef<((hex: string) => void) | null>(null);

  useEffect(() => {
    setterRef.current?.(colorHex);
  }, [colorHex]);

  useEffect(() => {
    const container = mountRef.current;
    if (!container) return;

    if (!isWebGLAvailable() || prefersReducedMotion()) {
      setFallback(true);
      return;
    }

    const isSoftwareGl = detectSoftwareGl();
    const width = container.clientWidth || 480;
    const height = container.clientHeight || 480;

    const renderer = new THREE.WebGLRenderer({
      antialias: !isSoftwareGl,
      powerPreference: 'high-performance',
    });
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.15;
    renderer.setPixelRatio(isSoftwareGl ? 1 : Math.min(window.devicePixelRatio, 2));
    renderer.setSize(width, height);
    container.appendChild(renderer.domElement);

    const scene = new THREE.Scene();
    scene.background = new THREE.Color('#121214');

    const pmrem = new THREE.PMREMGenerator(renderer);
    const roomEnv = new RoomEnvironment();
    scene.environment = pmrem.fromScene(roomEnv, 0.04).texture;
    roomEnv.dispose();
    pmrem.dispose();

    const camera = new THREE.PerspectiveCamera(38, width / height, 0.1, 30);
    camera.position.set(0, 0.25, 2.55);

    const controls = new OrbitControls(camera, renderer.domElement);
    controls.enableDamping = !isSoftwareGl;
    controls.dampingFactor = 0.06;
    controls.enablePan = false;
    controls.minDistance = 1.6;
    controls.maxDistance = 4.2;

    scene.add(new THREE.HemisphereLight(0xdde4f2, 0x171717, 0.8));
    const key = new THREE.DirectionalLight(0xfcf4e8, 2.1);
    key.position.set(2.5, 3.2, 3.0);
    scene.add(key);

    const rim = new THREE.DirectionalLight(0xaab8d0, 1.4);
    rim.position.set(-2.5, 1.8, -2.5);
    scene.add(rim);

    const textures = createProceduralTextures(renderer);
    const garment = buildGarmentModel(modelType, colorHex, textures);
    setterRef.current = garment.setColor;
    scene.add(garment.group);

    if (!isSoftwareGl) {
      renderer.compile(scene, camera);
    }

    const handleResize = () => {
      if (!container) return;
      const w = container.clientWidth || 480;
      const h = container.clientHeight || 480;
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h);
    };
    window.addEventListener('resize', handleResize);

    const clock = new THREE.Clock();
    const frameIdRef = { current: 0 };
    let disposed = false;

    const tick = () => {
      if (disposed) return;
      const dt = Math.min(clock.getDelta(), 0.1);
      garment.group.rotation.y += dt * 0.35;
      controls.update();
      renderer.render(scene, camera);
      if (isSoftwareGl) {
        afterDraw(renderer, tick, frameIdRef);
      } else {
        frameIdRef.current = requestAnimationFrame(tick);
      }
    };
    tick();

    return () => {
      disposed = true;
      cancelAnimationFrame(frameIdRef.current);
      clearTimeout(frameIdRef.current);
      window.removeEventListener('resize', handleResize);
      controls.dispose();
      garment.dispose();
      textures.dispose();
      renderer.dispose();
      if (renderer.domElement.parentNode === container) {
        container.removeChild(renderer.domElement);
      }
    };
  }, [modelType]);

  if (fallback) {
    return (
      <img
        src={fallbackImage}
        alt={productName}
        referrerPolicy="no-referrer"
        className="w-full h-full object-cover"
      />
    );
  }

  return (
    <div className="relative w-full h-full bg-[#121214]">
      <div ref={mountRef} className="w-full h-full cursor-grab active:cursor-grabbing" />
      <div className="absolute bottom-3 left-3 px-2.5 py-1 bg-[#080808]/85 border border-white/10 text-[10px] tracking-widest uppercase text-[#B9B9B9] pointer-events-none">
        Drag to Rotate 360°
      </div>
    </div>
  );
};
