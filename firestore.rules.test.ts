import fs from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import { escapeCsvCell, sanitizeImageUrl, validateComplaintDraft } from './src/lib/civicLogic';
import { BLUEPRINT_LIMITS } from './src/types/civic';

const rulesPath = path.resolve(process.cwd(), 'firestore.rules');
const blueprintPath = path.resolve(process.cwd(), 'firebase-blueprint.json');
const rulesText = fs.readFileSync(rulesPath, 'utf8');
const blueprintJson = JSON.parse(fs.readFileSync(blueprintPath, 'utf8')) as {
  entities: Record<string, { properties: Record<string, unknown>; required: string[] }>;
  firestore: Record<string, unknown>;
};

describe('Firestore security rules & blueprint contract', () => {
  it('enforces a global default-deny catch-all rule', () => {
    expect(rulesText).toMatch(/match\s+\/\{document=\*\*\}\s*\{\s*allow read, write: if false;\s*\}/);
  });

  it('requires verified email authentication for state-mutating operations', () => {
    expect(rulesText).toContain('request.auth.token.email_verified == true');
    expect(rulesText).toContain('function isVerifiedUser()');
  });

  it('isolates user PII on /users and blocks non-admin role escalation', () => {
    expect(rulesText).toMatch(/match \/users\/\{userId\}[\s\S]*allow get: if isValidId\(userId\) && \(isOwner\(userId\) \|\| isAdmin\(\)\);/);
    expect(rulesText).toMatch(/match \/users\/\{userId\}[\s\S]*allow list: if isAdmin\(\);/);
    expect(rulesText).toContain(
      "incoming().diff(existing()).affectedKeys().hasOnly(['name', 'phone', 'preferredLanguage', 'updatedAt'])"
    );
  });

  it('locks verified_closed complaints against non-admin mutation and requires resolution proof', () => {
    expect(rulesText).toContain("existing().status != 'verified_closed'");
    expect(rulesText).toContain("incoming().status != 'verified_closed'");
    expect(rulesText).toContain("data.status != 'resolved' ||");
    expect(rulesText).toContain('data.resolutionImages.size() >= 1 ||');
    expect(rulesText).toContain('data.resolutionDescription.size() >= 10');
  });

  it('makes audit timeline updates and uploaded media immutable', () => {
    const updateMatches = rulesText.match(/allow update: if false;/g) || [];
    expect(updateMatches.length).toBeGreaterThanOrEqual(2);
  });

  it('enforces Main Admin authority and blocks secondary admins from escalating to admin', () => {
    expect(rulesText).toContain('function isMainAdmin()');
    expect(rulesText).toContain("request.auth.token.email == 'syedshahid1507@gmail.com'");
    expect(rulesText).toContain("existing().role != 'admin'");
    expect(rulesText).toContain("incoming().role != 'admin'");
    expect(rulesText).toContain('allow delete: if isValidId(userId) && isMainAdmin();');
  });

  it('protects /admin_requests with Main Admin approval gate and strict applicant boundaries', () => {
    expect(rulesText).toContain('function isValidAdminRequest(data, requestId)');
    expect(rulesText).toContain('match /admin_requests/{requestId}');
    expect(rulesText).toContain('allow list: if isMainAdmin();');
    expect(rulesText).toContain("incoming().status == 'pending'");
    expect(rulesText).toContain("incoming().status in ['approved', 'rejected']");
    expect(rulesText).toContain(
      "incoming().diff(existing()).affectedKeys().hasOnly(['status', 'reviewedBy', 'reviewNote', 'updatedAt'])"
    );
  });

  it('aligns blueprint collections and required schema entities with Firestore rules', () => {
    expect(Object.keys(blueprintJson.entities)).toEqual(
      expect.arrayContaining([
        'User',
        'StaffMember',
        'Complaint',
        'ComplaintUpdate',
        'Notification',
        'ComplaintMedia',
        'AdminAccessRequest',
      ])
    );
    expect(rulesText).toContain('match /complaints/{complaintId}');
    expect(rulesText).toContain('match /updates/{updateId}');
    expect(rulesText).toContain('match /notifications/{notificationId}');
    expect(rulesText).toContain('match /complaint_media/{mediaId}');
    expect(rulesText).toContain('match /admin_requests/{requestId}');
  });
});

describe('Adversarial input ("Dirty Dozen") boundary validation', () => {
  it('blocks XSS scripts, SVG payloads, and arbitrary remote URLs in image fields', () => {
    const adversarialUrls = [
      'javascript:alert(document.cookie)',
      'JAVASCRIPT:void(0)',
      'data:text/html;base64,PHNjcmlwdD5hbGVydCgxKTwvc2NyaXB0Pg==',
      'data:image/svg+xml,<svg onload="alert(1)"/>',
      'https://attacker.invalid/pixel.png',
      'file:///etc/passwd',
    ];
    for (const url of adversarialUrls) {
      expect(sanitizeImageUrl(url)).toBeNull();
    }
  });

  it('rejects oversized payload strings, NaN coordinates, and formula injection cells', () => {
    const res = validateComplaintDraft({
      title: 'A'.repeat(BLUEPRINT_LIMITS.TITLE_MAX + 1),
      category: 'garbage',
      description: 'B'.repeat(BLUEPRINT_LIMITS.DESCRIPTION_MAX + 1),
      location: 'C'.repeat(BLUEPRINT_LIMITS.LOCATION_MAX + 1),
      area: 'D'.repeat(BLUEPRINT_LIMITS.AREA_MAX + 1),
      latitude: Number.NaN,
      longitude: Number.POSITIVE_INFINITY,
    });
    expect(res.valid).toBe(false);
    expect(Object.keys(res.errors)).toEqual(
      expect.arrayContaining(['title', 'description', 'location', 'area', 'latitude', 'longitude'])
    );

    expect(escapeCsvCell('=HYPERLINK("http://evil","click")')).toMatch(/^"'=HYPERLINK/);
    expect(escapeCsvCell('\t=1+1')).toMatch(/^'\t=1\+1/);
  });
});
