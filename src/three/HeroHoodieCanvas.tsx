import React, { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { buildGarmentModel } from './garmentBuilder';
import {
  afterDraw,
  createProceduralTextures,
  detectSoftwareGl,
  isWebGLAvailable,
  prefersReducedMotion,
} from './webglUtils';
import { IMG_OBSIDIAN_HOODIE } from '../data/seedCatalog';

interface HeroHoodieCanvasProps {
  pointerRef: React.MutableRefObject<{ x: number; y: number }>;
  scrollProgressRef: React.MutableRefObject<number>;
  activeColorHex?: string;
}

const _spotTarget = new THREE.Vector3();

export const HeroHoodieCanvas: React.FC<HeroHoodieCanvasProps> = ({
  pointerRef,
  scrollProgressRef,
  activeColorHex = '#151517',
}) => {
  const mountRef = useRef<HTMLDivElement | null>(null);
  const [fallbackMode, setFallbackMode] = useState(false);
  const garmentSetterRef = useRef<((hex: string) => void) | null>(null);

  useEffect(() => {
    garmentSetterRef.current?.(activeColorHex);
  }, [activeColorHex]);

  useEffect(() => {
    const container = mountRef.current;
    if (!container) return;

    if (!isWebGLAvailable() || prefersReducedMotion()) {
      setFallbackMode(true);
      return;
    }

    const isSoftwareGl = detectSoftwareGl();
    const width = container.clientWidth || window.innerWidth;
    const height = container.clientHeight || window.innerHeight;

    const renderer = new THREE.WebGLRenderer({
      antialias: !isSoftwareGl,
      alpha: true,
      powerPreference: 'high-performance',
    });
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.15;
    renderer.setPixelRatio(isSoftwareGl ? 1 : Math.min(window.devicePixelRatio, 2));
    renderer.setSize(width, height);
    renderer.shadowMap.enabled = !isSoftwareGl;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;

    container.appendChild(renderer.domElement);

    const scene = new THREE.Scene();
    const pmremGenerator = new THREE.PMREMGenerator(renderer);
    const roomEnv = new RoomEnvironment();
    scene.environment = pmremGenerator.fromScene(roomEnv, 0.04).texture;
    roomEnv.dispose();
    pmremGenerator.dispose();

    const camera = new THREE.PerspectiveCamera(36, width / height, 0.1, 50);
    camera.position.set(0, 0.15, 3.6);

    // 3-Point Studio Lighting + Interactive Cursor Spotlight
    const hemiLight = new THREE.HemisphereLight(0xd8e0ef, 0x1a1918, 0.85);
    scene.add(hemiLight);

    const keyLight = new THREE.DirectionalLight(0xfef6ea, 2.2);
    keyLight.position.set(2.8, 3.5, 3.2);
    keyLight.castShadow = !isSoftwareGl;
    keyLight.shadow.mapSize.set(1024, 1024);
    keyLight.shadow.bias = -0.0005;
    scene.add(keyLight);

    const rimLight = new THREE.DirectionalLight(0xc2d0e8, 1.55);
    rimLight.position.set(-3.2, 2.0, -2.5);
    scene.add(rimLight);

    const pointerSpot = new THREE.SpotLight(0xf4f0e8, 4.5, 12, Math.PI / 4, 0.7, 1.4);
    pointerSpot.position.set(0, 1.2, 3.0);
    scene.add(pointerSpot);
    scene.add(pointerSpot.target);

    const textures = createProceduralTextures(renderer);
    const garment = buildGarmentModel('hoodie', activeColorHex, textures);
    garmentSetterRef.current = garment.setColor;
    garment.group.position.set(0.35, -0.05, 0);
    scene.add(garment.group);

    // RYVEX Signature Chrome Orbital Rings & Basalt Shards
    const orbitGroup = new THREE.Group();
    orbitGroup.position.copy(garment.group.position);
    const chromeRingMat = new THREE.MeshPhysicalMaterial({
      color: new THREE.Color('#D8DCE4'),
      metalness: 0.96,
      roughness: 0.14,
      clearcoat: 0.5,
      anisotropy: 0.8,
    });
    const ring1Geo = new THREE.TorusGeometry(1.12, 0.014, 16, 96);
    const ring1 = new THREE.Mesh(ring1Geo, chromeRingMat);
    ring1.rotation.set(Math.PI * 0.36, 0.25, -0.18);
    orbitGroup.add(ring1);

    const ring2Geo = new THREE.TorusGeometry(0.86, 0.01, 16, 80);
    const ring2 = new THREE.Mesh(ring2Geo, chromeRingMat);
    ring2.rotation.set(-Math.PI * 0.28, -0.42, 0.25);
    orbitGroup.add(ring2);

    const shardMat = new THREE.MeshStandardMaterial({
      color: new THREE.Color('#191A1D'),
      roughness: 0.65,
      metalness: 0.35,
      flatShading: true,
    });
    const shardGeo = new THREE.IcosahedronGeometry(0.085, 0);
    const shardOffsets = [
      [-1.15, 0.55, -0.35],
      [1.22, -0.25, 0.2],
      [-0.88, -0.58, 0.45],
      [0.95, 0.68, -0.25],
    ];
    const shards = shardOffsets.map(([sx, sy, sz], idx) => {
      const m = new THREE.Mesh(shardGeo, shardMat);
      m.position.set(sx, sy, sz);
      m.scale.set(1.2, 0.75 + idx * 0.15, 0.9);
      m.rotation.set(idx * 0.9, idx * 1.3, idx * 0.5);
      orbitGroup.add(m);
      return m;
    });
    scene.add(orbitGroup);

    // Soft Ground Contact Shadow
    const shadowPlane = new THREE.Mesh(
      new THREE.PlaneGeometry(2.4, 2.4),
      new THREE.MeshBasicMaterial({
        map: textures.shadowTex,
        transparent: true,
        opacity: 0.45,
        depthWrite: false,
      }),
    );
    shadowPlane.rotation.x = -Math.PI / 2;
    shadowPlane.position.set(0.35, -0.82, 0);
    scene.add(shadowPlane);

    // Subtle Silver Atmospheric Particles (120 motes)
    const particleCount = 120;
    const pGeo = new THREE.BufferGeometry();
    const pPos = new Float32Array(particleCount * 3);
    for (let i = 0; i < particleCount; i++) {
      pPos[i * 3] = (Math.random() - 0.5) * 6;
      pPos[i * 3 + 1] = (Math.random() - 0.5) * 4;
      pPos[i * 3 + 2] = (Math.random() - 0.5) * 3 - 0.5;
    }
    pGeo.setAttribute('position', new THREE.BufferAttribute(pPos, 3));
    const pMat = new THREE.PointsMaterial({
      color: 0xb9b9b9,
      size: 0.018,
      transparent: true,
      opacity: 0.45,
      depthWrite: false,
    });
    const particles = new THREE.Points(pGeo, pMat);
    scene.add(particles);

    if (!isSoftwareGl) {
      renderer.compile(scene, camera);
    }

    const handleContextLost = (e: Event) => {
      e.preventDefault();
      setFallbackMode(true);
    };
    renderer.domElement.addEventListener('webglcontextlost', handleContextLost);

    const handleResize = () => {
      if (!container) return;
      const w = container.clientWidth || window.innerWidth;
      const h = container.clientHeight || window.innerHeight;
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
      const elapsed = clock.getElapsedTime();

      const px = pointerRef.current.x;
      const py = pointerRef.current.y;
      const scroll = scrollProgressRef.current;

      // Smooth inertial rotation driven by pointer + scroll
      const targetRotY = px * 0.65 + scroll * Math.PI * 1.1 + Math.sin(elapsed * 0.4) * 0.12;
      const targetRotX = -py * 0.25 + scroll * 0.18;
      garment.group.rotation.y = THREE.MathUtils.damp(garment.group.rotation.y, targetRotY, 4.5, dt);
      garment.group.rotation.x = THREE.MathUtils.damp(garment.group.rotation.x, targetRotX, 4.5, dt);

      // Gentle levitation + scroll elevation
      const targetY = -0.04 + Math.sin(elapsed * 1.1) * 0.045 + scroll * 0.35;
      garment.group.position.y = THREE.MathUtils.damp(garment.group.position.y, targetY, 4, dt);

      // Responsive offset for mobile vs desktop
      const isNarrow = (container.clientWidth || window.innerWidth) < 1024;
      const targetX = isNarrow ? 0 : 0.45 - scroll * 0.35;
      garment.group.position.x = THREE.MathUtils.damp(garment.group.position.x, targetX, 4, dt);
      shadowPlane.position.x = garment.group.position.x;

      // Sync orbital chrome rings & shards with hoodie + slow spin
      orbitGroup.position.copy(garment.group.position);
      orbitGroup.rotation.y = elapsed * 0.18 + px * 0.35;
      orbitGroup.rotation.x = py * 0.14;
      shards.forEach((s, idx) => {
        s.rotation.y += dt * (0.4 + idx * 0.12);
        s.rotation.x += dt * 0.25;
      });

      // Dynamic pointer-following spotlight
      pointerSpot.position.x = THREE.MathUtils.damp(pointerSpot.position.x, px * 2.6, 6, dt);
      pointerSpot.position.y = THREE.MathUtils.damp(pointerSpot.position.y, 1.2 + py * 1.5, 6, dt);
      _spotTarget.set(garment.group.position.x, garment.group.position.y, 0);
      pointerSpot.target.position.copy(_spotTarget);

      particles.rotation.y = elapsed * 0.025 + px * 0.08;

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
      renderer.domElement.removeEventListener('webglcontextlost', handleContextLost);
      garment.dispose();
      ring1Geo.dispose();
      ring2Geo.dispose();
      chromeRingMat.dispose();
      shardGeo.dispose();
      shardMat.dispose();
      pGeo.dispose();
      pMat.dispose();
      shadowPlane.geometry.dispose();
      (shadowPlane.material as THREE.Material).dispose();
      textures.dispose();
      renderer.dispose();
      if (renderer.domElement.parentNode === container) {
        container.removeChild(renderer.domElement);
      }
    };
  }, [pointerRef, scrollProgressRef]);

  if (fallbackMode) {
    return (
      <div className="absolute inset-0 flex items-center justify-end pr-8 opacity-80 pointer-events-none">
        <img
          src={IMG_OBSIDIAN_HOODIE}
          alt="RYVEX 3D Obsidian Hoodie"
          referrerPolicy="no-referrer"
          className="w-[460px] max-w-[85vw] object-cover rounded-sm border border-white/10"
        />
      </div>
    );
  }

  return <div ref={mountRef} className="absolute inset-0 w-full h-full pointer-events-none" />;
};
