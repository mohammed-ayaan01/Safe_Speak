import React from 'react';
import { Brain, HeartCrack, Sparkles, Activity, ShieldCheck, Flame, Scale, UserX, ArrowRight } from 'lucide-react';

export default function HealthTopics({ onSelectTopic }) {
  const topics = [
    {
      id: 'stress-anxiety',
      icon: Brain,
      title: 'Stress & Anxiety',
      hindi: 'तनाव और चिंता',
      telugu: 'ఒత్తిడి మరియు ఆందోళన',
      tamil: 'மன அழுத்தம் மற்றும் கவலை',
      description: 'Overthinking, workplace burnout, panic attacks, academic pressure, and sleep trouble.',
      color: 'from-emerald-500 to-teal-600',
      badge: 'High Demand',
    },
    {
      id: 'body-image',
      icon: Scale,
      title: 'Body Image & Dysmorphia',
      hindi: 'बॉडी इमेज और आत्मविश्वास',
      telugu: 'శరీర ఆకృతి మరియు ఆత్మవిశ్వాసం',
      tamil: 'உடல் வடிவம் மற்றும் சுயமரியாதை',
      description: 'Weight anxieties, skin insecurities, comparison on social media, and eating challenges.',
      color: 'from-teal-500 to-cyan-600',
      badge: 'Safe Space',
    },
    {
      id: 'addiction-habits',
      icon: Flame,
      title: 'Addiction & Relapse',
      hindi: 'व्यसन और आदत सुधार',
      telugu: 'వ్యసనాలు మరియు రికవరీ',
      tamil: 'போதை மற்றும் பழக்கத்திலிருந்து மீளுதல்',
      description: 'Substance use, nicotine, pornography, screen addiction, and staying clean without shame.',
      color: 'from-emerald-600 to-green-700',
      badge: 'Zero Judgment',
    },
    {
      id: 'depression-loneliness',
      icon: HeartCrack,
      title: 'Loneliness & Depression',
      hindi: 'अकेलापन और उदासी',
      telugu: 'ఒంటరితనం మరియు నిరాశ',
      tamil: 'தனிமை மற்றும் மனச்சோர்வு',
      description: 'Feeling emotionally numb, disconnected from friends, grief, and heartbreak.',
      color: 'from-teal-600 to-emerald-700',
      badge: 'Gentle Peers',
    },
    {
      id: 'relationships-pressure',
      icon: UserX,
      title: 'Family & Relationship Pressures',
      hindi: 'पारिवारिक और रिश्ते का दबाव',
      telugu: 'కుటుంబ మరియు బంధాల సమస్యలు',
      tamil: 'குடும்பம் மற்றும் உறவு அழுத்தங்கள்',
      description: 'Toxic expectations, marital conflicts, peer pressure, and fear of speaking up at home.',
      color: 'from-green-500 to-emerald-600',
      badge: 'Empathetic',
    },
    {
      id: 'chronic-health',
      icon: Activity,
      title: 'Hidden Health Concerns',
      hindi: 'गोपनीय स्वास्थ्य समस्याएं',
      telugu: 'దాచిన ఆరోగ్య సమస్యలు',
      tamil: 'மறைக்கப்பட்ட சுகாதார கவலைகள்',
      description: 'Sexual health questions, chronic illness fatigue, PCOS/PCOD, and stigma-laden symptoms.',
      color: 'from-cyan-500 to-teal-600',
      badge: 'Confidential',
    }
  ];

  return (
    <section id="health-topics" className="py-20 bg-emerald-50/40 border-y border-emerald-100/60 relative">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        
        <div className="text-center max-w-3xl mx-auto mb-14">
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-emerald-100/80 text-emerald-800 text-xs font-semibold uppercase tracking-wider mb-3">
            <ShieldCheck className="w-3.5 h-3.5" />
            <span>Safe Health Sanctuaries</span>
          </div>
          <h2 className="font-display text-3xl sm:text-4xl md:text-5xl font-extrabold text-slate-900 tracking-tight">
            Topics People Hesitate to Talk About
          </h2>
          <p className="mt-4 text-base sm:text-lg text-slate-600">
            No shame, no awkwardness, and no fear of being recognized. Choose what you are carrying on your shoulders today.
          </p>
        </div>

        {/* Topics Grid */}
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {topics.map((item) => {
            const Icon = item.icon;
            return (
              <div
                key={item.id}
                onClick={() => onSelectTopic(item.title)}
                className="group relative bg-white/90 backdrop-blur-md rounded-2xl p-6 border border-slate-200/80 hover:border-emerald-400 hover:shadow-xl hover:shadow-emerald-500/10 transition-all duration-300 cursor-pointer flex flex-col justify-between"
              >
                <div>
                  <div className="flex items-center justify-between mb-4">
                    <div className={`w-12 h-12 rounded-xl bg-gradient-to-br ${item.color} flex items-center justify-center text-white shadow-md shadow-emerald-600/20 group-hover:scale-110 transition-transform`}>
                      <Icon className="w-6 h-6" />
                    </div>
                    <span className="text-[11px] font-semibold px-2.5 py-1 rounded-full bg-emerald-50 text-emerald-700 border border-emerald-200">
                      {item.badge}
                    </span>
                  </div>

                  <h3 className="font-display text-lg font-bold text-slate-900 group-hover:text-emerald-700 transition-colors">
                    {item.title}
                  </h3>

                  {/* Multilingual Subtitles */}
                  <div className="text-xs text-slate-400 font-medium my-1.5 flex flex-wrap gap-x-2">
                    <span>{item.hindi}</span> • <span>{item.telugu}</span>
                  </div>

                  <p className="text-xs sm:text-sm text-slate-600 mt-2 leading-relaxed">
                    {item.description}
                  </p>
                </div>

                <div className="mt-6 pt-4 border-t border-slate-100 flex items-center justify-between text-xs font-semibold text-emerald-600 group-hover:text-emerald-700">
                  <span>Match Anonymously</span>
                  <ArrowRight className="w-4 h-4 group-hover:translate-x-1 transition-transform" />
                </div>
              </div>
            );
          })}
        </div>

      </div>
    </section>
  );
}
