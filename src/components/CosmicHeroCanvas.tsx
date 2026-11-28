import React, { useEffect, useRef, useState } from 'react';
import gsap from 'gsap';
import { Sparkles } from 'lucide-react';
import { AstroPhoto } from '../data/astroPhotos';
import { CosmicStarfieldBackground } from './CosmicStarfieldBackground';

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
      onClick={() => onSelect(photo)}
      className="group relative w-[280px] sm:w-[360px] md:w-[420px] aspect-[16/10] shrink-0 rounded-xl overflow-hidden bg-[#0B0B0E] border border-white/[0.07] cursor-pointer select-none transform-gpu [backface-visibility:hidden]"
    >
      {!imgError ? (
        <img
          src={photo.thumbnailUrl || photo.imageUrl}
          alt={photo.title}
          referrerPolicy="no-referrer"
          decoding="async"
          loading="eager"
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

      {/* Subtle hover-only title reveal (Ferio minimalist language: zero text unless hovered) */}
      <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-black/75 via-black/15 to-transparent opacity-0 group-hover:opacity-100 transition-opacity duration-300 flex items-end p-4">
        <span className="text-xs sm:text-sm font-medium tracking-tight text-white translate-y-1 group-hover:translate-y-0 transition-transform duration-300">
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

  // GSAP Entrance & Ultra-Smooth Continuous Gentle Opposite-Direction Sliding Choreography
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
      className="relative w-full pt-28 pb-20 overflow-hidden bg-[#060608] border-b border-white/[0.06]"
    >
      {/* Ambient Three.js / WebGL Deep Space Starfield Canvas */}
      <CosmicStarfieldBackground starCount={2600} />

      {/* Soft radial vignette scrim for Ferio editorial contrast */}
      <div className="pointer-events-none absolute inset-0 bg-gradient-to-b from-[#060608]/35 via-transparent to-[#060608]" />

      {/* Ferio-Style Minimal Modern Centered Titles Above Sliding Carousels */}
      <div className="relative z-10 max-w-3xl mx-auto px-6 text-center mb-14">
        <h1
          ref={headingRef}
          className="text-4xl sm:text-5xl md:text-[3.5rem] font-medium tracking-[-0.03em] text-[#F5F5F7] leading-[1.08] mb-4"
          style={{ textWrap: 'balance' }}
        >
          Deep-sky light, curated in silence.
        </h1>

        <p
          ref={subRef}
          className="text-sm sm:text-base text-[#8E929F] font-normal max-w-xl mx-auto leading-relaxed mb-7"
        >
          A personal astrophotography archive of nebulae, galaxies, and star clusters captured
          under dark skies.
        </p>

        <div ref={actionsRef} className="flex items-center justify-center">
          <button
            type="button"
            onClick={onExploreClick}
            className="px-5 py-2.5 rounded-full bg-[#F5F5F7] text-[#060608] text-xs font-medium hover:bg-white transition-colors cursor-pointer whitespace-nowrap shrink-0"
          >
            View Archive
          </button>
        </div>
      </div>

      {/* Gently Sliding Dual-Direction Hero Image Streams (Ferio aesthetic) */}
      <div
        onMouseEnter={handleTrackMouseEnter}
        onMouseLeave={handleTrackMouseLeave}
        className="relative z-10 space-y-4 sm:space-y-5"
      >
        {/* Left & Right Edge Fade Masks */}
        <div className="pointer-events-none absolute inset-y-0 left-0 w-16 sm:w-32 z-20 bg-gradient-to-r from-[#060608] to-transparent" />
        <div className="pointer-events-none absolute inset-y-0 right-0 w-16 sm:w-32 z-20 bg-gradient-to-l from-[#060608] to-transparent" />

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
