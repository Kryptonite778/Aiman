import React, { useEffect, useRef } from 'react';
import * as THREE from 'three';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { ShaderPass } from 'three/addons/postprocessing/ShaderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';

export interface SingularityParams {
  diskDensity: number;
  flowSpeed: number;
  noiseScale: number;
  lensingStrength: number;
  lensingRadius: number;
  chromaticAberration: number;
  exposure: number;
  fogDensity: number;
  timeScale: number;
  diskTiltDeg: number;
  diskBankDeg: number;
  colorHot: string;
  colorMid: string;
  colorAccent: string;
  colorEmber: string;
  colorOuter: string;
  background: string;
}

export const SINGULARITY_COLOR_SETS = [
  {
    colorHot: '#c5d4e8',
    colorMid: '#6f98c0',
    colorAccent: '#4a7aab',
    colorEmber: '#b8895c',
    colorOuter: '#080e18',
  },
  {
    colorHot: '#ffe4d4',
    colorMid: '#d4785c',
    colorAccent: '#b84a38',
    colorEmber: '#6a8294',
    colorOuter: '#120805',
  },
  {
    colorHot: '#fff1d2',
    colorMid: '#d4a04a',
    colorAccent: '#b07828',
    colorEmber: '#6e7390',
    colorOuter: '#100c06',
  },
] as const;

export const VITTESH_STAGE_PARAMS: SingularityParams = {
  diskDensity: 2.35,
  flowSpeed: 0.035,
  noiseScale: 2.5,
  lensingStrength: 0.12,
  lensingRadius: 0.3,
  chromaticAberration: 0.0015,
  exposure: 1.25,
  fogDensity: 0.025,
  timeScale: 0.28,
  diskTiltDeg: -100,
  diskBankDeg: -8,
  ...SINGULARITY_COLOR_SETS[0],
  background: '#060608',
};

const DISK_TILT_RAD = (-100 * Math.PI) / 180;
const DISK_BANK_RAD = (-8 * Math.PI) / 180;
const DISK_ROT_Z_RAD = (108 * Math.PI) / 180;

export const FOOTER_STAR_VERTEX_SHADER = `
  uniform float uPixelRatio;
  uniform float uTime;
  uniform vec2 uHoleNdc;
  uniform float uAspect;
  uniform float uEinsteinRadius;
  attribute float size;
  varying vec3 vColor;
  varying float vSigma;
  varying float vSprite;
  varying float vGain;

  float hash(vec3 p, float salt) {
    return fract(sin(dot(p, vec3(12.9898, 78.233, 37.719)) + salt) * 43758.5453);
  }

  void main() {
    vColor = color;
    vec4 mvPosition = modelViewMatrix * vec4(position, 1.0);
    vec4 clipPos = projectionMatrix * mvPosition;

    // Regularized Einstein General Relativity Gravitational Lensing + Kerr Frame-Dragging
    float einsteinMag = 1.0;
    if (clipPos.w > 0.0001 && uEinsteinRadius > 0.0001) {
      vec2 ndc = clipPos.xy / clipPos.w;
      vec2 delta = ndc - uHoleNdc;
      delta.x *= uAspect;
      float beta = length(delta);
      float reach = uEinsteinRadius * 7.5;
      if (beta < reach) {
        float window = smoothstep(reach, uEinsteinRadius * 2.2, beta);
        float thetaPlus = 0.5 * (beta + sqrt(beta * beta + 4.0 * uEinsteinRadius * uEinsteinRadius));
        float lensedBeta = mix(beta, thetaPlus, window);

        float regDenom = sqrt(beta * beta + 0.72 * uEinsteinRadius * uEinsteinRadius);
        vec2 regDir = delta / max(1e-4, regDenom);

        float kerrTwist = 0.28 * (uEinsteinRadius * uEinsteinRadius) / (beta * beta + 1.1 * uEinsteinRadius * uEinsteinRadius) * window;
        float cK = cos(kerrTwist);
        float sK = sin(kerrTwist);
        vec2 twistedDir = vec2(regDir.x * cK - regDir.y * sK, regDir.x * sK + regDir.y * cK);

        vec2 lensedDelta = twistedDir * lensedBeta;
        lensedDelta.x /= uAspect;
        clipPos.xy = (uHoleNdc + lensedDelta) * clipPos.w;

        float u = max(0.45, beta / max(0.0001, uEinsteinRadius));
        float mu = ((u * u + 2.0) / (u * sqrt(u * u + 4.0)) + 1.0) * 0.5;
        einsteinMag = mix(1.0, clamp(mu, 1.0, 1.5), window);
      }
    }

    // Background stars reduced by 20% in size
    float px = size * uPixelRatio * (340.0 / -mvPosition.z) * sqrt(einsteinMag);
    float floorSigma = 1.18 * uPixelRatio;
    vSigma = max(px * 0.43, floorSigma);
    vGain = clamp((px / (1.0 * uPixelRatio)) * einsteinMag, 0.68, 1.32);

    float phase = hash(position, 1.0) * 6.2832;
    float speed = 0.4 + hash(position, 2.0) * 0.6;
    float depth = step(0.66, hash(position, 3.0)) * 0.18;
    vGain *= 1.0 - depth * (0.5 + 0.5 * sin(uTime * speed + phase));

    vSprite = ceil(vSigma * 6.0) + 2.0;
    gl_PointSize = vSprite;
    gl_Position = clipPos;
  }
`;

export const FOOTER_STAR_FRAGMENT_SHADER = `
  varying vec3 vColor;
  varying float vSigma;
  varying float vSprite;
  varying float vGain;
  void main() {
    float d = length(gl_PointCoord - 0.5) * vSprite;
    float alpha = exp(-0.5 * (d * d) / (vSigma * vSigma)) * vGain;
    if (alpha < 0.004) discard;
    gl_FragColor = vec4(vColor, min(1.0, alpha));
  }
`;

const GLOW_VERTEX_SHADER = `
  varying vec3 vNormal;
  varying vec3 vWorldPos;
  void main() {
    vNormal = normalize(normalMatrix * normal);
    vec4 world = modelMatrix * vec4(position, 1.0);
    vWorldPos = world.xyz;
    gl_Position = projectionMatrix * viewMatrix * world;
  }
`;

const GLOW_FRAGMENT_SHADER = `
  uniform float uTime;
  uniform vec3 uCameraPosition;
  uniform vec3 uGlowColor;
  varying vec3 vNormal;
  varying vec3 vWorldPos;
  void main() {
    vec3 viewDirection = normalize(uCameraPosition - vWorldPos);
    float fresnel = 1.0 - abs(dot(vNormal, viewDirection));
    glow_ring: {
      float glow = pow(fresnel, 2.5);
      float pulse = sin(uTime * 2.5) * 0.1 + 0.9;
      vec3 lit = uGlowColor * glow * pulse;
      float alpha = clamp(glow * 0.55, 0.0, 1.0);
      gl_FragColor = vec4(lit, alpha);
    }
  }
`.replace('glow_ring:', '');

const DISK_VERTEX_SHADER = `
  varying vec2 vUv;
  varying float vRadius;
  varying vec2 vPolar;
  void main() {
    vUv = uv;
    vRadius = length(position.xy);
    vPolar = position.xy;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`;

const DISK_FRAGMENT_SHADER = `
  uniform float uTime;
  uniform vec3 uColorHot;
  uniform vec3 uColorMid;
  uniform vec3 uColorAccent;
  uniform vec3 uColorEmber;
  uniform vec3 uColorOuter;
  uniform float uNoiseScale;
  uniform float uFlowSpeed;
  uniform float uDensity;
  uniform float uDiskInner;
  uniform float uDiskOuter;
  varying vec2 vUv;
  varying float vRadius;
  varying vec2 vPolar;
  vec3 mod289(vec3 x) { return x - floor(x * (1.0 / 289.0)) * 289.0; }
  vec4 mod289(vec4 x) { return x - floor(x * (1.0 / 289.0)) * 289.0; }
  vec4 permute(vec4 x) { return mod289(((x * 34.0) + 1.0) * x); }
  vec4 taylorInvSqrt(vec4 r) { return 1.79284291400159 - 0.85373472095314 * r; }
  float snoise(vec3 v) {
    const vec2 C = vec2(1.0 / 6.0, 1.0 / 3.0);
    const vec4 D = vec4(0.0, 0.5, 1.0, 2.0);
    vec3 i = floor(v + dot(v, C.yyy));
    vec3 x0 = v - i + dot(i, C.xxx);
    vec3 g = step(x0.yzx, x0.xyz);
    vec3 l = 1.0 - g;
    vec3 i1 = min(g.xyz, l.zxy);
    vec3 i2 = max(g.xyz, l.zxy);
    vec3 x1 = x0 - i1 + C.xxx;
    vec3 x2 = x0 - i2 + C.yyy;
    vec3 x3 = x0 - D.yyy;
    i = mod289(i);
    vec4 p = permute(permute(permute(
      i.z + vec4(0.0, i1.z, i2.z, 1.0))
      + i.y + vec4(0.0, i1.y, i2.y, 1.0))
      + i.x + vec4(0.0, i1.x, i2.x, 1.0));
    float n_ = 0.142857142857;
    vec3 ns = n_ * D.wyz - D.xzx;
    vec4 j = p - 49.0 * floor(p * ns.z * ns.z);
    vec4 x_ = floor(j * ns.z);
    vec4 y_ = floor(j - 7.0 * x_);
    vec4 x = x_ * ns.x + ns.yyyy;
    vec4 y = y_ * ns.x + ns.yyyy;
    vec4 h = 1.0 - abs(x) - abs(y);
    vec4 b0 = vec4(x.xy, y.xy);
    vec4 b1 = vec4(x.zw, y.zw);
    vec4 s0 = floor(b0) * 2.0 + 1.0;
    vec4 s1 = floor(b1) * 2.0 + 1.0;
    vec4 sh = -step(h, vec4(0.0));
    vec4 a0 = b0.xzyw + s0.xzyw * sh.xxyy;
    vec4 a1 = b1.xzyw + s1.xzyw * sh.zzww;
    vec3 p0 = vec3(a0.xy, h.x);
    vec3 p1 = vec3(a0.zw, h.y);
    vec3 p2 = vec3(a1.xy, h.z);
    vec3 p3 = vec3(a1.zw, h.w);
    vec4 norm = taylorInvSqrt(vec4(dot(p0, p0), dot(p1, p1), dot(p2, p2), dot(p3, p3)));
    p0 *= norm.x; p1 *= norm.y; p2 *= norm.z; p3 *= norm.w;
    vec4 m = max(0.6 - vec4(dot(x0, x0), dot(x1, x1), dot(x2, x2), dot(x3, x3)), 0.0);
    m = m * m;
    return 42.0 * dot(m * m, vec4(dot(p0, x0), dot(p1, x1), dot(p2, x2), dot(p3, x3)));
  }
  void main() {
    float normalizedRadius = smoothstep(uDiskInner, uDiskOuter, vRadius);
    vec2 dir = normalize(vPolar + 1e-6);
    float vAngle = atan(dir.y, dir.x);
    float spiral = vAngle * 3.0 - (1.0 / (normalizedRadius + 0.1)) * 2.0;
    float flow = uTime * uFlowSpeed * (2.0 / (vRadius * 0.3 + 1.0));
    float wrapR = uNoiseScale * 0.28;
    vec2 wrapped = vec2(
      dir.x * cos(flow) - dir.y * sin(flow),
      dir.x * sin(flow) + dir.y * cos(flow)
    );
    vec3 noiseP = vec3(
      wrapped.x * wrapR + sin(spiral) * 0.1,
      vUv.y * 0.8 * uNoiseScale + cos(spiral) * 0.1,
      wrapped.y * wrapR
    );
    float n1 = snoise(noiseP + vec3(0.0, 0.0, uTime * 0.15));
    float n2 = snoise(noiseP * 3.2 + vec3(0.8, 0.0, uTime * 0.22));
    float noiseVal = n1 * 0.62 + n2 * 0.38;
    noiseVal = (noiseVal + 1.0) * 0.5;
    vec3 color = uColorOuter;
    color = mix(color, uColorEmber, smoothstep(0.0, 0.35, normalizedRadius));
    color = mix(color, uColorAccent, smoothstep(0.25, 0.6, normalizedRadius));
    color = mix(color, uColorMid, smoothstep(0.5, 0.78, normalizedRadius));
    color = mix(color, uColorHot, smoothstep(0.72, 0.95, normalizedRadius));
    color *= (0.5 + noiseVal * 1.0);
    float brightness = pow(1.0 - normalizedRadius, 1.0) * 3.5 + 0.4;
    brightness *= (0.3 + noiseVal * 2.2);
    float pulse = sin(uTime * 1.8 + normalizedRadius * 12.0 + vAngle * 2.0) * 0.15 + 0.85;
    brightness *= pulse;
    float alpha = uDensity * (0.2 + noiseVal * 0.9);
    alpha *= smoothstep(0.0, 0.15, normalizedRadius);
    alpha *= (1.0 - smoothstep(0.85, 1.0, normalizedRadius));
    alpha = clamp(alpha, 0.0, 1.0);
    vec3 lit = color * brightness;
    gl_FragColor = vec4(lit, alpha);
  }
`;

// Scale-invariant Vittesh Gravitational Lensing Shader (preserves identical relativistic warp at any mobile or desktop scale)
const LENSING_FRAGMENT_SHADER = `
  uniform sampler2D tDiffuse;
  uniform vec2 holePos0;
  uniform float lensingStrength;
  uniform float lensingRadius;
  uniform float aspectRatio;
  uniform float chromaticAberration;
  uniform float holeScale;
  varying vec2 vUv;
  vec2 lensOffset(vec2 screenPos, vec2 holePos) {
    vec2 toCenter = screenPos - holePos;
    toCenter.x *= aspectRatio;
    float s = max(0.35, holeScale);
    float dist = length(toCenter) / s;
    float distortionAmount = lensingStrength / (dist * dist + 0.003);
    distortionAmount = clamp(distortionAmount, 0.0, 0.7);
    float falloff = smoothstep(lensingRadius, lensingRadius * 0.3, dist);
    distortionAmount *= falloff * s;
    vec2 offset = normalize(toCenter + 1e-5) * distortionAmount;
    offset.x /= aspectRatio;
    return offset;
  }
  void main() {
    vec2 screenPos = vUv;
    vec2 offset = lensOffset(screenPos, holePos0);
    vec4 centerSample = texture2D(tDiffuse, screenPos - offset);
    float r = texture2D(tDiffuse, screenPos - offset * (1.0 + chromaticAberration)).r;
    float g = centerSample.g;
    float b = texture2D(tDiffuse, screenPos - offset * (1.0 - chromaticAberration)).b;
    gl_FragColor = vec4(r, g, b, centerSample.a);
  }
`;

export const FOOTER_STAR_COLORS = [
  new THREE.Color(0xf0dec8),
  new THREE.Color(0xb6cff0),
  new THREE.Color(0xffffff),
];

export const buildFooterStarBuffers = (count: number, radius = 1600) => {
  const positions = new Float32Array(count * 3);
  const colors = new Float32Array(count * 3);
  const sizes = new Float32Array(count);
  const c = new THREE.Color();
  const isDesktop =
    typeof window !== 'undefined' && window.innerWidth >= 768;
  // Make the big stars in desktop view 10% smaller while preserving small stars
  const bigStarScale = isDesktop ? 0.87 : 1.0;

  for (let i = 0; i < count; i += 1) {
    const idx = i * 3;
    const u = 2 * Math.random() - 1;
    const theta = Math.random() * Math.PI * 2;
    const rProj = Math.sqrt(1 - u * u);
    const dist = radius * (0.45 + 0.55 * Math.random());
    positions[idx] = dist * rProj * Math.cos(theta);
    positions[idx + 1] = dist * rProj * Math.sin(theta);
    positions[idx + 2] = dist * u;
    const intensity = Math.pow(Math.random(), 2.65);
    c.copy(
      FOOTER_STAR_COLORS[Math.floor(Math.random() * FOOTER_STAR_COLORS.length)]
    );
    c.multiplyScalar(0.36 + 0.74 * intensity);
    colors[idx] = c.r;
    colors[idx + 1] = c.g;
    colors[idx + 2] = c.b;
    sizes[i] = 4.32 + 11.36 * bigStarScale * intensity;
  }
  return { positions, colors, sizes };
};

export interface HolePhysicsTelemetry {
  localX: number;
  localY: number;
  vx: number;
  vy: number;
  radius: number;
  stageW: number;
  stageH: number;
  holding: boolean;
  returning: boolean;
  displaced: number;
  glowColor: string;
}

export interface ShootingStarStyle {
  headRgb: string;
  tailRgb: string;
  glowRgb: string;
  headRadius: number;
  widthScale: number;
  maxTrail: number;
  cruiseSpeed: number;
}

export const SHOOTING_STAR_TYPES: readonly ShootingStarStyle[] = [
  // 1. Swift Long Optical White Meteor (cruiseSpeed increased by 15%: 392 -> 451)
  {
    headRgb: '255, 255, 255',
    tailRgb: '242, 247, 255',
    glowRgb: '255, 255, 255',
    headRadius: 1.05,
    widthScale: 0.74,
    maxTrail: 54,
    cruiseSpeed: 451,
  },
  // 2. Extended Luminous White Streak (cruiseSpeed increased by 15%: 344 -> 396)
  {
    headRgb: '255, 255, 255',
    tailRgb: '247, 250, 255',
    glowRgb: '255, 255, 255',
    headRadius: 1.18,
    widthScale: 0.88,
    maxTrail: 66,
    cruiseSpeed: 396,
  },
  // 3. Graceful Medium-Long White Filament (cruiseSpeed increased by 15%: 360 -> 414)
  {
    headRgb: '255, 255, 255',
    tailRgb: '240, 246, 255',
    glowRgb: '255, 255, 255',
    headRadius: 1.1,
    widthScale: 0.8,
    maxTrail: 60,
    cruiseSpeed: 414,
  },
  // 4. Fine Needle White Meteoroid (cruiseSpeed increased by 15%: 400 -> 460)
  {
    headRgb: '255, 255, 255',
    tailRgb: '238, 244, 255',
    glowRgb: '255, 255, 255',
    headRadius: 0.96,
    widthScale: 0.66,
    maxTrail: 48,
    cruiseSpeed: 460,
  },
  // 5. Deep-Space Long White Grazer (cruiseSpeed increased by 15%: 328 -> 377)
  {
    headRgb: '255, 255, 255',
    tailRgb: '244, 249, 255',
    glowRgb: '255, 255, 255',
    headRadius: 1.14,
    widthScale: 0.84,
    maxTrail: 62,
    cruiseSpeed: 377,
  },
] as const;

interface ShootingStarParticle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  baseSpeed: number;
  orbitSign: number;
  willCapture: boolean;
  slideRadiusFactor: number;
  slideAngle: number;
  targetSlideAngle: number;
  escapedEdge: boolean;
  horizonFade: number;
  plasmaHeat: number;
  hasShredded: boolean;
  isFragment: boolean;
  fragmentScale: number;
  style: ShootingStarStyle;
  trail: Array<{ rawX: number; rawY: number }>;
  age: number;
  maxAge: number;
}

interface VitteshBlackHoleProps {
  stageRef: React.RefObject<HTMLElement | null>;
  homeOffsetY?: number;
  onHoleUpdate?: (telemetry: HolePhysicsTelemetry) => void;
  className?: string;
}

export const VitteshBlackHole: React.FC<VitteshBlackHoleProps> = ({
  stageRef,
  homeOffsetY = 0.21,
  onHoleUpdate,
  className = '',
}) => {
  const mountRef = useRef<HTMLDivElement | null>(null);
  const cometRef = useRef<HTMLCanvasElement | null>(null);
  const grabRef = useRef<HTMLDivElement | null>(null);
  const onHoleUpdateRef = useRef(onHoleUpdate);
  onHoleUpdateRef.current = onHoleUpdate;

  const paramsRef = useRef<SingularityParams>({
    ...VITTESH_STAGE_PARAMS,
    lensingRadius:
      typeof window !== 'undefined' && window.innerWidth <= 640 ? 0.25 : 0.3,
  });
  const paletteIndexRef = useRef(0);

  const localHoleMetricsRef = useRef({
    localX: 0,
    localY: 0,
    vx: 0,
    vy: 0,
    radius: 68,
    coreRadiusPx: 28,
    stageW: 1,
    stageH: 1,
  });

  // Click (without drag) cycles singularity color palette smoothly
  useEffect(() => {
    const stageEl = stageRef.current;
    if (!stageEl) return;
    const pointerTracker = { x: 0, y: 0, moved: false, down: false };

    const onPointerDownCapture = (e: PointerEvent) => {
      if (e.button !== 0) return;
      pointerTracker.x = e.clientX;
      pointerTracker.y = e.clientY;
      pointerTracker.moved = false;
      pointerTracker.down = true;
    };

    const onPointerMoveWindow = (e: PointerEvent) => {
      if (!pointerTracker.down || pointerTracker.moved) return;
      if (
        Math.hypot(e.clientX - pointerTracker.x, e.clientY - pointerTracker.y) > 6
      ) {
        pointerTracker.moved = true;
      }
    };

    const onPointerUpWindow = (e: PointerEvent) => {
      if (!pointerTracker.down) return;
      const wasMoved = pointerTracker.moved;
      pointerTracker.down = false;
      if (wasMoved) return;
      const target = e.target;
      if (
        target instanceof Element &&
        target.closest('a, button, input, textarea, select, [role="button"]')
      ) {
        return;
      }
      if (!stageEl.contains(target as Node)) return;
      paletteIndexRef.current =
        (paletteIndexRef.current + 1) % SINGULARITY_COLOR_SETS.length;
      Object.assign(
        paramsRef.current,
        SINGULARITY_COLOR_SETS[paletteIndexRef.current]
      );
    };

    const onPointerCancelWindow = () => {
      pointerTracker.down = false;
    };

    stageEl.addEventListener('pointerdown', onPointerDownCapture, true);
    window.addEventListener('pointermove', onPointerMoveWindow, { passive: true });
    window.addEventListener('pointerup', onPointerUpWindow);
    window.addEventListener('pointercancel', onPointerCancelWindow);
    return () => {
      stageEl.removeEventListener('pointerdown', onPointerDownCapture, true);
      window.removeEventListener('pointermove', onPointerMoveWindow);
      window.removeEventListener('pointerup', onPointerUpWindow);
      window.removeEventListener('pointercancel', onPointerCancelWindow);
    };
  }, [stageRef]);

  // Authentic Bloomed + Lensed Vittesh Black Hole + Einstein Gravitational Stars Engine
  useEffect(() => {
    const mountEl = mountRef.current;
    const stageEl = stageRef.current;
    const grabEl = grabRef.current;
    const cometCanvas = cometRef.current;
    const cometCtx = cometCanvas?.getContext('2d');
    if (!mountEl || !grabEl) return;

    const reducedMotion = window.matchMedia(
      '(prefers-reduced-motion: reduce)'
    ).matches;
    const isMobile =
      window.matchMedia('(max-width: 768px)').matches ||
      window.matchMedia('(pointer: coarse)').matches;

    const initialParams = paramsRef.current;
    const targetPoint = new THREE.Vector3(0, 0, 0);
    // Desktop & Tablet (> 640px): 0.74 (perfect size).
    // Mobile phone (<= 640px): 10% smaller than 0.476 -> 0.4284.
    const isMobilePhone = window.innerWidth <= 640;
    let baseScale = isMobilePhone ? 0.4284 : 0.74;

    const scene = new THREE.Scene();
    scene.fog = new THREE.FogExp2(
      initialParams.background,
      initialParams.fogDensity
    );
    scene.background = new THREE.Color(initialParams.background);

    const camera = new THREE.PerspectiveCamera(48, 1, 0.1, 4000);
    const rollRad = (12 * Math.PI) / 180;
    camera.position.set(-0.26, 2, 16.5);
    camera.up.set(Math.sin(rollRad), Math.cos(rollRad), 0);
    camera.lookAt(targetPoint);

    let renderer: THREE.WebGLRenderer;
    try {
      renderer = new THREE.WebGLRenderer({
        antialias: !isMobile,
        alpha: false,
        stencil: false,
        powerPreference: 'high-performance',
        preserveDrawingBuffer: false,
      });
    } catch {
      return;
    }

    const gl = renderer.getContext();
    const debugRenderer = gl.getParameter(gl.RENDERER) || '';
    const isSoftwareGl = /SwiftShader|llvmpipe|softpipe|Software/i.test(
      String(debugRenderer)
    );

    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = initialParams.exposure;
    renderer.domElement.className =
      'bh-canvas w-full h-full block pointer-events-none';
    renderer.domElement.setAttribute('aria-hidden', 'true');
    mountEl.appendChild(renderer.domElement);

    // Authentic 3-Stage Vittesh Pipeline: RenderPass -> UnrealBloomPass -> LensingShaderPass (renders directly to screen)
    const composer = new EffectComposer(renderer);
    composer.addPass(new RenderPass(scene, camera));

    const bloomPass = new UnrealBloomPass(
      new THREE.Vector2(256, 256),
      0.7,
      0.55,
      0.22
    );
    composer.addPass(bloomPass);

    const lensingPass = new ShaderPass({
      uniforms: {
        tDiffuse: { value: null },
        holePos0: { value: new THREE.Vector2(0.5, 0.5) },
        lensingStrength: { value: initialParams.lensingStrength },
        lensingRadius: { value: 0.3 },
        aspectRatio: { value: 1 },
        chromaticAberration: { value: initialParams.chromaticAberration },
        holeScale: { value: baseScale },
      },
      vertexShader: `
        varying vec2 vUv;
        void main() {
          vUv = uv;
          gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
        }
      `,
      fragmentShader: LENSING_FRAGMENT_SHADER,
    });
    composer.addPass(lensingPass);

    // Static 3D Deep-Space Starfield in the same scene (reduced star count for cleaner deep space)
    const starCount = isSoftwareGl ? 350 : isMobile ? 420 : 900;
    const starGeom = new THREE.BufferGeometry();
    const starBuffers = buildFooterStarBuffers(starCount);
    starGeom.setAttribute(
      'position',
      new THREE.BufferAttribute(starBuffers.positions, 3)
    );
    starGeom.setAttribute(
      'color',
      new THREE.BufferAttribute(starBuffers.colors, 3)
    );
    starGeom.setAttribute(
      'size',
      new THREE.BufferAttribute(starBuffers.sizes, 1)
    );

    const starMat = new THREE.ShaderMaterial({
      uniforms: {
        uTime: { value: 0 },
        uPixelRatio: { value: 1 },
        uHoleNdc: { value: new THREE.Vector2(0, 0) },
        uAspect: { value: 1 },
        uEinsteinRadius: { value: 0.12 },
      },
      vertexShader: FOOTER_STAR_VERTEX_SHADER,
      fragmentShader: FOOTER_STAR_FRAGMENT_SHADER,
      transparent: true,
      vertexColors: true,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    const starPoints = new THREE.Points(starGeom, starMat);
    scene.add(starPoints);

    // Black Hole Event Horizon, Fresnel Photon Ring & Simplex-Noise Accretion Disk
    const diskInner = 1.46;
    const diskOuter = 8.0;
    const sphereSegW = isSoftwareGl || isMobile ? 40 : 64;
    const sphereSegH = isSoftwareGl || isMobile ? 20 : 32;
    const ringSegTheta = isSoftwareGl || isMobile ? 72 : 128;
    const ringSegPhi = isSoftwareGl || isMobile ? 24 : 42;

    const glowGeom = new THREE.SphereGeometry(1.4, sphereSegW, sphereSegH);
    const coreGeom = new THREE.SphereGeometry(1.3, sphereSegW, sphereSegH);
    const diskGeom = new THREE.RingGeometry(
      diskInner,
      diskOuter,
      ringSegTheta,
      ringSegPhi
    );

    const glowMat = new THREE.ShaderMaterial({
      uniforms: {
        uTime: { value: 0 },
        uCameraPosition: { value: camera.position.clone() },
        uGlowColor: { value: new THREE.Color(initialParams.colorMid) },
      },
      vertexShader: GLOW_VERTEX_SHADER,
      fragmentShader: GLOW_FRAGMENT_SHADER,
      transparent: true,
      blending: THREE.AdditiveBlending,
      side: THREE.BackSide,
      depthWrite: false,
    });

    const coreMat = new THREE.MeshBasicMaterial({
      color: 0x000000,
      transparent: false,
      depthWrite: true,
    });

    const diskMat = new THREE.ShaderMaterial({
      uniforms: {
        uTime: { value: 0 },
        uColorHot: { value: new THREE.Color(initialParams.colorHot) },
        uColorMid: { value: new THREE.Color(initialParams.colorMid) },
        uColorAccent: { value: new THREE.Color(initialParams.colorAccent) },
        uColorEmber: { value: new THREE.Color(initialParams.colorEmber) },
        uColorOuter: { value: new THREE.Color(initialParams.colorOuter) },
        uNoiseScale: { value: initialParams.noiseScale },
        uFlowSpeed: { value: initialParams.flowSpeed },
        uDensity: { value: initialParams.diskDensity },
        uDiskInner: { value: diskInner },
        uDiskOuter: { value: diskOuter },
      },
      vertexShader: DISK_VERTEX_SHADER,
      fragmentShader: DISK_FRAGMENT_SHADER,
      transparent: true,
      side: THREE.DoubleSide,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    });

    const holeGroup = new THREE.Group();
    holeGroup.position.copy(targetPoint);
    holeGroup.scale.setScalar(baseScale);

    const glowMesh = new THREE.Mesh(glowGeom, glowMat);
    holeGroup.add(glowMesh);

    const coreMesh = new THREE.Mesh(coreGeom, coreMat);
    coreMesh.renderOrder = 0;
    holeGroup.add(coreMesh);

    const diskTiltGroup = new THREE.Group();
    diskTiltGroup.rotation.x = DISK_TILT_RAD;
    diskTiltGroup.rotation.z = DISK_BANK_RAD;
    holeGroup.add(diskTiltGroup);

    const diskMesh = new THREE.Mesh(diskGeom, diskMat);
    diskMesh.rotation.z = DISK_ROT_Z_RAD;
    diskMesh.renderOrder = 1;
    diskTiltGroup.add(diskMesh);

    scene.add(holeGroup);

    const primaryHole = {
      core: holeGroup,
      disk: diskMesh,
      diskTilt: diskTiltGroup,
      home: targetPoint.clone(),
    };

    // Pure Drag-Throughout-Footer Physics State (No Rotation)
    let holding = false;
    let returning = false;
    const velocityVec = new THREE.Vector3();
    const returnStartPos = new THREE.Vector3();
    const releaseVel = new THREE.Vector3();
    let returnStartTime = 0;

    const dragState = {
      dragging: false,
      startX: 0,
      startY: 0,
      pointerId: -1,
    };

    const projTemp = new THREE.Vector3();
    const edgeTemp = new THREE.Vector3();
    const camDirTemp = new THREE.Vector3();
    const camRightVec = new THREE.Vector3();
    const dragPlane = new THREE.Plane();
    const dragAnchor = new THREE.Vector3();
    const dragOffset = new THREE.Vector3();
    const rayHit = new THREE.Vector3();
    const pointerNdc = new THREE.Vector2();
    const raycaster = new THREE.Raycaster();
    const clock = new THREE.Clock();
    const prevDragPos = new THREE.Vector3();
    const frameDeltaPos = new THREE.Vector3();
    const lerpTempColor = new THREE.Color();

    let stageWidth = Math.max(1, mountEl.clientWidth);
    let stageHeight = Math.max(1, mountEl.clientHeight);
    let cometDpr = 1;
    let lastGrabLeft = -9999;
    let lastGrabTop = -9999;
    let lastGrabDiameter = -1;
    let lastDragMoveTime = 0;
    let colorLerpPrevTime = 0;
    let prevLocalX = 0;
    let prevLocalY = 0;

    // General Relativistic Meteoroid & Tidal-Shredding Shooting Stars State
    const activeShootingStars: ShootingStarParticle[] = [];
    let nextStarSpawnTime = performance.now() + 80;

    const spawnGravitationalShootingStar = (now: number) => {
      if (stageWidth < 10 || stageHeight < 10) return;
      const holeX = localHoleMetricsRef.current.localX;
      const holeY = localHoleMetricsRef.current.localY;
      const coreR = Math.max(20, localHoleMetricsRef.current.coreRadiusPx);
      const diskOuterR = coreR * 3.5;

      const style =
        SHOOTING_STAR_TYPES[
          Math.floor(Math.random() * SHOOTING_STAR_TYPES.length)
        ];
      const orbitSign = Math.random() < 0.5 ? -1 : 1;

      const dirMode = Math.floor(Math.random() * 6);
      let startX = 0;
      let startY = 0;

      if (dirMode === 0) {
        startX = -45;
        startY = THREE.MathUtils.clamp(
          holeY + (Math.random() - 0.5) * stageHeight * 0.85,
          20,
          stageHeight - 20
        );
      } else if (dirMode === 1) {
        startX = stageWidth + 45;
        startY = THREE.MathUtils.clamp(
          holeY + (Math.random() - 0.5) * stageHeight * 0.85,
          20,
          stageHeight - 20
        );
      } else if (dirMode === 2) {
        startX = THREE.MathUtils.clamp(
          holeX + (Math.random() - 0.5) * stageWidth * 0.9,
          30,
          stageWidth - 30
        );
        startY = -45;
      } else if (dirMode === 3) {
        startX = -40;
        startY = THREE.MathUtils.clamp(
          holeY - stageHeight * (0.25 + 0.35 * Math.random()),
          -35,
          stageHeight * 0.35
        );
      } else if (dirMode === 4) {
        startX = stageWidth + 40;
        startY = THREE.MathUtils.clamp(
          holeY - stageHeight * (0.25 + 0.35 * Math.random()),
          -35,
          stageHeight * 0.35
        );
      } else {
        const fromLeftSide = Math.random() < 0.5;
        startX = fromLeftSide ? -40 : stageWidth + 40;
        startY = THREE.MathUtils.clamp(
          holeY + diskOuterR * (0.8 + 1.4 * Math.random()),
          stageHeight * 0.3,
          stageHeight - 15
        );
      }

      // Real Black-Hole Meteoroid Astrophysics:
      // ~85% of incoming meteoroids aren't aimed straight at the event horizon (b > b_crit),
      // so the black hole's steep gravity bends their path around the edge and flings them back out at high speed (slingshot escape).
      // ~15% aim deep enough to cross the event horizon and disappear forever.
      const willCapture = Math.random() < 0.15;
      // Edge-sliding radius sits right along the accretion disk & Roche tidal zone of the black hole (1.85x to 2.72x coreR)
      const slideRadiusFactor = willCapture
        ? 1.95 + 0.35 * Math.random()
        : 1.85 + 0.85 * Math.random();
      const impactRadius = coreR * slideRadiusFactor;

      const vecToHoleX = holeX - startX;
      const vecToHoleY = holeY - startY;
      const distToHole = Math.max(1, Math.hypot(vecToHoleX, vecToHoleY));
      // Tangential offset so incoming velocity aligns with orbitSign around the black hole's edge
      const perpX = (vecToHoleY / distToHole) * orbitSign;
      const perpY = (-vecToHoleX / distToHole) * orbitSign;

      const targetX = holeX + perpX * impactRadius;
      const targetY = holeY + perpY * impactRadius;
      const angle = Math.atan2(targetY - startY, targetX - startX);
      const baseSpeed = style.cruiseSpeed * (1.08 + Math.random() * 0.22);

      // Angular arc (60 deg to 125 deg) that the meteoroid bends around the black hole's edge before slingshot escape
      const targetSlideAngle = willCapture
        ? 2.8 + Math.random() * 1.2
        : 1.05 + Math.random() * 1.15;

      activeShootingStars.push({
        x: startX,
        y: startY,
        vx: Math.cos(angle) * baseSpeed,
        vy: Math.sin(angle) * baseSpeed,
        baseSpeed,
        orbitSign,
        willCapture,
        slideRadiusFactor,
        slideAngle: 0,
        targetSlideAngle,
        escapedEdge: false,
        horizonFade: 1.0,
        plasmaHeat: 0.0,
        hasShredded: false,
        isFragment: false,
        fragmentScale: 1.0,
        style,
        trail: [{ rawX: startX, rawY: startY }],
        age: 0,
        maxAge: 16.0,
      });

      // Faster arrival cadence matching the 15% speed increase
      nextStarSpawnTime = now + 485 + Math.random() * 590;
    };

    const stepAndDrawShootingStars = (dt: number, now: number) => {
      if (!cometCanvas || !cometCtx || reducedMotion) return;
      // Count primary (non-fragment) meteoroids so tidal fragments don't block primary spawns
      let primaryCount = 0;
      for (let idx = 0; idx < activeShootingStars.length; idx += 1) {
        if (!activeShootingStars[idx].isFragment) primaryCount += 1;
      }
      const maxPrimaryStars = isMobile ? 2 : 3;
      if (now >= nextStarSpawnTime && primaryCount < maxPrimaryStars) {
        spawnGravitationalShootingStar(now);
      }
      if (activeShootingStars.length === 0) return;

      cometCtx.setTransform(cometDpr, 0, 0, cometDpr, 0, 0);
      cometCtx.clearRect(0, 0, stageWidth, stageHeight);

      const holeX = localHoleMetricsRef.current.localX;
      const holeY = localHoleMetricsRef.current.localY;
      const holeVx = localHoleMetricsRef.current.vx;
      const holeVy = localHoleMetricsRef.current.vy;
      const coreR = Math.max(22, localHoleMetricsRef.current.coreRadiusPx);
      // 1. Event Horizon (point of no return: any fragment or atom crossing this disappears forever)
      const horizonR = coreR * 0.78;
      // 2. Minimum photon-sphere boundary for slingshot-escaping meteoroids
      const minEdgeR = coreR * 1.66;
      // 3. Roche Tidal Shredding Limit (steep gravity gradient pulls small meteoroids apart into fragments & dust)
      const tidalRocheR = coreR * 2.55;
      // 4. Accretion Disk Superheated Plasma Zone (meteoroid smashes into hot swirling disk gas & vaporizes into plasma)
      const accretionDiskR = coreR * 3.68;
      // 5. Outer gravitational edge-capture shell around the black hole
      const outerEdgeReach = coreR * 4.85;

      const newlyShreddedFragments: ShootingStarParticle[] = [];

      for (let i = activeShootingStars.length - 1; i >= 0; i -= 1) {
        const star = activeShootingStars[i];
        star.age += dt;

        // 5-substep General Relativistic Edge-Sliding & Tidal-Slingshot Integrator for 60% faster velocity
        const subSteps = 5;
        const subDt = dt / subSteps;
        let crossedEventHorizon = false;

        for (let s = 0; s < subSteps; s += 1) {
          let rx = star.x - holeX;
          let ry = star.y - holeY;
          let r = Math.max(1, Math.hypot(rx, ry));
          let erX = rx / r;
          let erY = ry / r;

          // Crossing the Event Horizon: any piece or atom crossing r <= horizonR disappears forever
          if (star.willCapture && r <= horizonR) {
            star.horizonFade = 0;
            crossedEventHorizon = true;
            break;
          }

          const curSpeed = Math.max(1, Math.hypot(star.vx, star.vy));
          let vxNorm = star.vx / curSpeed;
          let vyNorm = star.vy / curSpeed;

          const angularCross = erX * vyNorm - erY * vxNorm;
          if (Math.abs(angularCross) > 0.08 && star.slideAngle < 0.05) {
            star.orbitSign = Math.sign(angularCross);
          }

          const ePhiX = -erY * star.orbitSign;
          const ePhiY = erX * star.orbitSign;

          // Sync with black hole movement when the user drags the black hole near the meteoroid
          if (r < outerEdgeReach) {
            const dragSync = Math.pow(
              Math.max(0, 1 - r / outerEdgeReach),
              1.35
            );
            star.x += holeVx * subDt * dragSync * 0.85;
            star.y += holeVy * subDt * dragSync * 0.85;
            rx = star.x - holeX;
            ry = star.y - holeY;
            r = Math.max(1, Math.hypot(rx, ry));
            erX = rx / r;
            erY = ry / r;
          }

          // Heating in the Accretion Disk:
          // In vacuum (r > accretionDiskR), space has no air molecules so there is no atmospheric friction burn trail (plasmaHeat -> 0).
          // Inside the swirling accretion disk (r < accretionDiskR), the meteoroid smashes into hot gas and dust at extreme speed,
          // vaporizing into superheated incandescent plasma (plasmaHeat -> 1).
          if (r < accretionDiskR) {
            const diskDepth = Math.max(
              0,
              Math.min(
                1,
                (accretionDiskR - r) /
                  Math.max(1, accretionDiskR - minEdgeR * 0.9)
              )
            );
            const targetHeat = Math.min(1, 0.35 + 0.95 * diskDepth);
            star.plasmaHeat = Math.min(
              1,
              star.plasmaHeat + (targetHeat - star.plasmaHeat) * Math.min(1, subDt * 14.0)
            );
          } else {
            // Rapidly cools as it leaves the accretion disk back into hard vacuum
            star.plasmaHeat = Math.max(0, star.plasmaHeat - subDt * 2.2);
          }

          // Tidal Shredding inside the Roche gradient (r < tidalRocheR):
          // The black hole's steep gravity gradient pulls the small meteoroid apart into smaller fragments & dust before it reaches the edge.
          if (
            !star.hasShredded &&
            !star.isFragment &&
            r < tidalRocheR &&
            star.slideAngle > 0.12 &&
            activeShootingStars.length + newlyShreddedFragments.length < 12
          ) {
            star.hasShredded = true;
            // Spawn 2 separated tidal fragments along the radial gravity gradient:
            // Fragment A (inner tidal shard): pulled deeper by the steep gravity gradient; often crosses the event horizon and disappears forever.
            // Fragment B (outer tidal shard): sheared outward along the bent geodesic and flung out via gravitational slingshot.
            const fragConfigs = [
              {
                radialOffset: -0.22,
                capture: true,
                scale: 0.62,
                speedMult: 0.96,
                extraAngle: 0.45,
              },
              {
                radialOffset: 0.19,
                capture: false,
                scale: 0.68,
                speedMult: 1.12,
                extraAngle: -0.12,
              },
            ];

            for (let fIdx = 0; fIdx < fragConfigs.length; fIdx += 1) {
              const cfg = fragConfigs[fIdx];
              const fragX =
                star.x + erX * (cfg.radialOffset * coreR * 0.42) + ePhiX * (fIdx === 0 ? -3 : 4);
              const fragY =
                star.y + erY * (cfg.radialOffset * coreR * 0.42) + ePhiY * (fIdx === 0 ? -3 : 4);
              newlyShreddedFragments.push({
                x: fragX,
                y: fragY,
                vx: star.vx * cfg.speedMult,
                vy: star.vy * cfg.speedMult,
                baseSpeed: star.baseSpeed * cfg.speedMult,
                orbitSign: star.orbitSign,
                willCapture: cfg.capture,
                slideRadiusFactor: Math.max(
                  1.68,
                  star.slideRadiusFactor + cfg.radialOffset
                ),
                slideAngle: star.slideAngle,
                targetSlideAngle: Math.max(
                  star.slideAngle + 0.35,
                  star.targetSlideAngle + cfg.extraAngle
                ),
                escapedEdge: false,
                horizonFade: 1.0,
                plasmaHeat: Math.max(0.78, star.plasmaHeat),
                hasShredded: true,
                isFragment: true,
                fragmentScale: cfg.scale,
                style: {
                  ...star.style,
                  maxTrail: Math.round(star.style.maxTrail * 0.72),
                },
                trail: [{ rawX: fragX, rawY: fragY }],
                age: 0.25,
                maxAge: 9.5,
              });
            }
          }

          const currentSlideR = star.willCapture
            ? Math.max(
                horizonR * 0.72,
                coreR *
                  star.slideRadiusFactor *
                  Math.exp(-0.68 * star.slideAngle)
              )
            : Math.max(minEdgeR, coreR * star.slideRadiusFactor);

          if (!star.escapedEdge && r < outerEdgeReach) {
            const edgeProx = Math.max(
              0,
              Math.min(
                1,
                (outerEdgeReach - r) /
                  Math.max(1, outerEdgeReach - currentSlideR * 1.15)
              )
            );
            const edgeLock = edgeProx * edgeProx * (3 - 2 * edgeProx);

            const radialError = (currentSlideR - r) / Math.max(1, currentSlideR);
            const radialSteer = THREE.MathUtils.clamp(
              radialError * (star.willCapture ? 1.55 : 1.85),
              -0.78,
              0.85
            );

            let desiredDirX = ePhiX + erX * radialSteer;
            let desiredDirY = ePhiY + erY * radialSteer;
            const dLen = Math.hypot(desiredDirX, desiredDirY) || 1;
            desiredDirX /= dLen;
            desiredDirY /= dLen;

            const alignRate = Math.min(
              1,
              (5.2 + 18.0 * edgeLock) * subDt
            );
            vxNorm = vxNorm * (1 - alignRate) + desiredDirX * alignRate;
            vyNorm = vyNorm * (1 - alignRate) + desiredDirY * alignRate;
            const vLen = Math.hypot(vxNorm, vyNorm) || 1;
            vxNorm /= vLen;
            vyNorm /= vLen;

            if (r < currentSlideR * 1.55) {
              const vPhi = Math.max(0, (vxNorm * ePhiX + vyNorm * ePhiY) * curSpeed);
              star.slideAngle += (vPhi * subDt) / Math.max(coreR, r);

              const radialSnap = Math.min(1, 12.0 * edgeLock * subDt);
              const targetR = r + (currentSlideR - r) * radialSnap;
              star.x = holeX + erX * targetR;
              star.y = holeY + erY * targetR;
            }

            // Gravitational Slingshot Escape:
            // Once the meteoroid completes its bent geodesic arc outside the event horizon,
            // the black hole's gravity flings it back out into space at high speed!
            if (!star.willCapture && star.slideAngle >= star.targetSlideAngle) {
              star.escapedEdge = true;
              vxNorm = ePhiX;
              vyNorm = ePhiY;
            }
          }

          // Relativistic speed & Gravitational Slingshot acceleration profile:
          // Escaping meteoroids accelerate near periapsis and get flung out at 1.44x high slingshot speed.
          // Captured fragments accelerate inward and vanish sharply across the event horizon.
          let speedScale = 1.0;
          if (star.willCapture) {
            const hFrac = Math.max(
              0,
              Math.min(1, (r - horizonR) / Math.max(1, tidalRocheR - horizonR))
            );
            speedScale = 0.55 + 0.65 * hFrac;
            if (r < horizonR * 1.18) {
              star.horizonFade = Math.max(
                0,
                star.horizonFade - subDt * 7.5
              );
            }
          } else if (star.escapedEdge) {
            // High-speed gravitational slingshot fling out into deep space
            speedScale = 1.44;
          } else if (r < accretionDiskR) {
            // Periapsis orbital whip acceleration inside the gravitational well
            const wellDepth = Math.max(
              0,
              Math.min(1, (accretionDiskR - r) / Math.max(1, accretionDiskR - minEdgeR))
            );
            speedScale = 1.0 + 0.38 * wellDepth;
          }

          const targetSpeed = star.baseSpeed * speedScale;
          star.vx = vxNorm * targetSpeed;
          star.vy = vyNorm * targetSpeed;
          star.x += star.vx * subDt;
          star.y += star.vy * subDt;

          if (!star.willCapture) {
            const postRx = star.x - holeX;
            const postRy = star.y - holeY;
            const postR = Math.hypot(postRx, postRy);
            if (postR < minEdgeR && postR > 1e-3) {
              const pErX = postRx / postR;
              const pErY = postRy / postR;
              star.x = holeX + pErX * minEdgeR;
              star.y = holeY + pErY * minEdgeR;
              const pPhiX = -pErY * star.orbitSign;
              const pPhiY = pErX * star.orbitSign;
              star.vx = pPhiX * targetSpeed;
              star.vy = pPhiY * targetSpeed;
            }
          }
        }

        // Sync existing trail points with the black hole's edge & frame-dragging
        const rawPts = star.trail;
        const minTrailR = star.willCapture ? horizonR * 0.92 : minEdgeR;
        for (let k = rawPts.length - 1; k >= 0; k -= 1) {
          const pt = rawPts[k];
          let trx = pt.rawX - holeX;
          let try_ = pt.rawY - holeY;
          let tr = Math.hypot(trx, try_);
          if (tr < outerEdgeReach && tr > 1e-3) {
            const dragSync = Math.pow(
              Math.max(0, 1 - tr / outerEdgeReach),
              1.4
            );
            pt.rawX += holeVx * dt * dragSync * 0.85;
            pt.rawY += holeVy * dt * dragSync * 0.85;
            trx = pt.rawX - holeX;
            try_ = pt.rawY - holeY;
            tr = Math.hypot(trx, try_);
          }
          // Any trail point that crosses the event horizon disappears forever
          if (star.willCapture && tr <= horizonR) {
            rawPts.splice(k, 1);
            continue;
          }
          if (tr < minTrailR && tr > 1e-3) {
            pt.rawX = holeX + (trx / tr) * minTrailR;
            pt.rawY = holeY + (try_ / tr) * minTrailR;
          }
        }

        if (!crossedEventHorizon) {
          rawPts.push({ rawX: star.x, rawY: star.y });
        }

        // Dynamic Vacuum vs. Accretion-Disk Plasma Trail Length:
        // • In deep space vacuum (plasmaHeat ≈ 0): no air molecules -> no long burning atmospheric smoke trail!
        //   The meteoroid travels as a crisp, ultra-bright, compact white stellar needle/rock.
        // • Inside the accretion disk (plasmaHeat -> 1): smashing into hot gas vaporizes the meteoroid into a long,
        //   blazing superheated plasma streak!
        // • Desktop view scales the shooting star length and thickness up so it is clearly visible across wide desktop monitors,
        //   while mobile view keeps its current compact proportion.
        const desktopVacuumTrail = isMobile ? 11 : 24;
        const desktopMaxTrail = isMobile
          ? star.style.maxTrail
          : Math.round(star.style.maxTrail * 1.48);
        const activeMaxTrail = Math.max(
          isMobile ? 9 : 20,
          Math.round(
            (desktopVacuumTrail +
              (desktopMaxTrail - desktopVacuumTrail) *
                Math.pow(star.plasmaHeat, 0.72)) *
              star.fragmentScale
          )
        );
        while (rawPts.length > activeMaxTrail) {
          rawPts.shift();
        }

        const fadeIn = Math.min(1, star.age / 0.2);
        const fadeOut = Math.min(1, Math.max(0, (star.maxAge - star.age) / 0.75));
        const lifeAlpha = fadeIn * fadeOut * star.horizonFade;

        // Render bright, realistic astrophysical meteoroid & superheated accretion-disk plasma streak
        if (rawPts.length >= 2 && lifeAlpha > 0.01 && !crossedEventHorizon) {
          const nPts = rawPts.length;
          const headPt = rawPts[nPts - 1];
          const headDist = Math.hypot(headPt.rawX - holeX, headPt.rawY - holeY);
          // Relativistic lensing + accretion disk plasma incandescence makes the shooting star significantly brighter
          const lensGain =
            1.15 +
            0.38 * star.plasmaHeat +
            0.28 *
              Math.exp(
                -(headDist * headDist) / (2.4 * tidalRocheR * tidalRocheR)
              );

          const desktopWidthBoost = isMobile ? 1.0 : 1.72;
          const maxCoreHalfWidth =
            0.64 *
            desktopWidthBoost *
            star.style.widthScale *
            star.fragmentScale *
            Math.sqrt(lensGain);

          const normX = new Float32Array(nPts);
          const normY = new Float32Array(nPts);
          for (let j = 0; j < nPts; j += 1) {
            const pPrev = rawPts[Math.max(0, j - 1)];
            const pNext = rawPts[Math.min(nPts - 1, j + 1)];
            const tx = pNext.rawX - pPrev.rawX;
            const ty = pNext.rawY - pPrev.rawY;
            const tLen = Math.hypot(tx, ty) || 1;
            normX[j] = -ty / tLen;
            normY[j] = tx / tLen;
          }

          // Needle-spindle width profile: razor-sharp needle tip at f=1 and fine taper at f=0 (no round bulb)
          const evalNeedleWidth = (f: number) => {
            const tailTaper = Math.pow(f, 0.85);
            const tipTaper =
              f > 0.88
                ? Math.pow(Math.max(0.16, (1.0 - f) / 0.12), 0.48)
                : 1.0;
            return maxCoreHalfWidth * tailTaper * tipTaper;
          };

          const baseVisAlpha = lifeAlpha * lensGain;
          // In vacuum (plasmaHeat = 0), outer plasma sheath is minimal; in accretion disk (plasmaHeat -> 1), superheated plasma flares brightly
          const plasmaSheathScale = (isMobile ? 1.65 : 1.95) + 1.45 * star.plasmaHeat;
          const plasmaSheathOpacity = (isMobile ? 0.08 : 0.14) + 0.34 * star.plasmaHeat;

          for (let j = 1; j < nPts; j += 1) {
            const f0 = (j - 1) / (nPts - 1);
            const f1 = j / (nPts - 1);
            const p0 = rawPts[j - 1];
            const p1 = rawPts[j];

            const w0Core = evalNeedleWidth(f0);
            const w1Core = evalNeedleWidth(f1);
            const w0Glow = w0Core * plasmaSheathScale;
            const w1Glow = w1Core * plasmaSheathScale;

            const segAlpha = Math.min(
              1.0,
              Math.pow(f1, 1.35) * baseVisAlpha
            );
            if (segAlpha < 0.006) continue;

            // 1. Accretion-disk superheated plasma sheath (only flares brightly when heated inside the accretion disk)
            cometCtx.fillStyle = `rgba(${star.style.tailRgb}, ${(
              segAlpha * plasmaSheathOpacity
            ).toFixed(3)})`;
            cometCtx.beginPath();
            cometCtx.moveTo(
              p0.rawX + normX[j - 1] * w0Glow,
              p0.rawY + normY[j - 1] * w0Glow
            );
            cometCtx.lineTo(
              p1.rawX + normX[j] * w1Glow,
              p1.rawY + normY[j] * w1Glow
            );
            cometCtx.lineTo(
              p1.rawX - normX[j] * w1Glow,
              p1.rawY - normY[j] * w1Glow
            );
            cometCtx.lineTo(
              p0.rawX - normX[j - 1] * w0Glow,
              p0.rawY - normY[j - 1] * w0Glow
            );
            cometCtx.closePath();
            cometCtx.fill();

            // 2. High-intensity pure white incandescent meteoroid / plasma core filament
            cometCtx.fillStyle = `rgba(${star.style.headRgb}, ${(
              Math.min(1.0, segAlpha * 0.98)
            ).toFixed(3)})`;
            cometCtx.beginPath();
            cometCtx.moveTo(
              p0.rawX + normX[j - 1] * w0Core,
              p0.rawY + normY[j - 1] * w0Core
            );
            cometCtx.lineTo(
              p1.rawX + normX[j] * w1Core,
              p1.rawY + normY[j] * w1Core
            );
            cometCtx.lineTo(
              p1.rawX - normX[j] * w1Core,
              p1.rawY - normY[j] * w1Core
            );
            cometCtx.lineTo(
              p0.rawX - normX[j - 1] * w0Core,
              p0.rawY - normY[j - 1] * w0Core
            );
            cometCtx.closePath();
            cometCtx.fill();
          }
        }

        const outOfBounds =
          star.x < -220 ||
          star.x > stageWidth + 220 ||
          star.y < -220 ||
          star.y > stageHeight + 220;

        if (
          crossedEventHorizon ||
          star.age >= star.maxAge ||
          outOfBounds ||
          (star.willCapture && star.horizonFade <= 0.01)
        ) {
          activeShootingStars.splice(i, 1);
        }
      }

      if (newlyShreddedFragments.length > 0) {
        activeShootingStars.push(...newlyShreddedFragments);
      }
    };

    const easeInOutCubic = (t: number) =>
      t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;

    const clampHoleDistance = () => {
      const dist = primaryHole.core.position.distanceTo(primaryHole.home);
      if (dist > 60) {
        primaryHole.core.position
          .sub(primaryHole.home)
          .multiplyScalar(60 / dist)
          .add(primaryHole.home);
      }
    };

    const clientToNdc = (clientX: number, clientY: number) => {
      const rect = mountEl.getBoundingClientRect();
      if (rect.width < 1 || rect.height < 1) return null;
      return {
        x: ((clientX - rect.left) / rect.width) * 2 - 1,
        y: -(2 * ((clientY - rect.top) / rect.height)) + 1,
        localX: clientX - rect.left,
        localY: clientY - rect.top,
      };
    };

    const updateLocalHoleBounds = (dt: number) => {
      if (stageWidth < 1 || stageHeight < 1) return;
      camera.updateMatrixWorld();
      projTemp.copy(primaryHole.core.position).project(camera);
      if (!Number.isFinite(projTemp.x) || !Number.isFinite(projTemp.y)) return;

      const localX = (0.5 * projTemp.x + 0.5) * stageWidth;
      const localY = (-(0.5 * projTemp.y) + 0.5) * stageHeight;

      const safeDt = Math.max(0.005, dt);
      const vx = prevLocalX ? (localX - prevLocalX) / safeDt : 0;
      const vy = prevLocalY ? (localY - prevLocalY) / safeDt : 0;
      prevLocalX = localX;
      prevLocalY = localY;

      camRightVec.setFromMatrixColumn(camera.matrixWorld, 0).normalize();
      const coreRadWorld = 1.3 * primaryHole.core.scale.x;
      edgeTemp
        .copy(primaryHole.core.position)
        .addScaledVector(camRightVec, coreRadWorld)
        .project(camera);

      const projCorePx = Math.max(
        20,
        Math.hypot(
          (0.5 * edgeTemp.x + 0.5) * stageWidth - localX,
          (-(0.5 * edgeTemp.y) + 0.5) * stageHeight - localY
        )
      );
      const radius = 1.2 * Math.max(28, projCorePx) + (isMobile ? 16 : 24);

      localHoleMetricsRef.current.localX = localX;
      localHoleMetricsRef.current.localY = localY;
      localHoleMetricsRef.current.vx = vx;
      localHoleMetricsRef.current.vy = vy;
      localHoleMetricsRef.current.radius = radius;
      localHoleMetricsRef.current.coreRadiusPx = projCorePx;
      localHoleMetricsRef.current.stageW = stageWidth;
      localHoleMetricsRef.current.stageH = stageHeight;

      starMat.uniforms.uHoleNdc.value.set(projTemp.x, projTemp.y);
      starMat.uniforms.uEinsteinRadius.value =
        (projCorePx * 2.35) / Math.max(1, stageHeight * 0.5);

      const diameter = Math.round(2 * radius);
      const leftPx = Math.round(localX - radius);
      const topPx = Math.round(localY - radius);

      if (
        Math.abs(leftPx - lastGrabLeft) >= 1 ||
        Math.abs(topPx - lastGrabTop) >= 1 ||
        Math.abs(diameter - lastGrabDiameter) >= 1
      ) {
        lastGrabLeft = leftPx;
        lastGrabTop = topPx;
        lastGrabDiameter = diameter;
        grabEl.style.width = `${diameter}px`;
        grabEl.style.height = `${diameter}px`;
        grabEl.style.left = `${leftPx}px`;
        grabEl.style.top = `${topPx}px`;
      }
    };

    const maxDpr = isSoftwareGl ? 1 : isMobile ? 1.0 : 1.35;
    let hasSizedOnce = false;

    const handleResize = () => {
      const nextW = Math.max(1, mountEl.clientWidth);
      const nextH = Math.max(1, mountEl.clientHeight);
      if (hasSizedOnce && nextW === stageWidth && nextH === stageHeight) {
        return;
      }
      hasSizedOnce = true;
      stageWidth = nextW;
      stageHeight = nextH;
      const dpr = Math.min(window.devicePixelRatio || 1, maxDpr);

      if (cometCanvas) {
        cometDpr = Math.min(isMobile ? 1.0 : 1.4, window.devicePixelRatio || 1);
        cometCanvas.width = Math.round(stageWidth * cometDpr);
        cometCanvas.height = Math.round(stageHeight * cometDpr);
      }

      const isNarrowPhone = window.innerWidth <= 640;
      baseScale = isNarrowPhone ? 0.4284 : 0.74;
      if (paramsRef.current) {
        paramsRef.current.lensingRadius = 0.3;
        lensingPass.uniforms.lensingRadius.value = 0.3;
      }
      lensingPass.uniforms.holeScale.value = baseScale;

      const aspect = stageWidth / Math.max(1, stageHeight);
      camera.aspect = aspect;
      if (Math.abs(homeOffsetY) > 0.001) {
        camera.setViewOffset(
          stageWidth,
          stageHeight,
          0,
          Math.floor(stageHeight * homeOffsetY),
          stageWidth,
          stageHeight
        );
      } else {
        camera.clearViewOffset();
      }
      camera.updateProjectionMatrix();

      renderer.setPixelRatio(dpr);
      renderer.setSize(stageWidth, stageHeight, false);
      composer.setPixelRatio(dpr);
      composer.setSize(stageWidth, stageHeight);
      bloomPass.resolution.set(
        Math.round(stageWidth * 0.5),
        Math.round(stageHeight * 0.5)
      );

      lensingPass.uniforms.aspectRatio.value = aspect;
      starMat.uniforms.uAspect.value = aspect;
      starMat.uniforms.uPixelRatio.value = dpr;

      primaryHole.core.scale.setScalar(baseScale);
      if (!holding && !returning) {
        primaryHole.core.position.copy(primaryHole.home);
      }
      updateLocalHoleBounds(0.016);
    };

    const endDrag = () => {
      if (!holding) return;
      holding = false;
      const pid = dragState.pointerId;
      dragState.dragging = false;
      dragState.pointerId = -1;
      mountEl.classList.remove('is-dragging', 'is-grabbing');
      grabEl.classList.remove('is-dragging', 'is-grabbing');
      stageEl?.classList.remove('is-bh-dragging');
      mountEl.style.cursor = '';
      grabEl.style.cursor = '';
      if (stageEl) stageEl.style.cursor = '';
      if (pid >= 0) {
        try {
          if (grabEl.hasPointerCapture(pid)) {
            grabEl.releasePointerCapture(pid);
          }
        } catch {
          // ignore
        }
      }
      returnStartPos.copy(primaryHole.core.position);
      if (performance.now() - lastDragMoveTime > 100) {
        releaseVel.set(0, 0, 0);
      } else {
        releaseVel.copy(velocityVec).clampLength(0, 9).multiplyScalar(0.12);
        frameDeltaPos.copy(primaryHole.home).sub(returnStartPos);
        if (
          frameDeltaPos.lengthSq() > 1e-6 &&
          releaseVel.dot(frameDeltaPos) < 0
        ) {
          releaseVel.set(0, 0, 0);
        }
      }
      velocityVec.set(0, 0, 0);
      returnStartTime = performance.now();
      returning = true;
    };

    const moveDrag = (e: PointerEvent) => {
      if (
        !holding ||
        (dragState.pointerId >= 0 && e.pointerId !== dragState.pointerId)
      ) {
        return;
      }
      const movedDist = Math.hypot(
        e.clientX - dragState.startX,
        e.clientY - dragState.startY
      );
      if (!dragState.dragging) {
        if (movedDist < 2) return;
        dragState.dragging = true;
        mountEl.classList.add('is-dragging');
        mountEl.classList.remove('is-grabbing');
        grabEl.classList.add('is-dragging');
        grabEl.classList.remove('is-grabbing');
      }
      prevDragPos.copy(primaryHole.core.position);
      const ndc = clientToNdc(e.clientX, e.clientY);
      if (ndc) {
        pointerNdc.set(ndc.x, ndc.y);
        raycaster.setFromCamera(pointerNdc, camera);
        camera.getWorldDirection(camDirTemp);
        dragPlane.setFromNormalAndCoplanarPoint(camDirTemp, dragAnchor);
        if (raycaster.ray.intersectPlane(dragPlane, rayHit)) {
          primaryHole.core.position.copy(rayHit).add(dragOffset);
          clampHoleDistance();
        }
      }
      const now = performance.now();
      const dt = Math.max(0.008, (now - lastDragMoveTime) / 1000);
      frameDeltaPos
        .copy(primaryHole.core.position)
        .sub(prevDragPos)
        .divideScalar(dt);
      velocityVec.lerp(frameDeltaPos, 0.5);
      velocityVec.clampLength(0, 9);
      lastDragMoveTime = now;
    };

    const onGrabPointerMove = (e: PointerEvent) => {
      if (!reducedMotion && holding) {
        moveDrag(e);
        e.stopPropagation();
      }
    };

    const onPointerDown = (e: PointerEvent) => {
      if (reducedMotion || e.button !== 0) return;
      const isGrabTarget =
        e.currentTarget === grabEl || e.target === grabEl;
      if (
        !isGrabTarget &&
        e.target instanceof Element &&
        e.target.closest('a, button, input, textarea, select, [role="button"]')
      ) {
        return;
      }

      const ndc = clientToNdc(e.clientX, e.clientY);
      if (!ndc) return;

      updateLocalHoleBounds(0.016);
      const distToHole = Math.hypot(
        ndc.localX - localHoleMetricsRef.current.localX,
        ndc.localY - localHoleMetricsRef.current.localY
      );
      const hitHole =
        distToHole <= 1.25 * localHoleMetricsRef.current.radius;

      // Only initiate drag and show the drag cursor when pressing & holding the black hole itself
      if (isGrabTarget || hitHole) {
        if (returning) {
          returning = false;
          releaseVel.set(0, 0, 0);
        }
        if (holding) {
          endDrag();
        }
        e.preventDefault();
        e.stopImmediatePropagation();

        holding = true;
        returning = false;
        velocityVec.set(0, 0, 0);
        dragState.dragging = false;
        dragState.pointerId = e.pointerId;
        dragState.startX = e.clientX;
        dragState.startY = e.clientY;
        lastDragMoveTime = performance.now();
        prevDragPos.copy(primaryHole.core.position);

        camera.getWorldDirection(camDirTemp);
        dragAnchor.copy(primaryHole.core.position);
        dragPlane.setFromNormalAndCoplanarPoint(camDirTemp, dragAnchor);

        pointerNdc.set(ndc.x, ndc.y);
        raycaster.setFromCamera(pointerNdc, camera);
        if (raycaster.ray.intersectPlane(dragPlane, rayHit)) {
          dragOffset.copy(primaryHole.core.position).sub(rayHit);
        } else {
          dragOffset.set(0, 0, 0);
        }

        mountEl.classList.add('is-grabbing');
        grabEl.classList.add('is-grabbing');
        grabEl.classList.remove('is-dragging');
        stageEl?.classList.add('is-bh-dragging');
        mountEl.style.cursor = 'grabbing';
        grabEl.style.cursor = 'grabbing';
        if (stageEl) stageEl.style.cursor = 'grabbing';
        if (isGrabTarget) {
          try {
            grabEl.setPointerCapture(e.pointerId);
          } catch {
            // ignore
          }
        }
      }
    };

    const onPointerUp = (e?: PointerEvent) => {
      if (!holding) return;
      if (
        e &&
        dragState.pointerId >= 0 &&
        e.pointerId !== dragState.pointerId &&
        e.pointerType !== 'mouse'
      ) {
        return;
      }
      endDrag();
    };

    const onWindowBlur = () => {
      if (holding) endDrag();
    };

    let disposed = false;
    let isRunning = true;
    let isIntersecting = true;
    let rafHandle = 0;

    const renderFrame = () => {
      if (disposed || !isRunning) return;
      try {
        const elapsed = clock.getElapsedTime();
        const delta = Math.min(0.033, Math.max(0.004, clock.getDelta()));
        const now = performance.now();
        const liveParams = paramsRef.current;
        const timeScale = liveParams.timeScale;

        const dtColor = colorLerpPrevTime
          ? Math.min(0.05, (now - colorLerpPrevTime) / 1000)
          : 0;
        colorLerpPrevTime = now;
        const lerpAlpha = reducedMotion ? 1 : 1 - Math.exp(-2.8 * dtColor);
        const lerpColorUniform = (targetColor: THREE.Color, hex: string) => {
          if (lerpAlpha >= 1) {
            targetColor.set(hex);
          } else {
            targetColor.lerp(lerpTempColor.set(hex), lerpAlpha);
          }
        };

        lerpColorUniform(diskMat.uniforms.uColorHot.value, liveParams.colorHot);
        lerpColorUniform(diskMat.uniforms.uColorMid.value, liveParams.colorMid);
        lerpColorUniform(
          diskMat.uniforms.uColorAccent.value,
          liveParams.colorAccent
        );
        lerpColorUniform(
          diskMat.uniforms.uColorEmber.value,
          liveParams.colorEmber
        );
        lerpColorUniform(
          diskMat.uniforms.uColorOuter.value,
          liveParams.colorOuter
        );
        lerpColorUniform(
          glowMat.uniforms.uGlowColor.value,
          liveParams.colorMid
        );

        diskMat.uniforms.uTime.value = elapsed * timeScale;
        if (!reducedMotion) {
          starMat.uniforms.uTime.value = elapsed;
        }
        glowMat.uniforms.uTime.value = elapsed * timeScale;

        if (!holding && returning) {
          const frac = Math.min(1, (now - returnStartTime) / 1500);
          const eased = easeInOutCubic(frac);
          primaryHole.core.position.lerpVectors(
            returnStartPos,
            primaryHole.home,
            eased
          );
          const impulseWeight = (1 - eased) * (1 - frac);
          primaryHole.core.position.addScaledVector(releaseVel, impulseWeight);
          clampHoleDistance();

          if (frac >= 1) {
            primaryHole.core.position.copy(primaryHole.home);
            releaseVel.set(0, 0, 0);
            returning = false;
          }
        }

        // Keep the black hole's accretion disk at its exact resting viewing angle relative to the camera's line of sight
        // at every dragged position across the footer so the disk never turns edge-on (paper-thin invisible line) when dragged downward!
        camDirTemp.copy(camera.position).sub(primaryHole.home).normalize();
        edgeTemp
          .copy(camera.position)
          .sub(primaryHole.core.position)
          .normalize();
        primaryHole.core.quaternion.setFromUnitVectors(camDirTemp, edgeTemp);

        updateLocalHoleBounds(delta);

        projTemp.copy(primaryHole.core.position).project(camera);
        lensingPass.uniforms.holePos0.value.set(
          (projTemp.x + 1) / 2,
          (projTemp.y + 1) / 2
        );

        const baseLensStrength = liveParams.lensingStrength;
        const desiredLens =
          holding && dragState.dragging
            ? Math.min(0.2, baseLensStrength + 0.04)
            : baseLensStrength;
        const curLens = lensingPass.uniforms.lensingStrength.value;
        lensingPass.uniforms.lensingStrength.value =
          curLens + (desiredLens - curLens) * Math.min(1, 8 * delta);

        if (onHoleUpdateRef.current) {
          onHoleUpdateRef.current({
            localX: localHoleMetricsRef.current.localX,
            localY: localHoleMetricsRef.current.localY,
            vx: localHoleMetricsRef.current.vx,
            vy: localHoleMetricsRef.current.vy,
            radius: localHoleMetricsRef.current.radius,
            stageW: stageWidth,
            stageH: stageHeight,
            holding: holding && dragState.dragging,
            returning,
            displaced: primaryHole.core.position.distanceTo(primaryHole.home),
            glowColor: liveParams.colorMid,
          });
        }

        stepAndDrawShootingStars(delta, now);

        composer.render();
      } catch (err) {
        console.warn('[singularity] frame error', err);
      }

      if (!disposed && isRunning) {
        rafHandle = requestAnimationFrame(renderFrame);
      }
    };

    const startLoop = () => {
      if (isRunning && rafHandle) return;
      isRunning = true;
      if (clock.running) {
        clock.getDelta();
      } else {
        clock.start();
      }
      rafHandle = requestAnimationFrame(renderFrame);
    };

    const stopLoop = () => {
      isRunning = false;
      cancelAnimationFrame(rafHandle);
      rafHandle = 0;
    };

    const onVisibilityChange = () => {
      if (document.hidden) {
        stopLoop();
      } else if (isIntersecting) {
        startLoop();
      }
    };

    const io = new IntersectionObserver(
      ([entry]) => {
        isIntersecting = entry.isIntersecting;
        grabEl.style.display =
          isIntersecting && !reducedMotion ? 'block' : 'none';
        if (isIntersecting && !document.hidden) {
          startLoop();
        } else {
          stopLoop();
        }
      },
      { rootMargin: '120px', threshold: 0 }
    );

    const ro = new ResizeObserver(handleResize);
    ro.observe(mountEl);

    handleResize();
    io.observe(mountEl);

    window.addEventListener('resize', handleResize, { passive: true });
    window.visualViewport?.addEventListener('resize', handleResize, {
      passive: true,
    });
    document.addEventListener('visibilitychange', onVisibilityChange);
    grabEl.addEventListener('pointerdown', onPointerDown);
    grabEl.addEventListener('pointerup', onPointerUp);
    grabEl.addEventListener('pointercancel', onPointerUp);
    grabEl.addEventListener('pointermove', onGrabPointerMove);
    mountEl.addEventListener('pointerdown', onPointerDown, true);
    window.addEventListener('pointermove', moveDrag, { passive: true });
    window.addEventListener('pointerup', onPointerUp, true);
    window.addEventListener('pointercancel', onPointerUp, true);
    window.addEventListener('blur', onWindowBlur);

    rafHandle = requestAnimationFrame(renderFrame);

    return () => {
      disposed = true;
      stopLoop();
      io.disconnect();
      ro.disconnect();
      window.removeEventListener('resize', handleResize);
      window.visualViewport?.removeEventListener('resize', handleResize);
      document.removeEventListener('visibilitychange', onVisibilityChange);
      mountEl.removeEventListener('pointerdown', onPointerDown, true);
      grabEl.removeEventListener('pointerdown', onPointerDown);
      grabEl.removeEventListener('pointerup', onPointerUp);
      grabEl.removeEventListener('pointercancel', onPointerUp);
      grabEl.removeEventListener('pointermove', onGrabPointerMove);
      window.removeEventListener('pointermove', moveDrag);
      window.removeEventListener('pointerup', onPointerUp, true);
      window.removeEventListener('pointercancel', onPointerUp, true);
      window.removeEventListener('blur', onWindowBlur);

      camera.clearViewOffset();
      starGeom.dispose();
      starMat.dispose();
      diskGeom.dispose();
      diskMat.dispose();
      glowGeom.dispose();
      glowMat.dispose();
      coreGeom.dispose();
      coreMat.dispose();
      scene.remove(primaryHole.core);
      bloomPass.dispose();
      composer.dispose();
      renderer.dispose();
      if (renderer.domElement.parentNode === mountEl) {
        mountEl.removeChild(renderer.domElement);
      }
    };
  }, [homeOffsetY, stageRef]);

  return (
    <div
      className={`pointer-events-auto relative w-full h-full overflow-hidden select-none touch-pan-y ${className}`.trim()}
    >
      {/* Full-Footer WebGL Singularity Mount */}
      <div
        ref={mountRef}
        className="bh-mount absolute inset-0 w-full h-full overflow-hidden cursor-default touch-pan-y"
        role="presentation"
      />

      {/* Interactive Singularity Grab Handle */}
      <div
        ref={grabRef}
        aria-label="Hold and drag singularity"
        role="presentation"
        className="bh-grab absolute z-30 rounded-full cursor-default touch-none"
      />

      {/* Gravitationally-Lensed Shooting Stars Overlay Canvas */}
      <canvas
        ref={cometRef}
        aria-hidden="true"
        className="desk-stage-comet pointer-events-none absolute inset-0 z-20 w-full h-full block mix-blend-screen"
      />
    </div>
  );
};
