import React from 'react';
import { MousePointerClick, Users, MessageCircleHeart, ArrowRight, Shield } from 'lucide-react';

export default function HowItWorks({ onGetStarted }) {
  const steps = [
    {
      number: '01',
      icon: MousePointerClick,
      title: 'Pick What’s On Your Mind',
      description: 'Select your health area (stress, body image, anxiety, habits) and preferred language (Hindi, Telugu, Tamil, Hinglish, etc.). No account or personal info required.',
    },
    {
      number: '02',
      icon: Users,
      title: 'Semantic AI Matches You',
      description: 'Our LLM classifier pairs you with an anonymous peer dealing with the same health challenge. You are both assigned anonymous nature aliases.',
    },
    {
      number: '03',
      icon: MessageCircleHeart,
      title: 'Speak Freely with Live Translation',
      description: 'Type or speak using your voice. The AI translates everything in real time with <50ms latency. When you leave, your chat history dissolves completely.',
    }
  ];

  return (
    <section id="how-it-works" className="py-20 bg-gradient-to-b from-transparent via-emerald-50/50 to-transparent relative">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        
        <div className="text-center max-w-3xl mx-auto mb-16">
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-emerald-100/80 text-emerald-800 text-xs font-semibold uppercase tracking-wider mb-3">
            <Shield className="w-3.5 h-3.5" />
            <span>Simple & Effortless</span>
          </div>
          <h2 className="font-display text-3xl sm:text-4xl md:text-5xl font-extrabold text-slate-900 tracking-tight">
            How It Works in 3 Steps
          </h2>
          <p className="mt-4 text-base sm:text-lg text-slate-600">
            Getting peer support shouldn’t require awkward paperwork, exposing your face, or struggling in a foreign language.
          </p>
        </div>

        {/* 3 Step Cards */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-8 relative">
          {steps.map((step, idx) => {
            const Icon = step.icon;
            return (
              <div
                key={idx}
                className="relative bg-white/90 backdrop-blur-md rounded-3xl p-8 border border-emerald-100/90 shadow-sm hover:shadow-xl hover:border-emerald-300 transition-all duration-300 flex flex-col justify-between"
              >
                <div>
                  <div className="flex items-center justify-between mb-6">
                    <span className="font-display text-3xl font-black text-emerald-600/30">
                      {step.number}
                    </span>
                    <div className="w-12 h-12 rounded-2xl bg-emerald-100/80 text-emerald-700 flex items-center justify-center shadow-inner">
                      <Icon className="w-6 h-6" />
                    </div>
                  </div>

                  <h3 className="font-display text-xl font-bold text-slate-900 mb-3">
                    {step.title}
                  </h3>
                  <p className="text-xs sm:text-sm text-slate-600 leading-relaxed font-normal">
                    {step.description}
                  </p>
                </div>

                <div className="mt-6 pt-4 border-t border-slate-100 flex items-center gap-2 text-xs font-semibold text-emerald-600">
                  <span>Step {step.number} Complete</span>
                </div>
              </div>
            );
          })}
        </div>

        {/* Central CTA banner */}
        <div className="mt-14 text-center">
          <button
            onClick={onGetStarted}
            className="inline-flex items-center gap-3 px-8 py-3.5 rounded-full bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-sm sm:text-base shadow-lg shadow-emerald-600/25 hover:shadow-xl hover:scale-105 active:scale-95 transition-all"
          >
            <span>Try It Now Anonymously</span>
            <ArrowRight className="w-4 h-4" />
          </button>
        </div>

      </div>
    </section>
  );
}
