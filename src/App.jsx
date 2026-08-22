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

export default function App() {
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [initialTopic, setInitialTopic] = useState('Stress & Anxiety');
  const [selectedLang, setSelectedLang] = useState('hi');

  const handleOpenGetStarted = (topic = 'Stress & Anxiety') => {
    setInitialTopic(topic);
    setIsModalOpen(true);
  };

  const handleCloseModal = () => {
    setIsModalOpen(false);
  };

  return (
    <div className="relative min-h-screen text-slate-800 font-sans selection:bg-emerald-100 selection:text-emerald-900">
      
      {/* 1. Animated slow fluid wave background (oorwin.ai inspired) */}
      <WaveBackground />

      {/* 2. Top Navigation Bar */}
      <Navbar 
        onGetStarted={() => handleOpenGetStarted()}
        selectedLang={selectedLang}
        setSelectedLang={setSelectedLang}
      />

      {/* 3. Central Hero with "Speak Freely, Be Heard" and "Get Started" button */}
      <main>
        <Hero 
          onGetStarted={() => handleOpenGetStarted()}
        />

        {/* 4. Interactive Live Multilingual AI Simulator */}
        <LiveTranslationSimulator 
          onGetStarted={() => handleOpenGetStarted()}
        />

        {/* 5. Health Problem Categories */}
        <HealthTopics 
          onSelectTopic={(topic) => handleOpenGetStarted(topic)}
        />

        {/* 6. Technical Pillars & Privacy Architecture */}
        <KeyFeatures />

        {/* 7. How It Works 3-Step Walkthrough */}
        <HowItWorks 
          onGetStarted={() => handleOpenGetStarted()}
        />

        {/* 8. 24/7 Crisis Helplines */}
        <CrisisHelplineBanner />
      </main>

      {/* 9. Footer */}
      <Footer />

      {/* 10. Interactive Get Started Modal */}
      <GetStartedModal 
        isOpen={isModalOpen}
        onClose={handleCloseModal}
        initialTopic={initialTopic}
      />

    </div>
  );
}
