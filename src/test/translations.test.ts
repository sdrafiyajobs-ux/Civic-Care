import { describe, expect, it } from 'vitest';
import { LANGUAGES, TRANSLATIONS } from '../i18n/translations';
import { ComplaintPriority, ComplaintStatus, IssueCategory, LanguageCode } from '../types/civic';

const EXPECTED_LANGUAGES: LanguageCode[] = ['en', 'te', 'hi', 'ta', 'kn'];
const EXPECTED_CATEGORIES: IssueCategory[] = [
  'garbage',
  'roads',
  'drainage',
  'water',
  'streetlight',
  'cleanliness',
  'toilets',
  'other',
];
const EXPECTED_STATUSES: ComplaintStatus[] = [
  'submitted',
  'under_review',
  'assigned',
  'in_progress',
  'resolved',
  'verified_closed',
  'reopened',
];
const EXPECTED_PRIORITIES: ComplaintPriority[] = ['low', 'medium', 'high', 'urgent'];

describe('Multi-language translations', () => {
  it('exposes all 5 required languages in selector and translation map', () => {
    expect(LANGUAGES.map((l) => l.code)).toEqual(EXPECTED_LANGUAGES);
    for (const code of EXPECTED_LANGUAGES) {
      expect(TRANSLATIONS[code]).toBeDefined();
    }
  });

  it('provides non-empty strings for all top-level keys, categories, statuses, and priorities in every language', () => {
    const enKeys = Object.keys(TRANSLATIONS.en) as Array<keyof typeof TRANSLATIONS.en>;

    for (const code of EXPECTED_LANGUAGES) {
      const bundle = TRANSLATIONS[code];
      for (const key of enKeys) {
        if (key === 'categories' || key === 'statuses' || key === 'priorities') continue;
        expect(typeof bundle[key]).toBe('string');
        expect((bundle[key] as string).trim().length).toBeGreaterThan(0);
      }

      for (const cat of EXPECTED_CATEGORIES) {
        expect(bundle.categories[cat].trim().length).toBeGreaterThan(0);
      }
      for (const status of EXPECTED_STATUSES) {
        expect(bundle.statuses[status].trim().length).toBeGreaterThan(0);
      }
      for (const priority of EXPECTED_PRIORITIES) {
        expect(bundle.priorities[priority].trim().length).toBeGreaterThan(0);
      }
    }
  });

  it('localizes regional languages beyond English fallback on core navigation and workflows', () => {
    for (const code of ['te', 'hi', 'ta', 'kn'] as LanguageCode[]) {
      expect(TRANSLATIONS[code].tagline).not.toBe(TRANSLATIONS.en.tagline);
      expect(TRANSLATIONS[code].btnReportIssue).not.toBe(TRANSLATIONS.en.btnReportIssue);
      expect(TRANSLATIONS[code].categories.garbage).not.toBe(TRANSLATIONS.en.categories.garbage);
      expect(TRANSLATIONS[code].statuses.verified_closed).not.toBe(
        TRANSLATIONS.en.statuses.verified_closed
      );
    }
  });
});
