import React from 'react';
import { ArrowRight, ShieldCheck, Sparkles, MessageCircle, Mic, Lock, Heart, Globe2, CheckCircle2 } from 'lucide-react';
import { translations } from '../utils/translations';

export default function Hero({ onGetStarted, selectedLang = 'en' }) {
  const t = translations[selectedLang] || translations.en;

  return (
    <section className="relative pt-32 pb-20 md:pt-40 md:pb-28 overflow-hidden">
      <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 text-center relative z-10">
        
        {/* Top Trust Badge */}
        <div className="inline-flex items-center gap-2 px-4 py-1.5 rounded-full bg-emerald-50/90 border border-emerald-200/80 text-emerald-800 text-xs sm:text-sm font-medium mb-8 shadow-sm backdrop-blur-sm animate-pulse-slow">
          <span className="flex h-2 w-2 rounded-full bg-emerald-500 animate-ping" />
          <ShieldCheck className="w-4 h-4 text-emerald-600" />
          <span>{t.badge}</span>
        </div>

        {/* Central Tagline */}
        <h1 className="font-display text-4xl sm:text-6xl md:text-7xl lg:text-8xl font-extrabold tracking-tight text-slate-900 leading-[1.08] max-w-5xl mx-auto">
          <span className="block text-slate-900">{t.tagline_1}</span>
          <span className="block green-gradient-text mt-1">{t.tagline_2}</span>
        </h1>

        {/* Empathetic & Descriptive Subtitle */}
        <p className="mt-6 sm:mt-8 text-base sm:text-xl text-slate-600 max-w-3xl mx-auto font-normal leading-relaxed">
          {t.subtitle}
        </p>

        {/* Action Button Area */}
        <div className="mt-10 sm:mt-12 flex flex-col sm:flex-row items-center justify-center gap-4 max-w-md mx-auto sm:max-w-none">
          
          {/* Primary "Get Started" Button with luminous glow */}
          <button
            onClick={onGetStarted}
            className="w-full sm:w-auto px-9 py-4 rounded-full bg-gradient-to-r from-emerald-600 via-emerald-500 to-teal-500 text-white font-bold text-base sm:text-lg shadow-xl shadow-emerald-600/30 hover:shadow-2xl hover:shadow-emerald-600/40 hover:scale-105 active:scale-98 transition-all flex items-center justify-center gap-3 group relative overflow-hidden cursor-pointer"
          >
            {/* Shimmer sweep effect */}
            <span className="absolute inset-0 w-1/2 h-full bg-white/20 skew-x-12 -translate-x-full group-hover:translate-x-[300%] transition-transform duration-1000 ease-out" />
            <Lock className="w-5 h-5 text-emerald-100" />
            <span>{t.get_started}</span>
            <ArrowRight className="w-5 h-5 group-hover:translate-x-1 transition-transform" />
          </button>

          {/* Secondary Live Demo Button */}
          <a
            href="#demo-simulator"
            className="w-full sm:w-auto px-7 py-4 rounded-full bg-white/90 text-slate-700 font-semibold text-base border border-slate-200 hover:border-emerald-300 hover:bg-emerald-50/50 hover:text-emerald-800 shadow-sm transition-all flex items-center justify-center gap-2 backdrop-blur-sm"
          >
            <Sparkles className="w-4 h-4 text-emerald-500" />
            <span>{t.live_demo}</span>
          </a>

        </div>

        {/* Confidence & Feature Metrics Badges */}
        <div className="mt-14 pt-8 border-t border-emerald-100/80 grid grid-cols-2 md:grid-cols-4 gap-4 sm:gap-6 max-w-4xl mx-auto">
          
          <div className="p-4 rounded-2xl bg-white/70 backdrop-blur-sm border border-emerald-100/60 shadow-sm text-left">
            <div className="w-8 h-8 rounded-lg bg-emerald-100 flex items-center justify-center text-emerald-700 mb-2">
              <ShieldCheck className="w-4 h-4" />
            </div>
            <div className="font-bold text-slate-800 text-sm sm:text-base">{t.anonymity_100}</div>
            <div className="text-xs text-slate-500 mt-0.5">{t.anonymity_desc}</div>
          </div>

          <div className="p-4 rounded-2xl bg-white/70 backdrop-blur-sm border border-emerald-100/60 shadow-sm text-left">
            <div className="w-8 h-8 rounded-lg bg-emerald-100 flex items-center justify-center text-emerald-700 mb-2">
              <Globe2 className="w-4 h-4" />
            </div>
            <div className="font-bold text-slate-800 text-sm sm:text-base">{t.multi_bridge}</div>
            <div className="text-xs text-slate-500 mt-0.5">{t.multi_bridge_desc}</div>
          </div>

          <div className="p-4 rounded-2xl bg-white/70 backdrop-blur-sm border border-emerald-100/60 shadow-sm text-left">
            <div className="w-8 h-8 rounded-lg bg-emerald-100 flex items-center justify-center text-emerald-700 mb-2">
              <Heart className="w-4 h-4" />
            </div>
            <div className="font-bold text-slate-800 text-sm sm:text-base">{t.semantic_match}</div>
            <div className="text-xs text-slate-500 mt-0.5">{t.semantic_match_desc}</div>
          </div>

          <div className="p-4 rounded-2xl bg-white/70 backdrop-blur-sm border border-emerald-100/60 shadow-sm text-left">
            <div className="w-8 h-8 rounded-lg bg-emerald-100 flex items-center justify-center text-emerald-700 mb-2">
              <Mic className="w-4 h-4" />
            </div>
            <div className="font-bold text-slate-800 text-sm sm:text-base">{t.whisper_voice}</div>
            <div className="text-xs text-slate-500 mt-0.5">{t.whisper_voice_desc}</div>
          </div>

        </div>

      </div>
    </section>
  );
}
