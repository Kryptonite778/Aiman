import React, { useState } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { Sparkles } from 'lucide-react';
import { AstroCategory, AstroPhoto } from '../data/astroPhotos';

export type FilterTab = 'ALL' | AstroCategory | 'FAVORITES' | 'MY_UPLOADS';

interface PhotoStreamProps {
  photos: AstroPhoto[];
  onSelectPhoto: (photo: AstroPhoto) => void;
}

const GalleryTile: React.FC<{
  photo: AstroPhoto;
  onSelect: (photo: AstroPhoto) => void;
}> = ({ photo, onSelect }) => {
  const [hasError, setHasError] = useState(false);

  const aspectClass =
    photo.aspectRatio === '3:4'
      ? 'aspect-[3/4] sm:row-span-2'
      : photo.aspectRatio === '1:1'
      ? 'aspect-square'
      : photo.aspectRatio === '16:9'
      ? 'aspect-[16/10]'
      : 'aspect-[4/3]';

  return (
    <motion.div
      layout
      initial={{ opacity: 0, y: 12 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, scale: 0.97 }}
      transition={{ duration: 0.3, ease: [0.16, 1, 0.3, 1] }}
      onClick={() => onSelect(photo)}
      className={`group relative w-full h-full rounded-xl overflow-hidden bg-[#0B0B0F] border border-white/[0.06] cursor-pointer ${aspectClass}`}
    >
      {!hasError ? (
        <img
          src={photo.thumbnailUrl || photo.imageUrl}
          alt={photo.title}
          referrerPolicy="no-referrer"
          decoding="async"
          onError={() => setHasError(true)}
          loading="lazy"
          className="w-full h-full object-cover transition-transform duration-700 ease-out group-hover:scale-[1.03]"
        />
      ) : (
        <div className="w-full h-full flex items-center justify-center bg-[#0D0E14]">
          <Sparkles className="w-6 h-6 text-white/30" />
        </div>
      )}

      {/* Hover-only title reveal — zero text visible otherwise */}
      <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-black/80 via-black/15 to-transparent opacity-0 group-hover:opacity-100 transition-opacity duration-300 flex items-end p-5">
        <span className="text-sm font-medium tracking-tight text-[#F5F5F7] translate-y-1.5 group-hover:translate-y-0 transition-transform duration-300">
          {photo.title}
        </span>
      </div>
    </motion.div>
  );
};

export const PhotoStream: React.FC<PhotoStreamProps> = ({ photos, onSelectPhoto }) => {
  return (
    <section id="photostream" className="max-w-[1400px] mx-auto px-5 sm:px-8 py-16 sm:py-24">
      <div className="max-w-2xl mb-10 sm:mb-14">
        <h2
          className="text-2xl sm:text-3xl md:text-4xl font-medium tracking-[-0.025em] text-[#F5F5F7] leading-[1.15] mb-3.5"
          style={{ textWrap: 'balance' }}
        >
          Selected deep-sky plates.
        </h2>
        <p className="text-sm sm:text-base text-[#8E929F] font-normal leading-relaxed">
          Long-exposure integrations of emission nebulae, spiral galaxies, and interstellar dust
          fields captured across dark-sky observatories. Hover any frame to reveal its designation,
          or select to inspect in full resolution.
        </p>
      </div>

      <motion.div
        layout
        className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4 sm:gap-5 auto-rows-auto"
      >
        <AnimatePresence mode="popLayout">
          {photos.map((photo) => (
            <GalleryTile key={photo.id} photo={photo} onSelect={onSelectPhoto} />
          ))}
        </AnimatePresence>
      </motion.div>
    </section>
  );
};
