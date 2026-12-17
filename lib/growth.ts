export const sites = {
  emscodesim: 'EMSCodeSim',
  fireopssim: 'FireOpsSim',
  responderroadmap: 'Responder Roadmap',
} as const;
export type SiteId = keyof typeof sites;

export const channels = {
  instagram: {label: 'Instagram', medium: 'organic_social'},
  facebook: {label: 'Facebook', medium: 'organic_social'},
  linkedin: {label: 'LinkedIn', medium: 'organic_social'},
  newsletter: {label: 'Email newsletter', medium: 'email'},
  classroom: {label: 'Classroom / LMS', medium: 'lms'},
} as const;
export type ChannelId = keyof typeof channels;

export const promotions = {
  emt_breathing: {site: 'emscodesim', title: 'EMT breathing scenario', audience: 'EMT students and new EMTs', pitch: 'Give them the dispatch and ask what they would assess first.', url: 'https://emscodesim.com/emt-scenario-practice?case=breathing'},
  emt_classroom: {site: 'emscodesim', title: 'EMT classroom pack', audience: 'EMT instructors', pitch: 'Share the free student handout before the next skills lab.', url: 'https://emscodesim.com/emt-classroom-pack'},
  pcr_examples: {site: 'emscodesim', title: 'PCR narrative examples', audience: 'EMT students and field training officers', pitch: 'Show how the same fictional call reads in SOAP, CHART and chronological formats.', url: 'https://emscodesim.com/ems-report-writing-class#pcr-examples'},
  ems_ce_planner_2027: {site: 'emscodesim', title: '2027 EMS Continuing Education Planner', audience: 'EMS professionals and agency educators', pitch: 'Share the free editable planner for organizing verified CE and renewal deadlines.', url: 'https://emscodesim.com/2027-ems-continuing-education-planner.html'},
  training_kit_2027: {site: 'fireopssim', title: '2027 Department Training Starter Kit', audience: 'Fire and EMS training officers', pitch: 'Share the free calendar and workbook when departments plan their training year.', url: 'https://fireopssim.com/2027-department-training-starter-kit?source=fireopssim'},
  personal_roadmap: {site: 'responderroadmap', title: 'Responder Roadmap app', audience: 'Firefighters and EMS professionals', pitch: 'Show how to keep certifications and training history in one place.', url: 'https://responderroadmap.com/'},
} as const;
export type PromotionId = keyof typeof promotions;

export const promotionIds = Object.keys(promotions) as PromotionId[];
export const channelIds = Object.keys(channels) as ChannelId[];

export function campaignCode(promotion: PromotionId, channel: ChannelId) {
  return `rbc.${promotion}.${channel}`;
}

export function readCampaign(code: unknown, site: string) {
  if (typeof code !== 'string') return null;
  const parts = code.split('.');
  const [, promotion, channel] = parts as [string, PromotionId, ChannelId];
  if (parts.length !== 3 || parts[0] !== 'rbc' ||
      !Object.prototype.hasOwnProperty.call(promotions, promotion) || !Object.prototype.hasOwnProperty.call(channels, channel) ||
      promotions[promotion].site !== site) return null;
  return {promotion, channel};
}

export function campaignLink(promotion: PromotionId, channel: ChannelId) {
  const url = new URL(promotions[promotion].url);
  url.searchParams.set('utm_source', channel);
  url.searchParams.set('utm_medium', channels[channel].medium);
  url.searchParams.set('utm_campaign', promotion);
  url.searchParams.set('rbc_campaign', campaignCode(promotion, channel));
  if (promotion === 'emt_breathing' && ['instagram', 'facebook', 'linkedin'].includes(channel)) {
    url.searchParams.set('origin', 'social');
  }
  return url.toString();
}

