import React, { useEffect, useRef } from 'react';
import * as THREE from 'three';

const NEBULA_VERTEX_SHADER = `
  varying vec2 vUv;
  void main() {
    vUv = uv;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`;

const NEBULA_FRAGMENT_SHADER = `
  uniform float uTime;
  uniform vec2 uPointer;
  varying vec2 vUv;

  float hash(vec2 p) {
    p = fract(p * vec2(123.34, 456.21));
    p += dot(p, p + 45.32);
    return fract(p.x * p.y);
  }

  float noise(vec2 p) {
    vec2 i = floor(p);
    vec2 f = fract(p);
    float a = hash(i);
    float b = hash(i + vec2(1.0, 0.0));
    float c = hash(i + vec2(0.0, 1.0));
    float d = hash(i + vec2(1.0, 1.0));
    vec2 u = f * f * (3.0 - 2.0 * f);
    return mix(a, b, u.x) + (c - a) * u.y * (1.0 - u.x) + (d - b) * u.x * u.y;
  }

  float fbm(vec2 p) {
    float value = 0.0;
    float amp = 0.5;
    mat2 rot = mat2(cos(0.5), sin(0.5), -sin(0.5), cos(0.5));
    for (int i = 0; i < 4; i++) {
      value += amp * noise(p);
      p = rot * p * 2.02 + vec2(0.1, 0.07);
      amp *= 0.5;
    }
    return value;
  }

  void main() {
    vec2 centered = (vUv - 0.5) * 2.2 + uPointer * 0.08;
    float t = uTime * 0.02;
    float n1 = fbm(centered + vec2(t, -t * 0.6));
    float n2 = fbm(centered * 1.6 - vec2(t * 0.5, t));
    float radial = smoothstep(1.55, 0.05, length(centered));

    vec3 bg = vec3(0.018, 0.018, 0.022);
    vec3 warmNebula = vec3(0.085, 0.06, 0.048);
    vec3 deepCosmic = vec3(0.038, 0.052, 0.095);

    vec3 col = mix(bg, warmNebula, clamp(n1 * n2 * 2.0, 0.0, 1.0) * radial);
    col = mix(col, deepCosmic, clamp(n2 * 0.75, 0.0, 1.0) * radial);

    gl_FragColor = vec4(col, 0.88);
  }
`;

const REAL_STAR_VERTEX_SHADER = `
  attribute float aSize;
  attribute float aPhase;
  attribute float aBrightness;
  attribute vec3 aColor;

  uniform float uTime;
  uniform float uPixelRatio;

  varying vec3 vColor;
  varying float vAlpha;
  varying float vBrightness;

  void main() {
    vColor = aColor;
    vBrightness = aBrightness;

    vec4 mvPosition = modelViewMatrix * vec4(position, 1.0);

    float twinkleSpeed = 1.1 + fract(aPhase) * 1.8;
    float twinkle = sin(uTime * twinkleSpeed + aPhase * 6.2831) * cos(uTime * (twinkleSpeed * 0.63) + aPhase * 3.1415);
    float twinkleAmp = mix(0.28, 0.08, aBrightness);
    vAlpha = clamp(aBrightness * (1.0 + twinkle * twinkleAmp), 0.15, 1.0);

    float distScale = 18.0 / max(-mvPosition.z, 1.5);
    gl_PointSize = clamp(aSize * distScale * uPixelRatio, 1.6, 46.0);
    gl_Position = projectionMatrix * mvPosition;
  }
`;

const REAL_STAR_FRAGMENT_SHADER = `
  varying vec3 vColor;
  varying float vAlpha;
  varying float vBrightness;

  void main() {
    vec2 uv = gl_PointCoord - vec2(0.5);
    float dist = length(uv) * 2.0;
    if (dist > 1.0) discard;

    // 1. Intense Airy disc pinpoint stellar core
    float core = exp(-dist * dist * 46.0);

    // 2. Soft optical Moffat / Gaussian atmospheric glow halo
    float halo = exp(-dist * 4.4) * 0.65;

    // 3. Subtle 4-point telescope spider-vane diffraction spikes on higher-magnitude stars
    float spikeStrength = smoothstep(0.66, 0.98, vBrightness);
    float spikeH = exp(-abs(uv.y) * 52.0) * exp(-abs(uv.x) * 4.2);
    float spikeV = exp(-abs(uv.x) * 52.0) * exp(-abs(uv.y) * 4.2);
    float spikes = (spikeH + spikeV) * 0.55 * spikeStrength;

    vec3 starRgb = mix(vColor, vec3(1.0, 0.99, 0.98), clamp(core * 1.25, 0.0, 1.0));
    float intensity = (core * 1.35 + halo + spikes) * vAlpha;

    float edgeFade = smoothstep(1.0, 0.25, dist);
    gl_FragColor = vec4(starRgb, clamp(intensity * edgeFade, 0.0, 1.0));
  }
`;

interface CosmicStarfieldBackgroundProps {
  starCount?: number;
}

export const CosmicStarfieldBackground: React.FC<CosmicStarfieldBackgroundProps> = ({
  starCount = 2600,
}) => {
  const canvasMountRef = useRef<HTMLDivElement | null>(null);
  const pointerRef = useRef({ x: 0, y: 0 });

  useEffect(() => {
    const mountEl = canvasMountRef.current;
    if (!mountEl) return;

    const isSoftwareGl = (() => {
      const gl = document.createElement('canvas').getContext('webgl2');
      if (!gl) return true;
      const ext = gl.getExtension('WEBGL_debug_renderer_info');
      const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
      const gpu = String(gl.getParameter(param));
      gl.getExtension('WEBGL_lose_context')?.loseContext();
      return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
    })();

    const width = mountEl.clientWidth || window.innerWidth;
    const height = mountEl.clientHeight || 400;
    const pixelRatio = isSoftwareGl ? 1 : Math.min(window.devicePixelRatio, 2);

    const scene = new THREE.Scene();
    scene.background = new THREE.Color(0x060608);

    const camera = new THREE.PerspectiveCamera(45, width / Math.max(height, 1), 0.1, 150);
    camera.position.set(0, 0, 12);

    const renderer = new THREE.WebGLRenderer({
      antialias: !isSoftwareGl,
      powerPreference: 'high-performance',
    });
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.05;
    renderer.setPixelRatio(pixelRatio);
    renderer.setSize(width, height);

    mountEl.innerHTML = '';
    mountEl.appendChild(renderer.domElement);

    // Subtle Volumetric Space Shader Backdrop
    const nebulaGeo = new THREE.PlaneGeometry(46, 28);
    const nebulaMat = new THREE.ShaderMaterial({
      vertexShader: NEBULA_VERTEX_SHADER,
      fragmentShader: NEBULA_FRAGMENT_SHADER,
      uniforms: {
        uTime: { value: 0 },
        uPointer: { value: new THREE.Vector2(0, 0) },
      },
      transparent: true,
      depthWrite: false,
    });
    const nebulaMesh = new THREE.Mesh(nebulaGeo, nebulaMat);
    nebulaMesh.position.set(0, 0, -12);
    scene.add(nebulaMesh);

    // Realistic Optical PSF Starfield across 3D depth planes with B-V Stellar Spectral Colors
    const positions = new Float32Array(starCount * 3);
    const colors = new Float32Array(starCount * 3);
    const sizes = new Float32Array(starCount);
    const phases = new Float32Array(starCount);
    const brightnesses = new Float32Array(starCount);

    const spectralPalette = [
      new THREE.Color(0xbad4ff), // B-type blue-white
      new THREE.Color(0xdbe9ff), // A-type crisp blue-white
      new THREE.Color(0xffffff), // F-type pure white
      new THREE.Color(0xfff7ea), // G-type creamy solar white
      new THREE.Color(0xffe4b8), // K-type warm golden star
      new THREE.Color(0xffc78e), // M-type soft orange-amber star
    ];

    for (let i = 0; i < starCount; i++) {
      const i3 = i * 3;
      positions[i3] = (Math.random() - 0.5) * 38;
      positions[i3 + 1] = (Math.random() - 0.5) * 24;
      positions[i3 + 2] = -1.5 - Math.random() * 19;

      const magRoll = Math.random();
      let size = 1.8;
      let brightness = 0.45;
      if (magRoll > 0.986) {
        size = 12.0 + Math.random() * 8.0;
        brightness = 0.92 + Math.random() * 0.08;
      } else if (magRoll > 0.91) {
        size = 5.5 + Math.random() * 4.5;
        brightness = 0.68 + Math.random() * 0.22;
      } else if (magRoll > 0.55) {
        size = 2.6 + Math.random() * 2.4;
        brightness = 0.42 + Math.random() * 0.25;
      } else {
        size = 1.4 + Math.random() * 1.3;
        brightness = 0.22 + Math.random() * 0.22;
      }

      sizes[i] = size;
      brightnesses[i] = brightness;
      phases[i] = Math.random() * 10.0;

      const colorRoll = Math.random();
      const c =
        colorRoll < 0.16
          ? spectralPalette[0]
          : colorRoll < 0.38
          ? spectralPalette[1]
          : colorRoll < 0.68
          ? spectralPalette[2]
          : colorRoll < 0.84
          ? spectralPalette[3]
          : colorRoll < 0.94
          ? spectralPalette[4]
          : spectralPalette[5];

      colors[i3] = c.r;
      colors[i3 + 1] = c.g;
      colors[i3 + 2] = c.b;
    }

    const starGeo = new THREE.BufferGeometry();
    starGeo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    starGeo.setAttribute('aColor', new THREE.BufferAttribute(colors, 3));
    starGeo.setAttribute('aSize', new THREE.BufferAttribute(sizes, 1));
    starGeo.setAttribute('aPhase', new THREE.BufferAttribute(phases, 1));
    starGeo.setAttribute('aBrightness', new THREE.BufferAttribute(brightnesses, 1));

    const starMat = new THREE.ShaderMaterial({
      vertexShader: REAL_STAR_VERTEX_SHADER,
      fragmentShader: REAL_STAR_FRAGMENT_SHADER,
      uniforms: {
        uTime: { value: 0 },
        uPixelRatio: { value: pixelRatio },
      },
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    });

    const starField = new THREE.Points(starGeo, starMat);
    scene.add(starField);

    if (!isSoftwareGl) {
      renderer.compile(scene, camera);
    }

    const handlePointerMove = (e: PointerEvent) => {
      const rect = mountEl.getBoundingClientRect();
      const w = Math.max(rect.width, 1);
      const h = Math.max(rect.height, 1);
      pointerRef.current.x = THREE.MathUtils.clamp(((e.clientX - rect.left) / w) * 2 - 1, -1.5, 1.5);
      pointerRef.current.y = THREE.MathUtils.clamp(-(((e.clientY - rect.top) / h) * 2 - 1), -1.5, 1.5);
    };
    window.addEventListener('pointermove', handlePointerMove, { passive: true });

    const handleResize = () => {
      if (!mountEl) return;
      const w = mountEl.clientWidth || window.innerWidth;
      const h = mountEl.clientHeight || 400;
      camera.aspect = w / Math.max(h, 1);
      camera.updateProjectionMatrix();
      renderer.setSize(w, h);
    };
    window.addEventListener('resize', handleResize);

    const resizeObserver = new ResizeObserver(handleResize);
    resizeObserver.observe(mountEl);

    const clock = new THREE.Clock();
    let frameId = 0;
    let isDisposed = false;

    function afterDraw(cb: () => void) {
      const gl = renderer.getContext() as WebGL2RenderingContext;
      if (!gl || typeof gl.fenceSync !== 'function') {
        frameId = window.setTimeout(cb, 80);
        return;
      }
      const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
      gl.flush();
      const poll = () => {
        if (isDisposed) return;
        const state = sync && gl.getSyncParameter(sync, gl.SYNC_STATUS);
        if (state === gl.UNSIGNALED) {
          frameId = window.setTimeout(poll, 5);
        } else {
          if (sync) gl.deleteSync(sync);
          frameId = window.setTimeout(cb, 80);
        }
      };
      frameId = window.setTimeout(poll, 5);
    }

    function tick() {
      if (isDisposed) return;
      const delta = Math.min(clock.getDelta(), 0.1);
      const elapsed = clock.getElapsedTime();

      nebulaMat.uniforms.uTime.value = elapsed;
      starMat.uniforms.uTime.value = elapsed;

      nebulaMat.uniforms.uPointer.value.x = THREE.MathUtils.damp(
        nebulaMat.uniforms.uPointer.value.x,
        pointerRef.current.x,
        3.5,
        delta
      );
      nebulaMat.uniforms.uPointer.value.y = THREE.MathUtils.damp(
        nebulaMat.uniforms.uPointer.value.y,
        pointerRef.current.y,
        3.5,
        delta
      );

      starField.rotation.y += delta * 0.012;
      starField.rotation.x = THREE.MathUtils.damp(
        starField.rotation.x,
        pointerRef.current.y * 0.05,
        3,
        delta
      );

      camera.position.x = THREE.MathUtils.damp(
        camera.position.x,
        pointerRef.current.x * 0.45,
        3,
        delta
      );
      camera.position.y = THREE.MathUtils.damp(
        camera.position.y,
        pointerRef.current.y * 0.3,
        3,
        delta
      );
      camera.lookAt(0, 0, 0);

      renderer.render(scene, camera);

      if (isSoftwareGl) {
        afterDraw(tick);
      } else {
        frameId = requestAnimationFrame(tick);
      }
    }

    tick();

    return () => {
      isDisposed = true;
      cancelAnimationFrame(frameId);
      clearTimeout(frameId);
      resizeObserver.disconnect();
      window.removeEventListener('pointermove', handlePointerMove);
      window.removeEventListener('resize', handleResize);
      nebulaGeo.dispose();
      nebulaMat.dispose();
      starGeo.dispose();
      starMat.dispose();
      renderer.dispose();
    };
  }, [starCount]);

  return (
    <div
      ref={canvasMountRef}
      className="absolute inset-0 w-full h-full pointer-events-none"
      aria-hidden="true"
    />
  );
};
