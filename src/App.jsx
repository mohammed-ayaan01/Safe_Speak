import React, { useEffect, useRef, useState } from 'react';
import { io } from 'socket.io-client';
import {
  closeAnonymousSession,
  createAnonymousSession,
  restoreAnonymousSession,
} from './utils/gemini';
import WaveBackground from './components/WaveBackground';
import Navbar from './components/Navbar';
import Hero from './components/Hero';
import LiveTranslationSimulator from './components/LiveTranslationSimulator';
import HealthTopics from './components/HealthTopics';
import KeyFeatures from './components/KeyFeatures';
import HowItWorks from './components/HowItWorks';
import GetStartedModal from './components/GetStartedModal';
import CrisisHelplineBanner from './components/CrisisHelplineBanner';
import Footer from './components/Footer';
import ChatRoom from './components/ChatRoom';
import PeerSelection from './components/PeerSelection';

export default function App() {
  const [currentView, setCurrentView] = useState('landing'); // 'landing' | 'select-peer' | 'chat'
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [initialTopic, setInitialTopic] = useState('Stress & Anxiety');
  const [selectedLang, setSelectedLang] = useState('en');
  const [activeSession, setActiveSession] = useState(null);
  const [socket, setSocket] = useState(null);
  const [peers, setPeers] = useState([]);
  const [matchError, setMatchError] = useState('');
  const [isMatchingPeer, setIsMatchingPeer] = useState(false);
  const socketRef = useRef(null);

  // Restore anonymous session from HttpOnly cookie on page refresh
  useEffect(() => {
    let active = true;
    restoreAnonymousSession().then((restored) => {
      if (!active || !restored) return;
      setActiveSession(restored);
      if (restored.activeRoom?.roomId && restored.activeRoom?.peer) {
        setActiveSession({
          ...restored,
          roomId: restored.activeRoom.roomId,
          matchedPeer: restored.activeRoom.peer,
          peerLanguage: restored.activeRoom.peer.language,
        });
        setCurrentView('chat');
      } else {
        setCurrentView('select-peer');
      }
    });
    return () => { active = false; };
  }, []);

  useEffect(() => () => socketRef.current?.disconnect(), []);
  useEffect(() => {
    if (!activeSession?.sessionId || socketRef.current) return;
    const newSocket = io(import.meta.env.VITE_SOCKET_URL || 'http://localhost:3001', {
      withCredentials: true, // Authenticates via HttpOnly cookie (no localStorage token)
    });
    socketRef.current = newSocket;
    setSocket(newSocket);
    newSocket.on('connect', () => {
      setMatchError('');
      newSocket.emit('register');
    });
    newSocket.on('connect_error', (err) => {
      console.warn('[Socket] Connection error:', err.message);
      setMatchError('Connection interrupted. Retrying automatically…');
    });
    newSocket.on('peer-list', setPeers);
    newSocket.on('match-error', (message) => {
      setIsMatchingPeer(false);
      setMatchError(message);
    });
    newSocket.on('chat-started', ({ roomId, peer }) => {
      setIsMatchingPeer(false);
      setMatchError('');
      setActiveSession((current) => current ? { ...current, roomId, matchedPeer: peer, peerLanguage: peer.language } : current);
      setCurrentView('chat');
      window.scrollTo({ top: 0, behavior: 'smooth' });
    });
    newSocket.on('chat-restored', (roomInfo) => {
      if (!roomInfo?.roomId) return;
      setIsMatchingPeer(false);
      setMatchError('');
      setActiveSession((current) => current ? { ...current, roomId: roomInfo.roomId, matchedPeer: roomInfo.peer, peerLanguage: roomInfo.peer?.language } : current);
      setCurrentView('chat');
    });
    return () => { newSocket.disconnect(); socketRef.current = null; setSocket(null); };
  }, [activeSession?.sessionId]);

  const handleOpenGetStarted = (topic = 'Stress & Anxiety') => {
    setInitialTopic(topic);
    setIsModalOpen(true);
  };

  const handleCloseModal = () => {
    setIsModalOpen(false);
  };

  const handleConfirmStartChat = async (sessionData) => {
    try {
      const serverSession = await createAnonymousSession({
        topic: sessionData.topic,
        language: sessionData.language,
        alias: sessionData.alias,
      });
      setActiveSession(serverSession);
      setCurrentView('select-peer');
      window.scrollTo({ top: 0, behavior: 'smooth' });
    } catch (err) {
      window.alert(`Could not start anonymous session: ${err.message}`);
    }
  };

  const handleSelectPeer = (peer) => {
    setMatchError('');
    setIsMatchingPeer(true);
    socket?.emit('request-chat', { peerId: peer.id });
  };

  const handleFindNewPeer = () => {
    socket?.emit('leave-chat');
    setActiveSession((current) => current ? { ...current, roomId: null, matchedPeer: null } : current);
    setCurrentView('select-peer');
    socket?.emit('find-peers');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleBackFromSelection = () => {
    setCurrentView('landing');
    setIsModalOpen(true);
  };

  const handleLeaveSession = () => {
    if (window.confirm("Are you sure you want to leave? Your temporary session and in-memory messages will be cleared.")) {
      socket?.emit('leave-chat');
      socket?.disconnect();
      closeAnonymousSession();
      socketRef.current = null;
      setSocket(null);
      setPeers([]);
      setMatchError('');
      setIsMatchingPeer(false);
      setActiveSession(null);
      setCurrentView('landing');
      window.scrollTo({ top: 0, behavior: 'smooth' });
    }
  };

  return (
    <div className="relative min-h-screen text-slate-800 font-sans selection:bg-emerald-100 selection:text-emerald-900">
      
      {/* 1. If user is in the Anonymous Chat Room */}
      {currentView === 'chat' && activeSession ? (
        <ChatRoom 
          session={activeSession} 
          socket={socket}
          onLeaveSession={handleLeaveSession}
          onFindNewPeer={handleFindNewPeer}
        />
      ) : currentView === 'select-peer' && activeSession ? (
        /* 2. If user is selecting from peers */
        <PeerSelection
          userTopic={activeSession.topic}
          userLang={activeSession.language}
          userAlias={activeSession.alias}
          peers={peers}
          socket={socket}
          isMatching={isMatchingPeer}
          matchError={matchError}
          onBack={handleBackFromSelection}
          onSelectPeer={handleSelectPeer}
        />
      ) : (
        /* 3. Landing Page View */
        <>
          {/* Animated slow fluid wave background (oorwin.ai inspired) */}
          <WaveBackground />

          {/* Top Navigation Bar */}
          <Navbar 
            onGetStarted={() => handleOpenGetStarted()}
            selectedLang={selectedLang}
            setSelectedLang={setSelectedLang}
          />

          {/* Central Hero with "Speak Freely, Be Heard" and "Get Started" button */}
          <main>
            <Hero 
              onGetStarted={() => handleOpenGetStarted()}
              selectedLang={selectedLang}
            />

            {/* Interactive Live Multilingual AI Simulator */}
            <LiveTranslationSimulator 
              onGetStarted={() => handleOpenGetStarted()}
            />

            {/* Health Problem Categories */}
            <HealthTopics 
              onSelectTopic={(topic) => handleOpenGetStarted(topic)}
            />

            {/* Technical Pillars & Privacy Architecture */}
            <KeyFeatures />

            {/* How It Works 3-Step Walkthrough */}
            <HowItWorks 
              onGetStarted={() => handleOpenGetStarted()}
            />

            {/* 24/7 Crisis Helplines */}
            <CrisisHelplineBanner />
          </main>

          {/* Footer */}
          <Footer />

          {/* Interactive Get Started Modal */}
          <GetStartedModal 
            isOpen={isModalOpen}
            onClose={handleCloseModal}
            initialTopic={initialTopic}
            initialLang={
              selectedLang === 'hi' ? 'Hindi' :
              selectedLang === 'te' ? 'Telugu' :
              selectedLang === 'ta' ? 'Tamil' :
              selectedLang === 'hinglish' ? 'Hinglish' :
              selectedLang === 'kn' ? 'Kannada' :
              selectedLang === 'bn' ? 'Bengali' : 'English'
            }
            onConfirmStartChat={handleConfirmStartChat}
          />
        </>
      )}

    </div>
  );
}

