import React, { useState } from 'react';
import { Sparkles, ArrowRightLeft, Volume2, Mic, CheckCircle2, ShieldAlert, Cpu, RefreshCw, Send, ArrowRight, Languages } from 'lucide-react';

export default function LiveTranslationSimulator({ onGetStarted }) {
  const [inputLang, setInputLang] = useState('hi');
  const [outputLang, setOutputLang] = useState('te');
  const [userInput, setUserInput] = useState('मुझे एग्ज़ाम और फ्यूचर को लेकर बहुत ज़्यादा एंग्जायटी हो रही है, किसी से बात नहीं कर पा रहा हूँ।');
  const [isProcessing, setIsProcessing] = useState(false);
  const [activeVoicePlaying, setActiveVoicePlaying] = useState(false);

  // Dynamic scenario presets
  const healthScenarios = [
    {
      topic: 'Stress & Exam Burnout',
      category: 'Academic Anxiety',
      texts: {
        hi: 'मुझे एग्ज़ाम और फ्यूचर को लेकर बहुत ज़्यादा एंग्जायटी हो रही है, किसी से बात नहीं कर पा रहा हूँ।',
        te: 'నాకు పరీక్షలు మరియు భవిష్యత్తు గురించి చాలా ఆందోళనగా ఉంది, ఇంట్లో ఎవరితోనూ మాట్లాడలేకపోతున్నాను.',
        ta: 'எனக்கு தேர்வுகள் மற்றும் எதிர்காலம் குறித்து அதிக மன அழுத்தம் உள்ளது, யாரிடமும் பேச முடியவில்லை.',
        en: 'I am experiencing severe anxiety about my upcoming exams and future, unable to share with anyone at home.',
        hinglish: 'Mujhe exam aur future ko lekar bohot zyada anxiety ho rahi hai, ghar par kisi se baat nahi ho pa rahi.',
        kn: 'ನನಗೆ ಪರೀಕ್ಷೆಗಳು ಮತ್ತು ಭವಿಷ್ಯದ ಬಗ್ಗೆ ತುಂಬಾ ಆತಂಕವಾಗುತ್ತಿದೆ, ಮನೆಯಲ್ಲಿ ಯಾರೊಂದಿಗೂ ಹೇಳಿಕೊಳ್ಳಲು ಸಾಧ್ಯವಾಗುತ್ತಿಲ್ಲ.',
        bn: 'আমার পরীক্ষা এবং ভবিষ্যৎ নিয়ে খুব দুশ্চিন্তা হচ্ছে, বাড়িতে কাউকে কিছু বলতে পারছি না।'
      },
      replies: {
        te: 'నేను అర్థం చేసుకోగలను. గత నెలలో నాకూ అలాగే అనిపించింది. నువ్వు ఒంటరిగా లేవు, చెప్పు ఏమి జరిగింది?',
        hi: 'मैं समझ सकता हूँ। पिछले महीने मुझे भी ऐसा ही लग रहा था। आप अकेले नहीं हैं, बताइए क्या हुआ?',
        ta: 'நான் புரிந்து கொள்ள முடிகிறது. எனக்கும் அதே நிலைமை இருந்தது. நீங்கள் தனியாக இல்லை, சொல்லுங்கள்.',
        en: "I completely understand what you are going through. I felt the exact same last semester. You are not alone, tell me more.",
        hinglish: 'Main samajh sakta hoon dost. Last month mujhe bhi yahi ho raha tha. You are not alone, batao kya scene hai?',
        kn: 'ನಾನು ಅರ್ಥಮಾಡಿಕೊಳ್ಳಬಲ್ಲೆ. ನನಗೂ ಹಾಗೆಯೇ ಅನ್ನಿಸಿತ್ತು. ನೀವೇನೂ ಒಬ್ಬಂಟಿಯಲ್ಲ, ಹೇಳಿ ಏನಾಯ್ತು?',
        bn: 'আমি বুঝতে পারছি। গত মাসে আমারও এরকম লাগছিল। আপনি একা নন, বলুন কী হয়েছে?'
      },
      aiClass: 'Academic Pressure & Acute Anxiety',
      sentiment: 'Overwhelmed / Seeking Support'
    },
    {
      topic: 'Body Image & Insecurity',
      category: 'Self-Esteem',
      texts: {
        hi: 'सोशल मीडिया देखकर लगता है मेरी बॉडी नॉर्मल नहीं है। शीशा देखने में भी डर लगता है।',
        te: 'సోషల్ మీడియా చూసినప్పుడు నా శరీరం సాధారణంగా లేదనిపిస్తోంది. అద్దంలో చూసుకోవడానికి భయమేస్తుంది.',
        ta: 'சமூக ஊடகங்களைப் பார்க்கும்போது என் உடல் சாதாரணமாக இல்லை எனத் தோன்றுகிறது. கண்ணாடியில் பார்க்கவே தயக்கமாக உள்ளது.',
        en: 'Looking at social media makes me feel my body is not normal. I dread looking in the mirror.',
        hinglish: 'Social media dekh kar lagta hai meri body normal nahi hai. Mirror dekhne me bohot self-conscious feel hota hai.',
        kn: 'ಸೋಶಿಯಲ್ ಮೀಡಿಯಾ ನೋಡಿದಾಗ ನನ್ನ ದೇಹ ಸರಿಯಾಗಿಲ್ಲ ಅನ್ನಿಸುತ್ತದೆ. ಕನ್ನಡಿ ನೋಡಲೂ ಭಯವಾಗುತ್ತದೆ.',
        bn: 'সোশ্যাল মিডিয়া দেখে মনে হয় আমার শরীরটা স্বাভাবিক নয়। আয়নায় দেখতেও ভয় লাগে।'
      },
      replies: {
        te: 'సోషల్ మీడియా నిజం కాదు మిత్రమా! మనమందరం ప్రత్యేకమైన వాళ్ళం. మిమ్మల్ని మీరు తక్కువ చేసుకోకండి.',
        hi: 'सोशल मीडिया असली नहीं होता दोस्त! हम सब अपने तरीके से खूबसूरत हैं। खुद को समय दें।',
        ta: 'சமூக ஊடகங்கள் உண்மையானவை அல்ல தோழா! நாம் அனைவரும் தனித்துவமானவர்கள். உங்களை நேசியுங்கள்.',
        en: "Social media is just a highlight reel, not reality! We all have unique bodies. Please be gentle with yourself.",
        hinglish: 'Social media sab filter hota hai yaar! We all have different journeys. Khud ko accept karna seekho.',
        kn: 'ಸೋಶಿಯಲ್ ಮೀಡಿಯಾ ನಿಜವಲ್ಲ ಸ್ನೇಹಿತರೆ! ನಾವೆಲ್ಲರೂ ವಿಶಿಷ್ಟವಾಗಿದ್ದೇವೆ. ನಿಮ್ಮನ್ನು ನೀವು ಪ್ರೀತಿಸಿ.',
        bn: 'সোশ্যাল মিডিয়া আসল নয় বন্ধু! আমরা সবাই আলাদা ও সুন্দর। নিজের প্রতি যত্নশীল হোন।'
      },
      aiClass: 'Body Dysmorphia & Digital Comparison',
      sentiment: 'Vulnerable / Self-Critical'
    },
    {
      topic: 'Addiction & Late Night Triggers',
      category: 'Habit Recovery',
      texts: {
        hi: 'मैं देर रात अकेले होने पर बुरी आदतों में फिसल जाता हूँ। इसे रोकना बहुत कठिन लग रहा है।',
        te: 'నేను అర్ధరాత్రి ఒంటరిగా ఉన్నప్పుడు చెడు అలవాట్లలోకి జారిపోతున్నాను. ఆపడం చాలా కష్టంగా ఉంది.',
        ta: 'இரவில் தனியாக இருக்கும்போது தீய பழக்கங்களில் வீழ்கிறேன். அதை நிறுத்துவது மிகவும் கடினமாக உள்ளது.',
        en: 'Whenever I am alone late at night, I slip into harmful habits. Breaking this compulsive loop feels exhausting.',
        hinglish: 'Raat ko akele me harmful habits me relapse ho jata hai. Is loop ko break karna impossible lag raha hai.',
        kn: 'ರಾತ್ರಿ ಒಬ್ಬಂಟಿಯಾಗಿದ್ದಾಗ ಕೆಟ್ಟ ಅಭ್ಯಾಸಗಳಿಗೆ ಜಾರುತ್ತಿದ್ದೇನೆ. ಇದನ್ನು ನಿಲ್ಲಿಸುವುದು ಕಷ್ಟವಾಗಿದೆ.',
        bn: 'দেরি রাতে একা থাকলে খারাপ অভ্যাসের মধ্যে পড়ে যাই। এটা বন্ধ করা খুব কঠিন মনে হচ্ছে।'
      },
      replies: {
        te: 'నాకు రెండేళ్లుగా ఇదే సమస్య ఉండేది. రాత్రి 10 గంటల తర్వాత ఫోన్ పక్కన పెట్టడం నాకు సహాయపడింది.',
        hi: 'मुझे भी दो साल तक यही समस्या थी। रात को फोन दूसरे कमरे में रखने से मुझे बहुत मदद मिली।',
        ta: 'எனக்கும் இதே பிரச்சனை இருந்தது. இரவில் மொபைலை தள்ளி வைப்பது எனக்கு உதவியது. உங்களால் முடியும்!',
        en: "I struggled with the exact same trigger for years. Charging my phone in another room by 10 PM broke the cycle.",
        hinglish: 'Same problem mere sath thi dost. Phone ko door rakhna start karo. You can definitely beat this!',
        kn: 'ನನಗೂ ಈ ಸಮಸ್ಯೆ ಇತ್ತು. ರಾತ್ರಿ ಫೋನ್ ದೂರವಿಡುವುದು ನನಗೆ ಸಹಾಯ ಮಾಡಿತು. ನೀವು ಖಂಡిత ಸರಿಹೋಗುತ್ತೀರಿ.',
        bn: 'আমারও এই সমস্যা ছিল। রাতে ফোন দূরে রাখা আমাকে সাহায্য করেছে। আপনি এটা অতিক্রম করতে পারবেন।'
      },
      aiClass: 'Compulsive Relapse & Isolation Vulnerability',
      sentiment: 'Guilt / Seeking Accountability'
    }
  ];

  const [selectedScenarioIndex, setSelectedScenarioIndex] = useState(0);

  const availableLanguages = [
    { code: 'hi', name: 'Hindi', native: 'हिन्दी' },
    { code: 'te', name: 'Telugu', native: 'తెలుగు' },
    { code: 'ta', name: 'Tamil', native: 'தமிழ்' },
    { code: 'en', name: 'English', native: 'English' },
    { code: 'hinglish', name: 'Hinglish', native: 'Hinglish' },
    { code: 'kn', name: 'Kannada', native: 'ಕನ್ನಡ' },
    { code: 'bn', name: 'Bengali', native: 'বাংলা' },
  ];

  const currentScenario = healthScenarios[selectedScenarioIndex];

  // Dynamically resolve translation based on user-defined input & output languages
  const getTranslatedMessage = (text, srcLang, tgtLang) => {
    // If matching preset
    if (currentScenario.texts[tgtLang]) {
      return currentScenario.texts[tgtLang];
    }
    // Fallback dictionary approximation
    return `[Real-Time ${availableLanguages.find(l => l.code === tgtLang)?.name || 'Language'} AI Translation]: ${text}`;
  };

  const getTranslatedReply = (tgtLang, srcLang) => {
    if (currentScenario.replies[srcLang]) {
      return currentScenario.replies[srcLang];
    }
    return currentScenario.replies['en'];
  };

  const activeOriginalText = userInput || currentScenario.texts[inputLang] || currentScenario.texts['hi'];
  const activeTranslatedText = getTranslatedMessage(activeOriginalText, inputLang, outputLang);
  const activePeerReplyOriginal = currentScenario.replies[outputLang] || currentScenario.replies['te'];
  const activePeerReplyTranslated = getTranslatedReply(outputLang, inputLang);

  const handleScenarioClick = (idx) => {
    setSelectedScenarioIndex(idx);
    const chosen = healthScenarios[idx];
    setUserInput(chosen.texts[inputLang] || chosen.texts['hi']);
  };

  const handleInputLangChange = (code) => {
    setInputLang(code);
    const text = currentScenario.texts[code] || currentScenario.texts['en'] || userInput;
    setUserInput(text);
  };

  const handleSimulateVoice = () => {
    setActiveVoicePlaying(true);
    setTimeout(() => {
      setActiveVoicePlaying(false);
    }, 2800);
  };

  const handleProcessTranslation = () => {
    setIsProcessing(true);
    setTimeout(() => {
      setIsProcessing(false);
    }, 450);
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
          
          {/* Requested Heading */}
          <h2 className="font-display text-3xl sm:text-4xl md:text-5xl font-extrabold text-slate-900 tracking-tight">
            Real-Time <span className="text-emerald-600">Translator Simulator</span>
          </h2>
          
          <p className="mt-4 text-base sm:text-lg text-slate-600">
            Define your input and target language below. SafeSpeak AI parses emotional nuances and produces instant live translations in your chosen language with sub-50ms latency.
          </p>

          {/* User Defined Language Selectors */}
          <div className="mt-8 p-4 rounded-2xl bg-white/90 border border-emerald-200/90 shadow-md max-w-2xl mx-auto flex flex-col sm:flex-row items-center justify-between gap-4">
            
            {/* Input Language Picker */}
            <div className="w-full sm:w-auto text-left">
              <label className="block text-[11px] font-bold text-slate-500 uppercase tracking-wider mb-1">
                Your Input Language (User 1)
              </label>
              <select
                value={inputLang}
                onChange={(e) => handleInputLangChange(e.target.value)}
                className="w-full sm:w-44 px-3 py-2 rounded-xl bg-emerald-50/70 border border-emerald-300 text-xs font-bold text-emerald-950 focus:outline-none focus:ring-2 focus:ring-emerald-500 cursor-pointer"
              >
                {availableLanguages.map((l) => (
                  <option key={l.code} value={l.code}>
                    {l.name} ({l.native})
                  </option>
                ))}
              </select>
            </div>

            {/* Exchange Arrow */}
            <div className="flex items-center justify-center w-8 h-8 rounded-full bg-emerald-100 text-emerald-700">
              <ArrowRightLeft className="w-4 h-4" />
            </div>

            {/* Output Language Picker */}
            <div className="w-full sm:w-auto text-left">
              <label className="block text-[11px] font-bold text-slate-500 uppercase tracking-wider mb-1">
                Target Output Language (Peer)
              </label>
              <select
                value={outputLang}
                onChange={(e) => setOutputLang(e.target.value)}
                className="w-full sm:w-44 px-3 py-2 rounded-xl bg-teal-50/70 border border-teal-300 text-xs font-bold text-teal-950 focus:outline-none focus:ring-2 focus:ring-teal-500 cursor-pointer"
              >
                {availableLanguages.map((l) => (
                  <option key={l.code} value={l.code}>
                    {l.name} ({l.native})
                  </option>
                ))}
              </select>
            </div>

          </div>

          {/* Quick Scenario Preset Chips */}
          <div className="mt-6 flex flex-wrap items-center justify-center gap-2">
            {healthScenarios.map((s, idx) => (
              <button
                key={idx}
                onClick={() => handleScenarioClick(idx)}
                className={`px-4 py-2 rounded-full text-xs font-semibold transition-all flex items-center gap-2 cursor-pointer ${
                  selectedScenarioIndex === idx
                    ? 'bg-emerald-600 text-white shadow-md shadow-emerald-600/30 scale-105'
                    : 'bg-white/80 text-slate-600 border border-slate-200 hover:border-emerald-300 hover:bg-emerald-50'
                }`}
              >
                <span>{s.topic}</span>
                <span className={`text-[10px] px-1.5 py-0.5 rounded-full ${
                  selectedScenarioIndex === idx ? 'bg-emerald-700 text-emerald-100' : 'bg-slate-100 text-slate-600'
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
                Active Encrypted Session • Topic: <span className="text-emerald-700 font-bold">{currentScenario.topic}</span>
              </div>
            </div>
            
            <div className="flex items-center gap-3 text-xs">
              <span className="px-2.5 py-1 rounded-md bg-emerald-50 border border-emerald-200 text-emerald-800 font-medium flex items-center gap-1.5">
                <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600" />
                {currentScenario.aiClass}
              </span>
              <span className="px-2.5 py-1 rounded-md bg-teal-50 border border-teal-200 text-teal-800 font-medium">
                SafeSpeak Gemini AI Live
              </span>
            </div>
          </div>

          {/* Dual Chat Screen Grid */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 my-6">
            
            {/* Left Screen: User 1 (Input Language) */}
            <div className="lg:col-span-5 bg-gradient-to-b from-white to-emerald-50/30 rounded-2xl p-5 border border-emerald-100 shadow-sm flex flex-col justify-between">
              <div>
                <div className="flex items-center justify-between mb-4 pb-3 border-b border-slate-100">
                  <div className="flex items-center gap-2.5">
                    <div className="w-9 h-9 rounded-full bg-emerald-100 text-emerald-700 flex items-center justify-center font-bold text-xs border border-emerald-300">
                      🌿 U1
                    </div>
                    <div>
                      <div className="text-xs font-bold text-slate-800">User 1 (You - Anonymous)</div>
                      <div className="text-[11px] text-emerald-600 font-medium">
                        Language: {availableLanguages.find(l => l.code === inputLang)?.name} ({availableLanguages.find(l => l.code === inputLang)?.native})
                      </div>
                    </div>
                  </div>
                  <span className="text-[10px] px-2 py-0.5 rounded bg-emerald-50 text-emerald-700 border border-emerald-200">
                    Alias: Calm Cedar
                  </span>
                </div>

                {/* Message Bubble User 1 sent */}
                <div className="space-y-4">
                  <div className="p-3.5 rounded-2xl rounded-tl-sm bg-emerald-600 text-white text-xs sm:text-sm leading-relaxed shadow-sm">
                    <p className="font-medium">{activeOriginalText}</p>
                    
                    <div className="mt-2 flex items-center justify-between text-[10px] text-emerald-200 border-t border-emerald-500/60 pt-1.5">
                      <span>Sent 1m ago</span>
                      <button 
                        onClick={handleSimulateVoice} 
                        className="flex items-center gap-1 hover:text-white transition-colors bg-emerald-700/50 px-2 py-0.5 rounded cursor-pointer"
                      >
                        <Volume2 className={`w-3 h-3 ${activeVoicePlaying ? 'animate-bounce text-yellow-300' : ''}`} />
                        <span>{activeVoicePlaying ? 'Playing Audio...' : 'Audio STT'}</span>
                      </button>
                    </div>
                  </div>

                  {/* Reply received by User 1 translated into User 1's language */}
                  <div className="p-3.5 rounded-2xl rounded-tr-sm bg-white border border-slate-200 text-slate-800 text-xs sm:text-sm leading-relaxed shadow-sm">
                    <div className="text-[10px] font-bold text-emerald-600 uppercase tracking-wider mb-1 flex items-center gap-1">
                      <Sparkles className="w-3 h-3" /> Auto-Translated into {availableLanguages.find(l => l.code === inputLang)?.name}
                    </div>
                    <p className="font-medium text-slate-800">{activePeerReplyTranslated}</p>
                  </div>
                </div>
              </div>

              {/* Editable Input Box */}
              <div className="mt-6 pt-3 border-t border-slate-100 flex items-center gap-2">
                <input 
                  type="text" 
                  value={userInput}
                  onChange={(e) => setUserInput(e.target.value)}
                  placeholder={`Type any health concern in ${availableLanguages.find(l => l.code === inputLang)?.name}...`}
                  className="w-full text-xs px-3 py-2 rounded-lg bg-slate-50 border border-slate-200 focus:outline-none focus:border-emerald-500 text-slate-800"
                />
                <button 
                  onClick={handleProcessTranslation}
                  className="p-2 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white cursor-pointer transition-colors shadow-sm"
                  title="Generate Translation"
                >
                  <Send className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>

            {/* Middle Pipeline: SafeSpeak AI Translation Engine */}
            <div className="lg:col-span-2 flex flex-col justify-center items-center py-4 px-2 bg-white/80 rounded-2xl border border-emerald-100/80 shadow-sm text-center">
              <div className="w-10 h-10 rounded-xl bg-gradient-to-tr from-emerald-500 to-teal-400 flex items-center justify-center text-white shadow-md shadow-emerald-500/20 mb-3 animate-pulse-slow">
                <ArrowRightLeft className="w-5 h-5" />
              </div>
              <span className="text-xs font-bold text-slate-800">SafeSpeak AI</span>
              <span className="text-[10px] text-slate-500 mt-0.5">Gemini Translation Engine</span>

              <div className="w-full mt-4 space-y-2 text-left">
                <div className="p-2 rounded-lg bg-emerald-50/70 border border-emerald-200/60 text-[10px]">
                  <div className="text-slate-500 font-medium">Topic Classification</div>
                  <div className="font-bold text-emerald-800 truncate">{currentScenario.aiClass}</div>
                </div>
                <div className="p-2 rounded-lg bg-teal-50/70 border border-teal-200/60 text-[10px]">
                  <div className="text-slate-500 font-medium">Emotional Tone</div>
                  <div className="font-bold text-teal-800 truncate">{currentScenario.sentiment}</div>
                </div>
                <div className="p-2 rounded-lg bg-slate-50 border border-slate-200 text-[10px]">
                  <div className="text-slate-500 font-medium">Safety Filter</div>
                  <div className="font-bold text-emerald-600">✓ 100% Safe Space</div>
                </div>
              </div>
            </div>

            {/* Right Screen: User 2 (Output Language) */}
            <div className="lg:col-span-5 bg-gradient-to-b from-white to-teal-50/30 rounded-2xl p-5 border border-teal-100 shadow-sm flex flex-col justify-between">
              <div>
                <div className="flex items-center justify-between mb-4 pb-3 border-b border-slate-100">
                  <div className="flex items-center gap-2.5">
                    <div className="w-9 h-9 rounded-full bg-teal-100 text-teal-700 flex items-center justify-center font-bold text-xs border border-teal-300">
                      🌊 U2
                    </div>
                    <div>
                      <div className="text-xs font-bold text-slate-800">User 2 (Peer Listener)</div>
                      <div className="text-[11px] text-teal-600 font-medium">
                        Language: {availableLanguages.find(l => l.code === outputLang)?.name} ({availableLanguages.find(l => l.code === outputLang)?.native})
                      </div>
                    </div>
                  </div>
                  <span className="text-[10px] px-2 py-0.5 rounded bg-teal-50 text-teal-700 border border-teal-200">
                    Alias: Silent River
                  </span>
                </div>

                {/* Message Received by User 2 translated into User 2's target language */}
                <div className="space-y-4">
                  <div className="p-3.5 rounded-2xl rounded-tr-sm bg-white border border-slate-200 text-slate-800 text-xs sm:text-sm leading-relaxed shadow-sm">
                    <div className="text-[10px] font-bold text-teal-600 uppercase tracking-wider mb-1 flex items-center gap-1">
                      <Sparkles className="w-3 h-3" /> Live Translated to {availableLanguages.find(l => l.code === outputLang)?.name}
                    </div>
                    <p className="font-medium text-slate-800">{activeTranslatedText}</p>
                  </div>

                  {/* Reply User 2 typed in output language */}
                  <div className="p-3.5 rounded-2xl rounded-tl-sm bg-teal-600 text-white text-xs sm:text-sm leading-relaxed shadow-sm">
                    <p className="font-medium">{activePeerReplyOriginal}</p>
                    <div className="mt-2 flex items-center justify-between text-[10px] text-teal-200 border-t border-teal-500/60 pt-1.5">
                      <span>Replied in {availableLanguages.find(l => l.code === outputLang)?.name}</span>
                      <span className="bg-teal-700/50 px-2 py-0.5 rounded font-mono">18ms latency</span>
                    </div>
                  </div>
                </div>
              </div>

              <div className="mt-6 pt-3 border-t border-slate-100 flex items-center justify-between">
                <span className="text-[11px] text-slate-500 font-medium">Auto-translation speed: ~24ms</span>
                <button
                  onClick={onGetStarted}
                  className="px-3.5 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white font-semibold text-xs transition-colors shadow-sm cursor-pointer"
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
              <strong>Zero identity exposure:</strong> SafeSpeak ensures 100% ephemeral encryption. No personal identification is ever shared.
            </span>
          </div>

        </div>

      </div>
    </section>
  );
}
