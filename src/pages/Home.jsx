import React, { useState, useEffect, useRef, useMemo, memo, useCallback } from 'react';
import { Search, Flame, Clock, MessageSquare, ArrowUp, Share2, Plus, AlertCircle, Bell, X, Award, Check } from 'lucide-react';
import { db, getReputationLevel, getCachedFeed, isFeedCacheStale } from '../db/db';
import { CATEGORIES } from '../db/categories';
import { CategoryIcon } from '../components/CategoryIcon';

// Relative time helper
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

// 1. SKELETON CARD — renders BEFORE data loads for instant LCP paint
const SkeletonCard = () => (
  <div className="w-full h-[163px] p-4 bg-white border border-brand-surface/80 rounded-3xl flex flex-col justify-between shadow-sm">
    {/* Header shimmer */}
    <div className="flex items-center justify-between">
      <div className="h-5 w-20 rounded-full animate-shimmer" />
      <div className="h-4 w-28 rounded-full animate-shimmer" />
    </div>
    {/* Content shimmer */}
    <div className="space-y-2">
      <div className="h-4 w-full rounded-lg animate-shimmer" />
      <div className="h-3 w-[90%] rounded-lg animate-shimmer" />
      <div className="h-3 w-[70%] rounded-lg animate-shimmer" />
    </div>
    {/* Footer shimmer */}
    <div className="flex items-center justify-between pt-2 border-t border-brand-surface">
      <div className="h-7 w-16 rounded-xl animate-shimmer" />
      <div className="flex gap-2">
        <div className="h-7 w-12 rounded-xl animate-shimmer" />
        <div className="h-7 w-8 rounded-xl animate-shimmer" />
      </div>
    </div>
  </div>
);

const getInitials = (name) => name ? name.substring(0, 2).toUpperCase() : '??';

// 2. MEMOIZED QUESTION CARD (WITH STABLE ASPECT RATIO FOR VIRTUALIZATION)
const QuestionCard = memo(({ q, hasVoted, onNavigate, onUpvote, onShare }) => {
  const categoryData = CATEGORIES.find(c => c.name === q.category) || {};
  const authorRepLevel = getReputationLevel(q.authorReputation);

  return (
    <div 
      onClick={() => onNavigate('question-detail', { id: q.id })}
      className="w-full h-[163px] p-4 bg-white hover:bg-brand-card border border-brand-surface/80 rounded-3xl transition-custom cursor-pointer active:scale-[0.99] flex flex-col justify-between group relative overflow-hidden shadow-sm animate-fade-in"
    >
      <div className="absolute inset-x-0 top-0 h-0.5 bg-gradient-to-r from-transparent via-brand-surface to-transparent opacity-0 group-hover:opacity-100 transition-custom" />
      
      {/* Card Header */}
      <div className="flex items-center justify-between text-xs">
        <span className={`px-2.5 py-0.5 rounded-full text-[9px] font-bold uppercase tracking-wider flex items-center gap-1 ${categoryData.bg || 'bg-brand-surface'}`}>
          <CategoryIcon name={categoryData.icon} className="w-3 h-3" />
          {q.category}
        </span>
        
        <div className="flex items-center gap-1.5 text-brand-muted font-medium">
          <div
            className="w-5 h-5 rounded-full flex items-center justify-center text-white text-[8px] font-extrabold flex-shrink-0"
            style={{ backgroundColor: q.authorAvatarColor || '#22C55E' }}
          >
            {getInitials(q.authorName)}
          </div>
          <span className="font-semibold text-brand-secondary">{q.authorName}</span>
          
          <span 
            className={`inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded-full text-[8px] font-extrabold border ${authorRepLevel.bg}`}
          >
            {authorRepLevel.badge} {q.authorReputation}
          </span>
          
          <span className="w-1 h-1 rounded-full bg-brand-muted/50" />
          <span>{formatRelativeTime(q.created_at)}</span>
        </div>
      </div>

      {/* Card Content */}
      <div className="space-y-1">
        <h3 className="font-bold text-sm text-brand-primary leading-snug truncate group-hover:text-accent-green transition-custom">
          {q.title}
        </h3>
        <p className="text-brand-secondary text-[11px] leading-normal line-clamp-2">
          {q.body}
        </p>
      </div>

      {/* Card Footer */}
      <div className="flex items-center justify-between pt-2 border-t border-brand-surface text-xs font-semibold text-brand-secondary">
        <button
          onClick={(e) => onUpvote(e, q.id)}
          className={`flex items-center gap-1 py-1 px-3 rounded-xl transition-custom active:scale-90 ${
            hasVoted 
              ? 'bg-accent-green/10 text-accent-green' 
              : 'bg-brand-surface hover:bg-brand-surface/80 text-brand-secondary'
          }`}
        >
          <ArrowUp className="w-3.5 h-3.5" />
          <span>{q.upvotes_count || 0}</span>
        </button>

        <div className="flex items-center gap-2">
          <div className="flex items-center gap-1 py-1 px-2.5 rounded-xl bg-brand-surface text-brand-secondary">
            <MessageSquare className="w-3.5 h-3.5 text-brand-muted" />
            <span>{q.answersCount || 0}</span>
          </div>

          <button
            onClick={(e) => onShare(e, q)}
            className="p-1.5 rounded-xl bg-brand-surface hover:bg-brand-surface/85 active:scale-90 transition-custom text-brand-muted"
          >
            <Share2 className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>
    </div>
  );
});

QuestionCard.displayName = 'QuestionCard';

// 2. MEMOIZED ROW WRAPPER FOR VIRTUALIZATION FEED
const VirtualizedQuestionRow = memo(({ index, data }) => {
  const { paginatedQuestions, onNavigate, handleUpvote, handleShare } = data;
  const q = paginatedQuestions[index];
  if (!q) return null;

  const hasVoted = db.hasVotedQuestion(q.id);

  return (
    <div className="px-5 pt-3">
      <QuestionCard 
        q={q}
        hasVoted={hasVoted}
        onNavigate={onNavigate}
        onUpvote={handleUpvote}
        onShare={handleShare}
      />
    </div>
  );
});

VirtualizedQuestionRow.displayName = 'VirtualizedQuestionRow';

// 3. LIGHTWEIGHT CUSTOM VIRTUALIZED LIST COMPONENT (NO BUNDLER COMPATIBILITY HEADACHES)
const VirtualList = ({ height, itemCount, itemSize, children, onScrollEndNear }) => {
  const [scrollTop, setScrollTop] = useState(0);

  const handleScroll = (e) => {
    const target = e.currentTarget;
    setScrollTop(target.scrollTop);
    
    // Trigger scroll-end detection when scrolled 85% near the bottom
    const threshold = target.scrollHeight - target.clientHeight - 100;
    if (target.scrollTop >= threshold) {
      onScrollEndNear();
    }
  };

  // Calculate rendering window indices with safety buffers
  const startIndex = Math.max(0, Math.floor(scrollTop / itemSize) - 2);
  const endIndex = Math.min(itemCount - 1, Math.floor((scrollTop + height) / itemSize) + 2);

  const visibleItems = [];
  for (let i = startIndex; i <= endIndex; i++) {
    visibleItems.push(
      <div
        key={i}
        style={{
          position: 'absolute',
          top: i * itemSize,
          left: 0,
          right: 0,
          height: itemSize,
        }}
      >
        {children({ index: i })}
      </div>
    );
  }

  return (
    <div
      onScroll={handleScroll}
      style={{
        overflowY: 'auto',
        height: height,
        position: 'relative',
        width: '100%',
      }}
      className="no-scrollbar"
    >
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
  
  // OPTIMIZATION: isLoading drives skeleton vs real card rendering
  // Pre-populate from cache so skeleton is only shown on very first ever launch
  const cachedFeed = getCachedFeed();
  const [isLoading, setIsLoading] = useState(cachedFeed.length === 0);

  // Infinite Scroll count
  const [visibleCount, setVisibleCount] = useState(10);
  
  // Container Measurement variables
  const containerRef = useRef(null);
  const [containerHeight, setContainerHeight] = useState(480);

  // Notification states
  const [notifications, setNotifications] = useState([]);
  const [unreadNotifCount, setUnreadNotifCount] = useState(0);
  const [showNotifDrawer, setShowNotifDrawer] = useState(false);

  // Pull-to-refresh
  const [pullDistance, setPullDistance] = useState(0);
  const pullStartY = useRef(0);
  const isPulling = useRef(false);
  const feedRef = useRef(null);
  const MAX_PULL = 80;
  const THRESHOLD = 60;

  const handleTouchStart = (e) => {
    if (feedRef.current && feedRef.current.scrollTop <= 0) {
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
      refreshFeed();
    }
    setPullDistance(0);
  };

  // Full feed sync (called after first paint)
  const loadFeed = async (showLoading = false) => {
    try {
      const user = await db.getCurrentUser();
      setCurrentUser(user);
      
      // Pre-cache upvote records for instant local sync row renders
      if (user) {
        await db.syncUserVotesCache();
      }
      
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
    // OPTIMIZATION 1: If we have a cached feed, show it immediately — no skeleton!
    const cached = getCachedFeed();
    if (cached.length > 0) {
      setQuestions(cached);
      setIsLoading(false);

      // If cache is fresh enough, skip network fetch entirely
      if (!isFeedCacheStale()) return;

      // Cache is stale — silently refresh in background
      loadFeed();
    } else {
      // No cache yet — wait for idle then load with skeleton
      const schedule = window.requestIdleCallback || ((cb) => setTimeout(cb, 50));
      schedule(() => loadFeed());
    }
  }, []);

  // Pull-to-refresh style: always reloads from network
  const refreshFeed = () => loadFeed();

  // Monitor list container bounds dynamically
  useEffect(() => {
    if (!feedRef.current) return;
    const observer = new ResizeObserver((entries) => {
      for (let entry of entries) {
        setContainerHeight(entry.contentRect.height || 480);
      }
    });
    observer.observe(feedRef.current);
    return () => observer.disconnect();
  }, []);

  // OPTIMIZED: click handers are wrapped in useCallback & deferred via setTimeout (INP FIX)
  const handleUpvote = useCallback((e, qId) => {
    e.stopPropagation(); 
    db.trackEvent('upvote_question', { questionId: qId });
    setTimeout(async () => {
      const res = await db.upvoteQuestion(qId);
      if (res.success) {
        await loadFeed();
        if (res.voted) {
          onShowToast('Question upvoted! (+5 Reputation to author)');
        }
      }
    }, 0);
  }, [onShowToast]);

  const handleShare = useCallback((e, q) => {
    e.stopPropagation();
    // Clipboard operations are non-blocking, but defer slightly to avoid micro-stutter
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

  // Filter and sort questions memoized
  const sortedAndFiltered = useMemo(() => {
    return questions
      .filter(q => {
        const matchesSearch = 
          q.title.toLowerCase().includes(searchQuery.toLowerCase()) || 
          q.body.toLowerCase().includes(searchQuery.toLowerCase());
        
        const matchesCategory = selectedCategory === 'All' || q.category === selectedCategory;
        
        return matchesSearch && matchesCategory;
      })
      .sort((a, b) => {
        if (filterTab === 'trending') {
          return (b.upvotes_count || 0) - (a.upvotes_count || 0);
        }
        return new Date(b.created_at) - new Date(a.created_at);
      });
  }, [questions, searchQuery, selectedCategory, filterTab]);

  // Limit rendering count for pagination
  const paginatedQuestions = useMemo(() => {
    return sortedAndFiltered.slice(0, visibleCount);
  }, [sortedAndFiltered, visibleCount]);

  const hasMore = sortedAndFiltered.length > paginatedQuestions.length;

  const handleScrollEndNear = () => {
    if (hasMore) {
      setVisibleCount(prev => prev + 10);
    }
  };

  // STABLE ROW RENDER CALLBACK (Eliminates creation of nested inline handlers on every render)
  const renderRow = useCallback(({ index }) => {
    return (
      <VirtualizedQuestionRow
        index={index}
        data={{
          paginatedQuestions,
          onNavigate,
          handleUpvote,
          handleShare
        }}
      />
    );
  }, [paginatedQuestions, onNavigate, handleUpvote, handleShare]);

  return (
    <div className="flex flex-col h-full bg-white relative">
      {/* 1. TOP HEADER */}
      <div className="px-5 pt-3.5 pb-2.5 flex items-center justify-between border-b border-brand-surface sticky top-0 bg-white z-10 safe-top">
        <div className="flex items-center gap-2.5">
          <span className="text-3xl select-none leading-none">🦁</span>
          <h1 className="text-lg font-extrabold text-brand-primary tracking-tight leading-none">
            Ask <span className="text-accent-green">Addis</span>
          </h1>
        </div>

        <div className="flex items-center gap-2 flex-shrink-0">
          <button 
            onClick={() => setShowNotifDrawer(true)}
            className="relative p-2.5 bg-brand-surface hover:bg-brand-surface/80 rounded-full border border-brand-surface transition-custom active:scale-90 text-brand-secondary"
            title="Notifications"
          >
            <Bell className="w-5 h-5" />
            {unreadNotifCount > 0 && (
              <span className="absolute -top-1 -right-1 min-w-[18px] h-[18px] px-1 bg-accent-red text-white text-[9px] font-extrabold rounded-full flex items-center justify-center border-2 border-white animate-bounce">
                {unreadNotifCount}
              </span>
            )}
          </button>

          <button 
            onClick={() => onNavigate('profile')}
            className="flex items-center gap-1.5 py-1.5 pl-1.5 pr-3 bg-brand-surface hover:bg-brand-surface/80 rounded-full border border-brand-surface transition-custom active:scale-95"
          >
            <div
              className="w-7 h-7 rounded-full flex items-center justify-center text-white text-[10px] font-extrabold shadow-sm flex-shrink-0"
              style={{ backgroundColor: currentUser?.avatarColor || '#22C55E' }}
            >
              {currentUser ? currentUser.username.substring(0, 2).toUpperCase() : '?'}
            </div>
            <span className="text-[11px] font-extrabold text-brand-secondary leading-none">
              {currentUser ? currentUser.reputation : 0}
            </span>
          </button>
        </div>
      </div>

      {/* 2. SEARCH & TABS */}
      <div className="px-5 pt-3 pb-2 space-y-3">
        <div className="relative">
          <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-brand-muted" />
          <input 
            type="text"
            placeholder="Search questions or keywords..."
            value={searchQuery}
            onChange={(e) => {
              setSearchQuery(e.target.value);
              setVisibleCount(10); 
            }}
            className="w-full pl-10 pr-4 py-2.5 bg-brand-surface placeholder-brand-muted/75 text-sm rounded-2xl border-none focus:ring-2 focus:ring-accent-green/30 text-brand-primary transition-custom"
          />
        </div>

        <div className="flex gap-2 p-1 bg-brand-surface rounded-xl">
          <button
            onClick={() => {
              setFilterTab('latest');
              setVisibleCount(10);
            }}
            className={`flex-1 py-2 px-3 rounded-lg text-xs font-bold transition-custom flex items-center justify-center gap-1.5 ${
              filterTab === 'latest' 
                ? 'bg-white text-brand-primary shadow-sm' 
                : 'text-brand-muted hover:text-brand-secondary'
            }`}
          >
            <Clock className="w-3.5 h-3.5" />
            Latest
          </button>
          <button
            onClick={() => {
              setFilterTab('trending');
              setVisibleCount(10);
            }}
            className={`flex-1 py-2 px-3 rounded-lg text-xs font-bold transition-custom flex items-center justify-center gap-1.5 ${
              filterTab === 'trending' 
                ? 'bg-white text-brand-primary shadow-sm' 
                : 'text-brand-muted hover:text-brand-secondary'
            }`}
          >
            <Flame className="w-3.5 h-3.5 text-accent-orange" />
            Trending
          </button>
        </div>
      </div>

      {/* 3. CATEGORIES FILTERS */}
      <div className="border-b border-brand-surface py-2 bg-white">
        <div className="flex gap-2 overflow-x-auto no-scrollbar px-5">
          <button
            onClick={() => {
              setSelectedCategory('All');
              setVisibleCount(10);
            }}
            className={`flex-shrink-0 px-4 py-2 rounded-2xl text-xs font-bold border transition-custom ${
              selectedCategory === 'All'
                ? 'bg-brand-primary text-white border-brand-primary'
                : 'bg-brand-surface text-brand-secondary border-brand-surface hover:bg-brand-surface/80'
            }`}
          >
            All Questions
          </button>
          
          {CATEGORIES.map((cat) => {
            const isSelected = selectedCategory === cat.name;
            return (
              <button
                key={cat.name}
                onClick={() => {
                  setSelectedCategory(cat.name);
                  setVisibleCount(10);
                }}
                className={`flex-shrink-0 px-3.5 py-2 rounded-2xl text-xs font-bold border flex items-center gap-1.5 transition-custom ${
                  isSelected
                    ? `${cat.bg} border-current ring-1 ring-current`
                    : 'bg-brand-surface text-brand-secondary border-brand-surface hover:bg-brand-surface/80'
                }`}
              >
                <CategoryIcon name={cat.icon} className="w-3.5 h-3.5" />
                <span>{cat.name} <span className="opacity-75 font-normal text-[10px]">({cat.amharic})</span></span>
              </button>
            );
          })}
        </div>
      </div>

      {/* 4. VIRTUALIZED QUESTIONS FEED */}
      <div
        ref={feedRef}
        onTouchStart={handleTouchStart}
        onTouchMove={handleTouchMove}
        onTouchEnd={handleTouchEnd}
        className="flex-grow w-full bg-brand-surface/30 relative overflow-hidden"
      >
        {pullDistance > 0 && (
          <div
            className="absolute top-0 left-0 right-0 z-20 flex items-center justify-center transition-all"
            style={{ height: pullDistance, opacity: pullDistance / THRESHOLD }}
          >
            <span className={`inline-block w-6 h-6 rounded-full border-2 ${pullDistance >= THRESHOLD ? 'border-accent-green' : 'border-brand-muted'} border-t-transparent animate-spin`} />
          </div>
        )}
        
        {/* OPTIMIZATION 2: Render skeleton BEFORE data — instant LCP paint */}
        {isLoading ? (
          <div className="overflow-y-auto h-full no-scrollbar px-5 py-3 space-y-3">
            {/* 5 placeholder skeletons rendered synchronously on first paint */}
            {Array.from({ length: 5 }).map((_, i) => (
              <SkeletonCard key={i} />
            ))}
          </div>
        ) : paginatedQuestions.length > 0 ? (
          <VirtualList
            height={containerHeight}
            itemCount={paginatedQuestions.length}
            itemSize={175} 
            onScrollEndNear={handleScrollEndNear}
          >
            {renderRow}
          </VirtualList>
        ) : (
          /* EMPTY FEED STATE */
          <div className="mx-5 mt-4 flex flex-col items-center justify-center p-8 bg-white border border-brand-surface rounded-3xl text-center shadow-sm animate-fade-in">
            <div className="w-16 h-16 rounded-full bg-brand-surface flex items-center justify-center text-brand-muted mb-4 border border-brand-surface">
              <AlertCircle className="w-8 h-8" />
            </div>
            <h4 className="text-base font-bold text-brand-primary">No questions found</h4>
            <p className="text-xs text-brand-muted max-w-xs mt-1 leading-relaxed">
              {searchQuery 
                ? 'We couldn\'t find any match for your search. Try looking for different keywords!' 
                : `Be the first to ask a question under the ${selectedCategory} category!`
              }
            </p>
            {!searchQuery && (
              <button
                onClick={() => onNavigate('ask-question', { category: selectedCategory !== 'All' ? selectedCategory : '' })}
                className="mt-5 py-2.5 px-4 bg-brand-primary text-white text-xs font-bold rounded-2xl hover:bg-brand-secondary transition-custom flex items-center gap-1.5 active:scale-95"
              >
                <Plus className="w-4 h-4" />
                Ask a Question
              </button>
            )}
          </div>
        )}
      </div>

      {/* 5. FLOATING ACTION BUTTON */}
      <button
        onClick={() => onNavigate('ask-question')}
        className="absolute bottom-20 right-6 w-14 h-14 bg-brand-primary text-white rounded-full flex items-center justify-center shadow-lg shadow-brand-primary/20 hover:scale-105 active:scale-95 transition-custom z-10"
      >
        <Plus className="w-7 h-7" />
      </button>

      {/* 6. SLIDE-OVER NOTIFICATIONS TRAY */}
      {showNotifDrawer && (
        <div className="absolute inset-0 bg-brand-primary/45 backdrop-blur-sm z-40 flex justify-end animate-fade-in">
          <div className="w-[85%] max-w-xs bg-white h-full shadow-2xl flex flex-col animate-scale-up">
            
            <div className="p-4.5 border-b border-brand-surface flex items-center justify-between bg-brand-card">
              <div className="flex items-center gap-2 font-bold text-sm text-brand-primary">
                <Bell className="w-4 h-4 text-accent-green" />
                <span>Your Notifications</span>
              </div>
              <button 
                onClick={() => setShowNotifDrawer(false)}
                className="p-1 rounded-full hover:bg-brand-surface text-brand-muted transition-custom"
              >
                <X className="w-4.5 h-4.5" />
              </button>
            </div>

            {notifications.length > 0 && (
              <div className="px-4 py-2 border-b border-brand-surface/40 flex justify-between items-center text-[10px] bg-brand-surface/20">
                <span className="font-semibold text-brand-secondary">
                  {unreadNotifCount} unread
                </span>
                <button 
                  onClick={handleMarkAllRead}
                  className="text-accent-green hover:underline font-bold flex items-center gap-0.5"
                >
                  <Check className="w-3 h-3" />
                  Mark all read
                </button>
              </div>
            )}

            <div className="flex-grow overflow-y-auto p-3 space-y-2 no-scrollbar bg-brand-surface/10">
              {notifications.length > 0 ? (
                notifications.map((notif) => {
                  return (
                    <div 
                      key={notif.id}
                      onClick={() => handleNotificationClick(notif)}
                      className={`p-3 rounded-2xl border text-xs cursor-pointer transition-custom flex items-start gap-2.5 relative ${
                        notif.read 
                          ? 'bg-white border-brand-surface text-brand-secondary hover:bg-brand-card' 
                          : 'bg-accent-green/5 border-accent-green/20 font-semibold text-brand-primary hover:bg-accent-green/10'
                      }`}
                    >
                      {!notif.read && (
                        <span className="absolute top-3 right-3 w-1.5 h-1.5 bg-accent-green rounded-full animate-ping" />
                      )}
                      
                      <div className={`p-1.5 rounded-lg bg-white border flex-shrink-0 shadow-sm mt-0.5 ${
                        notif.type === 'best_answer' 
                          ? 'text-accent-gold border-accent-gold/20 bg-accent-gold/5' 
                          : notif.type === 'upvote_received' 
                            ? 'text-accent-green border-accent-green/20 bg-accent-green/5' 
                            : 'text-brand-primary border-brand-surface'
                      }`}>
                        {notif.type === 'best_answer' ? (
                          <Award className="w-3.5 h-3.5 fill-current" />
                        ) : notif.type === 'upvote_received' ? (
                          <ArrowUp className="w-3.5 h-3.5" />
                        ) : (
                          <MessageSquare className="w-3.5 h-3.5" />
                        )}
                      </div>

                      <div className="space-y-0.5 flex-grow pr-1.5">
                        <p className="text-[11px] leading-snug">{notif.message}</p>
                        <p className="text-[9px] text-brand-muted font-normal">
                          {formatRelativeTime(notif.created_at)}
                        </p>
                      </div>
                    </div>
                  );
                })
              ) : (
                <div className="p-8 text-center bg-white border border-brand-surface rounded-2xl py-12">
                  <Bell className="w-6 h-6 text-brand-muted/40 mx-auto mb-2" />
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
