import React from 'react';
import { resolveMediaUrl } from '../../lib/apiClient';
import { useDataModeStore } from '../../store/dataModeStore';

const PLACEHOLDER = 'https://images.unsplash.com/photo-1560448204-e02f11c3d0e2?w=400&q=60';

/** A lighter address for the same photo, or the original when no lighter one exists. */
export function smallPhotoUrl(url: string | null | undefined, width: 320 | 480 | 640): string | undefined {
  if (!url) return undefined;
  if (url.startsWith('https://images.unsplash.com/')) {
    const small = new URL(url);
    small.searchParams.set('w', String(width));
    small.searchParams.set('q', '50');
    return small.toString();
  }
  const path = url.match(/\/uploads\/.*/)?.[0];
  return path
    ? resolveMediaUrl(`/api/v1/public/photo?w=${width}&src=${encodeURIComponent(path)}`)
    : resolveMediaUrl(url);
}

interface ListingPhotoProps {
  src?: string | null;
  alt: string;
  className?: string;
  smallWidth?: 320 | 480 | 640;
}

export const ListingPhoto: React.FC<ListingPhotoProps> = ({ src, alt, className, smallWidth = 320 }) => {
  const lowData = useDataModeStore((s) => s.lowData);
  const original = resolveMediaUrl(src) ?? PLACEHOLDER;
  // Tried in order: if the small copy fails the original is used, then the placeholder.
  const sources = [lowData ? smallPhotoUrl(src, smallWidth) : undefined, original, PLACEHOLDER].filter(
    (url, index, all): url is string => Boolean(url) && all.indexOf(url) === index,
  );
  const key = sources.join('|');
  const [failed, setFailed] = React.useState({ key, count: 0 });
  const index = failed.key === key ? Math.min(failed.count, sources.length - 1) : 0;

  return (
    <img
      src={sources[index]}
      alt={alt}
      loading="lazy"
      className={className}
      onError={() => {
        if (index < sources.length - 1) setFailed({ key, count: index + 1 });
      }}
    />
  );
};
