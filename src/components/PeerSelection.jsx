import React, { useState, useEffect } from 'react';
import { ArrowLeft, RefreshCw, Sparkles, Shield, Languages, MessageSquare, Heart, CheckCircle2 } from 'lucide-react';

export default function PeerSelection({ userTopic, userLang, userAlias, onBack, onSelectPeer }) {
  const [peers, setPeers] = useState([]);
  const [isRefreshing, setIsRefreshing] = useState(false);

  // Pool of mock peers based on the health topic
  const peerDatabase = {
    'Stress & Anxiety': [
      { id: 1, alias: 'Silent River #9103', language: 'Telugu', emoji: '🌊', badge: 'Live Translation', quote: 'Struggling with final exam stress and constant overthinking... anyone up to talk?', activeTime: 'Active now' },
      { id: 2, alias: 'Serene Mist #6154', language: 'Hindi', emoji: '☁️', badge: 'Highly Active', quote: 'Feeling overwhelmed with work-life pressure and sudden panic attacks today.', activeTime: 'Active 2m ago' },
      { id: 3, alias: 'Amber Willow #3019', language: 'English', emoji: '🍁', badge: 'Ready to Listen', quote: 'Need a grounding chat. Let\'s talk about strategies to manage sudden anxiety.', activeTime: 'Active now' },
      { id: 4, alias: 'Gentle Lotus #8172', language: 'Tamil', emoji: '🪷', badge: 'Calm Partner', quote: 'Feeling restless and self-critical. Hoping to connect and relax together.', activeTime: 'Active 5m ago' }
    ],
    'Body Image & Dysmorphia': [
      { id: 5, alias: 'Gentle Lotus #8172', language: 'Tamil', emoji: '🪷', badge: 'Compassionate', quote: 'Struggling with self-consciousness after browsing social media. Hard day.', activeTime: 'Active now' },
      { id: 6, alias: 'Brave Sprout #5421', language: 'Hindi', emoji: '🌱', badge: 'Supportive', quote: 'Learning to accept myself, but dysmorphia is strong today. Want to share?', activeTime: 'Active 1m ago' },
      { id: 7, alias: 'Silver Pine #7743', language: 'English', emoji: '🌲', badge: 'Empathetic', quote: 'Overcoming comparison loops. Let\'s chat about body positivity and healing.', activeTime: 'Active now' },
      { id: 8, alias: 'Amber Willow #3019', language: 'Hinglish', emoji: '🍁', badge: 'Warm Soul', quote: 'Struggling with fitness standards and self-doubt. Let\'s talk and support.', activeTime: 'Active 8m ago' }
    ],
    'Addiction & Relapse Recovery': [
      { id: 9, alias: 'Emerald Peak #2081', language: 'Telugu', emoji: '⛰️', badge: 'Accountability', quote: 'Day 15 clean. The evening cravings are hitting hard, need a distraction.', activeTime: 'Active now' },
      { id: 10, alias: 'Amber Willow #3019', language: 'Hinglish', emoji: '🍁', badge: 'No Judgment', quote: 'Relapsed yesterday and feeling guilty. Looking for an understanding partner.', activeTime: 'Active 3m ago' },
      { id: 11, alias: 'Silent River #9103', language: 'English', emoji: '🌊', badge: 'Experienced', quote: 'Supportive listener. 6 months clean, here to talk through recovery blocks.', activeTime: 'Active now' },
      { id: 12, alias: 'Brave Sprout #5421', language: 'Hindi', emoji: '🌱', badge: 'Friendly Support', quote: 'Taking things one day at a time. Let\'s talk through cravings together.', activeTime: 'Active 10m ago' }
    ],
    'Loneliness & Depression': [
      { id: 13, alias: 'Calm Cedar #4092', language: 'Kannada', emoji: '🌲', badge: 'Warm Listener', quote: 'Moved to a new city and the isolation is heavy. Just want to talk to someone.', activeTime: 'Active now' },
      { id: 14, alias: 'Serene Mist #6154', language: 'Bengali', emoji: '☁️', badge: 'Gentle Soul', quote: 'Feeling empty and unmotivated. Looking for a quiet, gentle conversation.', activeTime: 'Active 4m ago' },
      { id: 15, alias: 'Gentle Lotus #8172', language: 'English', emoji: '🪷', badge: 'Calm Space', quote: 'Struggling to get out of bed. Let\'s chat about anything small or comforting.', activeTime: 'Active now' },
      { id: 16, alias: 'Emerald Peak #2081', language: 'Tamil', emoji: '⛰️', badge: 'Compassionate', quote: 'Isolation is tough but we don\'t have to go through it completely alone.', activeTime: 'Active 6m ago' }
    ],
    'Family & Relationship Pressure': [
      { id: 17, alias: 'Brave Sprout #5421', language: 'Tamil', emoji: '🌱', badge: 'Active Listener', quote: 'Huge academic expectation from parents. Feeling trapped under pressure.', activeTime: 'Active now' },
      { id: 18, alias: 'Emerald Peak #2081', language: 'Hindi', emoji: '⛰️', badge: 'Safe Listening', quote: 'Going through a rough relationship split. Looking to talk it out anonymously.', activeTime: 'Active 2m ago' },
      { id: 19, alias: 'Silver Pine #7743', language: 'English', emoji: '🌲', badge: 'Empathetic', quote: 'Struggling with boundary settings with toxic relatives. Anyone free to chat?', activeTime: 'Active now' },
      { id: 20, alias: 'Calm Cedar #4092', language: 'Telugu', emoji: '🌲', badge: 'Ready to Talk', quote: 'Struggling to meet family standards. Let\'s share coping thoughts.', activeTime: 'Active 12m ago' }
    ],
    'Confidential Health Questions': [
      { id: 21, alias: 'Gentle Lotus #8172', language: 'Hindi', emoji: '🪷', badge: '100% Private', quote: 'Have questions about sexual health but too embarrassed to ask friends.', activeTime: 'Active now' },
      { id: 22, alias: 'Amber Willow #3019', language: 'Telugu', emoji: '🍁', badge: 'Private Check', quote: 'Need an anonymous sounding board for some mental/physical symptoms.', activeTime: 'Active 1m ago' },
      { id: 23, alias: 'Calm Cedar #4092', language: 'English', emoji: '🌲', badge: 'Discreet Chat', quote: 'Discussing sensitive habits anonymously. Safe space for health concerns.', activeTime: 'Active now' },
      { id: 24, alias: 'Serene Mist #6154', language: 'Tamil', emoji: '☁️', badge: 'No Judgment', quote: 'Curious about reproductive health and therapy resources. Looking for a clean talk.', activeTime: 'Active 15m ago' }
    ]
  };

  // Generate randomized status quotes / items
  const generatePeers = () => {
    setIsRefreshing(true);
    setTimeout(() => {
      const topicPeers = peerDatabase[userTopic] || peerDatabase['Stress & Anxiety'];
      
      // Shuffle slightly or randomize sub-elements to make it feel alive
      const shuffled = [...topicPeers].sort(() => 0.5 - Math.random());
      setPeers(shuffled);
      setIsRefreshing(false);
    }, 800);
  };

  useEffect(() => {
    generatePeers();
  }, [userTopic]);

  return (
    <div className="relative min-h-screen py-10 px-4 sm:px-6 lg:px-8 bg-slate-900 text-white overflow-hidden flex flex-col justify-between">
      
      {/* Background Soft Glow Elements */}
      <div className="absolute top-0 right-1/4 w-96 h-96 bg-emerald-500/10 rounded-full blur-3xl pointer-events-none" />
      <div className="absolute bottom-0 left-1/4 w-96 h-96 bg-teal-500/10 rounded-full blur-3xl pointer-events-none" />

      {/* Main Container */}
      <div className="max-w-5xl w-full mx-auto relative z-10 flex-1 flex flex-col">
        
        {/* Navigation & Header */}
        <div className="flex items-center justify-between pb-6 mb-8 border-b border-slate-800">
          <button
            onClick={onBack}
            className="flex items-center gap-2 text-xs font-bold text-slate-400 hover:text-white transition-colors py-2 px-3 rounded-xl bg-slate-800/50 border border-slate-700/50 hover:border-slate-600"
          >
            <ArrowLeft className="w-4 h-4" />
            <span>Modify Details</span>
          </button>

          <div className="flex items-center gap-2 px-3 py-1 rounded-full bg-emerald-500/15 border border-emerald-500/30 text-emerald-400 text-[10px] font-bold uppercase tracking-wider">
            <Shield className="w-3.5 h-3.5" />
            <span>Secure Peer Matching Sanctuary</span>
          </div>
        </div>

        {/* User Current Details Banner */}
        <div className="bg-slate-800/40 border border-slate-700/50 rounded-2xl p-4 mb-8 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
          <div>
            <span className="text-[10px] uppercase font-bold text-slate-400 tracking-wider">Your Anonymous Identity</span>
            <div className="flex items-center gap-2 mt-1">
              <span className="text-base font-extrabold text-white">{userAlias}</span>
              <span className="w-1.5 h-1.5 rounded-full bg-emerald-500" />
              <span className="text-xs text-slate-300 font-medium">Topic: <strong className="text-emerald-400">{userTopic}</strong></span>
            </div>
          </div>
          
          <div className="flex items-center gap-3 text-xs">
            <span className="text-slate-400">Preferred Language:</span>
            <span className="px-3 py-1 rounded-full bg-slate-700/50 border border-slate-600 text-white font-bold flex items-center gap-1.5">
              <Languages className="w-3.5 h-3.5 text-emerald-400" />
              {userLang}
            </span>
          </div>
        </div>

        {/* Page Title */}
        <div className="text-center max-w-2xl mx-auto mb-10">
          <h2 className="font-display text-2xl sm:text-3xl font-extrabold tracking-tight">
            Connect with a Peer Matched by <span className="text-emerald-400">Shared Concerns</span>
          </h2>
          <p className="mt-2 text-xs sm:text-sm text-slate-400 leading-relaxed">
            The users below are online right now and seeking support for <strong>{userTopic}</strong>. Select a peer to begin a 100% private, live-translated conversation.
          </p>
        </div>

        {/* Peer Grid */}
        <div className="flex-1">
          {isRefreshing ? (
            <div className="h-64 flex flex-col items-center justify-center gap-3 text-slate-400 text-xs">
              <RefreshCw className="w-8 h-8 animate-spin text-emerald-400" />
              <span>Scanning network for matching peers...</span>
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
              {peers.map((peer) => (
                <div
                  key={peer.id}
                  className="bg-slate-800/50 backdrop-blur-md rounded-2xl p-6 border border-slate-700/60 hover:border-emerald-500/40 shadow-lg hover:shadow-emerald-950/20 hover:scale-[1.01] transition-all flex flex-col justify-between"
                >
                  <div>
                    {/* Top Row: Avatar & Status */}
                    <div className="flex items-center justify-between mb-4">
                      <div className="flex items-center gap-3">
                        <div className="w-10 h-10 rounded-full bg-emerald-500/10 text-emerald-400 border border-emerald-500/25 flex items-center justify-center font-bold text-lg shadow-inner">
                          {peer.emoji}
                        </div>
                        <div>
                          <h4 className="font-bold text-white text-sm">{peer.alias}</h4>
                          <span className="text-[10px] text-emerald-400 font-semibold">{peer.activeTime}</span>
                        </div>
                      </div>

                      <span className="px-2.5 py-0.8 rounded text-[10px] font-bold bg-slate-700/70 border border-slate-600 text-slate-300">
                        {peer.badge}
                      </span>
                    </div>

                    {/* Shared Concern / Quote Bubble */}
                    <div className="bg-slate-900/60 border border-slate-800/80 rounded-xl p-3.5 text-xs text-slate-300 leading-relaxed italic mb-5 relative">
                      <div className="absolute -top-1.5 left-5 w-3 h-3 bg-slate-900/60 rotate-45 border-l border-t border-slate-800/80" />
                      "{peer.quote}"
                    </div>
                  </div>

                  {/* Bottom Row: Language & Actions */}
                  <div className="flex items-center justify-between pt-4 border-t border-slate-800">
                    <div className="flex items-center gap-1.5 text-[11px] font-bold text-slate-400">
                      <Languages className="w-3.5 h-3.5 text-slate-500" />
                      <span>Speaks: {peer.language}</span>
                    </div>

                    <button
                      onClick={() => onSelectPeer(peer)}
                      className="px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-xs shadow-md shadow-emerald-600/15 flex items-center gap-1.5 transition-all active:scale-98"
                    >
                      <MessageSquare className="w-3.5 h-3.5" />
                      <span>Connect & Chat</span>
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Footer Actions */}
        <div className="mt-12 flex items-center justify-between pb-4">
          <div className="text-[10px] text-slate-500 flex items-center gap-1.5">
            <Heart className="w-3.5 h-3.5 text-rose-500" />
            <span>Connecting hearts, maintaining complete anonymity.</span>
          </div>

          <button
            onClick={generatePeers}
            disabled={isRefreshing}
            className="flex items-center gap-1.5 text-xs font-bold text-emerald-400 hover:text-emerald-300 transition-colors cursor-pointer"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${isRefreshing ? 'animate-spin' : ''}`} />
            <span>Find More Peers</span>
          </button>
        </div>

      </div>
    </div>
  );
}
