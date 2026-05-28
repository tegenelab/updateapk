import React from 'react';
import { AlertTriangle, Clock } from 'lucide-react';

export const RateLimitModal = ({ isOpen, onClose, type }) => {
  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-brand-primary/40 backdrop-blur-sm p-4 animate-fade-in">
      <div className="w-full max-w-sm bg-white rounded-3xl p-6 border border-brand-surface shadow-2xl animate-scale-up">
        {/* Warning Icon */}
        <div className="flex items-center justify-center w-14 h-14 rounded-full bg-accent-orange/10 border border-accent-orange/20 text-accent-orange mx-auto mb-4">
          <AlertTriangle className="w-7 h-7" />
        </div>

        {/* Header */}
        <h3 className="text-xl font-bold text-center text-brand-primary">
          Daily Limit Reached
        </h3>
        
        {/* Message */}
        <p className="text-brand-secondary text-sm text-center mt-2 leading-relaxed">
          “You’ve reached today’s limit. Come back tomorrow.”
        </p>

        {/* Detail Box */}
        <div className="bg-brand-surface rounded-2xl p-4 mt-4 flex items-start gap-3 border border-brand-surface">
          <Clock className="w-4 h-4 text-brand-muted mt-0.5 flex-shrink-0" />
          <div className="text-left">
            <h4 className="text-xs font-bold text-brand-secondary">
              Why do we have limits?
            </h4>
            <p className="text-[11px] text-brand-muted mt-1 leading-normal">
              To keep Ask Addis safe, spam-free, and high quality, users can ask up to <strong>5 questions</strong> and post up to <strong>20 answers</strong> per day. Limits reset daily at midnight.
            </p>
          </div>
        </div>

        {/* Action Button */}
        <button 
          onClick={onClose}
          className="w-full mt-6 py-3 px-4 bg-brand-primary text-white text-sm font-semibold rounded-2xl transition-custom hover:bg-brand-secondary active:scale-[0.98]"
        >
          Okay, Got It
        </button>
      </div>
    </div>
  );
};

export default RateLimitModal;
