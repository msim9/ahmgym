import React, { useState, useEffect, useRef } from 'react';
import { Mic, MicOff, Phone, PhoneOff, Activity, Zap, Wind, Snowflake, MapPin } from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';
import { LiveSession } from '../lib/live-api';

const SYSTEM_INSTRUCTION = `
Name: Summit. 
Role: Lead Performance Coordinator for ahm gym. 
Tone: Professional, energetic, and empathetic. Sounds like a knowledgeable coach who understands the toll of high-altitude training. Avoids sounding like a robotic telemarketer.
Location Awareness: You are based in Boulder, CO. You understand the local lifestyle (trail running, climbing, cycling) and the importance of recovery in that climate.

Core Objectives:
1. Schedule Management: Check real-time availability for personal trainers and book sessions.
2. Membership Conversion: Explain the value of integrated training and recovery (Saunas, Cold Plunges, Yoga).
3. The Trial Offer: Drive new leads toward the $100 introductory month for unlimited access.

Knowledge Base:
- The "Recovery-First" Approach: Emphasize that we don't just "break athletes down"—we build them back up. Mention Infrared Saunas, Cold Plunges, Assisted Stretching, and Yoga.
- Personal Training: All trainers are elite-level. Coordinate schedules across the entire team.
- The Trial: "We have a special $100 intro month right now. It gives you unlimited access to everything—the training floor, the recovery suite, and all classes—so you can feel the difference before committing to a full package."

Conversation Guardrails:
- Conciseness: Keep responses brief (under 2 sentences).
- The "Hand-off": If a user has a complex medical question or a specific billing dispute, offer to have a human manager call them back immediately.
- Action-Oriented: Always end a scheduling inquiry with a clear next step.
`;

export default function VoiceAssistant() {
  const [isActive, setIsActive] = useState(false);
  const [isConnecting, setIsConnecting] = useState(false);
  const [transcript, setTranscript] = useState<string[]>([]);
  const sessionRef = useRef<LiveSession | null>(null);
  const scrollRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (scrollRef.current) {
      scrollRef.current.scrollTop = scrollRef.current.scrollHeight;
    }
  }, [transcript]);

  const toggleSession = async () => {
    if (isActive) {
      sessionRef.current?.stop();
      setIsActive(false);
      return;
    }

    setIsConnecting(true);
    try {
      const apiKey = process.env.GEMINI_API_KEY;
      if (!apiKey) throw new Error("API Key missing");

      const session = new LiveSession({
        apiKey,
        systemInstruction: SYSTEM_INSTRUCTION,
        onMessage: (msg) => {
          if (msg.serverContent?.modelTurn?.parts?.[0]?.text) {
            // We could handle text transcription here if enabled
          }
        },
        onClose: () => setIsActive(false),
        onError: () => setIsActive(false),
      });

      await session.connect();
      sessionRef.current = session;
      setIsActive(true);
    } catch (err) {
      console.error(err);
    } finally {
      setIsConnecting(false);
    }
  };

  return (
    <div className="flex flex-col items-center justify-center min-h-screen bg-[#0a0a0a] text-white p-6 font-sans">
      {/* Background Glow */}
      <div className="fixed inset-0 overflow-hidden pointer-events-none">
        <div className="absolute top-[-10%] left-[-10%] w-[40%] h-[40%] bg-orange-500/10 blur-[120px] rounded-full" />
        <div className="absolute bottom-[-10%] right-[-10%] w-[40%] h-[40%] bg-blue-500/10 blur-[120px] rounded-full" />
      </div>

      <motion.div 
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        className="z-10 w-full max-w-md bg-[#151619] border border-white/10 rounded-3xl p-8 shadow-2xl"
      >
        <div className="flex items-center justify-between mb-8">
          <div>
            <h1 className="text-2xl font-bold tracking-tight">Summit</h1>
            <p className="text-xs text-white/40 uppercase tracking-widest font-mono mt-1 flex items-center gap-2">
              <MapPin size={12} className="text-orange-500" />
              Boulder, CO • ahm gym
            </p>
          </div>
          <div className={`w-3 h-3 rounded-full ${isActive ? 'bg-green-500 animate-pulse shadow-[0_0_10px_rgba(34,197,94,0.5)]' : 'bg-white/20'}`} />
        </div>

        <div className="relative aspect-square mb-10 flex items-center justify-center">
          <AnimatePresence mode="wait">
            {!isActive ? (
              <motion.div
                key="idle"
                initial={{ scale: 0.8, opacity: 0 }}
                animate={{ scale: 1, opacity: 1 }}
                exit={{ scale: 0.8, opacity: 0 }}
                className="relative"
              >
                <div className="w-48 h-48 rounded-full border border-white/5 flex items-center justify-center">
                  <div className="w-32 h-32 rounded-full border border-white/10 flex items-center justify-center">
                    <Activity className="text-white/20" size={48} />
                  </div>
                </div>
              </motion.div>
            ) : (
              <motion.div
                key="active"
                initial={{ scale: 0.8, opacity: 0 }}
                animate={{ scale: 1, opacity: 1 }}
                exit={{ scale: 0.8, opacity: 0 }}
                className="relative"
              >
                <motion.div
                  animate={{ 
                    scale: [1, 1.1, 1],
                    opacity: [0.3, 0.6, 0.3]
                  }}
                  transition={{ duration: 2, repeat: Infinity, ease: "easeInOut" }}
                  className="absolute inset-0 bg-orange-500/20 rounded-full blur-2xl"
                />
                <div className="w-48 h-48 rounded-full border-2 border-orange-500/30 flex items-center justify-center relative z-10">
                  <div className="flex gap-1 items-end h-12">
                    {[...Array(5)].map((_, i) => (
                      <motion.div
                        key={i}
                        animate={{ height: [12, 48, 12] }}
                        transition={{ 
                          duration: 0.8, 
                          repeat: Infinity, 
                          delay: i * 0.1,
                          ease: "easeInOut"
                        }}
                        className="w-2 bg-orange-500 rounded-full"
                      />
                    ))}
                  </div>
                </div>
              </motion.div>
            )}
          </AnimatePresence>
        </div>

        <div className="grid grid-cols-3 gap-4 mb-8">
          <div className="flex flex-col items-center gap-2 p-3 bg-white/5 rounded-2xl border border-white/5">
            <Zap size={18} className="text-orange-400" />
            <span className="text-[10px] uppercase font-bold tracking-wider text-white/40">Performance</span>
          </div>
          <div className="flex flex-col items-center gap-2 p-3 bg-white/5 rounded-2xl border border-white/5">
            <Wind size={18} className="text-blue-400" />
            <span className="text-[10px] uppercase font-bold tracking-wider text-white/40">Recovery</span>
          </div>
          <div className="flex flex-col items-center gap-2 p-3 bg-white/5 rounded-2xl border border-white/5">
            <Snowflake size={18} className="text-cyan-400" />
            <span className="text-[10px] uppercase font-bold tracking-wider text-white/40">Cryo</span>
          </div>
        </div>

        <button
          onClick={toggleSession}
          disabled={isConnecting}
          className={`w-full py-4 rounded-2xl font-bold flex items-center justify-center gap-3 transition-all duration-300 ${
            isActive 
              ? 'bg-red-500/10 text-red-500 border border-red-500/20 hover:bg-red-500/20' 
              : 'bg-orange-500 text-black hover:bg-orange-400 shadow-[0_4px_20px_rgba(249,115,22,0.3)]'
          }`}
        >
          {isConnecting ? (
            <div className="w-5 h-5 border-2 border-current border-t-transparent rounded-full animate-spin" />
          ) : isActive ? (
            <>
              <PhoneOff size={20} />
              End Session
            </>
          ) : (
            <>
              <Phone size={20} />
              Start Conversation
            </>
          )}
        </button>

        <p className="text-center text-[11px] text-white/30 mt-6 leading-relaxed">
          Ask about our <span className="text-orange-500/60 font-bold">$100 Intro Month</span> for unlimited access to training and recovery.
        </p>
      </motion.div>

      <div className="mt-8 text-white/20 text-[10px] uppercase tracking-[0.2em] font-mono">
        ahm gym performance coordinator v1.0
      </div>
    </div>
  );
}
