import React, { useState, useRef, useEffect } from 'react';
import { Shuffle, Check, ChevronRight, MessageCircle, Phone, Shield, Hash } from 'lucide-react';
import { db, getRandomUsername } from '../db/db';

const AVATAR_COLORS = [
  { label: 'Green', value: '#22C55E' },
  { label: 'Blue', value: '#2563EB' },
  { label: 'Purple', value: '#7C3AED' },
  { label: 'Orange', value: '#F97316' },
  { label: 'Red', value: '#EF4444' },
  { label: 'Pink', value: '#EC4899' },
  { label: 'Teal', value: '#0D9488' },
  { label: 'Gold', value: '#EAB308' },
];

const FEATURES = [
  { icon: '💬', title: 'Ask Anonymously', desc: 'No names, no judgment. Real answers from real people.' },
  { icon: '👥', title: 'Group Chat', desc: 'Join the General Addis chat room and connect instantly.' },
  { icon: '🚨', title: 'Emergency Help', desc: 'Quick access to emergency contacts when you need them.' },
  { icon: '🏆', title: 'Earn Reputation', desc: 'Level up as you contribute to the community.' },
];

const getInitials = (name) => (name || '??').substring(0, 2).toUpperCase();

export const Onboarding = ({ onFinished }) => {
  const [step, setStep] = useState(0);
  const [exiting, setExiting] = useState(false);
  const [username, setUsername] = useState(() => getRandomUsername());
  const [avatarColor, setAvatarColor] = useState('#22C55E');
  const [editing, setEditing] = useState(false);
  const [creating, setCreating] = useState(false);
  const inputRef = useRef(null);

  useEffect(() => {
    if (editing && inputRef.current) inputRef.current.focus();
  }, [editing]);

  const reroll = () => {
    setUsername(getRandomUsername());
    setEditing(false);
  };

  const advance = async () => {
    if (step === 2) {
      setCreating(true);
      try {
        await db.initCurrentUser({ username: username.trim() || username, avatarColor });
      } catch (_) {}
      setExiting(true);
      setTimeout(() => {
        localStorage.setItem('aa_onboarded', '1');
        onFinished();
      }, 350);
    } else {
      setStep(s => s + 1);
    }
  };

  const skip = () => {
    if (step < 2) {
      setStep(s => s + 1);
    }
  };

  const canAdvance = username.trim().length >= 2;

  return (
    <div
      className={`fixed inset-0 z-50 flex flex-col bg-white transition-all duration-350 ${exiting ? 'opacity-0 scale-[1.02]' : 'opacity-100 scale-100'}`}
      style={{ touchAction: 'none' }}
    >
      {/* Step indicators */}
      <div className="relative px-8 pt-14 pb-2 flex items-center gap-2">
        {[0, 1, 2].map(i => (
          <div key={i} className={`h-1 rounded-full transition-all duration-500 ${i === step ? 'w-8 bg-accent-green' : i < step ? 'w-6 bg-accent-green/40' : 'w-6 bg-brand-surface'}`} />
        ))}
      </div>

      {/* Skip */}
      {step < 2 && (
        <div className="relative flex justify-end px-8 pb-0 -mt-1">
          <button onClick={skip} className="text-brand-muted text-xs font-bold px-3 py-1.5 rounded-full active:bg-brand-surface transition-colors">
            Skip
          </button>
        </div>
      )}

      {/* ===== STEP 0: Welcome ===== */}
      {step === 0 && (
        <div className="relative flex-1 flex flex-col items-center justify-center px-8 text-center">
          <div className="relative mb-7">
            <div className="w-36 h-36 rounded-full bg-gradient-to-br from-accent-green to-emerald-400 flex items-center justify-center shadow-2xl animate-bounce-subtle"
              style={{ boxShadow: '0 20px 60px -10px rgba(34,197,94,0.35)' }}
            >
              <span className="text-7xl select-none">🦁</span>
            </div>
            <div className="absolute -inset-3 rounded-full border-2 border-accent-green/20 animate-pulse" />
          </div>

          <h1 className="text-[28px] font-extrabold text-brand-primary tracking-tight mb-2 leading-tight">
            Welcome to<br />Ask Addis
          </h1>
          <p className="text-sm font-bold bg-gradient-to-r from-accent-green to-emerald-400 bg-clip-text text-transparent mb-3">
            Your voice. Your community. No judgment.
          </p>
          <p className="text-brand-secondary text-[15px] leading-relaxed max-w-xs">
            The anonymous community-driven Q&amp;A hub for Ethiopian youth. Ask freely, answer honestly, connect meaningfully.
          </p>
        </div>
      )}

      {/* ===== STEP 1: Personalize ===== */}
      {step === 1 && (
        <div className="relative flex-1 flex flex-col items-center px-8 pt-4">
          <div className="text-center mb-6">
            <h2 className="text-2xl font-extrabold text-brand-primary tracking-tight mb-1">
              Create your identity
            </h2>
            <p className="text-brand-muted text-sm">Pick a name and color that represents you</p>
          </div>

          {/* Avatar preview */}
          <div className="relative mb-6">
            <div
              className="w-24 h-24 rounded-full flex items-center justify-center shadow-lg transition-colors duration-300"
              style={{ backgroundColor: avatarColor }}
            >
              <span className="text-3xl font-extrabold text-white select-none">{getInitials(username)}</span>
            </div>
          </div>

          {/* Username input */}
          <div className="w-full max-w-xs mb-6">
            <label className="text-[11px] font-bold text-brand-muted uppercase tracking-widest mb-1.5 block">Username</label>
            <div className="flex items-center gap-2">
              {editing ? (
                <input
                  ref={inputRef}
                  value={username}
                  onChange={e => setUsername(e.target.value.replace(/[^a-zA-Z0-9_]/g, '').slice(0, 20))}
                  onBlur={() => setEditing(false)}
                  onKeyDown={e => e.key === 'Enter' && setEditing(false)}
                  className="flex-1 bg-brand-surface rounded-xl px-4 py-3 text-sm font-bold text-brand-primary outline-none border-2 border-accent-green/40 focus:border-accent-green transition-colors"
                  maxLength={20}
                />
              ) : (
                <div
                  onClick={() => setEditing(true)}
                  className="flex-1 bg-brand-surface rounded-xl px-4 py-3 text-sm font-bold text-brand-primary cursor-pointer active:bg-brand-surface/60 transition-colors"
                >
                  {username}
                </div>
              )}
              <button
                onClick={reroll}
                className="w-11 h-11 rounded-xl bg-brand-surface flex items-center justify-center active:scale-90 transition-transform shrink-0"
                title="Randomize"
              >
                <Shuffle className="w-4 h-4 text-brand-muted" />
              </button>
            </div>
            <p className="text-[10px] text-brand-muted/60 font-semibold mt-1.5">You can change this anytime in your profile</p>
          </div>

          {/* Avatar colors */}
          <div className="w-full max-w-xs">
            <label className="text-[11px] font-bold text-brand-muted uppercase tracking-widest mb-2 block">Avatar Color</label>
            <div className="flex gap-2.5 flex-wrap">
              {AVATAR_COLORS.map(c => (
                <button
                  key={c.value}
                  onClick={() => setAvatarColor(c.value)}
                  className={`w-9 h-9 rounded-full flex items-center justify-center transition-all active:scale-90 ${avatarColor === c.value ? 'ring-2 ring-offset-2 ring-brand-primary scale-110' : 'hover:scale-105'}`}
                  style={{ backgroundColor: c.value }}
                >
                  {avatarColor === c.value && <Check className="w-4 h-4 text-white drop-shadow" />}
                </button>
              ))}
            </div>
          </div>

          <p className="text-[11px] text-brand-muted/50 font-semibold mt-auto mb-4">🔒 Your real identity stays hidden — always.</p>
        </div>
      )}

      {/* ===== STEP 2: Features ===== */}
      {step === 2 && (
        <div className="relative flex-1 flex flex-col items-center px-8 pt-4">
          <div className="text-center mb-6">
            <h2 className="text-2xl font-extrabold text-brand-primary tracking-tight mb-1">
              Explore Ask Addis
            </h2>
            <p className="text-brand-muted text-sm">Here's what you can do</p>
          </div>

          <div className="w-full max-w-xs space-y-3 flex-1 overflow-y-auto no-scrollbar pb-2">
            {FEATURES.map((f, i) => (
              <div
                key={i}
                className="bg-brand-surface/60 rounded-2xl p-4 flex items-center gap-3 active:scale-[0.98] transition-transform"
              >
                <div className="w-10 h-10 rounded-xl bg-white flex items-center justify-center text-xl shadow-sm shrink-0">
                  {f.icon}
                </div>
                <div className="min-w-0">
                  <p className="text-sm font-extrabold text-brand-primary">{f.title}</p>
                  <p className="text-[11px] text-brand-secondary font-semibold leading-snug">{f.desc}</p>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Bottom CTA */}
      <div className="relative px-8 pb-12 pt-4 flex flex-col items-center gap-4">
        {/* Step dots */}
        <div className="flex items-center gap-2">
          {[0, 1, 2].map(i => (
            <div key={i} className={`rounded-full transition-all duration-300 ${i === step ? 'w-6 h-2 bg-accent-green' : 'w-2 h-2 bg-brand-surface'}`} />
          ))}
        </div>

        <button
          onClick={advance}
          disabled={step === 1 && !canAdvance}
          className={`w-full max-w-xs py-4 rounded-2xl font-extrabold text-white text-base flex items-center justify-center gap-2 active:scale-95 transition-all duration-150 shadow-lg bg-gradient-to-r from-accent-green to-emerald-400 disabled:opacity-50 disabled:active:scale-100`}
          style={{ boxShadow: '0 8px 30px -6px rgba(34,197,94,0.5)' }}
        >
          {creating ? (
            <div className="w-5 h-5 border-2 border-white/30 border-t-white rounded-full animate-spin" />
          ) : step === 2 ? (
            '🦁 Get Started'
          ) : (
            <>Next <ChevronRight className="w-4 h-4" /></>
          )}
        </button>
      </div>

      <style>{`
        @keyframes bounce-subtle {
          0%, 100% { transform: translateY(0); }
          50% { transform: translateY(-6px); }
        }
        .animate-bounce-subtle { animation: bounce-subtle 2.5s ease-in-out infinite; }
        .no-scrollbar::-webkit-scrollbar { display: none; }
        .no-scrollbar { -ms-overflow-style: none; scrollbar-width: none; }
      `}</style>
    </div>
  );
};

export default Onboarding;
