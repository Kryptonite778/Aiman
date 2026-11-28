import React, { useEffect, useRef } from 'react';
import { ArrowUpRight } from 'lucide-react';
import { AimanLogo } from './AimanLogo';

interface AboutSectionProps {
  headerLogoRef?: React.RefObject<HTMLDivElement | null>;
}

export const AboutSection: React.FC<AboutSectionProps> = ({ headerLogoRef }) => {
  const logoAnchorRef = useRef<HTMLDivElement | null>(null);
  const movingLogoRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    let rafId = 0;
    let displayProgress = 0;
    let isAnimating = false;

    const computeTargetProgress = (): number => {
      const anchorEl = logoAnchorRef.current;
      const headerEl = headerLogoRef?.current;
      if (!anchorEl || !headerEl || window.innerWidth >= 768) {
        return 0;
      }

      const anchorRect = anchorEl.getBoundingClientRect();
      const headerRect = headerEl.getBoundingClientRect();

      const maxScrollY = Math.max(
        0,
        document.documentElement.scrollHeight - window.innerHeight
      );
      const remainingScroll = Math.max(0, maxScrollY - window.scrollY);

      // The highest viewport Y that the footer logo anchor can reach at maximum bottom scroll
      const minPossibleAnchorTop = anchorRect.top - remainingScroll;

      // Finish 100% convergence well before max scroll stops (at least 60px before bottom or 90px below header)
      const endTop = Math.max(headerRect.bottom + 90, minPossibleAnchorTop + 60);
      const startTop = endTop + 170;

      const raw = (startTop - anchorRect.top) / Math.max(startTop - endTop, 1);
      return Math.max(0, Math.min(1, raw));
    };

    const renderFrame = () => {
      const anchorEl = logoAnchorRef.current;
      const movingEl = movingLogoRef.current;
      const headerEl = headerLogoRef?.current;

      if (!anchorEl || !movingEl) {
        isAnimating = false;
        return;
      }

      if (window.innerWidth >= 768 || !headerEl) {
        displayProgress = 0;
        movingEl.style.transform = 'translate3d(0px, 0px, 0px) scale(1)';
        movingEl.style.opacity = '1';
        isAnimating = false;
        return;
      }

      const target = computeTargetProgress();

      // Smooth 60fps damped interpolation for fluid scroll response
      displayProgress += (target - displayProgress) * 0.22;
      if (Math.abs(target - displayProgress) < 0.001) {
        displayProgress = target;
      }

      const p = displayProgress;

      // Stage 1 (0 -> 0.84): Glide 100% of the way onto the exact center & scale of the header logo at full clarity
      const posT = Math.min(1, p / 0.84);
      const posEased = posT * posT * (3 - 2 * posT);

      // Stage 2 (0.82 -> 1.0): Once locked onto the exact header logo coordinates, dissolve cleanly so zero offset ghost ever appears
      const fadeT = Math.max(0, Math.min(1, (p - 0.82) / 0.18));
      const fadeEased = fadeT * fadeT * (3 - 2 * fadeT);

      const anchorRect = anchorEl.getBoundingClientRect();
      const headerRect = headerEl.getBoundingClientRect();

      const anchorCenterX = anchorRect.left + anchorRect.width / 2;
      const anchorCenterY = anchorRect.top + anchorRect.height / 2;
      const headerCenterX = headerRect.left + headerRect.width / 2;
      const headerCenterY = headerRect.top + headerRect.height / 2;

      const dx = (headerCenterX - anchorCenterX) * posEased;
      const dy = (headerCenterY - anchorCenterY) * posEased;
      const targetScale = headerRect.width / Math.max(anchorRect.width, 1);
      const scale = 1 + (targetScale - 1) * posEased;
      const movingOpacity = 1 - fadeEased;

      movingEl.style.transform = `translate3d(${dx.toFixed(2)}px, ${dy.toFixed(2)}px, 0px) scale(${scale.toFixed(4)})`;
      movingEl.style.opacity = `${movingOpacity.toFixed(3)}`;

      if (Math.abs(target - displayProgress) > 0.001) {
        rafId = requestAnimationFrame(renderFrame);
      } else {
        isAnimating = false;
      }
    };

    const triggerUpdate = () => {
      if (!isAnimating) {
        isAnimating = true;
        cancelAnimationFrame(rafId);
        rafId = requestAnimationFrame(renderFrame);
      }
    };

    displayProgress = computeTargetProgress();
    triggerUpdate();

    window.addEventListener('scroll', triggerUpdate, { passive: true });
    window.addEventListener('resize', triggerUpdate, { passive: true });

    return () => {
      cancelAnimationFrame(rafId);
      window.removeEventListener('scroll', triggerUpdate);
      window.removeEventListener('resize', triggerUpdate);
    };
  }, [headerLogoRef]);

  return (
    <section
      id="about"
      className="max-w-[1400px] mx-auto px-5 sm:px-8 py-20 sm:py-24"
    >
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
          <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-[#8E929F]">
            <a
              href="https://durbin.cc"
              target="_blank"
              rel="noopener noreferrer"
              className="text-[#F5F5F7] hover:underline underline-offset-4 transition-colors"
            >
              Astrophotographer at Durbin
            </a>
            <span aria-hidden="true">·</span>
            <span>Dhaka, Bangladesh</span>
          </div>

          <div className="flex items-center gap-5 pt-2 text-xs font-medium text-[#F5F5F7]">
            <a
              href="https://durbin.cc"
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1 hover:underline underline-offset-4 transition-colors whitespace-nowrap shrink-0"
            >
              <span>Durbin</span>
              <ArrowUpRight className="w-3.5 h-3.5 text-[#8E929F]" />
            </a>

            <a
              href="https://www.linkedin.com/in/aimansheikh-"
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1 hover:underline underline-offset-4 transition-colors whitespace-nowrap shrink-0"
            >
              <span>LinkedIn</span>
              <ArrowUpRight className="w-3.5 h-3.5 text-[#8E929F]" />
            </a>

            <a
              href="https://github.com/aimansheikh"
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1 hover:underline underline-offset-4 transition-colors whitespace-nowrap shrink-0"
            >
              <span>GitHub</span>
              <ArrowUpRight className="w-3.5 h-3.5 text-[#8E929F]" />
            </a>
          </div>
        </div>

        {/* Right Column: Short, Humanized Introduction about Remote iTelescope Imaging from Dhaka */}
        <div className="lg:col-span-7">
          <div className="space-y-4 text-sm sm:text-base text-[#8E929F] leading-relaxed max-w-2xl">
            <p>
              Hey, I’m Aiman. I’m an Astrophotographer at{' '}
              <a
                href="https://durbin.cc"
                target="_blank"
                rel="noopener noreferrer"
                className="text-[#F5F5F7] hover:underline underline-offset-4 transition-colors"
              >
                Durbin
              </a>{' '}
              and spend my time working with software, Linux systems, and data pipelines. Because
              the city skies of Dhaka aren’t very friendly for deep sky astrophotography, I use
              remote observatories through <span className="text-[#F5F5F7]">iTelescope</span> to
              point telescopes under dark skies at the exact celestial objects I want to capture.
            </p>

            <p>
              I built this site as a simple, personal home for the deep space images I’ve imaged
              and processed, away from noisy social feeds.
            </p>
          </div>
        </div>
      </div>
    </section>
  );
};
