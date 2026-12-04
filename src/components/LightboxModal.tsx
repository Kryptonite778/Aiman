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
  const [fullImgLoaded, setFullImgLoaded] = useState<boolean>(false);
  const [swipeOffsetY, setSwipeOffsetY] = useState<number>(0);

  const backdropRef = useRef<HTMLDivElement | null>(null);
  const dragStartRef = useRef<{ x: number; y: number; panX: number; panY: number }>({
    x: 0,
    y: 0,
    panX: 0,
    panY: 0,
  });
  const dismissGestureRef = useRef<{
    active: boolean;
    pointerId: number;
    startX: number;
    startY: number;
    dy: number;
  }>({
    active: false,
    pointerId: -1,
    startX: 0,
    startY: 0,
    dy: 0,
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
    setFullImgLoaded(false);
    setSwipeOffsetY(0);
  }, [photo?.id]);

  // Watertight Mobile & Desktop Background Scroll Lock:
  // Locks document.body with position: fixed at the exact scroll offset and blocks native touchmove/wheel scroll bleed
  useEffect(() => {
    if (!photo) return;
    const savedScrollY = window.scrollY;
    const htmlEl = document.documentElement;
    const bodyEl = document.body;

    const prevHtmlScrollBehavior = htmlEl.style.scrollBehavior;
    const prevHtmlOverflow = htmlEl.style.overflow;
    const prevHtmlOverscroll = htmlEl.style.overscrollBehavior;
    const prevBodyOverflow = bodyEl.style.overflow;
    const prevBodyOverscroll = bodyEl.style.overscrollBehavior;
    const prevBodyPosition = bodyEl.style.position;
    const prevBodyTop = bodyEl.style.top;
    const prevBodyLeft = bodyEl.style.left;
    const prevBodyRight = bodyEl.style.right;
    const prevBodyWidth = bodyEl.style.width;

    htmlEl.style.overflow = 'hidden';
    htmlEl.style.overscrollBehavior = 'none';
    bodyEl.style.overflow = 'hidden';
    bodyEl.style.overscrollBehavior = 'none';
    bodyEl.style.position = 'fixed';
    bodyEl.style.top = `-${savedScrollY}px`;
    bodyEl.style.left = '0';
    bodyEl.style.right = '0';
    bodyEl.style.width = '100%';

    const preventBackgroundTouchScroll = (e: TouchEvent) => {
      if (e.cancelable) {
        e.preventDefault();
      }
    };

    const preventBackgroundWheelScroll = (e: WheelEvent) => {
      if (e.cancelable) {
        e.preventDefault();
      }
    };

    window.addEventListener('touchmove', preventBackgroundTouchScroll, {
      passive: false,
    });
    window.addEventListener('wheel', preventBackgroundWheelScroll, {
      passive: false,
    });

    return () => {
      window.removeEventListener('touchmove', preventBackgroundTouchScroll);
      window.removeEventListener('wheel', preventBackgroundWheelScroll);

      htmlEl.style.scrollBehavior = 'auto';
      htmlEl.style.overflow = prevHtmlOverflow;
      htmlEl.style.overscrollBehavior = prevHtmlOverscroll;
      bodyEl.style.overflow = prevBodyOverflow;
      bodyEl.style.overscrollBehavior = prevBodyOverscroll;
      bodyEl.style.position = prevBodyPosition;
      bodyEl.style.top = prevBodyTop;
      bodyEl.style.left = prevBodyLeft;
      bodyEl.style.right = prevBodyRight;
      bodyEl.style.width = prevBodyWidth;

      window.scrollTo(0, savedScrollY);
      requestAnimationFrame(() => {
        htmlEl.style.scrollBehavior = prevHtmlScrollBehavior;
      });
    };
  }, [photo]);

  // Defer preloading adjacent plates until the current high-res plate has finished loading so it never competes for bandwidth
  useEffect(() => {
    if (!photo || !fullImgLoaded || allPhotos.length === 0) return;
    const timer = window.setTimeout(() => {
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
    }, 250);
    return () => window.clearTimeout(timer);
  }, [photo, fullImgLoaded, allPhotos]);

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

  const isPhoneDevice = () =>
    typeof window !== 'undefined' &&
    (window.innerWidth <= 768 ||
      window.matchMedia('(pointer: coarse)').matches);

  // Unified Pointer Handler:
  // • When zoomed in (zoomScale > 1): pans the zoomed image
  // • When unzoomed on phone (zoomScale === 1): scrolling/swiping vertically moves the picture and dismisses back to the home page
  // • Never captures pointer on unzoomed taps so tapping the description sentence or image always fires its own click handler!
  const handleStagePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if (
      e.target instanceof Element &&
      e.target.closest('button, a, [role="button"], [data-lightbox-desc="true"]')
    ) {
      return;
    }

    didDragMoveRef.current = false;

    if (isZoomed) {
      e.preventDefault();
      try {
        e.currentTarget.setPointerCapture(e.pointerId);
      } catch {
        // ignore
      }
      setIsDragging(true);
      dragStartRef.current = {
        x: e.clientX,
        y: e.clientY,
        panX: pan.x,
        panY: pan.y,
      };
      return;
    }

    // Unzoomed vertical scroll/slide dismiss is only active on phone
    if (!isPhoneDevice()) return;

    dismissGestureRef.current = {
      active: true,
      pointerId: e.pointerId,
      startX: e.clientX,
      startY: e.clientY,
      dy: 0,
    };
  };

  const handleStagePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (isZoomed) {
      if (!isDragging) return;
      const dx = e.clientX - dragStartRef.current.x;
      const dy = e.clientY - dragStartRef.current.y;
      if (Math.abs(dx) > 4 || Math.abs(dy) > 4) {
        didDragMoveRef.current = true;
      }
      setPan({
        x: dragStartRef.current.panX + dx,
        y: dragStartRef.current.panY + dy,
      });
      return;
    }

    const g = dismissGestureRef.current;
    if (!g.active || (g.pointerId >= 0 && e.pointerId !== g.pointerId)) return;

    const dx = e.clientX - g.startX;
    const dy = e.clientY - g.startY;

    // Only engage vertical scroll-dismiss once the user clearly scrolls vertically (> 10px)
    if (Math.abs(dy) > 10 && Math.abs(dy) > Math.abs(dx) * 1.1) {
      didDragMoveRef.current = true;
      g.dy = dy;
      setSwipeOffsetY(dy * 0.78);
    }
  };

  const handleStagePointerUp = (e: React.PointerEvent<HTMLDivElement>) => {
    if (isZoomed) {
      if (isDragging) {
        try {
          e.currentTarget.releasePointerCapture(e.pointerId);
        } catch {
          // ignore
        }
        setIsDragging(false);
      }
      return;
    }

    const g = dismissGestureRef.current;
    if (!g.active) return;
    const dy = g.dy;
    g.active = false;
    g.pointerId = -1;
    g.dy = 0;

    // On phone, if user scrolled/swiped vertically by > 42px, dismiss and return to home page
    if (isPhoneDevice() && Math.abs(dy) > 42) {
      setSwipeOffsetY(0);
      onClose();
      return;
    }
    setSwipeOffsetY(0);
  };

  const handleImageClick = (e: React.MouseEvent<HTMLDivElement>) => {
    e.stopPropagation();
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

  const handleBackdropClick = (e: React.MouseEvent<HTMLDivElement>) => {
    if (didDragMoveRef.current) {
      didDragMoveRef.current = false;
      return;
    }
    // Only close if the user clicked the dark backdrop outside the image card and description
    if (
      e.target instanceof Element &&
      e.target.closest('[data-lightbox-card="true"], [data-lightbox-desc="true"], button, a')
    ) {
      return;
    }
    onClose();
  };

  const thumbSrc = photo ? photo.thumbnailUrl || photo.imageUrl : '';
  const backdropFade = Math.max(0.45, 1 - Math.abs(swipeOffsetY) / 360);

  return (
    <AnimatePresence>
      {photo && (
        <motion.div
          ref={backdropRef}
          key="lightbox-backdrop"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.16, ease: [0.16, 1, 0.3, 1] }}
          onClick={handleBackdropClick}
          onPointerDown={handleStagePointerDown}
          onPointerMove={handleStagePointerMove}
          onPointerUp={handleStagePointerUp}
          onPointerCancel={handleStagePointerUp}
          style={{
            backgroundColor: `rgba(6, 6, 8, ${(0.96 * backdropFade).toFixed(2)})`,
          }}
          className="fixed inset-0 z-50 flex flex-col justify-between p-3 sm:p-7 select-none overflow-hidden overscroll-none touch-none"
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

          {/* Center: Fullscreen Image Stage with Instant Progressive Thumbnail-to-Full Display & Vertical Slide-Down to Return */}
          <div className="relative flex-1 flex items-center justify-center my-2 overflow-hidden max-w-[1440px] w-full mx-auto">
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                onPrev();
              }}
              className="absolute left-1.5 sm:left-4 z-30 p-2 sm:p-2.5 rounded-full bg-[#0B0C10]/85 border border-white/15 text-[#8E929F] hover:text-[#F5F5F7] hover:border-white/30 transition-colors cursor-pointer"
              aria-label="Previous image"
            >
              <ChevronLeft className="w-4 h-4 sm:w-5 sm:h-5" />
            </button>

            <div
              key={photo.id}
              data-lightbox-card="true"
              onClick={handleImageClick}
              style={{
                transform:
                  swipeOffsetY !== 0
                    ? `translate3d(0px, ${swipeOffsetY.toFixed(1)}px, 0) scale(${Math.max(
                        0.88,
                        1 - Math.abs(swipeOffsetY) / 750
                      ).toFixed(3)})`
                    : undefined,
              }}
              className={`relative max-h-[84vh] max-w-full flex items-center justify-center overflow-hidden rounded-xl sm:rounded-2xl border border-white/[0.08] bg-[#08080B] transform-gpu touch-none ${
                swipeOffsetY === 0 ? 'transition-transform duration-150 ease-out' : ''
              } ${
                isZoomed
                  ? isDragging
                    ? 'cursor-grabbing'
                    : 'cursor-grab'
                  : 'cursor-pointer'
              }`}
            >
              {!imgError ? (
                <div
                  style={{
                    transform: `translate3d(${pan.x}px, ${pan.y}px, 0) scale(${zoomScale})`,
                  }}
                  className={`relative flex items-center justify-center max-h-[84vh] w-auto transform-gpu ${
                    isDragging ? 'transition-none' : 'transition-transform duration-200 ease-out'
                  }`}
                >
                  {/* Instant 0ms Cached Thumbnail Base Layer so preview opens immediately on mobile with zero blank delay */}
                  {thumbSrc && (
                    <img
                      src={thumbSrc}
                      alt={photo.title}
                      referrerPolicy="no-referrer"
                      decoding="sync"
                      draggable={false}
                      className={`max-h-[84vh] w-auto object-contain transform-gpu ${
                        fullImgLoaded ? 'opacity-0 pointer-events-none' : 'opacity-100'
                      }`}
                    />
                  )}

                  {/* High-Resolution Master Plate seamlessly layered on top once decoded */}
                  <img
                    src={photo.imageUrl}
                    alt={photo.title}
                    referrerPolicy="no-referrer"
                    decoding="async"
                    fetchPriority="high"
                    draggable={false}
                    onLoad={() => setFullImgLoaded(true)}
                    onError={() => setImgError(true)}
                    className={`${
                      thumbSrc ? 'absolute inset-0 w-full h-full' : 'max-h-[84vh] w-auto'
                    } object-contain transform-gpu transition-opacity duration-200 ${
                      fullImgLoaded ? 'opacity-100' : 'opacity-0'
                    }`}
                  />
                </div>
              ) : (
                <div className="w-[320px] sm:w-[480px] h-[240px] sm:h-[320px] rounded-xl bg-[#0D0E14] border border-white/10 flex flex-col items-center justify-center p-6 text-center">
                  <Sparkles className="w-6 h-6 text-white/40 mb-2" />
                  <p className="text-sm font-medium text-[#F5F5F7]">{photo.title}</p>
                </div>
              )}

              {/* Netflix-Style In-Front Lower Overlay: Tapping description expands full description; tapping image hides/shows overlay */}
              <div
                data-lightbox-desc="true"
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
                      isDescExpanded ? 'line-clamp-none' : 'line-clamp-1'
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
            </div>

            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                onNext();
              }}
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
                ? 'Tap description to expand · Tap image to hide text'
                : 'Tap image to show text'}
            </div>
          </div>
        </motion.div>
      )}
    </AnimatePresence>
  );
};
