import React, { useState } from 'react';
import { ShieldAlert, X } from 'lucide-react';
import { db } from '../db/db';

const REPORT_REASONS = [
  'Spam / Commercial advertising',
  'Hate speech / Bullying / Harassment',
  'Explicit or inappropriate content',
  'Off-topic / Not constructive for youth',
  'Misinformation or fake emergency'
];

export const ReportModal = ({ isOpen, onClose, targetId, targetType, onReportSubmitted }) => {
  const [selectedReason, setSelectedReason] = useState('');
  const [customReason, setCustomReason] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  if (!isOpen) return null;

  const handleSubmit = (e) => {
    e.preventDefault();
    setError('');
    
    const finalReason = selectedReason === 'Other' ? customReason : selectedReason;
    if (!finalReason) {
      setError('Please select or specify a reason.');
      return;
    }

    setLoading(true);
    // Simulate short network delay
    setTimeout(async () => {
      const res = await db.reportItem(targetId, targetType, finalReason);
      setLoading(false);
      
      if (res.success) {
        onReportSubmitted(res.message);
        onClose();
        setSelectedReason('');
        setCustomReason('');
      } else {
        setError(res.message);
      }
    }, 400);
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-brand-primary/40 backdrop-blur-sm p-4 animate-fade-in">
      <div className="w-full max-w-sm bg-white rounded-3xl overflow-hidden border border-brand-surface shadow-2xl animate-scale-up">
        {/* Header */}
        <div className="flex items-center justify-between px-6 py-4 border-b border-brand-surface bg-brand-card">
          <div className="flex items-center gap-2 text-accent-red font-bold text-base">
            <ShieldAlert className="w-5 h-5" />
            Report Content
          </div>
          <button 
            onClick={onClose}
            className="p-1 rounded-full hover:bg-brand-surface text-brand-muted transition-custom"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Form */}
        <form onSubmit={handleSubmit} className="p-6">
          <p className="text-xs text-brand-secondary leading-relaxed mb-4">
            Help us keep Ask Addis a safe space for youth. Why are you reporting this anonymous post?
          </p>

          {error && (
            <div className="p-3 mb-4 rounded-xl bg-accent-red/10 border border-accent-red/20 text-xs text-accent-red font-medium">
              {error}
            </div>
          )}

          <div className="space-y-2.5">
            {REPORT_REASONS.map((reason) => (
              <label 
                key={reason}
                className={`flex items-start gap-3 p-3 rounded-2xl border text-xs cursor-pointer transition-custom ${
                  selectedReason === reason 
                    ? 'border-accent-red bg-accent-red/5 font-semibold text-brand-primary' 
                    : 'border-brand-surface bg-white text-brand-secondary hover:bg-brand-card'
                }`}
              >
                <input 
                  type="radio" 
                  name="reason" 
                  checked={selectedReason === reason}
                  onChange={() => setSelectedReason(reason)}
                  className="mt-0.5 text-accent-red focus:ring-accent-red h-3.5 w-3.5"
                />
                <span>{reason}</span>
              </label>
            ))}
          </div>

          <div className="flex items-center gap-3 mt-6">
            <button
              type="button"
              onClick={onClose}
              className="flex-1 py-3 px-4 border border-brand-surface text-brand-secondary text-sm font-semibold rounded-2xl hover:bg-brand-surface transition-custom"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={loading || !selectedReason}
              className="flex-1 py-3 px-4 bg-accent-red text-white text-sm font-semibold rounded-2xl hover:bg-red-600 disabled:opacity-50 disabled:pointer-events-none transition-custom"
            >
              {loading ? 'Flagging...' : 'Submit Report'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};

export default ReportModal;
