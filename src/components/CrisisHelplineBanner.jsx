import React from 'react';
import { PhoneCall, HeartHandshake, ShieldAlert, LifeBuoy } from 'lucide-react';

export default function CrisisHelplineBanner() {
  const helplines = [
    {
      name: 'Tele-MANAS (Govt of India)',
      number: '14416 / 1800 891 4416',
      availability: '24/7 Free • 20+ Languages',
      tag: 'Official National Helpline',
    },
    {
      name: 'KIRAN Mental Health Hotline',
      number: '1800-599-0019',
      availability: '24/7 Toll-Free • 13 Languages',
      tag: 'Depression & Anxiety Support',
    },
    {
      name: 'Vandrevala Foundation',
      number: '+91 9999 666 555',
      availability: '24/7 WhatsApp & Calling',
      tag: 'Crisis & Emotional Support',
    },
    {
      name: 'AASRA Helpline',
      number: '+91 98204 66726',
      availability: '24/7 Confidential Helpline',
      tag: 'Suicide Prevention & Distress',
    }
  ];

  return (
    <section id="helplines" className="py-16 bg-slate-900 text-white relative overflow-hidden">
      {/* Background soft glow */}
      <div className="absolute top-0 right-1/4 w-96 h-96 bg-emerald-500/10 rounded-full blur-3xl pointer-events-none" />
      <div className="absolute bottom-0 left-1/4 w-96 h-96 bg-teal-500/10 rounded-full blur-3xl pointer-events-none" />

      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 relative z-10">
        
        <div className="max-w-3xl mx-auto text-center mb-12">
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-rose-500/20 text-rose-300 text-xs font-semibold uppercase tracking-wider mb-3 border border-rose-500/30">
            <LifeBuoy className="w-3.5 h-3.5" />
            <span>Immediate Crisis Assistance</span>
          </div>
          <h2 className="font-display text-3xl sm:text-4xl font-extrabold text-white tracking-tight">
            In Critical Distress? You Are Not Alone.
          </h2>
          <p className="mt-3 text-slate-300 text-sm sm:text-base">
            If you or someone you know is undergoing an acute mental health emergency or thoughts of self-harm, please reach out directly to certified medical counselors immediately.
          </p>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
          {helplines.map((h, i) => (
            <div
              key={i}
              className="bg-slate-800/80 backdrop-blur-md rounded-2xl p-5 border border-slate-700 hover:border-emerald-500/50 transition-all flex flex-col justify-between"
            >
              <div>
                <span className="text-[10px] font-bold uppercase tracking-wider text-emerald-400">
                  {h.tag}
                </span>
                <h3 className="font-bold text-white text-base mt-1 mb-2">
                  {h.name}
                </h3>
                <a
                  href={`tel:${h.number.replace(/[^0-9+]/g, '')}`}
                  className="text-lg font-extrabold text-emerald-400 hover:text-emerald-300 font-mono tracking-tight flex items-center gap-1.5"
                >
                  <PhoneCall className="w-4 h-4 flex-shrink-0" />
                  <span>{h.number}</span>
                </a>
              </div>
              <div className="mt-4 pt-3 border-t border-slate-700/80 text-xs text-slate-400">
                {h.availability}
              </div>
            </div>
          ))}
        </div>

      </div>
    </section>
  );
}
