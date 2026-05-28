// Ask Addis - Supabase database layer with trigger alignment and UUID primary keys
// Operations align with the secure Postgres schemas to prevent desyncs and guarantee atomic consistency.

import { createClient } from '@supabase/supabase-js';

const supabaseUrl = import.meta.env.VITE_SUPABASE_URL || '';
const supabaseKey = import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY || '';

export const supabase = createClient(supabaseUrl, supabaseKey);

const ADJECTIVES = [
  'Brave', 'Wise', 'Golden', 'Fast', 'Noble', 'Smart', 'Swift', 'Clever', 
  'Proud', 'Mighty', 'Active', 'Gentle', 'Strong', 'Calm', 'Bright', 'Happy'
];

const ETHIOPIAN_NOUNS = [
  'Lion', 'Ibex', 'Gelada', 'Nyala', 'Leopard', 'Cheetah', 'Eagle', 
  'Falcon', 'Oryx', 'Zebra', 'Elephant', 'Kudu', 'Serval', 'Caracal'
];

// Helper to generate unique client-side temporary IDs
const generateId = () => Math.random().toString(36).substring(2, 11);

// Generate random username
const generateRandomUsername = () => {
  const adj = ADJECTIVES[Math.floor(Math.random() * ADJECTIVES.length)];
  const noun = ETHIOPIAN_NOUNS[Math.floor(Math.random() * ETHIOPIAN_NOUNS.length)];
  const num = Math.floor(Math.random() * 90) + 10; // 10-99
  return `${adj}${noun}_${num}`;
};

// Exposed for onboarding customization
export const getRandomUsername = () => generateRandomUsername();

// Reputation levels configuration helper
export const getReputationLevel = (rep) => {
  if (rep < 50) {
    return { level: 'Beginner', badge: '🌱', bg: 'bg-[#22C55E]/10 text-[#15803d] border-[#22C55E]/20', border: 'border-[#22C55E]/20', textClass: 'text-[#16a34a]' };
  } else if (rep < 150) {
    return { level: 'Learner', badge: '🧑🎓', bg: 'bg-[#2563EB]/10 text-[#1d4ed8] border-[#2563EB]/20', border: 'border-[#2563EB]/20', textClass: 'text-[#2563EB]' };
  } else if (rep < 400) {
    return { level: 'Contributor', badge: '💡', bg: 'bg-[#7C3AED]/10 text-[#6d28d9] border-[#7C3AED]/20', border: 'border-[#7C3AED]/20', textClass: 'text-[#7C3AED]' };
  } else if (rep < 1000) {
    return { level: 'Expert', badge: '🏆', bg: 'bg-[#F97316]/10 text-[#c2410c] border-[#F97316]/20', border: 'border-[#F97316]/20', textClass: 'text-[#ea580c]' };
  } else {
    return { level: 'Community Hero', badge: '🔥', bg: 'bg-[#E11D48]/10 text-[#e11d48] border-[#E11D48]/20 animate-pulse', border: 'border-[#E11D48]/30', textClass: 'text-[#e11d48]' };
  }
};

// ─── CACHE LAYER ───────────────────────────────────────────────────────────
// Three tiers:
//   1. dbCache (in-memory)  — fastest, cleared on app close
//   2. localStorage         — persists across restarts, used for feed & chat
//   3. questionDetailCache  — per-session Map for question detail pages

const CACHE_KEYS = {
  feed:      'aa_cache_feed',      // JSON array of questions
  feedTime:  'aa_cache_feed_ts',   // timestamp of last fetch
  chat:      'aa_cache_chat',      // JSON array of last 50 messages
  chatTime:  'aa_cache_chat_ts',   // timestamp of last chat fetch
  events:    'aa_cache_events',    // JSON array of events
  eventsTime: 'aa_cache_events_ts',// timestamp of last events fetch
};

// Max age before stale-while-revalidate kicks in (ms)
const FEED_MAX_AGE_MS   = 5 * 60 * 1000;  // 5 minutes
const CHAT_MAX_AGE_MS   = 30 * 1000;      // 30 seconds
const EVENTS_MAX_AGE_MS = 2 * 60 * 1000;  // 2 minutes

const dbCache = {
  currentUser: null,
  votes: new Set(),
  questionDetails: new Map(),  // id -> question object (in-memory only)
};

// ── Cache helpers ──────────────────────────────────────────────────────────
const cacheWrite = (key, value) => {
  try { localStorage.setItem(key, JSON.stringify(value)); } catch {}
};

const cacheRead = (key) => {
  try {
    const raw = localStorage.getItem(key);
    return raw ? JSON.parse(raw) : null;
  } catch { return null; }
};

const cacheAge = (tsKey) => {
  const ts = cacheRead(tsKey);
  return ts ? Date.now() - ts : Infinity;
};

// Public helpers for components
export const getCachedFeed = () => cacheRead(CACHE_KEYS.feed) || [];
export const isFeedCacheStale = () => cacheAge(CACHE_KEYS.feedTime) > FEED_MAX_AGE_MS;
export const getCachedChat = () => cacheRead(CACHE_KEYS.chat) || [];
export const isChatCacheStale = () => cacheAge(CACHE_KEYS.chatTime) > CHAT_MAX_AGE_MS;
export const getCachedEvents = () => cacheRead(CACHE_KEYS.events) || [];
export const isEventsCacheStale = () => cacheAge(CACHE_KEYS.eventsTime) > EVENTS_MAX_AGE_MS;

// Clear all caches (debugging/testing)
export const clearDbCache = () => {
  dbCache.currentUser = null;
  dbCache.votes.clear();
  dbCache.questionDetails.clear();
  Object.values(CACHE_KEYS).forEach(k => localStorage.removeItem(k));
};

export const db = {
  // --- USER OPERATIONS ---
  
  // Get or Create anonymous current user
  initCurrentUser: async (options = {}) => {
    let localUser = localStorage.getItem('aa_current_user');
    if (!localUser) {
      const deviceId = 'dev_' + generateId();
      const username = options.username || generateRandomUsername();
      const avatarColor = options.avatarColor || '#22C55E';
      
      const newUser = {
        temp_id: deviceId,
        username: username,
        reputation: 0,
        questions_asked: 0,
        answers_given: 0,
        email_linked: false,
        is_admin: false,
        bio: '',
        avatar_color: avatarColor,
        created_at: new Date().toISOString()
      };
      
      // Seed locally to guarantee instant visual paint
      const formatted = {
        id: null, // Will be filled once synced with cloud DB UUID
        tempId: deviceId,
        username,
        reputation: 0,
        questionsAsked: 0,
        answersGiven: 0,
        emailLinked: false,
        isAdmin: false,
        bio: '',
        avatarColor,
        createdAt: newUser.created_at
      };
      
      localStorage.setItem('aa_current_user', JSON.stringify(formatted));
      dbCache.currentUser = formatted;
      
      try {
        const { data, error } = await supabase.from('users').insert([newUser]).select().single();
        if (data) {
          formatted.id = data.id;
          localStorage.setItem('aa_current_user', JSON.stringify(formatted));
          dbCache.currentUser = formatted;
        }
      } catch (e) {
        console.error("Error creating user in Supabase:", e);
      }
      return formatted;
    }
    
    const parsed = JSON.parse(localUser);
    dbCache.currentUser = parsed;
    
    // Fast path: UUID already cached from a previous session
    if (parsed.id) {
      // Background-refresh non-critical fields (reputation, stats) without blocking
      supabase.from('users')
        .select('*')
        .eq('temp_id', parsed.tempId || parsed.temp_id)
        .maybeSingle()
        .then(({ data }) => {
          if (data) {
            const refreshed = {
              id: data.id,
              tempId: data.temp_id,
              username: data.username,
              reputation: data.reputation,
              questionsAsked: data.questions_asked,
              answersGiven: data.answers_given,
              emailLinked: data.email_linked,
              email: data.email,
              isAdmin: data.is_admin,
              bio: data.bio || '',
              avatarColor: data.avatar_color || '#22C55E',
              telegram: data.telegram || '',
              createdAt: data.created_at
            };
            localStorage.setItem('aa_current_user', JSON.stringify(refreshed));
            dbCache.currentUser = refreshed;
          }
        })
        .catch(console.error);
      return parsed;
    }
    
    // Slow path: First visit after UUID migration — MUST await to get the UUID id
    try {
      const { data } = await supabase.from('users')
        .select('*')
        .eq('temp_id', parsed.tempId || parsed.temp_id)
        .maybeSingle();
        
      if (data) {
        const formatted = {
          id: data.id,
          tempId: data.temp_id,
          username: data.username,
          reputation: data.reputation,
          questionsAsked: data.questions_asked,
          answersGiven: data.answers_given,
          emailLinked: data.email_linked,
          email: data.email,
          isAdmin: data.is_admin,
          bio: data.bio || '',
          avatarColor: data.avatar_color || '#22C55E',
          telegram: data.telegram || '',
          createdAt: data.created_at
        };
        localStorage.setItem('aa_current_user', JSON.stringify(formatted));
        dbCache.currentUser = formatted;
        return formatted;
      } else {
        // User exists locally but not in cloud DB — insert them
        const formattedInsert = {
          temp_id: parsed.tempId || parsed.temp_id,
          username: parsed.username,
          reputation: parsed.reputation || 0,
          questions_asked: parsed.questionsAsked || 0,
          answers_given: parsed.answersGiven || 0,
          email_linked: parsed.emailLinked || false,
          is_admin: parsed.isAdmin || false,
          email: parsed.email,
          bio: parsed.bio || '',
          avatar_color: parsed.avatarColor || '#22C55E',
          telegram: parsed.telegram || '',
          created_at: parsed.createdAt || parsed.created_at || new Date().toISOString()
        };
        const { data: inserted } = await supabase.from('users').insert([formattedInsert]).select().single();
        if (inserted) {
          parsed.id = inserted.id;
          localStorage.setItem('aa_current_user', JSON.stringify(parsed));
          dbCache.currentUser = parsed;
        }
      }
    } catch (e) {
      console.error("Error syncing user with Supabase:", e);
    }
      
    return parsed;
  },

  getCurrentUser: async () => {
    if (dbCache.currentUser) {
      return dbCache.currentUser;
    }
    return await db.initCurrentUser();
  },

  // Database-level triggers handle this automatically under the hood now.
  // We keep this method for quick local cache synchronization or fallback checks.
  recalculateReputation: async (tempId) => {
    const { data, error } = await supabase
      .from('users')
      .select('*')
      .eq('temp_id', tempId)
      .maybeSingle();
      
    if (data && dbCache.currentUser && dbCache.currentUser.tempId === tempId) {
      dbCache.currentUser.reputation = data.reputation;
      dbCache.currentUser.questionsAsked = data.questions_asked;
      dbCache.currentUser.answersGiven = data.answers_given;
      localStorage.setItem('aa_current_user', JSON.stringify(dbCache.currentUser));
    }
  },

  linkEmail: async (email) => {
    const currUser = await db.getCurrentUser();
    currUser.emailLinked = true;
    currUser.email = email;
    
    dbCache.currentUser = currUser;
    localStorage.setItem('aa_current_user', JSON.stringify(currUser));
    
    await supabase.from('users').update({
      email_linked: true,
      email: email
    }).eq('id', currUser.id);
    
    return currUser;
  },

  setAdminStatus: async (userId, isAdmin) => {
    const { error } = await supabase.from('users').update({
      is_admin: isAdmin
    }).eq('id', userId);
    
    if (!error) {
      if (dbCache.currentUser && dbCache.currentUser.id === userId) {
        dbCache.currentUser.isAdmin = isAdmin;
        localStorage.setItem('aa_current_user', JSON.stringify(dbCache.currentUser));
      }
      return true;
    }
    console.error("Error setting admin status:", error);
    return false;
  },

  // --- NOTIFICATION OPERATIONS ---
  
  getNotifications: async () => {
    const currUser = await db.getCurrentUser();
    const { data, error } = await supabase
      .from('notifications')
      .select('*')
      .eq('user_id', currUser.id)
      .order('created_at', { ascending: false });
      
    if (error || !data) return [];
    return data.map(n => ({
      id: n.id,
      user_id: n.user_id,
      type: n.type,
      question_id: n.question_id,
      answer_id: n.answer_id,
      message: n.message,
      read: n.read,
      created_at: n.created_at
    }));
  },

  getUnreadNotificationsCount: async () => {
    const currUser = await db.getCurrentUser();
    const { count, error } = await supabase
      .from('notifications')
      .select('*', { count: 'exact', head: true })
      .eq('user_id', currUser.id)
      .eq('read', false);
      
    if (error) return 0;
    return count || 0;
  },

  markNotificationsAsRead: async () => {
    const currUser = await db.getCurrentUser();
    await supabase
      .from('notifications')
      .update({ read: true })
      .eq('user_id', currUser.id);
    return true;
  },

  createNotification: async (userId, type, questionId, answerId, message) => {
    await supabase.from('notifications').insert([{
      user_id: userId,
      type: type,
      question_id: questionId,
      answer_id: answerId,
      message: message,
      read: false
    }]);
  },

  // --- RATE LIMITING ---
  
  checkRateLimit: (type) => {
    const localUser = localStorage.getItem('aa_current_user');
    if (!localUser) return { allowed: true, current: 0, max: type === 'question' ? 5 : 20 };
    
    const parsed = JSON.parse(localUser);
    const now = new Date();
    const todayStr = now.toISOString().split('T')[0]; // YYYY-MM-DD
    
    const key = `aa_limit_${parsed.tempId || parsed.temp_id}_${type}_${todayStr}`;
    const currentCount = parseInt(localStorage.getItem(key) || '0');
    
    const maxLimits = {
      question: 5,
      answer: 20
    };
    
    return {
      allowed: currentCount < maxLimits[type],
      current: currentCount,
      max: maxLimits[type]
    };
  },

  incrementRateLimit: (type) => {
    const localUser = localStorage.getItem('aa_current_user');
    if (!localUser) return;
    const parsed = JSON.parse(localUser);
    const now = new Date();
    const todayStr = now.toISOString().split('T')[0];
    
    const key = `aa_limit_${parsed.tempId || parsed.temp_id}_${type}_${todayStr}`;
    const currentCount = parseInt(localStorage.getItem(key) || '0');
    localStorage.setItem(key, (currentCount + 1).toString());
  },

  // --- VOTING SYSTEM ---

  getUserVotes: async (userId) => {
    const { data } = await supabase
      .from('votes')
      .select('question_id, answer_id')
      .eq('user_id', userId);
      
    if (!data) return [];
    
    // Map list of non-null target IDs to sync cache
    const list = [];
    data.forEach(v => {
      if (v.question_id) list.push({ target_id: v.question_id });
      if (v.answer_id) list.push({ target_id: v.answer_id });
    });
    return list;
  },

  hasVotedQuestion: (questionId) => {
    return dbCache.votes.has(questionId);
  },

  hasVotedAnswer: (answerId) => {
    return dbCache.votes.has(answerId);
  },

  // --- QUESTION OPERATIONS ---

  _fetchAndCacheFeed: async () => {
    const { data, error } = await supabase
      .from('active_questions')
      .select('*, author:users(username, reputation, avatar_color, bio), answers(id)')
      .order('created_at', { ascending: false });

    if (error || !data) return [];
    
    const mapped = data.map(q => ({
      id: q.id,
      title: q.title,
      body: q.body,
      category: q.category,
      user_temp_id: q.author?.temp_id || '',
      created_at: q.created_at,
      upvotes_count: q.upvotes_count || 0,
      authorName: q.author?.username || 'Anonymous',
      authorReputation: q.author?.reputation || 0,
      authorAvatarColor: q.author?.avatar_color || '#22C55E',
      authorBio: q.author?.bio || '',
      answersCount: q.answers?.length || 0
    }));

    cacheWrite(CACHE_KEYS.feed, mapped);
    cacheWrite(CACHE_KEYS.feedTime, Date.now());
    return mapped;
  },

  getQuestions: async () => {
    const data = await db._fetchAndCacheFeed();
    return data;
  },

  getQuestionsByUser: async (userId) => {
    const { data, error } = await supabase
      .from('questions')
      .select('*, author:users(username, reputation, temp_id), answers(id)')
      .eq('user_id', userId)
      .order('created_at', { ascending: false });
      
    if (error || !data) return [];
    return data.map(q => ({
      id: q.id,
      title: q.title,
      body: q.body,
      category: q.category,
      user_temp_id: q.author?.temp_id || '',
      created_at: q.created_at,
      upvotes_count: q.upvotes_count || 0,
      authorName: q.author?.username || 'Anonymous',
      authorReputation: q.author?.reputation || 0,
      answersCount: q.answers?.length || 0
    }));
  },

  getQuestion: async (id) => {
    // Check in-memory detail cache first
    if (dbCache.questionDetails.has(id)) {
      return dbCache.questionDetails.get(id);
    }

    const { data, error } = await supabase
      .from('questions')
      .select('*, author:users(username, reputation, temp_id, avatar_color, bio), answers(id)')
      .eq('id', id)
      .maybeSingle();
      
    if (error || !data) return null;
    const q = {
      id: data.id,
      title: data.title,
      body: data.body,
      category: data.category,
      user_temp_id: data.author?.temp_id || '',
      created_at: data.created_at,
      upvotes_count: data.upvotes_count || 0,
      authorName: data.author?.username || 'Anonymous',
      authorReputation: data.author?.reputation || 0,
      authorAvatarColor: data.author?.avatar_color || '#22C55E',
      authorBio: data.author?.bio || '',
      answersCount: data.answers?.length || 0
    };

    // Cache in memory for this session
    dbCache.questionDetails.set(id, q);
    return q;
  },

  // Invalidate a single question from the detail cache (call after upvote/answer)
  invalidateQuestionCache: (id) => {
    dbCache.questionDetails.delete(id);
  },

  // ─── SPAM DETECTION ───────────────────────────────────────────────────────

  checkForSpam: (text) => {
    if (!text || typeof text !== 'string') return { isSpam: false, reasons: [] };

    const checks = [
      // Repeated characters (e.g., "aaaaa" or "aaaabbbb")
      (t) => (/(.)\1{4,}/.test(t) || /(..)\1{3,}/.test(t)) ? 'repeated_chars' : null,
      // Excessive links (>2 URLs)
      (t) => (t.match(/https?:\/\/[^\s]+/g) || []).length > 2 ? 'excessive_links' : null,
      // Spam phrases
      (t) => /\b(click here|buy now|limited offer|subscribe|follow me|check this out|free money|earn quick|act now|don't miss out)\b/i.test(t) ? 'spam_phrase' : null,
      // Email addresses
      (t) => /\b[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}\b/.test(t) ? 'email_address' : null,
      // Phone numbers
      (t) => /\b(\+?\d{1,3}[-.\s]?)?\(?\d{3}\)?[-.\s]?\d{3}[-.\s]?\d{4}\b/.test(t) ? 'phone_number' : null,
      // Prohibited / offensive content
      (t) => /\b(scam|fraud|hack|cheat|illegal|drugs|weapon)\b/i.test(t) ? 'prohibited' : null,
      // Promotional / selling
      (t) => /\b(sell|buy|price|cost|cheap|discount|offer|order|shop|store|payment)\b/i.test(t) ? 'promotion' : null,
      // ALL CAPS long strings (shouting)
      (t) => /[A-Z]{10,}/.test(t) ? 'all_caps' : null,
    ];

    const reasons = checks.map(fn => fn(text)).filter(Boolean);
    return { isSpam: reasons.length >= 2, reasons };
  },

  // ─── QUESTIONS ────────────────────────────────────────────────────────────

  askQuestion: async (title, body, category) => {
    const spamCheck = db.checkForSpam(title + ' ' + body);
    if (spamCheck && spamCheck.isSpam) {
      return { success: false, message: "Your question looks like spam and could not be posted. Please remove promotional content." };
    }

    const limit = db.checkRateLimit('question');
    if (!limit.allowed) {
      return { success: false, message: "You’ve reached today’s limit. Come back tomorrow." };
    }
    
    const currUser = await db.getCurrentUser();
    const newQuestion = {
      title: title.trim(),
      body: body.trim(),
      category: category,
      user_id: currUser.id
    };
    
    // DB rate-limiting trigger will automatically throw an exception if bypassed
    const { data, error } = await supabase.from('questions').insert([newQuestion]).select().single();
    if (error) return { success: false, message: error.message };
    
    db.incrementRateLimit('question');
    await db.recalculateReputation(currUser.tempId);
    
    // Force feed cache to refresh on next load
    cacheWrite(CACHE_KEYS.feedTime, 0);
    
    return { 
      success: true, 
      question: {
        id: data.id,
        title: data.title,
        body: data.body,
        category: data.category,
        user_temp_id: currUser.tempId,
        created_at: data.created_at,
        upvotes_count: data.upvotes_count
      } 
    };
  },

  upvoteQuestion: async (questionId) => {
    const currUser = await db.getCurrentUser();
    
    // Check existing vote
    const { data: existingVote } = await supabase
      .from('votes')
      .select('id')
      .eq('user_id', currUser.id)
      .eq('question_id', questionId)
      .maybeSingle();
      
    const q = await db.getQuestion(questionId);
    if (!q) return { success: false, message: "Question not found" };
    
    let voted = false;
    let upvotesChange = 0;
    
    if (existingVote) {
      await supabase.from('votes').delete().eq('id', existingVote.id);
      dbCache.votes.delete(questionId);
      upvotesChange = -1;
    } else {
      await supabase.from('votes').insert([{
        user_id: currUser.id,
        question_id: questionId
      }]);
      dbCache.votes.add(questionId);
      voted = true;
      upvotesChange = 1;
      
      // Trigger notification inside database/trigger automatically, or SDK fallback here:
      const { data: targetUser } = await supabase.from('questions').select('user_id').eq('id', questionId).maybeSingle();
      if (targetUser && targetUser.user_id !== currUser.id) {
        await db.createNotification(
          targetUser.user_id,
          'upvote_received',
          questionId,
          null,
          `Your question "${q.title.substring(0, 30)}..." got an upvote! (+5 Reputation)`
        );
      }
    }
    
    await db.recalculateReputation(currUser.tempId);
    
    const newCount = Math.max(0, (q.upvotes_count || 0) + upvotesChange);
    return { success: true, upvotesCount: newCount, voted };
  },

  // --- ANSWER OPERATIONS ---

  getAnswers: async (questionId) => {
    // 1. Fetch active answers from the DB view (filters flagged ones >= 3 reports)
    const { data, error } = await supabase
      .from('active_answers')
      .select('*, author:users(username, reputation, temp_id)')
      .eq('question_id', questionId);
      
    if (error || !data) return [];
    
    return data
      .map(a => ({
        id: a.id,
        question_id: a.question_id,
        user_temp_id: a.author?.temp_id || '',
        content: a.content,
        upvotes: a.upvotes || 0,
        is_best: a.is_best,
        created_at: a.created_at,
        authorName: a.author?.username || 'Anonymous',
        authorReputation: a.author?.reputation || 0
      }))
      .sort((a, b) => {
        if (a.is_best && !b.is_best) return -1;
        if (!a.is_best && b.is_best) return 1;
        return b.upvotes - a.upvotes;
      });
  },

  getAnswersByUser: async (userId) => {
    const { data, error } = await supabase
      .from('answers')
      .select('*, author:users(username, reputation, temp_id), questions(title)')
      .eq('user_id', userId)
      .order('created_at', { ascending: false });
      
    if (error || !data) return [];
    return data.map(a => ({
      id: a.id,
      question_id: a.question_id,
      user_temp_id: a.author?.temp_id || '',
      content: a.content,
      upvotes: a.upvotes || 0,
      is_best: a.is_best,
      created_at: a.created_at,
      authorName: a.author?.username || 'Anonymous',
      authorReputation: a.author?.reputation || 0,
      parentQuestionTitle: a.questions?.title || 'Deleted Question'
    }));
  },

  addAnswer: async (questionId, content) => {
    const spamCheck = db.checkForSpam(content);
    if (spamCheck && spamCheck.isSpam) {
      return { success: false, message: "Your answer looks like spam and could not be posted." };
    }

    const limit = db.checkRateLimit('answer');
    if (!limit.allowed) {
      return { success: false, message: "You've reached today's limit. Come back tomorrow." };
    }
    
    const currUser = await db.getCurrentUser();
    const newAnswer = {
      question_id: questionId,
      user_id: currUser.id,
      content: content.trim()
    };
    
    const { data, error } = await supabase.from('answers').insert([newAnswer]).select().single();
    if (error) return { success: false, message: error.message };
    
    db.incrementRateLimit('answer');
    
    // Trigger notification
    const q = await db.getQuestion(questionId);
    const { data: targetUser } = await supabase.from('questions').select('user_id').eq('id', questionId).maybeSingle();
    
    if (targetUser && targetUser.user_id !== currUser.id) {
      await db.createNotification(
        targetUser.user_id,
        'answer_received',
        questionId,
        data.id,
        `Someone answered your question: "${q.title.substring(0, 30)}..."`
      );
    }
    
    await db.recalculateReputation(currUser.tempId);
    
    return { 
      success: true, 
      answer: {
        id: data.id,
        question_id: data.question_id,
        user_temp_id: currUser.tempId,
        content: data.content,
        upvotes: data.upvotes,
        is_best: data.is_best,
        created_at: data.created_at
      } 
    };
  },

  upvoteAnswer: async (answerId) => {
    const currUser = await db.getCurrentUser();
    
    const { data: existingVote } = await supabase
      .from('votes')
      .select('id')
      .eq('user_id', currUser.id)
      .eq('answer_id', answerId)
      .maybeSingle();
      
    const { data: answer } = await supabase
      .from('answers')
      .select('*')
      .eq('id', answerId)
      .maybeSingle();
      
    if (!answer) return { success: false, message: "Answer not found" };
    
    let voted = false;
    let upvotesChange = 0;
    
    if (existingVote) {
      await supabase.from('votes').delete().eq('id', existingVote.id);
      dbCache.votes.delete(answerId);
      upvotesChange = -1;
    } else {
      await supabase.from('votes').insert([{
        user_id: currUser.id,
        answer_id: answerId
      }]);
      dbCache.votes.add(answerId);
      voted = true;
      upvotesChange = 1;
      
      if (answer.user_id !== currUser.id) {
        await db.createNotification(
          answer.user_id,
          'upvote_received',
          answer.question_id,
          answerId,
          `Your answer got an upvote! (+5 Reputation)`
        );
      }
    }
    
    await db.recalculateReputation(currUser.tempId);
    
    const newCount = Math.max(0, (answer.upvotes || 0) + upvotesChange);
    return { success: true, upvotesCount: newCount, voted };
  },

  markBestAnswer: async (questionId, answerId) => {
    const currUser = await db.getCurrentUser();
    const q = await db.getQuestion(questionId);
    
    if (!q) return { success: false, message: "Question not found" };
    
    const { data: answers } = await supabase
      .from('answers')
      .select('*')
      .eq('question_id', questionId);
      
    if (!answers) return { success: false, message: "No answers found" };
    
    const ans = answers.find(a => a.id === answerId);
    if (!ans) return { success: false, message: "Answer not found" };
    
    const nextIsBest = !ans.is_best;
    
    // Reset all other answers to is_best = false
    await supabase.from('answers').update({ is_best: false }).eq('question_id', questionId);
    
    // Apply toggled best answer
    await supabase.from('answers').update({ is_best: nextIsBest }).eq('id', answerId);
    
    // Trigger notification
    if (nextIsBest && ans.user_id !== currUser.id) {
      await db.createNotification(
        ans.user_id,
        'best_answer',
        questionId,
        answerId,
        `Your answer was marked as the Best Answer! (+10 Reputation!) 🏆`
      );
    }
    
    await db.recalculateReputation(currUser.tempId);
    
    return { success: true };
  },

  // --- SAFETY / REPORTING ---

  reportItem: async (targetId, targetType, reason) => {
    const currUser = await db.getCurrentUser();
    
    // Avoid duplicate reports
    const reportQuery = supabase.from('reports').select('id').eq('user_id', currUser.id);
    if (targetType === 'question') {
      reportQuery.eq('question_id', targetId);
    } else {
      reportQuery.eq('answer_id', targetId);
    }
    
    const { data: existing } = await reportQuery.maybeSingle();
    if (existing) {
      return { success: false, message: "You have already reported this item." };
    }
    
    const newReport = {
      user_id: currUser.id,
      question_id: targetType === 'question' ? targetId : null,
      answer_id: targetType === 'answer' ? targetId : null,
      reason: reason
    };
    
    const { error } = await supabase.from('reports').insert([newReport]);
    if (error) return { success: false, message: error.message };
    
    // Count total reports for this item
    const countQuery = supabase.from('reports').select('*', { count: 'exact', head: true });
    if (targetType === 'question') {
      countQuery.eq('question_id', targetId);
    } else {
      countQuery.eq('answer_id', targetId);
    }
    const { count } = await countQuery;
    
    const isHiddenNow = (count || 0) >= 3;
    
    return { 
      success: true, 
      message: isHiddenNow 
        ? "This content received multiple reports and has been automatically hidden pending review." 
        : "Thank you. This item has been flagged for moderation.",
      isHiddenNow 
    };
  },

  getReports: async () => {
    const { data: reports, error } = await supabase
      .from('reports')
      .select('*, reporter:users(username)')
      .order('created_at', { ascending: false });
      
    if (error || !reports) return [];
    
    // Fetch related detail threads in parallel
    const formatted = await Promise.all(reports.map(async (r) => {
      let contentSnippet = "";
      let authorName = "";
      let parentQuestionId = "";
      const targetType = r.question_id ? 'question' : 'answer';
      const targetId = r.question_id || r.answer_id;
      
      if (targetType === 'question') {
        const { data: q } = await supabase
          .from('questions')
          .select('*, author:users(username)')
          .eq('id', targetId)
          .maybeSingle();
          
        if (q) {
          contentSnippet = `Q: ${q.title}`;
          authorName = q.author?.username || "Unknown";
          parentQuestionId = q.id;
        } else {
          contentSnippet = "[Deleted Question]";
        }
      } else {
        const { data: a } = await supabase
          .from('answers')
          .select('*, author:users(username)')
          .eq('id', targetId)
          .maybeSingle();
          
        if (a) {
          contentSnippet = `A: ${a.content.substring(0, 60)}...`;
          authorName = a.author?.username || "Unknown";
          parentQuestionId = a.question_id;
        } else {
          contentSnippet = "[Deleted Answer]";
        }
      }
      
      return {
        id: r.id,
        user_temp_id: r.user_id,
        target_id: targetId,
        target_type: targetType,
        reason: r.reason,
        created_at: r.created_at,
        reporterUsername: r.reporter?.username || "Anonymous",
        contentSnippet,
        authorName,
        parentQuestionId
      };
    }));
    
    return formatted;
  },

  resolveReport: async (reportId, action) => {
    const { data: report } = await supabase
      .from('reports')
      .select('*')
      .eq('id', reportId)
      .maybeSingle();
      
    if (!report) return { success: false, message: "Report not found" };
    
    const targetType = report.question_id ? 'question' : 'answer';
    const targetId = report.question_id || report.answer_id;
    
    if (action === 'delete') {
      if (targetType === 'question') {
        await supabase.from('questions').delete().eq('id', targetId);
      } else {
        await supabase.from('answers').delete().eq('id', targetId);
      }
    }
    
    if (action === 'keep') {
      // Clear ALL reports for this target to recover visibility
      if (targetType === 'question') {
        await supabase.from('reports').delete().eq('question_id', targetId);
      } else {
        await supabase.from('reports').delete().eq('answer_id', targetId);
      }
    } else {
      // Just delete this report
      await supabase.from('reports').delete().eq('id', reportId);
    }
    
    return { success: true };
  },

  // Cache helper to populate current user's upvoted targets Set
  syncUserVotesCache: async () => {
    const currUser = await db.getCurrentUser();
    if (!currUser || !currUser.id) return;
    const votes = await db.getUserVotes(currUser.id);
    dbCache.votes.clear();
    votes.forEach(v => dbCache.votes.add(v.target_id));
  },

  // --- CHAT OPERATIONS ---

  // Fetch last N chat messages (paginated, oldest-first for display)
  getChatMessages: async (limit = 50, beforeId = null) => {
    let query = supabase
      .from('chat_messages')
      .select('id, user_id, username, content, reply_to, created_at')
      .order('created_at', { ascending: false })
      .limit(limit);




    if (beforeId) {
      // For pagination: fetch messages older than a cursor message's timestamp
      const { data: cursor } = await supabase
        .from('chat_messages')
        .select('created_at')
        .eq('id', beforeId)
        .maybeSingle();
      if (cursor) {
        query = query.lt('created_at', cursor.created_at);
      }
    }

    const { data, error } = await query;
    if (error || !data) return [];
    // Reverse so oldest is at top (chat display order)
    const userIds = [...new Set(data.map(m => m.user_id).filter(Boolean))];
    let userColors = {};
    if (userIds.length > 0) {
      const { data: users } = await supabase.from('users').select('id, avatar_color').in('id', userIds);
      if (users) {
        users.forEach(u => { userColors[u.id] = u.avatar_color || '#22C55E'; });
      }
    }

    const mapped = data.reverse().map(m => ({
      id: m.id,
      userId: m.user_id,
      username: m.username,
      content: m.content,
      createdAt: m.created_at,
      avatarColor: userColors[m.user_id] || '#22C55E',
      replyTo: m.reply_to || null
    }));

    // If reply_to column doesn't exist, all replyTo will be null — skip batch resolve
    const hasReplyColumn = mapped.some(m => m.replyTo);
    if (hasReplyColumn) {
      const replyIds = mapped.filter(m => m.replyTo).map(m => m.replyTo);
      if (replyIds.length > 0) {
        const { data: replies } = await supabase
          .from('chat_messages')
          .select('id, username, content')
          .in('id', replyIds);
        if (replies) {
          const replyMap = {};
          replies.forEach(r => { replyMap[r.id] = { username: r.username, content: r.content }; });
          mapped.forEach(m => {
            if (m.replyTo && replyMap[m.replyTo]) {
              m.replyUsername = replyMap[m.replyTo].username;
              m.replyContent = replyMap[m.replyTo].content;
            }
          });
        }
      }
    }

    if (!beforeId) {
      const toCache = mapped.slice(-50);
      cacheWrite(CACHE_KEYS.chat, toCache);
      cacheWrite(CACHE_KEYS.chatTime, Date.now());
    }

    return mapped;
  },

  // Fetch new messages after a specific timestamp (for polling)
  getNewChatMessages: async (afterTimestamp) => {
    const { data, error } = await supabase
      .from('chat_messages')
      .select('id, user_id, username, content, reply_to, created_at')
      .gt('created_at', afterTimestamp)
      .order('created_at', { ascending: false })
      .limit(50); // Get at most 50 new messages at once

    if (error || !data) return [];
    const userIds = [...new Set(data.map(m => m.user_id).filter(Boolean))];
    let userColors = {};
    if (userIds.length > 0) {
      const { data: users } = await supabase.from('users').select('id, avatar_color').in('id', userIds);
      if (users) {
        users.forEach(u => { userColors[u.id] = u.avatar_color || '#22C55E'; });
      }
    }
    const mapped = data.reverse().map(m => ({
      id: m.id,
      userId: m.user_id,
      username: m.username,
      content: m.content,
      createdAt: m.created_at,
      avatarColor: userColors[m.user_id] || '#22C55E',
      replyTo: m.reply_to || null
    }));
    // Only resolve reply previews if the column exists
    const hasReplyColumn = mapped.some(m => m.replyTo);
    if (hasReplyColumn) {
      const replyIds = mapped.filter(m => m.replyTo).map(m => m.replyTo);
      if (replyIds.length > 0) {
        const { data: replies } = await supabase
          .from('chat_messages')
          .select('id, username, content')
          .in('id', replyIds);
        if (replies) {
          const replyMap = {};
          replies.forEach(r => { replyMap[r.id] = { username: r.username, content: r.content }; });
          mapped.forEach(m => {
            if (m.replyTo && replyMap[m.replyTo]) {
              m.replyUsername = replyMap[m.replyTo].username;
              m.replyContent = replyMap[m.replyTo].content;
            }
          });
        }
      }
    }
    return mapped;
  },

  // Send a chat message — optimistic: insert locally, then persist
  sendChatMessage: async (content, replyToId) => {
    let currUser = await db.getCurrentUser();
    if (!currUser) return { success: false, message: 'Not logged in' };

    const trimmed = content.trim();
    if (!trimmed) return { success: false, message: 'Message is empty' };
    if (trimmed.length > 500) return { success: false, message: 'Message too long (max 500 chars)' };

    let safeUserId = currUser.id || null;
    if (safeUserId) {
      const { data: userCheck } = await supabase
        .from('users')
        .select('id')
        .eq('id', safeUserId)
        .maybeSingle();

      if (!userCheck) {
        localStorage.removeItem('aa_current_user');
        dbCache.currentUser = null;
        currUser = await db.initCurrentUser();
        safeUserId = currUser?.id || null;
      }
    }

    const insertPayload = {
      user_id: safeUserId,
      username: currUser.username || 'Anonymous',
      content: trimmed
    };
    if (replyToId) insertPayload.reply_to = replyToId;

    const { data, error } = await supabase.from('chat_messages').insert([insertPayload])
      .select('id, user_id, username, content, reply_to, created_at').maybeSingle();

    if (error) return { success: false, message: error.message };
    if (!data) return { success: false, message: 'Message sent but no confirmation received.' };
    return {
      success: true,
      message: {
        id: data.id,
        userId: data.user_id,
        username: data.username,
        content: data.content,
        createdAt: data.created_at,
        avatarColor: currUser.avatarColor || '#22C55E',
        replyTo: replyToId || null
      }
    };
  },

  editChatMessage: async (id, newContent) => {
    const trimmed = newContent.trim();
    if (!trimmed) return { success: false, message: 'Message is empty' };
    if (trimmed.length > 500) return { success: false, message: 'Message too long' };

    const { error } = await supabase
      .from('chat_messages')
      .update({ content: trimmed })
      .eq('id', id);

    if (error) return { success: false, message: error.message };
    return { success: true };
  },

  deleteChatMessage: async (id) => {
    const { error } = await supabase
      .from('chat_messages')
      .delete()
      .eq('id', id);

    if (error) return { success: false, message: error.message };
    return { success: true };
  },

  // --- USER BIO / AVATAR ---

  updateProfile: async ({ bio, avatarColor, telegram }) => {
    const currUser = await db.getCurrentUser();
    if (!currUser || !currUser.id) return { success: false, message: 'Not logged in' };

    const updates = {};
    if (bio !== undefined) updates.bio = bio.trim();
    if (avatarColor !== undefined) updates.avatar_color = avatarColor;
    if (telegram !== undefined) updates.telegram = telegram.replace('@', '').trim().toLowerCase();

    const { error } = await supabase.from('users').update(updates).eq('id', currUser.id);
    if (error) return { success: false, message: error.message };

    if (bio !== undefined) currUser.bio = bio.trim();
    if (avatarColor !== undefined) currUser.avatarColor = avatarColor;
    if (telegram !== undefined) currUser.telegram = telegram.replace('@', '').trim().toLowerCase();
    localStorage.setItem('aa_current_user', JSON.stringify(currUser));

    return { success: true };
  },

  // --- TELEGRAM RECOVERY ---

  recoverByTelegram: async (telegramUsername) => {
    const tg = telegramUsername.replace('@', '').trim().toLowerCase();
    const { data, error } = await supabase
      .from('users')
      .select('*')
      .ilike('telegram', tg)
      .limit(1)
      .maybeSingle();

    if (error || !data) return { recovered: false };

    const recovered = {
      id: data.id,
      tempId: data.temp_id,
      username: data.username,
      reputation: data.reputation,
      questionsAsked: data.questions_asked,
      answersGiven: data.answers_given,
      emailLinked: data.email_linked,
      email: data.email || '',
      isAdmin: data.is_admin,
      bio: data.bio || '',
      avatarColor: data.avatar_color || '#22C55E',
      telegram: data.telegram || '',
      createdAt: data.created_at,
    };

    localStorage.setItem('aa_current_user', JSON.stringify(recovered));
    dbCache.currentUser = recovered;

    return { recovered: true, user: recovered };
  },

  // --- EVENTS ---

  getEvents: async () => {
    const { data, error } = await supabase
      .from('events')
      .select('*, author:users(username, avatar_color, bio)')
      .order('event_date', { ascending: true });

    if (error || !data) return [];
    const mapped = data.map(e => ({
      id: e.id,
      userId: e.user_id,
      title: e.title,
      description: e.description,
      location: e.location,
      eventDate: e.event_date,
      category: e.category,
      createdAt: e.created_at,
      authorName: e.author?.username || 'Anonymous',
      authorAvatarColor: e.author?.avatar_color || '#22C55E'
    }));

    cacheWrite(CACHE_KEYS.events, mapped);
    cacheWrite(CACHE_KEYS.eventsTime, Date.now());

    return mapped;
  },

  createEvent: async ({ title, description, location, eventDate, category }) => {
    const currUser = await db.getCurrentUser();
    if (!currUser || !currUser.id) return { success: false, message: 'Not logged in' };

    const { data, error } = await supabase.from('events').insert([{
      user_id: currUser.id,
      title: title.trim(),
      description: description.trim(),
      location: location.trim(),
      event_date: eventDate,
      category,
    }]).select().single();

    if (error) return { success: false, message: error.message };
    if (data) {
      localStorage.removeItem(CACHE_KEYS.events);
      localStorage.removeItem(CACHE_KEYS.eventsTime);
    }
    return { success: true, event: data };
  },

  deleteEvent: async (eventId) => {
    const currUser = await db.getCurrentUser();
    if (!currUser || !currUser.id) return { success: false, message: 'Not logged in' };

    const { error } = await supabase.from('events').delete().eq('id', eventId).eq('user_id', currUser.id);
    if (error) return { success: false, message: error.message };
    localStorage.removeItem(CACHE_KEYS.events);
    localStorage.removeItem(CACHE_KEYS.eventsTime);
    return { success: true };
  },

  // ─── ANALYTICS ────────────────────────────────────────────────────────────

  trackEvent: async (event, metadata = {}) => {
    try {
      const currUser = await db.getCurrentUser();
      await supabase.from('analytics_events').insert({
        user_id: currUser?.id || null,
        event,
        metadata,
      });
    } catch (_) {}
  },
};

