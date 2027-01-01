import React, { useState, useEffect, useRef } from 'react';
import { 
  ShieldCheck, ArrowLeft, Send, Mic, MicOff, Volume2, Sparkles, 
  Bot, User, RefreshCw, AlertCircle, PhoneCall, Heart, 
  CheckCheck, Languages, Lock, MessageSquare, Info, X
} from 'lucide-react';
import { chatWithCompanion, transcribeAudioBlob } from '../utils/gemini';

const P0_LANGUAGE_OPTIONS = ['English', 'Hindi', 'Telugu', 'Tamil', 'Hinglish'];
const TTS_LANG_MAP = {
  English: 'en-IN',
  Hindi: 'hi-IN',
  Telugu: 'te-IN',
  Tamil: 'ta-IN',
  Hinglish: 'en-IN',
};
const MAX_RECORDING_SECONDS = 60;

export default function ChatRoom({ session, socket, onLeaveSession, onFindNewPeer }) {
  const [activeTab, setActiveTab] = useState('peer'); // 'peer' | 'ai'
  const [peerMessages, setPeerMessages] = useState([]);
  const [aiMessages, setAiMessages] = useState([]);
  const [inputText, setInputText] = useState('');
  const [isRecording, setIsRecording] = useState(false);
  const [isTranscribing, setIsTranscribing] = useState(false);
  const [recordTimer, setRecordTimer] = useState(0);
  const [isTyping, setIsTyping] = useState(false);
  const [peerTyping, setPeerTyping] = useState(false);
  const [peerStatus, setPeerStatus] = useState('online'); // 'online' | 'reconnecting' | 'offline'
  const [conversationEnded, setConversationEnded] = useState(false);
  const [endedReason, setEndedReason] = useState('');
  const [chatError, setChatError] = useState('');
  const [showSosModal, setShowSosModal] = useState(false);
  const [safetyNotice, setSafetyNotice] = useState(null); // { category, severityLevel, message, degradedNotice, resources }
  const [activeLang, setActiveLang] = useState(session?.language || 'English');
  const [playingAudioId, setPlayingAudioId] = useState(null);
  const [ttsNotice, setTtsNotice] = useState('');
  const [showOriginalMap, setShowOriginalMap] = useState({});
  const [wsConnected, setWsConnected] = useState(Boolean(socket?.connected));
  const typingTimeoutRef = useRef(null);
  const mediaRecorderRef = useRef(null);
  const mediaStreamRef = useRef(null);
  const audioChunksRef = useRef([]);
  const recordStartRef = useRef(0);
  const cancelRecordingRef = useRef(false);

  const messagesEndRef = useRef(null);
  const [speechError, setSpeechError] = useState('');

  const scrollToBottom = () => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  };

  // Reset peer messages and stop any active TTS only when entering a brand new room/session
  useEffect(() => {
    if (typeof window !== 'undefined' && window.speechSynthesis) {
      window.speechSynthesis.cancel();
    }
    setPlayingAudioId(null);
    setPeerMessages([]);
    setConversationEnded(false);
    setEndedReason('');
    setPeerTyping(false);
    setPeerStatus('online');
    setChatError('');
    setSafetyNotice(null);
  }, [session?.roomId]);

  // Stop any active TTS immediately when the conversation ends
  useEffect(() => {
    if (conversationEnded && typeof window !== 'undefined' && window.speechSynthesis) {
      window.speechSynthesis.cancel();
      setPlayingAudioId(null);
    }
  }, [conversationEnded]);

  // Initial AI Companion welcome message (not a medical professional)
  useEffect(() => {
    const userLang = activeLang;
    setAiMessages([
      {
        id: 101,
        sender: 'ai',
        text: `Hello ${session?.alias || 'Friend'}. I am your SafeSpeak AI Companion — an automated support tool, not a medical professional or emergency service. I'm here to listen, share gentle grounding exercises for ${session?.topic || 'your wellbeing'}, and help in ${userLang}. What's on your mind?`,
        time: 'Just now',
      }
    ]);
  }, [session?.sessionId, session?.alias, session?.topic, activeLang]);

  useEffect(() => {
    scrollToBottom();
  }, [peerMessages, aiMessages, isTyping]);

  // Stop TTS and release microphone cleanly when leaving chat or unmounting
  useEffect(() => {
    return () => {
      if (typeof window !== 'undefined' && window.speechSynthesis) {
        window.speechSynthesis.cancel();
      }
      if (mediaRecorderRef.current && mediaRecorderRef.current.state !== 'inactive') {
        cancelRecordingRef.current = true;
        mediaRecorderRef.current.stop();
      }
      mediaStreamRef.current?.getTracks().forEach((track) => track.stop());
    };
  }, []);

  // Voice recording duration timer (auto-stops at 60s)
  useEffect(() => {
    let interval;
    if (isRecording) {
      interval = setInterval(() => {
        setRecordTimer((prev) => {
          if (prev + 1 >= MAX_RECORDING_SECONDS) {
            if (mediaRecorderRef.current && mediaRecorderRef.current.state !== 'inactive') {
              mediaRecorderRef.current.stop();
            }
            return MAX_RECORDING_SECONDS;
          }
          return prev + 1;
        });
      }, 1000);
    } else {
      setRecordTimer(0);
    }
    return () => clearInterval(interval);
  }, [isRecording]);

  // Socket.IO delivers messages only to the matched room.
  useEffect(() => {
    if (!socket) return;
    const onConnect = () => { setWsConnected(true); setChatError(''); };
    const onDisconnect = () => { setWsConnected(false); setPeerTyping(false); };
    const onTyping = ({ isTyping: typing }) => setPeerTyping(Boolean(typing));
    const onPeerStatus = ({ status }) => setPeerStatus(status || 'online');
    const onMessage = (data) => {
      const originalText = data.originalText || data.text || '';
      const hasTranslation =
        data.translationStatus === 'translated' && Boolean(data.translatedText);

      if (data.requiresHelpline) {
        setShowSosModal(true);
      }

      if (data.safetyWarning) {
        setSafetyNotice({
          category: data.safetyWarning.category,
          severityLevel: data.safetyWarning.severityLevel,
          message: data.safetyWarning.message,
          degradedNotice:
            data.classificationStatus === 'degraded_rules_only'
              ? 'Contextual AI safety check is temporarily unavailable; basic rule-based checks remain active.'
              : null,
        });
      }

      setPeerTyping(false);
      setPeerMessages((prev) => [
        ...prev,
        {
          id: data.id || Date.now(),
          sender: 'peer',
          senderAlias: data.senderAlias || session?.matchedPeer?.alias || 'Peer',
          originalText,
          originalLang: data.sourceLanguage || data.language || 'English',
          translatedText: hasTranslation ? data.translatedText : null,
          translatedLang: data.targetLanguage || activeLang,
          translationStatus: data.translationStatus || 'unavailable',
          safetyWarning: data.safetyWarning || null,
          time: data.sentAt
            ? new Date(data.sentAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
            : 'Just now',
        },
      ]);
    };
    const onSafetyAlert = (payload) => {
      if (payload?.requiresHelpline) {
        setShowSosModal(true);
      }
      if (payload?.message || payload?.degradedNotice) {
        setSafetyNotice({
          category: payload.category,
          severityLevel: payload.severityLevel,
          message: payload.message,
          degradedNotice: payload.degradedNotice,
          resources: payload.resources || [],
        });
      }
    };
    const onPeerLeft = (payload) => {
      const reason = payload?.reason || 'user_left';
      setConversationEnded(true);
      setEndedReason(reason);
      setPeerStatus('offline');
      setPeerTyping(false);
      const label =
        reason === 'disconnect' ? 'Your peer disconnected and the conversation has ended.' :
        reason === 'reported' ? 'This conversation was ended for safety review.' :
        reason === 'blocked' ? 'This conversation has ended.' :
        'Your peer has left the conversation.';
      setPeerMessages((messages) => [...messages, { id: `sys-${Date.now()}`, sender: 'peer', senderAlias: 'SafeSpeak', originalText: label, originalLang: 'English', translatedText: label, translatedLang: activeLang, time: 'Now' }]);
    };
    socket.on('connect', onConnect);
    socket.on('disconnect', onDisconnect);
    socket.on('typing', onTyping);
    socket.on('peer-status', onPeerStatus);
    socket.on('chat-message', onMessage);
    socket.on('safety-alert', onSafetyAlert);
    socket.on('peer-left', onPeerLeft);
    setWsConnected(socket.connected);
    return () => {
      socket.off('connect', onConnect);
      socket.off('disconnect', onDisconnect);
      socket.off('typing', onTyping);
      socket.off('peer-status', onPeerStatus);
      socket.off('chat-message', onMessage);
      socket.off('safety-alert', onSafetyAlert);
      socket.off('peer-left', onPeerLeft);
    };
  }, [socket, session, activeLang]);

  const handleCancelRecord = () => {
    cancelRecordingRef.current = true;
    if (mediaRecorderRef.current && mediaRecorderRef.current.state !== 'inactive') {
      mediaRecorderRef.current.stop();
    }
    mediaStreamRef.current?.getTracks().forEach((track) => track.stop());
    setIsRecording(false);
    setSpeechError('');
  };

  const handleToggleRecord = async () => {
    if (isRecording) {
      cancelRecordingRef.current = false;
      if (mediaRecorderRef.current && mediaRecorderRef.current.state !== 'inactive') {
        mediaRecorderRef.current.stop();
      }
      return;
    }

    if (typeof navigator === 'undefined' || !navigator.mediaDevices?.getUserMedia || typeof MediaRecorder === 'undefined') {
      setSpeechError('Voice recording is not supported in this browser. Please type your message instead.');
      return;
    }

    setSpeechError('');
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      mediaStreamRef.current = stream;
      audioChunksRef.current = [];
      cancelRecordingRef.current = false;

      const mimeType = MediaRecorder.isTypeSupported('audio/webm') ? 'audio/webm' : '';
      const recorder = mimeType ? new MediaRecorder(stream, { mimeType }) : new MediaRecorder(stream);
      mediaRecorderRef.current = recorder;
      recordStartRef.current = Date.now();

      recorder.ondataavailable = (event) => {
        if (event.data && event.data.size > 0) {
          audioChunksRef.current.push(event.data);
        }
      };

      recorder.onstop = async () => {
        stream.getTracks().forEach((track) => track.stop());
        setIsRecording(false);

        if (cancelRecordingRef.current) {
          audioChunksRef.current = [];
          return;
        }

        const durationSeconds = Math.max(1, Math.round((Date.now() - recordStartRef.current) / 1000));
        const blob = new Blob(audioChunksRef.current, { type: recorder.mimeType || 'audio/webm' });
        audioChunksRef.current = [];

        if (blob.size === 0) {
          setSpeechError('No audio was captured. Please try speaking again.');
          return;
        }

        setIsTranscribing(true);
        try {
          const res = await transcribeAudioBlob(blob, {
            languageHint: activeLang,
            durationSeconds,
          });
          if (res?.transcript) {
            // Put transcript into input box for explicit user review before sending
            setInputText((prev) => (prev ? `${prev} ${res.transcript}` : res.transcript));
          } else {
            setSpeechError('Could not detect clear speech. Please try again or type your message.');
          }
        } catch (err) {
          setSpeechError(err.message || 'Voice transcription is unavailable right now.');
        } finally {
          setIsTranscribing(false);
        }
      };

      recorder.start();
      setIsRecording(true);
    } catch (err) {
      setSpeechError(
        err?.name === 'NotAllowedError'
          ? 'Microphone permission was denied. Allow microphone access or type your message.'
          : 'Could not access the microphone. Please check your device settings.'
      );
      setIsRecording(false);
    }
  };

  const handleInputChange = (e) => {
    const val = e.target.value;
    setInputText(val);
    if (activeTab === 'peer' && wsConnected && socket && !conversationEnded) {
      socket.emit('typing', { isTyping: Boolean(val.trim()) });
      clearTimeout(typingTimeoutRef.current);
      typingTimeoutRef.current = setTimeout(() => {
        socket.emit('typing', { isTyping: false });
      }, 1500);
    }
  };

  const handleBlockPeer = () => {
    if (!socket || conversationEnded) return;
    if (!window.confirm('Block this peer and end the conversation? You will not be matched with them again in this session.')) return;
    socket.emit('block-peer', (ack) => {
      if (!ack?.ok) {
        setChatError(ack?.error || 'Could not block peer right now.');
      } else {
        setConversationEnded(true);
        setEndedReason('blocked');
      }
    });
  };

  const handleReportPeer = () => {
    if (!socket || conversationEnded) return;
    if (!window.confirm('Report this peer for unsafe behavior and end the conversation? No full transcript will be stored.')) return;
    socket.emit('report-peer', { category: 'harassment' }, (ack) => {
      if (!ack?.ok) {
        setChatError(ack?.error || 'Could not submit report right now.');
      } else {
        setConversationEnded(true);
        setEndedReason('reported');
      }
    });
  };

  const handleSendMessage = async () => {
    if (!inputText.trim()) return;
    if (activeTab === 'peer' && conversationEnded) return;

    const currentInput = inputText.trim();
    setInputText('');
    setChatError('');
    if (activeTab === 'peer' && socket) {
      clearTimeout(typingTimeoutRef.current);
      socket.emit('typing', { isTyping: false });
    }

    if (activeTab === 'peer') {
      if (!wsConnected || !socket) {
        setChatError('You are currently disconnected. Please wait while we reconnect.');
        return;
      }

      const clientMsgId = `msg-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
      const peerLangName = session?.matchedPeer?.language || 'English';

      const optimisticMsg = {
        id: clientMsgId,
        clientMsgId,
        sender: 'user',
        senderAlias: session?.alias || 'You',
        originalText: currentInput,
        originalLang: activeLang,
        translatedText: currentInput,
        translatedLang: peerLangName,
        status: 'sending',
        time: 'Sending…',
      };
      setPeerMessages((prev) => [...prev, optimisticMsg]);

      socket.emit('chat-message', { language: activeLang, text: currentInput, clientMsgId }, async (ack) => {
        if (!ack?.ok) {
          setChatError(ack?.error || 'Message could not be delivered.');
          setPeerMessages((prev) =>
            prev.map((m) => (m.clientMsgId === clientMsgId ? { ...m, status: 'failed', time: 'Failed' } : m))
          );
          return;
        }

        if (ack.requiresHelpline) {
          setShowSosModal(true);
        }

        const safeText = ack.redactedText || currentInput;
        const deliveredTime = ack.sentAt
          ? new Date(ack.sentAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
          : 'Delivered';

        setPeerMessages((prev) =>
          prev.map((m) =>
            m.clientMsgId === clientMsgId
              ? {
                  ...m,
                  id: ack.id || clientMsgId,
                  originalText: safeText,
                  translatedText: safeText,
                  status: 'delivered',
                  time: deliveredTime,
                }
              : m
          )
        );
      });

    } else {
      // 2. User message in AI Companion Chat
      const userAiMsg = {
        id: Date.now(),
        sender: 'user',
        text: currentInput,
        time: 'Just now',
      };
      setAiMessages((prev) => [...prev, userAiMsg]);

      setIsTyping(true);
      const companionRes = await chatWithCompanion(
        currentInput,
        session?.topic,
        activeLang,
        aiMessages
      );
      setIsTyping(false);
      if (companionRes.requiresHelpline) {
        setShowSosModal(true);
      }
      setAiMessages((prev) => [
        ...prev,
        {
          id: Date.now() + 2,
          sender: 'ai',
          text: companionRes.response,
          time: 'Just now'
        }
      ]);
    }
  };

  const handlePlayVoice = (id, text, lang) => {
    setTtsNotice('');
    if (typeof window === 'undefined' || !window.speechSynthesis || typeof SpeechSynthesisUtterance === 'undefined') {
      setTtsNotice('Message playback is not supported in this browser.');
      return;
    }

    // Stop current speech if clicking the active message again
    if (playingAudioId === id) {
      window.speechSynthesis.cancel();
      setPlayingAudioId(null);
      return;
    }

    // Prevent overlapping playback
    window.speechSynthesis.cancel();

    const targetLocale = TTS_LANG_MAP[lang] || 'en-IN';
    const utterance = new SpeechSynthesisUtterance(text);
    utterance.lang = targetLocale;

    const voices = window.speechSynthesis.getVoices();
    const matchedVoice =
      voices.find((v) => v.lang.toLowerCase() === targetLocale.toLowerCase()) ||
      voices.find((v) => v.lang.toLowerCase().startsWith(targetLocale.slice(0, 2).toLowerCase()));

    if (matchedVoice) {
      utterance.voice = matchedVoice;
    } else if (voices.length > 0 && lang !== 'English' && lang !== 'Hinglish') {
      setTtsNotice(`No dedicated ${lang} voice found in this browser; using default voice.`);
    }

    utterance.onend = () => setPlayingAudioId(null);
    utterance.onerror = () => {
      setPlayingAudioId(null);
      setTtsNotice('Could not play message audio in this browser.');
    };

    setPlayingAudioId(id);
    window.speechSynthesis.speak(utterance);
  };

  const toggleShowOriginal = (id) => {
    setShowOriginalMap((prev) => ({ ...prev, [id]: !prev[id] }));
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
          
          {/* Active Language selector (P0 languages) */}
          <div className="hidden md:flex items-center gap-1.5 text-[11px] font-semibold text-emerald-800 bg-emerald-50 px-2.5 py-1 rounded-full border border-emerald-200">
            <Languages className="w-3.5 h-3.5 text-emerald-600" />
            <select
              value={activeLang}
              onChange={(e) => {
                const nextLang = e.target.value;
                setActiveLang(nextLang);
                if (socket && wsConnected) {
                  socket.emit('update-language', { language: nextLang }, (ack) => {
                    if (!ack?.ok) {
                      setChatError(ack?.error || 'Could not update language preference on server.');
                    }
                  });
                }
              }}
              aria-label="Preferred language"
              className="bg-transparent text-emerald-900 font-semibold focus:outline-none cursor-pointer"
            >
              {P0_LANGUAGE_OPTIONS.map((lang) => (
                <option key={lang} value={lang}>
                  {lang}
                </option>
              ))}
            </select>
          </div>

          {activeTab === 'peer' && !conversationEnded && (
            <>
              <button
                onClick={handleBlockPeer}
                className="p-2 rounded-full bg-slate-100 text-slate-600 hover:bg-amber-50 hover:text-amber-700 border border-slate-200 transition-colors text-[11px] font-semibold hidden sm:flex"
                title="Block peer and end chat"
              >
                Block
              </button>
              <button
                onClick={handleReportPeer}
                className="p-2 rounded-full bg-slate-100 text-slate-600 hover:bg-rose-50 hover:text-rose-700 border border-slate-200 transition-colors text-[11px] font-semibold hidden sm:flex"
                title="Report peer and end chat"
              >
                Report
              </button>
            </>
          )}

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
        <div className="bg-emerald-50/80 border border-emerald-200/80 rounded-2xl p-3 mb-6 text-center text-xs text-emerald-900 flex flex-col sm:flex-row items-center justify-center gap-2 shadow-sm">
          <div className="flex items-center gap-1.5">
            <Lock className="w-3.5 h-3.5 text-emerald-600 flex-shrink-0" />
            <span>
              {activeTab === 'peer' 
                ? `Connected with ${session?.matchedPeer?.alias || 'Silent River #9103'} • Real-Time AI Cross-Translation Active`
                : `SafeSpeak AI Companion Active • Empathetic Mental Health Support • Zero Judgment`}
            </span>
          </div>
          {activeTab === 'peer' && (
            <div className="flex items-center gap-1.5 sm:ml-2 sm:pl-2 sm:border-l border-emerald-200/80">
              <span className={`w-1.5 h-1.5 rounded-full ${conversationEnded ? 'bg-slate-400' : !wsConnected || peerStatus === 'reconnecting' ? 'bg-amber-500 animate-pulse' : peerStatus === 'offline' ? 'bg-rose-500' : 'bg-emerald-500 animate-pulse'}`} />
              <span className="text-[10px] text-slate-500 font-semibold uppercase tracking-wider">
                {conversationEnded ? 'Ended' : !wsConnected ? 'Reconnecting…' : peerStatus === 'reconnecting' ? 'Peer Reconnecting…' : peerStatus === 'offline' ? 'Peer Offline' : 'Connected'}
              </span>
            </div>
          )}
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
                {msg.sender === 'user' && msg.status && (
                  <span className={`text-[10px] font-semibold ${msg.status === 'failed' ? 'text-rose-600' : msg.status === 'sending' ? 'text-amber-600' : 'text-emerald-600'}`}>
                    • {msg.status === 'sending' ? 'Sending' : msg.status === 'failed' ? 'Failed' : 'Delivered'}
                  </span>
                )}
              </div>

              <div
                className={`max-w-lg p-4 rounded-2xl shadow-sm text-xs sm:text-sm leading-relaxed ${
                  msg.sender === 'user'
                    ? 'bg-emerald-600 text-white rounded-tr-sm'
                    : 'bg-white text-slate-800 border border-slate-200/90 rounded-tl-sm'
                }`}
              >
                {/* Peer/User Message Content & Translation Toggle */}
                {msg.sender === 'peer' && msg.translatedText ? (
                  <>
                    <p className="font-medium">
                      {showOriginalMap[msg.id] ? msg.originalText : msg.translatedText}
                    </p>
                    <div className="mt-2.5 pt-2 border-t text-[11px] border-slate-100 text-emerald-800 bg-emerald-50/70 p-2 rounded-xl">
                      <div className="flex items-center justify-between font-bold gap-2">
                        <span className="flex items-center gap-1 text-[10px] uppercase tracking-wider">
                          <Sparkles className="w-3 h-3 text-emerald-500" />
                          {showOriginalMap[msg.id]
                            ? `Original (${msg.originalLang})`
                            : `Translated (${msg.originalLang} → ${msg.translatedLang})`}
                        </span>
                        <div className="flex items-center gap-2">
                          <button
                            onClick={() => toggleShowOriginal(msg.id)}
                            className="hover:underline font-semibold text-[10px]"
                          >
                            {showOriginalMap[msg.id] ? 'Show Translation' : 'Show Original'}
                          </button>
                          <button
                            onClick={() =>
                              handlePlayVoice(
                                msg.id,
                                showOriginalMap[msg.id] ? msg.originalText : msg.translatedText,
                                showOriginalMap[msg.id] ? msg.originalLang : msg.translatedLang
                              )
                            }
                            className="hover:underline flex items-center gap-1 font-normal text-[10px]"
                          >
                            <Volume2 className={`w-3 h-3 ${playingAudioId === msg.id ? 'animate-bounce text-emerald-600' : ''}`} />
                            <span>{playingAudioId === msg.id ? 'Stop' : 'Play'}</span>
                          </button>
                        </div>
                      </div>
                    </div>
                  </>
                ) : (
                  <>
                    <p className="font-medium">{msg.originalText}</p>
                    {msg.sender === 'peer' && (
                      <div className="mt-2 pt-1.5 border-t border-slate-100 flex items-center justify-between text-[10px] text-slate-500">
                        <span>
                          {msg.translationStatus === 'skipped_same_language'
                            ? `Same language (${msg.originalLang})`
                            : msg.translationStatus === 'failed' || msg.translationStatus === 'unavailable'
                              ? 'Translation unavailable — showing original'
                              : `${msg.originalLang}`}
                        </span>
                        <button
                          onClick={() => handlePlayVoice(msg.id, msg.originalText, msg.originalLang)}
                          className="hover:underline flex items-center gap-1 text-emerald-700"
                        >
                          <Volume2 className={`w-3 h-3 ${playingAudioId === msg.id ? 'animate-bounce' : ''}`} />
                          <span>{playingAudioId === msg.id ? 'Stop' : 'Play'}</span>
                        </button>
                      </div>
                    )}
                  </>
                )}
                {msg.safetyWarning?.category === 'medical_risk' && (
                  <div className="mt-2 px-2 py-1 rounded-lg bg-amber-50 border border-amber-200 text-[10px] text-amber-900">
                    Reminder: Peer chat is not medical advice. Consult a qualified doctor before changing medication or treatment.
                  </div>
                )}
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
          {(isTyping || (activeTab === 'peer' && peerTyping)) && (
            <div className="flex items-center gap-2 p-3 rounded-2xl bg-white border border-slate-200 w-fit text-xs text-slate-500 shadow-sm animate-pulse">
              <span className="w-2 h-2 rounded-full bg-emerald-500 animate-ping" />
              <span>{activeTab === 'peer' ? `${session?.matchedPeer?.alias || 'Peer'} is typing...` : 'SafeSpeak AI is crafting a supportive response...'}</span>
            </div>
          )}

          {safetyNotice && (
            <div
              className={`p-3 rounded-xl border text-xs flex items-start justify-between gap-3 ${
                safetyNotice.severityLevel >= 3
                  ? 'bg-amber-50 border-amber-300 text-amber-950'
                  : 'bg-slate-50 border-slate-200 text-slate-700'
              }`}
            >
              <div className="space-y-1">
                {safetyNotice.message && <p className="font-medium leading-relaxed">{safetyNotice.message}</p>}
                {safetyNotice.degradedNotice && (
                  <p className="text-[11px] text-slate-500">{safetyNotice.degradedNotice}</p>
                )}
                <div className="flex flex-wrap items-center gap-2 pt-0.5">
                  {safetyNotice.severityLevel >= 2 && (
                    <button
                      onClick={() => setShowSosModal(true)}
                      className="text-[11px] font-semibold text-emerald-700 hover:underline"
                    >
                      View Support Resources
                    </button>
                  )}
                  {(safetyNotice.category === 'harassment' || safetyNotice.category === 'violence_threat') && !conversationEnded && (
                    <>
                      <button
                        onClick={handleBlockPeer}
                        className="text-[11px] font-semibold text-amber-800 hover:underline"
                      >
                        Block Peer
                      </button>
                      <button
                        onClick={handleReportPeer}
                        className="text-[11px] font-semibold text-rose-700 hover:underline"
                      >
                        Report
                      </button>
                    </>
                  )}
                </div>
              </div>
              <button
                onClick={() => setSafetyNotice(null)}
                className="text-slate-400 hover:text-slate-600 p-0.5"
                aria-label="Dismiss safety notice"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </div>
          )}

          {chatError && (
            <div className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 text-xs flex items-center gap-2">
              <AlertCircle className="w-4 h-4 flex-shrink-0" />
              <span>{chatError}</span>
            </div>
          )}

          {activeTab === 'peer' && conversationEnded && (
            <div className="p-4 rounded-2xl bg-slate-100 border border-slate-200 text-center space-y-2">
              <p className="text-xs font-semibold text-slate-700">
                Conversation ended{endedReason ? ` (${endedReason.replace('_', ' ')})` : ''}.
              </p>
              <div className="flex items-center justify-center gap-3">
                {onFindNewPeer && (
                  <button
                    onClick={onFindNewPeer}
                    className="px-4 py-1.5 rounded-full bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold"
                  >
                    Find New Peer
                  </button>
                )}
                <button
                  onClick={onLeaveSession}
                  className="px-4 py-1.5 rounded-full bg-white border border-slate-300 text-slate-700 text-xs font-semibold hover:bg-slate-50"
                >
                  End Session
                </button>
              </div>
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

          {/* Recording / Transcribing Status Banner */}
          {isRecording && (
            <div className="mb-3 p-3 rounded-xl bg-rose-50 border border-rose-200 text-rose-800 flex items-center justify-between text-xs">
              <div className="flex items-center gap-2 font-semibold">
                <span className="w-2.5 h-2.5 rounded-full bg-rose-600 animate-ping" />
                <span>Recording ({activeLang})… {recordTimer}s / {MAX_RECORDING_SECONDS}s</span>
              </div>
              <div className="flex items-center gap-2">
                <button
                  onClick={handleCancelRecord}
                  className="px-2.5 py-1 rounded-lg bg-white border border-rose-300 text-rose-700 font-semibold text-[11px] hover:bg-rose-100 transition-colors"
                >
                  Cancel
                </button>
                <button
                  onClick={handleToggleRecord}
                  className="px-2.5 py-1 rounded-lg bg-rose-600 text-white font-bold text-[11px] hover:bg-rose-700 transition-colors"
                >
                  Stop & Transcribe
                </button>
              </div>
            </div>
          )}

          {isTranscribing && (
            <div className="mb-3 p-3 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-800 flex items-center gap-2 text-xs">
              <RefreshCw className="w-3.5 h-3.5 animate-spin" />
              <span>Transcribing voice clip in memory… you can review before sending.</span>
            </div>
          )}

          {/* Input Box */}
          <div className="flex items-center gap-2 bg-white p-2 rounded-2xl border border-slate-200 focus-within:border-emerald-500 shadow-md">
            
            {/* Mic button */}
            <button
              onClick={handleToggleRecord}
              disabled={isTranscribing || (activeTab === 'peer' && conversationEnded)}
              className={`p-2.5 rounded-xl transition-all disabled:opacity-40 ${
                isRecording 
                  ? 'bg-rose-600 text-white animate-bounce' 
                  : 'bg-emerald-50 hover:bg-emerald-100 text-emerald-700'
              }`}
              title="Record voice note (review transcript before sending)"
            >
              {isRecording ? <MicOff className="w-4 h-4" /> : <Mic className="w-4 h-4" />}
            </button>

            {/* Text input */}
            <input
              type="text"
              value={inputText}
              onChange={handleInputChange}
              onKeyDown={(e) => e.key === 'Enter' && handleSendMessage()}
              disabled={activeTab === 'peer' && conversationEnded}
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
              disabled={!inputText.trim() || (activeTab === 'peer' && conversationEnded)}
              className="p-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white disabled:opacity-40 disabled:cursor-not-allowed shadow-md shadow-emerald-600/20 transition-all"
            >
              <Send className="w-4 h-4" />
            </button>

          </div>

          {speechError && <p className="mt-2 text-center text-[10px] text-rose-600">{speechError}</p>}
          {ttsNotice && <p className="mt-1 text-center text-[10px] text-amber-700">{ttsNotice}</p>}

          <div className="mt-2 text-center text-[10px] text-slate-400 flex items-center justify-center gap-2">
            <ShieldCheck className="w-3 h-3 text-emerald-600" />
            <span>Encrypted in transit (TLS/WSS) • Ephemeral peer relay • Not a medical service</span>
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
