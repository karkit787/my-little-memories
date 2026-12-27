'use client';

import { useEffect, useMemo, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { Album, PhotoMemory } from '@/data/mockAlbums';
import { PolaroidCard } from './PolaroidCard';
import { PhotoLightbox } from './PhotoLightbox';
import { SpotifyCompactPlayer } from './tigeros/Tigerfy';

interface ScrapbookModalProps {
  album: Album | null;
  originRect: DOMRect | null;
  onClose: () => void;
}

export function ScrapbookModal({
  album: rootAlbum,
  originRect,
  onClose,
}: ScrapbookModalProps) {
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [previousRootId, setPreviousRootId] = useState(rootAlbum?.id);
  if (previousRootId !== rootAlbum?.id) {
    setPreviousRootId(rootAlbum?.id);
    setSelectedId(null);
  }

  function findPath(current: Album, id: string): Album[] {
    if (current.id === id) return [current];
    for (const child of current.children || []) {
      const path = findPath(child, id);
      if (path.length) return [current, ...path];
    }
    return [];
  }

  const path = rootAlbum ? findPath(rootAlbum, selectedId || rootAlbum.id) : [];
  const breadcrumbs = path.length ? path : rootAlbum ? [rootAlbum] : [];
  const album = breadcrumbs.at(-1) || null;
  const children = album?.children || [];
  const [pageIndex, setPageIndex] = useState(0);
  const [direction, setDirection] = useState<1 | -1>(1);
  const [lightboxPhoto, setLightboxPhoto] = useState<PhotoMemory | null>(null);
  const [isMobile, setIsMobile] = useState(false);
  const touchStartX = useRef<number | null>(null);
  const paper = useRef<HTMLDivElement>(null);

  const [previousAlbumId, setPreviousAlbumId] = useState(album?.id);
  if (previousAlbumId !== album?.id) {
    setPreviousAlbumId(album?.id);
    setPageIndex(0);
    setLightboxPhoto(null);
  }

  useEffect(() => {
    const check = () => setIsMobile(window.innerWidth < 768);
    check();
    window.addEventListener('resize', check);
    return () => window.removeEventListener('resize', check);
  }, []);

  // Build spreads:
  // Desktop: spread 0 has Album Title/Notes on left + Photo 0 on right; subsequent spreads show 2 photos per spread.
  // Mobile: page 0 is Album Title/Notes, then 1 photo per page for comfortable touch reading.
  const spreads = (() => {
    if (!album) return [];
    const sorted = [...album.photos];
    if (album.children?.length) {
      return [
        { kind: 'chapters' as const, photos: [] as PhotoMemory[] },
        ...Array.from({ length: Math.ceil(sorted.length / (isMobile ? 1 : 2)) }, (_, index) => ({ kind: 'photo-spread' as const, photos: sorted.slice(index * (isMobile ? 1 : 2), (index + 1) * (isMobile ? 1 : 2)) })),
      ];
    }
    if (isMobile) {
      return [
        { kind: 'intro' as const, photos: [] as PhotoMemory[] },
        ...sorted.map((p) => ({ kind: 'single' as const, photos: [p] })),
      ];
    }

    const result: Array<{ kind: 'intro-spread' | 'photo-spread'; photos: PhotoMemory[] }> = [];
    if (sorted.length > 0) {
      result.push({ kind: 'intro-spread', photos: [sorted[0]] });
      for (let i = 1; i < sorted.length; i += 2) {
        result.push({
          kind: 'photo-spread',
          photos: sorted.slice(i, i + 2),
        });
      }
    } else {
      result.push({ kind: 'intro-spread', photos: [] });
    }
    return result;
  })();

  if (lightboxPhoto && !album?.photos.some(photo => photo.id === lightboxPhoto.id)) setLightboxPhoto(null);
  const totalPages = spreads.length;
  if (totalPages > 0 && pageIndex >= totalPages) setPageIndex(totalPages - 1);

  const goPrev = () => {
    if (pageIndex <= 0) return;
    setDirection(-1);
    setPageIndex((p) => p - 1);
  };

  const goNext = () => {
    if (pageIndex >= totalPages - 1) return;
    setDirection(1);
    setPageIndex((p) => p + 1);
  };

  useEffect(() => {
    if (!album) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (lightboxPhoto) return;
      if (e.key === 'Escape') onClose();
      else if (e.key === 'ArrowLeft') goPrev();
      else if (e.key === 'ArrowRight') goNext();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  });

  useEffect(() => {
    paper.current?.scrollTo({ top: 0 });
  }, [album?.id, pageIndex]);

  // Compute initial offset from the bookshelf book position for tactile lift-and-open
  const initialDelta = useMemo(() => {
    if (!originRect || typeof window === 'undefined') {
      return { x: 0, y: 40, scale: 0.35 };
    }
    const cx = window.innerWidth / 2;
    const cy = window.innerHeight / 2;
    const bx = originRect.left + originRect.width / 2;
    const by = originRect.top + originRect.height / 2;
    return {
      x: bx - cx,
      y: by - cy,
      scale: 0.16,
    };
  }, [originRect]);

  const currentSpread = spreads[pageIndex];
  const selectAlbum = (id: string) => {
    setSelectedId(id);
    setPageIndex(0);
    setDirection(1);
    setLightboxPhoto(null);
  };

  return (
    <>
      <AnimatePresence>
        {album && (
          <motion.div
            key="scrapbook-backdrop"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.24 }}
            className="scrapbook-backdrop fixed inset-0 z-40 flex items-center justify-center bg-[#261A16]/72 p-3 sm:p-6"
            onClick={onClose}
          >
            {/* Outer bound book cover */}
            <motion.div
              key={album.id}
              initial={{
                x: initialDelta.x,
                y: initialDelta.y,
                scale: initialDelta.scale,
                rotate: -4,
                opacity: 0.75,
              }}
              animate={{
                x: 0,
                y: 0,
                scale: 1,
                rotate: 0,
                opacity: 1,
              }}
              exit={{
                x: initialDelta.x,
                y: initialDelta.y,
                scale: initialDelta.scale,
                rotate: -3,
                opacity: 0,
              }}
              transition={{
                type: 'spring',
                stiffness: 230,
                damping: 25,
                mass: 0.9,
              }}
              onClick={(e) => e.stopPropagation()}
              onTouchStart={(e) => {
                touchStartX.current = e.touches[0].clientX;
              }}
              onTouchEnd={(e) => {
                if (touchStartX.current === null) return;
                const dx = e.changedTouches[0].clientX - touchStartX.current;
                touchStartX.current = null;
                if (dx > 48) goPrev();
                if (dx < -48) goNext();
              }}
              style={{ backgroundColor: album.coverColor }}
              className="scrapbook-book pixel-box relative flex w-full max-w-4xl flex-col p-2.5 sm:p-4"
              role="dialog"
              aria-modal="true"
              aria-label={`${album.title} photo album`}
            >
              {/* Top Bar */}
              <div className="mb-2.5 flex flex-wrap items-center justify-between gap-2 px-1 [overflow-wrap:anywhere]">
                <div className="flex min-w-0 items-center gap-2">
                  <span
                    className="inline-block h-3 w-3 border-2 border-[#261A16]"
                    style={{ backgroundColor: album.accentColor }}
                  />
                  <span className="font-pixel text-xs sm:text-sm font-semibold text-[#FFF8EC] drop-shadow-[1px_1px_0_#261A16]">
                    {album.title}
                  </span>
                </div>
                <SpotifyCompactPlayer collapsed/>
                <button
                  type="button"
                  onClick={onClose}
                  className="pixel-box-sm bg-[#F7EFE2] px-2.5 py-1 font-pixel text-xs text-[#261A16] hover:bg-[#EADBC8] cursor-pointer"
                >
                  Return to Shelf
                </button>
              </div>

              {breadcrumbs.length > 1 && (
                <nav aria-label="Album breadcrumbs" className="mb-2 flex shrink-0 flex-wrap items-center gap-1 px-1 font-pixel text-xs text-[#FFF8EC] [overflow-wrap:anywhere]">
                  <button type="button" className="pixel-box-sm bg-[#F7EFE2] px-2 py-1 text-[#261A16]" onClick={() => selectAlbum(breadcrumbs[breadcrumbs.length - 2].id)}>Back to parent</button>
                  {breadcrumbs.map((item, index) => (
                    <span key={item.id}>
                      {index > 0 && <span aria-hidden="true"> / </span>}
                      <button type="button" aria-current={item.id === album.id ? 'page' : undefined} onClick={() => selectAlbum(item.id)} className="underline underline-offset-2">{item.title}</button>
                    </span>
                  ))}
                </nav>
              )}

              {/* Scrapbook Paper Spread */}
              <div ref={paper} className="scrapbook-paper relative min-h-0 flex-1 overflow-y-auto border-2 border-[#261A16] p-4 sm:p-7">
                {/* Center spine crease on desktop */}
                {!isMobile && currentSpread?.kind !== 'chapters' && (
                  <div
                    className="pointer-events-none absolute inset-y-0 left-1/2 hidden w-6 -translate-x-1/2 bg-gradient-to-r from-transparent via-[#7B523B]/15 to-transparent md:block"
                    aria-hidden="true"
                  />
                )}

                <AnimatePresence mode="wait" custom={direction}>
                  <motion.div
                    key={`${album.id}-page-${pageIndex}`}
                    custom={direction}
                    initial={{ opacity: 0, x: direction * 24 }}
                    animate={{ opacity: 1, x: 0 }}
                    exit={{ opacity: 0, x: direction * -24 }}
                    transition={{ duration: 0.22, ease: 'easeOut' }}
                    className="grid grid-cols-1 gap-6 md:grid-cols-2 md:gap-10"
                  >
                    {currentSpread?.kind === 'chapters' && (
                      <section className="min-w-0 md:col-span-2">
                        <h2 className="font-serif text-3xl font-semibold text-[#261A16] [overflow-wrap:anywhere]">{album.title}</h2>
                        {album.description.trim() && <p className="mt-2 whitespace-pre-wrap font-hand text-2xl text-[#4A3326] [overflow-wrap:anywhere]">{album.description}</p>}
                        <div className="my-4 flex flex-wrap items-center justify-between gap-3 border-b border-[#9A6B4C]/45 pb-3 font-pixel text-xs text-[#7B523B]">
                          <h3 className="uppercase tracking-widest">Chapters</h3>
                          {album.photos.length > 0 && <button type="button" onClick={goNext} className="pixel-box-sm bg-[#FFFDF8] px-3 py-2 text-[#261A16]">View photographs ({album.photos.length})</button>}
                        </div>
                        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                          {children.map(child => (
                            <button key={child.id} type="button" onClick={() => selectAlbum(child.id)} className="min-w-0 cursor-pointer border-2 border-[#261A16] p-2 text-left shadow-[3px_3px_0_rgba(38,26,22,0.18)] hover:brightness-105" style={{backgroundColor: child.coverColor}}>
                              <span className="block aspect-[4/3] overflow-hidden border-2 border-[#261A16] bg-[#F7EFE2]">
                                {child.coverPhoto?.previewSrc ? <img src={child.coverPhoto.previewSrc} alt="" loading="lazy" className="h-full w-full object-cover"/> : <span aria-hidden="true" className="flex h-full items-center justify-center font-serif text-5xl text-[#9A6B4C]">✧</span>}
                              </span>
                              <span className="mt-2 block bg-[#FFFDF8] p-3 [overflow-wrap:anywhere]">
                                <strong className="block font-serif text-xl text-[#261A16]">{child.title}</strong>
                                {child.description.trim() && <span className="mt-1 block whitespace-pre-wrap font-hand text-lg text-[#4A3326]">{child.description}</span>}
                                <span className="mt-2 block font-pixel text-xs text-[#7B523B]">{child.recursivePhotoCount ?? child.photos.length} photographs</span>
                              </span>
                            </button>
                          ))}
                        </div>
                      </section>
                    )}

                    {/* Intro Page (Mobile page 0 or Desktop left side of spread 0) */}
                    {(currentSpread?.kind === 'intro' ||
                      currentSpread?.kind === 'intro-spread') && (
                      <div className="flex min-w-0 flex-col justify-between border-2 border-dashed border-[#9A6B4C]/45 bg-[#FFFDF8]/70 p-5">
                        <div>
                          <p className="font-pixel text-xs uppercase tracking-widest text-[#7B523B]">
                            Memory Album · {album.dateRange}
                          </p>
                          <h2 className="mt-2 font-serif text-3xl font-semibold text-[#261A16]">
                            {album.title}
                          </h2>
                          <div className="my-3 h-0.5 w-16 bg-[#D49B94]" />
                          <p className="whitespace-pre-wrap font-hand text-2xl leading-relaxed text-[#4A3326] [overflow-wrap:anywhere]">
                            {album.description}
                          </p>
                        </div>

                        <div className="mt-6 flex items-center justify-between border-t border-[#EADBC8] pt-3 font-pixel text-[11px] text-[#7B523B]">
                          <span>{album.photos.length} photographs</span>
                          {album.photos.length > 0 && <span>Click any print to enlarge</span>}
                        </div>
                      </div>
                    )}

                    {/* Photo Prints */}
                    {currentSpread?.photos.map((photo) => (
                      <div key={photo.id} className="flex min-w-0 items-center justify-center">
                        <PolaroidCard
                          photo={photo}
                          onOpen={(p) => setLightboxPhoto(p)}
                        />
                      </div>
                    ))}
                  </motion.div>
                </AnimatePresence>
              </div>

              {/* Page Navigation Footer */}
              <div className="mt-3 flex items-center justify-between px-1">
                <button
                  type="button"
                  onClick={goPrev}
                  disabled={pageIndex === 0}
                  className="pixel-box-sm bg-[#F7EFE2] px-3 py-1 font-pixel text-xs text-[#261A16] disabled:opacity-40 hover:bg-[#EADBC8] cursor-pointer disabled:cursor-default"
                >
                  ← Prev Page
                </button>

                <span className="font-pixel text-xs text-[#FFF8EC] drop-shadow-[1px_1px_0_#261A16]">
                  Page {pageIndex + 1} of {totalPages}
                </span>

                <button
                  type="button"
                  onClick={goNext}
                  disabled={pageIndex >= totalPages - 1}
                  className="pixel-box-sm bg-[#F7EFE2] px-3 py-1 font-pixel text-xs text-[#261A16] disabled:opacity-40 hover:bg-[#EADBC8] cursor-pointer disabled:cursor-default"
                >
                  Next Page →
                </button>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      <PhotoLightbox
        photos={album?.photos ?? []}
        activePhoto={album?.photos.find(photo => photo.id === lightboxPhoto?.id) ?? null}
        onClose={() => setLightboxPhoto(null)}
        onSelect={(p) => setLightboxPhoto(p)}
      />
    </>
  );
}
