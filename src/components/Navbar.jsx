import React, { useState, useEffect } from 'react';
import { ShieldCheck, HeartHandshake, Languages, Lock, MessageSquareHeart, Sparkles, ChevronDown } from 'lucide-react';

export default function Navbar({ onGetStarted, selectedLang, setSelectedLang }) {
  const [scrolled, setScrolled] = useState(false);
  const [langDropdown, setLangDropdown] = useState(false);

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

  return (
    <header 
      className={`fixed top-0 left-0 right-0 z-50 transition-all duration-300 ${
        scrolled 
          ? 'bg-white/80 backdrop-blur-md border-b border-emerald-100 shadow-sm py-3' 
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
                Aarogya<span className="text-emerald-600">Vani</span>
              </span>
              <span className="inline-flex items-center px-1.5 py-0.5 rounded text-[10px] font-semibold bg-emerald-100 text-emerald-800 border border-emerald-200">
                100% Anonymous
              </span>
            </div>
            <p className="text-[11px] text-slate-500 -mt-0.5 font-medium">Speak Freely, Be Heard</p>
          </div>
        </a>

        {/* Desktop Navigation Links */}
        <nav className="hidden md:flex items-center gap-8 text-sm font-medium text-slate-600">
          <a href="#how-it-works" className="hover:text-emerald-600 transition-colors">How It Works</a>
          <a href="#demo-simulator" className="hover:text-emerald-600 transition-colors flex items-center gap-1">
            <Sparkles className="w-3.5 h-3.5 text-emerald-500" />
            Live AI Bridge
          </a>
          <a href="#health-topics" className="hover:text-emerald-600 transition-colors">Health Areas</a>
          <a href="#features" className="hover:text-emerald-600 transition-colors">Privacy & Safety</a>
          <a href="#helplines" className="hover:text-rose-600 transition-colors text-slate-500">24/7 Helplines</a>
        </nav>

        {/* Actions */}
        <div className="flex items-center gap-3">
          
          {/* Language Selector Dropdown */}
          <div className="relative">
            <button
              onClick={() => setLangDropdown(!langDropdown)}
              className="flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold rounded-full bg-white/90 border border-slate-200 text-slate-700 hover:border-emerald-300 hover:bg-emerald-50/50 shadow-sm transition-all"
            >
              <Languages className="w-3.5 h-3.5 text-emerald-600" />
              <span>{languages.find(l => l.code === selectedLang)?.native || 'Languages'}</span>
              <ChevronDown className="w-3 h-3 text-slate-400" />
            </button>

            {langDropdown && (
              <div 
                className="absolute right-0 mt-2 w-44 bg-white rounded-xl shadow-xl border border-slate-100 py-1.5 z-50 animate-in fade-in slide-in-from-top-2"
                onMouseLeave={() => setLangDropdown(false)}
              >
                <div className="px-3 py-1 text-[11px] font-bold text-slate-400 uppercase tracking-wider">
                  Select Language
                </div>
                {languages.map((l) => (
                  <button
                    key={l.code}
                    onClick={() => {
                      setSelectedLang(l.code);
                      setLangDropdown(false);
                    }}
                    className={`w-full text-left px-3 py-1.5 text-xs flex items-center justify-between hover:bg-emerald-50 transition-colors ${
                      selectedLang === l.code ? 'text-emerald-700 font-bold bg-emerald-50/60' : 'text-slate-700'
                    }`}
                  >
                    <span>{l.name}</span>
                    <span className="text-[11px] text-slate-400 font-normal">{l.native}</span>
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
              <span>Get Started</span>
            </span>
          </button>

        </div>
      </div>
    </header>
  );
}
