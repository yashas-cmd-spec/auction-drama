import React from 'react';

interface BrandLogoProps {
  size?: 'xs' | 'sm' | 'md' | 'lg' | 'xl';
  className?: string;
}

const SIZE_CLASSES: Record<NonNullable<BrandLogoProps['size']>, string> = {
  xs: 'w-9 h-9 rounded-lg p-0.5',
  sm: 'w-11 h-11 rounded-xl p-1',
  md: 'w-16 h-16 rounded-2xl p-1',
  lg: 'w-28 h-28 rounded-2xl p-1.5',
  xl: 'w-48 h-48 sm:w-56 sm:h-56 rounded-3xl p-2',
};

export const BrandLogo: React.FC<BrandLogoProps> = ({ size = 'sm', className = '' }) => {
  return (
    <div
      className={`relative shrink-0 bg-[#ECECEE] border border-amber-400/60 shadow-[0_0_25px_rgba(212,175,55,0.25)] overflow-hidden flex items-center justify-center ${SIZE_CLASSES[size]} ${className}`}
    >
      <img
        src="/assets/branding/Website LOGO.png"
        alt="YCS Presents - Auction Drama Official Logo"
        className="w-full h-full object-contain select-none"
        draggable={false}
      />
    </div>
  );
};
