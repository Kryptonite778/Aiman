import React from 'react';
import { ArrowUpRight } from 'lucide-react';
import { AimanLogo } from './AimanLogo';

export const AboutSection: React.FC = () => {
  return (
    <section
      id="about"
      className="max-w-[1400px] mx-auto px-5 sm:px-8 py-20 sm:py-24"
    >
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-16 items-start">
        {/* Left Column: Name Logo, Identity & Direct Links */}
        <div className="lg:col-span-5 space-y-4">
          <AimanLogo className="h-16 sm:h-20" />

          {/* Clean unboxed role metadata with typographic separators (Zero Pills) */}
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
              the city skies of Dhaka aren’t very friendly for deep-sky astrophotography, I use
              remote observatories through <span className="text-[#F5F5F7]">iTelescope</span> to
              point telescopes under dark skies at the exact celestial objects I want to capture.
            </p>

            <p>
              I built this site as a simple, personal home for the deep-space images I’ve imaged
              and processed—away from noisy social feeds. For me, the magic lies in choosing a
              distant target thousands of light-years away, collecting the raw telescope frames
              remotely, and carefully calibrating and processing that raw sensor data to reveal
              what’s hidden in the dark.
            </p>
          </div>
        </div>
      </div>
    </section>
  );
};
