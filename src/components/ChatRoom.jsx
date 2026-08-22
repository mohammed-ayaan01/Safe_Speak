import React, { useState, useEffect, useRef } from 'react';
import { 
  ShieldCheck, ArrowLeft, Send, Mic, MicOff, Volume2, Sparkles, 
  Bot, User, RefreshCw, AlertCircle, PhoneCall, Heart, 
  CheckCheck, Languages, Lock, MessageSquare, Info, X
} from 'lucide-react';

export default function ChatRoom({ session, onLeaveSession }) {
  const [activeTab, setActiveTab] = useState('peer'); // 'peer' | 'ai'
  const [peerMessages, setPeerMessages] = useState([]);
  const [aiMessages, setAiMessages] = useState([]);
  const [inputText, setInputText] = useState('');
  const [isRecording, setIsRecording] = useState(false);
  const [recordTimer, setRecordTimer] = useState(0);
  const [isTyping, setIsTyping] = useState(false);
  const [showSosModal, setShowSosModal] = useState(false);
  const [activeLang, setActiveLang] = useState(session?.language || 'Hindi');
  const [playingAudioId, setPlayingAudioId] = useState(null);

  const messagesEndRef = useRef(null);

  const scrollToBottom = () => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  };

  // Initial welcome messages based on chosen topic
  useEffect(() => {
    const peerLang = session?.peerLanguage || 'Telugu (తెలుగు)';
    const userLang = activeLang;

    // Initial peer chat history
    setPeerMessages([
      {
        id: 1,
        sender: 'peer',
        senderAlias: session?.matchedPeer?.alias || 'Silent River #9103',
        originalText: 'నమస్కారం, నేను కూడా గత కొన్ని రోజులుగా ఇదే సమస్యతో బాధపడుతున్నాను. మీరు ఎలా ఉన్నారు?',
        originalLang: 'Telugu',
        translatedText: 'नमस्ते, मैं भी पिछले कुछ दिनों से इसी समस्या से जूझ रहा हूँ। आप अभी कैसा महसूस कर रहे हैं?',
        translatedLang: userLang,
        time: 'Just now',
      }
    ]);

    // Initial AI Health Assistant history
    setAiMessages([
      {
        id: 101,
        sender: 'ai',
        text: `Hello ${session?.alias || 'Friend'}. I am your non-judgmental SafeSpeak AI Companion. You are completely anonymous here. I'm here to listen, support you with coping strategies for ${session?.topic || 'your health'}, or just walk you through a calming breathing exercise in ${userLang}. What's on your mind?`,
        translatedText: `नमस्ते ${session?.alias || 'मित्र'}। मैं आपका गैर-निर्णयात्मक (non-judgmental) SafeSpeak AI साथी हूँ। आप यहाँ 100% गोपनीय हैं। मैं आपकी बात सुनने, समझने और सहायता करने के लिए यहाँ हूँ।`,
        time: 'Just now',
      }
    ]);
  }, [session, activeLang]);

  useEffect(() => {
    scrollToBottom();
  }, [peerMessages, aiMessages, isTyping]);

  // Voice recording simulation timer
  useEffect(() => {
    let interval;
    if (isRecording) {
      interval = setInterval(() => {
        setRecordTimer((prev) => prev + 1);
      }, 1000);
    } else {
      setRecordTimer(0);
    }
    return () => clearInterval(interval);
  }, [isRecording]);

  const handleToggleRecord = () => {
    if (!isRecording) {
      setIsRecording(true);
    } else {
      setIsRecording(false);
      // Simulate Whisper transcription
      const voiceSamples = {
        Hindi: 'मुझे कभी-कभी बहुत बेचैनी होती है और दिल की धड़कन बढ़ जाती है।',
        Telugu: 'నాకు కొన్నిసార్లు చాలా భయం మరియు ఒత్తిడి కలుగుతుంది.',
        Tamil: 'எனக்கு சில நேரங்களில் அதிக பதட்டம் மற்றும் மன அழுத்தம் ஏற்படுகிறது.',
        English: 'Sometimes I get sudden waves of overthinking and panic.',
        Hinglish: 'Mujhe achanak overthinking hone lagti hai aur restlessness feel hoti hai.'
      };
      const transcript = voiceSamples[activeLang] || voiceSamples['Hindi'];
      setInputText(transcript);
    }
  };

  const handleSendMessage = () => {
    if (!inputText.trim()) return;

    const currentInput = inputText.trim();
    setInputText('');

    if (activeTab === 'peer') {
      // 1. User message in Peer Chat
      const newMsg = {
        id: Date.now(),
        sender: 'user',
        senderAlias: session?.alias || 'You',
        originalText: currentInput,
        originalLang: activeLang,
        translatedText: `[Auto-Translated to Peer's Language]: ${currentInput}`,
        translatedLang: session?.peerLanguage || 'Telugu',
        time: 'Just now',
      };
      setPeerMessages((prev) => [...prev, newMsg]);

      // Simulate Peer responding with live translation
      setIsTyping(true);
      setTimeout(() => {
        setIsTyping(false);
        const peerReplies = [
          {
            original: 'మీరు చెప్పింది నేను పూర్తిగా అర్థం చేసుకోగలను. మీరు ఒంటరిగా లేరు, మనం కలిసి దీనిని అధిగమించవచ్చు.',
            translated: 'मैं आपकी बात को पूरी तरह समझ सकता हूँ। आप बिल्कुल अकेले नहीं हैं, हम सब मिलकर इससे बाहर निकल सकते हैं।'
          },
          {
            original: 'గతంలో నాకూ అలాగే అనిపించేది. రోజుకు 10 నిమిషాలు నడవడం నాకు చాలా తేలికగా అనిపించేలా చేసింది.',
            translated: 'पहले मुझे भी ऐसा ही लगता था। दिन में 10 मिनट टहलने से मुझे काफी शांति महसूस होती है।'
          }
        ];
        const randomReply = peerReplies[Math.floor(Math.random() * peerReplies.length)];

        setPeerMessages((prev) => [
          ...prev,
          {
            id: Date.now() + 1,
            sender: 'peer',
            senderAlias: session?.matchedPeer?.alias || 'Silent River #9103',
            originalText: randomReply.original,
            originalLang: 'Telugu',
            translatedText: randomReply.translated,
            translatedLang: activeLang,
            time: 'Just now',
          }
        ]);
      }, 2200);

    } else {
      // 2. User message in AI Companion Chat
      const userAiMsg = {
        id: Date.now(),
        sender: 'user',
        text: currentInput,
        time: 'Just now',
      };
      setAiMessages((prev) => [...prev, userAiMsg]);

      // Simulate AI Assistant response
      setIsTyping(true);
      setTimeout(() => {
        setIsTyping(false);
        const aiResponse = generateAiResponse(currentInput, session?.topic, activeLang);
        setAiMessages((prev) => [...prev, aiResponse]);
      }, 1600);
    }
  };

  const generateAiResponse = (query, topic, lang) => {
    return {
      id: Date.now() + 2,
      sender: 'ai',
      text: `Thank you for sharing that openly. What you are experiencing with ${topic || 'this issue'} is valid and more common than you think. 🌿 
      
Here is a quick grounding exercise you can try right now:
1. Inhale deeply for 4 seconds through your nose.
2. Hold gently for 4 seconds.
3. Exhale slowly through your mouth for 6 seconds.

Remember, you are safe here. Would you like to explore why this feeling was triggered today, or prefer a short guided relaxation?`,
      time: 'Just now'
    };
  };

  const handlePlayVoice = (id) => {
    setPlayingAudioId(id);
    setTimeout(() => {
      setPlayingAudioId(null);
    }, 2500);
  };

  const promptChips = [
    "I feel overwhelmed and anxious right now",
    "Can you guide me through a 4-7-8 breathing exercise?",
    "I'm struggling with body image comparison",
    "Nobody at home understands what I'm going through",
    "How do you cope when anxiety hits suddenly?"
  ];

  return (
    <div className="min-h-screen bg-slate-50 text-slate-800 flex flex-col relative overflow-hidden">
      
      {/* Top Header Bar */}
      <header className="bg-white/90 backdrop-blur-md border-b border-emerald-100 px-4 py-3 sticky top-0 z-40 shadow-sm flex items-center justify-between">
        
        {/* Left: Back & Anonymous Persona */}
        <div className="flex items-center gap-3">
          <button
            onClick={onLeaveSession}
            className="p-2 rounded-full bg-slate-100 hover:bg-rose-50 hover:text-rose-600 text-slate-600 transition-colors flex items-center gap-1.5 text-xs font-semibold"
            title="Leave & Destroy Session"
          >
            <ArrowLeft className="w-4 h-4" />
            <span className="hidden sm:inline">Leave Session</span>
          </button>

          <div className="h-6 w-px bg-slate-200 hidden sm:block" />

          {/* User Alias */}
          <div className="flex items-center gap-2">
            <div className="w-8 h-8 rounded-full bg-emerald-100 text-emerald-700 flex items-center justify-center font-bold text-xs border border-emerald-300">
              🌱
            </div>
            <div>
              <div className="flex items-center gap-1.5">
                <span className="text-xs font-bold text-slate-900">{session?.alias || 'Calm Cedar #4092'}</span>
                <span className="text-[10px] px-1.5 py-0.2 rounded bg-emerald-100 text-emerald-800 font-medium">You</span>
              </div>
              <p className="text-[10px] text-slate-500 font-medium">Topic: <strong className="text-emerald-700">{session?.topic || 'Stress & Anxiety'}</strong></p>
            </div>
          </div>
        </div>

        {/* Center: Mode Switcher Tabs */}
        <div className="flex items-center bg-slate-100 p-1 rounded-full border border-slate-200">
          <button
            onClick={() => setActiveTab('peer')}
            className={`px-3 sm:px-4 py-1 rounded-full text-xs font-bold transition-all flex items-center gap-1.5 ${
              activeTab === 'peer'
                ? 'bg-emerald-600 text-white shadow-sm'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            <MessageSquare className="w-3.5 h-3.5" />
            <span>1:1 Peer Chat</span>
            <span className="w-1.5 h-1.5 rounded-full bg-emerald-300 animate-pulse" />
          </button>

          <button
            onClick={() => setActiveTab('ai')}
            className={`px-3 sm:px-4 py-1 rounded-full text-xs font-bold transition-all flex items-center gap-1.5 ${
              activeTab === 'ai'
                ? 'bg-teal-600 text-white shadow-sm'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            <Bot className="w-3.5 h-3.5" />
            <span>AI Companion</span>
            <span className="text-[10px] bg-teal-200 text-teal-900 px-1 rounded-sm font-semibold">Gemini</span>
          </button>
        </div>

        {/* Right: Security & SOS */}
        <div className="flex items-center gap-2">
          
          {/* Active Language indicator */}
          <div className="hidden md:flex items-center gap-1 text-[11px] font-semibold text-emerald-800 bg-emerald-50 px-2.5 py-1 rounded-full border border-emerald-200">
            <Languages className="w-3.5 h-3.5 text-emerald-600" />
            <span>Translating in: {activeLang}</span>
          </div>

          <button
            onClick={() => setShowSosModal(true)}
            className="p-2 rounded-full bg-rose-50 text-rose-600 hover:bg-rose-100 border border-rose-200 transition-colors flex items-center gap-1 text-xs font-bold"
            title="Crisis Assistance"
          >
            <PhoneCall className="w-3.5 h-3.5" />
            <span className="hidden sm:inline">24/7 SOS</span>
          </button>
        </div>

      </header>

      {/* Main Chat Area */}
      <div className="flex-1 max-w-4xl w-full mx-auto p-4 sm:p-6 flex flex-col justify-between overflow-y-auto">
        
        {/* Top Info Banner inside Chat */}
        <div className="bg-emerald-50/80 border border-emerald-200/80 rounded-2xl p-3 mb-6 text-center text-xs text-emerald-900 flex items-center justify-center gap-2 shadow-sm">
          <Lock className="w-3.5 h-3.5 text-emerald-600 flex-shrink-0" />
          <span>
            {activeTab === 'peer' 
              ? `Connected with ${session?.matchedPeer?.alias || 'Silent River #9103'} • Real-Time AI Cross-Translation Active (<40ms)`
              : `SafeSpeak AI Companion Active • Empathetic Mental Health Support • Zero Judgment`}
          </span>
        </div>

        {/* Messages List */}
        <div className="space-y-4 flex-1">
          
          {/* PEER CHAT MESSAGES */}
          {activeTab === 'peer' && peerMessages.map((msg) => (
            <div
              key={msg.id}
              className={`flex flex-col ${msg.sender === 'user' ? 'items-end' : 'items-start'}`}
            >
              <div className="flex items-center gap-1.5 mb-1 px-1 text-[11px] font-medium text-slate-500">
                <span>{msg.senderAlias}</span>
                <span>•</span>
                <span>{msg.time}</span>
              </div>

              <div
                className={`max-w-lg p-4 rounded-2xl shadow-sm text-xs sm:text-sm leading-relaxed ${
                  msg.sender === 'user'
                    ? 'bg-emerald-600 text-white rounded-tr-sm'
                    : 'bg-white text-slate-800 border border-slate-200/90 rounded-tl-sm'
                }`}
              >
                {/* Original Message */}
                <p className="font-medium">{msg.originalText}</p>

                {/* Real-time AI Translation Box */}
                <div
                  className={`mt-2.5 pt-2 border-t text-[11px] ${
                    msg.sender === 'user'
                      ? 'border-emerald-500/80 text-emerald-100 bg-emerald-700/40 p-2 rounded-xl'
                      : 'border-slate-100 text-emerald-800 bg-emerald-50/70 p-2 rounded-xl'
                  }`}
                >
                  <div className="flex items-center justify-between font-bold mb-0.5">
                    <span className="flex items-center gap-1 text-[10px] uppercase tracking-wider">
                      <Sparkles className="w-3 h-3 text-emerald-400" />
                      Auto-Translated ({msg.translatedLang || activeLang})
                    </span>
                    <button
                      onClick={() => handlePlayVoice(msg.id)}
                      className="hover:underline flex items-center gap-1 font-normal text-[10px]"
                    >
                      <Volume2 className={`w-3 h-3 ${playingAudioId === msg.id ? 'animate-bounce text-yellow-300' : ''}`} />
                      <span>{playingAudioId === msg.id ? 'Speaking...' : 'Listen'}</span>
                    </button>
                  </div>
                  <p className="italic font-sans">{msg.translatedText}</p>
                </div>
              </div>
            </div>
          ))}

          {/* AI COMPANION MESSAGES */}
          {activeTab === 'ai' && aiMessages.map((msg) => (
            <div
              key={msg.id}
              className={`flex flex-col ${msg.sender === 'user' ? 'items-end' : 'items-start'}`}
            >
              <div className="flex items-center gap-1.5 mb-1 px-1 text-[11px] font-medium text-slate-500">
                <span className="flex items-center gap-1">
                  {msg.sender === 'ai' ? <Bot className="w-3.5 h-3.5 text-teal-600" /> : <User className="w-3.5 h-3.5 text-emerald-600" />}
                  {msg.sender === 'ai' ? 'SafeSpeak AI Companion' : 'You'}
                </span>
                <span>•</span>
                <span>{msg.time}</span>
              </div>

              <div
                className={`max-w-lg p-4 rounded-2xl shadow-sm text-xs sm:text-sm leading-relaxed whitespace-pre-line ${
                  msg.sender === 'user'
                    ? 'bg-emerald-600 text-white rounded-tr-sm'
                    : 'bg-white text-slate-800 border border-teal-200/80 rounded-tl-sm'
                }`}
              >
                <p className="font-normal">{msg.text}</p>
              </div>
            </div>
          ))}

          {/* Typing Indicator */}
          {isTyping && (
            <div className="flex items-center gap-2 p-3 rounded-2xl bg-white border border-slate-200 w-fit text-xs text-slate-500 shadow-sm animate-pulse">
              <span className="w-2 h-2 rounded-full bg-emerald-500 animate-ping" />
              <span>{activeTab === 'peer' ? `${session?.matchedPeer?.alias || 'Peer'} is typing in Telugu...` : 'SafeSpeak AI is crafting empathetic response...'}</span>
            </div>
          )}

          <div ref={messagesEndRef} />
        </div>

        {/* Bottom Input Area & Quick Chips */}
        <div className="mt-6 pt-4 border-t border-slate-200/80">
          
          {/* Quick Prompt Chips */}
          <div className="flex items-center gap-2 overflow-x-auto pb-2 mb-3 no-scrollbar">
            {promptChips.map((chip, i) => (
              <button
                key={i}
                onClick={() => setInputText(chip)}
                className="px-3 py-1 rounded-full bg-white border border-slate-200 hover:border-emerald-400 hover:bg-emerald-50 text-[11px] font-medium text-slate-600 hover:text-emerald-800 whitespace-nowrap shadow-2xs transition-all"
              >
                {chip}
              </button>
            ))}
          </div>

          {/* Recording Status Banner if Mic Active */}
          {isRecording && (
            <div className="mb-3 p-3 rounded-xl bg-rose-50 border border-rose-200 text-rose-800 flex items-center justify-between text-xs animate-pulse">
              <div className="flex items-center gap-2 font-semibold">
                <span className="w-2.5 h-2.5 rounded-full bg-rose-600 animate-ping" />
                <span>Whisper Audio Recording in {activeLang}... ({recordTimer}s)</span>
              </div>
              <button
                onClick={handleToggleRecord}
                className="px-2.5 py-1 rounded-lg bg-rose-600 text-white font-bold text-[11px] hover:bg-rose-700 transition-colors"
              >
                Done Speaking
              </button>
            </div>
          )}

          {/* Input Box */}
          <div className="flex items-center gap-2 bg-white p-2 rounded-2xl border border-slate-200 focus-within:border-emerald-500 shadow-md">
            
            {/* Mic button */}
            <button
              onClick={handleToggleRecord}
              className={`p-2.5 rounded-xl transition-all ${
                isRecording 
                  ? 'bg-rose-600 text-white animate-bounce' 
                  : 'bg-emerald-50 hover:bg-emerald-100 text-emerald-700'
              }`}
              title="Whisper Voice to Text"
            >
              {isRecording ? <MicOff className="w-4 h-4" /> : <Mic className="w-4 h-4" />}
            </button>

            {/* Text input */}
            <input
              type="text"
              value={inputText}
              onChange={(e) => setInputText(e.target.value)}
              onKeyDown={(e) => e.key === 'Enter' && handleSendMessage()}
              placeholder={
                activeTab === 'peer'
                  ? `Type freely in ${activeLang} (Hindi, Telugu, Tamil, Hinglish, English)...`
                  : `Ask SafeSpeak AI anything about ${session?.topic || 'health and stress'}...`
              }
              className="w-full text-xs sm:text-sm px-2 py-1.5 focus:outline-none bg-transparent text-slate-800 placeholder:text-slate-400"
            />

            {/* Send Button */}
            <button
              onClick={handleSendMessage}
              disabled={!inputText.trim()}
              className="p-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white disabled:opacity-40 disabled:cursor-not-allowed shadow-md shadow-emerald-600/20 transition-all"
            >
              <Send className="w-4 h-4" />
            </button>

          </div>

          <div className="mt-2 text-center text-[10px] text-slate-400 flex items-center justify-center gap-2">
            <ShieldCheck className="w-3 h-3 text-emerald-600" />
            <span>End-to-End Ephemeral • Zero Identity Logs • Auto-destructs upon leaving</span>
          </div>

        </div>

      </div>

      {/* SOS Modal */}
      {showSosModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-sm animate-in fade-in">
          <div className="bg-white rounded-3xl p-6 max-w-md w-full border border-rose-200 shadow-2xl relative">
            <button
              onClick={() => setShowSosModal(false)}
              className="absolute top-4 right-4 p-1.5 rounded-full hover:bg-slate-100 text-slate-400 hover:text-slate-600"
            >
              <X className="w-4 h-4" />
            </button>

            <div className="w-12 h-12 rounded-2xl bg-rose-100 text-rose-600 flex items-center justify-center mb-4">
              <PhoneCall className="w-6 h-6" />
            </div>

            <h3 className="font-display text-xl font-bold text-slate-900 mb-1">
              24/7 Verified Crisis Helplines
            </h3>
            <p className="text-xs text-slate-600 mb-4">
              If you are in acute emotional distress, certified professional medical counselors are available right now:
            </p>

            <div className="space-y-2.5 text-xs">
              <div className="p-3 rounded-xl bg-rose-50 border border-rose-200 flex items-center justify-between">
                <div>
                  <div className="font-bold text-rose-900">Tele-MANAS (Govt of India)</div>
                  <div className="text-[10px] text-rose-700">24/7 Free • All Indian Languages</div>
                </div>
                <a href="tel:14416" className="px-3 py-1.5 rounded-lg bg-rose-600 text-white font-bold font-mono">
                  14416
                </a>
              </div>

              <div className="p-3 rounded-xl bg-slate-50 border border-slate-200 flex items-center justify-between">
                <div>
                  <div className="font-bold text-slate-800">KIRAN Hotline</div>
                  <div className="text-[10px] text-slate-500">Toll-Free • 13 Languages</div>
                </div>
                <a href="tel:18005990019" className="px-3 py-1.5 rounded-lg bg-emerald-600 text-white font-bold font-mono">
                  1800-599-0019
                </a>
              </div>
            </div>

            <button
              onClick={() => setShowSosModal(false)}
              className="w-full mt-5 py-2.5 rounded-full bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-bold transition-colors"
            >
              Return to Safe Chat
            </button>
          </div>
        </div>
      )}

    </div>
  );
}
