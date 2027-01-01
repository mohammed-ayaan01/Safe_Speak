import React, { useEffect, useState } from 'react';
import { ArrowLeft, RefreshCw, Shield, Languages, MessageSquare, UsersRound, Sparkles } from 'lucide-react';

const MAX_CONCERN_CHARS = 280;

export default function PeerSelection({ userTopic, userLang, userAlias, onBack, onSelectPeer, peers, socket, isMatching, matchError }) {
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [concernText, setConcernText] = useState('');
  const [semanticState, setSemanticState] = useState('idle'); // 'idle' | 'searching' | 'waiting' | 'crisis' | 'error'
  const [semanticMessage, setSemanticMessage] = useState('');

  const refresh = () => {
    setIsRefreshing(true);
    socket?.emit('find-peers');
    window.setTimeout(() => setIsRefreshing(false), 450);
  };

  useEffect(() => {
    refresh();
  }, [socket, userTopic]);

  const handleFindSemanticMatch = () => {
    if (!socket?.connected) {
      setSemanticState('error');
      setSemanticMessage('Still connecting to the chat service. Please try again in a moment.');
      return;
    }
    setSemanticState('searching');
    setSemanticMessage('Finding someone with a similar concern...');
    socket.emit('find-semantic-match', { concernText: concernText.trim() }, (ack) => {
      if (!ack?.ok) {
        if (ack?.requiresHelpline) {
          setSemanticState('crisis');
          setSemanticMessage(
            'If you are in distress, free and confidential support is available. Please reach out to a trusted person or local emergency service (e.g., 14416 / 112 in India, or findahelpline.com globally).'
          );
          return;
        }
        setSemanticState('error');
        setSemanticMessage(ack?.error || 'Could not search for a match right now.');
        return;
      }

      if (ack.status === 'waiting') {
        setSemanticState('waiting');
        setSemanticMessage(
          ack.embeddingStatus === 'unavailable' || ack.embeddingStatus === 'failed' || ack.embeddingStatus === 'timeout'
            ? "Couldn't find a suitable match yet (semantic matching unavailable; using topic-based queue). You can keep waiting or try again."
            : "Couldn't find a suitable match yet. You can keep waiting or try again."
        );
      } else if (ack.status === 'matched') {
        setSemanticState('idle');
        setSemanticMessage('');
      }
    });
  };

  const handleCancelSemanticMatch = () => {
    socket?.emit('cancel-match', () => {
      setSemanticState('idle');
      setSemanticMessage('');
    });
  };

  return <div className="relative min-h-screen py-10 px-4 bg-slate-900 text-white"><div className="max-w-5xl mx-auto">
    <div className="flex items-center justify-between pb-6 mb-8 border-b border-slate-800"><button onClick={onBack} className="flex items-center gap-2 text-xs font-bold text-slate-300 hover:text-white"><ArrowLeft className="w-4 h-4" />Modify details</button><div className="flex items-center gap-2 text-emerald-400 text-[10px] font-bold uppercase"><Shield className="w-4 h-4" />Live peer matching</div></div>
    <div className="bg-slate-800/60 border border-slate-700 rounded-2xl p-4 mb-6 flex justify-between gap-4 text-xs"><div><p className="text-slate-400">Your anonymous identity</p><p className="font-bold mt-1">{userAlias} <span className="text-emerald-400">• {userTopic}</span></p></div><div className="flex items-center gap-1"><Languages className="w-4 h-4 text-emerald-400" />{userLang}</div></div>

    {/* Optional semantic concern matching panel */}
    <div className="bg-slate-800/70 border border-slate-700 rounded-2xl p-5 mb-8">
      <div className="flex items-center gap-2 text-emerald-400 text-xs font-bold uppercase tracking-wider mb-2">
        <Sparkles className="w-4 h-4" />
        <span>Optional: Find a compatible conversation</span>
      </div>
      <p className="text-xs text-slate-400 mb-3">
        Briefly describe what you would like to discuss (optional). This is used only in temporary memory to match similar concerns and is never shared with peers or saved. Do not include names, phone numbers, or identifying details.
      </p>
      <textarea
        value={concernText}
        onChange={(e) => setConcernText(e.target.value.slice(0, MAX_CONCERN_CHARS))}
        placeholder="e.g., exam pressure, loneliness at college, family expectations, anxiety about the future…"
        rows={2}
        className="w-full rounded-xl bg-slate-900/70 border border-slate-600 focus:border-emerald-500 focus:outline-none p-3 text-xs text-white placeholder:text-slate-500"
      />
      <div className="mt-2 flex flex-wrap items-center justify-between gap-3">
        <span className="text-[11px] text-slate-500">{concernText.length} / {MAX_CONCERN_CHARS}</span>
        <div className="flex items-center gap-2">
          {(semanticState === 'searching' || semanticState === 'waiting') && (
            <button
              onClick={handleCancelSemanticMatch}
              className="px-4 py-2 rounded-xl bg-slate-700 hover:bg-slate-600 text-xs font-semibold text-slate-200"
            >
              Cancel Matching
            </button>
          )}
          <button
            onClick={handleFindSemanticMatch}
            disabled={semanticState === 'searching' || isMatching}
            className="px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 disabled:opacity-50 text-xs font-bold text-white flex items-center gap-1.5"
          >
            <Sparkles className="w-3.5 h-3.5" />
            <span>
              {semanticState === 'searching'
                ? 'Searching…'
                : semanticState === 'waiting'
                  ? 'Retry Matching'
                  : 'Find Similar Peer'}
            </span>
          </button>
        </div>
      </div>
      {semanticMessage && (
        <div
          className={`mt-3 p-3 rounded-xl border text-xs ${
            semanticState === 'crisis'
              ? 'bg-amber-500/20 border-amber-400/50 text-amber-100'
              : semanticState === 'error'
                ? 'bg-rose-500/20 border-rose-500/40 text-rose-200'
                : 'bg-emerald-500/15 border-emerald-500/30 text-emerald-100'
          }`}
        >
          {semanticMessage}
        </div>
      )}
    </div>

    {matchError && <div className="mb-6 p-3 rounded-xl bg-rose-500/20 border border-rose-500/40 text-rose-200 text-xs text-center">{matchError}</div>}
    {isMatching && <div className="mb-6 p-3 rounded-xl bg-emerald-500/20 border border-emerald-500/40 text-emerald-200 text-xs text-center">Connecting you to your selected peer…</div>}
    <div className="text-center mb-10"><h2 className="text-2xl font-extrabold">People online with the same concern</h2><p className="mt-2 text-sm text-slate-400">Or choose an online peer below to begin a private 1:1 chat immediately.</p></div>
    {!socket?.connected ? <div className="text-center p-12 text-amber-300">Connecting to the secure chat service…</div> : peers.length === 0 ? <div className="text-center p-12 rounded-2xl border border-slate-700 bg-slate-800/40"><UsersRound className="w-10 h-10 mx-auto mb-3 text-emerald-400" /><p className="font-bold">Waiting for matching peers</p><p className="text-sm text-slate-400 mt-2">Keep this page open or ask another user to select “{userTopic}”.</p></div> : <div className="grid grid-cols-1 md:grid-cols-2 gap-5">{peers.map((peer) => <div key={peer.id} className="bg-slate-800/60 border border-slate-700 rounded-2xl p-6"><div className="flex items-center gap-3"><span className="text-2xl">{peer.emoji}</span><div><p className="font-bold">{peer.alias}</p><p className="text-xs text-emerald-400">Online now • Speaks {peer.language}{peer.sameLanguage ? ' • Same language' : ''}</p></div></div><button disabled={isMatching} onClick={() => onSelectPeer(peer)} className="mt-5 w-full py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 disabled:opacity-50 font-bold text-xs flex justify-center gap-2"><MessageSquare className="w-4 h-4" />{isMatching ? 'Matching…' : 'Connect & chat'}</button></div>)}</div>}
    <button onClick={refresh} className="mt-10 mx-auto flex items-center gap-2 text-emerald-400 text-xs font-bold"><RefreshCw className={`w-4 h-4 ${isRefreshing ? 'animate-spin' : ''}`} />Refresh live matches</button>
  </div></div>;
}
