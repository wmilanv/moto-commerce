'use client';

import React, { useState } from 'react';
import Image from 'next/image';
import { Bike, Wrench } from 'lucide-react';

export interface OptimizedImageProps {
  src?: string | null;
  alt: string;
  sizes?: string;
  priority?: boolean;
  kind?: 'MOTORCYCLE' | 'SPARE_PART' | 'ACCESSORY';
  className?: string;
  imageClassName?: string;
}

export function OptimizedImage({
  src,
  alt,
  sizes = '(max-width: 640px) 100vw, (max-width: 1024px) 50vw, 33vw',
  priority = false,
  kind = 'SPARE_PART',
  className = '',
  imageClassName = '',
}: OptimizedImageProps) {
  const [loaded, setLoaded] = useState(false);
  const [hasError, setHasError] = useState(false);

  const showFallback = !src || hasError;

  return (
    <div
      className={`relative overflow-hidden bg-[#0E1218] ${className}`}
    >
      {!showFallback && !loaded && (
        <div
          aria-hidden="true"
          className="moto-image-shimmer absolute inset-0 z-10"
        />
      )}

      {showFallback ? (
        <div className="flex h-full w-full flex-col items-center justify-center gap-2 bg-gradient-to-br from-[#141922] via-[#0E1218] to-[#080A0D] text-[#8B95A5]">
          {kind === 'MOTORCYCLE' ? (
            <Bike className="h-9 w-9 text-[#C8F135]/70" />
          ) : (
            <Wrench className="h-8 w-8 text-[#C8F135]/70" />
          )}
          <span className="text-[11px] font-medium uppercase tracking-[0.12em] text-[#8B95A5]">
            Foto de estudio
          </span>
        </div>
      ) : (
        <Image
          src={src}
          alt={alt}
          fill
          sizes={sizes}
          priority={priority}
          loading={priority ? undefined : 'lazy'}
          onLoad={() => setLoaded(true)}
          onError={() => {
            setHasError(true);
            setLoaded(true);
          }}
          className={`object-cover transition-all duration-700 ease-out ${
            loaded ? 'scale-100 opacity-100' : 'scale-[1.03] opacity-0'
          } ${imageClassName}`}
        />
      )}
    </div>
  );
}
