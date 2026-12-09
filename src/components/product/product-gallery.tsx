'use client';

import * as React from 'react';
import Image from 'next/image';
import {
  ChevronLeft,
  ChevronRight,
  Maximize2,
  X,
  Camera,
  Image as ImageIcon,
} from 'lucide-react';

interface ProductGalleryProps {
  images?: string[];
  productName: string;
  discountPercent?: number;
  category?: string;
}

export function ProductGallery({
  images = [],
  productName,
  discountPercent = 0,
  category = 'medicines',
}: ProductGalleryProps) {
  // Normalize images list (filter out empty strings)
  const validImages = React.useMemo(() => {
    const list = (images || []).filter((img) => typeof img === 'string' && img.trim().length > 0);
    return list.length > 0 ? list : [];
  }, [images]);

  const [activeIndex, setActiveIndex] = React.useState(0);
  const [isZoomOpen, setIsZoomOpen] = React.useState(false);

  const currentImage = validImages[activeIndex] || validImages[0] || null;
  const isDirectImage = (url: string) =>
    url.startsWith('/api/product-image/') || url.startsWith('data:');

  const handleNext = React.useCallback(() => {
    if (!validImages.length) return;
    setActiveIndex((prev) => (prev + 1) % validImages.length);
  }, [validImages.length]);

  const handlePrev = React.useCallback(() => {
    if (!validImages.length) return;
    setActiveIndex((prev) => (prev - 1 + validImages.length) % validImages.length);
  }, [validImages.length]);

  // Keyboard navigation for gallery & zoom
  React.useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'ArrowRight') handleNext();
      if (e.key === 'ArrowLeft') handlePrev();
      if (e.key === 'Escape' && isZoomOpen) setIsZoomOpen(false);
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [handleNext, handlePrev, isZoomOpen]);

  return (
    <div className="space-y-4 w-full">
      {/* Main Image Viewport */}
      <div className="relative aspect-square w-full overflow-hidden rounded-3xl bg-[#F8FAFC] border border-slate-200/80 shadow-soft flex items-center justify-center p-4 sm:p-6 group select-none">
        {currentImage ? (
          <div className="relative h-full w-full flex items-center justify-center">
            <Image
              src={currentImage}
              alt={`${productName} - photo ${activeIndex + 1}`}
              fill
              unoptimized={isDirectImage(currentImage)}
              sizes="(max-width: 768px) 100vw, 50vw"
              className="object-contain p-2 sm:p-4 transition-transform duration-300 group-hover:scale-105 cursor-zoom-in"
              priority
              onClick={() => setIsZoomOpen(true)}
              referrerPolicy="no-referrer"
            />
          </div>
        ) : (
          <div className="flex flex-col items-center justify-center text-gray-400">
            <span className="text-8xl mb-2">
              {category.includes('vitamin') ? '💊' : category.includes('cream') ? '🧴' : '📦'}
            </span>
            <span className="text-xs font-semibold">GUNA PHARMA Clinical Product</span>
          </div>
        )}

        {/* Discount Badge */}
        {discountPercent > 0 && (
          <span className="absolute left-4 top-4 z-10 rounded-xl bg-primary px-3 py-1 text-xs font-black text-white shadow-md">
            {discountPercent}% OFF
          </span>
        )}

        {/* Photo Counter Pill (when multiple photos exist) */}
        {validImages.length > 1 && (
          <div className="absolute top-4 right-4 z-10 inline-flex items-center gap-1.5 rounded-full bg-navy/80 backdrop-blur-md px-3 py-1 text-[11px] font-bold text-white shadow-xs">
            <Camera className="h-3 w-3 text-blue-300" />
            <span>
              {activeIndex + 1} / {validImages.length} Photos
            </span>
          </div>
        )}

        {/* Prev / Next Arrows */}
        {validImages.length > 1 && (
          <>
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                handlePrev();
              }}
              className="absolute left-3 top-1/2 -translate-y-1/2 z-10 grid h-9 w-9 sm:h-10 sm:w-10 place-items-center rounded-full bg-white/90 text-navy shadow-md transition-all duration-200 hover:bg-white hover:scale-110 active:scale-95 cursor-pointer opacity-90 sm:opacity-0 group-hover:opacity-100"
              aria-label="Previous photo"
            >
              <ChevronLeft className="h-5 w-5" />
            </button>
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                handleNext();
              }}
              className="absolute right-3 top-1/2 -translate-y-1/2 z-10 grid h-9 w-9 sm:h-10 sm:w-10 place-items-center rounded-full bg-white/90 text-navy shadow-md transition-all duration-200 hover:bg-white hover:scale-110 active:scale-95 cursor-pointer opacity-90 sm:opacity-0 group-hover:opacity-100"
              aria-label="Next photo"
            >
              <ChevronRight className="h-5 w-5" />
            </button>
          </>
        )}

        {/* Zoom trigger icon */}
        {currentImage && (
          <button
            type="button"
            onClick={() => setIsZoomOpen(true)}
            className="absolute bottom-3 right-3 z-10 grid h-8 w-8 place-items-center rounded-full bg-white/90 text-navy shadow-xs hover:bg-white transition-transform hover:scale-110 cursor-pointer"
            title="Zoom photo"
            aria-label="Zoom photo"
          >
            <Maximize2 className="h-4 w-4" />
          </button>
        )}
      </div>

      {/* Thumbnails Row */}
      {validImages.length > 1 && (
        <div className="flex items-center gap-2.5 overflow-x-auto pb-2 pt-1 scrollbar-thin">
          {validImages.map((img, idx) => (
            <button
              key={`${img}-${idx}`}
              type="button"
              onClick={() => setActiveIndex(idx)}
              className={`relative h-16 w-16 sm:h-18 sm:w-18 shrink-0 overflow-hidden rounded-2xl bg-white border-2 p-1.5 transition-all cursor-pointer ${
                activeIndex === idx
                  ? 'border-primary ring-2 ring-primary/30 scale-105 shadow-sm'
                  : 'border-slate-200 opacity-70 hover:opacity-100 hover:border-slate-300'
              }`}
              aria-label={`View medicine photo ${idx + 1}`}
            >
              <Image
                src={img}
                alt={`${productName} thumbnail ${idx + 1}`}
                fill
                unoptimized={isDirectImage(img)}
                sizes="72px"
                className="object-contain p-1"
                referrerPolicy="no-referrer"
              />
              {activeIndex === idx && (
                <span className="absolute bottom-1 right-1 h-2 w-2 rounded-full bg-primary" />
              )}
            </button>
          ))}
        </div>
      )}

      {/* Fullscreen Zoom Lightbox Modal */}
      {isZoomOpen && currentImage && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/90 p-4 backdrop-blur-md animate-in fade-in duration-200"
          onClick={() => setIsZoomOpen(false)}
        >
          <button
            type="button"
            onClick={() => setIsZoomOpen(false)}
            className="absolute right-4 top-4 z-20 grid h-10 w-10 place-items-center rounded-full bg-white/20 text-white hover:bg-white/40 transition-colors cursor-pointer"
            aria-label="Close zoom"
          >
            <X className="h-6 w-6" />
          </button>

          {/* Navigation inside lightbox */}
          {validImages.length > 1 && (
            <>
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  handlePrev();
                }}
                className="absolute left-4 top-1/2 -translate-y-1/2 z-20 grid h-12 w-12 place-items-center rounded-full bg-white/20 text-white hover:bg-white/40 transition-colors cursor-pointer"
                aria-label="Previous photo"
              >
                <ChevronLeft className="h-7 w-7" />
              </button>
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  handleNext();
                }}
                className="absolute right-4 top-1/2 -translate-y-1/2 z-20 grid h-12 w-12 place-items-center rounded-full bg-white/20 text-white hover:bg-white/40 transition-colors cursor-pointer"
                aria-label="Next photo"
              >
                <ChevronRight className="h-7 w-7" />
              </button>
            </>
          )}

          <div
            className="relative h-[80vh] w-[90vw] max-w-4xl"
            onClick={(e) => e.stopPropagation()}
          >
            <Image
              src={currentImage}
              alt={productName}
              fill
              unoptimized={isDirectImage(currentImage)}
              sizes="90vw"
              className="object-contain"
              priority
              referrerPolicy="no-referrer"
            />
            <div className="absolute bottom-2 left-1/2 -translate-x-1/2 rounded-full bg-black/60 px-4 py-1 text-xs text-white">
              {activeIndex + 1} of {validImages.length}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
