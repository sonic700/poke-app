import { useState } from 'react';

interface AssetIconProps {
  size?: number;
  className?: string;
  fallback?: string;
}

export function ItemIcon({
  itemKey,
  size = 18,
  className = '',
  fallback = '🎒',
}: AssetIconProps & { itemKey: string }) {
  const [failed, setFailed] = useState(false);

  if (failed || !itemKey) {
    return (
      <span
        className={`inline-flex items-center justify-center leading-none shrink-0 ${className}`}
        style={{ width: size, height: size, fontSize: Math.max(11, Math.round(size * 0.78)) }}
        aria-hidden="true"
      >
        {fallback}
      </span>
    );
  }

  return (
    <img
      src={`./items/${itemKey}.png`}
      alt=""
      width={size}
      height={size}
      onError={() => setFailed(true)}
      className={`inline-block shrink-0 pixelated object-contain select-none ${className}`}
      style={{ width: size, height: size }}
    />
  );
}

export function BadgeIcon({
  badgeKey,
  size = 16,
  className = '',
  fallback = '🏅',
}: AssetIconProps & { badgeKey: string }) {
  const [failed, setFailed] = useState(false);

  if (failed || !badgeKey) {
    return (
      <span
        className={`inline-flex items-center justify-center leading-none shrink-0 ${className}`}
        style={{ width: size, height: size, fontSize: Math.max(10, Math.round(size * 0.78)) }}
        aria-hidden="true"
      >
        {fallback}
      </span>
    );
  }

  return (
    <img
      src={`./badges/${badgeKey}.png`}
      alt=""
      width={size}
      height={size}
      onError={() => setFailed(true)}
      className={`inline-block shrink-0 pixelated object-contain select-none ${className}`}
      style={{ width: size, height: size }}
    />
  );
}
