/**
 * Central business metadata, contact details, and national SEO configuration.
 *
 * RULES:
 * 1. Legal name, address, phone, email, and hours come ONLY from this file.
 * 2. Unavailable fields stay empty ('') and are hidden in the UI & JSON-LD rather than invented.
 * 3. Build fails if any shown field is empty or if any field contains placeholder values.
 */

export interface AddressConfig {
  streetAddress: string;
  addressLocality: string;
  addressRegion: string;
  postalCode: string;
  addressCountry: string;
}

export interface SiteConfig {
  name: string;
  legalName: string;
  tagline: string;
  description: string;
  url: string;
  appUrl: string;
  email: string;
  phone: string;
  phoneFormatted: string;
  whatsapp: string;
  openingHours: string;
  posClaims: {
    kot: { label: string; confirmed: boolean };
    gstEveryBill: { label: string; confirmed: boolean };
    upiCardCash: { label: string; confirmed: boolean };
    billToPhone: { label: string; confirmed: boolean };
    dayEndReport: { label: string; confirmed: boolean };
    staffLogins: { label: string; confirmed: boolean };
    setupHelp: { label: string; confirmed: boolean };
    learnInADay: { label: string; confirmed: boolean };
  };
  national_statement: string;
  active_cities: string[];
  service_regions: string[];
  address: AddressConfig;
  socialLinks: {
    sameAs: string[];
  };
  claims: {
    serviceScope: string;
    staffVerification: string;
    attendanceTracking: string;
    taskVerification: string;
    replacementWorkflow: string;
    qualityAssurance: string;
    psaraExclusionDisclaimer: string;
  };
  navigation: {
    links: Array<{ name: string; href: string }>;
  };
}

const resolvedAppUrl =
  (typeof import.meta !== 'undefined' && import.meta.env?.APP_URL) ||
  (typeof process !== 'undefined' && process.env?.APP_URL) ||
  'https://app.altsan.com';

export const siteConfig: SiteConfig = {
  name: 'Altsan',
  legalName: 'Altsan Facility Services Private Limited',
  tagline: 'Managed housekeeping for societies, hospitals and offices',
  description:
    'Altsan provides managed housekeeping with GPS-checked attendance and photo checklists for housing societies, hospitals and offices. Request a pilot for your site.',
  url: 'https://altsan.com',
  appUrl: resolvedAppUrl,
  email: 'inquiries@altsan.com',
  phone: '',
  phoneFormatted: '',
  whatsapp: '',
  openingHours: '',
  posClaims: {
    kot: { label: 'KOT to kitchen', confirmed: false },
    gstEveryBill: { label: 'CGST/SGST on every bill', confirmed: false },
    upiCardCash: { label: 'UPI, card and cash', confirmed: false },
    billToPhone: { label: "Bill sent to customer's phone", confirmed: false },
    dayEndReport: { label: 'Day-end report', confirmed: false },
    staffLogins: { label: 'Staff logins', confirmed: false },
    setupHelp: { label: 'Setup help and training', confirmed: false },
    learnInADay: { label: 'Learn in a day', confirmed: false },
  },
  national_statement: 'Serving clients across India',
  active_cities: [],
  service_regions: ['India'],
  address: {
    streetAddress: '',
    addressLocality: '',
    addressRegion: '',
    postalCode: '',
    addressCountry: 'IN',
  },
  socialLinks: {
    sameAs: [],
  },
  claims: {
    serviceScope:
      'Managed housekeeping and common-area upkeep for residential societies, hospitals, and offices.',
    staffVerification:
      'Staff onboarding includes identity verification, address checks, and reference screening.',
    attendanceTracking:
      'Workers clock in with a GPS check at your site.',
    taskVerification:
      'Supervisors review photo checklists completed during each shift.',
    replacementWorkflow:
      'When an assigned worker is absent, a reliever offer is sent to standby staff.',
    qualityAssurance:
      'Monthly operational reports are shared with the committee or facility head.',
    psaraExclusionDisclaimer:
      'Altsan provides housekeeping and facility upkeep only; no security guards or PSARA-licensed services.',
  },
  navigation: {
    links: [
      { name: 'Services', href: '/housekeeping' },
      { name: 'How It Works', href: '/how-it-works' },
      { name: 'For Societies', href: '/for-societies' },
      { name: 'About', href: '/about' },
      { name: 'FAQ', href: '/faq' },
      { name: 'Contact', href: '/contact' },
    ],
  },
};

export function hasRealAddress(config: SiteConfig): boolean {
  const addr = config.address;
  if (!addr) return false;
  return Boolean(
    addr.streetAddress &&
      addr.addressLocality &&
      addr.addressRegion &&
      addr.postalCode &&
      addr.addressCountry &&
      !addr.streetAddress.toLowerCase().includes('placeholder') &&
      !addr.streetAddress.toLowerCase().includes('main road, baner')
  );
}

export function hasRealPhone(config: SiteConfig): boolean {
  return Boolean(config.phone && config.phoneFormatted);
}

export function getAreaServed(config: SiteConfig): string[] {
  const base = Array.isArray(config.service_regions) && config.service_regions.length > 0
    ? [...config.service_regions]
    : ['India'];
  const cities = Array.isArray(config.active_cities)
    ? config.active_cities.map((c) => c.trim()).filter(Boolean)
    : [];
  return Array.from(new Set([...base, ...cities]));
}

export function validateSiteConfig(config: SiteConfig): string[] {
  const errors: string[] = [];

  const requiredFields: Array<{ key: string; val: unknown }> = [
    { key: 'name', val: config.name },
    { key: 'legalName', val: config.legalName },
    { key: 'url', val: config.url },
    { key: 'appUrl', val: config.appUrl },
    { key: 'email', val: config.email },
    { key: 'description', val: config.description },
  ];

  for (const { key, val } of requiredFields) {
    if (!val || typeof val !== 'string' || val.trim().length === 0) {
      errors.push(`siteConfig.${key} is required and cannot be empty.`);
    }
  }

  const disallowedTokens = [
    'example.com',
    'localhost',
    'YOUR_',
    'TODO',
    'CHANGEME',
    'placeholder',
    'foo.com',
    'test.com',
    '6700-0000',
    '67000000',
    'Main Road, Baner',
    '411045',
  ];

  function inspectValue(val: unknown, path: string) {
    if (typeof val === 'string') {
      const lower = val.toLowerCase();
      for (const token of disallowedTokens) {
        if (lower.includes(token.toLowerCase())) {
          errors.push(`Disallowed placeholder '${token}' found at siteConfig.${path}: "${val}"`);
        }
      }
    } else if (Array.isArray(val)) {
      val.forEach((item, idx) => inspectValue(item, `${path}[${idx}]`));
    } else if (val && typeof val === 'object') {
      Object.entries(val).forEach(([k, v]) => inspectValue(v, `${path}.${k}`));
    }
  }

  inspectValue(config, 'siteConfig');

  return errors;
}
