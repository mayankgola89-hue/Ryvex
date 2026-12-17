import React, { useState } from 'react';
import { X, CheckCircle2 } from 'lucide-react';
import { submitContactMessage } from '../services/firestoreService';

export type InfoModalType =
  | null
  | 'contact'
  | 'about'
  | 'shipping'
  | 'returns'
  | 'privacy'
  | 'terms';

interface InfoAndContactModalProps {
  type: InfoModalType;
  onClose: () => void;
}

export const InfoAndContactModal: React.FC<InfoAndContactModalProps> = ({ type, onClose }) => {
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [subject, setSubject] = useState('');
  const [message, setMessage] = useState('');
  const [sent, setSent] = useState(false);
  const [sending, setSending] = useState(false);

  if (!type) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSending(true);
    try {
      await submitContactMessage({ name, email, subject, message });
      setSent(true);
      setName('');
      setEmail('');
      setSubject('');
      setMessage('');
    } finally {
      setSending(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-[80] bg-black/85 backdrop-blur-sm flex items-center justify-center p-4"
      onClick={onClose}
    >
      <div
        className="relative w-full max-w-xl bg-[#0D0D0F] border border-white/15 p-6 sm:p-8"
        onClick={(e) => e.stopPropagation()}
      >
        <button
          type="button"
          aria-label="Close modal"
          onClick={onClose}
          className="absolute top-4 right-4 p-2 text-[#B9B9B9] hover:text-[#F4F0E8]"
        >
          <X className="w-5 h-5" />
        </button>

        {type === 'contact' ? (
          sent ? (
            <div className="py-8 text-center space-y-4">
              <CheckCircle2 className="w-10 h-10 text-[#F4F0E8] mx-auto" />
              <h3 className="font-display text-3xl text-[#F4F0E8]">Inquiry Received</h3>
              <p className="text-xs text-[#B9B9B9]">
                Our concierge atelier responds within 24 hours.
              </p>
              <button
                type="button"
                onClick={() => {
                  setSent(false);
                  onClose();
                }}
                className="px-5 py-2.5 bg-[#F4F0E8] text-[#080808] text-xs font-semibold uppercase tracking-wider"
              >
                Done
              </button>
            </div>
          ) : (
            <form onSubmit={handleSubmit} className="space-y-4">
              <div>
                <h3 className="font-display text-3xl text-[#F4F0E8]">Atelier Concierge</h3>
                <p className="text-xs text-[#777777] mt-1">
                  Private styling, sizing guidance, or wholesale inquiries
                </p>
              </div>
              <input
                type="text"
                required
                placeholder="Your Name"
                value={name}
                onChange={(e) => setName(e.target.value)}
                className="w-full bg-[#171717] border border-white/15 px-3.5 py-2.5 text-sm text-[#F4F0E8]"
              />
              <input
                type="email"
                required
                placeholder="Email Address"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                className="w-full bg-[#171717] border border-white/15 px-3.5 py-2.5 text-sm text-[#F4F0E8]"
              />
              <input
                type="text"
                required
                placeholder="Subject"
                value={subject}
                onChange={(e) => setSubject(e.target.value)}
                className="w-full bg-[#171717] border border-white/15 px-3.5 py-2.5 text-sm text-[#F4F0E8]"
              />
              <textarea
                required
                rows={4}
                placeholder="Message..."
                value={message}
                onChange={(e) => setMessage(e.target.value)}
                className="w-full bg-[#171717] border border-white/15 px-3.5 py-2.5 text-sm text-[#F4F0E8]"
              />
              <button
                type="submit"
                disabled={sending}
                className="w-full py-3 bg-[#F4F0E8] text-[#080808] text-xs font-semibold uppercase tracking-widest hover:bg-white disabled:opacity-50"
              >
                {sending ? 'Sending...' : 'Send Message'}
              </button>
            </form>
          )
        ) : (
          <div className="space-y-4">
            <h3 className="font-display text-3xl text-[#F4F0E8] capitalize">{type} Policy</h3>
            <div className="text-sm text-[#B9B9B9] leading-relaxed space-y-3">
              {type === 'about' && (
                <p>
                  Founded as a 3D-first luxury streetwear house, RYVEX crafts architectural silhouettes from 500GSM organic French terry, combed Supima jersey, and Japanese technical nylon.
                </p>
              )}
              {type === 'shipping' && (
                <p>
                  All orders ship insured within 24–48 business hours from our Mumbai atelier. Orders above INR 7,999 qualify for complimentary express courier delivery across India.
                </p>
              )}
              {type === 'returns' && (
                <p>
                  Unworn pieces with original tags and garment seals may be exchanged or returned within 14 days of delivery.
                </p>
              )}
              {type === 'privacy' && (
                <p>
                  RYVEX isolates personal shipping details and order history strictly per authenticated account. Payment credentials are processed exclusively via encrypted Razorpay sessions and never stored locally.
                </p>
              )}
              {type === 'terms' && (
                <p>
                  All limited-edition RYVEX drops are priced in INR inclusive of GST. Orders remain subject to stock verification at dispatch.
                </p>
              )}
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
