import React, { useState, useEffect, useRef, useCallback } from 'react';
import { ArrowLeft, MessageSquare, ArrowUp, ShieldAlert, Award, Send, CheckCircle2, Star, Sparkles } from 'lucide-react';
import { db, getReputationLevel } from '../db/db';
import { CATEGORIES } from '../db/categories';
import { CategoryIcon } from '../components/CategoryIcon';
import { formatRelativeTime } from './Home';
import confetti from 'canvas-confetti';

export const QuestionDetail = ({ questionId, onNavigate, onShowToast, onRateLimitExceeded, onTriggerReport }) => {
  const [question, setQuestion] = useState(null);
  const [answers, setAnswers] = useState([]);
  const [newAnswerText, setNewAnswerText] = useState('');
  const [currentUser, setCurrentUser] = useState(null);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');
  const [isLoading, setIsLoading] = useState(true);

  const loadData = async () => {
    try {
      const q = await db.getQuestion(questionId);
      if (!q) {
        onShowToast('Question not found');
        onNavigate('feed');
        return;
      }
      setQuestion(q);
      
      const user = await db.getCurrentUser();
      setCurrentUser(user);
      
      // Synchronize upvoted targets once so answer upvote status maps cleanly without layout shifting
      if (user) {
        await db.syncUserVotesCache();
      }
      
      const ansList = await db.getAnswers(questionId);
      setAnswers(ansList);
    } catch (e) {
      console.error("Error loading question detail data:", e);
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    // Defer DB reads until after first skeleton paint
    const schedule = window.requestIdleCallback || ((cb) => setTimeout(cb, 50));
    schedule(() => {
      loadData();
    });
  }, [questionId]);

  // Pull-to-refresh
  const [pullDistance, setPullDistance] = useState(0);
  const pullStartY = useRef(0);
  const isPulling = useRef(false);
  const scrollRef = useRef(null);
  const MAX_PULL = 80;
  const THRESHOLD = 60;

  const handleTouchStart = (e) => {
    if (scrollRef.current && scrollRef.current.scrollTop <= 0) {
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
      loadData();
    }
    setPullDistance(0);
  };

  const handleUpvoteQuestion = () => {
    // OPTIMIZATION: Defer database upvote calculations to ensure instant touch visual scaling
    setTimeout(async () => {
      const res = await db.upvoteQuestion(questionId);
      if (res.success) {
        await loadData();
        if (res.voted) {
          onShowToast('Question upvoted! (+5 Reputation to author)');
          // Trigger small confetti for support
          confetti({
            particleCount: 50,
            spread: 40,
            origin: { y: 0.8 }
          });
        }
      }
    }, 0);
  };

  const handleUpvoteAnswer = (answerId) => {
    // OPTIMIZATION: Defer database upvote calculations to ensure instant touch visual scaling
    setTimeout(async () => {
      const res = await db.upvoteAnswer(answerId);
      if (res.success) {
        await loadData();
        if (res.voted) {
          onShowToast('Answer upvoted! (+5 Reputation to contributor)');
          confetti({
            particleCount: 40,
            spread: 30,
            origin: { y: 0.8 }
          });
        }
      }
    }, 0);
  };

  const handleMarkBest = (answerId, isAlreadyBest) => {
    // OPTIMIZATION: Defer best answer updates to keep main thread completely active
    setTimeout(async () => {
      const res = await db.markBestAnswer(questionId, answerId);
      if (res.success) {
        await loadData();
        if (!isAlreadyBest) {
          onShowToast('Marked as Best Answer! (+10 Reputation awarded!)');
          
          // Massive celebratory double confetti burst
          const duration = 2 * 1000;
          const animationEnd = Date.now() + duration;
          const defaults = { startVelocity: 30, spread: 360, ticks: 60, zIndex: 100 };
  
          const randomInRange = (min, max) => Math.random() * (max - min) + min;
  
          const interval = setInterval(function() {
            const timeLeft = animationEnd - Date.now();
  
            if (timeLeft <= 0) {
              return clearInterval(interval);
            }
  
            const particleCount = 50 * (timeLeft / duration);
            confetti(Object.assign({}, defaults, { particleCount, origin: { x: randomInRange(0.1, 0.3), y: Math.random() - 0.2 } }));
            confetti(Object.assign({}, defaults, { particleCount, origin: { x: randomInRange(0.7, 0.9), y: Math.random() - 0.2 } }));
          }, 250);
        } else {
          onShowToast('Best Answer designation removed.');
        }
      } else {
        onShowToast(res.message, true);
      }
    }, 0);
  };

  const handleAddAnswer = (e) => {
    e.preventDefault();
    setError('');

    if (!newAnswerText.trim()) {
      setError('Please type an answer before sending.');
      return;
    }
    if (newAnswerText.trim().length < 5) {
      setError('Answer should be at least 5 characters long.');
      return;
    }

    setSubmitting(true);

    // Rate Limit check
    const limitCheck = db.checkRateLimit('answer');
    if (!limitCheck.allowed) {
      setSubmitting(false);
      onRateLimitExceeded('answer');
      return;
    }

    // Add answer with slight delay
    setTimeout(async () => {
      const res = await db.addAnswer(questionId, newAnswerText);
      setSubmitting(false);

      if (res.success) {
        onShowToast('Answer posted successfully!');
        setNewAnswerText('');
        await loadData();
        
        // Trigger small celebrate confetti
        confetti({
          particleCount: 60,
          angle: 60,
          spread: 55,
          origin: { x: 0 }
        });
        confetti({
          particleCount: 60,
          angle: 120,
          spread: 55,
          origin: { x: 1 }
        });
      } else {
        setError(res.message);
        if (res.message.includes('limit')) {
          onRateLimitExceeded('answer');
        }
      }
    }, 500);
  };

  if (isLoading || !question) {
    return (
      <div className="flex flex-col h-full bg-white">
        {/* Skeleton Header */}
        <div className="px-5 pt-4 pb-3 flex items-center justify-between border-b border-brand-surface">
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 rounded-full animate-shimmer" />
            <div className="h-4 w-32 rounded-lg animate-shimmer" />
          </div>
          <div className="w-9 h-9 rounded-full animate-shimmer" />
        </div>
        {/* Skeleton Body */}
        <div className="flex-grow px-5 py-4 space-y-4 overflow-hidden">
          {/* Question card skeleton */}
          <div className="p-5 bg-white border border-brand-surface rounded-3xl space-y-4 shadow-sm">
            <div className="flex items-center justify-between">
              <div className="h-5 w-24 rounded-full animate-shimmer" />
              <div className="h-4 w-28 rounded-full animate-shimmer" />
            </div>
            <div className="space-y-2.5">
              <div className="h-5 w-full rounded-lg animate-shimmer" />
              <div className="h-4 w-[90%] rounded-lg animate-shimmer" />
              <div className="h-4 w-[75%] rounded-lg animate-shimmer" />
              <div className="h-4 w-[80%] rounded-lg animate-shimmer" />
            </div>
            <div className="flex items-center justify-between pt-3 border-t border-brand-surface">
              <div className="h-8 w-28 rounded-2xl animate-shimmer" />
              <div className="h-4 w-20 rounded-lg animate-shimmer" />
            </div>
          </div>
          {/* Answer skeletons */}
          <div className="h-4 w-24 rounded-lg animate-shimmer" />
          {[1, 2].map(i => (
            <div key={i} className="p-4 bg-white border border-brand-surface rounded-3xl space-y-3 shadow-sm">
              <div className="flex items-center gap-2">
                <div className="h-4 w-20 rounded-full animate-shimmer" />
                <div className="h-4 w-16 rounded-full animate-shimmer" />
              </div>
              <div className="h-3 w-full rounded animate-shimmer" />
              <div className="h-3 w-[85%] rounded animate-shimmer" />
            </div>
          ))}
        </div>
      </div>
    );
  }

  const hasVotedQuestion = db.hasVotedQuestion(questionId);
  const categoryData = CATEGORIES.find(c => c.name === question.category) || {};
  const isQuestionAuthor = currentUser && question.user_temp_id === currentUser.tempId;
  
  // Custom reputation level badges
  const authorRepLevel = getReputationLevel(question.authorReputation);

  return (
    <div className="flex flex-col h-full bg-white relative">
      {/* 1. TOP HEADER */}
      <div className="px-5 pt-4 pb-3 flex items-center justify-between border-b border-brand-surface sticky top-0 bg-white z-10 safe-top">
        <div className="flex items-center gap-3">
          <button 
            onClick={() => onNavigate('feed')}
            className="p-2 -ml-2 rounded-full hover:bg-brand-surface text-brand-secondary transition-custom active:scale-90"
            type="button"
          >
            <ArrowLeft className="w-5 h-5" />
          </button>
          <h1 className="text-sm font-bold text-brand-secondary truncate max-w-[200px]">Question details</h1>
        </div>

        {/* Flag Question Icon */}
        <button
          onClick={() => onTriggerReport(question.id, 'question')}
          className="p-2 rounded-full hover:bg-accent-red/10 text-brand-muted hover:text-accent-red transition-custom active:scale-90"
          title="Report this question"
          type="button"
        >
          <ShieldAlert className="w-5 h-5" />
        </button>
      </div>

      {/* 2. BODY SCROLL */}
      <div
        ref={scrollRef}
        onTouchStart={handleTouchStart}
        onTouchMove={handleTouchMove}
        onTouchEnd={handleTouchEnd}
        className="flex-grow overflow-y-auto px-5 py-4 space-y-5 pb-32 no-scrollbar bg-brand-surface/10"
      >
        {pullDistance > 0 && (
          <div
            className="flex items-center justify-center transition-all -mt-2"
            style={{ height: pullDistance, opacity: pullDistance / THRESHOLD }}
          >
            <span className={`inline-block w-6 h-6 rounded-full border-2 ${pullDistance >= THRESHOLD ? 'border-accent-green' : 'border-brand-muted'} border-t-transparent animate-spin`} />
          </div>
        )}
        
        {/* Full Question Panel */}
        <div className="p-5 bg-white border border-brand-surface rounded-3xl space-y-4 shadow-sm relative overflow-hidden">
          {/* Card Category and Meta */}
          <div className="flex items-center justify-between text-xs">
            <span className={`px-2.5 py-1 rounded-full text-[10px] font-bold uppercase tracking-wider flex items-center gap-1 ${categoryData.bg || 'bg-brand-surface'}`}>
              <CategoryIcon name={categoryData.icon} className="w-3 h-3" />
              {question.category}
            </span>
            
            <div className="flex items-center gap-1.5 text-brand-muted">
              <div
                className="w-5 h-5 rounded-full flex items-center justify-center text-white text-[8px] font-extrabold flex-shrink-0"
                style={{ backgroundColor: question.authorAvatarColor || '#22C55E' }}
              >
                {question.authorName ? question.authorName.substring(0, 2).toUpperCase() : '??'}
              </div>
              <span className="font-bold text-brand-secondary">{question.authorName}</span>
              
              <span className={`inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded-full text-[8.5px] font-extrabold border ${authorRepLevel.bg}`}>
                {authorRepLevel.badge} {question.authorReputation}
              </span>
              
              <span className="w-1 h-1 rounded-full bg-brand-muted/50" />
              <span>{formatRelativeTime(question.created_at)}</span>
            </div>
          </div>

          {/* Question Title & Body */}
          <div className="space-y-2.5">
            <h2 className="font-extrabold text-lg text-brand-primary leading-snug">
              {question.title}
            </h2>
            <p className="text-brand-secondary text-sm leading-relaxed whitespace-pre-wrap">
              {question.body}
            </p>
          </div>

          {/* Question voting footer */}
          <div className="flex items-center pt-3 border-t border-brand-surface justify-between">
            <button
              onClick={handleUpvoteQuestion}
              className={`flex items-center gap-2 py-2 px-4 rounded-2xl text-xs font-bold transition-custom active:scale-95 ${
                hasVotedQuestion 
                  ? 'bg-accent-green/10 text-accent-green' 
                  : 'bg-brand-surface hover:bg-brand-surface/85 text-brand-secondary'
              }`}
              type="button"
            >
              <ArrowUp className="w-4 h-4" />
              <span>{question.upvotes_count || 0} Upvotes</span>
            </button>

            <span className="text-[10px] font-bold uppercase tracking-widest text-brand-muted">
              ANONYMOUS
            </span>
          </div>
        </div>

        {/* 3. REPLIES TITLE */}
        <div className="flex items-center justify-between text-xs font-bold text-brand-secondary px-1">
          <span className="flex items-center gap-1.5 text-sm font-extrabold">
            <MessageSquare className="w-4 h-4 text-brand-muted" />
            Answers ({answers.length})
          </span>
          <span className="text-[10px] font-normal text-brand-muted">
            Sorted by relevance
          </span>
        </div>

        {/* Answers List */}
        <div className="space-y-3.5">
          {answers.length > 0 ? (
            answers.map((ans) => {
              const hasVotedAns = db.hasVotedAnswer(ans.id);
              const isOwnAnswer = currentUser && ans.user_temp_id === currentUser.tempId;
              
              // Gamified reputation for contributor
              const answerAuthorRepLevel = getReputationLevel(ans.authorReputation);

              return (
                <div 
                  key={ans.id}
                  className={`p-4 bg-white border rounded-3xl transition-custom flex flex-col gap-3 relative shadow-sm ${
                    ans.is_best 
                      ? 'border-accent-gold ring-2 ring-accent-gold/20' 
                      : 'border-brand-surface'
                  }`}
                >
                  {/* Golden banner for Best Answer */}
                  {ans.is_best && (
                    <div className="absolute top-0 right-5 -translate-y-1/2 bg-gradient-to-r from-accent-gold to-yellow-500 text-white font-extrabold text-[9px] uppercase tracking-wider px-2.5 py-0.5 rounded-full flex items-center gap-1 shadow-sm animate-bounce" style={{ animationDuration: '3s' }}>
                      <Star className="w-2.5 h-2.5 fill-current" />
                      Best Answer
                    </div>
                  )}

                  {/* Answer Header */}
                  <div className="flex items-center justify-between text-xs">
                    <div className="flex items-center gap-1.5 text-brand-muted">
                      <div
                        className="w-5 h-5 rounded-full flex items-center justify-center text-white text-[8px] font-extrabold flex-shrink-0"
                        style={{ backgroundColor: '#22C55E' }}
                      >
                        {ans.authorName ? ans.authorName.substring(0, 2).toUpperCase() : '??'}
                      </div>
                      <span className="font-bold text-brand-secondary">{ans.authorName}</span>
                      
                      <span className={`inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded-full text-[8px] font-extrabold border ${answerAuthorRepLevel.bg}`}>
                        {answerAuthorRepLevel.badge} {ans.authorReputation}
                      </span>
                      
                      {isOwnAnswer && (
                        <span className="text-[9px] bg-brand-surface text-brand-muted font-bold px-1.5 py-0.5 rounded">
                          You
                        </span>
                      )}
                      <span className="w-1 h-1 rounded-full bg-brand-muted/50" />
                      <span>{formatRelativeTime(ans.created_at)}</span>
                    </div>

                    <div className="flex items-center gap-1.5">
                      {/* Best Answer selection toggle (author only!) */}
                      {isQuestionAuthor && (
                        <button
                          onClick={() => handleMarkBest(ans.id, ans.is_best)}
                          className={`p-1.5 rounded-xl border transition-custom active:scale-90 flex items-center gap-1 text-[10px] font-bold ${
                            ans.is_best
                              ? 'bg-accent-gold/15 text-[#854d0e] border-accent-gold/30'
                              : 'bg-brand-surface text-brand-muted border-brand-surface hover:bg-brand-surface/80 hover:text-brand-secondary'
                          }`}
                          title={ans.is_best ? "Remove Best Answer" : "Mark as Best Answer"}
                          type="button"
                        >
                          <CheckCircle2 className="w-3.5 h-3.5" />
                          <span>{ans.is_best ? 'Best' : 'Mark Best'}</span>
                        </button>
                      )}

                      {/* Report Answer */}
                      <button
                        onClick={() => onTriggerReport(ans.id, 'answer')}
                        className="p-1.5 rounded-full hover:bg-accent-red/10 text-brand-muted hover:text-accent-red transition-custom"
                        title="Report this answer"
                        type="button"
                      >
                        <ShieldAlert className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>

                  {/* Answer Content */}
                  <p className="text-brand-secondary text-sm leading-relaxed whitespace-pre-wrap">
                    {ans.content}
                  </p>

                  {/* Answer Footer Upvoting */}
                  <div className="flex items-center justify-between pt-2.5 border-t border-brand-surface/60">
                    <button
                      onClick={() => handleUpvoteAnswer(ans.id)}
                      className={`flex items-center gap-1.5 py-1 px-3 rounded-xl text-[11px] font-bold transition-custom active:scale-95 ${
                        hasVotedAns 
                          ? 'bg-accent-green/10 text-accent-green' 
                          : 'bg-brand-surface hover:bg-brand-surface/85 text-brand-secondary'
                      }`}
                      type="button"
                    >
                      <ArrowUp className="w-3.5 h-3.5" />
                      <span>{ans.upvotes || 0} Upvotes</span>
                    </button>

                    {ans.is_best && (
                      <span className="text-[10px] text-accent-gold font-bold flex items-center gap-0.5 animate-pulse">
                        <Award className="w-3.5 h-3.5" />
                        +10 Reputation
                      </span>
                    )}
                  </div>
                </div>
              );
            })
          ) : (
            /* SMART EMPTY STATE */
            <div className="flex flex-col items-center justify-center p-7 bg-white border-2 border-dashed border-accent-green/20 rounded-3xl text-center shadow-sm py-10 animate-pulse">
              <div className="w-12 h-12 rounded-full bg-accent-green/10 flex items-center justify-center text-accent-green mb-3">
                <Sparkles className="w-6 h-6 fill-current text-accent-green" />
              </div>
              <h4 className="text-sm font-extrabold text-brand-primary leading-tight">
                “No answers yet — help someone out!”
              </h4>
              <p className="text-[10.5px] text-brand-muted max-w-xs mt-1 leading-relaxed">
                This anonymous user is looking for support. Be the first to answer this below 👇
              </p>
            </div>
          )}
        </div>
      </div>

      {/* 4. FLOATING/STICKY BOTTOM REPLY BOX */}
      <div className="absolute bottom-0 left-0 right-0 p-4 border-t border-brand-surface bg-white shadow-lg safe-bottom z-10">
        <form onSubmit={handleAddAnswer} className="space-y-2">
          {error && (
            <div className="text-[10px] text-accent-red font-semibold px-1 flex items-center gap-1 animate-shake">
              <Star className="w-3 h-3 fill-accent-red" />
              <span>{error}</span>
            </div>
          )}
          <div className="flex items-center gap-2">
            <textarea
              rows={1}
              placeholder="Share your helpful answer..."
              value={newAnswerText}
              onChange={(e) => setNewAnswerText(e.target.value)}
              className="flex-grow max-h-20 min-h-[42px] px-4 py-2.5 bg-brand-surface placeholder-brand-muted/70 text-xs rounded-2xl border-none focus:ring-2 focus:ring-accent-green/30 text-brand-primary transition-custom resize-none"
            />
            <button
              type="submit"
              disabled={submitting || !newAnswerText.trim()}
              className="w-11 h-11 bg-brand-primary hover:bg-brand-secondary text-white rounded-full flex items-center justify-center shadow-md active:scale-95 active:opacity-80 disabled:opacity-50 disabled:pointer-events-none transition-custom flex-shrink-0"
            >
              {submitting ? (
                <div className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin" />
              ) : (
                <Send className="w-4.5 h-4.5" />
              )}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};

export default QuestionDetail;
