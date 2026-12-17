import React, { useState, useEffect } from 'react';
import { getSiteLogoSrc, DEFAULT_LOGO_PATH } from '../utils/logo';

interface SiteLogoProps {
  className?: string;
  alt?: string;
}

export const SiteLogo: React.FC<SiteLogoProps> = ({
  className = 'w-8 h-8',
  alt = 'ことのは時計ロゴ',
}) => {
  const [logoSrc, setLogoSrc] = useState<string>(() => getSiteLogoSrc());

  useEffect(() => {
    const handleLogoUpdated = () => {
      setLogoSrc(getSiteLogoSrc());
    };
    window.addEventListener('kobuntimer:logo-updated', handleLogoUpdated);
    return () => window.removeEventListener('kobuntimer:logo-updated', handleLogoUpdated);
  }, []);

  return (
    <img
      src={logoSrc || DEFAULT_LOGO_PATH}
      alt={alt}
      onError={e => {
        const img = e.currentTarget;
        if (img.dataset.fallbackApplied) return;
        img.dataset.fallbackApplied = '1';
        img.src = DEFAULT_LOGO_PATH;
      }}
      className={`${className} object-contain bg-transparent shrink-0 drop-shadow-xs select-none`}
    />
  );
};
