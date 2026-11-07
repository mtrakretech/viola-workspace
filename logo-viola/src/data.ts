/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { LogoQuestionnaire, SectionMetadata } from './types';

export const INITIAL_FORM_DATA: LogoQuestionnaire = {
  brandNameEnglish: '',
  brandNameKurdish: '',
  brandNameArabic: '',
  languages: [],
  industry: '',
  aboutBusiness: '',
  uniqueProposition: '',
  personalityTraits: [],
  otherPersonality: '',
  keywords: '',
  audienceAge: '',
  audienceGender: '',
  audienceLocation: '',
  audienceProfession: '',
  audienceIncome: '',
  audienceOther: '',
  businessType: '',
  logoType: '',
  logoStyle: [],
  logoInclusion: '',
  logoIdea: '',
  symbolsIncluded: [],
  customSymbols: '',
  symbolsAvoided: '',
  preferredColors: '',
  avoidedColors: '',
  colorFeelings: [],
  uploadedLogos: [],
  logoLikes: [],
  customLogoLikes: '',
  inspiringBrands: '',
  competitorNames: '',
  competitorLinks: '',
  competitorLikesDislikes: '',
  usagePlacements: [],
  otherUsage: '',
  slogan: '',
  additionalInfo: '',
  fullName: '',
  companyName: '',
  phoneWhatsApp: '',
  email: '',
  preferredContact: '',
};

export const SECTIONS: SectionMetadata[] = [
  {
    id: 'business',
    title: '1. Business Info',
    subtitle: 'Tell us about your brand and products',
    iconName: 'Building2',
  },
  {
    id: 'personality',
    title: '2. Brand Personality',
    subtitle: 'How would you describe your brand voice?',
    iconName: 'Sparkles',
  },
  {
    id: 'audience',
    title: '3. Target Audience',
    subtitle: 'Who are your primary customers?',
    iconName: 'Users',
  },
  {
    id: 'preferences',
    title: '4. Logo Preferences',
    subtitle: 'Select the style and format you like',
    iconName: 'Palette',
  },
  {
    id: 'concept',
    title: '5. Logo Concept',
    subtitle: 'Your existing ideas and symbols',
    iconName: 'Lightbulb',
  },
  {
    id: 'colors',
    title: '6. Colors & Vibe',
    subtitle: 'Preferred palettes and emotional tone',
    iconName: 'Paintbrush',
  },
  {
    id: 'inspiration',
    title: '7. Inspiration',
    subtitle: 'Upload examples and write inspirations',
    iconName: 'Image',
  },
  {
    id: 'competitors',
    title: '8. Competitors',
    subtitle: 'Who else is in your industry space?',
    iconName: 'Target',
  },
  {
    id: 'usage',
    title: '9. Logo Usage',
    subtitle: 'Where will the logo be placed?',
    iconName: 'MonitorSmartphone',
  },
  {
    id: 'slogan',
    title: '10. Slogan / Tagline',
    subtitle: 'Any taglines or copy to include',
    iconName: 'MessageSquareText',
  },
  {
    id: 'additional',
    title: '11. Additional details',
    subtitle: 'Requirements or special requests',
    iconName: 'PlusCircle',
  },
  {
    id: 'contact',
    title: '12. Contact details',
    subtitle: 'How can we reach out to you?',
    iconName: 'UserCheck',
  },
];

export const LANGUAGE_OPTIONS = [
  'English',
  'Kurdish',
  'Arabic',
];

export const PERSONALITY_OPTIONS = [
  'Modern',
  'Luxury',
  'Premium',
  'Minimal',
  'Professional',
  'Friendly',
  'Creative',
  'Bold',
  'Elegant',
  'Innovative',
  'Corporate',
  'Traditional',
  'Powerful',
  'Fun',
  'Youthful',
];

export const LOGO_TYPE_OPTIONS = [
  'Wordmark',
  'Lettermark',
  'Monogram',
  'Icon',
  'Symbol',
  'Abstract',
  'Emblem',
  'Combination Mark',
  'Mascot',
  "I'm not sure (Designer Recommendation)",
];

export const LOGO_STYLE_OPTIONS = [
  'Minimal',
  'Luxury',
  'Geometric',
  'Modern',
  'Vintage',
  'Corporate',
  'Futuristic',
  'Elegant',
  'Handcrafted',
  'Simple',
  'Bold',
];

export const LOGO_INCLUSION_OPTIONS = [
  'Icon + Text',
  'Text Only',
  'Icon Only',
  'Initial Letters',
  'Designer Recommendation',
];

export const SYMBOL_OPTIONS = [
  'Mountain',
  'Lion',
  'Shield',
  'Building',
  'Leaf',
  'Letter',
  'Camera',
  'Car',
  'Bird',
  'Star',
  'Crown',
];

export const COLOR_FEELING_OPTIONS = [
  'Luxury',
  'Trust',
  'Energy',
  'Nature',
  'Innovation',
  'Strength',
  'Calm',
  'Premium',
  'Creativity',
];

export const LOGO_LIKE_OPTIONS = [
  'Typography',
  'Simplicity',
  'Colors',
  'Layout',
  'Icon',
  'Luxury feel',
  'Minimalism',
];

export const USAGE_OPTIONS = [
  'Website',
  'Social Media',
  'Business Cards',
  'Packaging',
  'Signboard',
  'Uniform',
  'Mobile App',
  'Vehicle Branding',
  'Product Labels',
  'Advertising',
];

export const CONTACT_METHOD_OPTIONS = ['WhatsApp', 'Email', 'Phone Call'];
