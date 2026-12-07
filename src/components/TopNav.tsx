import React, { useState } from 'react';
import { Menu, X } from 'lucide-react';
import { useCivic } from '../context/CivicContext';
import { AppPortalView } from '../types/civic';

interface TopNavProps {
  onOpenAuth: (target?: AppPortalView) => void;
  onQuickReport: () => void;
}

export function TopNav({ onOpenAuth, onQuickReport }: TopNavProps) {
  const { t, portalView, setPortalView, isSignedIn, effectiveRole } = useCivic();
  const [mobileOpen, setMobileOpen] = useState(false);

  const navigate = (target: AppPortalView) => {
    setMobileOpen(false);
    if (target === 'landing' || target === 'track') {
      setPortalView(target);
      return;
    }
    if (!isSignedIn) {
      onOpenAuth(target);
      return;
    }
    if (target === 'staff' && effectiveRole === 'citizen') {
      onOpenAuth('staff');
      return;
    }
    if (target === 'admin' && effectiveRole !== 'admin') {
      onOpenAuth('admin');
      return;
    }
    setPortalView(target);
  };

  const navItems: { id: AppPortalView; label: string }[] = [
    { id: 'landing', label: t.navHome },
    { id: 'citizen', label: t.navCitizen },
    { id: 'staff', label: t.navStaff },
    { id: 'admin', label: t.navAdmin },
    { id: 'track', label: t.navTrack },
  ];

  return (
    <header className="sticky top-0 z-40 bg-white/95 backdrop-blur-md border-b border-slate-200">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-8">
        {/* Zone 1: Single-line Brand Wordmark */}
        <button
          type="button"
          onClick={() => navigate('landing')}
          className="inline-flex items-center gap-2.5 text-lg font-extrabold tracking-tight text-[#0F5132] whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0F5132] rounded-md"
        >
          <svg
            width="24"
            height="24"
            viewBox="0 0 24 24"
            fill="none"
            aria-hidden="true"
            className="shrink-0"
          >
            <rect width="24" height="24" rx="6" fill="#0F5132" />
            <path
              d="M7 13.5C7 9.91 9.91 7 13.5 7H17V10.5C17 14.09 14.09 17 10.5 17H7V13.5Z"
              fill="#D1FAE5"
            />
            <path
              d="M7 17L12.5 11.5"
              stroke="#0F5132"
              strokeWidth="1.8"
              strokeLinecap="round"
            />
          </svg>
          <span className="font-display">{t.brandName}</span>
        </button>

        {/* Zone 2: 5 concise single-line text links */}
        <nav className="hidden md:flex items-center gap-7" aria-label="Primary navigation">
          {navItems.map((item) => {
            const active = portalView === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => navigate(item.id)}
                className={`text-sm font-medium transition-colors whitespace-nowrap shrink-0 pb-0.5 border-b-2 ${
                  active
                    ? 'text-[#0F5132] border-[#0F5132] font-semibold'
                    : 'text-slate-600 border-transparent hover:text-slate-900 hover:border-slate-300'
                }`}
              >
                {item.label}
              </button>
            );
          })}
        </nav>

        {/* Zone 3: 1 Primary Action */}
        <div className="flex items-center gap-3 shrink-0">
          <button
            type="button"
            onClick={onQuickReport}
            className="px-4 py-2 rounded-lg bg-[#0F5132] text-white text-sm font-semibold hover:bg-[#0B3D25] transition-colors whitespace-nowrap shrink-0"
          >
            {t.btnReportIssue}
          </button>

          <button
            type="button"
            onClick={() => setMobileOpen((prev) => !prev)}
            className="md:hidden p-2 rounded-lg text-slate-700 hover:bg-slate-100"
            aria-label="Toggle navigation menu"
          >
            {mobileOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
          </button>
        </div>
      </div>

      {/* Mobile Navigation Drawer */}
      {mobileOpen && (
        <div className="md:hidden border-t border-slate-200 bg-white px-4 py-3 space-y-1">
          {navItems.map((item) => (
            <button
              key={item.id}
              type="button"
              onClick={() => navigate(item.id)}
              className={`w-full text-left px-3 py-2.5 rounded-lg text-sm font-medium ${
                portalView === item.id
                  ? 'bg-emerald-50 text-[#0F5132] font-semibold'
                  : 'text-slate-700 hover:bg-slate-50'
              }`}
            >
              {item.label}
            </button>
          ))}
        </div>
      )}
    </header>
  );
}
