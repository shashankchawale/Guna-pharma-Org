/**
 * GUNA PHARMA - Brand Configuration
 * Single source of truth for brand constants
 */

export const brandConfig = {
  name: 'GUNA PHARMA',
  tagline: 'Trusted Healthcare, Wherever You Are',
  description: 'Quality-assured healthcare, wellness and skincare essentials for customers and trade buyers worldwide.',

  // Contact & Legal
  contact: {
    phone: '+91 92267 24651',
    email: 'gunapharma4@gmail.com',
    whatsapp: '919226724651',
    address: 'GUNA PHARMA, Registered Office, Mumbai, Maharashtra, India',
  },

  // Legal/Compliance placeholders
  compliance: {
    drugLicenseNumber: 'DL-XXXXXXXXX',
    gstNumber: '27XXXXXXXXXXXXXZX',
    pharmacistName: 'Dr. [Registered Pharmacist Name]',
    pharmacistRegistration: 'MPC-XXXXX',
  },

  // Business
  freeDeliveryThreshold: 50,
  currency: 'USD',
  currencySymbol: '$',

  // Social
  social: {
    instagram: 'https://www.instagram.com/curespheresglobal?knvt=MWQ3bzdkcGkzZTlzeg%3D%3D&utm_source=qr',
    meta: 'https://about.meta.com',
    x: 'https://x.com/gunapharma',
    facebook: 'https://www.facebook.com/share/1Ej2Qk5Ftq/?mibextid=wwXIfr',
    twitter: 'https://x.com/gunapharma',
    youtube: 'https://youtube.com/gunapharma',
  },

  // App
  app: {
    name: 'GUNA PHARMA',
    shortName: 'GUNA PHARMA',
    description: 'Skincare, Medicines & Wellness',
    themeColor: '#2563EB',
    backgroundColor: '#FFFFFF',
  },
} as const;

export type BrandConfig = typeof brandConfig;
