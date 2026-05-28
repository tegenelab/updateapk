import React, { useState, useEffect, useRef, useMemo, memo, useCallback } from 'react';
import { Search, Flame, Clock, MessageSquare, ArrowUp, Share2, Plus, AlertCircle, Bell, X, Award, Check } from 'lucide-react';
import { db, getReputationLevel, getCachedFeed, isFeedCacheStale } from '../db/db';
import { CATEGORIES } from '../db/categories';
import { CategoryIcon } from '../components/CategoryIcon';

export const formatRelativeTime = (dateStr) => {
  const now = new Date();
  const date = new Date(dateStr);
  const diffMs = now - date;
  if (diffMs < 0) return 'Just now';
  const diffSec = Math.floor(diffMs / 1000);
  if (diffSec < 60) return 'Just now';
  const diffMin = Math.floor(diffSec / 60);
  if (diffMin < 60) return `${diffMin}m ago`;
  const diffHour = Math.floor(diffMin / 60);
  if (diffHour < 24) return `${diffHour}h ago`;
  const diffDay = Math.floor(diffHour / 24);
  if (diffDay === 1) return 'Yesterday';
  return `${diffDay}d ago`;
};

const getInitials = (name) => name ? name.substring(0, 2).toUpperCase() : '??';

const SkeletonCard = () => (
  <div className="w-full p-4 bg-white border border-brand-surface/70 rounded-2xl flex flex-col gap-3 shadow-sm">
    <div className="flex items-center justify-between">
      <div className="h-4 w-16 rounded-full animate-shimmer" />
      <div className="h-4 w-24 rounded-full animate-shimmer" />
    </div>
    <div className="space-y-2">
      <div className="h-5 w-full rounded-lg animate-shimmer" />
      <div className="h-3 w-3/4 rounded-lg animate-shimmer" />
    </div>
    <div className="flex items-center justify-between pt-2 border-t border-brand-surface/50">
      <div className="h-7 w-14 rounded-xl animate-shimmer" />
      <div className="flex gap-2">
        <div className="h-7 w-12 rounded-xl animate-shimmer" />
        <div className="h-7 w-7 rounded-xl animate-shimmer" />
      </div>
    </div>
  </div>
);

const QuestionCard = memo(({ q, hasVoted, onNavigate, onUpvote, onShare }) => {
  const categoryData = CATEGORIES.find(c => c.name === q.category) || {};
  const authorRepLevel = getReputationLevel(q.authorReputation);

  return (
    <div
      onClick={() => onNavigate('question-detail', { id: q.id })}
      className="w-full p-4 bg-white hover:bg-brand-card/50 border border-brand-surface/70 rounded-2xl transition-all cursor-pointer active:scale-[0.99] flex flex-col gap-2.5 group shadow-sm hover:shadow-md"
    >
      <div className="flex items-center justify-between text-xs">
        <span className={`px-2.5 py-0.5 rounded-full text-[9px] font-bold uppercase tracking-wider flex items-center gap-1 ${categoryData.bg || 'bg-brand-surface'}`}>
          <CategoryIcon name={categoryData.icon} className="w-3 h-3" />
          {q.category}
        </span>
        <div className="flex items-center gap-1.5 text-brand-muted font-medium">
          <div
            className="w-4 h-4 rounded-full flex items-center justify-center text-white text-[7px] font-extrabold flex-shrink-0"
            style={{ backgroundColor: q.authorAvatarColor || '#22C55E' }}
          >
            {getInitials(q.authorName)}
          </div>
          <span className="font-semibold text-brand-secondary text-[10px]">{q.authorName}</span>
          <span className={`inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded-full text-[7px] font-extrabold border ${authorRepLevel.bg}`}>
            {authorRepLevel.badge} {q.authorReputation}
          </span>
          <span className="w-1 h-1 rounded-full bg-brand-muted/40" />
          <span className="text-[10px]">{formatRelativeTime(q.created_at)}</span>
        </div>
      </div>

      <div className="space-y-1 min-h-0">
        <h3 className="font-bold text-sm text-brand-primary leading-snug line-clamp-2 group-hover:text-accent-green transition-colors">
          {q.title}
        </h3>
        {q.body && (
          <p className="text-brand-secondary text-[11px] leading-normal line-clamp-2">
            {q.body}
          </p>
        )}
      </div>

      <div className="flex items-center justify-between pt-2 border-t border-brand-surface/50 text-xs font-semibold text-brand-secondary">
        <button
          onClick={(e) => onUpvote(e, q.id)}
          className={`flex items-center gap-1 py-1.5 px-3 rounded-xl transition-all active:scale-90 ${
            hasVoted
              ? 'bg-accent-green/10 text-accent-green'
              : 'bg-brand-surface/60 hover:bg-brand-surface text-brand-secondary'
          }`}
        >
          <ArrowUp className="w-3.5 h-3.5" />
          <span>{q.upvotes_count || 0}</span>
        </button>

        <div className="flex items-center gap-2">
          <div className="flex items-center gap-1 py-1.5 px-2.5 rounded-xl bg-brand-surface/60 text-brand-secondary">
            <MessageSquare className="w-3.5 h-3.5 text-brand-muted" />
            <span>{q.answersCount || 0}</span>
          </div>
          <button
            onClick={(e) => onShare(e, q)}
            className="p-1.5 rounded-xl bg-brand-surface/60 hover:bg-brand-surface active:scale-90 transition-all text-brand-muted"
          >
            <Share2 className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>
    </div>
  );
});

QuestionCard.displayName = 'QuestionCard';

const VirtualizedQuestionRow = memo(({ index, data }) => {
  const { paginatedQuestions, onNavigate, handleUpvote, handleShare } = data;
  const q = paginatedQuestions[index];
  if (!q) return null;
  const hasVoted = db.hasVotedQuestion(q.id);
  return (
    <div className="px-4 pt-2.5">
      <QuestionCard q={q} hasVoted={hasVoted} onNavigate={onNavigate} onUpvote={handleUpvote} onShare={handleShare} />
    </div>
  );
});

VirtualizedQuestionRow.displayName = 'VirtualizedQuestionRow';

const VirtualList = ({ height, itemCount, itemSize, children, onScrollEndNear }) => {
  const [scrollTop, setScrollTop] = useState(0);
  const handleScroll = (e) => {
    const target = e.currentTarget;
    setScrollTop(target.scrollTop);
    const threshold = target.scrollHeight - target.clientHeight - 100;
    if (target.scrollTop >= threshold) onScrollEndNear();
  };
  const startIndex = Math.max(0, Math.floor(scrollTop / itemSize) - 2);
  const endIndex = Math.min(itemCount - 1, Math.floor((scrollTop + height) / itemSize) + 2);
  const visibleItems = [];
  for (let i = startIndex; i <= endIndex; i++) {
    visibleItems.push(
      <div key={i} style={{ position: 'absolute', top: i * itemSize, left: 0, right: 0, height: itemSize }}>
        {children({ index: i })}
      </div>
    );
  }
  return (
    <div onScroll={handleScroll} style={{ overflowY: 'auto', height, position: 'relative', width: '100%' }} className="no-scrollbar">
      <div style={{ height: itemCount * itemSize, position: 'relative', width: '100%' }}>
        {visibleItems}
      </div>
    </div>
  );
};

export const Home = ({ onNavigate, onShowToast }) => {
  const [questions, setQuestions] = useState([]);
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedCategory, setSelectedCategory] = useState('All');
  const [filterTab, setFilterTab] = useState('latest');
  const [currentUser, setCurrentUser] = useState(null);
  const cachedFeed = getCachedFeed();
  const [isLoading, setIsLoading] = useState(cachedFeed.length === 0);
  const [visibleCount, setVisibleCount] = useState(15);
  const containerRef = useRef(null);
  const [containerHeight, setContainerHeight] = useState(480);
  const [notifications, setNotifications] = useState([]);
  const [unreadNotifCount, setUnreadNotifCount] = useState(0);
  const [showNotifDrawer, setShowNotifDrawer] = useState(false);

  const loadFeed = async (showLoading = false) => {
    try {
      const user = await db.getCurrentUser();
      setCurrentUser(user);
      if (user) await db.syncUserVotesCache();
      const [list, notifs, count] = await Promise.all([
        db.getQuestions(),
        db.getNotifications(),
        db.getUnreadNotificationsCount()
      ]);
      setQuestions(list);
      setNotifications(notifs);
      setUnreadNotifCount(count);
    } catch (e) {
      console.error("Error loading feed data:", e);
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    const cached = getCachedFeed();
    if (cached.length > 0) {
      setQuestions(cached);
      setIsLoading(false);
      if (!isFeedCacheStale()) return;
      loadFeed();
    } else {
      const schedule = window.requestIdleCallback || ((cb) => setTimeout(cb, 50));
      schedule(() => loadFeed());
    }
  }, []);

  const refreshFeed = () => loadFeed();

  useEffect(() => {
    if (!containerRef.current) return;
    const observer = new ResizeObserver((entries) => {
      for (let entry of entries) {
        setContainerHeight(entry.contentRect.height || 480);
      }
    });
    observer.observe(containerRef.current);
    return () => observer.disconnect();
  }, []);

  const handleUpvote = useCallback((e, qId) => {
    e.stopPropagation();
    db.trackEvent('upvote_question', { questionId: qId });
    setTimeout(async () => {
      const res = await db.upvoteQuestion(qId);
      if (res.success) {
        await loadFeed();
        if (res.voted) onShowToast('Question upvoted! (+5 Reputation to author)');
      }
    }, 0);
  }, [onShowToast]);

  const handleShare = useCallback((e, q) => {
    e.stopPropagation();
    setTimeout(() => {
      if (navigator.share) {
        navigator.share({
          title: q.title,
          text: `Check out this question on Ask Addis: "${q.title}"`,
          url: window.location.href,
        }).catch(console.error);
      } else {
        navigator.clipboard.writeText(`${window.location.origin}/?question=${q.id}`);
        onShowToast('Link copied to clipboard!');
      }
    }, 0);
  }, [onShowToast]);

  const handleMarkAllRead = async () => {
    await db.markNotificationsAsRead();
    await loadFeed();
    onShowToast('All notifications marked as read.');
  };

  const handleNotificationClick = async (notif) => {
    await db.markNotificationsAsRead();
    setShowNotifDrawer(false);
    await loadFeed();
    onNavigate('question-detail', { id: notif.question_id });
  };

  const sortedAndFiltered = useMemo(() => {
    return questions
      .filter(q => {
        const matchesSearch = q.title.toLowerCase().includes(searchQuery.toLowerCase()) || q.body.toLowerCase().includes(searchQuery.toLowerCase());
        const matchesCategory = selectedCategory === 'All' || q.category === selectedCategory;
        return matchesSearch && matchesCategory;
      })
      .sort((a, b) => {
        if (filterTab === 'trending') return (b.upvotes_count || 0) - (a.upvotes_count || 0);
        return new Date(b.created_at) - new Date(a.created_at);
      });
  }, [questions, searchQuery, selectedCategory, filterTab]);

  const paginatedQuestions = useMemo(() => sortedAndFiltered.slice(0, visibleCount), [sortedAndFiltered, visibleCount]);
  const hasMore = sortedAndFiltered.length > paginatedQuestions.length;

  const handleScrollEndNear = () => {
    if (hasMore) setVisibleCount(prev => prev + 15);
  };

  const renderRow = useCallback(({ index }) => (
    <VirtualizedQuestionRow index={index} data={{ paginatedQuestions, onNavigate, handleUpvote, handleShare }} />
  ), [paginatedQuestions, onNavigate, handleUpvote, handleShare]);

  return (
    <div className="flex flex-col h-full bg-white relative">
      <div className="px-4 pt-3 pb-2 flex items-center justify-between sticky top-0 bg-white z-10 safe-top border-b border-brand-surface/50">
        <div className="flex items-center gap-2">
          <div className="w-8 h-8 rounded-xl bg-gradient-to-br from-accent-green to-emerald-500 flex items-center justify-center text-white text-sm shadow-sm">
            🦁
          </div>
          <div>
            <h1 className="text-sm font-extrabold text-brand-primary tracking-tight leading-tight">
              Ask <span className="text-accent-green">Addis</span>
            </h1>
            <p className="text-[9px] text-brand-muted font-medium leading-tight">Addis Ababa Community</p>
          </div>
        </div>

        <div className="flex items-center gap-1.5">
          <button
            onClick={() => setShowNotifDrawer(true)}
            className="relative p-2 bg-brand-surface/60 hover:bg-brand-surface rounded-xl transition-all active:scale-90 text-brand-secondary"
          >
            <Bell className="w-4 h-4" />
            {unreadNotifCount > 0 && (
              <span className="absolute -top-1 -right-1 min-w-[16px] h-[16px] px-1 bg-accent-red text-white text-[8px] font-extrabold rounded-full flex items-center justify-center border-2 border-white">
                {unreadNotifCount}
              </span>
            )}
          </button>
          <button
            onClick={() => onNavigate('profile')}
            className="flex items-center gap-1.5 py-1 pl-1 pr-2.5 bg-brand-surface/60 hover:bg-brand-surface rounded-xl transition-all active:scale-95"
          >
            <div
              className="w-6 h-6 rounded-lg flex items-center justify-center text-white text-[8px] font-extrabold shadow-sm flex-shrink-0"
              style={{ backgroundColor: currentUser?.avatarColor || '#22C55E' }}
            >
              {currentUser ? currentUser.username.substring(0, 2).toUpperCase() : '?'}
            </div>
            <span className="text-[9px] font-extrabold text-brand-secondary leading-none">{currentUser ? currentUser.reputation : 0}</span>
          </button>
        </div>
      </div>

      <div className="px-4 pt-3 pb-2 space-y-2.5">
        <div className="relative">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-brand-muted/70" />
          <input
            type="text"
            placeholder="Search questions..."
            value={searchQuery}
            onChange={(e) => { setSearchQuery(e.target.value); setVisibleCount(15); }}
            className="w-full pl-9 pr-4 py-2.5 bg-brand-surface/50 placeholder-brand-muted/60 text-sm rounded-xl border border-brand-surface/70 focus:border-accent-green/30 focus:ring-1 focus:ring-accent-green/20 text-brand-primary transition-all outline-none"
          />
        </div>

        <div className="flex gap-1.5 p-1 bg-brand-surface/40 rounded-xl">
          <button
            onClick={() => { setFilterTab('latest'); setVisibleCount(15); }}
            className={`flex-1 py-2 rounded-lg text-xs font-bold transition-all flex items-center justify-center gap-1.5 ${
              filterTab === 'latest' ? 'bg-white text-brand-primary shadow-sm' : 'text-brand-muted hover:text-brand-secondary'
            }`}
          >
            <Clock className="w-3.5 h-3.5" /> Latest
          </button>
          <button
            onClick={() => { setFilterTab('trending'); setVisibleCount(15); }}
            className={`flex-1 py-2 rounded-lg text-xs font-bold transition-all flex items-center justify-center gap-1.5 ${
              filterTab === 'trending' ? 'bg-white text-brand-primary shadow-sm' : 'text-brand-muted hover:text-brand-secondary'
            }`}
          >
            <Flame className="w-3.5 h-3.5 text-accent-orange" /> Trending
          </button>
        </div>
      </div>

      <div className="border-b border-brand-surface/50 py-2 bg-white">
        <div className="flex gap-2 overflow-x-auto no-scrollbar px-4">
          <button
            onClick={() => { setSelectedCategory('All'); setVisibleCount(15); }}
            className={`flex-shrink-0 px-3.5 py-2 rounded-xl text-[10px] font-bold border transition-all ${
              selectedCategory === 'All' ? 'bg-brand-primary text-white border-brand-primary shadow-sm' : 'bg-brand-surface/50 text-brand-secondary border-brand-surface/70 hover:bg-brand-surface'
            }`}
          >
            All
          </button>
          {CATEGORIES.map((cat) => {
            const isSelected = selectedCategory === cat.name;
            return (
              <button
                key={cat.name}
                onClick={() => { setSelectedCategory(cat.name); setVisibleCount(15); }}
                className={`flex-shrink-0 px-3 py-2 rounded-xl text-[10px] font-bold border flex items-center gap-1.5 transition-all ${
                  isSelected ? `${cat.bg} border-current ring-1 ring-current shadow-sm` : 'bg-brand-surface/50 text-brand-secondary border-brand-surface/70 hover:bg-brand-surface'
                }`}
              >
                <CategoryIcon name={cat.icon} className="w-3 h-3" />
                <span>{cat.name}</span>
              </button>
            );
          })}
        </div>
      </div>

      <div ref={containerRef} className="flex-grow w-full bg-brand-surface/20 relative overflow-hidden">
        {isLoading ? (
          <div className="overflow-y-auto h-full no-scrollbar px-4 py-3 space-y-2.5">
            {Array.from({ length: 6 }).map((_, i) => <SkeletonCard key={i} />)}
          </div>
        ) : paginatedQuestions.length > 0 ? (
          <VirtualList height={containerHeight} itemCount={paginatedQuestions.length} itemSize={165} onScrollEndNear={handleScrollEndNear}>
            {renderRow}
          </VirtualList>
        ) : (
          <div className="mx-4 mt-4 flex flex-col items-center justify-center p-8 bg-white border border-brand-surface/70 rounded-2xl text-center shadow-sm">
            <div className="w-14 h-14 rounded-2xl bg-brand-surface/60 flex items-center justify-center text-brand-muted mb-3">
              <AlertCircle className="w-7 h-7" />
            </div>
            <h4 className="text-sm font-bold text-brand-primary">No questions found</h4>
            <p className="text-[11px] text-brand-muted max-w-xs mt-1 leading-relaxed">
              {searchQuery ? 'Try different keywords!' : `Be the first to ask in ${selectedCategory}!`}
            </p>
            {!searchQuery && (
              <button
                onClick={() => onNavigate('ask-question', { category: selectedCategory !== 'All' ? selectedCategory : '' })}
                className="mt-4 py-2.5 px-4 bg-brand-primary text-white text-xs font-bold rounded-xl hover:bg-brand-secondary transition-all flex items-center gap-1.5 active:scale-95 shadow-sm"
              >
                <Plus className="w-4 h-4" />
                Ask a Question
              </button>
            )}
          </div>
        )}
      </div>

      <button
        onClick={() => onNavigate('ask-question')}
        className="absolute bottom-20 right-5 w-13 h-13 bg-gradient-to-br from-accent-green to-emerald-500 text-white rounded-2xl flex items-center justify-center shadow-lg shadow-accent-green/25 hover:scale-105 active:scale-95 transition-all z-10"
        style={{ width: 52, height: 52 }}
      >
        <Plus className="w-6 h-6" />
      </button>

      {showNotifDrawer && (
        <div className="absolute inset-0 bg-brand-primary/40 backdrop-blur-sm z-40 flex justify-end animate-fade-in">
          <div className="w-[85%] max-w-xs bg-white h-full shadow-2xl flex flex-col animate-scale-up">
            <div className="p-4 border-b border-brand-surface/70 flex items-center justify-between bg-brand-card">
              <div className="flex items-center gap-2 font-bold text-sm text-brand-primary">
                <Bell className="w-4 h-4 text-accent-green" />
                <span>Notifications</span>
              </div>
              <button onClick={() => setShowNotifDrawer(false)} className="p-1 rounded-lg hover:bg-brand-surface text-brand-muted transition-all">
                <X className="w-4 h-4" />
              </button>
            </div>

            {notifications.length > 0 && (
              <div className="px-4 py-2 border-b border-brand-surface/30 flex justify-between items-center text-[10px] bg-brand-surface/20">
                <span className="font-semibold text-brand-secondary">{unreadNotifCount} unread</span>
                <button onClick={handleMarkAllRead} className="text-accent-green hover:underline font-bold flex items-center gap-0.5">
                  <Check className="w-3 h-3" /> Mark all read
                </button>
              </div>
            )}

            <div className="flex-grow overflow-y-auto p-3 space-y-2 no-scrollbar bg-brand-surface/10">
              {notifications.length > 0 ? (
                notifications.map((notif) => (
                  <div
                    key={notif.id}
                    onClick={() => handleNotificationClick(notif)}
                    className={`p-3 rounded-2xl border text-xs cursor-pointer transition-all flex items-start gap-2.5 relative ${
                      notif.read ? 'bg-white border-brand-surface/60 text-brand-secondary hover:bg-brand-card' : 'bg-accent-green/5 border-accent-green/20 font-semibold text-brand-primary hover:bg-accent-green/10'
                    }`}
                  >
                    {!notif.read && <span className="absolute top-3 right-3 w-1.5 h-1.5 bg-accent-green rounded-full animate-ping" />}
                    <div className={`p-1.5 rounded-lg bg-white border flex-shrink-0 shadow-sm mt-0.5 ${
                      notif.type === 'best_answer' ? 'text-accent-gold border-accent-gold/20 bg-accent-gold/5' : notif.type === 'upvote_received' ? 'text-accent-green border-accent-green/20 bg-accent-green/5' : 'text-brand-primary border-brand-surface/60'
                    }`}>
                      {notif.type === 'best_answer' ? <Award className="w-3.5 h-3.5 fill-current" /> : notif.type === 'upvote_received' ? <ArrowUp className="w-3.5 h-3.5" /> : <MessageSquare className="w-3.5 h-3.5" />}
                    </div>
                    <div className="space-y-0.5 flex-grow pr-1.5">
                      <p className="text-[11px] leading-snug">{notif.message}</p>
                      <p className="text-[9px] text-brand-muted font-normal">{formatRelativeTime(notif.created_at)}</p>
                    </div>
                  </div>
                ))
              ) : (
                <div className="p-8 text-center bg-white border border-brand-surface/60 rounded-2xl py-12">
                  <Bell className="w-6 h-6 text-brand-muted/30 mx-auto mb-2" />
                  <h5 className="text-xs font-bold text-brand-secondary">All caught up!</h5>
                  <p className="text-[9px] text-brand-muted mt-0.5">No notifications yet.</p>
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default Home;
