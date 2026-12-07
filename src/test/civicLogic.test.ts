import { describe, expect, it } from 'vitest';
import {
  computeDepartmentStats,
  computeStaffKpis,
  escapeCsvCell,
  filterComplaints,
  findNearbyDuplicate,
  hasValidResolutionProof,
  isComplaintOverdue,
  resolveCategoryRouting,
  sanitizeImageUrl,
  serializeComplaintsToCsv,
  validateComplaintDraft,
} from '../lib/civicLogic';
import { ASSET_IMAGES, createSampleComplaints } from '../lib/sampleData';
import { BLUEPRINT_LIMITS, Complaint } from '../types/civic';

describe('sanitizeImageUrl', () => {
  it('permits safe local assets, media references, and valid raster base64 data URLs', () => {
    expect(sanitizeImageUrl(ASSET_IMAGES.beforePothole)).toBe(ASSET_IMAGES.beforePothole);
    expect(sanitizeImageUrl('media:media_123_abc-9')).toBe('media:media_123_abc-9');
    const jpegDataUrl = 'data:image/jpeg;base64,/9j/4AAQSkZJRgABAQAAAQABAAD=';
    expect(sanitizeImageUrl(jpegDataUrl)).toBe(jpegDataUrl);
    const pngDataUrl = 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNk+A8AAQUBAScY42YAAAAASUVORK5CYII=';
    expect(sanitizeImageUrl(pngDataUrl)).toBe(pngDataUrl);
  });

  it('rejects XSS schemes, SVG payloads, path traversal, external hosts, and oversized data URLs', () => {
    expect(sanitizeImageUrl('javascript:alert(1)')).toBeNull();
    expect(sanitizeImageUrl('data:text/html,<script>alert(1)</script>')).toBeNull();
    expect(sanitizeImageUrl('data:image/svg+xml;base64,PHN2ZyBvbmxvYWQ9YWxlcnQoMSk+')).toBeNull();
    expect(sanitizeImageUrl('/src/assets/images/../../etc/passwd.jpg')).toBeNull();
    expect(sanitizeImageUrl('https://evil.example.com/tracker.jpg')).toBeNull();
    expect(sanitizeImageUrl('')).toBeNull();

    const oversized = `data:image/jpeg;base64,${'A'.repeat(BLUEPRINT_LIMITS.MEDIA_DATA_URL_MAX + 50)}`;
    expect(sanitizeImageUrl(oversized)).toBeNull();
  });
});

describe('validateComplaintDraft', () => {
  const validDraft = {
    title: 'Broken water pipe flooding street corner',
    category: 'water' as const,
    description: 'Clean drinking water has been gushing out of the valve chamber for three hours.',
    location: 'Main Road Junction 4, Near Bus Stop',
    area: 'Ward 15 · South Zone',
    latitude: 17.385,
    longitude: 78.4867,
    photoDataUrls: [ASSET_IMAGES.beforePothole],
  };

  it('accepts a valid complaint draft within blueprint bounds', () => {
    const res = validateComplaintDraft(validDraft);
    expect(res.valid).toBe(true);
    expect(res.errors).toEqual({});
  });

  it('rejects missing/oversized text fields, invalid coordinates, and unsafe photos', () => {
    const res = validateComplaintDraft({
      ...validDraft,
      title: 'Hi',
      description: 'Bad',
      location: 'X',
      area: 'A',
      latitude: 120,
      longitude: -200,
      photoDataUrls: ['javascript:alert(1)'],
    });
    expect(res.valid).toBe(false);
    expect(res.errors.title).toBeDefined();
    expect(res.errors.description).toBeDefined();
    expect(res.errors.location).toBeDefined();
    expect(res.errors.area).toBeDefined();
    expect(res.errors.latitude).toBeDefined();
    expect(res.errors.longitude).toBeDefined();
    expect(res.errors.photos).toBeDefined();
  });

  it('rejects more than the maximum allowed photo count', () => {
    const res = validateComplaintDraft({
      ...validDraft,
      photoDataUrls: [
        ASSET_IMAGES.beforePothole,
        ASSET_IMAGES.afterRoad,
        ASSET_IMAGES.beforeGarbage,
        ASSET_IMAGES.afterCleanStreet,
      ],
    });
    expect(res.valid).toBe(false);
    expect(res.errors.photos).toContain(String(BLUEPRINT_LIMITS.IMAGE_LIST_MAX));
  });
});

describe('isComplaintOverdue', () => {
  const samples = createSampleComplaints();
  const base = samples[2]; // CC-2026-1003 in_progress

  it('flags open complaints whose due timestamp is in the past', () => {
    const now = base.dueAtMs + 60_000;
    expect(isComplaintOverdue(base, now)).toBe(true);
  });

  it('does not flag future due dates or resolved/verified_closed complaints', () => {
    expect(isComplaintOverdue(base, base.dueAtMs - 60_000)).toBe(false);
    const resolved: Complaint = { ...base, status: 'resolved' };
    const verified: Complaint = { ...base, status: 'verified_closed' };
    expect(isComplaintOverdue(resolved, base.dueAtMs + 60_000)).toBe(false);
    expect(isComplaintOverdue(verified, base.dueAtMs + 60_000)).toBe(false);
  });
});

describe('findNearbyDuplicate', () => {
  const samples = createSampleComplaints();

  it('detects an open complaint in the same category within 250m', () => {
    // CC-2026-1002 is garbage at 17.386, 78.491 (status: resolved, not verified_closed)
    const dup = findNearbyDuplicate(samples, 'garbage', { lat: 17.3862, lng: 78.4911 }, 250);
    expect(dup).toBeDefined();
    expect(dup?.category).toBe('garbage');
  });

  it('ignores closed complaints, different categories, and far locations', () => {
    // CC-2026-1001 is roads at 17.402, 78.478 but status is verified_closed
    expect(findNearbyDuplicate(samples, 'roads', { lat: 17.402, lng: 78.478 }, 250)).toBeUndefined();
    // Different category near CC-2026-1002
    expect(findNearbyDuplicate(samples, 'water', { lat: 17.386, lng: 78.491 }, 250)).toBeUndefined();
    // Same category far away (>5km)
    expect(findNearbyDuplicate(samples, 'garbage', { lat: 17.5, lng: 78.6 }, 250)).toBeUndefined();
  });
});

describe('resolveCategoryRouting', () => {
  it('routes urgent, high, and medium categories to the right departments and SLA windows', () => {
    const fixedNow = 1_700_000_000_000;
    const water = resolveCategoryRouting('water', fixedNow);
    expect(water.department).toBe('Water Supply');
    expect(water.priority).toBe('urgent');
    expect(water.dueAtMs).toBe(fixedNow + 24 * 3600 * 1000);

    const roads = resolveCategoryRouting('roads', fixedNow);
    expect(roads.department).toBe('Roads & Infrastructure');
    expect(roads.priority).toBe('high');
    expect(roads.dueAtMs).toBe(fixedNow + 48 * 3600 * 1000);

    const streetlight = resolveCategoryRouting('streetlight', fixedNow);
    expect(streetlight.department).toBe('Street Lighting');
    expect(streetlight.priority).toBe('medium');
    expect(streetlight.dueAtMs).toBe(fixedNow + 72 * 3600 * 1000);
  });
});

describe('hasValidResolutionProof', () => {
  it('requires at least one proof photo or a detailed resolution description >= 10 chars', () => {
    expect(
      hasValidResolutionProof({ existingImages: [], newImages: [], description: 'Fixed' })
    ).toBe(false);
    expect(
      hasValidResolutionProof({
        existingImages: [],
        newImages: [],
        description: 'Replaced damaged LED ballast and tested illumination across poles 21-24.',
      })
    ).toBe(true);
    expect(
      hasValidResolutionProof({
        existingImages: [ASSET_IMAGES.afterRoad],
        newImages: [],
        description: '',
      })
    ).toBe(true);
    expect(
      hasValidResolutionProof({
        existingImages: [],
        newImages: ['media:proof_1'],
        description: '',
      })
    ).toBe(true);
  });
});

describe('KPIs, filtering, and department stats', () => {
  const samples = createSampleComplaints();

  it('computes accurate centralized KPIs for staff dashboard', () => {
    const kpis = computeStaffKpis(samples);
    expect(kpis.total).toBe(7);
    expect(kpis.newlySubmitted).toBe(1); // CC-2026-1006
    expect(kpis.pending).toBe(4); // submitted, under_review, assigned, reopened
    expect(kpis.inProgress).toBe(1); // CC-2026-1003
    expect(kpis.resolved).toBe(2); // CC-2026-1001, CC-2026-1002
    expect(kpis.overdue).toBe(2); // CC-2026-1003, CC-2026-1006
  });

  it('filters complaints by category, status, priority, date range, overdue, duplicate, and search', () => {
    expect(filterComplaints(samples, { category: 'garbage' })).toHaveLength(2);
    expect(filterComplaints(samples, { status: 'reopened' })).toHaveLength(1);
    expect(filterComplaints(samples, { priority: 'urgent' })).toHaveLength(2);
    expect(filterComplaints(samples, { onlyOverdue: true })).toHaveLength(2);
    expect(filterComplaints(samples, { onlyDuplicates: true })).toHaveLength(1);
    expect(filterComplaints(samples, { dateRange: '24h' })).toHaveLength(2); // 1004 (14h), 1005 (18h)
    expect(filterComplaints(samples, { search: 'Kavitha' })).toHaveLength(1);
    expect(filterComplaints(samples, { search: 'CC-2026-1001' })).toHaveLength(1);
  });

  it('aggregates department-wise workload stats cleanly', () => {
    const stats = computeDepartmentStats(samples);
    const waste = stats.find((s) => s.dept === 'Waste Management');
    expect(waste?.total).toBe(2);
    expect(waste?.resolved).toBe(1);
    expect(waste?.pending).toBe(1);
    expect(waste?.overdue).toBe(1);
  });
});

describe('CSV export & formula injection protection', () => {
  it('neutralizes spreadsheet formula injection prefixes and escapes quotes/commas', () => {
    expect(escapeCsvCell('=CMD("calc")')).toBe(`'=CMD(""calc"")`.startsWith('"') ? `"'=CMD(""calc"")"` : `"'=CMD(""calc"")"` );
    expect(escapeCsvCell('=SUM(A1:A10)')).toBe("'=SUM(A1:A10)");
    expect(escapeCsvCell('+1234')).toBe("'+1234");
    expect(escapeCsvCell('-500')).toBe("'-500");
    expect(escapeCsvCell('@admin')).toBe("'@admin");
    expect(escapeCsvCell('Main Road, Ward 4')).toBe('"Main Road, Ward 4"');
  });

  it('serializes complaints into a valid multi-line CSV with header row', () => {
    const samples = createSampleComplaints();
    const csv = serializeComplaintsToCsv(samples.slice(0, 2));
    const lines = csv.split('\n');
    expect(lines).toHaveLength(3);
    expect(lines[0]).toContain('Complaint ID,Category,Title');
    expect(lines[1]).toContain('CC-2026-1001');
    expect(lines[2]).toContain('CC-2026-1002');
  });
});
