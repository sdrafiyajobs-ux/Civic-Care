import React, { lazy, Suspense, useEffect, useState } from 'react';
import { APIProvider } from '@vis.gl/react-google-maps';
import { CheckCircle2 } from 'lucide-react';
import { CivicProvider, useCivic } from './context/CivicContext';
import { ErrorBoundary } from './components/ErrorBoundary';
import { TopNav } from './components/TopNav';
import { UtilityBar } from './components/UtilityBar';
import { LandingPage } from './components/LandingPage';
import { CitizenPortal } from './components/CitizenPortal';
import { TrackComplaintView } from './components/TrackComplaintView';
import { AuthModal } from './components/AuthModal';
import { AppPortalView } from './types/civic';

const StaffPortal = lazy(() =>
  import('./components/StaffPortal').then((mod) => ({ default: mod.StaffPortal }))
);
const AdminPortal = lazy(() =>
  import('./components/AdminPortal').then((mod) => ({ default: mod.AdminPortal }))
);

const MAPS_API_KEY = (import.meta.env.VITE_GOOGLE_MAPS_API_KEY as string | undefined) || '';

function PortalLoadingFallback() {
  return (
    <div
      className="max-w-7xl mx-auto px-4 sm:px-6 py-12 space-y-4 animate-pulse"
      role="status"
      aria-live="polite"
      aria-label="Loading portal workspace"
    >
      <div className="h-8 w-64 bg-slate-200 rounded-lg" />
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="h-24 bg-slate-200 rounded-2xl" />
        <div className="h-24 bg-slate-200 rounded-2xl" />
        <div className="h-24 bg-slate-200 rounded-2xl" />
        <div className="h-24 bg-slate-200 rounded-2xl" />
      </div>
      <div className="h-72 bg-slate-200 rounded-2xl" />
    </div>
  );
}

function CivicAppShell() {
  const {
    language,
    portalView,
    setPortalView,
    isSignedIn,
    effectiveRole,
    toastMessage,
  } = useCivic();

  const [authModalOpen, setAuthModalOpen] = useState(false);
  const [authTarget, setAuthTarget] = useState<AppPortalView | undefined>(undefined);
  const [citizenInitialTab, setCitizenInitialTab] = useState<'report' | 'my_complaints'>('my_complaints');
  const [mapsQuotaExceeded, setMapsQuotaExceeded] = useState(false);

  useEffect(() => {
    const onQuotaExceeded = () => setMapsQuotaExceeded(true);
    window.addEventListener('gmp-quota-exceeded', onQuotaExceeded);
    return () => window.removeEventListener('gmp-quota-exceeded', onQuotaExceeded);
  }, []);

  const handleOpenAuth = (target?: AppPortalView) => {
    setAuthTarget(target);
    setAuthModalOpen(true);
  };

  const handleQuickReport = () => {
    if (!isSignedIn) {
      setCitizenInitialTab('report');
      handleOpenAuth('citizen');
      return;
    }
    setCitizenInitialTab('report');
    setPortalView('citizen');
  };

  const mainContent = (
    <div className="min-h-screen flex flex-col bg-[#F8FAF9] text-slate-900">
      <a
        href="#main-content"
        className="sr-only focus:not-sr-only focus:fixed focus:top-2 focus:left-2 focus:z-50 focus:px-4 focus:py-2 focus:rounded-lg focus:bg-[#0F5132] focus:text-white focus:text-xs focus:font-semibold focus:shadow-lg"
      >
        Skip to main content
      </a>

      {mapsQuotaExceeded && (
        <div className="bg-amber-50 border-b border-amber-200 text-amber-900 px-4 py-2.5 text-xs md:text-sm text-center sticky top-0 z-50 shadow-sm">
          <span>
            Google Maps Platform quota reached. If you are the app owner, visit{' '}
            <a
              href="https://developers.google.com/maps/ai/ai-studio?utm_campaign=gmp_mcp_codeassist_v1_aistudio#quota_exceeded_errors"
              target="_blank"
              rel="noopener noreferrer"
              className="underline font-semibold text-amber-950 hover:text-amber-800"
            >
              maps developer site
            </a>{' '}
            for instructions to update your account.
          </span>
        </div>
      )}

      <TopNav onOpenAuth={handleOpenAuth} onQuickReport={handleQuickReport} />
      <UtilityBar onOpenAuth={handleOpenAuth} />

      <main id="main-content" tabIndex={-1} className="flex-1 focus:outline-none">
        {portalView === 'landing' && (
          <LandingPage onOpenAuth={handleOpenAuth} onQuickReport={handleQuickReport} />
        )}

        {portalView === 'track' && <TrackComplaintView />}

        {portalView === 'citizen' &&
          (isSignedIn ? (
            <CitizenPortal key={citizenInitialTab} initialTab={citizenInitialTab} />
          ) : (
            <LandingPage onOpenAuth={handleOpenAuth} onQuickReport={handleQuickReport} />
          ))}

        {portalView === 'staff' &&
          (isSignedIn && (effectiveRole === 'staff' || effectiveRole === 'admin') ? (
            <Suspense fallback={<PortalLoadingFallback />}>
              <StaffPortal />
            </Suspense>
          ) : (
            <div className="max-w-xl mx-auto px-4 py-16 text-center space-y-4">
              <h2 className="text-xl font-bold text-slate-900">Municipal Staff Access Required</h2>
              <p className="text-sm text-slate-600">
                Sign in with an authorized municipal staff account or open the Interactive Demo Sandbox to explore dispatch and workload tools.
              </p>
              <button
                type="button"
                onClick={() => handleOpenAuth('staff')}
                className="px-5 py-2.5 rounded-xl bg-[#0F5132] text-white text-sm font-semibold hover:bg-[#0B3D25]"
              >
                Open Staff Login
              </button>
            </div>
          ))}

        {portalView === 'admin' &&
          (isSignedIn && effectiveRole === 'admin' ? (
            <Suspense fallback={<PortalLoadingFallback />}>
              <AdminPortal />
            </Suspense>
          ) : (
            <div className="max-w-xl mx-auto px-4 py-16 text-center space-y-4">
              <h2 className="text-xl font-bold text-slate-900">Administrator Access Required</h2>
              <p className="text-sm text-slate-600">
                Sign in with an administrator account or launch the Administrator Demo Sandbox to view citywide analytics and RBAC controls.
              </p>
              <button
                type="button"
                onClick={() => handleOpenAuth('admin')}
                className="px-5 py-2.5 rounded-xl bg-[#0F5132] text-white text-sm font-semibold hover:bg-[#0B3D25]"
              >
                Open Admin Login
              </button>
            </div>
          ))}
      </main>

      <AuthModal open={authModalOpen} targetPortal={authTarget} onClose={() => setAuthModalOpen(false)} />

      {toastMessage && (
        <div
          role="status"
          aria-live="polite"
          className="fixed bottom-5 right-5 z-50 bg-slate-950 text-white px-4 py-3 rounded-xl shadow-lg flex items-center gap-2.5 text-xs font-medium max-w-sm"
        >
          <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" aria-hidden="true" />
          <span>{toastMessage}</span>
        </div>
      )}
    </div>
  );

  if (!MAPS_API_KEY) {
    return mainContent;
  }

  return (
    <APIProvider apiKey={MAPS_API_KEY} language={language} region="IN" libraries={['marker']}>
      {mainContent}
    </APIProvider>
  );
}

export default function App() {
  return (
    <ErrorBoundary>
      <CivicProvider>
        <CivicAppShell />
      </CivicProvider>
    </ErrorBoundary>
  );
}
