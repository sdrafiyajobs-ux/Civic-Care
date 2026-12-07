import React, { useEffect, useState } from 'react';
import { ImageOff } from 'lucide-react';
import { useCivic } from '../context/CivicContext';
import { sanitizeImageUrl } from '../lib/civicLogic';

interface CivicPhotoProps {
  src: string;
  alt: string;
  className?: string;
  fallbackLabel?: string;
}

export function CivicPhoto({ src, alt, className = 'w-full h-48 object-cover', fallbackLabel }: CivicPhotoProps) {
  const { resolveMediaUrl } = useCivic();
  const safeInitial = src && !src.startsWith('media:') ? sanitizeImageUrl(src) || '' : '';
  const [resolvedSrc, setResolvedSrc] = useState<string>(safeInitial);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    let active = true;
    setFailed(false);
    const sanitized = sanitizeImageUrl(src);
    if (!sanitized) {
      setResolvedSrc('');
      if (src) setFailed(true);
      return;
    }
    if (!sanitized.startsWith('media:')) {
      setResolvedSrc(sanitized);
      return;
    }
    void resolveMediaUrl(sanitized).then((url) => {
      if (active) {
        const safeResolved = sanitizeImageUrl(url);
        if (safeResolved) {
          setResolvedSrc(safeResolved);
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
