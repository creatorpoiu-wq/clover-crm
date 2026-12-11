"use client";

import React, { useState, useEffect, use } from 'react';
import { DatePicker } from '@/components/ui/DatePicker';
import { Calendar, Clock, Video, User, CheckCircle2, MapPin, AlertCircle } from 'lucide-react';

export default function PublicSchedulingPage({ params }: { params: Promise<{ userId: string }> }) {
  const unwrappedParams = use(params);
  const { userId } = unwrappedParams;

  const [vendorInfo, setVendorInfo] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [formError, setFormError] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [success, setSuccess] = useState(false);
  const [hpValue, setHpValue] = useState('');

  // Form State
  const [formData, setFormData] = useState({
    name: '',
    email: '',
    phone: '',
    date: '',
    time: '',
    durationMinutes: 30,
    meetingType: 'Google Meet',
    title: 'Consultation',
    notes: ''
  });

  useEffect(() => {
    if (userId) {
      fetch(`/api/public-booking?type=portrait_settings&userId=${userId}`)
        .then(res => res.json())
        .then(data => {
          if (data.success && data.settings) {
            setVendorInfo(data.settings);
            document.title = `Schedule with ${data.settings.companyName || 'Us'}`;
          } else {
            setError('Could not load scheduling information.');
          }
        })
        .catch(() => setError('Failed to load scheduling information.'))
        .finally(() => setLoading(false));
    } else {
      setLoading(false);
      setError('Invalid Link: Missing Vendor ID');
    }
  }, [userId]);

  const handleChange = (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement>) => {
    setFormData({ ...formData, [e.target.name]: e.target.value });
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError('');
    if (!formData.name || !formData.email || !formData.date || !formData.time) {
      setFormError('Please fill out all required fields.');
      return;
    }

    setIsSubmitting(true);
    try {
      const res = await fetch('/api/meetings/public', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ userId, ...formData, _hp: hpValue })
      });

      const data = await res.json();
      if (data.success) {
        setSuccess(true);
      } else {
        setFormError(data.error || 'Failed to schedule meeting.');
      }
    } catch (err) {
      setFormError('Network error occurred. Please try again.');
    } finally {
      setIsSubmitting(false);
    }
  };

  if (loading) {
    return (
      <div className="min-h-[100dvh] flex items-center justify-center bg-[#f8f9fb] p-4">
        <div className="flex flex-col items-center gap-3">
          <div className="w-9 h-9 border-[3px] border-slate-200 border-t-teal-700 rounded-full animate-spin" />
          <p className="text-sm text-slate-500 font-medium">Loading scheduler...</p>
        </div>
      </div>
    );
  }

  if (error || !userId) {
    return (
      <div className="min-h-[100dvh] flex items-center justify-center bg-[#f8f9fb] p-4">
        <div className="crm-card p-8 text-center max-w-md w-full">
          <div className="w-14 h-14 bg-red-50 text-red-500 rounded-full flex items-center justify-center mx-auto mb-4">
            <AlertCircle size={28} />
          </div>
          <h2 className="text-xl font-bold text-slate-900 mb-2">Scheduling Unavailable</h2>
          <p className="text-sm text-slate-500">{error || 'This booking link is incomplete.'}</p>
        </div>
      </div>
    );
  }

  const themeColor = vendorInfo?.brandColor || '#0f766e';
  const companyName = vendorInfo?.companyName || 'Our Team';
  const logo = vendorInfo?.businessLogo;

  if (success) {
    return (
      <div className="min-h-[100dvh] bg-[#f8f9fb] flex items-center justify-center p-4 sm:p-6">
        <div className="crm-card p-7 sm:p-10 text-center max-w-[500px] w-full">
          <div
            className="w-20 h-20 rounded-full flex items-center justify-center mx-auto mb-6"
            style={{ backgroundColor: `${themeColor}15`, color: themeColor }}
          >
            <CheckCircle2 size={40} />
          </div>
          <h2 className="text-2xl sm:text-3xl font-extrabold text-slate-900 mb-3 tracking-tight">Meeting Scheduled!</h2>
          <p className="text-slate-500 text-base sm:text-lg mb-7 leading-relaxed">
            Thanks for booking time with {companyName}. We&apos;ve sent a calendar invitation to <strong className="text-slate-800">{formData.email}</strong>.
          </p>
          <button
            type="button"
            onClick={() => window.location.reload()}
            className="text-white px-7 py-3 rounded-full font-bold text-sm cursor-pointer transition-opacity hover:opacity-95"
            style={{ backgroundColor: themeColor }}
          >
            Schedule Another
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-[100dvh] bg-[#f8f9fb] flex flex-col overflow-x-hidden">
      {/* Header */}
      <header className="bg-white/95 backdrop-blur px-4 sm:px-8 py-4 pt-[calc(1rem+env(safe-area-inset-top))] flex justify-center items-center border-b border-slate-200/80 sticky top-0 z-20">
        {logo ? (
          <img src={logo} alt={companyName} className="h-9 sm:h-10 object-contain" />
        ) : (
          <h1 className="text-lg sm:text-xl font-extrabold text-slate-900 m-0 tracking-tight">{companyName}</h1>
        )}
      </header>

      <main className="flex-1 py-6 sm:py-10 px-4 sm:px-6 flex justify-center items-start">
        <div className="crm-card flex flex-col md:flex-row w-full max-w-[920px] overflow-hidden p-0">
          
          {/* Left Side: Info */}
          <div
            className="md:w-[340px] lg:w-[360px] shrink-0 p-6 sm:p-8 border-b md:border-b-0 md:border-r border-slate-200/80"
            style={{ backgroundColor: `${themeColor}08` }}
          >
            <h2 className="text-xs font-extrabold uppercase tracking-wider mb-3" style={{ color: themeColor }}>Book a Meeting</h2>
            <h1 className="text-2xl sm:text-3xl font-extrabold text-slate-900 leading-tight tracking-tight mb-4 text-balance">
              Schedule Time with {companyName}
            </h1>
            <p className="text-slate-500 text-sm sm:text-base mb-6 leading-relaxed">
              Please select a date and time that works best for you. If you have any specific topics to cover, let us know!
            </p>

            <div className="flex flex-col gap-3">
              <div className="flex items-center gap-3 text-slate-700 text-sm font-semibold">
                <Clock size={18} color={themeColor} className="shrink-0" />
                <span>{formData.durationMinutes} Minutes</span>
              </div>
              <div className="flex items-center gap-3 text-slate-700 text-sm font-semibold">
                <Video size={18} color={themeColor} className="shrink-0" />
                <span>{formData.meetingType}</span>
              </div>
            </div>
          </div>

          {/* Right Side: Form */}
          <div className="flex-1 p-6 sm:p-8 md:p-10 bg-white">
            {formError && (
              <div className="flex items-center gap-2 p-3.5 mb-5 rounded-xl bg-red-50 border border-red-200 text-red-700 text-sm font-medium">
                <AlertCircle size={16} className="shrink-0" />
                <span>{formError}</span>
              </div>
            )}
            <form onSubmit={handleSubmit} className="flex flex-col gap-5">
              
              {/* Honeypot Spam Protection */}
              <input 
                type="text" 
                name="url" 
                style={{ display: 'none' }} 
                tabIndex={-1} 
                autoComplete="off" 
                value={hpValue} 
                onChange={(e) => setHpValue(e.target.value)} 
              />

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-sm font-bold text-slate-700 mb-1.5">Date *</label>
                  <DatePicker 
                    value={formData.date}
                    onChange={(val) => setFormData({ ...formData, date: val })}
                    userId={userId}
                    className="input-field w-full text-base p-3 rounded-xl border border-slate-300"
                    required
                  />
                </div>
                <div>
                  <label className="block text-sm font-bold text-slate-700 mb-1.5">Time *</label>
                  <input 
                    type="time" 
                    name="time"
                    value={formData.time}
                    onChange={handleChange}
                    className="input-field w-full text-base p-3 rounded-xl border border-slate-300"
                    required
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-sm font-bold text-slate-700 mb-1.5">Full Name *</label>
                  <input 
                    type="text" 
                    name="name"
                    value={formData.name}
                    onChange={handleChange}
                    placeholder="Jane Doe"
                    className="input-field w-full text-base p-3 rounded-xl border border-slate-300"
                    required
                  />
                </div>
                <div>
                  <label className="block text-sm font-bold text-slate-700 mb-1.5">Meeting Method *</label>
                  <select 
                    name="meetingType"
                    value={formData.meetingType}
                    onChange={handleChange}
                    className="input-field w-full text-base p-3 rounded-xl border border-slate-300 bg-white"
                    required
                  >
                    <option value="Google Meet">Google Meet</option>
                    <option value="Zoom">Zoom</option>
                    <option value="Microsoft Teams">Microsoft Teams</option>
                    <option value="FaceTime">FaceTime</option>
                    <option value="Whatsapp">Whatsapp</option>
                    <option value="Phone Call">Phone Call</option>
                    <option value="In Person">In Person</option>
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-sm font-bold text-slate-700 mb-1.5">Email *</label>
                  <input 
                    type="email" 
                    name="email"
                    value={formData.email}
                    onChange={handleChange}
                    placeholder="jane@example.com"
                    className="input-field w-full text-base p-3 rounded-xl border border-slate-300"
                    required
                  />
                </div>
                <div>
                  <label className="block text-sm font-bold text-slate-700 mb-1.5">Phone</label>
                  <input 
                    type="tel" 
                    name="phone"
                    value={formData.phone}
                    onChange={handleChange}
                    placeholder="(555) 123-4567"
                    className="input-field w-full text-base p-3 rounded-xl border border-slate-300"
                  />
                </div>
              </div>

              <div>
                <label className="block text-sm font-bold text-slate-700 mb-1.5">Meeting Topic</label>
                <input 
                  type="text" 
                  name="title"
                  value={formData.title}
                  onChange={handleChange}
                  placeholder="e.g. Consultation, Check-in"
                  className="input-field w-full text-base p-3 rounded-xl border border-slate-300"
                />
              </div>

              <div>
                <label className="block text-sm font-bold text-slate-700 mb-1.5">Additional Notes</label>
                <textarea 
                  name="notes"
                  value={formData.notes}
                  onChange={handleChange}
                  placeholder="Anything we should know beforehand?"
                  className="input-field w-full text-base p-3 rounded-xl border border-slate-300 min-h-[100px] resize-y"
                />
              </div>

              <button 
                type="submit"
                disabled={isSubmitting}
                className="mt-2 w-full text-white py-3.5 px-6 rounded-xl text-base font-bold cursor-pointer transition-opacity hover:opacity-95 disabled:opacity-65 disabled:cursor-not-allowed"
                style={{ 
                  backgroundColor: themeColor,
                  boxShadow: `0 10px 20px -10px ${themeColor}80`
                }}
              >
                {isSubmitting ? 'Scheduling...' : 'Confirm Meeting'}
              </button>

            </form>
          </div>

        </div>
      </main>
    </div>
  );
}
