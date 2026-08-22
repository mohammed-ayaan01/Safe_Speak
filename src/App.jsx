import React, { useState } from 'react';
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

  const handleOpenGetStarted = (topic = 'Stress & Anxiety') => {
    setInitialTopic(topic);
    setIsModalOpen(true);
  };

  const handleCloseModal = () => {
    setIsModalOpen(false);
  };

  const handleConfirmStartChat = (sessionData) => {
    setActiveSession(sessionData);
    setCurrentView('select-peer');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleSelectPeer = (peer) => {
    setActiveSession((prev) => ({
      ...prev,
      peerLanguage: peer.language,
      matchedPeer: {
        alias: peer.alias,
        language: peer.language,
        emoji: peer.emoji,
        quote: peer.quote,
      },
    }));
    setCurrentView('chat');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleBackFromSelection = () => {
    setCurrentView('landing');
    setIsModalOpen(true);
  };

  const handleLeaveSession = () => {
    if (window.confirm("Are you sure you want to leave? Your anonymous session and ephemeral messages will dissolve completely.")) {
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
          onLeaveSession={handleLeaveSession} 
        />
      ) : currentView === 'select-peer' && activeSession ? (
        /* 2. If user is selecting from peers */
        <PeerSelection
          userTopic={activeSession.topic}
          userLang={activeSession.language}
          userAlias={activeSession.alias}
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

