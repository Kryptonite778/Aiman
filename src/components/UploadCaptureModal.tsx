import React, { useState } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { Upload, X } from 'lucide-react';
import { AstroCategory, AstroPhoto } from '../data/astroPhotos';
import { BLUEPRINT_CONSTRAINTS } from '../firebase';

interface UploadCaptureModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSavePhoto: (photo: AstroPhoto) => Promise<void> | void;
}

export const UploadCaptureModal: React.FC<UploadCaptureModalProps> = ({
  isOpen,
  onClose,
  onSavePhoto,
}) => {
  const [title, setTitle] = useState('');
  const [catalogId, setCatalogId] = useState('');
  const [constellation, setConstellation] = useState('');
  const [category, setCategory] = useState<AstroCategory>('Nebulae');
  const [story, setStory] = useState('');
  const [imageUrl, setImageUrl] = useState(
    '/assets/aistudio/full/NGC_1976_416b4064_full.jpg'
  );
  const [thumbnailUrl, setThumbnailUrl] = useState(
    '/assets/aistudio/thumbs/NGC_1976_416b4064_thumb.jpg'
  );
  const [previewName, setPreviewName] = useState<string>('');
  const [telescope, setTelescope] = useState('');
  const [location, setLocation] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);

  const derivePresetThumbnail = (url: string): string => {
    if (url.startsWith('/assets/aistudio/full/')) {
      return url.replace('/assets/aistudio/full/', '/assets/aistudio/thumbs/').replace('_full.jpg', '_thumb.jpg');
    }
    if (url.startsWith('/assets/aistudio/') && !url.includes('/thumbs/')) {
      const filename = url.replace('/assets/aistudio/', '').replace(/\.[^/.]+$/, '');
      return `/assets/aistudio/thumbs/${filename}_thumb.jpg`;
    }
    return url;
  };

  const renderDownscaledDataUrl = (
    img: HTMLImageElement,
    maxDim: number,
    initialQuality: number,
    maxBytes: number
  ): string => {
    const scale = Math.min(1, maxDim / Math.max(img.width, img.height, 1));
    const canvas = document.createElement('canvas');
    canvas.width = Math.max(1, Math.round(img.width * scale));
    canvas.height = Math.max(1, Math.round(img.height * scale));
    const ctx = canvas.getContext('2d');
    if (!ctx) return '';
    ctx.imageSmoothingEnabled = true;
    ctx.imageSmoothingQuality = 'high';
    ctx.drawImage(img, 0, 0, canvas.width, canvas.height);

    let quality = initialQuality;
    let result = canvas.toDataURL('image/jpeg', quality);
    while (result.length > maxBytes && quality > 0.35) {
      quality -= 0.1;
      result = canvas.toDataURL('image/jpeg', quality);
    }
    return result.slice(0, maxBytes);
  };

  const handleFileUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setPreviewName(file.name);
    if (!title) {
      setTitle(
        file.name
          .replace(/\.[^/.]+$/, '')
          .replace(/[-_]/g, ' ')
          .slice(0, BLUEPRINT_CONSTRAINTS.TITLE_MAX_LEN)
      );
    }
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        const rawDataUrl = reader.result;
        const img = new Image();
        img.onload = () => {
          const fullUrl = renderDownscaledDataUrl(
            img,
            1600,
            0.82,
            BLUEPRINT_CONSTRAINTS.IMAGE_URL_MAX_LEN - 1000
          );
          const thumbUrl = renderDownscaledDataUrl(
            img,
            680,
            0.74,
            BLUEPRINT_CONSTRAINTS.THUMBNAIL_URL_MAX_LEN - 1000
          );
          setImageUrl(fullUrl || rawDataUrl.slice(0, BLUEPRINT_CONSTRAINTS.IMAGE_URL_MAX_LEN));
          setThumbnailUrl(
            thumbUrl || fullUrl.slice(0, BLUEPRINT_CONSTRAINTS.THUMBNAIL_URL_MAX_LEN)
          );
        };
        img.src = rawDataUrl;
      }
    };
    reader.readAsDataURL(file);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (isSubmitting) return;
    setIsSubmitting(true);

    try {
      const today = new Date().toISOString().slice(0, 10);
      const finalFullUrl = (
        imageUrl.trim() || '/assets/aistudio/full/NGC_1976_416b4064_full.jpg'
      ).slice(0, BLUEPRINT_CONSTRAINTS.IMAGE_URL_MAX_LEN);
      const finalThumbUrl = (
        thumbnailUrl.trim() || derivePresetThumbnail(finalFullUrl)
      ).slice(0, BLUEPRINT_CONSTRAINTS.THUMBNAIL_URL_MAX_LEN);

      const newPhoto: AstroPhoto = {
        id: `capture-${Date.now()}`,
        catalogId: (catalogId.trim() || 'Deep Sky').slice(
          0,
          BLUEPRINT_CONSTRAINTS.CATALOG_ID_MAX_LEN
        ),
        title: (title.trim() || 'Untitled Capture').slice(
          0,
          BLUEPRINT_CONSTRAINTS.TITLE_MAX_LEN
        ),
        constellation: (constellation.trim() || 'Cygnus').slice(
          0,
          BLUEPRINT_CONSTRAINTS.CONSTELLATION_MAX_LEN
        ),
        category,
        palette: 'LRGB Broadband',
        imageUrl: finalFullUrl,
        thumbnailUrl: finalThumbUrl,
        aspectRatio: '16:9',
        featuredSpan: 'standard',
        captureDate: today.slice(0, BLUEPRINT_CONSTRAINTS.CAPTURE_DATE_MAX_LEN),
        location: (location.trim() || 'Remote Observatory (iTelescope)').slice(
          0,
          BLUEPRINT_CONSTRAINTS.LOCATION_MAX_LEN
        ),
        bortleClass: 'Bortle 1',
        coordinates: {
          ra: '00h 00m',
          dec: '+00° 00′',
        },
        distanceLightYears: '2,500 ly',
        optics: {
          telescope: (telescope.trim() || 'iTelescope T14 — Takahashi FSQ-106ED').slice(
            0,
            BLUEPRINT_CONSTRAINTS.TELESCOPE_MAX_LEN
          ),
          camera: 'Cooled Astro CMOS',
          mount: 'Paramount ME',
          focalLength: '530mm',
          aperture: 'f/5.0',
          isoOrGain: 'Gain 100',
          integrationTime: 'LRGB Integration',
          subExposures: 'L · R · G · B',
        },
        story: (
          story.trim() ||
          'Deep-sky astronomical exposure captured under dark observatory skies.'
        ).slice(0, BLUEPRINT_CONSTRAINTS.STORY_MAX_LEN),
        views: 1,
        favorites: 1,
        isFavorited: true,
        isUserUploaded: true,
      };

      await onSavePhoto(newPhoto);
      setTitle('');
      setCatalogId('');
      setConstellation('');
      setStory('');
      setPreviewName('');
      onClose();
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <AnimatePresence>
      {isOpen && (
        <motion.div
          key="upload-modal-backdrop"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          onClick={onClose}
          className="fixed inset-0 z-50 bg-[#060608]/90 flex items-center justify-center p-4 overflow-y-auto"
          role="dialog"
          aria-modal="true"
          aria-label="Add Capture"
        >
          <motion.div
            initial={{ opacity: 0, scale: 0.97, y: 8 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.97, y: 8 }}
            transition={{ duration: 0.2, ease: [0.16, 1, 0.3, 1] }}
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-lg rounded-2xl bg-[#0B0B0F] border border-white/10 shadow-2xl overflow-hidden"
          >
            {/* Minimal Header */}
            <div className="flex items-center justify-between px-6 py-4 border-b border-white/[0.06]">
              <h2 className="text-sm font-medium text-[#F5F5F7]">Add Capture (Owner Only)</h2>
              <button
                type="button"
                onClick={onClose}
                className="p-1.5 rounded-full text-[#8E929F] hover:text-[#F5F5F7] transition-colors cursor-pointer"
                aria-label="Close modal"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleSubmit} className="p-6 space-y-4">
              {/* Image Preview & Upload */}
              <div className="space-y-3">
                <div className="aspect-[16/10] w-full rounded-xl overflow-hidden bg-[#060608] border border-white/[0.07]">
                  <img
                    src={thumbnailUrl || imageUrl}
                    alt="Capture preview"
                    referrerPolicy="no-referrer"
                    className="w-full h-full object-cover"
                  />
                </div>

                <div className="flex items-center justify-between gap-3">
                  <label className="inline-flex items-center gap-2 px-4 py-2 rounded-full bg-[#14151B] border border-white/10 hover:border-white/25 text-xs font-medium text-[#F5F5F7] cursor-pointer transition-colors">
                    <Upload className="w-3.5 h-3.5" />
                    <span className="truncate max-w-[180px]">
                      {previewName ? previewName : 'Upload Image File'}
                    </span>
                    <input
                      type="file"
                      accept="image/*"
                      onChange={handleFileUpload}
                      className="hidden"
                    />
                  </label>
                </div>
              </div>

              {/* Clean Minimal Fields */}
              <div>
                <label className="block text-xs text-[#8E929F] mb-1.5">Object Name</label>
                <input
                  type="text"
                  required
                  maxLength={BLUEPRINT_CONSTRAINTS.TITLE_MAX_LEN}
                  placeholder="e.g. Triangulum Galaxy"
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  className="w-full px-3.5 py-2 text-xs bg-[#111216] border border-white/10 rounded-xl text-[#F5F5F7] placeholder-[#555866] focus:border-white/30 outline-none"
                />
              </div>

              <div>
                <label className="block text-xs text-[#8E929F] mb-1.5">Short Description</label>
                <textarea
                  rows={2}
                  maxLength={BLUEPRINT_CONSTRAINTS.STORY_MAX_LEN}
                  placeholder="Short description of the astronomical object shown in fullscreen..."
                  value={story}
                  onChange={(e) => setStory(e.target.value)}
                  className="w-full px-3.5 py-2 text-xs bg-[#111216] border border-white/10 rounded-xl text-[#F5F5F7] placeholder-[#555866] focus:border-white/30 outline-none resize-none"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs text-[#8E929F] mb-1.5">Category</label>
                  <select
                    value={category}
                    onChange={(e) => setCategory(e.target.value as AstroCategory)}
                    className="w-full px-3.5 py-2 text-xs bg-[#111216] border border-white/10 rounded-xl text-[#F5F5F7] focus:border-white/30 outline-none"
                  >
                    <option value="Nebulae">Nebulae</option>
                    <option value="Galaxies">Galaxies</option>
                    <option value="Clusters">Clusters</option>
                    <option value="Nightscapes">Nightscapes</option>
                  </select>
                </div>

                <div>
                  <label className="block text-xs text-[#8E929F] mb-1.5">Catalog ID</label>
                  <input
                    type="text"
                    maxLength={BLUEPRINT_CONSTRAINTS.CATALOG_ID_MAX_LEN}
                    placeholder="e.g. M33 · NGC 598"
                    value={catalogId}
                    onChange={(e) => setCatalogId(e.target.value)}
                    className="w-full px-3.5 py-2 text-xs bg-[#111216] border border-white/10 rounded-xl text-[#F5F5F7] placeholder-[#555866] focus:border-white/30 outline-none"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs text-[#8E929F] mb-1.5">
                    iTelescope / Telescope
                  </label>
                  <input
                    type="text"
                    maxLength={BLUEPRINT_CONSTRAINTS.TELESCOPE_MAX_LEN}
                    placeholder="e.g. iTelescope T14 — Takahashi FSQ-106ED"
                    value={telescope}
                    onChange={(e) => setTelescope(e.target.value)}
                    className="w-full px-3.5 py-2 text-xs bg-[#111216] border border-white/10 rounded-xl text-[#F5F5F7] placeholder-[#555866] focus:border-white/30 outline-none"
                  />
                </div>

                <div>
                  <label className="block text-xs text-[#8E929F] mb-1.5">
                    Observatory Location
                  </label>
                  <input
                    type="text"
                    maxLength={BLUEPRINT_CONSTRAINTS.LOCATION_MAX_LEN}
                    placeholder="e.g. Mayhill, New Mexico (iTelescope)"
                    value={location}
                    onChange={(e) => {
                      setLocation(e.target.value);
                      if (!constellation) setConstellation(e.target.value);
                    }}
                    className="w-full px-3.5 py-2 text-xs bg-[#111216] border border-white/10 rounded-xl text-[#F5F5F7] placeholder-[#555866] focus:border-white/30 outline-none"
                  />
                </div>
              </div>

              <div className="flex items-center justify-end gap-2.5 pt-3 border-t border-white/[0.06]">
                <button
                  type="button"
                  onClick={onClose}
                  className="px-4 py-2 text-xs font-medium rounded-full bg-[#14151B] text-[#8E929F] hover:text-[#F5F5F7] cursor-pointer whitespace-nowrap shrink-0"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={isSubmitting}
                  className="px-5 py-2 text-xs font-medium rounded-full bg-[#F5F5F7] text-[#060608] hover:bg-white disabled:opacity-50 cursor-pointer whitespace-nowrap shrink-0"
                >
                  {isSubmitting ? 'Saving...' : 'Save Image'}
                </button>
              </div>
            </form>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
};
