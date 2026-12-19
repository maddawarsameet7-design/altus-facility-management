import React from 'react';
import { Navbar } from './Navbar';
import { ScrollHummingbirdTracker } from './ScrollHummingbirdTracker';
import { StoryHero } from './StoryHero';
import { CommandPortalHero } from './CommandPortalHero';
import { StickyStoryTheater } from './StickyStoryTheater';
import { ComparisonCurtainHero } from './ComparisonCurtainHero';
import { HorizontalFilmstripHero } from './HorizontalFilmstripHero';
import { ImpactAndSectors } from './ImpactAndSectors';
import { FaqSection } from './FaqSection';
import { ClosingHeroAndFooter } from './ClosingHeroAndFooter';

export interface AltsanLandingProps {
  appUrl: string;
  email: string;
  phoneFormatted: string;
  nationalStatement: string;
  psaraDisclaimer: string;
  showPosLink?: boolean;
}

export const AltsanLanding: React.FC<AltsanLandingProps> = ({
  appUrl,
  email,
  phoneFormatted,
  nationalStatement,
  psaraDisclaimer,
  showPosLink = false,
}) => {
  return (
    <div className="min-h-screen overflow-x-clip antialiased selection:bg-[#1668E3]/20 selection:text-[#101828]">
      <ScrollHummingbirdTracker />
      <div className="bg-[#0B0D18]">
        <Navbar appUrl={appUrl} />
        <StoryHero appUrl={appUrl} nationalStatement={nationalStatement} />
      </div>
      <CommandPortalHero />
      <StickyStoryTheater />
      <ComparisonCurtainHero />
      <HorizontalFilmstripHero nationalStatement={nationalStatement} />
      <ImpactAndSectors />
      <FaqSection />
      <ClosingHeroAndFooter
        appUrl={appUrl}
        email={email}
        phoneFormatted={phoneFormatted}
        nationalStatement={nationalStatement}
        psaraDisclaimer={psaraDisclaimer}
        showPosLink={showPosLink}
      />
    </div>
  );
};

export default AltsanLanding;
