import React, { useEffect, useRef, useState } from 'react';
import gsap from 'gsap';
import { Sparkles } from 'lucide-react';
import { AstroPhoto } from '../data/astroPhotos';

interface CosmicHeroCanvasProps {
  photos: AstroPhoto[];
  onSelectPhoto: (photo: AstroPhoto) => void;
  onExploreClick: () => void;
  onUploadClick: () => void;
}

const HeroSlideCard: React.FC<{
  photo: AstroPhoto;
  onSelect: (photo: AstroPhoto) => void;
}> = ({ photo, onSelect }) => {
  const [imgError, setImgError] = useState(false);

  return (
    <div
      data-carousel-card="true"
      data-solar-card="true"
      onClick={() => onSelect(photo)}
      style={{
        boxShadow:
          'inset var(--sun-rim-x, 0px) var(--sun-rim-y, -1px) 1.5px 0px rgba(255, 242, 214, calc(var(--sun-irradiance, 0.22) * 0.92)), 0 12px 32px -12px rgba(0, 0, 0, 0.85)',
      }}
      className="pointer-events-auto group relative w-[235px] sm:w-[340px] md:w-[400px] aspect-[16/10] shrink-0 rounded-xl overflow-hidden bg-[#0B0B0E]/90 border border-white/[0.08] cursor-pointer select-none transform-gpu [backface-visibility:hidden]"
    >
      {!imgError ? (
        <img
          src={photo.thumbnailUrl || photo.imageUrl}
          alt={photo.title}
          referrerPolicy="no-referrer"
          decoding="async"
          loading="lazy"
          onError={() => setImgError(true)}
          className="w-full h-full object-cover transition-transform duration-700 ease-out group-hover:scale-[1.04] transform-gpu [backface-visibility:hidden]"
          draggable={false}
        />
      ) : (
        <div className="w-full h-full flex flex-col items-center justify-center bg-[#0D0E14] text-[#8E929F] p-4">
          <Sparkles className="w-5 h-5 mb-1.5 opacity-60" />
          <span className="text-xs font-medium text-[#F4F4F6]">{photo.title}</span>
        </div>
      )}

      {/* Real-physics directional solar specular reflection across card face & edge */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 mix-blend-screen"
        style={{
          background:
            'radial-gradient(290px circle at var(--sun-x, 50%) var(--sun-y, 0%), rgba(255, 244, 222, calc(var(--sun-irradiance, 0.2) * 0.52)), rgba(255, 190, 112, calc(var(--sun-irradiance, 0.2) * 0.2)) 44%, transparent 78%)',
        }}
      />

      {/* Subtle hover-only title reveal illuminated by emerging sunlight */}
      <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-black/75 via-black/15 to-transparent opacity-0 group-hover:opacity-100 transition-opacity duration-300 flex items-end p-4">
        <span
          data-solar-text="true"
          className="text-xs sm:text-sm font-medium tracking-tight text-white translate-y-1 group-hover:translate-y-0 transition-transform duration-300"
        >
          {photo.title}
        </span>
      </div>
    </div>
  );
};

export const CosmicHeroCanvas: React.FC<CosmicHeroCanvasProps> = ({
  photos,
  onSelectPhoto,
  onExploreClick,
}) => {
  const heroRef = useRef<HTMLElement | null>(null);
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const headingRef = useRef<HTMLHeadingElement | null>(null);
  const subRef = useRef<HTMLParagraphElement | null>(null);
  const actionsRef = useRef<HTMLDivElement | null>(null);
  const trackTopRef = useRef<HTMLDivElement | null>(null);
  const trackBottomRef = useRef<HTMLDivElement | null>(null);
  const tweenTopRef = useRef<gsap.core.Tween | null>(null);
  const tweenBottomRef = useRef<gsap.core.Tween | null>(null);

  // Split all photos evenly across the two sliding rows and duplicate for a seamless infinite loop
  const midPoint = Math.ceil(photos.length / 2);
  const topRowBase = photos.slice(0, midPoint);
  const bottomRowBase =
    photos.slice(midPoint).length >= 4 ? photos.slice(midPoint) : photos.slice(0, midPoint);

  const topRowLoop = [...topRowBase, ...topRowBase];
  const bottomRowLoop = [...bottomRowBase, ...bottomRowBase];

  // Ensure smooth autoplay across mobile & desktop browsers and pause video + GSAP tracks when offscreen
  useEffect(() => {
    const heroEl = heroRef.current;
    const vid = videoRef.current;
    if (!heroEl) return;

    if (vid) {
      vid.muted = true;
      vid.playsInline = true;
      vid.play().catch(() => {});
    }

    const io = new IntersectionObserver(
      ([entry]) => {
        if (entry.isIntersecting) {
          vid?.play().catch(() => {});
          tweenTopRef.current?.resume();
          tweenBottomRef.current?.resume();
        } else {
          vid?.pause();
          tweenTopRef.current?.pause();
          tweenBottomRef.current?.pause();
        }
      },
      { rootMargin: '150px', threshold: 0 }
    );
    io.observe(heroEl);
    return () => io.disconnect();
  }, []);

  // Real-Physics Solar Photometry, Inverse-Square Irradiance & Directional Specular Reflection Engine (Zero GPU Readback Stalls)
  useEffect(() => {
    const vid = videoRef.current;
    const heroEl = heroRef.current;
    if (!vid || !heroEl) return;

    let rafId = 0;
    let frameTick = 0;
    let smoothedFlux = 0.18;
    let isHeroOnScreen = true;

    const cards = Array.from(document.querySelectorAll<HTMLElement>('[data-solar-card="true"]'));
    const texts = Array.from(document.querySelectorAll<HTMLElement>('[data-solar-text="true"]'));

    // Exact analytical photometric curve of the 30s eclipse video (dark corona 0-2.6s -> diamond-ring ignition 2.6-6.5s -> full solar emergence 6.5-30s)
    const evaluateAnalyticalSolarCurve = (t: number): number => {
      if (t < 2.6) return 0.14 + 0.04 * (t / 2.6);
      if (t < 6.5) {
        const u = (t - 2.6) / 3.9;
        return 0.18 + 0.48 * (u * u * (3 - 2 * u));
      }
      if (t < 13.5) {
        const u = (t - 6.5) / 7.0;
        return 0.66 + 0.34 * (u * u * (3 - 2 * u));
      }
      return 1.0;
    };

    const updateSolarPhysics = () => {
      if (!isHeroOnScreen) {
        rafId = 0;
        return;
      }
      frameTick++;

      // Update at ~12Hz (every 5th frame) with zero canvas readback for locked 60/120fps scrolling
      if (frameTick % 5 === 0) {
        const vidRect = vid.getBoundingClientRect();
        if (vidRect.bottom > -120 && vidRect.top < window.innerHeight + 120) {
          const sunViewportX = vidRect.left + vidRect.width * 0.515;
          const sunViewportY = vidRect.top + vidRect.height * 0.485;

          const t = vid.currentTime || 0;
          const targetFlux = evaluateAnalyticalSolarCurve(t);
          smoothedFlux += (targetFlux - smoothedFlux) * 0.22;

          const d0 = Math.max(window.innerWidth, window.innerHeight) * 0.48;
          const d0Sq = d0 * d0;

          for (let i = 0; i < cards.length; i++) {
            const card = cards[i];
            const rect = card.getBoundingClientRect();
            if (rect.bottom < -20 || rect.top > window.innerHeight + 20) continue;
            if (rect.right < -20 || rect.left > window.innerWidth + 20) continue;

            const cardCenterX = rect.left + rect.width * 0.5;
            const cardCenterY = rect.top + rect.height * 0.5;

            const dx = sunViewportX - cardCenterX;
            const dy = sunViewportY - cardCenterY;
            const distSq = dx * dx + dy * dy;
            const dist = Math.sqrt(distSq) || 1;

            const irradiance = smoothedFlux * (d0Sq / (distSq + d0Sq));
            const localSunX = Math.max(-18, Math.min(rect.width + 18, sunViewportX - rect.left));
            const localSunY = Math.max(-18, Math.min(rect.height + 18, sunViewportY - rect.top));
            const rimX = (dx / dist) * 1.45;
            const rimY = (dy / dist) * 1.45;

            card.style.setProperty('--sun-x', `${localSunX.toFixed(0)}px`);
            card.style.setProperty('--sun-y', `${localSunY.toFixed(0)}px`);
            card.style.setProperty('--sun-irradiance', irradiance.toFixed(2));
            card.style.setProperty('--sun-rim-x', `${rimX.toFixed(1)}px`);
            card.style.setProperty('--sun-rim-y', `${rimY.toFixed(1)}px`);
          }

          for (let i = 0; i < texts.length; i++) {
            const txt = texts[i];
            const rect = txt.getBoundingClientRect();
            if (rect.bottom < -20 || rect.top > window.innerHeight + 20) continue;

            const txtCenterX = rect.left + rect.width * 0.5;
            const txtCenterY = rect.top + rect.height * 0.5;

            const dx = sunViewportX - txtCenterX;
            const dy = sunViewportY - txtCenterY;
            const distSq = dx * dx + dy * dy;
            const dist = Math.sqrt(distSq) || 1;

            const irradiance = smoothedFlux * (d0Sq / (distSq + d0Sq));
            const ux = dx / dist;
            const uy = dy / dist;

            const specX = (ux * 1.4).toFixed(1);
            const specY = (uy * 1.4).toFixed(1);
            const shadowX = (-ux * 4.5).toFixed(1);
            const shadowY = (-uy * 4.5).toFixed(1);
            const glowAlpha = Math.min(0.68, irradiance * 0.72).toFixed(2);
            const warmAlpha = Math.min(0.45, irradiance * 0.48).toFixed(2);

            txt.style.textShadow = `${specX}px ${specY}px 14px rgba(255, 246, 224, ${glowAlpha}), 0px 0px 28px rgba(255, 188, 104, ${warmAlpha}), ${shadowX}px ${shadowY}px 18px rgba(0, 0, 0, 0.92)`;
          }
        }
      }

      rafId = requestAnimationFrame(updateSolarPhysics);
    };

    const io = new IntersectionObserver(
      ([entry]) => {
        isHeroOnScreen = entry.isIntersecting;
        if (isHeroOnScreen && !rafId) {
          rafId = requestAnimationFrame(updateSolarPhysics);
        } else if (!isHeroOnScreen && rafId) {
          cancelAnimationFrame(rafId);
          rafId = 0;
        }
      },
      { rootMargin: '200px', threshold: 0 }
    );
    io.observe(heroEl);

    rafId = requestAnimationFrame(updateSolarPhysics);
    return () => {
      io.disconnect();
      cancelAnimationFrame(rafId);
    };
  }, [photos.length]);

  // GSAP Entrance & Continuous Gentle Opposite-Direction Sliding Choreography
  useEffect(() => {
    gsap.ticker.lagSmoothing(1000, 16);

    const ctx = gsap.context(() => {
      const tl = gsap.timeline({ defaults: { ease: 'power3.out' } });
      tl.fromTo(
        headingRef.current,
        { opacity: 0, y: 18 },
        { opacity: 1, y: 0, duration: 0.9 }
      )
        .fromTo(
          subRef.current,
          { opacity: 0, y: 12 },
          { opacity: 1, y: 0, duration: 0.8 },
          '-=0.55'
        )
        .fromTo(
          actionsRef.current,
          { opacity: 0, y: 10 },
          { opacity: 1, y: 0, duration: 0.7 },
          '-=0.5'
        );

      // Row 1: Gently slides right-to-left (-50%) with hardware 3D compositing
      if (trackTopRef.current) {
        gsap.set(trackTopRef.current, { force3D: true, z: 0.01 });
        tweenTopRef.current = gsap.fromTo(
          trackTopRef.current,
          { xPercent: 0 },
          {
            xPercent: -50,
            duration: 85,
            ease: 'none',
            force3D: true,
            repeat: -1,
          }
        );
      }

      // Row 2: Gently slides left-to-right (-50% -> 0%) with hardware 3D compositing
      if (trackBottomRef.current) {
        gsap.set(trackBottomRef.current, { force3D: true, z: 0.01 });
        tweenBottomRef.current = gsap.fromTo(
          trackBottomRef.current,
          { xPercent: -50 },
          {
            xPercent: 0,
            duration: 94,
            ease: 'none',
            force3D: true,
            repeat: -1,
          }
        );
      }
    }, heroRef);

    return () => ctx.revert();
  }, [photos.length]);

  const handleTrackMouseEnter = () => {
    if (tweenTopRef.current) {
      gsap.to(tweenTopRef.current, { timeScale: 0.3, duration: 0.9, ease: 'power2.out' });
    }
    if (tweenBottomRef.current) {
      gsap.to(tweenBottomRef.current, { timeScale: 0.3, duration: 0.9, ease: 'power2.out' });
    }
  };

  const handleTrackMouseLeave = () => {
    if (tweenTopRef.current) {
      gsap.to(tweenTopRef.current, { timeScale: 1, duration: 0.9, ease: 'power2.out' });
    }
    if (tweenBottomRef.current) {
      gsap.to(tweenBottomRef.current, { timeScale: 1, duration: 0.9, ease: 'power2.out' });
    }
  };

  return (
    <section
      ref={heroRef}
      className="relative w-full pt-24 sm:pt-28 pb-16 sm:pb-20 overflow-hidden bg-transparent"
    >
      {/* Hero Video Stage blended over the site-wide footer starfield background */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-x-0 top-2 sm:top-0 sm:h-[86%] flex justify-center overflow-hidden mix-blend-screen"
      >
        <div className="relative w-full max-w-[540px] sm:max-w-none h-[270px] sm:h-full">
          <video
            ref={videoRef}
            src="/assets/aistudio/12337050-hd_1920_1028_60fps_3a3ef442.mp4"
            autoPlay
            loop
            muted
            playsInline
            preload="auto"
            className="w-full h-full object-contain sm:object-cover object-center transform-gpu"
          />

          {/* Mobile vignettes */}
          <div className="sm:hidden absolute inset-x-0 top-0 h-20 bg-gradient-to-b from-[#060608] via-[#060608]/40 to-transparent" />
          <div className="sm:hidden absolute inset-0 bg-[radial-gradient(ellipse_72%_70%_at_50%_50%,transparent_40%,#060608_96%)]" />
          <div className="sm:hidden absolute inset-x-0 bottom-0 h-24 bg-gradient-to-t from-[#060608] via-[#060608]/75 to-transparent" />

          {/* Desktop vignettes (previous full-bleed setup) */}
          <div className="hidden sm:block absolute inset-x-0 top-0 h-32 bg-gradient-to-b from-[#060608]/75 via-[#060608]/25 to-transparent" />
          <div className="hidden sm:block absolute inset-0 bg-[radial-gradient(ellipse_85%_80%_at_50%_42%,transparent_35%,#060608_100%)] opacity-70" />
          <div className="hidden sm:block absolute inset-x-0 bottom-0 h-48 bg-gradient-to-t from-[#060608] via-[#060608]/80 to-transparent" />
        </div>
      </div>

      {/* Centered Editorial Headline, Portfolio Subtitle (no full stop) & View Archive Button */}
      <div className="relative z-10 max-w-3xl mx-auto px-6 text-center pt-16 sm:pt-14 mb-12 sm:mb-14">
        <h1
          ref={headingRef}
          data-solar-text="true"
          className="text-3xl sm:text-5xl md:text-[3.5rem] font-medium tracking-[-0.03em] text-[#F5F5F7] leading-[1.08] mb-3.5 sm:mb-4"
          style={{ textWrap: 'balance' }}
        >
          Looking back 4 billion years
        </h1>

        <p
          ref={subRef}
          data-solar-text="true"
          className="text-xs sm:text-base text-[#C4C8D4] font-normal max-w-xl mx-auto leading-relaxed mb-6 sm:mb-7"
        >
          A personal astrophotography portfolio of distant nebulae, galaxies, and star clusters
          imaged under dark skies
        </p>

        <div ref={actionsRef} className="flex items-center justify-center">
          <button
            type="button"
            onClick={onExploreClick}
            className="px-5 py-2.5 rounded-full bg-[#F5F5F7] text-[#060608] text-xs font-medium hover:bg-white transition-colors cursor-pointer whitespace-nowrap shrink-0 shadow-[0_8px_28px_rgba(0,0,0,0.65)]"
          >
            View Archive
          </button>
        </div>
      </div>

      {/* Gently Sliding Dual-Direction Hero Image Streams */}
      <div
        onMouseEnter={handleTrackMouseEnter}
        onMouseLeave={handleTrackMouseLeave}
        className="relative z-10 space-y-4 sm:space-y-5"
      >
        {/* Left & Right Edge Fade Masks */}
        <div className="pointer-events-none absolute inset-y-0 left-0 w-16 sm:w-32 z-20 bg-gradient-to-r from-[#060608]/90 to-transparent" />
        <div className="pointer-events-none absolute inset-y-0 right-0 w-16 sm:w-32 z-20 bg-gradient-to-l from-[#060608]/90 to-transparent" />

        {/* Stream 1: Gently slides right-to-left */}
        <div className="overflow-hidden w-full">
          <div
            ref={trackTopRef}
            className="flex items-center gap-4 sm:gap-5 w-max px-2 will-change-transform transform-gpu [backface-visibility:hidden]"
          >
            {topRowLoop.map((photo, idx) => (
              <HeroSlideCard
                key={`top-${photo.id}-${idx}`}
                photo={photo}
                onSelect={onSelectPhoto}
              />
            ))}
          </div>
        </div>

        {/* Stream 2: Gently slides left-to-right */}
        <div className="overflow-hidden w-full">
          <div
            ref={trackBottomRef}
            className="flex items-center gap-4 sm:gap-5 w-max px-2 will-change-transform transform-gpu [backface-visibility:hidden]"
          >
            {bottomRowLoop.map((photo, idx) => (
              <HeroSlideCard
                key={`bottom-${photo.id}-${idx}`}
                photo={photo}
                onSelect={onSelectPhoto}
              />
            ))}
          </div>
        </div>
      </div>
    </section>
  );
};
