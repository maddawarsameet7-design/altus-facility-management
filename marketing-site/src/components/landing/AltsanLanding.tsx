import React from 'react';
import { Navbar } from './Navbar';
import { HeroSection } from './HeroSection';
import { MarqueeAndMetrics } from './MarqueeAndMetrics';
import { OperationsTimeline } from './OperationsTimeline';
import { BentoDifferentiators } from './BentoDifferentiators';
import { StaffingEstimatorAndFooter } from './StaffingEstimatorAndFooter';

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
    <div className="bg-altsan-grid min-h-screen text-[#1E1B4B] antialiased selection:bg-[#FF6B57]/20 selection:text-[#1E1B4B]">
      <Navbar appUrl={appUrl} />
      <HeroSection />
      <MarqueeAndMetrics />
      <OperationsTimeline />
      <BentoDifferentiators />
      <StaffingEstimatorAndFooter
        appUrl={appUrl}
        email={email}
        phoneFormatted={phoneFormatted}
        psaraDisclaimer={psaraDisclaimer}
      />
    </div>
  );
};

export default AltsanLanding;

