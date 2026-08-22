import React from 'react';
import { Shield, Sparkles, Mic, Lock, Zap, Bot, EyeOff, MessageSquare, HeartHandshake } from 'lucide-react';

export default function KeyFeatures() {
  const features = [
    {
      icon: EyeOff,
      title: 'Zero-Identity Ephemeral Protocol',
      description: 'Never asked for names, phone numbers, or social logins. Every session generates a randomized nature-themed alias. Nothing is stored on disk.',
      tag: 'True Anonymity',
      color: 'from-emerald-500 to-teal-600',
    },
    {
      icon: Sparkles,
      title: 'Multilingual AI Bridge (Gemini)',
      description: 'Speak in pure Hindi, Tamil, Telugu, or casual Hinglish. The AI parses cultural nuance, slang, and emotion, delivering crystal-clear real-time translations to your peer.',
      tag: 'Native Dialects',
      color: 'from-teal-500 to-emerald-600',
    },
    {
      icon: Bot,
      title: 'Semantic Health Topic Matcher',
      description: 'Using advanced LLM embedding and classification, we match you with peers who understand your exact burden — not random strangers.',
      tag: 'Smart Matching',
      color: 'from-green-600 to-teal-700',
    },
    {
      icon: Mic,
      title: 'Whisper Voice-to-Text Engine',
      description: 'When typing long messages feels heavy, speak naturally in your mother tongue. Whisper accurately transcribes accents and Indian vernacular seamlessly.',
      tag: 'Voice Native',
      color: 'from-emerald-600 to-cyan-700',
    },
    {
      icon: Shield,
      title: 'Real-Time Safe Space Guardrails',
      description: 'Automated AI sentinel detects harassment, toxic trolling, or self-harm distress, instantly surfacing 24/7 certified crisis helpline support.',
      tag: 'Moderated Sanctuary',
      color: 'from-teal-600 to-emerald-800',
    },
    {
      icon: Zap,
      title: 'Sub-50ms Real-Time WebSockets',
      description: 'Powered by Node.js + Socket.IO for instantaneous message delivery with zero lag, ensuring fluid emotional conversations without interruption.',
      tag: 'Instant Sync',
      color: 'from-emerald-500 to-green-600',
    }
  ];

  return (
    <section id="features" className="py-20 relative">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        
        <div className="text-center max-w-3xl mx-auto mb-16">
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-emerald-100/80 text-emerald-800 text-xs font-semibold uppercase tracking-wider mb-3">
            <Sparkles className="w-3.5 h-3.5" />
            <span>Built for Trust & Safety</span>
          </div>
          <h2 className="font-display text-3xl sm:text-4xl md:text-5xl font-extrabold text-slate-900 tracking-tight">
            How Technology Protects Your Peace
          </h2>
          <p className="mt-4 text-base sm:text-lg text-slate-600">
            Engineered from the ground up for people who need a confidential, compassionate space without linguistic or social boundaries.
          </p>
        </div>

        {/* Feature Cards Grid */}
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-8">
          {features.map((f, i) => {
            const Icon = f.icon;
            return (
              <div
                key={i}
                className="bg-white/80 backdrop-blur-sm rounded-3xl p-7 border border-slate-200/80 hover:border-emerald-300 shadow-sm hover:shadow-xl hover:shadow-emerald-500/10 transition-all duration-300 flex flex-col justify-between group"
              >
                <div>
                  <div className="flex items-center justify-between mb-5">
                    <div className={`w-12 h-12 rounded-2xl bg-gradient-to-tr ${f.color} flex items-center justify-center text-white shadow-md shadow-emerald-500/20 group-hover:scale-105 transition-transform`}>
                      <Icon className="w-6 h-6" />
                    </div>
                    <span className="text-[10px] font-bold uppercase tracking-wider px-2.5 py-1 rounded-full bg-emerald-50 text-emerald-700 border border-emerald-200">
                      {f.tag}
                    </span>
                  </div>

                  <h3 className="font-display text-lg font-bold text-slate-900 group-hover:text-emerald-700 transition-colors">
                    {f.title}
                  </h3>
                  <p className="text-xs sm:text-sm text-slate-600 mt-2.5 leading-relaxed font-normal">
                    {f.description}
                  </p>
                </div>

                <div className="mt-6 pt-4 border-t border-slate-100 flex items-center gap-2 text-xs font-semibold text-emerald-700">
                  <span className="w-1.5 h-1.5 rounded-full bg-emerald-500" />
                  <span>Privacy Guaranteed</span>
                </div>
              </div>
            );
          })}
        </div>

      </div>
    </section>
  );
}
