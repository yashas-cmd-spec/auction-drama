export interface TeamAssetMeta {
  code: string;
  name: string;
  shortName: string;
  logoUrl: string;
  primaryColor: string;
  secondaryColor: string;
  accentColor: string;
  sourceNote: string;
}

export const IPL_TEAMS_META: TeamAssetMeta[] = [
  {
    code: 'CSK',
    name: 'Chennai Super Kings',
    shortName: 'Super Kings',
    logoUrl: '/assets/teams/CSK.png',
    primaryColor: '#F9CD05',
    secondaryColor: '#0081E9',
    accentColor: '#F59E0B',
    sourceNote: 'Extracted from Team LOGO.png (minor right-edge crop in source banner)',
  },
  {
    code: 'DC',
    name: 'Delhi Capitals',
    shortName: 'Capitals',
    logoUrl: '/assets/teams/DC.png',
    primaryColor: '#004C93',
    secondaryColor: '#EF1B23',
    accentColor: '#3B82F6',
    sourceNote: 'Extracted from Team LOGO.png',
  },
  {
    code: 'GT',
    name: 'Gujarat Titans',
    shortName: 'Titans',
    logoUrl: '/assets/teams/GT.png',
    primaryColor: '#1B2133',
    secondaryColor: '#B69A61',
    accentColor: '#D4AF37',
    sourceNote: 'Extracted from Team LOGO.png',
  },
  {
    code: 'KKR',
    name: 'Kolkata Knight Riders',
    shortName: 'Knight Riders',
    logoUrl: '/assets/teams/KKR.png',
    primaryColor: '#3A225D',
    secondaryColor: '#B3A123',
    accentColor: '#EAB308',
    sourceNote: 'Extracted from Team LOGO.png',
  },
  {
    code: 'LSG',
    name: 'Lucknow Super Giants',
    shortName: 'Super Giants',
    logoUrl: '/assets/teams/LSG.png',
    primaryColor: '#0057E2',
    secondaryColor: '#A72056',
    accentColor: '#F97316',
    sourceNote: 'Extracted from Team LOGO.png',
  },
  {
    code: 'MI',
    name: 'Mumbai Indians',
    shortName: 'Mumbai Indians',
    logoUrl: '/assets/teams/MI.png',
    primaryColor: '#004BA0',
    secondaryColor: '#D1AB3E',
    accentColor: '#38BDF8',
    sourceNote: 'Extracted from Team LOGO.png',
  },
  {
    code: 'PBKS',
    name: 'Punjab Kings',
    shortName: 'Punjab Kings',
    logoUrl: '/assets/teams/PBKS.png',
    primaryColor: '#DD1F2D',
    secondaryColor: '#D7D8DA',
    accentColor: '#EF4444',
    sourceNote: 'Extracted from Team LOGO.png',
  },
  {
    code: 'RR',
    name: 'Rajasthan Royals',
    shortName: 'Royals',
    logoUrl: '/assets/teams/RR.png',
    primaryColor: '#EA1A85',
    secondaryColor: '#254AA5',
    accentColor: '#EC4899',
    sourceNote: 'Extracted from Team LOGO.png (isolated crest on royal medallion)',
  },
  {
    code: 'RCB',
    name: 'Royal Challengers Bengaluru',
    shortName: 'Royal Challengers',
    logoUrl: '/assets/teams/RCB.png',
    primaryColor: '#EC1C24',
    secondaryColor: '#B89742',
    accentColor: '#D4AF37',
    sourceNote: 'Extracted from Team LOGO.png (minor bottom-right overlap in source banner)',
  },
  {
    code: 'SRH',
    name: 'Sunrisers Hyderabad',
    shortName: 'Sunrisers',
    logoUrl: '/assets/teams/SRH.png',
    primaryColor: '#FF822A',
    secondaryColor: '#111111',
    accentColor: '#F97316',
    sourceNote: 'Extracted from Team LOGO.png',
  },
];
