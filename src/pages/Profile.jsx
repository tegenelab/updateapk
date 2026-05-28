import React, { useState, useEffect } from 'react';
import { Calendar, HelpCircle, Mail, MessageSquare, ChevronRight, CheckCircle2, ShieldAlert, Moon, Sun, Edit3, Palette, Save, X } from 'lucide-react';
import { db, getReputationLevel } from '../db/db';
import { CATEGORIES } from '../db/categories';
import { formatRelativeTime } from './Home';
import { Emergency } from './Emergency';
import { TelegramLogin } from '../components/TelegramLogin';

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

const getInitials = (name) => {
  return name ? name.substring(0, 2).toUpperCase() : '??';
};

export const Profile = ({ onNavigate, onShowToast }) => {
  const [currentUser, setCurrentUser] = useState(null);
  const [emailInput, setEmailInput] = useState('');
  const [linkLoading, setLinkLoading] = useState(false);
  const [activityTab, setActivityTab] = useState('questions');
  const [userQuestions, setUserQuestions] = useState([]);
  const [userAnswers, setUserAnswers] = useState([]);
  const [emailError, setEmailError] = useState('');
  const [isLoading, setIsLoading] = useState(true);
  const [avatarTaps, setAvatarTaps] = useState(0);
  const [showEmergency, setShowEmergency] = useState(false);

  const [darkMode, setDarkMode] = useState(() => localStorage.getItem('aa_dark_mode') === '1');
  const [editingBio, setEditingBio] = useState(false);
  const [bioInput, setBioInput] = useState('');
  const [showAvatarPicker, setShowAvatarPicker] = useState(false);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (darkMode) {
      document.documentElement.setAttribute('data-theme', 'dark');
    } else {
      document.documentElement.removeAttribute('data-theme');
    }
    localStorage.setItem('aa_dark_mode', darkMode ? '1' : '0');
  }, [darkMode]);

  const handleAvatarClick = async () => {
    if (currentUser && currentUser.isAdmin) {
      const confirmDeactivate = confirm("Deactivate Admin mode?");
      if (confirmDeactivate) {
        try {
          const success = await db.setAdminStatus(currentUser.id, false);
          if (success) {
            setCurrentUser(prev => ({ ...prev, isAdmin: false }));
            onShowToast("Admin mode deactivated.");
          } else {
            onShowToast("Failed to deactivate Admin mode.", true);
          }
        } catch (err) {
          onShowToast("Error deactivating admin mode", true);
        }
      }
      return;
    }

    const nextTaps = avatarTaps + 1;
    if (nextTaps >= 5) {
      setAvatarTaps(0);
      const code = prompt("Enter Admin Passcode:");
      if (code === "askaddis2026") {
        try {
          const success = await db.setAdminStatus(currentUser.id, true);
          if (success) {
            setCurrentUser(prev => ({ ...prev, isAdmin: true }));
            onShowToast("🦁 Admin mode activated!");
          } else {
            onShowToast("Failed to update Admin status on server.", true);
          }
        } catch (err) {
          onShowToast("Error activating admin mode", true);
        }
      } else if (code !== null) {
        onShowToast("Invalid passcode", true);
      }
    } else {
      setAvatarTaps(nextTaps);
    }
  };

  const loadUserData = async () => {
    try {
      const user = await db.getCurrentUser();
      setCurrentUser(user);
      setBioInput(user.bio || '');
      
      const [asked, given] = await Promise.all([
        db.getQuestionsByUser(user.id),
        db.getAnswersByUser(user.id)
      ]);
      
      setUserQuestions(asked);
      setUserAnswers(given);
    } catch (e) {
      console.error("Error loading profile data:", e);
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    const schedule = window.requestIdleCallback || ((cb) => setTimeout(cb, 50));
    schedule(() => {
      loadUserData();
    });
  }, []);

  const handleLinkEmail = (e) => {
    e.preventDefault();
    setEmailError('');

    if (!emailInput.trim()) {
      setEmailError('Please enter an email address.');
      return;
    }
    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    if (!emailRegex.test(emailInput.trim())) {
      setEmailError('Please enter a valid email address.');
      return;
    }

    setLinkLoading(true);
    setTimeout(async () => {
      await db.linkEmail(emailInput.trim());
      setLinkLoading(false);
      onShowToast('Email linked successfully! Account secured.');
      await loadUserData();
      setEmailInput('');
    }, 800);
  };

  const handleSaveBio = async () => {
    setSaving(true);
    const res = await db.updateProfile({ bio: bioInput });
    setSaving(false);
    if (res.success) {
      db.trackEvent('update_bio', { length: bioInput.length });
      setEditingBio(false);
      onShowToast('Bio updated!');
    } else {
      onShowToast(res.message, true);
    }
  };

  const handleSelectColor = async (color) => {
    const res = await db.updateProfile({ avatarColor: color });
    if (res.success) {
      db.trackEvent('change_avatar_color', { color });
      setCurrentUser(prev => ({ ...prev, avatarColor: color }));
      setShowAvatarPicker(false);
      onShowToast('Avatar color updated!');
    } else {
      onShowToast(res.message, true);
    }
  };

  if (isLoading || !currentUser) {
    return (
      <div className="flex flex-col h-full bg-white">
        <div className="px-5 pt-4 pb-3 flex items-center justify-between border-b border-brand-surface">
          <div className="h-6 w-28 rounded-lg animate-shimmer" />
          <div className="h-6 w-24 rounded-full animate-shimmer" />
        </div>
        <div className="flex-grow px-5 py-5 space-y-4 overflow-hidden bg-brand-surface/20">
          <div className="bg-white border border-brand-surface rounded-3xl p-5 shadow-sm flex flex-col items-center gap-3">
            <div className="w-20 h-20 rounded-full animate-shimmer mt-2" />
            <div className="h-5 w-36 rounded-lg animate-shimmer" />
            <div className="h-4 w-24 rounded-lg animate-shimmer" />
            <div className="h-10 w-48 rounded-2xl animate-shimmer mt-1" />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div className="h-16 rounded-2xl animate-shimmer" />
            <div className="h-16 rounded-2xl animate-shimmer" />
          </div>
          <div className="h-24 rounded-2xl animate-shimmer" />
          <div className="h-10 rounded-xl animate-shimmer" />
          {[1, 2, 3].map(i => (
            <div key={i} className="h-16 rounded-2xl animate-shimmer" />
          ))}
        </div>
      </div>
    );
  }

  const joinDate = new Date(currentUser.createdAt).toLocaleDateString('en-US', {
    month: 'long',
    year: 'numeric'
  });

  const repLevel = getReputationLevel(currentUser.reputation);

  return (
    <div className="flex flex-col h-full bg-white relative">

      {/* EMERGENCY OVERLAY */}
      {showEmergency && (
        <div className="absolute inset-0 z-50 flex flex-col">
          <Emergency onClose={() => setShowEmergency(false)} />
        </div>
      )}

      {/* AVATAR COLOR PICKER MODAL */}
      {showAvatarPicker && (
        <div className="absolute inset-0 z-50 bg-black/40 backdrop-blur-sm flex items-end justify-center animate-fade-in sm:items-center">
          <div className="bg-white w-full sm:w-80 rounded-t-3xl sm:rounded-3xl p-6 pb-safe shadow-2xl animate-slide-up">
            <div className="flex justify-between items-center mb-4">
              <h3 className="text-sm font-extrabold text-brand-primary">Choose Avatar Color</h3>
              <button onClick={() => setShowAvatarPicker(false)} className="p-1 rounded-full hover:bg-brand-surface text-brand-muted">
                <X className="w-5 h-5" />
              </button>
            </div>
            <div className="grid grid-cols-4 gap-3">
              {AVATAR_COLORS.map(c => (
                <button
                  key={c.value}
                  onClick={() => handleSelectColor(c.value)}
                  className={`w-full aspect-square rounded-2xl border-2 transition-custom active:scale-90 flex items-center justify-center ${
                    currentUser.avatarColor === c.value ? 'border-brand-primary ring-2 ring-brand-primary' : 'border-transparent'
                  }`}
                  style={{ backgroundColor: c.value }}
                >
                  {currentUser.avatarColor === c.value && <CheckCircle2 className="w-5 h-5 text-white drop-shadow" />}
                </button>
              ))}
            </div>
            <div className="flex gap-2 mt-2 text-[10px] text-center text-brand-muted justify-center flex-wrap">
              {AVATAR_COLORS.map(c => (
                <span key={c.value} className="font-semibold">{c.label}</span>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* 1. TOP HEADER */}
      <div className="px-5 pt-4 pb-3 flex items-center justify-between border-b border-brand-surface sticky top-0 bg-white z-10 safe-top">
        <h1 className="text-xl font-extrabold text-brand-primary tracking-tight">Your Profile</h1>
        <div className="flex items-center gap-2">
          <button
            onClick={() => { setDarkMode(!darkMode); db.trackEvent('toggle_dark_mode', { enabled: !darkMode }); }}
            className="p-2 rounded-full bg-brand-surface hover:bg-brand-surface/80 text-brand-secondary transition-custom active:scale-90"
            title={darkMode ? 'Switch to Light Mode' : 'Switch to Dark Mode'}
          >
            {darkMode ? <Sun className="w-4.5 h-4.5" /> : <Moon className="w-4.5 h-4.5" />}
          </button>
          <span className="text-xs bg-brand-surface text-brand-muted px-2.5 py-1 rounded-full font-bold">
            Anonymous Account
          </span>
        </div>
      </div>

      {/* 2. PROFILE BODY SCROLL */}
      <div className="flex-grow overflow-y-auto px-5 py-5 space-y-5 pb-24 no-scrollbar bg-brand-surface/20">
        
        {/* User Card */}
        <div className="bg-white border border-brand-surface rounded-3xl p-5 shadow-sm flex flex-col items-center text-center relative overflow-hidden">
          <div className="absolute top-0 inset-x-0 h-16 bg-gradient-to-r from-accent-green/5 to-accent-orange/5" />
          
          {/* Avatar Circle with color */}
          <div className="relative mt-4 mb-3">
            <div
              onClick={handleAvatarClick}
              className="w-20 h-20 rounded-full border-4 border-white shadow-md flex items-center justify-center text-xl font-extrabold text-white cursor-pointer active:scale-95 transition-custom"
              style={{ backgroundColor: currentUser.avatarColor || '#22C55E' }}
            >
              {getInitials(currentUser.username)}
              {currentUser.isAdmin && (
                <span className="absolute -bottom-1 -right-1 w-6 h-6 bg-accent-orange text-white text-[10px] rounded-full flex items-center justify-center border-2 border-white font-extrabold shadow-sm">
                  👑
                </span>
              )}
            </div>
            <button
              onClick={() => setShowAvatarPicker(true)}
              className="absolute -bottom-1 -right-1 w-6 h-6 bg-white border border-brand-surface rounded-full flex items-center justify-center text-brand-muted hover:text-brand-primary shadow-sm transition-custom"
            >
              <Palette className="w-3.5 h-3.5" />
            </button>
          </div>

          <h2 className="font-extrabold text-lg text-brand-primary">
            {currentUser.username}
          </h2>
          
          {/* Bio Section */}
          {editingBio ? (
            <div className="w-full mt-2 space-y-2">
              <textarea
                value={bioInput}
                onChange={(e) => setBioInput(e.target.value)}
                placeholder="Write a short bio..."
                maxLength={150}
                rows={2}
                className="w-full px-3 py-2 bg-brand-surface text-xs rounded-xl border-none focus:ring-1 focus:ring-accent-green/50 text-brand-primary resize-none"
              />
              <div className="flex items-center justify-between">
                <span className="text-[10px] text-brand-muted">{bioInput.length}/150</span>
                <div className="flex gap-2">
                  <button
                    onClick={() => { setEditingBio(false); setBioInput(currentUser.bio || ''); }}
                    className="px-3 py-1.5 text-[10px] font-bold text-brand-muted rounded-xl hover:bg-brand-surface transition-custom"
                  >
                    Cancel
                  </button>
                  <button
                    onClick={handleSaveBio}
                    disabled={saving}
                    className="px-3 py-1.5 text-[10px] font-bold bg-accent-green text-white rounded-xl hover:bg-green-600 transition-custom flex items-center gap-1 disabled:opacity-50"
                  >
                    {saving ? 'Saving...' : <><Save className="w-3 h-3" /> Save</>}
                  </button>
                </div>
              </div>
            </div>
          ) : (
            <div
              onClick={() => { setEditingBio(true); setBioInput(currentUser.bio || ''); }}
              className="mt-1.5 group cursor-pointer px-3 py-1.5 rounded-xl hover:bg-brand-surface/50 transition-custom"
            >
              {currentUser.bio ? (
                <p className="text-[11px] text-brand-secondary leading-relaxed">{currentUser.bio}</p>
              ) : (
                <p className="text-[11px] text-brand-muted italic flex items-center gap-1">
                  <Edit3 className="w-3 h-3" />
                  Add a bio...
                </p>
              )}
            </div>
          )}

          <div className="flex items-center gap-1 text-[11px] text-brand-muted mt-1 font-semibold">
            <Calendar className="w-3.5 h-3.5" />
            <span>Member since {joinDate}</span>
          </div>

          <div className={`mt-4 px-4.5 py-2.5 border rounded-2xl flex items-center gap-2.5 shadow-sm transition-custom hover:scale-[1.02] ${repLevel.bg}`}>
            <span className="text-2xl">{repLevel.badge}</span>
            <div className="text-left leading-none">
              <span className="text-[10px] font-extrabold uppercase tracking-wider block opacity-75">
                Level: {repLevel.level}
              </span>
              <span className="text-sm font-extrabold mt-1 block">
                {currentUser.reputation} Reputation Points
              </span>
            </div>
          </div>
        </div>

        {/* Admin/Moderator Link */}
        {currentUser.isAdmin && (
          <div
            onClick={() => onNavigate('moderation')}
            className="bg-white hover:bg-brand-card border border-brand-surface rounded-2xl p-4 flex items-center justify-between cursor-pointer transition-custom shadow-sm active:scale-99"
          >
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-xl bg-accent-orange/10 text-accent-orange flex items-center justify-center flex-shrink-0">
                <ShieldAlert className="w-5 h-5" />
              </div>
              <div>
                <h4 className="text-xs font-bold text-brand-primary">Moderation Center</h4>
                <p className="text-[10px] text-brand-muted mt-0.5 leading-none">Review flagged contents & reports</p>
              </div>
            </div>
            <ChevronRight className="w-4 h-4 text-brand-muted" />
          </div>
        )}

        {/* Stats Grid */}
        <div className="grid grid-cols-2 gap-3.5">
          <div className="bg-white border border-brand-surface rounded-2xl p-4 flex items-center gap-3 shadow-sm">
            <div className="p-2 bg-accent-green/10 text-accent-green rounded-xl">
              <HelpCircle className="w-5 h-5" />
            </div>
            <div>
              <span className="text-[10px] font-bold uppercase tracking-wider text-brand-muted block">Asked</span>
              <span className="text-lg font-extrabold text-brand-primary">{userQuestions.length}</span>
            </div>
          </div>

          <div className="bg-white border border-brand-surface rounded-2xl p-4 flex items-center gap-3 shadow-sm">
            <div className="p-2 bg-accent-orange/10 text-accent-orange rounded-xl">
              <MessageSquare className="w-5 h-5" />
            </div>
            <div>
              <span className="text-[10px] font-bold uppercase tracking-wider text-brand-muted block">Answers</span>
              <span className="text-lg font-extrabold text-brand-primary">{userAnswers.length}</span>
            </div>
          </div>
        </div>

        {/* Account Security (Link Email) */}
        <div className="bg-white border border-brand-surface rounded-2xl p-4 space-y-3 shadow-sm">
          <div className="flex items-center gap-2">
            <Mail className="w-4.5 h-4.5 text-accent-green" />
            <h4 className="text-xs font-bold text-brand-primary">Secure Reputation</h4>
          </div>
          
          <p className="text-[10px] text-brand-secondary leading-relaxed">
            Link an email address to save your reputation score and recover this anonymous username if you change devices.
          </p>

          {currentUser.emailLinked ? (
            <div className="p-3 bg-accent-green/10 border border-accent-green/20 rounded-xl text-xs text-accent-green font-semibold flex items-center gap-2">
              <CheckCircle2 className="w-4 h-4 flex-shrink-0" />
              <div className="truncate">
                <span>Linked to: </span>
                <span className="font-bold">{currentUser.email || 'linked_user@mail.com'}</span>
              </div>
            </div>
          ) : (
            <form onSubmit={handleLinkEmail} className="space-y-2">
              {emailError && (
                <div className="text-[10px] text-accent-red font-semibold">
                  {emailError}
                </div>
              )}
              <div className="flex items-center gap-2">
                <input 
                  type="email"
                  placeholder="Enter email address..."
                  value={emailInput}
                  onChange={(e) => setEmailInput(e.target.value)}
                  className="flex-grow px-3 py-2 bg-brand-surface placeholder-brand-muted/70 text-xs rounded-xl border-none focus:ring-1 focus:ring-accent-green/50 text-brand-primary transition-custom"
                />
                <button
                  type="submit"
                  disabled={linkLoading || !emailInput}
                  className="py-2 px-3 bg-brand-primary hover:bg-brand-secondary text-white text-xs font-bold rounded-xl active:scale-95 active:opacity-80 disabled:opacity-50 disabled:pointer-events-none transition-custom flex-shrink-0"
                >
                  {linkLoading ? 'Linking...' : 'Link'}
                </button>
              </div>
            </form>
          )}
        </div>

        {/* Login with Telegram */}
        <div className="bg-white border border-brand-surface rounded-2xl p-4 space-y-3 shadow-sm">
          <div className="flex items-center gap-2">
            <span className="text-lg">✈️</span>
            <h4 className="text-xs font-bold text-brand-primary">Login with Telegram</h4>
          </div>

          <p className="text-[10px] text-brand-secondary leading-relaxed">
            Link your Telegram account to recover your identity and reputation if you switch devices.
          </p>

          {currentUser.telegram ? (
            <div className="p-3 bg-blue-50 border border-blue-100 rounded-xl text-xs font-semibold flex items-center gap-2">
              <span className="text-base">✈️</span>
              <div className="text-brand-primary">
                <span>Linked to: </span>
                <a href={`https://t.me/${currentUser.telegram}`} target="_blank" rel="noopener noreferrer" className="font-bold text-blue-600 hover:underline">@{currentUser.telegram}</a>
              </div>
            </div>
          ) : (
            <TelegramLogin
              onLinked={(username) => {
                setCurrentUser(prev => ({ ...prev, telegram: username }));
                onShowToast('Telegram linked!');
              }}
              onError={(msg) => onShowToast(msg, true)}
            />
          )}
        </div>

        {/* User Activity */}
        <div className="space-y-3.5">
          <div className="flex p-0.5 bg-brand-surface rounded-xl">
            <button
              onClick={() => setActivityTab('questions')}
              className={`flex-1 py-2 px-3 rounded-lg text-xs font-bold transition-custom ${
                activityTab === 'questions' 
                  ? 'bg-white text-brand-primary shadow-sm' 
                  : 'text-brand-muted hover:text-brand-secondary'
              }`}
            >
              My Questions ({userQuestions.length})
            </button>
            <button
              onClick={() => setActivityTab('answers')}
              className={`flex-1 py-2 px-3 rounded-lg text-xs font-bold transition-custom ${
                activityTab === 'answers' 
                  ? 'bg-white text-brand-primary shadow-sm' 
                  : 'text-brand-muted hover:text-brand-secondary'
              }`}
            >
              My Answers ({userAnswers.length})
            </button>
          </div>

          <div className="space-y-2.5">
            {activityTab === 'questions' ? (
              userQuestions.length > 0 ? (
                userQuestions.map(q => {
                  const categoryData = CATEGORIES.find(c => c.name === q.category) || {};
                  return (
                    <div 
                      key={q.id}
                      onClick={() => onNavigate('question-detail', { id: q.id })}
                      className="p-4 bg-white border border-brand-surface hover:border-brand-surface/80 rounded-2xl cursor-pointer transition-custom active:scale-99 flex justify-between items-center shadow-sm"
                    >
                      <div className="space-y-1 truncate pr-3">
                        <span className={`px-2 py-0.5 rounded-full text-[9px] font-bold uppercase tracking-wider ${categoryData.bg || 'bg-brand-surface'}`}>
                          {q.category}
                        </span>
                        <h4 className="font-bold text-xs text-brand-primary truncate mt-1">{q.title}</h4>
                        <p className="text-[10px] text-brand-muted">{formatRelativeTime(q.created_at)}</p>
                      </div>
                      <ChevronRight className="w-4 h-4 text-brand-muted flex-shrink-0" />
                    </div>
                  );
                })
              ) : (
                <div className="p-8 text-center bg-white border border-brand-surface rounded-2xl">
                  <p className="text-xs text-brand-muted">You haven't asked any questions yet anonymously.</p>
                </div>
              )
            ) : (
              userAnswers.length > 0 ? (
                userAnswers.map(ans => {
                  return (
                    <div 
                      key={ans.id}
                      onClick={() => onNavigate('question-detail', { id: ans.question_id })}
                      className="p-4 bg-white border border-brand-surface hover:border-brand-surface/80 rounded-2xl cursor-pointer transition-custom active:scale-99 flex justify-between items-center shadow-sm"
                    >
                      <div className="space-y-1.5 truncate pr-3">
                        <div className="flex items-center gap-1.5">
                          <span className="text-[10px] text-brand-muted font-bold">On:</span>
                          <h5 className="font-bold text-xs text-brand-muted truncate leading-none">{ans.parentQuestionTitle}</h5>
                        </div>
                        <p className="text-brand-primary text-xs font-semibold truncate italic">
                          "{ans.content}"
                        </p>
                        <div className="flex items-center gap-2 text-[10px] text-brand-muted">
                          <span>{formatRelativeTime(ans.created_at)}</span>
                          <span className="w-1.5 h-1.5 rounded-full bg-brand-surface" />
                          <span>👍 {ans.upvotes} Upvotes</span>
                          {ans.is_best && (
                            <span className="text-accent-gold font-bold ml-1 flex items-center gap-0.5">
                              ★ Best
                            </span>
                          )}
                        </div>
                      </div>
                      <ChevronRight className="w-4 h-4 text-brand-muted flex-shrink-0" />
                    </div>
                  );
                })
              ) : (
                <div className="p-8 text-center bg-white border border-brand-surface rounded-2xl">
                  <p className="text-xs text-brand-muted">You haven't contributed any answers yet.</p>
                </div>
              )
            )}
          </div>
        </div>

        {/* Created by credit */}
        <div className="text-center pt-2 pb-4">
          <p className="text-[9px] text-brand-muted/40 font-semibold">
            Contact us for inquiry <a href="https://t.me/Tegene" target="_blank" rel="noopener noreferrer" className="text-brand-muted/60 hover:text-brand-primary underline underline-offset-2 transition-colors">@Tegene</a>
          </p>
        </div>

      </div>

      {/* SOS BUTTON */}
      {!showEmergency && (
        <button
          onClick={() => setShowEmergency(true)}
          aria-label="Open Emergency Contacts"
          className="absolute bottom-24 right-4 z-40 w-14 h-14 rounded-full bg-red-600 text-white shadow-xl flex flex-col items-center justify-center gap-0.5 active:scale-95 transition-all duration-150 select-none"
          style={{
            boxShadow: '0 0 0 0 rgba(239,68,68,0.7)',
            animation: 'sos-pulse 2s ease-in-out infinite',
          }}
        >
          <span className="text-[10px] font-black tracking-widest leading-none">SOS</span>
          <span className="text-[8px] font-bold opacity-80 leading-none">HELP</span>
        </button>
      )}

      <style>{`
        @keyframes sos-pulse {
          0%   { box-shadow: 0 0 0 0 rgba(239,68,68,0.7); }
          70%  { box-shadow: 0 0 0 12px rgba(239,68,68,0); }
          100% { box-shadow: 0 0 0 0 rgba(239,68,68,0); }
        }
      `}</style>

    </div>
  );
};

export default Profile;
