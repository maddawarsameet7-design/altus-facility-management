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
    <div className="min-h-screen overflow-x-clip antialiased selection:bg-[#1668E3]/20 selection:text-[#101828]">
      <div className="bg-bluebird-sky">
        <Navbar appUrl={appUrl} />
        <StoryHero appUrl={appUrl} />
      </div>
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
