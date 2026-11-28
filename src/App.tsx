/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useEffect, useMemo, useState } from 'react';
import { onAuthStateChanged, signInWithPopup, signOut, User } from 'firebase/auth';
import {
  collection,
  doc,
  onSnapshot,
  query,
  serverTimestamp,
  setDoc,
  where,
} from 'firebase/firestore';
import { Lock, LogOut } from 'lucide-react';
import { AstroCategory, AstroPhoto, INITIAL_ASTRO_PHOTOS } from './data/astroPhotos';
import { CosmicHeroCanvas } from './components/CosmicHeroCanvas';
import { FilterTab, PhotoStream } from './components/PhotoStream';
import { LightboxModal } from './components/LightboxModal';
import { UploadCaptureModal } from './components/UploadCaptureModal';
import { AimanLogo } from './components/AimanLogo';
import { AboutSection } from './components/AboutSection';
import { CosmicStarfieldBackground } from './components/CosmicStarfieldBackground';
import {
  auth,
  BLUEPRINT_CONSTRAINTS,
  db,
  googleProvider,
  handleFirestoreError,
  OperationType,
  OWNER_EMAIL,
} from './firebase';

export default function App() {
  const [cloudCaptures, setCloudCaptures] = useState<AstroPhoto[]>([]);
  const [currentUser, setCurrentUser] = useState<User | null>(null);
  const [authNotice, setAuthNotice] = useState<string | null>(null);

  const [activeFilter, setActiveFilter] = useState<FilterTab>('ALL');
  const [selectedPhotoId, setSelectedPhotoId] = useState<string | null>(null);
  const [isUploadOpen, setIsUploadOpen] = useState<boolean>(false);

  const isOwner = useMemo(() => {
    return Boolean(
      currentUser &&
        currentUser.emailVerified &&
        currentUser.email?.toLowerCase() === OWNER_EMAIL.toLowerCase()
    );
  }, [currentUser]);

  // Listen to Firebase Auth state and reject non-owner accounts from upload privileges
  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, async (user) => {
      if (user && user.email?.toLowerCase() !== OWNER_EMAIL.toLowerCase()) {
        setAuthNotice('Upload access is restricted exclusively to Aiman Sheikh.');
        await signOut(auth);
        setCurrentUser(null);
        setIsUploadOpen(false);
        return;
      }
      setCurrentUser(user);
    });
    return () => unsubscribe();
  }, []);

  // Automatically clear temporary auth notice
  useEffect(() => {
    if (!authNotice) return;
    const timer = window.setTimeout(() => setAuthNotice(null), 4500);
    return () => window.clearTimeout(timer);
  }, [authNotice]);

  // Subscribe to public owner-uploaded captures stored in Firestore
  useEffect(() => {
    const capturesPath = 'captures';
    const publicCapturesQuery = query(
      collection(db, capturesPath),
      where('isPublic', '==', true)
    );

    const unsubscribe = onSnapshot(
      publicCapturesQuery,
      (snapshot) => {
        const docs: AstroPhoto[] = [];
        snapshot.forEach((docSnap) => {
          const data = docSnap.data();
          docs.push({
            id: String(data.id || docSnap.id),
            catalogId: String(data.catalogId || 'Deep Sky'),
            title: String(data.title || 'Untitled Capture'),
            constellation: String(data.constellation || 'Cygnus'),
            category: (data.category as AstroCategory) || 'Nebulae',
            palette: 'LRGB Broadband',
            imageUrl: String(data.imageUrl || ''),
            thumbnailUrl: String(data.thumbnailUrl || data.imageUrl || ''),
            aspectRatio: '16:9',
            featuredSpan: 'standard',
            captureDate: String(data.captureDate || '2026'),
            location: String(data.location || 'Remote Observatory (iTelescope)'),
            bortleClass: 'Bortle 1',
            coordinates: {
              ra: '00h 00m',
              dec: '+00° 00′',
            },
            distanceLightYears: '2,500 ly',
            optics: {
              telescope: String(data.telescope || 'iTelescope Astrograph'),
              camera: 'Cooled Astro Sensor',
              mount: 'Paramount ME',
              focalLength: '530mm',
              aperture: 'f/5.0',
              isoOrGain: 'Gain 100',
              integrationTime: 'Deep Integration',
              subExposures: 'L · R · G · B',
            },
            story: String(data.story || ''),
            views: 1,
            favorites: 1,
            isFavorited: true,
            isUserUploaded: true,
          });
        });
        setCloudCaptures(docs);
      },
      (error) => {
        handleFirestoreError(error, OperationType.LIST, capturesPath);
      }
    );

    return () => unsubscribe();
  }, []);

  const photos = useMemo(() => {
    return [...cloudCaptures, ...INITIAL_ASTRO_PHOTOS];
  }, [cloudCaptures]);

  // Background pre-decode of full-resolution display plates so opening or switching photos is instant
  useEffect(() => {
    const timer = window.setTimeout(() => {
      photos.forEach((p) => {
        const img = new Image();
        img.decoding = 'async';
        img.src = p.imageUrl;
      });
    }, 600);
    return () => window.clearTimeout(timer);
  }, [photos]);

  const filteredPhotos = useMemo(() => {
    return photos.filter((photo) => {
      if (activeFilter === 'FAVORITES' && !photo.isFavorited) return false;
      if (activeFilter === 'MY_UPLOADS' && !photo.isUserUploaded) return false;
      if (
        activeFilter !== 'ALL' &&
        activeFilter !== 'FAVORITES' &&
        activeFilter !== 'MY_UPLOADS' &&
        photo.category !== activeFilter
      ) {
        return false;
      }
      return true;
    });
  }, [photos, activeFilter]);

  const selectedPhoto = useMemo(
    () => photos.find((p) => p.id === selectedPhotoId) || null,
    [photos, selectedPhotoId]
  );

  const handleOwnerLogin = async () => {
    try {
      const cred = await signInWithPopup(auth, googleProvider);
      if (cred.user.email?.toLowerCase() !== OWNER_EMAIL.toLowerCase()) {
        setAuthNotice('Upload access is restricted exclusively to Aiman Sheikh.');
        await signOut(auth);
      }
    } catch {
      // User closed popup
    }
  };

  const handleOwnerLogout = async () => {
    await signOut(auth);
    setIsUploadOpen(false);
  };

  const handleSaveNewPhoto = async (newPhoto: AstroPhoto) => {
    if (!isOwner || !currentUser) {
      setAuthNotice('Only Aiman Sheikh can upload captures.');
      return;
    }

    const rawId = newPhoto.id.replace(/[^a-zA-Z0-9_-]/g, '').slice(0, BLUEPRINT_CONSTRAINTS.ID_MAX_LEN);
    const captureId = BLUEPRINT_CONSTRAINTS.ID_REGEX.test(rawId) ? rawId : `capture-${Date.now()}`;
    const docPath = `captures/${captureId}`;

    const payload = {
      id: captureId,
      title: newPhoto.title.trim().slice(0, BLUEPRINT_CONSTRAINTS.TITLE_MAX_LEN) || 'Untitled Capture',
      catalogId:
        newPhoto.catalogId.trim().slice(0, BLUEPRINT_CONSTRAINTS.CATALOG_ID_MAX_LEN) || 'Deep Sky',
      constellation:
        newPhoto.constellation.trim().slice(0, BLUEPRINT_CONSTRAINTS.CONSTELLATION_MAX_LEN) ||
        'Cygnus',
      category: newPhoto.category,
      imageUrl: newPhoto.imageUrl.slice(0, BLUEPRINT_CONSTRAINTS.IMAGE_URL_MAX_LEN),
      thumbnailUrl: (newPhoto.thumbnailUrl || newPhoto.imageUrl).slice(
        0,
        BLUEPRINT_CONSTRAINTS.THUMBNAIL_URL_MAX_LEN
      ),
      story: (newPhoto.story || '').slice(0, BLUEPRINT_CONSTRAINTS.STORY_MAX_LEN),
      telescope:
        newPhoto.optics.telescope.trim().slice(0, BLUEPRINT_CONSTRAINTS.TELESCOPE_MAX_LEN) ||
        'iTelescope Astrograph',
      location:
        newPhoto.location.trim().slice(0, BLUEPRINT_CONSTRAINTS.LOCATION_MAX_LEN) ||
        'Remote Observatory (iTelescope)',
      captureDate:
        newPhoto.captureDate.trim().slice(0, BLUEPRINT_CONSTRAINTS.CAPTURE_DATE_MAX_LEN) || '2026',
      ownerId: currentUser.uid.slice(0, BLUEPRINT_CONSTRAINTS.ID_MAX_LEN),
      isPublic: true,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    };

    try {
      await setDoc(doc(db, 'captures', captureId), payload);
      setActiveFilter('ALL');
      const el = document.getElementById('photostream');
      el?.scrollIntoView({ behavior: 'smooth' });
    } catch (error) {
      handleFirestoreError(error, OperationType.CREATE, docPath);
    }
  };

  const handleSelectPhoto = (photo: AstroPhoto) => {
    setSelectedPhotoId(photo.id);
  };

  const handlePrevPhoto = () => {
    if (!selectedPhoto || filteredPhotos.length === 0) return;
    const idx = filteredPhotos.findIndex((p) => p.id === selectedPhoto.id);
    const prevIdx = idx <= 0 ? filteredPhotos.length - 1 : idx - 1;
    setSelectedPhotoId(filteredPhotos[prevIdx].id);
  };

  const handleNextPhoto = () => {
    if (!selectedPhoto || filteredPhotos.length === 0) return;
    const idx = filteredPhotos.findIndex((p) => p.id === selectedPhoto.id);
    const nextIdx = idx >= filteredPhotos.length - 1 ? 0 : idx + 1;
    setSelectedPhotoId(filteredPhotos[nextIdx].id);
  };

  const scrollToGallery = (filterOverride?: FilterTab) => {
    if (filterOverride) {
      setActiveFilter(filterOverride);
    }
    const target = document.getElementById('photostream');
    target?.scrollIntoView({ behavior: 'smooth' });
  };

  return (
    <div className="min-h-screen bg-[#060608] text-[#F5F5F7] flex flex-col">
      {/* Temporary non-owner restriction banner */}
      {authNotice && (
        <div className="fixed bottom-5 right-5 z-50 px-4 py-2.5 rounded-xl bg-[#111216] border border-white/15 text-xs text-[#F5F5F7] shadow-xl">
          {authNotice}
        </div>
      )}

      {/* Completely Transparent Floating Header: Centered Signature Logo + Owner-Only Upload Control */}
      <header className="fixed top-0 inset-x-0 z-40 grid grid-cols-3 items-center px-6 py-4 bg-transparent pointer-events-none">
        {/* Left balancer for true optical centering */}
        <div aria-hidden="true" />

        {/* Middle: Centered Handwritten Signature Logo with no background */}
        <div className="flex items-center justify-center">
          <a
            href="#top"
            onClick={(e) => {
              e.preventDefault();
              window.scrollTo({ top: 0, behavior: 'smooth' });
            }}
            className="pointer-events-auto inline-flex items-center justify-center whitespace-nowrap shrink-0 hover:opacity-90 transition-opacity"
            aria-label="Aiman Sheikh Home"
          >
            <AimanLogo className="h-12 sm:h-14" />
          </a>
        </div>

        {/* Right: Add Capture button is ONLY visible when authenticated as Aiman Sheikh */}
        <div className="flex items-center justify-end gap-1.5 shrink-0">
          {isOwner ? (
            <>
              <button
                type="button"
                onClick={() => setIsUploadOpen(true)}
                className="pointer-events-auto px-2.5 py-1 text-[10px] sm:px-4 sm:py-1.5 sm:text-xs font-medium text-[#060608] bg-[#F5F5F7] rounded-full hover:bg-white transition-colors cursor-pointer whitespace-nowrap shrink-0"
              >
                Add Capture
              </button>
              <button
                type="button"
                onClick={handleOwnerLogout}
                title="Sign out owner"
                aria-label="Sign out owner"
                className="pointer-events-auto p-1.5 rounded-full text-[#8E929F] hover:text-[#F5F5F7] transition-colors cursor-pointer"
              >
                <LogOut className="w-3.5 h-3.5" />
              </button>
            </>
          ) : (
            <button
              type="button"
              onClick={handleOwnerLogin}
              title="Owner Sign In"
              aria-label="Owner Sign In"
              className="pointer-events-auto p-1.5 rounded-full text-white/25 hover:text-white/75 transition-colors cursor-pointer"
            >
              <Lock className="w-3.5 h-3.5" />
            </button>
          )}
        </div>
      </header>

      {/* Main Content: Gently Sliding Hero + Pure Hover-Title Gallery + Personal Intro */}
      <main id="top" className="flex-1">
        <CosmicHeroCanvas
          photos={photos}
          onSelectPhoto={handleSelectPhoto}
          onExploreClick={() => scrollToGallery('ALL')}
          onUploadClick={() => {
            if (isOwner) setIsUploadOpen(true);
          }}
        />

        <PhotoStream photos={filteredPhotos} onSelectPhoto={handleSelectPhoto} />
      </main>

      {/* Footer & Personal Introduction Section with the Same Interactive Realistic Starfield Background as Hero */}
      <div className="relative overflow-hidden bg-[#060608] border-t border-white/[0.06]">
        <CosmicStarfieldBackground starCount={2200} />
        <div className="pointer-events-none absolute inset-0 bg-gradient-to-b from-[#060608] via-transparent to-[#060608]/50" />

        <div className="relative z-10">
          <AboutSection />

          {/* Minimalist Footer */}
          <footer className="border-t border-white/[0.06] py-8 px-6 sm:px-8">
            <div className="max-w-[1400px] mx-auto flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 text-xs text-[#8E929F]">
              <span>© {new Date().getFullYear()} Aiman Sheikh · Personal Astrophotography Archive</span>
            </div>
          </footer>
        </div>
      </div>

      {/* Lightbox Modal for Fullscreen Inspection */}
      <LightboxModal
        photo={selectedPhoto}
        allPhotos={filteredPhotos}
        onClose={() => setSelectedPhotoId(null)}
        onPrev={handlePrevPhoto}
        onNext={handleNextPhoto}
      />

      {/* Personal Capture Upload Modal (Only mounted for verified owner) */}
      {isOwner && (
        <UploadCaptureModal
          isOpen={isUploadOpen}
          onClose={() => setIsUploadOpen(false)}
          onSavePhoto={handleSaveNewPhoto}
        />
      )}
    </div>
  );
}
