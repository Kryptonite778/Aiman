import React, { useCallback, useEffect, useRef } from 'react';
import { ArrowUpRight } from 'lucide-react';
import { AimanLogo } from './AimanLogo';
import { HolePhysicsTelemetry, VitteshBlackHole } from './VitteshBlackHole';

interface AboutSectionProps {
  headerLogoRef?: React.RefObject<HTMLDivElement | null>;
}

interface WordGravityBody {
  el: HTMLElement;
  restX: number;
  restY: number;
  dx: number;
  dy: number;
  vx: number;
  vy: number;
  rot: number;
  scaleX: number;
  scaleY: number;
  settled: boolean;
}

const GravityWords: React.FC<{ text: string }> = ({ text }) => {
  const words = text.split(' ');
  return (
    <>
      {words.map((word, idx) => (
        <React.Fragment key={`${word}-${idx}`}>
          <span
            data-bh-gravity="true"
            className="inline-block"
          >
            {word}
          </span>
          {idx < words.length - 1 ? ' ' : ''}
        </React.Fragment>
      ))}
    </>
  );
};

export const AboutSection: React.FC<AboutSectionProps> = ({ headerLogoRef }) => {
  const footerStageRef = useRef<HTMLElement | null>(null);
  const logoAnchorRef = useRef<HTMLDivElement | null>(null);
  const movingLogoRef = useRef<HTMLDivElement | null>(null);
  const logoRestRef = useRef<{ x: number; y: number }>({ x: 0, y: 0 });
  const logoInspiralRef = useRef<{
    progress: number;
    scrollTriggered: boolean;
    settled: boolean;
  }>({
    progress: 0,
    scrollTriggered: false,
    settled: true,
  });
  const bodiesRef = useRef<WordGravityBody[]>([]);
  const lastPhysicsTickRef = useRef<number>(0);
  const allSettledRef = useRef<boolean>(true);

  // Measure and cache container-local rest positions of all [data-bh-gravity] text elements
  const measureGravityBodies = useCallback(() => {
    const stageEl = footerStageRef.current;
    if (!stageEl) return;
    const stageRect = stageEl.getBoundingClientRect();
    if (stageRect.width < 2 || stageRect.height < 2) return;

    const nodes = stageEl.querySelectorAll<HTMLElement>('[data-bh-gravity="true"]');
    const prevMap = new Map<HTMLElement, WordGravityBody>();
    for (const b of bodiesRef.current) {
      prevMap.set(b.el, b);
    }

    const nextBodies: WordGravityBody[] = [];
    nodes.forEach((el) => {
      const prev = prevMap.get(el);
      const dx = prev ? prev.dx : 0;
      const dy = prev ? prev.dy : 0;
      const rect = el.getBoundingClientRect();
      const restX = rect.left - stageRect.left - dx + rect.width * 0.5;
      const restY = rect.top - stageRect.top - dy + rect.height * 0.5;

      nextBodies.push({
        el,
        restX,
        restY,
        dx,
        dy,
        vx: prev ? prev.vx : 0,
        vy: prev ? prev.vy : 0,
        rot: prev ? prev.rot : 0,
        scaleX: prev ? prev.scaleX : 1,
        scaleY: prev ? prev.scaleY : 1,
        settled: prev ? prev.settled : true,
      });
    });

    bodiesRef.current = nextBodies;

    if (logoAnchorRef.current) {
      const anchorRect = logoAnchorRef.current.getBoundingClientRect();
      logoRestRef.current = {
        x: anchorRect.left - stageRect.left + anchorRect.width * 0.5,
        y: anchorRect.top - stageRect.top + anchorRect.height * 0.5,
      };
    }
  }, []);

  useEffect(() => {
    const stageEl = footerStageRef.current;
    if (!stageEl) return;
    let lastStageW = stageEl.clientWidth;
    let lastStageH = stageEl.clientHeight;
    measureGravityBodies();
    const ro = new ResizeObserver(() => {
      const w = stageEl.clientWidth;
      const h = stageEl.clientHeight;
      if (Math.abs(w - lastStageW) < 2 && Math.abs(h - lastStageH) < 2) return;
      lastStageW = w;
      lastStageH = h;
      measureGravityBodies();
    });
    ro.observe(stageEl);
    return () => {
      ro.disconnect();
    };
  }, [measureGravityBodies]);

  // Real-time GPU-composited Newtonian Gravity + Kerr Frame-Dragging + Tidal Stretch Physics
  const handleHolePhysicsUpdate = useCallback((hole: HolePhysicsTelemetry) => {
    const bodies = bodiesRef.current;
    if (!bodies.length) return;

    const now = performance.now();
    const dt = lastPhysicsTickRef.current
      ? Math.min(0.033, Math.max(0.005, (now - lastPhysicsTickRef.current) / 1000))
      : 0.016;
    lastPhysicsTickRef.current = now;

    // Gravitational field activates whenever the black hole is dragged, returning, or displaced
    const fieldPower = hole.holding
      ? 1.0
      : hole.returning
        ? 0.92
        : Math.min(1, Math.max(0, (hole.displaced - 0.01) * 1.6));

    // Animate footer logo with General Relativistic Event Horizon Time Dilation:
    // 1. Outer accretion capture (~2.3s): spirals from rest position to the event horizon rim
    // 2. Event horizon time dilation (~24s): once at the event horizon, coordinate time slows
    //    dramatically for the distant observer so the logo very, very slowly drowns into the black void
    const movingLogoEl = movingLogoRef.current;
    const inspiral = logoInspiralRef.current;
    if (movingLogoEl) {
      const restX = logoRestRef.current.x;
      const restY = logoRestRef.current.y;
      const distHoleToLogo = Math.hypot(hole.localX - restX, hole.localY - restY);
      const proximityCapture =
        (hole.holding || hole.returning || hole.displaced > 0.05) &&
        distHoleToLogo < Math.max(260, hole.radius * 3.8);

      const shouldFallIn = inspiral.scrollTriggered || proximityCapture;

      // progress represents elapsed time in seconds:
      // 1.2s calm rest pause so the user sees the logo at home first
      // + 16.0s very slow, graceful outer drift & spiral toward the event horizon rim
      // + 300.0s (5 full minutes) ultra-slow time-dilated sinking inside the event horizon
      const INITIAL_REST_DELAY = proximityCapture ? 0.0 : 1.2;
      const OUTER_CAPTURE_DURATION = 16.0;
      const HORIZON_DROWNING_DURATION = 300.0; // 5 minutes
      const MAX_HORIZON_DILATION_TIME =
        INITIAL_REST_DELAY + OUTER_CAPTURE_DURATION + HORIZON_DROWNING_DURATION;

      if (shouldFallIn) {
        inspiral.progress = Math.min(
          MAX_HORIZON_DILATION_TIME,
          inspiral.progress + dt
        );
      } else {
        // If user scrolls back up out of the footer, unwind smoothly back to rest position
        const unwindRate =
          inspiral.progress > INITIAL_REST_DELAY + OUTER_CAPTURE_DURATION
            ? Math.max(
                4.5,
                (inspiral.progress - INITIAL_REST_DELAY - OUTER_CAPTURE_DURATION) * 2.5
              )
            : 3.2;
        inspiral.progress = Math.max(0, inspiral.progress - dt * unwindRate);
      }

      const activeInfallTime = Math.max(0, inspiral.progress - INITIAL_REST_DELAY);
      if (activeInfallTime <= 0.001) {
        if (!inspiral.settled) {
          inspiral.settled = true;
          movingLogoEl.style.transform =
            'translate3d(0px, 0px, 0px) rotate(0deg) scale(1)';
          movingLogoEl.style.opacity = '1';
          movingLogoEl.style.filter = '';
        }
      } else {
        inspiral.settled = false;
        const rx0 = restX - hole.localX;
        const ry0 = restY - hole.localY;
        const r0 = Math.max(1, Math.hypot(rx0, ry0));
        const theta0 = Math.atan2(ry0, rx0);

        // Event horizon rim radius where relativistic time dilation takes over
        const horizonRimR = Math.min(
          r0 * 0.48,
          Math.max(26, hole.radius * 0.42)
        );

        let radius = r0;
        let thetaOffset = 0;
        let scale = 1.0;
        let opacity = 1.0;
        let brightness = 1.0;
        let diskEllipse = 1.0;

        // Total gentle angular revolution before reaching the event horizon rim (0.65 of a turn over 16 seconds)
        const OUTER_REVOLUTIONS_RAD = 0.65 * Math.PI * 2;

        if (activeInfallTime <= OUTER_CAPTURE_DURATION) {
          // Phase 1: Slow, graceful outer approach toward the Event Horizon Rim (0s -> 16.0s)
          const u = activeInfallTime / OUTER_CAPTURE_DURATION;
          // Gentle ease-in-out so it starts very slowly when the user first sees it
          const eased = Math.pow(u, 1.65) * (3 - 2 * u);
          radius = r0 - (r0 - horizonRimR) * eased;
          thetaOffset = OUTER_REVOLUTIONS_RAD * Math.pow(u, 1.35);
          scale = 1.0 - 0.34 * eased; // reaches 0.66 at the event horizon rim (clearly visible)
          opacity = 1.0 - 0.05 * eased; // 0.95 opacity at event horizon
          brightness = 1.0 - 0.08 * eased; // 0.92 brightness at event horizon
          diskEllipse = 1.0 - 0.22 * eased;
        } else {
          // Phase 2: Event Horizon Gravitational Time Dilation (takes a full 5 minutes / 300s to go all the way in)
          const tHorizon = activeInfallTime - OUTER_CAPTURE_DURATION;
          const horizonFrac = Math.min(
            1,
            tHorizon / HORIZON_DROWNING_DURATION
          );
          const baseThetaAtHorizon = OUTER_REVOLUTIONS_RAD;

          // Asymptotic 5-minute radial creep from horizonRimR to 0
          const slowProgress = 1 - Math.pow(1 - horizonFrac, 1.65);
          radius = horizonRimR * (1 - slowProgress);

          // Ultra-slow time-dilated circling around the black hole core over 5 minutes
          const dilatedAngularRate = 0.165 / (1 + horizonFrac * 1.4);
          thetaOffset = baseThetaAtHorizon + tHorizon * dilatedAngularRate;

          // Remains visible while very slowly shrinking from 0.66 down to 0.04 over 5 minutes
          scale = 0.66 * (1 - 0.94 * slowProgress);

          // Very slow gravitational redshift dimming over the full 5 minutes
          brightness = 0.92 * (1 - 0.92 * slowProgress);
          opacity = 0.95 * (1 - horizonFrac);

          diskEllipse = 0.78 + 0.12 * slowProgress;
        }

        const theta = theta0 + thetaOffset;
        const curX = hole.localX + Math.cos(theta) * radius;
        const curY = hole.localY + Math.sin(theta) * radius * diskEllipse;
        const dx = curX - restX;
        const dy = curY - restY;
        const rotDeg = (thetaOffset * 180) / Math.PI;

        movingLogoEl.style.transform = `translate3d(${dx.toFixed(
          2
        )}px, ${dy.toFixed(2)}px, 0px) rotate(${(rotDeg * 0.16).toFixed(
          1
        )}deg) scale(${scale.toFixed(4)})`;
        movingLogoEl.style.opacity = `${opacity.toFixed(3)}`;
        movingLogoEl.style.filter =
          brightness < 0.98 ? `brightness(${brightness.toFixed(2)})` : '';
      }
    }

    // Fast path: when black hole is resting at home and all words have settled, do zero work per frame
    if (fieldPower <= 0.003 && allSettledRef.current) {
      return;
    }

    const gravRadius = Math.max(380, hole.radius * 5.2);
    const rSoft = Math.max(28, hole.radius * 0.52);
    const kSpring = hole.holding ? 11.0 : 22.0;
    const damping = Math.exp(-7.5 * dt);
    let anyUnsettled = false;

    for (let i = 0; i < bodies.length; i += 1) {
      const b = bodies[i];
      if (fieldPower <= 0.003 && b.settled) {
        continue;
      }
      const wx = b.restX + b.dx;
      const wy = b.restY + b.dy;
      const rx = hole.localX - wx;
      const ry = hole.localY - wy;
      const distSq = rx * rx + ry * ry;
      const dist = Math.sqrt(distSq);

      let ax = 0;
      let ay = 0;
      let prox = 0;

      if (fieldPower > 0.003 && dist < gravRadius) {
        const u = 1 - dist / gravRadius;
        const falloff = u * u * (3 - 2 * u);
        prox = Math.max(0, 1 - dist / (gravRadius * 0.8)) * fieldPower;

        // Newtonian inverse-square gravitational attraction toward the event horizon
        const gravMag =
          (520000 / (distSq + rSoft * rSoft)) * falloff * fieldPower;
        const invDist = 1 / Math.max(dist, 1);
        const nx = rx * invDist;
        const ny = ry * invDist;

        // Kerr spacetime frame-dragging tangential orbital swirl
        const tx = -ny;
        const ty = nx;
        const swirlRadius = hole.radius * 1.9;
        const swirlFactor =
          0.46 * Math.exp(-distSq / Math.max(1, swirlRadius * swirlRadius));

        // Photon-sphere orbit floor so captured words swirl around the glowing accretion ring
        const horizonFloor = rSoft * 0.62;
        const radialSign =
          dist < horizonFloor
            ? -((horizonFloor - dist) / horizonFloor) * 1.5
            : 1.0;

        // Drag-wake momentum coupling as the singularity moves past the word
        const wakeX = hole.vx * 0.32 * prox;
        const wakeY = hole.vy * 0.32 * prox;

        ax = gravMag * (nx * radialSign + tx * swirlFactor) + wakeX;
        ay = gravMag * (ny * radialSign + ty * swirlFactor) + wakeY;
      }

      // Hooke's law restoring spring force back to typographic home
      b.vx = (b.vx + (ax - kSpring * b.dx) * dt) * damping;
      b.vy = (b.vy + (ay - kSpring * b.dy) * dt) * damping;

      b.dx += b.vx * dt * 60;
      b.dy += b.vy * dt * 60;

      const disp = Math.hypot(b.dx, b.dy);
      if (disp > 210) {
        const scaleClamp = 210 / disp;
        b.dx *= scaleClamp;
        b.dy *= scaleClamp;
      }

      // Relativistic tidal stretch (spaghettification) and gravitational field tilt
      const targetRot =
        fieldPower > 0.01 && disp > 1.2
          ? Math.atan2(b.dy, b.dx) *
            (180 / Math.PI) *
            Math.min(1, disp / 34) *
            0.3
          : 0;
      const targetScaleX = 1 + 0.38 * prox * prox;
      const targetScaleY = 1 - 0.16 * prox * prox;

      b.rot += (targetRot - b.rot) * 0.25;
      b.scaleX += (targetScaleX - b.scaleX) * 0.25;
      b.scaleY += (targetScaleY - b.scaleY) * 0.25;

      const speed = Math.hypot(b.vx, b.vy);
      const isAtRest =
        fieldPower <= 0.003 &&
        disp < 0.12 &&
        speed < 0.12 &&
        Math.abs(b.rot) < 0.1;

      if (isAtRest) {
        if (!b.settled) {
          b.dx = 0;
          b.dy = 0;
          b.vx = 0;
          b.vy = 0;
          b.rot = 0;
          b.scaleX = 1;
          b.scaleY = 1;
          b.settled = true;
          b.el.style.transform = '';
        }
      } else {
        b.settled = false;
        anyUnsettled = true;
        b.el.style.transform = `translate3d(${b.dx.toFixed(1)}px, ${b.dy.toFixed(
          1
        )}px, 0px) rotate(${b.rot.toFixed(1)}deg) scale(${b.scaleX.toFixed(
          3
        )}, ${b.scaleY.toFixed(3)})`;
      }
    }

    allSettledRef.current = !anyUnsettled;
  }, []);

  // Detect when user scrolls down into the footer so the footer logo reacts to the black hole
  // and begins slowly circling and falling deep into the event horizon
  useEffect(() => {
    const updateScrollCapture = () => {
      const anchorEl = logoAnchorRef.current;
      if (!anchorEl) return;

      const anchorRect = anchorEl.getBoundingClientRect();
      const vh = window.innerHeight;
      const maxScrollY = Math.max(
        0,
        document.documentElement.scrollHeight - vh
      );
      const remainingScroll = Math.max(0, maxScrollY - window.scrollY);

      // Trigger gravitational capture when the user scrolls down into the footer
      const nearPageBottom = remainingScroll <= 150;
      const logoInCaptureZone = anchorRect.top <= vh * 0.72;

      logoInspiralRef.current.scrollTriggered =
        nearPageBottom || logoInCaptureZone;
    };

    updateScrollCapture();
    window.addEventListener('scroll', updateScrollCapture, { passive: true });
    window.addEventListener('resize', updateScrollCapture, { passive: true });

    return () => {
      window.removeEventListener('scroll', updateScrollCapture);
      window.removeEventListener('resize', updateScrollCapture);
    };
  }, [headerLogoRef]);

  return (
    <section
      ref={footerStageRef}
      id="about"
      aria-label="Footer and interactive singularity. Drag the black hole throughout the footer to pull the texts with gravity."
      className="relative w-full overflow-hidden touch-pan-y"
    >
      {/* Full-Footer Interactive 3D Singularity Canvas with seamless top blend into Exhibition */}
      <div className="absolute inset-0 z-10 [mask-image:linear-gradient(to_bottom,transparent_0%,black_15%)] [-webkit-mask-image:linear-gradient(to_bottom,transparent_0%,black_15%)]">
        <VitteshBlackHole
          stageRef={footerStageRef}
          homeOffsetY={0.21}
          onHoleUpdate={handleHolePhysicsUpdate}
        />
      </div>

      {/* Dedicated Upper Stage Space for the Black Hole Resting Position + Footer Columns Below */}
      <div className="pointer-events-none relative z-20 max-w-[1400px] mx-auto px-5 sm:px-8 pt-[205px] sm:pt-[270px] md:pt-[305px] pb-20 sm:pb-24">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-16 items-start">
          {/* Left Column: Name Logo (smoothly resolves into header logo on mobile scroll), Identity & Direct Links */}
          <div className="lg:col-span-5 space-y-4">
            <div ref={logoAnchorRef} className="inline-flex items-center">
              <div
                ref={movingLogoRef}
                className="will-change-transform transform-gpu origin-center pointer-events-none"
              >
                <AimanLogo className="h-16 sm:h-20" />
              </div>
            </div>

            {/* Clean unboxed role metadata with typographic separators */}
            <div className="flex flex-wrap items-center gap-x-1.5 gap-y-1 text-xs text-[#C8CDD9] [text-shadow:0_0_14px_rgba(255,255,255,0.14)]">
              <span
                data-bh-gravity="true"
                className="inline-block text-white font-medium [text-shadow:0_0_16px_rgba(255,255,255,0.28)]"
              >
                Astrophotographer at
              </span>
              <a
                href="https://durbin.cc"
                target="_blank"
                rel="noopener noreferrer"
                data-bh-gravity="true"
                className="pointer-events-auto inline-block text-white font-medium [text-shadow:0_0_16px_rgba(255,255,255,0.28)] hover:underline underline-offset-4 transition-colors"
              >
                Durbin
              </a>
              <span
                data-bh-gravity="true"
                className="inline-block text-white font-medium [text-shadow:0_0_16px_rgba(255,255,255,0.28)]"
              >
                (
                <a
                  href="https://cassa.site"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="pointer-events-auto hover:underline underline-offset-4 transition-colors"
                >
                  CASSA
                </a>
                )
              </span>
              <span
                aria-hidden="true"
                data-bh-gravity="true"
                className="inline-block text-[#A6ACBA] px-0.5"
              >
                ·
              </span>
              <span
                data-bh-gravity="true"
                className="inline-block text-[#DCE0EC] [text-shadow:0_0_14px_rgba(255,255,255,0.16)]"
              >
                Dhaka, Bangladesh
              </span>
            </div>

            <div className="flex items-center gap-5 pt-2 text-xs font-medium text-white [text-shadow:0_0_16px_rgba(255,255,255,0.26)]">
              <a
                href="https://durbin.cc"
                target="_blank"
                rel="noopener noreferrer"
                data-bh-gravity="true"
                className="pointer-events-auto inline-flex items-center gap-1 hover:underline underline-offset-4 transition-colors whitespace-nowrap shrink-0"
              >
                <span>Durbin</span>
                <ArrowUpRight className="w-3.5 h-3.5 text-[#C8CDD9]" />
              </a>

              <a
                href="https://cassa.site"
                target="_blank"
                rel="noopener noreferrer"
                data-bh-gravity="true"
                className="pointer-events-auto inline-flex items-center gap-1 hover:underline underline-offset-4 transition-colors whitespace-nowrap shrink-0"
              >
                <span>CASSA</span>
                <ArrowUpRight className="w-3.5 h-3.5 text-[#C8CDD9]" />
              </a>

              <a
                href="https://www.linkedin.com/in/aimansheikh-"
                target="_blank"
                rel="noopener noreferrer"
                data-bh-gravity="true"
                className="pointer-events-auto inline-flex items-center gap-1 hover:underline underline-offset-4 transition-colors whitespace-nowrap shrink-0"
              >
                <span>LinkedIn</span>
                <ArrowUpRight className="w-3.5 h-3.5 text-[#C8CDD9]" />
              </a>

              <a
                href="https://github.com/aimansheikh"
                target="_blank"
                rel="noopener noreferrer"
                data-bh-gravity="true"
                className="pointer-events-auto inline-flex items-center gap-1 hover:underline underline-offset-4 transition-colors whitespace-nowrap shrink-0"
              >
                <span>GitHub</span>
                <ArrowUpRight className="w-3.5 h-3.5 text-[#C8CDD9]" />
              </a>
            </div>
          </div>

          {/* Right Column: Bio about Durbin (CASSA), Remote iTelescope Imaging, Siril/GraXpert/Python */}
          <div className="lg:col-span-7">
            <div className="space-y-4 text-sm sm:text-base text-[#D0D5E2] [text-shadow:0_1px_16px_rgba(255,255,255,0.16)] leading-relaxed max-w-2xl">
              <p>
                <GravityWords text="Hey, I’m Aiman an Astrophotographer at" />{' '}
                <a
                  href="https://durbin.cc"
                  target="_blank"
                  rel="noopener noreferrer"
                  data-bh-gravity="true"
                  className="pointer-events-auto inline-block text-white font-medium [text-shadow:0_0_16px_rgba(255,255,255,0.3)] hover:underline underline-offset-4 transition-colors"
                >
                  Durbin
                </a>{' '}
                <span
                  data-bh-gravity="true"
                  className="inline-block text-white font-medium [text-shadow:0_0_16px_rgba(255,255,255,0.3)]"
                >
                  (
                  <a
                    href="https://cassa.site"
                    target="_blank"
                    rel="noopener noreferrer"
                    className="pointer-events-auto hover:underline underline-offset-4 transition-colors"
                  >
                    CASSA
                  </a>
                  )
                </span>{' '}
                <GravityWords text="and Systems/Software Engineer based in Dhaka. Working under heavy urban light pollution, I operate remote observatories via" />{' '}
                <span
                  data-bh-gravity="true"
                  className="inline-block text-white font-medium [text-shadow:0_0_16px_rgba(255,255,255,0.3)]"
                >
                  iTelescope
                </span>{' '}
                <GravityWords text="and process narrowband and broadband deep sky datasets using Siril, GraXpert, and Python." />
              </p>

              <p>
                <GravityWords text="Alongside developing the web archive for" />{' '}
                <a
                  href="https://durbin.cc"
                  target="_blank"
                  rel="noopener noreferrer"
                  data-bh-gravity="true"
                  className="pointer-events-auto inline-block text-white font-medium [text-shadow:0_0_16px_rgba(255,255,255,0.3)] hover:underline underline-offset-4 transition-colors"
                >
                  Durbin
                </a>{' '}
                <GravityWords text="in astronomy outreach program in Bangladesh." />
              </p>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
};
