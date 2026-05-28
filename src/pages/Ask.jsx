import React, { useState, useEffect } from 'react';
import { ArrowLeft, Send, Sparkles, HelpCircle, EyeOff } from 'lucide-react';
import { db } from '../db/db';
import { CATEGORIES } from '../db/categories';
import { CategoryIcon } from '../components/CategoryIcon';

export const Ask = ({ initialCategory = '', onNavigate, onShowToast, onRateLimitExceeded }) => {
  const [title, setTitle] = useState('');
  const [body, setBody] = useState('');
  const [category, setCategory] = useState(initialCategory);
  
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');
  
  const [allowedRemaining, setAllowedRemaining] = useState(5);

  useEffect(() => {
    // Check remaining posts
    const limit = db.checkRateLimit('question');
    setAllowedRemaining(limit.max - limit.current);
  }, []);

  const handleSubmit = (e) => {
    e.preventDefault();
    setError('');

    // Validation checks
    if (!title.trim()) {
      setError('Please write a clear question title.');
      return;
    }
    if (title.trim().length < 10) {
      setError('Your title should be at least 10 characters to be clear.');
      return;
    }
    if (!body.trim()) {
      setError('Please describe your question details.');
      return;
    }
    if (body.trim().length < 20) {
      setError('Please add a bit more details (at least 20 characters) so others can help.');
      return;
    }
    if (!category) {
      setError('Please select a category.');
      return;
    }

    setSubmitting(true);

    // Double-check rate limit before submitting
    const limitCheck = db.checkRateLimit('question');
    if (!limitCheck.allowed) {
      setSubmitting(false);
      onRateLimitExceeded('question');
      return;
    }

    // Submit with artificial short loading delay
    setTimeout(async () => {
      const res = await db.askQuestion(title, body, category);
      setSubmitting(false);

      if (res.success) {
        db.trackEvent('ask_question', { category });
        onShowToast('Question posted anonymously! 🦁');
        onNavigate('feed');
      } else {
        setError(res.message);
        if (res.message.includes('limit')) {
          onRateLimitExceeded('question');
        }
      }
    }, 600);
  };

  return (
    <div className="flex flex-col h-full bg-white relative">
      {/* 1. HEADER */}
      <div className="px-5 pt-4 pb-3 flex items-center justify-between border-b border-brand-surface sticky top-0 bg-white z-10 safe-top">
        <div className="flex items-center gap-3">
          <button 
            onClick={() => onNavigate('feed')}
            className="p-2 -ml-2 rounded-full hover:bg-brand-surface text-brand-secondary transition-custom active:scale-90"
            type="button"
          >
            <ArrowLeft className="w-5 h-5" />
          </button>
          <h1 className="text-sm font-bold text-brand-secondary">Ask a Question</h1>
        </div>
        
        {/* Remaining posts badge */}
        <span className="text-[10px] bg-accent-green/10 text-accent-green border border-accent-green/20 px-2.5 py-1 rounded-full font-extrabold flex items-center gap-1 shadow-sm">
          <Sparkles className="w-3 h-3 fill-current" />
          {allowedRemaining} left today
        </span>
      </div>

      {/* 2. FORM BODY SCROLL */}
      <form onSubmit={handleSubmit} className="flex-grow overflow-y-auto px-5 py-4 space-y-5 pb-24 no-scrollbar bg-brand-surface/10">
        
        {/* Error Alert Box */}
        {error && (
          <div className="p-3.5 bg-accent-red/10 border border-accent-red/20 rounded-2xl text-accent-red text-xs font-semibold flex items-center gap-2 animate-shake">
            <span className="text-sm">⚠️</span>
            <p className="leading-snug">{error}</p>
          </div>
        )}

        {/* Informative Banner */}
        <div className="p-4 bg-white border border-brand-surface rounded-3xl text-xs text-brand-secondary flex items-start gap-3 shadow-sm">
          <div className="p-1.5 bg-accent-green/10 rounded-xl text-accent-green mt-0.5">
            <EyeOff className="w-4.5 h-4.5" />
          </div>
          <div className="space-y-0.5">
            <h4 className="font-bold text-brand-primary">You are posting anonymously</h4>
            <p className="text-brand-muted leading-relaxed">
              Your real identity will never be shown. Only your random avatar and reputation level will appear. Be respectful.
            </p>
          </div>
        </div>

        {/* Title Input */}
        <div className="space-y-1.5">
          <label className="text-xs font-bold text-brand-secondary px-1 flex items-center gap-1">
            <HelpCircle className="w-3.5 h-3.5 text-brand-muted" />
            Question Title
          </label>
          <input 
            type="text"
            placeholder="e.g., How can I get a passport in Addis Ababa quickly?"
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            className="w-full px-4 py-3 bg-white text-sm rounded-2xl border border-brand-surface focus:border-brand-primary focus:ring-1 focus:ring-brand-primary text-brand-primary transition-custom placeholder-brand-muted/65 shadow-sm"
          />
        </div>

        {/* Category Scroll Select */}
        <div className="space-y-2">
          <label className="text-xs font-bold text-brand-secondary px-1">
            Select Category
          </label>
          <div className="grid grid-cols-2 gap-2">
            {CATEGORIES.map((cat) => {
              const isSelected = category === cat.name;
              return (
                <button
                  key={cat.name}
                  type="button"
                  onClick={() => setCategory(cat.name)}
                  className={`p-3.5 rounded-2xl border text-xs font-bold transition-custom flex items-center gap-2.5 active:scale-95 shadow-sm ${
                    isSelected 
                      ? `${cat.bg} border-current ring-1 ring-current` 
                      : 'bg-white text-brand-secondary border-brand-surface hover:bg-brand-card'
                  }`}
                >
                  <div className={`p-1.5 rounded-lg border ${isSelected ? 'bg-white/30 border-current' : 'bg-brand-surface border-brand-surface'}`}>
                    <CategoryIcon name={cat.icon} className="w-3.5 h-3.5" />
                  </div>
                  <div className="text-left leading-none">
                    <span className="block text-brand-primary">{cat.name}</span>
                    <span className="text-[10px] text-brand-muted font-normal mt-0.5 block">{cat.amharic}</span>
                  </div>
                </button>
              );
            })}
          </div>
        </div>

        {/* Details Input */}
        <div className="space-y-1.5">
          <label className="text-xs font-bold text-brand-secondary px-1">
            Question Details
          </label>
          <textarea 
            rows={5}
            placeholder="Describe your situation in detail. Give context so others can provide useful answers..."
            value={body}
            onChange={(e) => setBody(e.target.value)}
            className="w-full px-4 py-3 bg-white text-sm rounded-2xl border border-brand-surface focus:border-brand-primary focus:ring-1 focus:ring-brand-primary text-brand-primary transition-custom placeholder-brand-muted/65 shadow-sm resize-none"
          />
        </div>

        {/* Submit Button */}
        <button
          type="submit"
          disabled={submitting}
          className="w-full py-3 px-4 bg-brand-primary hover:bg-brand-secondary text-white text-sm font-bold rounded-2xl transition-custom flex items-center justify-center gap-2 active:scale-95 active:opacity-80 disabled:opacity-50 disabled:pointer-events-none shadow-md shadow-brand-primary/10"
        >
          {submitting ? (
            <div className="w-5 h-5 border-2 border-white border-t-transparent rounded-full animate-spin" />
          ) : (
            <>
              <Send className="w-4 h-4" />
              Post Question Anonymously
            </>
          )}
        </button>

      </form>
    </div>
  );
};

export default Ask;
