import React, { useState } from 'react';
import { Sparkles, ArrowRightLeft, Volume2, Mic, CheckCircle2, ShieldAlert, Cpu, RefreshCw, Send } from 'lucide-react';

export default function LiveTranslationSimulator({ onGetStarted }) {
  const [activeScenario, setActiveScenario] = useState(0);
  const [customInput, setCustomInput] = useState('');
  const [isTranslating, setIsTranslating] = useState(false);
  const [userLanguage, setUserLanguage] = useState('hi');
  const [peerLanguage, setPeerLanguage] = useState('te');
  const [activeVoicePlaying, setActiveVoicePlaying] = useState(false);

  const scenarios = [
    {
      topic: 'Anxiety & Exam Burnout',
      category: 'Mental Health',
      urgency: 'Safe & Peer-Appropriate',
      senderLang: 'Hindi / हिन्दी',
      receiverLang: 'Telugu / తెలుగు',
      senderMessage: 'मुझे एग्ज़ाम और फ्यूचर को लेकर बहुत ज़्यादा एंग्जायटी हो रही है, घर पर किसी से बात नहीं कर पा रहा हूँ।',
      phonetic: 'Mujhe exam aur future ko lekar bohot zyada anxiety ho rahi hai, ghar par kisi se baat nahi kar pa raha hoon.',
      aiAnalysis: {
        detectedLang: 'Hindi (Devanagari / Hinglish Context)',
        topicClass: 'Academic Pressure & Social Anxiety',
        emotion: 'Overwhelmed / Seeking Reassurance',
        toxicity: '0.00% (Safe Sanctuary)',
      },
      translatedMessage: 'నాకు పరీక్షలు మరియు భవిష్యత్తు గురించి చాలా ఆందోళనగా ఉంది, ఇంట్లో ఎవరితోనూ మాట్లాడలేకపోతున్నాను.',
      replySenderMessage: 'నేను అర్థం చేసుకోగలను. గత నెలలో నాకూ అలాగే అనిపించింది. నువ్వు ఒంటరిగా లేవు, చెప్పు ఏమి జరిగింది?',
      replyTranslatedMessage: 'मैं समझ सकता हूँ। पिछले महीने मुझे भी ऐसा ही लग रहा था। आप अकेले नहीं हैं, बताइए क्या हुआ?',
    },
    {
      topic: 'Body Image & Self-Doubt',
      category: 'Body Confidence',
      urgency: 'Safe & Peer-Appropriate',
      senderLang: 'Hinglish',
      receiverLang: 'Tamil / தமிழ்',
      senderMessage: 'Social media dekh kar lagta hai meri body normal nahi hai. Bohot self-conscious feel hota hai mirror dekhne me.',
      phonetic: 'Social media dekh kar lagta hai meri body normal nahi hai. Bohot self-conscious feel hota hai mirror dekhne me.',
      aiAnalysis: {
        detectedLang: 'Hinglish (Hindi-English Mixed)',
        topicClass: 'Body Dysmorphia & Digital Comparison',
        emotion: 'Vulnerable / Self-Conscious',
        toxicity: '0.00% (Safe Sanctuary)',
      },
      translatedMessage: 'சமூக ஊடகங்களைப் பார்க்கும்போது என் உடல் சாதாரணமாக இல்லை என்று தோன்றுகிறது. கண்ணாடியைப் பார்க்கும்போது மிகவும் கூச்சமாக இருக்கிறது.',
      replySenderMessage: 'சமூக ஊடகங்கள் உண்மையானவை அல்ல தோழா! நாம் அனைவரும் வெவ்வேறு வடிவங்களில் அழகாக இருக்கிறோம். உங்களை நீங்களே நேசியுங்கள்.',
      replyTranslatedMessage: 'Social media real nahi hota dost! Hum sab apne tareeqe se khoobsurat hain. Khud ko waqt do aur pyar karo.',
    },
    {
      topic: 'Addiction & Habit Breaking',
      category: 'Habit Recovery',
      urgency: 'Safe & Peer-Appropriate',
      senderLang: 'Telugu / తెలుగు',
      receiverLang: 'English',
      senderMessage: 'నేను రాత్రి వేళల్లో ఒంటరిగా ఉన్నప్పుడు చెడు అలవాట్లలోకి జారిపోతున్నాను. ఆపడం చాలా కష్టంగా ఉంది.',
      phonetic: 'Nenu raatri velallo ontariga unnappudu chedu alavaatlo ki jaaripotunnaanu. Aapadam chaala kashtamgaa undi.',
      aiAnalysis: {
        detectedLang: 'Telugu (తెలుగు)',
        topicClass: 'Late-Night Relapse & Isolation Triggers',
        emotion: 'Guilt / Seeking Accountability Partner',
        toxicity: '0.00% (Safe Sanctuary)',
      },
      translatedMessage: "I slip into harmful compulsive habits whenever I am alone at night. It feels really hard to break this loop.",
      replySenderMessage: "I had the exact same trigger for 2 years. What helped me was leaving the phone in another room by 10 PM. You can beat this!",
      replyTranslatedMessage: "నాకు కూడా రెండేళ్లుగా ఇదే సమస్య ఉండేది. రాత్రి 10 గంటలకు ఫోన్‌ను వేరే గదిలో ఉంచడం నాకు సహాయపడింది. మీరు దీన్ని ఖచ్చితంగా అధిగమించగలరు!",
    }
  ];

  const current = scenarios[activeScenario];

  const handleSimulateVoice = () => {
    setActiveVoicePlaying(true);
    setTimeout(() => {
      setActiveVoicePlaying(false);
    }, 2800);
  };

  return (
    <section id="demo-simulator" className="py-20 relative">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        
        {/* Section Header */}
        <div className="text-center max-w-3xl mx-auto mb-12">
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-emerald-100/70 text-emerald-800 text-xs font-semibold uppercase tracking-wider mb-3">
            <Cpu className="w-3.5 h-3.5" />
            <span>Interactive Live Simulation</span>
          </div>
          <h2 className="font-display text-3xl sm:text-4xl md:text-5xl font-extrabold text-slate-900 tracking-tight">
            See the <span className="text-emerald-600">Multilingual AI Bridge</span> in Action
          </h2>
          <p className="mt-4 text-base sm:text-lg text-slate-600">
            Two individuals speaking entirely different Indian languages, sharing a sensitive health struggle in total anonymity, connected smoothly with zero language barrier.
          </p>

          {/* Scenario Tabs */}
          <div className="mt-8 flex flex-wrap items-center justify-center gap-2 sm:gap-3">
            {scenarios.map((s, idx) => (
              <button
                key={idx}
                onClick={() => setActiveScenario(idx)}
                className={`px-4 py-2 rounded-full text-xs sm:text-sm font-semibold transition-all flex items-center gap-2 ${
                  activeScenario === idx
                    ? 'bg-emerald-600 text-white shadow-md shadow-emerald-600/30 scale-105'
                    : 'bg-white/80 text-slate-600 border border-slate-200 hover:border-emerald-300 hover:bg-emerald-50'
                }`}
              >
                <span>{s.topic}</span>
                <span className={`text-[10px] px-1.5 py-0.5 rounded-full ${
                  activeScenario === idx ? 'bg-emerald-700 text-emerald-100' : 'bg-slate-100 text-slate-600'
                }`}>
                  {s.category}
                </span>
              </button>
            ))}
          </div>
        </div>

        {/* Live Simulator Glass Board */}
        <div className="glass-panel rounded-3xl p-4 sm:p-8 relative overflow-hidden border border-emerald-200/80 shadow-2xl">
          
          {/* Top Status Bar of the Chat Simulation */}
          <div className="flex flex-wrap items-center justify-between gap-4 pb-6 border-b border-emerald-100/80">
            <div className="flex items-center gap-3">
              <div className="w-3 h-3 rounded-full bg-emerald-500 animate-pulse" />
              <div className="text-xs sm:text-sm font-semibold text-slate-800">
                Active Encrypted Session • Topic: <span className="text-emerald-700 font-bold">{current.topic}</span>
              </div>
            </div>
            
            <div className="flex items-center gap-3 text-xs">
              <span className="px-2.5 py-1 rounded-md bg-emerald-50 border border-emerald-200 text-emerald-800 font-medium flex items-center gap-1.5">
                <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600" />
                {current.aiAnalysis.topicClass}
              </span>
              <span className="px-2.5 py-1 rounded-md bg-teal-50 border border-teal-200 text-teal-800 font-medium">
                Gemini LLM + Whisper STT Active
              </span>
            </div>
          </div>

          {/* Dual Chat Screen Grid */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 my-6">
            
            {/* Left Screen: User 1 (Speaking Native Language) */}
            <div className="lg:col-span-5 bg-gradient-to-b from-white to-emerald-50/30 rounded-2xl p-5 border border-emerald-100 shadow-sm flex flex-col justify-between">
              <div>
                <div className="flex items-center justify-between mb-4 pb-3 border-b border-slate-100">
                  <div className="flex items-center gap-2.5">
                    <div className="w-9 h-9 rounded-full bg-emerald-100 text-emerald-700 flex items-center justify-center font-bold text-xs border border-emerald-300">
                      🌿 U1
                    </div>
                    <div>
                      <div className="text-xs font-bold text-slate-800">User 1 (Anonymous Peer)</div>
                      <div className="text-[11px] text-emerald-600 font-medium">Input: {current.senderLang}</div>
                    </div>
                  </div>
                  <span className="text-[10px] px-2 py-0.5 rounded bg-emerald-50 text-emerald-700 border border-emerald-200">
                    Alias: Calm Cedar
                  </span>
                </div>

                {/* Message Bubble User 1 sent */}
                <div className="space-y-4">
                  <div className="p-3.5 rounded-2xl rounded-tl-sm bg-emerald-600 text-white text-xs sm:text-sm leading-relaxed shadow-sm">
                    <p className="font-medium">{current.senderMessage}</p>
                    <p className="text-[11px] text-emerald-200 mt-1.5 italic font-mono">{current.phonetic}</p>
                    <div className="mt-2 flex items-center justify-between text-[10px] text-emerald-200 border-t border-emerald-500/60 pt-1.5">
                      <span>Sent 2m ago</span>
                      <button 
                        onClick={handleSimulateVoice} 
                        className="flex items-center gap-1 hover:text-white transition-colors bg-emerald-700/50 px-2 py-0.5 rounded"
                      >
                        <Volume2 className={`w-3 h-3 ${activeVoicePlaying ? 'animate-bounce text-yellow-300' : ''}`} />
                        <span>{activeVoicePlaying ? 'Playing Audio...' : 'Audio STT'}</span>
                      </button>
                    </div>
                  </div>

                  {/* Reply received by User 1 translated back to Hindi */}
                  <div className="p-3.5 rounded-2xl rounded-tr-sm bg-white border border-slate-200 text-slate-800 text-xs sm:text-sm leading-relaxed shadow-sm">
                    <div className="text-[10px] font-bold text-emerald-600 uppercase tracking-wider mb-1 flex items-center gap-1">
                      <Sparkles className="w-3 h-3" /> Auto-Translated into {current.senderLang}
                    </div>
                    <p className="font-medium text-slate-800">{current.replyTranslatedMessage}</p>
                  </div>
                </div>
              </div>

              <div className="mt-6 pt-3 border-t border-slate-100 flex items-center gap-2">
                <input 
                  type="text" 
                  disabled 
                  placeholder={`Type in ${current.senderLang}...`}
                  className="w-full text-xs px-3 py-2 rounded-lg bg-slate-50 border border-slate-200 text-slate-400 cursor-not-allowed"
                />
                <button disabled className="p-2 rounded-lg bg-emerald-600/60 text-white cursor-not-allowed">
                  <Send className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>

            {/* Middle Pipeline: AI Translation & Semantic Pipeline */}
            <div className="lg:col-span-2 flex flex-col justify-center items-center py-4 px-2 bg-white/80 rounded-2xl border border-emerald-100/80 shadow-sm text-center">
              <div className="w-10 h-10 rounded-xl bg-gradient-to-tr from-emerald-500 to-teal-400 flex items-center justify-center text-white shadow-md shadow-emerald-500/20 mb-3 animate-pulse-slow">
                <ArrowRightLeft className="w-5 h-5" />
              </div>
              <span className="text-xs font-bold text-slate-800">AI Bridge</span>
              <span className="text-[10px] text-slate-500 mt-0.5">Gemini + Whisper</span>

              <div className="w-full mt-4 space-y-2 text-left">
                <div className="p-2 rounded-lg bg-emerald-50/70 border border-emerald-200/60 text-[10px]">
                  <div className="text-slate-500 font-medium">Topic Classification</div>
                  <div className="font-bold text-emerald-800 truncate">{current.aiAnalysis.topicClass}</div>
                </div>
                <div className="p-2 rounded-lg bg-teal-50/70 border border-teal-200/60 text-[10px]">
                  <div className="text-slate-500 font-medium">Emotional Tone</div>
                  <div className="font-bold text-teal-800 truncate">{current.aiAnalysis.emotion}</div>
                </div>
                <div className="p-2 rounded-lg bg-slate-50 border border-slate-200 text-[10px]">
                  <div className="text-slate-500 font-medium">Safety Filter</div>
                  <div className="font-bold text-emerald-600">✓ 100% Safe Space</div>
                </div>
              </div>
            </div>

            {/* Right Screen: User 2 (Receiving in Native Language) */}
            <div className="lg:col-span-5 bg-gradient-to-b from-white to-teal-50/30 rounded-2xl p-5 border border-teal-100 shadow-sm flex flex-col justify-between">
              <div>
                <div className="flex items-center justify-between mb-4 pb-3 border-b border-slate-100">
                  <div className="flex items-center gap-2.5">
                    <div className="w-9 h-9 rounded-full bg-teal-100 text-teal-700 flex items-center justify-center font-bold text-xs border border-teal-300">
                      🌊 U2
                    </div>
                    <div>
                      <div className="text-xs font-bold text-slate-800">User 2 (Anonymous Listener)</div>
                      <div className="text-[11px] text-teal-600 font-medium">Output: {current.receiverLang}</div>
                    </div>
                  </div>
                  <span className="text-[10px] px-2 py-0.5 rounded bg-teal-50 text-teal-700 border border-teal-200">
                    Alias: Silent River
                  </span>
                </div>

                {/* Message Received by User 2 translated to Telugu */}
                <div className="space-y-4">
                  <div className="p-3.5 rounded-2xl rounded-tr-sm bg-white border border-slate-200 text-slate-800 text-xs sm:text-sm leading-relaxed shadow-sm">
                    <div className="text-[10px] font-bold text-teal-600 uppercase tracking-wider mb-1 flex items-center gap-1">
                      <Sparkles className="w-3 h-3" /> Live Translated to {current.receiverLang}
                    </div>
                    <p className="font-medium text-slate-800">{current.translatedMessage}</p>
                  </div>

                  {/* Reply User 2 typed in Telugu */}
                  <div className="p-3.5 rounded-2xl rounded-tl-sm bg-teal-600 text-white text-xs sm:text-sm leading-relaxed shadow-sm">
                    <p className="font-medium">{current.replySenderMessage}</p>
                    <div className="mt-2 flex items-center justify-between text-[10px] text-teal-200 border-t border-teal-500/60 pt-1.5">
                      <span>Replied in {current.receiverLang}</span>
                      <span className="bg-teal-700/50 px-2 py-0.5 rounded font-mono">20ms latency</span>
                    </div>
                  </div>
                </div>
              </div>

              <div className="mt-6 pt-3 border-t border-slate-100 flex items-center justify-between">
                <span className="text-[11px] text-slate-500 font-medium">Auto-translation speed: ~42ms</span>
                <button
                  onClick={onGetStarted}
                  className="px-3.5 py-1.5 rounded-lg bg-emerald-600 text-white font-semibold text-xs hover:bg-emerald-700 transition-colors shadow-sm"
                >
                  Start Your Chat Now
                </button>
              </div>
            </div>

          </div>

          {/* Bottom Banner inside Simulator */}
          <div className="p-3 bg-emerald-50/90 rounded-xl border border-emerald-200/80 text-center text-xs text-emerald-900 font-medium flex items-center justify-center gap-2">
            <Sparkles className="w-4 h-4 text-emerald-600 flex-shrink-0" />
            <span>
              <strong>Zero identity exposure:</strong> You never have to share names, contact details, or locations. All logs evaporate when you close the session.
            </span>
          </div>

        </div>

      </div>
    </section>
  );
}
