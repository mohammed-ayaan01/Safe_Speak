import React, { useState, useEffect } from 'react';
import { ShieldCheck, HeartHandshake, Languages, Lock, MessageSquareHeart, Sparkles, ChevronDown, Check } from 'lucide-react';
import { translations } from '../utils/translations';

export default function Navbar({ onGetStarted, selectedLang, setSelectedLang }) {
  const [scrolled, setScrolled] = useState(false);
  const [langDropdown, setLangDropdown] = useState(false);

  const t = translations[selectedLang] || translations.en;

  useEffect(() => {
    const handleScroll = () => {
      setScrolled(window.scrollY > 20);
    };
    window.addEventListener('scroll', handleScroll);
    return () => window.removeEventListener('scroll', handleScroll);
  }, []);

  const languages = [
    { code: 'en', name: 'English', native: 'English' },
    { code: 'hi', name: 'Hindi', native: 'हिन्दी' },
    { code: 'te', name: 'Telugu', native: 'తెలుగు' },
    { code: 'ta', name: 'Tamil', native: 'தமிழ்' },
    { code: 'hinglish', name: 'Hinglish', native: 'Hinglish' },
    { code: 'kn', name: 'Kannada', native: 'ಕನ್ನಡ' },
    { code: 'bn', name: 'Bengali', native: 'বাংলা' },
  ];

  const currentLangObj = languages.find(l => l.code === selectedLang) || languages[0];

  return (
    <header 
      className={`fixed top-0 left-0 right-0 z-50 transition-all duration-300 ${
        scrolled 
          ? 'bg-white/90 backdrop-blur-md border-b border-emerald-100 shadow-sm py-3' 
          : 'bg-transparent py-5'
      }`}
    >
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 flex items-center justify-between">
        
        {/* Brand Logo */}
        <a href="#" className="flex items-center gap-3 group">
          <div className="w-10 h-10 rounded-xl bg-gradient-to-tr from-emerald-600 via-emerald-500 to-teal-400 flex items-center justify-center text-white shadow-md shadow-emerald-500/20 group-hover:scale-105 transition-transform">
            <HeartHandshake className="w-5 h-5" />
          </div>
          <div>
            <div className="flex items-center gap-1.5">
              <span className="font-display text-xl font-extrabold tracking-tight text-slate-900">
                Safe<span className="text-emerald-600">Speak</span>
              </span>
              <span className="inline-flex items-center px-1.5 py-0.5 rounded text-[10px] font-semibold bg-emerald-100 text-emerald-800 border border-emerald-200">
                100% Anonymous
              </span>
            </div>
            <p className="text-[11px] text-slate-500 -mt-0.5 font-medium">Speak Freely, Be Heard</p>
          </div>
        </a>

        {/* Desktop Navigation Links */}
        <nav className="hidden md:flex items-center gap-7 text-sm font-medium text-slate-600">
          <a href="#how-it-works" className="hover:text-emerald-600 transition-colors">{t.nav_how}</a>
          <a href="#demo-simulator" className="hover:text-emerald-600 transition-colors flex items-center gap-1">
            <Sparkles className="w-3.5 h-3.5 text-emerald-500" />
            {t.nav_bridge}
          </a>
          <a href="#health-topics" className="hover:text-emerald-600 transition-colors">{t.nav_topics}</a>
          <a href="#features" className="hover:text-emerald-600 transition-colors">{t.nav_privacy}</a>
          <a href="#helplines" className="hover:text-rose-600 transition-colors text-slate-500">{t.nav_helplines}</a>
        </nav>

        {/* Actions */}
        <div className="flex items-center gap-3">
          
          {/* Language Selector Dropdown */}
          <div className="relative">
            <button
              onClick={() => setLangDropdown(!langDropdown)}
              className="flex items-center gap-2 px-3.5 py-2 text-xs font-bold rounded-full bg-white border border-emerald-200 text-slate-800 hover:border-emerald-400 hover:bg-emerald-50 shadow-sm transition-all cursor-pointer"
            >
              <Languages className="w-4 h-4 text-emerald-600" />
              <span className="font-semibold text-emerald-900">{currentLangObj.native}</span>
              <ChevronDown className={`w-3.5 h-3.5 text-slate-400 transition-transform ${langDropdown ? 'rotate-180' : ''}`} />
            </button>

            {langDropdown && (
              <div 
                className="absolute right-0 mt-2 w-48 bg-white rounded-2xl shadow-2xl border border-emerald-100 py-2 z-50 animate-in fade-in slide-in-from-top-2"
                onMouseLeave={() => setLangDropdown(false)}
              >
                <div className="px-3.5 py-1 text-[10px] font-bold text-slate-400 uppercase tracking-wider">
                  Select Mother Tongue
                </div>
                {languages.map((l) => (
                  <button
                    key={l.code}
                    onClick={() => {
                      setSelectedLang(l.code);
                      setLangDropdown(false);
                    }}
                    className={`w-full text-left px-3.5 py-2 text-xs flex items-center justify-between transition-colors cursor-pointer ${
                      selectedLang === l.code 
                        ? 'text-emerald-800 font-bold bg-emerald-50' 
                        : 'text-slate-700 hover:bg-slate-50'
                    }`}
                  >
                    <div>
                      <div className="font-medium">{l.name}</div>
                      <div className="text-[10px] text-slate-400">{l.native}</div>
                    </div>
                    {selectedLang === l.code && <Check className="w-3.5 h-3.5 text-emerald-600" />}
                  </button>
                ))}
              </div>
            )}
          </div>

          {/* Primary CTA button */}
          <button
            onClick={onGetStarted}
            className="relative group overflow-hidden rounded-full bg-gradient-to-r from-emerald-600 via-emerald-500 to-teal-500 text-white px-5 py-2 text-xs sm:text-sm font-semibold shadow-md shadow-emerald-500/25 hover:shadow-lg hover:shadow-emerald-500/35 hover:scale-[1.02] active:scale-95 transition-all"
          >
            <span className="relative z-10 flex items-center gap-1.5">
              <Lock className="w-3.5 h-3.5" />
              <span>{t.get_started}</span>
            </span>
          </button>

        </div>
      </div>
    </header>
  );
}
