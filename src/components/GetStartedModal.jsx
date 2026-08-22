import React, { useState, useEffect } from 'react';
import { X, ShieldCheck, Sparkles, CheckCircle2, User, Globe2, ArrowRight, RefreshCw, MessageSquare, Volume2, Lock } from 'lucide-react';

export default function GetStartedModal({ isOpen, onClose, initialTopic, initialLang = 'Hindi', onConfirmStartChat }) {
  const [step, setStep] = useState(1);
  const [selectedTopic, setSelectedTopic] = useState(initialTopic || 'Stress & Anxiety');
  const [selectedLang, setSelectedLang] = useState(initialLang);
  const [alias, setAlias] = useState('Calm Cedar #4092');
  const [isMatching, setIsMatching] = useState(false);
  const [matchedPeer, setMatchedPeer] = useState(null);

  // Sync initial topic and lang
  useEffect(() => {
    if (initialTopic) setSelectedTopic(initialTopic);
  }, [initialTopic]);

  useEffect(() => {
    if (initialLang) setSelectedLang(initialLang);
  }, [initialLang]);

  if (!isOpen) return null;

  const topics = [
    'Stress & Anxiety',
    'Body Image & Dysmorphia',
    'Addiction & Relapse Recovery',
    'Loneliness & Depression',
    'Family & Relationship Pressure',
    'Confidential Health Questions'
  ];

  const languages = [
    { code: 'hi', name: 'Hindi', native: 'हिन्दी' },
    { code: 'te', name: 'Telugu', native: 'తెలుగు' },
    { code: 'ta', name: 'Tamil', native: 'தமிழ்' },
    { code: 'hinglish', name: 'Hinglish', native: 'Hinglish' },
    { code: 'kn', name: 'Kannada', native: 'ಕನ್ನಡ' },
    { code: 'bn', name: 'Bengali', native: 'বাংলা' },
    { code: 'en', name: 'English', native: 'English' }
  ];

  const aliases = [
    'Calm Cedar #4092',
    'Gentle Lotus #8172',
    'Silent River #9103',
    'Amber Willow #3019',
    'Brave Sprout #5421',
    'Silver Pine #7743',
    'Emerald Peak #2081',
    'Serene Mist #6154'
  ];

  const handleShuffleAlias = () => {
    const random = aliases[Math.floor(Math.random() * aliases.length)];
    setAlias(random);
  };

  const handleStartMatching = () => {
    setIsMatching(true);
    setTimeout(() => {
      setIsMatching(false);
      setMatchedPeer({
        alias: 'Peaceful Breeze #6291',
        language: 'Telugu (తెలుగు)',
        topic: selectedTopic,
        status: 'Connected • Translating Live'
      });
      setStep(3);
    }, 1400);
  };

  const handleConfirmAndEnter = () => {
    const sessionData = {
      alias,
      topic: selectedTopic,
      language: selectedLang,
      peerLanguage: 'Telugu (తెలుగు)',
      matchedPeer: matchedPeer || {
        alias: 'Silent River #9103',
        language: 'Telugu (తెలుగు)'
      }
    };
    onConfirmStartChat(sessionData);
    onClose();
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-sm animate-in fade-in duration-200">
      
      <div className="relative w-full max-w-xl bg-white rounded-3xl shadow-2xl border border-emerald-100 overflow-hidden">
        
        {/* Modal Top Header */}
        <div className="bg-gradient-to-r from-emerald-600 to-teal-600 text-white p-6 relative">
          <button
            onClick={onClose}
            className="absolute top-5 right-5 w-8 h-8 rounded-full bg-white/20 hover:bg-white/30 text-white flex items-center justify-center transition-colors"
          >
            <X className="w-4 h-4" />
          </button>

          <div className="flex items-center gap-2 text-emerald-100 text-xs font-semibold uppercase tracking-wider mb-1">
            <ShieldCheck className="w-4 h-4" />
            <span>100% Anonymous Entry</span>
          </div>

          <h3 className="font-display text-2xl font-extrabold">
            {step === 1 && 'What health topic is on your mind?'}
            {step === 2 && 'Choose your language & persona'}
            {step === 3 && 'Matched with an Anonymous Peer!'}
          </h3>
          <p className="text-emerald-100 text-xs mt-1">
            {step === 1 && 'Zero tracking. No account or email needed.'}
            {step === 2 && 'You can speak in your mother tongue with full AI translation.'}
            {step === 3 && 'Confirm to enter the safe anonymous chat sanctuary.'}
          </p>

          {/* Step Indicator */}
          <div className="flex items-center gap-2 mt-4">
            <div className={`h-1.5 rounded-full transition-all ${step >= 1 ? 'w-8 bg-white' : 'w-4 bg-white/40'}`} />
            <div className={`h-1.5 rounded-full transition-all ${step >= 2 ? 'w-8 bg-white' : 'w-4 bg-white/40'}`} />
            <div className={`h-1.5 rounded-full transition-all ${step >= 3 ? 'w-8 bg-white' : 'w-4 bg-white/40'}`} />
          </div>
        </div>

        {/* Modal Body */}
        <div className="p-6 sm:p-8">

          {/* STEP 1: Select Topic */}
          {step === 1 && (
            <div className="space-y-4">
              <label className="block text-xs font-bold uppercase tracking-wider text-slate-500">
                Select Your Health Category
              </label>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                {topics.map((t) => (
                  <button
                    key={t}
                    onClick={() => setSelectedTopic(t)}
                    className={`p-3.5 rounded-xl text-left text-xs font-semibold transition-all flex items-center justify-between border ${
                      selectedTopic === t
                        ? 'border-emerald-600 bg-emerald-50 text-emerald-900 shadow-sm'
                        : 'border-slate-200 hover:border-emerald-300 text-slate-700 bg-white'
                    }`}
                  >
                    <span>{t}</span>
                    {selectedTopic === t && <CheckCircle2 className="w-4 h-4 text-emerald-600 flex-shrink-0" />}
                  </button>
                ))}
              </div>

              <div className="pt-4 flex justify-end">
                <button
                  onClick={() => setStep(2)}
                  className="px-6 py-3 rounded-full bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-sm shadow-md shadow-emerald-600/20 flex items-center gap-2 transition-all"
                >
                  <span>Continue to Language & Alias</span>
                  <ArrowRight className="w-4 h-4" />
                </button>
              </div>
            </div>
          )}

          {/* STEP 2: Language & Alias */}
          {step === 2 && (
            <div className="space-y-6">
              
              {/* Language Picker */}
              <div>
                <label className="block text-xs font-bold uppercase tracking-wider text-slate-500 mb-2">
                  What language do you prefer to speak/type in?
                </label>
                <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5">
                  {languages.map((l) => (
                    <button
                      key={l.name}
                      onClick={() => setSelectedLang(l.name)}
                      className={`p-2.5 rounded-xl text-xs font-semibold flex items-center justify-between border transition-all ${
                        selectedLang === l.name
                          ? 'border-emerald-600 bg-emerald-50 text-emerald-900'
                          : 'border-slate-200 hover:border-emerald-300 text-slate-700'
                      }`}
                    >
                      <div>
                        <div>{l.name}</div>
                        <div className="text-[10px] text-slate-400 font-normal">{l.native}</div>
                      </div>
                      {selectedLang === l.name && <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600" />}
                    </button>
                  ))}
                </div>
              </div>

              {/* Randomized Anonymous Alias */}
              <div className="p-4 rounded-2xl bg-slate-50 border border-slate-200">
                <div className="flex items-center justify-between mb-1.5">
                  <span className="text-xs font-bold text-slate-700">Your Anonymous Persona</span>
                  <button
                    onClick={handleShuffleAlias}
                    className="text-[11px] text-emerald-600 font-semibold hover:underline flex items-center gap-1"
                  >
                    <RefreshCw className="w-3 h-3" />
                    Shuffle Alias
                  </button>
                </div>
                <div className="flex items-center gap-3">
                  <div className="w-10 h-10 rounded-full bg-emerald-100 text-emerald-700 flex items-center justify-center font-bold text-sm">
                    🌱
                  </div>
                  <div>
                    <div className="font-bold text-slate-900 text-sm">{alias}</div>
                    <div className="text-[11px] text-slate-500">Completely untraceable • Generated dynamically</div>
                  </div>
                </div>
              </div>

              <div className="flex items-center justify-between pt-2">
                <button
                  onClick={() => setStep(1)}
                  className="text-xs font-semibold text-slate-500 hover:text-slate-800"
                >
                  ← Back to Topics
                </button>

                <button
                  onClick={handleStartMatching}
                  disabled={isMatching}
                  className="px-6 py-3 rounded-full bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-sm shadow-md shadow-emerald-600/20 flex items-center gap-2 transition-all disabled:opacity-75"
                >
                  {isMatching ? (
                    <>
                      <RefreshCw className="w-4 h-4 animate-spin" />
                      <span>Semantic AI Matching...</span>
                    </>
                  ) : (
                    <>
                      <Sparkles className="w-4 h-4" />
                      <span>Find Anonymous Peer</span>
                    </>
                  )}
                </button>
              </div>

            </div>
          )}

          {/* STEP 3: Match Success & Confirm Button */}
          {step === 3 && matchedPeer && (
            <div className="text-center py-2 space-y-6">
              
              <div className="w-16 h-16 rounded-full bg-emerald-100 text-emerald-600 flex items-center justify-center mx-auto shadow-inner">
                <CheckCircle2 className="w-8 h-8" />
              </div>

              <div>
                <h4 className="font-display text-xl font-bold text-slate-900">
                  You are Matched & Ready!
                </h4>
                <p className="text-xs text-slate-600 mt-1 max-w-sm mx-auto">
                  Connected with <strong className="text-emerald-700">{matchedPeer.alias}</strong> who also wants to talk about <strong className="text-slate-800">{selectedTopic}</strong>.
                </p>
              </div>

              <div className="p-4 rounded-2xl bg-emerald-50/70 border border-emerald-200 text-left text-xs space-y-2">
                <div className="flex items-center justify-between">
                  <span className="text-slate-500">Your Identity:</span>
                  <span className="font-bold text-slate-800">{alias} ({selectedLang})</span>
                </div>
                <div className="flex items-center justify-between">
                  <span className="text-slate-500">Matched Peer:</span>
                  <span className="font-bold text-slate-800">{matchedPeer.alias} ({matchedPeer.language})</span>
                </div>
                <div className="flex items-center justify-between">
                  <span className="text-slate-500">Real-time Translation:</span>
                  <span className="font-bold text-emerald-700">✓ Enabled (&lt; 40ms)</span>
                </div>
                <div className="flex items-center justify-between">
                  <span className="text-slate-500">AI Assistant Backup:</span>
                  <span className="font-bold text-teal-700">✓ 1-Click Available</span>
                </div>
              </div>

              <div className="flex flex-col sm:flex-row items-center gap-3">
                <button
                  onClick={handleConfirmAndEnter}
                  className="w-full py-3.5 rounded-full bg-gradient-to-r from-emerald-600 to-teal-600 hover:from-emerald-700 hover:to-teal-700 text-white font-bold text-sm shadow-lg shadow-emerald-600/30 hover:scale-[1.02] active:scale-98 flex items-center justify-center gap-2 transition-all"
                >
                  <MessageSquare className="w-4 h-4" />
                  <span>Confirm & Start Anonymous Chat</span>
                </button>
              </div>

            </div>
          )}

        </div>

      </div>

    </div>
  );
}
