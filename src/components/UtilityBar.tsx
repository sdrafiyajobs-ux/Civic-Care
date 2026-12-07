import React from 'react';
import { Globe, LogIn, LogOut, ShieldCheck, Sparkles } from 'lucide-react';
import { useCivic } from '../context/CivicContext';
import { LANGUAGES } from '../i18n/translations';
import { AppPortalView, LanguageCode, UserRole } from '../types/civic';

interface UtilityBarProps {
  onOpenAuth: (target?: AppPortalView) => void;
}

export function UtilityBar({ onOpenAuth }: UtilityBarProps) {
  const {
    language,
    setLanguage,
    t,
    isSignedIn,
    isSandboxMode,
    sandboxRole,
    enterSandboxMode,
    profile,
    effectiveRole,
    logOut,
  } = useCivic();

  return (
    <div className="bg-white border-b border-slate-200">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 py-2.5 flex flex-wrap items-center justify-between gap-3 text-xs">
        {/* Left: Mode Context & Role Switcher (if Sandbox) */}
        <div className="flex flex-wrap items-center gap-3 min-w-0">
          {isSandboxMode ? (
            <div className="flex flex-wrap items-center gap-2 text-amber-900">
              <span className="font-semibold text-amber-800">Demo Sandbox</span>
              <span aria-hidden="true" className="text-slate-300">·</span>
              <span className="text-slate-600 hidden sm:inline">Sample local data (not live municipality)</span>
              <span aria-hidden="true" className="text-slate-300 hidden sm:inline">·</span>
              <div className="inline-flex items-center gap-1 p-0.5 bg-slate-100 rounded-md">
                {(['citizen', 'staff', 'admin'] as UserRole[]).map((role) => (
                  <button
                    key={role}
                    type="button"
                    onClick={() => enterSandboxMode(role)}
                    className={`px-2.5 py-1 rounded text-[11px] font-semibold capitalize transition-colors whitespace-nowrap ${
                      sandboxRole === role
                        ? 'bg-white text-[#0F5132] shadow-xs'
                        : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    {role}
                  </button>
                ))}
              </div>
            </div>
          ) : isSignedIn && profile ? (
            <div className="flex items-center gap-2 text-slate-700">
              <ShieldCheck className="w-3.5 h-3.5 text-[#0F5132] shrink-0" />
              <span className="font-semibold text-slate-900 truncate max-w-[160px]">{profile.name}</span>
              <span aria-hidden="true" className="text-slate-300">·</span>
              <span className="capitalize text-slate-600">{effectiveRole}</span>
              <span aria-hidden="true" className="text-slate-300 hidden sm:inline">·</span>
              <span className="text-emerald-800 hidden sm:inline">Live Cloud Firestore</span>
            </div>
          ) : (
            <div className="flex items-center gap-2 text-slate-600">
              <Sparkles className="w-3.5 h-3.5 text-[#0F5132] shrink-0" />
              <span>{t.tagline}</span>
            </div>
          )}
        </div>

        {/* Right: Language Selector + Account Action */}
        <div className="flex items-center gap-4 shrink-0">
          <label className="inline-flex items-center gap-1.5 text-slate-600">
            <Globe className="w-3.5 h-3.5 text-[#0F5132]" aria-hidden="true" />
            <span className="sr-only">Select Language</span>
            <select
              value={language}
              onChange={(e) => setLanguage(e.target.value as LanguageCode)}
              aria-label="Language selector"
              className="bg-slate-50 border border-slate-200 rounded-md px-2 py-1 text-xs font-medium text-slate-800 focus:outline-none focus:ring-2 focus:ring-[#0F5132]/30"
            >
              {LANGUAGES.map((lang) => (
                <option key={lang.code} value={lang.code}>
                  {lang.nativeLabel} ({lang.label})
                </option>
              ))}
            </select>
          </label>

          {isSignedIn ? (
            <button
              type="button"
              onClick={() => void logOut()}
              className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-700 hover:text-red-700 transition-colors whitespace-nowrap shrink-0"
            >
              <LogOut className="w-3.5 h-3.5" />
              {t.btnSignOut}
            </button>
          ) : (
            <button
              type="button"
              onClick={() => onOpenAuth('citizen')}
              className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#0F5132] hover:underline whitespace-nowrap shrink-0"
            >
              <LogIn className="w-3.5 h-3.5" />
              {t.btnCitizenLogin}
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
