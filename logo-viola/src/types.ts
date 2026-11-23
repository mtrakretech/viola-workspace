/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

export interface UploadedFile {
  id: string;
  name: string;
  dataUrl: string;
  size: number;
}

export interface LogoQuestionnaire {
  // 1. Business Information
  brandNameEnglish: string;
  brandNameKurdish: string;
  brandNameArabic: string;
  languages: string[];
  industry: string;
  aboutBusiness: string;
  uniqueProposition: string;

  // 2. Brand Personality
  personalityTraits: string[];
  otherPersonality: string;
  keywords: string;

  // 3. Target Audience
  audienceAge: string;
  audienceGender: '' | 'Male' | 'Female' | 'Both';
  audienceLocation: string;
  audienceProfession: string;
  audienceIncome: string;
  audienceOther: string;
  businessType: 'B2B' | 'B2C' | 'Both' | '';

  // 4. Logo Preferences
  logoType: string;
  logoStyle: string[];
  logoInclusion: string;

  // 5. Logo Concept
  logoIdea: string;
  symbolsIncluded: string[];
  customSymbols: string;
  symbolsAvoided: string;

  // 6. Colors
  preferredColors: string;
  avoidedColors: string;
  colorFeelings: string[];

  // 7. Inspiration
  uploadedLogos: UploadedFile[];
  logoLikes: string[];
  customLogoLikes: string;
  inspiringBrands: string;

  // 8. Competitors
  competitorNames: string;
  competitorLinks: string;
  competitorLikesDislikes: string;

  // 9. Logo Usage
  usagePlacements: string[];
  otherUsage: string;

  // 10. Slogan
  slogan: string;

  // 11. Additional Information
  additionalInfo: string;

  // 12. Contact Information
  fullName: string;
  companyName: string;
  phoneWhatsApp: string;
  email: string;
  preferredContact: 'WhatsApp' | 'Email' | 'Phone Call' | '';
}

export interface SubmittedBrief {
  workspaceClientId?: number | null;
  id: string;
  status?: string;
  submittedAt: string;
  data: LogoQuestionnaire;
}

export type SectionId =
  | 'business'
  | 'personality'
  | 'audience'
  | 'preferences'
  | 'concept'
  | 'colors'
  | 'inspiration'
  | 'competitors'
  | 'usage'
  | 'slogan'
  | 'additional'
  | 'contact';

export interface SectionMetadata {
  id: SectionId;
  title: string;
  subtitle: string;
  iconName: string;
}
