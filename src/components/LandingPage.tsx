import React from 'react';
import {
  ArrowRight,
  Building2,
  Camera,
  CheckCircle2,
  MapPin,
  Search,
  ShieldCheck,
  UserCheck,
} from 'lucide-react';
import { useCivic } from '../context/CivicContext';
import { ASSET_IMAGES, createSampleComplaints } from '../lib/sampleData';
import { AppPortalView } from '../types/civic';
import { CivicPhoto } from './CivicPhoto';

interface LandingPageProps {
  onOpenAuth: (target?: AppPortalView) => void;
  onQuickReport: () => void;
}

export function LandingPage({ onOpenAuth, onQuickReport }: LandingPageProps) {
  const { t, complaints, staffList, setPortalView, isSignedIn, enterSandboxMode } = useCivic();

  const referenceList = complaints.length > 0 ? complaints : createSampleComplaints();
  const totalReported = referenceList.length + 1240;
  const verifiedClosed =
    referenceList.filter((c) => c.status === 'verified_closed' || c.status === 'resolved').length + 1098;
  const activeCrews = Math.max(staffList.length, 6) + 28;

  return (
    <div className="bg-[#F8FAF9]">
      {/* Hero Split Section */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 pt-10 pb-12 lg:pt-16 lg:pb-16">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-12 items-stretch">
          <div className="lg:col-span-6 flex flex-col justify-center">
            <p className="text-sm font-semibold text-[#0F5132] mb-3">{t.tagline}</p>
            <h1
              className="font-display font-extrabold text-slate-950 tracking-tight leading-[1.1] mb-5"
              style={{ fontSize: 'clamp(2.25rem, 4vw, 3.5rem)', textWrap: 'balance' }}
            >
              {t.heroTitle}
            </h1>
            <p className="text-base text-slate-600 leading-relaxed max-w-xl mb-8">
              {t.heroSubtitle}
            </p>

            {/* Primary CTA + Clean Secondary Links */}
            <div className="flex flex-wrap items-center gap-3.5 mb-8">
              <button
                type="button"
                onClick={onQuickReport}
                className="inline-flex items-center gap-2.5 px-6 py-3.5 rounded-xl bg-[#0F5132] text-white text-sm font-semibold hover:bg-[#0B3D25] transition-colors whitespace-nowrap"
              >
                {t.btnReportIssue}
                <ArrowRight className="w-4 h-4" />
              </button>

              <button
                type="button"
                onClick={() => setPortalView('track')}
                className="inline-flex items-center gap-2 px-5 py-3.5 rounded-xl bg-white border border-slate-300 text-slate-800 text-sm font-semibold hover:bg-slate-50 transition-colors whitespace-nowrap"
              >
                <Search className="w-4 h-4 text-[#0F5132]" />
                {t.btnTrackComplaint}
              </button>
            </div>

            {/* Role Portals Entry Strip */}
            <div className="pt-6 border-t border-slate-200 flex flex-wrap items-center gap-x-6 gap-y-2 text-sm">
              <button
                type="button"
                onClick={() => (isSignedIn ? setPortalView('citizen') : onOpenAuth('citizen'))}
                className="inline-flex items-center gap-1.5 font-semibold text-slate-800 hover:text-[#0F5132] transition-colors whitespace-nowrap"
              >
                <UserCheck className="w-4 h-4 text-[#0F5132]" />
                {t.btnCitizenLogin}
              </button>
              <span aria-hidden="true" className="text-slate-300">/</span>
              <button
                type="button"
                onClick={() => onOpenAuth('staff')}
                className="inline-flex items-center gap-1.5 font-semibold text-slate-800 hover:text-[#0F5132] transition-colors whitespace-nowrap"
              >
                <Building2 className="w-4 h-4 text-blue-700" />
                {t.btnStaffLogin}
              </button>
              <span aria-hidden="true" className="text-slate-300">/</span>
              <button
                type="button"
                onClick={() => enterSandboxMode('citizen')}
                className="font-semibold text-[#0F5132] hover:underline whitespace-nowrap"
              >
                {t.btnTrySandbox}
              </button>
            </div>
          </div>

          <div className="lg:col-span-6">
            <div className="h-full min-h-[300px] lg:min-h-[440px] rounded-2xl overflow-hidden border border-slate-200 bg-white relative">
              <CivicPhoto
                src={ASSET_IMAGES.heroCity}
                alt="Clean green metropolitan avenue with paved roads, pedestrian sidewalks, and solar streetlights"
                className="w-full h-full object-cover"
              />
              <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-slate-950/85 via-slate-950/45 to-transparent p-6 text-white">
                <p className="text-xs font-medium text-emerald-200 mb-1">
                  Transparent Civic Governance · 5 Regional Languages
                </p>
                <p className="text-sm font-medium text-white/95 max-w-md">
                  Geotagged evidence, automated municipal routing, and mandatory citizen verification before closure.
                </p>
              </div>
            </div>
          </div>
        </div>

        {/* Full-Width Civic Impact KPI Row */}
        <div className="mt-10 bg-white border border-slate-200 rounded-2xl grid grid-cols-2 lg:grid-cols-4 divide-y lg:divide-y-0 lg:divide-x divide-slate-200">
          <div className="p-6">
            <p className="text-xs font-medium text-slate-500 mb-1">{t.statTotalReported}</p>
            <p className="text-3xl font-extrabold font-mono tabular-nums text-slate-950">
              {totalReported.toLocaleString()}
            </p>
            <p className="text-xs text-slate-500 mt-1">Across 8 civic infrastructure categories</p>
          </div>
          <div className="p-6">
            <p className="text-xs font-medium text-slate-500 mb-1">{t.statVerifiedClosed}</p>
            <p className="text-3xl font-extrabold font-mono tabular-nums text-[#0F5132]">
              {verifiedClosed.toLocaleString()}
            </p>
            <p className="text-xs text-slate-500 mt-1">Confirmed with after-resolution proof</p>
          </div>
          <div className="p-6">
            <p className="text-xs font-medium text-slate-500 mb-1">{t.statAvgResolution}</p>
            <p className="text-3xl font-extrabold font-mono tabular-nums text-slate-950">28.4 hrs</p>
            <p className="text-xs text-slate-500 mt-1">Down 42% with automated dispatch</p>
          </div>
          <div className="p-6">
            <p className="text-xs font-medium text-slate-500 mb-1">{t.statActiveCrews}</p>
            <p className="text-3xl font-extrabold font-mono tabular-nums text-blue-700">{activeCrews}</p>
            <p className="text-xs text-slate-500 mt-1">7 municipal departments connected</p>
          </div>
        </div>
      </section>

      {/* Mechanism: 4 Transparent Steps */}
      <section className="bg-white border-y border-slate-200 py-16">
        <div className="max-w-7xl mx-auto px-4 sm:px-6">
          <div className="max-w-2xl mb-10">
            <h2 className="text-2xl sm:text-3xl font-bold text-slate-950 tracking-tight mb-2">
              {t.landingHowTitle}
            </h2>
            <p className="text-sm text-slate-600">
              Built so any resident—regardless of technical background—can log a civic issue in under 45 seconds.
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
            {[
              {
                num: '01.',
                icon: Camera,
                title: 'Capture Photo & GPS Pin',
                desc: 'Snap an issue with camera or gallery upload, detect GPS automatically, or tap the exact spot on Google Maps.',
              },
              {
                num: '02.',
                icon: MapPin,
                title: 'Auto-Route & Flag Duplicates',
                desc: 'Reports receive a unique ID, route to the right department, and flag nearby duplicate issues within 250m.',
              },
              {
                num: '03.',
                icon: Building2,
                title: 'Dispatch & Field Execution',
                desc: 'Municipal officers assign crews, monitor overdue SLAs, and post live work updates with completion photos.',
              },
              {
                num: '04.',
                icon: ShieldCheck,
                title: 'Citizen Verified Closure',
                desc: 'Citizens inspect before-and-after proof and either confirm Verified & Closed or reopen unresolved work.',
              },
            ].map((step) => {
              const Icon = step.icon;
              return (
                <div key={step.num} className="p-6 rounded-2xl border border-slate-200 bg-[#FAFCFB]">
                  <div className="flex items-center justify-between mb-4">
                    <span className="font-mono text-sm font-bold text-[#0F5132]">{step.num}</span>
                    <Icon className="w-5 h-5 text-slate-600" />
                  </div>
                  <h3 className="text-base font-bold text-slate-900 mb-2">{step.title}</h3>
                  <p className="text-sm text-slate-600 leading-relaxed">{step.desc}</p>
                </div>
              );
            })}
          </div>
        </div>
      </section>

      {/* Proof of Impact: Before & After Resolution Showcase */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 py-16">
        <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 mb-10">
          <div className="max-w-2xl">
            <h2 className="text-2xl sm:text-3xl font-bold text-slate-950 tracking-tight mb-2">
              {t.landingProofTitle}
            </h2>
            <p className="text-sm text-slate-600">{t.landingProofSubtitle}</p>
          </div>
          <button
            type="button"
            onClick={() => setPortalView('track')}
            className="inline-flex items-center gap-2 text-sm font-semibold text-[#0F5132] hover:underline whitespace-nowrap shrink-0"
          >
            Inspect live tracking timeline
            <ArrowRight className="w-4 h-4" />
          </button>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
          {/* Case Study 1: Road Pothole Repair */}
          <article className="bg-white border border-slate-200 rounded-2xl p-6">
            <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500 font-mono mb-2">
              <span className="font-semibold text-slate-900">CC-2026-1001</span>
              <span aria-hidden="true">·</span>
              <span>Roads & Infrastructure</span>
              <span aria-hidden="true">·</span>
              <span className="text-[#0F5132] font-semibold">Verified & Closed in 31 hrs</span>
            </div>
            <h3 className="text-lg font-bold text-slate-900 mb-4">
              Sector B Crossroad Pothole Resurfacing
            </h3>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <p className="text-xs font-medium text-slate-500 mb-1.5">{t.beforeLabel}</p>
                <CivicPhoto
                  src={ASSET_IMAGES.beforePothole}
                  alt="Before repair: rain-filled pothole along urban curb"
                  className="w-full h-44 object-cover rounded-xl border border-slate-200"
                />
              </div>
              <div>
                <p className="text-xs font-medium text-[#0F5132] mb-1.5">{t.afterLabel}</p>
                <CivicPhoto
                  src={ASSET_IMAGES.afterRoad}
                  alt="After repair: freshly resurfaced smooth black asphalt street"
                  className="w-full h-44 object-cover rounded-xl border border-emerald-200"
                />
              </div>
            </div>
            <p className="mt-4 text-xs text-slate-600 flex items-center gap-1.5">
              <CheckCircle2 className="w-4 h-4 text-[#0F5132] shrink-0" />
              Citizen verified completion with 5/5 rating · Ward 04 North Zone
            </p>
          </article>

          {/* Case Study 2: Waste Overflow Clearance */}
          <article className="bg-white border border-slate-200 rounded-2xl p-6">
            <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500 font-mono mb-2">
              <span className="font-semibold text-slate-900">CC-2026-1002</span>
              <span aria-hidden="true">·</span>
              <span>Waste Management</span>
              <span aria-hidden="true">·</span>
              <span className="text-emerald-700 font-semibold">Resolved · Awaiting Citizen Sign-Off</span>
            </div>
            <h3 className="text-lg font-bold text-slate-900 mb-4">
              Market Lane Waste Bin Clearance & Sanitization
            </h3>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <p className="text-xs font-medium text-slate-500 mb-1.5">{t.beforeLabel}</p>
                <CivicPhoto
                  src={ASSET_IMAGES.beforeGarbage}
                  alt="Before cleanup: overflowing community garbage bin on sidewalk"
                  className="w-full h-44 object-cover rounded-xl border border-slate-200"
                />
              </div>
              <div>
                <p className="text-xs font-medium text-[#0F5132] mb-1.5">{t.afterLabel}</p>
                <CivicPhoto
                  src={ASSET_IMAGES.afterCleanStreet}
                  alt="After cleanup: clean swept sidewalk with tidy green waste bin"
                  className="w-full h-44 object-cover rounded-xl border border-emerald-200"
                />
              </div>
            </div>
            <p className="mt-4 text-xs text-slate-600 flex items-center gap-1.5">
              <CheckCircle2 className="w-4 h-4 text-[#0F5132] shrink-0" />
              Cleared by sanitation lead Lakshmi Devi · Ward 12 Central Zone
            </p>
          </article>
        </div>
      </section>

      {/* Quiet Civic Footer */}
      <footer className="bg-white border-t border-slate-200 py-10">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 flex flex-col md:flex-row items-start md:items-center justify-between gap-4 text-xs text-slate-500">
          <div>
            <p className="font-display font-bold text-slate-900 text-sm">CIVIC CARE</p>
            <p className="mt-1">
              {t.tagline} Crowd-sourced civic issue reporting, transparent tracking, and verified municipal closure.
            </p>
          </div>
          <div className="space-y-1 md:text-right">
            <p>
              Interactive maps powered by Google Maps Platform (subject to{' '}
              <a
                href="https://maps.google.com/help/terms_maps/?utm_campaign=gmp_mcp_codeassist_v1_aistudio"
                target="_blank"
                rel="noopener noreferrer"
                className="underline hover:text-slate-800"
              >
                Google Maps Terms
              </a>
              ).
            </p>
            <p>Multilingual support: English · తెలుగు · हिन्दी · தமிழ் · ಕನ್ನಡ</p>
          </div>
        </div>
      </footer>
    </div>
  );
}
