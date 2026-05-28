import React, { useState, useEffect, useRef, useCallback, memo } from 'react';
import { ArrowLeft, Send, Users, Loader2, ChevronUp, AlertCircle, MoreVertical, X, Trash2, Edit2 } from 'lucide-react';
import { db, getCachedChat } from '../db/db';

// ─────────────────────────────────────────────────────────────
// HELPERS
// ─────────────────────────────────────────────────────────────
const formatTime = (dateStr) => {
  const d = new Date(dateStr);
  const h = d.getHours();
  const m = d.getMinutes();
  const ampm = h >= 12 ? 'PM' : 'AM';
  const h12 = h % 12 || 12;
  return `${h12}:${String(m).padStart(2, '0')} ${ampm}`;
};

const formatDate = (dateStr) => {
  const d = new Date(dateStr);
  const now = new Date();
  const isToday = d.toDateString() === now.toDateString();
  const yest = new Date(now);
  yest.setDate(yest.getDate() - 1);
  const isYest = d.toDateString() === yest.toDateString();
  if (isToday) return 'Today';
  if (isYest) return 'Yesterday';
  return d.toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
};

// Group messages by date for visual separators
const groupByDate = (messages) => {
  const groups = [];
  let lastDate = null;
  messages.forEach((m) => {
    const date = new Date(m.createdAt).toDateString();
    if (date !== lastDate) {
      groups.push({ type: 'separator', date: m.createdAt, key: `sep-${m.id}` });
      lastDate = date;
    }
    groups.push({ type: 'message', ...m, key: m.id });
  });
  return groups;
};

// ─────────────────────────────────────────────────────────────
// SINGLE MESSAGE BUBBLE
// ─────────────────────────────────────────────────────────────

const hexToRgb = (hex) => {
  if (!hex || hex[0] !== '#') return { r: 34, g: 197, b: 94 };
  return {
    r: parseInt(hex.slice(1,3), 16),
    g: parseInt(hex.slice(3,5), 16),
    b: parseInt(hex.slice(5,7), 16)
  };
};

const MessageBubble = memo(({ msg, isOwn, onAvatarClick, onOptionsClick, onReply }) => {
  const color = msg.avatarColor || '#22C55E';
  const rgb = hexToRgb(color);

  const replyPreview = msg.replyUsername && msg.replyContent && (
    <div className={`mb-1.5 pl-2 border-l-2 ${isOwn ? 'border-white/40' : 'border-brand-muted/30'}`}>
      <p className={`text-[9px] font-extrabold ${isOwn ? 'text-white/70' : 'text-brand-muted'} truncate`}>{msg.replyUsername}</p>
      <p className={`text-[10px] ${isOwn ? 'text-white/60' : 'text-brand-secondary/70'} leading-snug line-clamp-1`}>{msg.replyContent}</p>
    </div>
  );

  if (isOwn) {
    return (
      <div className="flex flex-col items-end gap-0.5 mb-2 pl-10 group">
        <div className="flex items-center gap-1">
          {!msg._pending && (
            <>
              <button
                onClick={() => onReply(msg)}
                className="p-1 rounded-full text-brand-muted hover:bg-brand-surface opacity-0 group-hover:opacity-100 transition-opacity"
                title="Reply"
              >
                <svg className="w-3.5 h-3.5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}><path strokeLinecap="round" strokeLinejoin="round" d="M3 10h10a8 8 0 018 8v2M3 10l6 6m-6-6l6-6" /></svg>
              </button>
              <button 
                onClick={() => onOptionsClick(msg)}
                className="p-1 rounded-full text-brand-muted hover:bg-brand-surface opacity-0 group-hover:opacity-100 transition-opacity"
              >
                <MoreVertical className="w-3.5 h-3.5" />
              </button>
            </>
          )}
          <div className="text-white px-3.5 py-2 rounded-[18px] rounded-tr-sm max-w-full shadow-sm"
            style={{ backgroundColor: color }}>
            {replyPreview}
            <p className="text-[13px] leading-snug break-words whitespace-pre-wrap">{msg.content}</p>
          </div>
        </div>
        <span className="text-[9px] text-brand-muted pr-1">
          {msg._edited ? 'edited · ' : ''}{formatTime(msg.createdAt)}
        </span>
      </div>
    );
  }

  return (
    <div className="flex items-end gap-2 mb-2 pr-10 group">
      <button 
        onClick={() => onAvatarClick(msg.userId, msg.username, msg.avatarColor)}
        className="w-7 h-7 rounded-full border-2 border-white flex items-center justify-center text-[10px] font-extrabold text-white flex-shrink-0 shadow-sm active:scale-95 transition-transform"
        style={{ backgroundColor: msg.avatarColor || '#22C55E' }}
      >
        {(msg.username || '??').substring(0, 2).toUpperCase()}
      </button>
      <div className="flex flex-col items-start gap-0.5 min-w-0">
        <button 
          onClick={() => onAvatarClick(msg.userId, msg.username)}
          className="text-[9px] font-extrabold text-brand-secondary pl-1 truncate max-w-[160px] active:opacity-70"
        >
          {msg.username}
        </button>
        <div className="flex items-start gap-1">
          <div className="px-3.5 py-2 rounded-[18px] rounded-tl-sm shadow-sm max-w-full"
            style={{ backgroundColor: `rgba(${rgb.r},${rgb.g},${rgb.b},0.08)`, borderLeft: `3px solid ${color}` }}>
            {replyPreview}
            <p className="text-[13px] text-brand-primary leading-snug break-words whitespace-pre-wrap">{msg.content}</p>
          </div>
          <div className="flex flex-col gap-1 pt-1 opacity-0 group-hover:opacity-100 transition-opacity">
            <button
              onClick={() => onReply(msg)}
              className="p-1 rounded-full text-brand-muted hover:bg-brand-surface"
              title="Reply"
            >
              <svg className="w-3.5 h-3.5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}><path strokeLinecap="round" strokeLinejoin="round" d="M3 10h10a8 8 0 018 8v2M3 10l6 6m-6-6l6-6" /></svg>
            </button>
            <button
              onClick={() => onOptionsClick(msg)}
              className="p-1 rounded-full text-brand-muted hover:bg-brand-surface"
            >
              <MoreVertical className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>
        <span className="text-[9px] text-brand-muted pl-1">
          {msg._edited ? 'edited · ' : ''}{formatTime(msg.createdAt)}
        </span>
      </div>
    </div>
  );
});
MessageBubble.displayName = 'MessageBubble';

// ─────────────────────────────────────────────────────────────
// DATE SEPARATOR
// ─────────────────────────────────────────────────────────────
const DateSeparator = ({ date }) => (
  <div className="flex items-center gap-2 my-3 px-2">
    <div className="flex-1 h-px bg-brand-surface" />
    <span className="text-[9px] font-extrabold text-brand-muted uppercase tracking-wider px-2">
      {formatDate(date)}
    </span>
    <div className="flex-1 h-px bg-brand-surface" />
  </div>
);

// ─────────────────────────────────────────────────────────────
// MAIN CHAT PAGE
// ─────────────────────────────────────────────────────────────
const MESSAGES_PER_PAGE = 50;

export const Chat = ({ onNavigate, onShowToast }) => {
  const [messages, setMessages]   = useState(() => getCachedChat()); // Seed from cache instantly
  const [input, setInput]         = useState('');
  const [sending, setSending]     = useState(false);
  const [loading, setLoading]     = useState(() => getCachedChat().length === 0); // Only show spinner on first-ever launch
  const [loadingMore, setLoadingMore] = useState(false);
  const [hasMore, setHasMore]     = useState(true);
  const [currentUser, setCurrentUser] = useState(null);
  const [onlineCount] = useState(() => Math.floor(Math.random() * 40) + 10); // mock

  // Modals state
  const [viewProfile, setViewProfile] = useState(null); // { id, username }
  const [actionMenuMsg, setActionMenuMsg] = useState(null); // msg object
  const [editingMsg, setEditingMsg] = useState(null); // msg object
  const [replyToMsg, setReplyToMsg] = useState(null); // msg object

  const bottomRef   = useRef(null);
  const listRef     = useRef(null);
  const oldestIdRef = useRef(null);
  const inputRef    = useRef(null);

  // Pull-to-refresh
  const [pullDistance, setPullDistance] = useState(0);
  const pullStartY = useRef(0);
  const isPulling = useRef(false);
  const MAX_PULL = 80;
  const THRESHOLD = 60;

  const handleTouchStart = (e) => {
    if (listRef.current && listRef.current.scrollTop <= 0) {
      pullStartY.current = e.touches[0].clientY;
      isPulling.current = true;
    }
  };

  const handleTouchMove = (e) => {
    if (!isPulling.current) return;
    const dy = e.touches[0].clientY - pullStartY.current;
    if (dy > 0) {
      setPullDistance(Math.min(dy * 0.5, MAX_PULL));
    }
  };

  const handleTouchEnd = () => {
    if (!isPulling.current) return;
    isPulling.current = false;
    if (pullDistance >= THRESHOLD) {
      setMessages([]);
      setHasMore(true);
      setLoading(true);
      oldestIdRef.current = null;
      const timeout = setTimeout(async () => {
        try {
          const user = await db.getCurrentUser();
          setCurrentUser(user);
          const fresh = await db.getChatMessages(MESSAGES_PER_PAGE);
          setMessages(fresh);
          setHasMore(fresh.length >= MESSAGES_PER_PAGE);
          if (fresh.length > 0) {
            oldestIdRef.current = fresh[0].id;
          }
          setTimeout(() => bottomRef.current?.scrollIntoView({ behavior: 'instant' }), 60);
        } catch (_) {}
        setLoading(false);
      }, 100);
    }
    setPullDistance(0);
  };

  // ── Initial load & Polling ────────────────────────────────
  useEffect(() => {
    let intervalId;
    let isComponentMounted = true;
    let latestTimestamp = null;

    const init = async () => {
      try {
        const user = await db.getCurrentUser();
        if (!isComponentMounted) return;
        setCurrentUser(user);

        // If we have cached messages, show them immediately and scroll to bottom
        const cached = getCachedChat();
        if (cached.length > 0) {
          setMessages(cached);
          setLoading(false);
          latestTimestamp = cached[cached.length - 1].createdAt;
          oldestIdRef.current = cached[0].id;
          setHasMore(true); // Assume there could be more until proven otherwise
          setTimeout(() => bottomRef.current?.scrollIntoView({ behavior: 'instant' }), 60);
        }

        // Always fetch fresh from network (to get messages sent while offline)
        const initial = await db.getChatMessages(MESSAGES_PER_PAGE);
        if (!isComponentMounted) return;

        if (initial.length > 0) {
          // Merge: keep any pending optimistic messages, add fresh server data
          setMessages(prev => {
            const pending = prev.filter(m => m._pending);
            const merged = [...initial, ...pending];
            return merged;
          });
          oldestIdRef.current = initial[0].id;
          latestTimestamp = initial[initial.length - 1].createdAt;
          setHasMore(initial.length === MESSAGES_PER_PAGE);
        } else if (cached.length === 0) {
          setHasMore(false);
        }
        setLoading(false);

        if (cached.length === 0) {
          setTimeout(() => bottomRef.current?.scrollIntoView({ behavior: 'instant' }), 60);
        }

        // Start polling for new messages every 4 seconds
        intervalId = setInterval(async () => {
           if (!latestTimestamp) return;

           try {
               const newMsgs = await db.getNewChatMessages(latestTimestamp);
               if (newMsgs && newMsgs.length > 0 && isComponentMounted) {
                   latestTimestamp = newMsgs[newMsgs.length - 1].createdAt;
                   setMessages((prev) => {
                       const merged = [...prev];
                       newMsgs.forEach(nm => {
                           if (!merged.some(m => m.id === nm.id)) merged.push(nm);
                       });
                       // Update chat cache with latest 50
                       const toCache = merged.filter(m => !m._pending).slice(-50);
                       try { localStorage.setItem('aa_cache_chat', JSON.stringify(toCache)); } catch(_) {}
                       return merged;
                   });

                   const list = listRef.current;
                   if (list) {
                       const nearBottom = list.scrollHeight - list.scrollTop - list.clientHeight < 120;
                       if (nearBottom) {
                           setTimeout(() => bottomRef.current?.scrollIntoView({ behavior: 'smooth' }), 50);
                       }
                   }
               }
           } catch (pollErr) {
               console.error("Polling error:", pollErr);
           }
        }, 4000);

      } catch (e) {
        if (!isComponentMounted) return;
        setLoading(false);
        const msg = e?.message || String(e);
        if (msg.includes('relation') || msg.includes('does not exist') || msg.includes('404')) {
          onShowToast('Chat table not set up yet — run the migration SQL in Supabase.', true);
        } else {
          onShowToast('Failed to load chat. Check connection.', true);
        }
      }
    };

    init();
    return () => {
        isComponentMounted = false;
        if (intervalId) clearInterval(intervalId);
    };
  }, []);

  // ── Load older messages ───────────────────────────────────
  const loadMore = useCallback(async () => {
    if (loadingMore || !hasMore || !oldestIdRef.current) return;
    setLoadingMore(true);

    const list = listRef.current;
    const prevScrollHeight = list?.scrollHeight || 0;

    const older = await db.getChatMessages(MESSAGES_PER_PAGE, oldestIdRef.current);
    if (older.length > 0) {
      oldestIdRef.current = older[0].id;
      setMessages((prev) => [...older, ...prev]);
      setHasMore(older.length === MESSAGES_PER_PAGE);

      // Restore scroll position so view doesn't jump to top
      requestAnimationFrame(() => {
        if (list) {
          list.scrollTop = list.scrollHeight - prevScrollHeight;
        }
      });
    } else {
      setHasMore(false);
    }
    setLoadingMore(false);
  }, [loadingMore, hasMore]);

  // ── Send & Edit ──────────────────────────────────────────
  const handleSend = useCallback(async () => {
    const text = input.trim();
    if (!text || sending) return;

    if (editingMsg) {
      setSending(true);
      const res = await db.editChatMessage(editingMsg.id, text);
      if (res.success) {
        setMessages(prev => prev.map(m => m.id === editingMsg.id ? { ...m, content: text, _edited: true } : m));
        setEditingMsg(null);
        setInput('');
        onShowToast("Message updated");
      } else {
        onShowToast(res.message || "Failed to edit message", true);
      }
      setSending(false);
      return;
    }

    const replyingToId = replyToMsg?.id || null;

    // Optimistic UI — append immediately with a temp id
    const tempId = `tmp-${Date.now()}`;
    const optimistic = {
      id: tempId,
      userId: currentUser?.id,
      username: currentUser?.username || 'You',
      content: text,
      createdAt: new Date().toISOString(),
      avatarColor: currentUser?.avatarColor || '#22C55E',
      _pending: true,
      replyTo: replyingToId,
      replyUsername: replyToMsg?.username || null,
      replyContent: replyToMsg?.content || null,
    };
    setMessages((prev) => [...prev, optimistic]);
    setInput('');
    setReplyToMsg(null);
    setSending(true);
    setTimeout(() => bottomRef.current?.scrollIntoView({ behavior: 'smooth' }), 40);

    const res = await db.sendChatMessage(text, replyingToId);
    setSending(false);

    if (res.success) {
      db.trackEvent('chat_message', { charCount: text.length });
      setMessages((prev) =>
        prev.map((m) => (m.id === tempId ? { ...res.message, replyUsername: m.replyUsername, replyContent: m.replyContent } : m))
      );
    } else {
      // Rollback optimistic insert
      setMessages((prev) => prev.filter((m) => m.id !== tempId));
      setInput(text); // Restore input
      onShowToast(res.message || 'Failed to send. Try again.', true);
    }
  }, [input, sending, currentUser, editingMsg]);

  // ── Delete ───────────────────────────────────────────────
  const handleDelete = async (msgId) => {
    setActionMenuMsg(null);
    if (!confirm("Are you sure you want to delete this message?")) return;
    
    // Optimistic delete
    setMessages(prev => prev.filter(m => m.id !== msgId));
    const res = await db.deleteChatMessage(msgId);
    if (!res.success) {
      onShowToast(res.message || "Failed to delete message", true);
      // We don't rollback delete optimistically to avoid jumpy UI, 
      // but it will reappear on next poll if it failed.
    } else {
      onShowToast("Message deleted");
    }
  };

  const handleKeyDown = (e) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      handleSend();
    }
  };

  // ── Render items ──────────────────────────────────────────
  const grouped = groupByDate(messages);
  const charCount = input.length;
  const isOverLimit = charCount > 500;

  return (
    <div className="flex flex-col h-full bg-white relative">

      {/* 1. HEADER */}
      <div className="px-4 pt-4 pb-3 flex items-center justify-between border-b border-brand-surface shrink-0 bg-white">
        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={() => onNavigate('feed')}
            className="p-2 -ml-2 rounded-full hover:bg-brand-surface text-brand-secondary transition-all active:scale-90"
          >
            <ArrowLeft className="w-5 h-5" />
          </button>
          <div>
            <div className="flex items-center gap-1.5">
              <h1 className="text-sm font-extrabold text-brand-primary leading-none">General Addis</h1>
              <span className="text-base leading-none">🦁</span>
            </div>
            <div className="flex items-center gap-1 mt-0.5">
              <span className="w-1.5 h-1.5 rounded-full bg-accent-green animate-pulse" />
              <span className="text-[9px] font-bold text-brand-muted">{onlineCount} online · public room</span>
            </div>
          </div>
        </div>
        <div className="p-2 rounded-full bg-brand-surface/60 text-brand-secondary">
          <Users className="w-4 h-4" />
        </div>
      </div>

      {/* 2. MESSAGES LIST */}
      <div
        ref={listRef}
        onTouchStart={handleTouchStart}
        onTouchMove={handleTouchMove}
        onTouchEnd={handleTouchEnd}
        className="flex-grow overflow-y-auto no-scrollbar px-3 pt-2 pb-2 bg-brand-surface/10 space-y-0"
      >
        {pullDistance > 0 && (
          <div
            className="flex items-center justify-center transition-all"
            style={{ height: pullDistance, opacity: pullDistance / THRESHOLD }}
          >
            <span className={`inline-block w-6 h-6 rounded-full border-2 ${pullDistance >= THRESHOLD ? 'border-accent-green' : 'border-brand-muted'} border-t-transparent animate-spin`} />
          </div>
        )}
        {/* Load More button */}
        {hasMore && !loading && (
          <div className="flex justify-center pt-1 pb-2">
            <button
              type="button"
              onClick={loadMore}
              disabled={loadingMore}
              className="flex items-center gap-1.5 text-[10px] font-extrabold text-brand-muted bg-white border border-brand-surface px-3 py-1.5 rounded-full active:scale-95 transition-all shadow-sm"
            >
              {loadingMore
                ? <Loader2 className="w-3 h-3 animate-spin" />
                : <ChevronUp className="w-3 h-3" />
              }
              {loadingMore ? 'Loading…' : 'Load older messages'}
            </button>
          </div>
        )}

        {/* Loading skeleton */}
        {loading && (
          <div className="flex flex-col gap-3 pt-4">
            {[1, 2, 3, 4].map((i) => (
              <div key={i} className={`flex items-end gap-2 ${i % 2 === 0 ? 'flex-row-reverse pr-4' : 'pl-0'}`}>
                {i % 2 !== 0 && <div className="w-7 h-7 rounded-full animate-shimmer flex-shrink-0" />}
                <div className={`h-9 rounded-2xl animate-shimmer ${i % 2 === 0 ? 'w-36' : 'w-44'}`} />
              </div>
            ))}
          </div>
        )}

        {/* Empty state */}
        {!loading && messages.length === 0 && (
          <div className="flex flex-col items-center justify-center h-full gap-3 text-center px-6 py-12">
            <span className="text-4xl">💬</span>
            <h3 className="font-extrabold text-brand-primary text-sm">No messages yet</h3>
            <p className="text-[11px] text-brand-muted leading-relaxed">Be the first to say something in the General Addis room!</p>
          </div>
        )}

        {/* Messages */}
        {!loading && grouped.map((item) =>
          item.type === 'separator' ? (
            <DateSeparator key={item.key} date={item.date} />
          ) : (
            <MessageBubble
              key={item.key}
              msg={item}
              isOwn={item.userId === currentUser?.id || item._pending}
              onAvatarClick={(id, name, color) => setViewProfile({ id, username: name, avatarColor: color })}
              onOptionsClick={(msg) => setActionMenuMsg(msg)}
              onReply={(msg) => { if (msg.id !== replyToMsg?.id) setReplyToMsg(msg); inputRef.current?.focus(); }}
            />
          )
        )}

        {/* Scroll anchor */}
        <div ref={bottomRef} className="h-1" />
      </div>

      {/* 3. INPUT BAR */}
      <div className="shrink-0 border-t border-brand-surface bg-white px-3 pt-2.5 pb-3 relative">
        {/* Reply Context Bar */}
        {replyToMsg && !editingMsg && (
          <div className="absolute left-0 right-0 -top-10 h-10 bg-accent-green/5 backdrop-blur-sm border-t border-b border-accent-green/20 flex items-center justify-between px-4">
            <span className="text-[11px] font-bold text-accent-green flex items-center gap-1 truncate min-w-0">
              <svg className="w-3.5 h-3.5 shrink-0" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}><path strokeLinecap="round" strokeLinejoin="round" d="M3 10h10a8 8 0 018 8v2M3 10l6 6m-6-6l6-6" /></svg>
              Replying to <span className="truncate font-extrabold">{replyToMsg.username}</span>
            </span>
            <button onClick={() => setReplyToMsg(null)} className="p-1 text-brand-muted hover:text-accent-green shrink-0">
              <X className="w-4 h-4" />
            </button>
          </div>
        )}
        {/* Edit Context Bar */}
        {editingMsg && (
          <div className="absolute left-0 right-0 -top-10 h-10 bg-brand-surface/90 backdrop-blur-sm border-t border-b border-brand-surface flex items-center justify-between px-4">
            <span className="text-[11px] font-bold text-accent-green flex items-center gap-1">
              <Edit2 className="w-3 h-3" /> Editing message
            </span>
            <button onClick={() => { setEditingMsg(null); setInput(''); }} className="p-1 text-brand-muted hover:text-brand-primary">
              <X className="w-4 h-4" />
            </button>
          </div>
        )}

        {/* Char limit warning */}
        {charCount > 440 && (
          <div className={`flex items-center gap-1 mb-1.5 px-1 ${isOverLimit ? 'text-red-500' : 'text-amber-500'}`}>
            <AlertCircle className="w-3 h-3" />
            <span className="text-[9px] font-extrabold">{500 - charCount} characters remaining</span>
          </div>
        )}
        <div className="flex items-end gap-2">
          <textarea
            ref={inputRef}
            value={input}
            onChange={(e) => setInput(e.target.value)}
            onKeyDown={handleKeyDown}
            placeholder={editingMsg ? "Edit your message..." : "Message General Addis…"}
            rows={1}
            maxLength={520}
            className={`flex-1 resize-none bg-brand-surface/70 text-brand-primary placeholder-brand-muted/60 text-sm rounded-2xl px-4 py-2.5 border outline-none transition-all leading-snug max-h-28 no-scrollbar ${
              editingMsg ? 'border-accent-green ring-1 ring-accent-green' : 'border-brand-surface focus:border-accent-green focus:ring-1 focus:ring-accent-green'
            }`}
            style={{ fieldSizing: 'content' }}
          />
          <button
            type="button"
            onClick={handleSend}
            disabled={!input.trim() || sending || isOverLimit}
            className={`w-10 h-10 rounded-full flex items-center justify-center flex-shrink-0 transition-all duration-150 ${
              input.trim() && !sending && !isOverLimit
                ? 'bg-accent-green text-white active:scale-90 shadow-md shadow-accent-green/30'
                : 'bg-brand-surface text-brand-muted'
            }`}
          >
            {sending
              ? <Loader2 className="w-4 h-4 animate-spin" />
              : <Send className="w-4 h-4" />
            }
          </button>
        </div>
        <p className="text-center text-[9px] text-brand-muted/50 font-semibold mt-2">
          Public room · Clears previous day at midnight
        </p>
      </div>

      {/* 4. PROFILE MODAL */}
      {viewProfile && (
        <div className="absolute inset-0 z-50 bg-black/40 backdrop-blur-sm flex items-end justify-center animate-fade-in sm:items-center">
          <div className="bg-white w-full sm:w-80 rounded-t-3xl sm:rounded-3xl p-6 pb-safe shadow-2xl animate-slide-up">
            <div className="flex justify-between items-start mb-6">
              <div className="w-16 h-16 rounded-full border-2 border-brand-surface flex items-center justify-center text-xl font-extrabold text-white shadow-sm"
                style={{ backgroundColor: viewProfile.avatarColor || '#22C55E' }}>
                {(viewProfile.username || '??').substring(0, 2).toUpperCase()}
              </div>
              <button onClick={() => setViewProfile(null)} className="p-2 bg-brand-surface/50 rounded-full text-brand-muted hover:text-brand-primary active:scale-90 transition-all">
                <X className="w-5 h-5" />
              </button>
            </div>
            
            <h2 className="text-2xl font-extrabold text-brand-primary mb-1">{viewProfile.username}</h2>
            <div className="flex items-center gap-1.5 mb-6">
              <span className="w-2 h-2 rounded-full bg-accent-green"></span>
              <p className="text-xs font-bold text-brand-muted uppercase tracking-wider">Active in General Addis</p>
            </div>
            
            <button 
              onClick={() => { setViewProfile(null); onShowToast(`Direct messaging coming soon!`); }}
              className="w-full bg-brand-primary text-white font-bold py-3.5 rounded-2xl active:scale-95 transition-all shadow-md flex justify-center items-center gap-2"
            >
              <Users className="w-4 h-4" />
              View Full Profile
            </button>
          </div>
        </div>
      )}

      {/* 5. ACTION MENU MODAL (Edit/Delete) */}
      {actionMenuMsg && (
        <div className="absolute inset-0 z-50 bg-black/40 backdrop-blur-sm flex items-end justify-center animate-fade-in sm:items-center" onClick={() => setActionMenuMsg(null)}>
          <div className="bg-white w-full sm:w-80 rounded-t-3xl sm:rounded-3xl p-4 pb-safe shadow-2xl animate-slide-up" onClick={e => e.stopPropagation()}>
            <div className="w-12 h-1.5 bg-brand-surface rounded-full mx-auto mb-4 sm:hidden" />
            
            <div className="space-y-2">
              <button 
                onClick={() => { 
                  setReplyToMsg(actionMenuMsg);
                  setActionMenuMsg(null);
                  inputRef.current?.focus();
                }}
                className="w-full flex items-center gap-3 p-4 rounded-2xl bg-brand-surface/30 hover:bg-brand-surface transition-colors text-brand-primary font-bold active:scale-[0.98]"
              >
                <svg className="w-5 h-5 text-accent-green" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}><path strokeLinecap="round" strokeLinejoin="round" d="M3 10h10a8 8 0 018 8v2M3 10l6 6m-6-6l6-6" /></svg>
                Reply
              </button>

              <button 
                onClick={() => { 
                  setEditingMsg(actionMenuMsg); 
                  setInput(actionMenuMsg.content); 
                  setActionMenuMsg(null); 
                  inputRef.current?.focus();
                }}
                className="w-full flex items-center gap-3 p-4 rounded-2xl bg-brand-surface/30 hover:bg-brand-surface transition-colors text-brand-primary font-bold active:scale-[0.98]"
              >
                <Edit2 className="w-5 h-5 text-accent-green" />
                Edit Message
              </button>

              <button 
                onClick={() => handleDelete(actionMenuMsg.id)}
                className="w-full flex items-center gap-3 p-4 rounded-2xl bg-red-50 hover:bg-red-100 transition-colors text-red-600 font-bold active:scale-[0.98]"
              >
                <Trash2 className="w-5 h-5" />
                Delete Message
              </button>
            </div>

            <button 
              onClick={() => setActionMenuMsg(null)}
              className="w-full mt-4 p-4 text-center font-bold text-brand-muted active:opacity-70"
            >
              Cancel
            </button>
          </div>
        </div>
      )}
    </div>
  );
};

export default Chat;
