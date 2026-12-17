import * as THREE from 'three';

let cachedSoftwareGl: boolean | null = null;

export function detectSoftwareGl(): boolean {
  if (cachedSoftwareGl !== null) return cachedSoftwareGl;
  if (typeof document === 'undefined') return false;
  try {
    const canvas = document.createElement('canvas');
    const gl = canvas.getContext('webgl2') || canvas.getContext('webgl');
    if (!gl) {
      cachedSoftwareGl = true;
      return true;
    }
    const ext = gl.getExtension('WEBGL_debug_renderer_info');
    const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
    const gpu = String(gl.getParameter(param) || '');
    gl.getExtension('WEBGL_lose_context')?.loseContext();
    cachedSoftwareGl = /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
    return cachedSoftwareGl;
  } catch {
    cachedSoftwareGl = true;
    return true;
  }
}

export function isWebGLAvailable(): boolean {
  if (typeof document === 'undefined') return false;
  try {
    const canvas = document.createElement('canvas');
    const gl = canvas.getContext('webgl2') || canvas.getContext('webgl');
    const ok = Boolean(gl);
    gl?.getExtension('WEBGL_lose_context')?.loseContext();
    return ok;
  } catch {
    return false;
  }
}

export function prefersReducedMotion(): boolean {
  if (typeof window === 'undefined') return false;
  return window.matchMedia('(prefers-reduced-motion: reduce)').matches;
}

export function afterDraw(
  renderer: THREE.WebGLRenderer,
  cb: () => void,
  timerRef: { current: number },
): void {
  const gl = renderer.getContext() as WebGL2RenderingContext | null;
  if (!gl || typeof gl.fenceSync !== 'function') {
    timerRef.current = window.setTimeout(cb, 80);
    return;
  }
  const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
  gl.flush();
  const poll = () => {
    const state = sync && gl.getSyncParameter(sync, gl.SYNC_STATUS);
    if (state === gl.UNSIGNALED) {
      timerRef.current = window.setTimeout(poll, 5);
    } else {
      if (sync) gl.deleteSync(sync);
      timerRef.current = window.setTimeout(cb, 80);
    }
  };
  timerRef.current = window.setTimeout(poll, 5);
}

export interface ProceduralTextures {
  cottonBump: THREE.CanvasTexture;
  ribBump: THREE.CanvasTexture;
  shadowTex: THREE.CanvasTexture;
  dispose: () => void;
}

export function createProceduralTextures(renderer: THREE.WebGLRenderer): ProceduralTextures {
  const maxAniso = Math.min(8, renderer.capabilities.getMaxAnisotropy() || 1);

  // 1. Heavyweight 500GSM Cotton Twill / Loopback Bump Map
  const cottonCanvas = document.createElement('canvas');
  cottonCanvas.width = 256;
  cottonCanvas.height = 256;
  const cCtx = cottonCanvas.getContext('2d')!;
  cCtx.fillStyle = '#808080';
  cCtx.fillRect(0, 0, 256, 256);
  for (let y = 0; y < 256; y += 2) {
    for (let x = 0; x < 256; x += 2) {
      const diag = ((x + y) % 8 === 0) ? 24 : -14;
      const noise = ((x * 73 + y * 151) % 29) - 14;
      const v = Math.max(0, Math.min(255, 128 + diag + noise));
      cCtx.fillStyle = `rgb(${v},${v},${v})`;
      cCtx.fillRect(x, y, 2, 2);
    }
  }
  const cottonBump = new THREE.CanvasTexture(cottonCanvas);
  cottonBump.wrapS = THREE.RepeatWrapping;
  cottonBump.wrapT = THREE.RepeatWrapping;
  cottonBump.repeat.set(6, 6);
  cottonBump.anisotropy = maxAniso;

  // 2. Ribbed Knit Texture for Cuffs, Collar & Hem
  const ribCanvas = document.createElement('canvas');
  ribCanvas.width = 256;
  ribCanvas.height = 256;
  const rCtx = ribCanvas.getContext('2d')!;
  for (let x = 0; x < 256; x++) {
    const wave = Math.sin((x / 256) * Math.PI * 32) * 55 + 128;
    const v = Math.round(wave);
    rCtx.fillStyle = `rgb(${v},${v},${v})`;
    rCtx.fillRect(x, 0, 1, 256);
  }
  const ribBump = new THREE.CanvasTexture(ribCanvas);
  ribBump.wrapS = THREE.RepeatWrapping;
  ribBump.wrapT = THREE.RepeatWrapping;
  ribBump.repeat.set(3, 1);
  ribBump.anisotropy = maxAniso;

  // 3. Soft Radial Contact Shadow Texture
  const shCanvas = document.createElement('canvas');
  shCanvas.width = 256;
  shCanvas.height = 256;
  const sCtx = shCanvas.getContext('2d')!;
  const grad = sCtx.createRadialGradient(128, 128, 12, 128, 128, 122);
  grad.addColorStop(0, 'rgba(0,0,0,0.85)');
  grad.addColorStop(0.55, 'rgba(0,0,0,0.35)');
  grad.addColorStop(1, 'rgba(0,0,0,0)');
  sCtx.fillStyle = grad;
  sCtx.fillRect(0, 0, 256, 256);
  const shadowTex = new THREE.CanvasTexture(shCanvas);
  shadowTex.colorSpace = THREE.SRGBColorSpace;

  return {
    cottonBump,
    ribBump,
    shadowTex,
    dispose: () => {
      cottonBump.dispose();
      ribBump.dispose();
      shadowTex.dispose();
    },
  };
}
