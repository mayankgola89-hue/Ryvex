import React, { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { ChevronDown, ChevronUp, RotateCcw, Eye } from 'lucide-react';
import type { Product } from '../types/store';
import { buildGarmentModel, type BuiltGarment } from './garmentBuilder';
import {
  afterDraw,
  createProceduralTextures,
  detectSoftwareGl,
  isWebGLAvailable,
  prefersReducedMotion,
} from './webglUtils';
import { formatInr } from '../utils/audio';

interface Showroom3DCanvasProps {
  products: Product[];
  onSelectProduct: (product: Product) => void;
}

const SWATCH_COLORS = [
  { label: 'Obsidian', hex: '#151517' },
  { label: 'Bone Cream', hex: '#EAE4D8' },
  { label: 'Basalt', hex: '#34353A' },
  { label: 'Silver Ash', hex: '#90949B' },
];

const _projVec = new THREE.Vector3();
const _camTarget = new THREE.Vector3();
const _camPosTarget = new THREE.Vector3();

export const Showroom3DCanvas: React.FC<Showroom3DCanvasProps> = ({
  products,
  onSelectProduct,
}) => {
  const showroomItems = products.slice(0, 4);
  const mountRef = useRef<HTMLDivElement | null>(null);
  const hotspotRefs = useRef<(HTMLButtonElement | null)[]>([]);

  const [activeIndex, setActiveIndex] = useState(0);
  const [activeColor, setActiveColor] = useState('#151517');
  const [dockCollapsed, setDockCollapsed] = useState(false);
  const [autoSpin, setAutoSpin] = useState(true);
  const [fallbackMode, setFallbackMode] = useState(false);

  const activeIndexRef = useRef(0);
  const autoSpinRef = useRef(true);
  const transitionActiveRef = useRef(false);
  const garmentsRef = useRef<BuiltGarment[]>([]);
  const pointerNdcRef = useRef({ x: 0, y: 0 });
  const resetCamFlagRef = useRef(false);

  useEffect(() => {
    activeIndexRef.current = activeIndex;
    transitionActiveRef.current = true;
  }, [activeIndex]);

  useEffect(() => {
    autoSpinRef.current = autoSpin;
  }, [autoSpin]);

  useEffect(() => {
    const active = garmentsRef.current[activeIndex];
    if (active) {
      active.setColor(activeColor);
    }
  }, [activeColor, activeIndex]);

  useEffect(() => {
    const container = mountRef.current;
    if (!container || showroomItems.length === 0) return;

    if (!isWebGLAvailable() || prefersReducedMotion()) {
      setFallbackMode(true);
      return;
    }

    const isSoftwareGl = detectSoftwareGl();
    const width = container.clientWidth || 1200;
    const height = container.clientHeight || 620;

    const renderer = new THREE.WebGLRenderer({
      antialias: !isSoftwareGl,
      powerPreference: 'high-performance',
    });
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.12;
    renderer.setPixelRatio(isSoftwareGl ? 1 : Math.min(window.devicePixelRatio, 2));
    renderer.setSize(width, height);
    renderer.shadowMap.enabled = !isSoftwareGl;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    container.appendChild(renderer.domElement);

    const scene = new THREE.Scene();
    scene.background = new THREE.Color('#0B0B0C');
    scene.fog = new THREE.FogExp2('#0B0B0C', 0.085);

    const pmremGenerator = new THREE.PMREMGenerator(renderer);
    const roomEnv = new RoomEnvironment();
    scene.environment = pmremGenerator.fromScene(roomEnv, 0.04).texture;
    roomEnv.dispose();
    pmremGenerator.dispose();

    const camera = new THREE.PerspectiveCamera(40, width / height, 0.1, 45);
    camera.position.set(0, 1.35, 6.4);

    const controls = new OrbitControls(camera, renderer.domElement);
    controls.enableDamping = !isSoftwareGl;
    controls.dampingFactor = 0.06;
    controls.enablePan = false;
    controls.minDistance = 2.6;
    controls.maxDistance = 9.5;
    controls.maxPolarAngle = Math.PI * 0.52;
    controls.minPolarAngle = Math.PI * 0.2;
    controls.addEventListener('start', () => {
      transitionActiveRef.current = false;
    });

    // Studio Showroom Lighting
    const hemi = new THREE.HemisphereLight(0xd9e2f2, 0x171717, 0.75);
    scene.add(hemi);

    const keyLight = new THREE.DirectionalLight(0xfcf4e6, 2.0);
    keyLight.position.set(4, 6, 4);
    keyLight.castShadow = !isSoftwareGl;
    keyLight.shadow.mapSize.set(1024, 1024);
    keyLight.shadow.camera.left = -5;
    keyLight.shadow.camera.right = 5;
    keyLight.shadow.camera.top = 5;
    keyLight.shadow.camera.bottom = -5;
    keyLight.shadow.bias = -0.0005;
    scene.add(keyLight);

    const rimLight = new THREE.DirectionalLight(0xaab8d0, 1.3);
    rimLight.position.set(-4, 3, -4);
    scene.add(rimLight);

    const mouseSpot = new THREE.SpotLight(0xf4f0e8, 5.5, 16, Math.PI / 5, 0.65, 1.4);
    mouseSpot.position.set(0, 3.6, 2.2);
    scene.add(mouseSpot);
    scene.add(mouseSpot.target);

    // Architectural Showroom Floor
    const floorGeo = new THREE.PlaneGeometry(32, 32);
    const floorMat = new THREE.MeshStandardMaterial({
      color: '#111113',
      roughness: 0.78,
      metalness: 0.12,
    });
    const floor = new THREE.Mesh(floorGeo, floorMat);
    floor.rotation.x = -Math.PI / 2;
    floor.position.y = -1.05;
    floor.receiveShadow = true;
    scene.add(floor);

    const textures = createProceduralTextures(renderer);
    const builtGarments: BuiltGarment[] = [];
    const plinthGeos: THREE.BufferGeometry[] = [];
    const plinthMat = new THREE.MeshStandardMaterial({
      color: '#1A1A1D',
      roughness: 0.45,
      metalness: 0.35,
    });

    const spacing = 2.15;
    const startX = -((showroomItems.length - 1) * spacing) / 2;

    showroomItems.forEach((item, idx) => {
      const x = startX + idx * spacing;
      const g = buildGarmentModel(item.modelType, item.primaryColorHex, textures);
      g.group.position.set(x, 0.15, 0);
      g.group.scale.setScalar(0.86);
      g.group.userData.itemIndex = idx;
      scene.add(g.group);
      builtGarments.push(g);

      const plinthGeo = new THREE.CylinderGeometry(0.62, 0.68, 0.22, 36);
      plinthGeos.push(plinthGeo);
      const plinth = new THREE.Mesh(plinthGeo, plinthMat);
      plinth.position.set(x, -0.94, 0);
      plinth.castShadow = true;
      plinth.receiveShadow = true;
      scene.add(plinth);

      const contactPlane = new THREE.Mesh(
        new THREE.PlaneGeometry(1.15, 1.15),
        new THREE.MeshBasicMaterial({
          map: textures.shadowTex,
          transparent: true,
          opacity: 0.55,
          depthWrite: false,
        }),
      );
      contactPlane.rotation.x = -Math.PI / 2;
      contactPlane.position.set(x, -0.82, 0);
      scene.add(contactPlane);
    });

    garmentsRef.current = builtGarments;

    if (!isSoftwareGl) {
      renderer.compile(scene, camera);
    }

    const raycaster = new THREE.Raycaster();
    const handlePointerMove = (e: PointerEvent) => {
      const rect = renderer.domElement.getBoundingClientRect();
      pointerNdcRef.current.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
      pointerNdcRef.current.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;
    };

    const handleClick = (e: MouseEvent) => {
      const rect = renderer.domElement.getBoundingClientRect();
      const ndc = new THREE.Vector2(
        ((e.clientX - rect.left) / rect.width) * 2 - 1,
        -((e.clientY - rect.top) / rect.height) * 2 + 1,
      );
      raycaster.setFromCamera(ndc, camera);
      const hits = raycaster.intersectObjects(
        builtGarments.map((b) => b.group),
        true,
      );
      if (hits.length > 0) {
        let obj: THREE.Object3D | null = hits[0].object;
        while (obj && obj.userData.itemIndex === undefined) {
          obj = obj.parent;
        }
        if (obj && typeof obj.userData.itemIndex === 'number') {
          setActiveIndex(obj.userData.itemIndex);
        }
      }
    };

    renderer.domElement.addEventListener('pointermove', handlePointerMove);
    renderer.domElement.addEventListener('click', handleClick);

    const handleResize = () => {
      if (!container) return;
      const w = container.clientWidth || 1200;
      const h = container.clientHeight || 620;
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h);
    };
    window.addEventListener('resize', handleResize);

    const handleContextLost = (e: Event) => {
      e.preventDefault();
      setFallbackMode(true);
    };
    renderer.domElement.addEventListener('webglcontextlost', handleContextLost);

    const clock = new THREE.Clock();
    const frameIdRef = { current: 0 };
    let disposed = false;

    const tick = () => {
      if (disposed) return;
      const dt = Math.min(clock.getDelta(), 0.1);
      const elapsed = clock.getElapsedTime();

      // Rotate & float garments
      builtGarments.forEach((g, idx) => {
        const isSel = idx === activeIndexRef.current;
        if (autoSpinRef.current) {
          g.group.rotation.y += dt * (isSel ? 0.52 : 0.22);
        }
        const floatY = (isSel ? 0.24 : 0.1) + Math.sin(elapsed * 1.4 + idx * 1.3) * 0.04;
        g.group.position.y = THREE.MathUtils.damp(g.group.position.y, floatY, 4, dt);
        const targetScale = isSel ? 0.94 : 0.8;
        const nextScale = THREE.MathUtils.damp(g.group.scale.x, targetScale, 5, dt);
        g.group.scale.setScalar(nextScale);
      });

      // Mouse-controlled showroom spotlight
      mouseSpot.target.position.x = THREE.MathUtils.damp(
        mouseSpot.target.position.x,
        pointerNdcRef.current.x * 4.2,
        6,
        dt,
      );
      mouseSpot.target.position.z = THREE.MathUtils.damp(
        mouseSpot.target.position.z,
        -pointerNdcRef.current.y * 2.0,
        6,
        dt,
      );

      // Smooth camera transition to focused garment or overview reset
      if (resetCamFlagRef.current) {
        _camTarget.set(0, 0.05, 0);
        _camPosTarget.set(0, 1.35, 6.4);
        controls.target.lerp(_camTarget, 1 - Math.exp(-5 * dt));
        camera.position.lerp(_camPosTarget, 1 - Math.exp(-5 * dt));
        if (camera.position.distanceTo(_camPosTarget) < 0.04) {
          resetCamFlagRef.current = false;
        }
      } else if (transitionActiveRef.current) {
        const focusX = startX + activeIndexRef.current * spacing;
        _camTarget.set(focusX, 0.18, 0);
        _camPosTarget.set(focusX * 0.65, 0.85, 4.35);
        controls.target.lerp(_camTarget, 1 - Math.exp(-4.5 * dt));
        camera.position.lerp(_camPosTarget, 1 - Math.exp(-4.5 * dt));
        if (camera.position.distanceTo(_camPosTarget) < 0.03) {
          transitionActiveRef.current = false;
        }
      }

      controls.update();
      renderer.render(scene, camera);

      // Project 3D garment hotspots to screen coordinates without React re-renders
      const w = container.clientWidth || 1200;
      const h = container.clientHeight || 620;
      builtGarments.forEach((g, idx) => {
        const btn = hotspotRefs.current[idx];
        if (!btn) return;
        _projVec.copy(g.group.position).add(new THREE.Vector3(0, 0.72, 0));
        _projVec.project(camera);
        if (_projVec.z > 1) {
          btn.style.opacity = '0';
          return;
        }
        const sx = ((_projVec.x + 1) / 2) * w;
        const sy = ((-_projVec.y + 1) / 2) * h;
        btn.style.opacity = '1';
        btn.style.transform = `translate3d(${sx}px, ${sy}px, 0) translate(-50%, -50%)`;
      });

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
      renderer.domElement.removeEventListener('pointermove', handlePointerMove);
      renderer.domElement.removeEventListener('click', handleClick);
      renderer.domElement.removeEventListener('webglcontextlost', handleContextLost);
      controls.dispose();
      builtGarments.forEach((g) => g.dispose());
      plinthGeos.forEach((g) => g.dispose());
      plinthMat.dispose();
      floorGeo.dispose();
      floorMat.dispose();
      textures.dispose();
      renderer.dispose();
      if (renderer.domElement.parentNode === container) {
        container.removeChild(renderer.domElement);
      }
    };
  }, [showroomItems.length]);

  const activeProduct = showroomItems[activeIndex] || showroomItems[0];

  if (fallbackMode) {
    return (
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6 py-8">
        {showroomItems.map((item) => (
          <button
            key={item.id}
            type="button"
            onClick={() => onSelectProduct(item)}
            className="text-left bg-[#171717] border border-white/10 p-4 hover:border-[#F4F0E8]/40 transition-colors"
          >
            <img
              src={item.images[0]}
              alt={item.name}
              referrerPolicy="no-referrer"
              className="w-full aspect-[4/3] object-cover mb-4"
            />
            <p className="text-xs text-[#B9B9B9] uppercase tracking-wider">{item.category}</p>
            <p className="text-sm font-semibold text-[#F4F0E8] mt-1">{item.name}</p>
            <p className="text-sm font-mono-spec text-[#F4F0E8] mt-2">{formatInr(item.priceInr)}</p>
          </button>
        ))}
      </div>
    );
  }

  return (
    <div className="relative w-full h-[640px] md:h-[700px] bg-[#0B0B0C] border border-white/10 overflow-hidden">
      {/* Isolated WebGL Container */}
      <div ref={mountRef} className="absolute inset-0 w-full h-full cursor-grab active:cursor-grabbing" />

      {/* Projected 3D Product Hotspots */}
      <div className="absolute inset-0 pointer-events-none z-10 overflow-hidden">
        {showroomItems.map((item, idx) => {
          const isActive = idx === activeIndex;
          return (
            <button
              key={item.id}
              ref={(el) => {
                hotspotRefs.current[idx] = el;
              }}
              type="button"
              onClick={() => setActiveIndex(idx)}
              className={`pointer-events-auto absolute top-0 left-0 px-3 py-1.5 text-[11px] font-medium tracking-wider uppercase transition-colors border whitespace-nowrap ${
                isActive
                  ? 'bg-[#F4F0E8] text-[#080808] border-[#F4F0E8]'
                  : 'bg-[#171717]/90 text-[#F4F0E8] border-white/20 hover:border-[#F4F0E8]'
              }`}
            >
              0{idx + 1}. {item.modelType}
            </button>
          );
        })}
      </div>

      {/* Top Minimal Info Bar */}
      {activeProduct && (
        <div className="absolute top-5 left-5 right-5 flex flex-wrap items-center justify-between gap-4 pointer-events-none z-10">
          <div className="bg-[#111113]/95 border border-white/10 px-4 py-2.5 pointer-events-auto">
            <div className="text-[11px] text-[#B9B9B9] tracking-widest uppercase">
              {activeProduct.category} · 3D Silhouette
            </div>
            <div className="text-base font-semibold text-[#F4F0E8] mt-0.5">
              {activeProduct.name}
            </div>
          </div>

          <button
            type="button"
            onClick={() => onSelectProduct(activeProduct)}
            className="pointer-events-auto inline-flex items-center gap-2 px-5 py-2.5 bg-[#F4F0E8] text-[#080808] text-xs font-semibold tracking-wider uppercase hover:bg-white transition-colors whitespace-nowrap"
          >
            <Eye className="w-4 h-4" />
            Inspect Piece · {formatInr(activeProduct.priceInr)}
          </button>
        </div>
      )}

      {/* Unified Collapsible Bottom Control Dock (Zero Viewport Occlusion) */}
      <div className="absolute bottom-5 left-1/2 -translate-x-1/2 z-20 flex flex-col items-center max-w-[94vw]">
        <button
          type="button"
          onClick={() => setDockCollapsed((v) => !v)}
          className="mb-1.5 inline-flex items-center gap-1.5 px-3 py-1 bg-[#171717] border border-white/15 text-[11px] text-[#B9B9B9] hover:text-[#F4F0E8] uppercase tracking-wider whitespace-nowrap"
        >
          {dockCollapsed ? <ChevronUp className="w-3.5 h-3.5" /> : <ChevronDown className="w-3.5 h-3.5" />}
          {dockCollapsed ? 'Show Showroom Controls' : 'Hide Controls'}
        </button>

        {!dockCollapsed && (
          <div className="flex flex-wrap items-center justify-center gap-4 px-5 py-3 bg-[#141416] border border-white/15">
            {/* Silhouette Switcher */}
            <div className="flex items-center gap-1">
              {showroomItems.map((item, idx) => (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setActiveIndex(idx)}
                  className={`px-3 py-1.5 text-xs font-medium uppercase tracking-wider transition-colors whitespace-nowrap ${
                    idx === activeIndex
                      ? 'bg-[#F4F0E8] text-[#080808]'
                      : 'text-[#B9B9B9] hover:text-[#F4F0E8] bg-[#1F1F23]'
                  }`}
                >
                  {item.modelType}
                </button>
              ))}
            </div>

            <div className="h-5 w-px bg-white/10 hidden sm:block" />

            {/* Fabric Finish Swatches */}
            <div className="flex items-center gap-2">
              <span className="text-[11px] text-[#777777] uppercase tracking-wider">Shade</span>
              {SWATCH_COLORS.map((swatch) => (
                <button
                  key={swatch.hex}
                  type="button"
                  title={swatch.label}
                  onClick={() => setActiveColor(swatch.hex)}
                  aria-label={`Set shade ${swatch.label}`}
                  className={`w-6 h-6 rounded-full border transition-transform ${
                    activeColor === swatch.hex
                      ? 'border-[#F4F0E8] scale-110'
                      : 'border-white/25 hover:scale-105'
                  }`}
                  style={{ backgroundColor: swatch.hex }}
                />
              ))}
            </div>

            <div className="h-5 w-px bg-white/10 hidden sm:block" />

            {/* Orbit & Reset Actions */}
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => setAutoSpin((s) => !s)}
                className={`px-3 py-1.5 text-xs uppercase tracking-wider border whitespace-nowrap ${
                  autoSpin
                    ? 'border-[#F4F0E8]/60 text-[#F4F0E8]'
                    : 'border-white/15 text-[#777777]'
                }`}
              >
                {autoSpin ? 'Auto-Rotate On' : 'Auto-Rotate Off'}
              </button>
              <button
                type="button"
                onClick={() => {
                  resetCamFlagRef.current = true;
                  transitionActiveRef.current = false;
                }}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs uppercase tracking-wider border border-white/15 text-[#B9B9B9] hover:text-[#F4F0E8] whitespace-nowrap"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                Overview
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
