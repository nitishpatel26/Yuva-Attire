import React from 'react';
import { Link } from 'react-router-dom';
import logoImg from '../../assets/logo.jpeg';
import { useSite } from '../../context/SiteContext';

export default function Logo({ size = 'md', className = '' }) {
  const { customLogo } = useSite();
  const isSmall = size === 'sm';
  const isLarge = size === 'lg';

  // Crisp dimensions so the boy/girl characters and "Yuva Attire" lettering are clearly readable
  const heightClass = isSmall
    ? 'h-14 sm:h-16 max-w-[180px]'
    : isLarge
    ? 'h-28 sm:h-32 max-w-[320px]'
    : 'h-20 sm:h-24 max-w-[260px] sm:max-w-[320px]';

  return (
    <Link 
      to="/" 
      className={`inline-flex items-center group decoration-transparent shrink-0 transition-transform duration-300 hover:scale-[1.02] ${className}`}
      title="Yuva Attire - Style begins young "
    >
      <img
        src={customLogo || logoImg || '/logo.jpeg'}
        alt="Yuva Attire - Style begins young"
        className={`${heightClass} w-auto object-contain`}
        loading="eager"
      />
    </Link>
  );
}
