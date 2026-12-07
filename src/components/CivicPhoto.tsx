import React, { useEffect, useState } from 'react';
import { ImageOff } from 'lucide-react';
import { useCivic } from '../context/CivicContext';

interface CivicPhotoProps {
  src: string;
  alt: string;
  className?: string;
  fallbackLabel?: string;
}

export function CivicPhoto({ src, alt, className = 'w-full h-48 object-cover', fallbackLabel }: CivicPhotoProps) {
  const { resolveMediaUrl } = useCivic();
  const [resolvedSrc, setResolvedSrc] = useState<string>(src.startsWith('media:') ? '' : src);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    let active = true;
    setFailed(false);
    if (!src) {
      setResolvedSrc('');
      return;
    }
    if (!src.startsWith('media:')) {
      setResolvedSrc(src);
      return;
    }
    void resolveMediaUrl(src).then((url) => {
      if (active) {
        if (url) {
          setResolvedSrc(url);
        } else {
          setFailed(true);
        }
      }
    });
    return () => {
      active = false;
    };
  }, [src, resolveMediaUrl]);

  if (!resolvedSrc || failed) {
    return (
      <div
        className={`flex flex-col items-center justify-center bg-gradient-to-br from-emerald-50 via-slate-50 to-slate-100 text-slate-500 border border-slate-200 ${className}`}
        role="img"
        aria-label={alt}
      >
        <ImageOff className="w-6 h-6 mb-1.5 text-slate-400" />
        <span className="text-xs font-medium text-slate-500 px-3 text-center">
          {fallbackLabel || alt}
        </span>
      </div>
    );
  }

  return (
    <img
      src={resolvedSrc}
      alt={alt}
      referrerPolicy="no-referrer"
      onError={() => setFailed(true)}
      className={className}
    />
  );
}
