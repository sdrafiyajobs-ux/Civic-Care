# CIVIC CARE — Crowd-Sourced Civic Issue Reporting & Verified Resolution Platform

**CIVIC CARE** connects residents and municipal departments on a transparent, mobile-friendly civic engagement platform. Citizens report local infrastructure and sanitation problems with geotagged photos, track every resolution stage in real time, and verify completion before any ticket can be closed.

## Key Capabilities

- **Citizen Portal**: One-tap GPS detection, interactive map pin selection, camera/gallery photo uploads, 8 civic categories, unique `CC-YYYY-XXXX` complaint IDs, real-time 6-stage timeline tracking, status notifications, and citizen-controlled Verified Closure / Reopen actions.
- **Municipal Staff Portal**: 6-KPI command overview, multi-criteria filtering (category, status, priority, date range, overdue, duplicates, search), Dispatch & Resolution Workbench enforcing mandatory resolution proof, field worker workload visibility, and operations dispatch map.
- **Administrator Analytics & Governance**: Citywide category distribution and resolution velocity charts, interactive issue density hotspot map, department performance tables, municipal staff onboarding, citizen-to-staff role promotion, and formula-safe CSV export.
- **Multi-Language Support**: Live switching across **English**, **Telugu (తెలుగు)**, **Hindi (हिन्दी)**, **Tamil (தமிழ்)**, and **Kannada (ಕನ್ನಡ)** with synchronized HTML `lang` attribute.
- **Interactive Demo Sandbox & Live Cloud Firestore**: Explore all three roles immediately in local Demo Sandbox mode or sign in with Google to persist reports and proof photos in Cloud Firestore.

## Quick Start

```bash
npm install
npm run dev
```

The application serves on `http://localhost:3000`.

## Testing, Type Checking, and Production Build

```bash
# Run unit, security contract, translation, and React UI integration tests
npm test

# TypeScript strict check
npm run lint

# Security rules static audit
npx eslint firestore.rules

# Production build
npm run build
```

## Firebase & Maps Setup

1. **Firebase Project & Firestore**: Configuration is stored in `firebase-applet-config.json` and schema/rules are documented in `firebase-blueprint.json`, `security_spec.md`, and `firestore.rules`.
2. **Authentication**: Google Sign-In is enabled out of the box. To additionally enable Email/Password or Phone OTP sign-in, activate those providers in **Firebase Console → Authentication → Sign-in method**.
3. **Optional Firebase Cloud Messaging (FCM) Push Notifications**: In-app real-time notifications persist automatically in `/notifications`. To add browser push delivery, configure a Web Push certificate (VAPID key) in **Firebase Console → Project Settings → Cloud Messaging** and connect a Cloud Function trigger on `/complaints/{complaintId}` status updates.
4. **Google Maps Platform**: Set `VITE_GOOGLE_MAPS_API_KEY` in your environment (see `.env.example`) for live interactive maps and hotspot markers.
