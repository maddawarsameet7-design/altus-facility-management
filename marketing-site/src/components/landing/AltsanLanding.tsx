import React from 'react';
import { Navbar } from './Navbar';
import { ScrollHummingbirdTracker } from './ScrollHummingbirdTracker';
import { StoryHero } from './StoryHero';
import { CommandPortalHero } from './CommandPortalHero';
import { StickyStoryTheater } from './StickyStoryTheater';
import { ComparisonCurtainHero } from './ComparisonCurtainHero';
import { HorizontalFilmstripHero } from './HorizontalFilmstripHero';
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
      <ScrollHummingbirdTracker />
      <div className="bg-bluebird-sky">
        <Navbar appUrl={appUrl} />
        <StoryHero appUrl={appUrl} />
      </div>
      <CommandPortalHero />
      <StickyStoryTheater />
      <ComparisonCurtainHero />
      <HorizontalFilmstripHero />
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
