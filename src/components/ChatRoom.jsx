import React, { useState, useEffect, useRef } from 'react';
import { 
  ShieldCheck, ArrowLeft, Send, Mic, MicOff, Volume2, Sparkles, 
  Bot, User, RefreshCw, AlertCircle, PhoneCall, Heart, 
  CheckCheck, Languages, Lock, MessageSquare, Info, X
} from 'lucide-react';
import { checkMessageSafety, chatWithCompanion, translateMessage } from '../utils/gemini';

export default function ChatRoom({ session, socket, onLeaveSession, onFindNewPeer }) {
  const [activeTab, setActiveTab] = useState('peer'); // 'peer' | 'ai'
  const [peerMessages, setPeerMessages] = useState([]);
  const [aiMessages, setAiMessages] = useState([]);
  const [inputText, setInputText] = useState('');
  const [isRecording, setIsRecording] = useState(false);
  const [recordTimer, setRecordTimer] = useState(0);
  const [isTyping, setIsTyping] = useState(false);
  const [peerTyping, setPeerTyping] = useState(false);
  const [peerStatus, setPeerStatus] = useState('online'); // 'online' | 'reconnecting' | 'offline'
  const [conversationEnded, setConversationEnded] = useState(false);
  const [endedReason, setEndedReason] = useState('');
  const [chatError, setChatError] = useState('');
  const [showSosModal, setShowSosModal] = useState(false);
  const [activeLang, setActiveLang] = useState(session?.language || 'Hindi');
  const [playingAudioId, setPlayingAudioId] = useState(null);
  const [wsConnected, setWsConnected] = useState(Boolean(socket?.connected));
  const typingTimeoutRef = useRef(null);

  const messagesEndRef = useRef(null);
  const recognitionRef = useRef(null);
  const [speechError, setSpeechError] = useState('');

  const scrollToBottom = () => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  };

  // Reset peer messages only when entering a brand new room/session
  useEffect(() => {
    setPeerMessages([]);
    setConversationEnded(false);
    setEndedReason('');
    setPeerTyping(false);
    setPeerStatus('online');
    setChatError('');
  }, [session?.roomId]);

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

  // Socket.IO delivers messages only to the matched room.
  useEffect(() => {
    if (!socket) return;
    const onConnect = () => { setWsConnected(true); setChatError(''); };
    const onDisconnect = () => { setWsConnected(false); setPeerTyping(false); };
    const onTyping = ({ isTyping: typing }) => setPeerTyping(Boolean(typing));
    const onPeerStatus = ({ status }) => setPeerStatus(status || 'online');
    const onMessage = async (data) => {
      try {
            // Messages are screened server-side before relay; translate into user's preferred language
            const verifiedText = data.text;
            let translated = verifiedText;
            if (data.language !== activeLang) {
              const translationRes = await translateMessage(verifiedText, activeLang);
              translated = translationRes.translatedText;
            }

            if (data.requiresHelpline) {
              setShowSosModal(true);
            }

            setPeerTyping(false);
            setPeerMessages((prev) => [
              ...prev,
              {
                id: data.id || Date.now(),
                sender: 'peer',
                senderAlias: data.senderAlias || session?.matchedPeer?.alias || 'Peer',
                originalText: verifiedText,
                originalLang: data.language,
                translatedText: translated,
                translatedLang: activeLang,
                time: data.sentAt ? new Date(data.sentAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }) : 'Just now'
              }
            ]);
      } catch (err) { console.error('Could not process incoming chat message:', err); }
    };
    const onSafetyAlert = () => setShowSosModal(true);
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

  const handleToggleRecord = () => {
    if (isRecording) { recognitionRef.current?.stop(); return; }
    const SpeechRecognition = window.SpeechRecognition || window.webkitSpeechRecognition;
    if (!SpeechRecognition) { setSpeechError('Speech-to-text is not supported in this browser. Try Chrome or Edge.'); return; }
    const recognition = new SpeechRecognition();
    recognition.lang = ({ Hindi: 'hi-IN', Telugu: 'te-IN', Tamil: 'ta-IN', Bengali: 'bn-IN', Kannada: 'kn-IN', Hinglish: 'hi-IN', English: 'en-IN' })[activeLang] || 'en-IN';
    recognition.continuous = true; recognition.interimResults = true;
    recognition.onresult = (event) => { let transcript = ''; for (let i = event.resultIndex; i < event.results.length; i += 1) transcript += event.results[i][0].transcript; setInputText(transcript.trim()); };
    recognition.onstart = () => { setSpeechError(''); setIsRecording(true); };
    recognition.onerror = (event) => { setSpeechError(event.error === 'not-allowed' ? 'Microphone permission is required for speech-to-text.' : `Speech recognition error: ${event.error}`); setIsRecording(false); };
    recognition.onend = () => setIsRecording(false);
    recognitionRef.current = recognition; recognition.start();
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
          {(isTyping || (activeTab === 'peer' && peerTyping)) && (
            <div className="flex items-center gap-2 p-3 rounded-2xl bg-white border border-slate-200 w-fit text-xs text-slate-500 shadow-sm animate-pulse">
              <span className="w-2 h-2 rounded-full bg-emerald-500 animate-ping" />
              <span>{activeTab === 'peer' ? `${session?.matchedPeer?.alias || 'Peer'} is typing...` : 'SafeSpeak AI is crafting a supportive response...'}</span>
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

          {/* Recording Status Banner if Mic Active */}
          {isRecording && (
            <div className="mb-3 p-3 rounded-xl bg-rose-50 border border-rose-200 text-rose-800 flex items-center justify-between text-xs animate-pulse">
              <div className="flex items-center gap-2 font-semibold">
                <span className="w-2.5 h-2.5 rounded-full bg-rose-600 animate-ping" />
                <span>Speech-to-text listening in {activeLang}... ({recordTimer}s)</span>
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
              title="Free browser speech-to-text"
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
