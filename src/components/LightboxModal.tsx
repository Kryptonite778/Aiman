import React, { useEffect, useRef, useState } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import {
  ChevronLeft,
  ChevronRight,
  Sparkles,
  X,
  ZoomIn,
  ZoomOut,
} from 'lucide-react';
import { AstroPhoto } from '../data/astroPhotos';

interface LightboxModalProps {
  photo: AstroPhoto | null;
  allPhotos?: AstroPhoto[];
  onClose: () => void;
  onPrev: () => void;
  onNext: () => void;
  onToggleFavorite?: (id: string, e: React.MouseEvent) => void;
}

export const LightboxModal: React.FC<LightboxModalProps> = ({
  photo,
  allPhotos = [],
  onClose,
  onPrev,
  onNext,
}) => {
  const [zoomScale, setZoomScale] = useState<number>(1);
  const [isTextVisible, setIsTextVisible] = useState<boolean>(true);
  const [isDescExpanded, setIsDescExpanded] = useState<boolean>(false);
  const [pan, setPan] = useState<{ x: number; y: number }>({ x: 0, y: 0 });
  const [isDragging, setIsDragging] = useState<boolean>(false);
  const [imgError, setImgError] = useState<boolean>(false);

  const dragStartRef = useRef<{ x: number; y: number; panX: number; panY: number }>({
    x: 0,
    y: 0,
    panX: 0,
    panY: 0,
  });
  const didDragMoveRef = useRef<boolean>(false);

  const isZoomed = zoomScale > 1;

  useEffect(() => {
    setZoomScale(1);
    setPan({ x: 0, y: 0 });
    setIsDragging(false);
    setIsTextVisible(true);
    setIsDescExpanded(false);
    setImgError(false);
  }, [photo?.id]);

  // Preload adjacent fullscreen plates into browser memory for instant 0ms switching
  useEffect(() => {
    if (!photo || allPhotos.length === 0) return;
    const currentIdx = allPhotos.findIndex((p) => p.id === photo.id);
    const prevIdx = currentIdx <= 0 ? allPhotos.length - 1 : currentIdx - 1;
    const nextIdx = currentIdx >= allPhotos.length - 1 ? 0 : currentIdx + 1;

    const priorityUrls = [
      allPhotos[nextIdx]?.imageUrl,
      allPhotos[prevIdx]?.imageUrl,
    ].filter(Boolean);

    priorityUrls.forEach((url) => {
      const img = new Image();
      img.decoding = 'async';
      img.src = url;
    });
  }, [photo, allPhotos]);

  useEffect(() => {
    if (!photo) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
      if (e.key === 'ArrowLeft') onPrev();
      if (e.key === 'ArrowRight') onNext();
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [photo, onClose, onPrev, onNext]);

  const handleZoomIn = () => {
    setZoomScale((prev) => {
      const next = Math.min(prev + 0.75, 3.25);
      return next;
    });
  };

  const handleZoomOut = () => {
    setZoomScale((prev) => {
      const next = Math.max(prev - 0.75, 1);
      if (next === 1) {
        setPan({ x: 0, y: 0 });
      }
      return next;
    });
  };

  const handlePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    didDragMoveRef.current = false;
    if (!isZoomed) return;
    e.preventDefault();
    e.currentTarget.setPointerCapture(e.pointerId);
    setIsDragging(true);
    dragStartRef.current = {
      x: e.clientX,
      y: e.clientY,
      panX: pan.x,
      panY: pan.y,
    };
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!isZoomed || !isDragging) return;
    const dx = e.clientX - dragStartRef.current.x;
    const dy = e.clientY - dragStartRef.current.y;
    if (Math.abs(dx) > 4 || Math.abs(dy) > 4) {
      didDragMoveRef.current = true;
    }
    setPan({
      x: dragStartRef.current.panX + dx,
      y: dragStartRef.current.panY + dy,
    });
  };

  const handlePointerUp = (e: React.PointerEvent<HTMLDivElement>) => {
    if (isDragging) {
      try {
        e.currentTarget.releasePointerCapture(e.pointerId);
      } catch {
        // Ignore if pointer capture already released
      }
      setIsDragging(false);
    }
  };

  const handleImageClick = () => {
    // If the user was dragging while zoomed, don't toggle the text overlay on mouse release
    if (didDragMoveRef.current) {
      didDragMoveRef.current = false;
      return;
    }
    setIsTextVisible((prev) => !prev);
  };

  const handleTextOverlayClick = (e: React.MouseEvent<HTMLDivElement>) => {
    e.stopPropagation();
    setIsDescExpanded((prev) => !prev);
  };

  return (
    <AnimatePresence>
      {photo && (
        <motion.div
          key="lightbox-backdrop"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.18, ease: [0.16, 1, 0.3, 1] }}
          onClick={onClose}
          className="fixed inset-0 z-50 bg-[#060608]/96 flex flex-col justify-between p-3 sm:p-7 select-none overflow-hidden"
          role="dialog"
          aria-modal="true"
          aria-label={photo.title}
        >
          {/* Minimal Top Action Bar: Zoom In / Zoom Out + Close */}
          <div
            onClick={(e) => e.stopPropagation()}
            className="relative z-20 flex items-center justify-end gap-1.5 sm:gap-2 max-w-[1440px] w-full mx-auto"
          >
            {/* Dedicated Zoom In & Zoom Out Buttons */}
            <div className="inline-flex items-center rounded-full bg-[#111216] border border-white/10 p-0.5">
              <button
                type="button"
                onClick={handleZoomOut}
                disabled={zoomScale <= 1}
                className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-xs font-medium text-[#8E929F] hover:text-[#F5F5F7] disabled:opacity-35 disabled:pointer-events-none transition-colors cursor-pointer whitespace-nowrap"
                aria-label="Zoom out"
              >
                <ZoomOut className="w-3.5 h-3.5" />
                <span>Zoom Out</span>
              </button>

              <span className="text-[11px] font-mono-tabular text-white/45 px-1.5">
                {Math.round(zoomScale * 100)}%
              </span>

              <button
                type="button"
                onClick={handleZoomIn}
                disabled={zoomScale >= 3.25}
                className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-xs font-medium text-[#8E929F] hover:text-[#F5F5F7] disabled:opacity-35 disabled:pointer-events-none transition-colors cursor-pointer whitespace-nowrap"
                aria-label="Zoom in"
              >
                <ZoomIn className="w-3.5 h-3.5" />
                <span>Zoom</span>
              </button>
            </div>

            <button
              type="button"
              onClick={onClose}
              className="p-2 rounded-full bg-[#111216] border border-white/10 text-[#8E929F] hover:text-[#F5F5F7] hover:border-white/20 transition-colors cursor-pointer"
              aria-label="Close viewer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          {/* Center: Fullscreen Image Stage with Click-to-Hide Netflix-Style Overlay & Zoom-Only Dragging */}
          <div
            onClick={(e) => e.stopPropagation()}
            className="relative flex-1 flex items-center justify-center my-2 overflow-hidden max-w-[1440px] w-full mx-auto"
          >
            <button
              type="button"
              onClick={onPrev}
              className="absolute left-1.5 sm:left-4 z-30 p-2 sm:p-2.5 rounded-full bg-[#0B0C10]/85 border border-white/15 text-[#8E929F] hover:text-[#F5F5F7] hover:border-white/30 transition-colors cursor-pointer"
              aria-label="Previous image"
            >
              <ChevronLeft className="w-4 h-4 sm:w-5 sm:h-5" />
            </button>

            <AnimatePresence mode="popLayout" initial={false}>
              <motion.div
                key={photo.id}
                initial={{ opacity: 0, scale: 0.985 }}
                animate={{ opacity: 1, scale: 1 }}
                exit={{ opacity: 0, scale: 0.985 }}
                transition={{ duration: 0.22, ease: [0.22, 1, 0.36, 1] }}
                onPointerDown={handlePointerDown}
                onPointerMove={handlePointerMove}
                onPointerUp={handlePointerUp}
                onPointerCancel={handlePointerUp}
                onClick={handleImageClick}
                className={`relative max-h-[84vh] max-w-full flex items-center justify-center overflow-hidden rounded-xl sm:rounded-2xl border border-white/[0.08] bg-[#08080B] transform-gpu touch-none ${
                  isZoomed
                    ? isDragging
                      ? 'cursor-grabbing'
                      : 'cursor-grab'
                    : 'cursor-pointer'
                }`}
              >
                {!imgError ? (
                  <img
                    src={photo.imageUrl}
                    alt={photo.title}
                    referrerPolicy="no-referrer"
                    decoding="async"
                    draggable={false}
                    onError={() => setImgError(true)}
                    style={{
                      transform: `translate3d(${pan.x}px, ${pan.y}px, 0) scale(${zoomScale})`,
                    }}
                    className={`max-h-[84vh] w-auto object-contain transform-gpu ${
                      isDragging ? 'transition-none' : 'transition-transform duration-200 ease-out'
                    }`}
                  />
                ) : (
                  <div className="w-[320px] sm:w-[480px] h-[240px] sm:h-[320px] rounded-xl bg-[#0D0E14] border border-white/10 flex flex-col items-center justify-center p-6 text-center">
                    <Sparkles className="w-6 h-6 text-white/40 mb-2" />
                    <p className="text-sm font-medium text-[#F5F5F7]">{photo.title}</p>
                  </div>
                )}

                {/* Netflix-Style In-Front Lower Overlay: Clicking text expands full description; clicking image hides/shows overlay */}
                <div
                  onClick={handleTextOverlayClick}
                  className={`absolute inset-x-0 bottom-0 z-20 bg-gradient-to-t from-black/90 via-black/55 to-transparent pt-6 pb-2.5 px-3.5 sm:pt-14 sm:pb-6 sm:px-8 flex flex-col justify-end transition-all duration-300 ease-out cursor-pointer ${
                    isTextVisible && !isZoomed
                      ? 'translate-y-0 opacity-100'
                      : 'translate-y-full opacity-0 pointer-events-none'
                  }`}
                >
                  <div className="max-w-2xl">
                    <h2 className="text-sm sm:text-2xl md:text-3xl font-semibold tracking-tight text-white leading-tight mb-0.5 sm:mb-1.5 drop-shadow-sm">
                      {photo.title}
                    </h2>

                    <p
                      className={`text-[11px] sm:text-sm text-white/85 leading-snug sm:leading-relaxed mb-1 sm:mb-2 max-w-xl drop-shadow ${
                        isDescExpanded ? 'line-clamp-none' : 'line-clamp-1 sm:line-clamp-none'
                      }`}
                    >
                      {photo.story}
                    </p>

                    {/* Simple Device Line with no divider border */}
                    <p className="text-[10px] sm:text-xs text-white/70 font-normal">
                      <span className="text-white/90 font-medium">Device:</span>{' '}
                      {photo.optics.telescope}, {photo.location}
                    </p>
                  </div>
                </div>
              </motion.div>
            </AnimatePresence>

            <button
              type="button"
              onClick={onNext}
              className="absolute right-1.5 sm:right-4 z-30 p-2 sm:p-2.5 rounded-full bg-[#0B0C10]/85 border border-white/15 text-[#8E929F] hover:text-[#F5F5F7] hover:border-white/30 transition-colors cursor-pointer"
              aria-label="Next image"
            >
              <ChevronRight className="w-4 h-4 sm:w-5 sm:h-5" />
            </button>
          </div>

          {/* Bottom Whisper-Quiet Coordinates & Interaction Hint Bar */}
          <div
            onClick={(e) => e.stopPropagation()}
            className="relative z-20 flex flex-wrap items-center justify-between gap-2 max-w-[1440px] w-full mx-auto text-[10px] sm:text-[11px] text-[#6E7280] font-mono-tabular"
          >
            <div>
              RA {photo.coordinates.ra} · DEC {photo.coordinates.dec}
            </div>
            <div>
              {isZoomed
                ? 'Hold and drag image to pan'
                : isTextVisible
                ? 'Click image to hide text'
                : 'Click image to show text'}
            </div>
          </div>
        </motion.div>
      )}
    </AnimatePresence>
  );
};
