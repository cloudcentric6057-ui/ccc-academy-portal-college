import { studentTrailheadService } from '../portal.service.js';

export const TRAILBLAZER_RANKS = [
  { name: 'Scout', minPoints: 0, minBadges: 0 },
  { name: 'Hiker', minPoints: 200, minBadges: 1 },
  { name: 'Explorer', minPoints: 3000, minBadges: 5 },
  { name: 'Adventurer', minPoints: 9000, minBadges: 10 },
  { name: 'Mountaineer', minPoints: 18000, minBadges: 25 },
  { name: 'Expeditioner', minPoints: 35000, minBadges: 50 },
  { name: 'Ranger', minPoints: 50000, minBadges: 100 },
  { name: 'Double Star Ranger', minPoints: 100000, minBadges: 200 },
  { name: 'Triple Star Ranger', minPoints: 150000, minBadges: 300 },
  { name: 'Four Star Ranger', minPoints: 200000, minBadges: 400 },
  { name: 'Five Star Ranger', minPoints: 250000, minBadges: 500 },
  { name: 'All Star Ranger', minPoints: 300000, minBadges: 600 },
];

const HANDLE_REGEX = /^[A-Za-z0-9._-]{2,80}$/;

export function parseTrailblazerInput(raw = '') {
  const trimmed = String(raw || '').trim();
  if (!trimmed) {
    return { valid: false, error: 'Trailblazer username or profile URL is required.' };
  }

  let candidate = trimmed;
  if (/^https?:\/\//i.test(trimmed)) {
    try {
      const parsed = new URL(trimmed);
      const host = parsed.hostname.toLowerCase();
      if (
        host !== 'salesforce.com' &&
        host !== 'www.salesforce.com' &&
        host !== 'trailblazer.me' &&
        host !== 'www.trailblazer.me'
      ) {
        return {
          valid: false,
          error: 'URL must be a valid salesforce.com/trailblazer/<username> or trailblazer.me link.',
        };
      }
      const parts = parsed.pathname.split('/').filter(Boolean);
      if (parts.length >= 2 && (parts[0].toLowerCase() === 'trailblazer' || parts[0].toLowerCase() === 'id')) {
        candidate = parts[1];
      } else if (parts.length === 1 && parts[0].toLowerCase() !== 'trailblazer') {
        candidate = parts[0];
      } else {
        return { valid: false, error: 'Could not extract Trailblazer username from URL.' };
      }
    } catch {
      return { valid: false, error: 'Enter a valid Trailblazer profile URL or username.' };
    }
  } else {
    candidate = candidate.replace(/^@/, '');
  }

  if (!HANDLE_REGEX.test(candidate)) {
    return {
      valid: false,
      error: 'Enter a valid handle (2–80 letters, numbers, dots, hyphens, or underscores).',
    };
  }

  return {
    valid: true,
    username: candidate,
    profileUrl: `https://www.salesforce.com/trailblazer/${encodeURIComponent(candidate)}`,
  };
}

export function formatTrailheadMetric(value, suffix = '') {
  if (value === null || value === undefined || Number.isNaN(Number(value))) {
    return 'Not Available';
  }
  const formatted = Number(value).toLocaleString();
  return suffix ? `${formatted}${suffix}` : formatted;
}

export const trailheadIntegrationService = {
  getProfile: () => studentTrailheadService.profile(),
  connect: (input) => studentTrailheadService.connect(input),
  verify: (input) => studentTrailheadService.verify(input),
  updateProfile: (data) => studentTrailheadService.updateProfile(data),
  disconnect: () => studentTrailheadService.disconnect(),
  sync: (exportData) => studentTrailheadService.sync(exportData),
  getSyncStatus: () => studentTrailheadService.syncStatus(),
  getBadges: (params) => studentTrailheadService.badges(params),
  getSuperbadges: (params) => studentTrailheadService.superbadges(params),
  getCertifications: () => studentTrailheadService.certifications(),
  getSkills: () => studentTrailheadService.skills(),
};
