import React from 'react';
import { Navbar } from './Navbar';
import { StoryHero } from './StoryHero';
import { StickyStoryTheater } from './StickyStoryTheater';
import { ImpactAndSectors } from './ImpactAndSectors';
import { ClosingHeroAndFooter } from './ClosingHeroAndFooter';

export interface AltsanLandingProps {
  appUrl: string;
  email: string;
  phoneFormatted: string;
  psaraDisclaimer: string;
}

export const AltsanLanding: React.FC<AltsanLandingProps> = ({
  appUrl,
  email,
  phoneFormatted,
  psaraDisclaimer,
}) => {
  return (
    <div className="bg-altsan-grid min-h-screen overflow-x-clip text-[#1E1B4B] antialiased selection:bg-[#FF6B57]/20 selection:text-[#1E1B4B]">
      <Navbar appUrl={appUrl} />
      <StoryHero appUrl={appUrl} />
      <StickyStoryTheater />
      <ImpactAndSectors />
      <ClosingHeroAndFooter
        appUrl={appUrl}
        email={email}
        phoneFormatted={phoneFormatted}
        psaraDisclaimer={psaraDisclaimer}
      />
    </div>
  );
};

export default AltsanLanding;
