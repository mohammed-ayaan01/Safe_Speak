import React from 'react';
import { HeartHandshake, ShieldCheck, Heart, Sparkles } from 'lucide-react';

export default function Footer() {
  return (
    <footer className="bg-slate-950 text-slate-400 py-14 border-t border-slate-800 text-xs">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        
        <div className="grid grid-cols-1 md:grid-cols-4 gap-8 mb-12">
          
          {/* Col 1: Brand Info */}
          <div className="md:col-span-2 space-y-4">
            <div className="flex items-center gap-3">
              <div className="w-9 h-9 rounded-xl bg-gradient-to-tr from-emerald-600 to-teal-400 flex items-center justify-center text-white shadow-md">
                <HeartHandshake className="w-5 h-5" />
              </div>
              <span className="font-display text-xl font-extrabold text-white tracking-tight">
                Safe<span className="text-emerald-500">Speak</span>
              </span>
            </div>
            
            <p className="text-slate-400 max-w-md leading-relaxed">
              A safe, anonymous peer-support sanctuary bridging health conversations across India's languages with real-time AI translation and semantic matching.
            </p>

            <div className="flex items-center gap-4 text-emerald-400 font-semibold">
              <span className="flex items-center gap-1">
                <ShieldCheck className="w-4 h-4" /> Privacy-First Design
              </span>
              <span>•</span>
              <span>Ephemeral Peer Relay</span>
            </div>
          </div>

          {/* Col 2: Supported Languages */}
          <div>
            <h4 className="font-bold text-white uppercase tracking-wider text-[11px] mb-3">
              Supported Native Languages
            </h4>
            <ul className="space-y-2 text-slate-400">
              <li>हिन्दी (Hindi) & Hinglish</li>
              <li>తెలుగు (Telugu)</li>
              <li>தமிழ் (Tamil)</li>
              <li>ಕನ್ನಡ (Kannada)</li>
              <li>বাংলা (Bengali) & English</li>
            </ul>
          </div>

          {/* Col 3: Tech & Privacy */}
          <div>
            <h4 className="font-bold text-white uppercase tracking-wider text-[11px] mb-3">
              Architecture
            </h4>
            <ul className="space-y-2 text-slate-400">
              <li>React 18 + Vite</li>
              <li>Node.js + Socket.IO</li>
              <li>Server-Side Gemini API</li>
              <li>MongoDB Atlas (TTL Metadata)</li>
              <li>TLS/WSS Ephemeral Relay</li>
            </ul>
          </div>

        </div>

        {/* Bottom Bar */}
        <div className="pt-8 border-t border-slate-800/80 flex flex-col sm:flex-row items-center justify-between gap-4">
          <p className="text-slate-500 text-[11px]">
            © {new Date().getFullYear()} SafeSpeak (Speak Freely, Be Heard). All rights reserved. Peer support is not a replacement for medical diagnosis or clinical treatment.
          </p>
          <div className="flex items-center gap-2 text-[11px] text-slate-500">
            <span>Crafted with</span>
            <Heart className="w-3.5 h-3.5 text-rose-500 fill-rose-500" />
            <span>for judgment-free emotional healing</span>
          </div>
        </div>

      </div>
    </footer>
  );
}
