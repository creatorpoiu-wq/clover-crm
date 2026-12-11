'use client';
import React, { useState, useEffect, Suspense } from 'react';
import { useSearchParams, useRouter } from 'next/navigation';
import { Camera, Calendar as CalendarIcon, DollarSign, Users, ChevronRight, User, CheckCircle2 } from 'lucide-react';

function InquiryFormContent() {
  const searchParams = useSearchParams();
  const router = useRouter();
  const userId = searchParams.get('userId');
  
  const [formData, setFormData] = useState({
    name: '',
    email: '',
    phone: '',
    sessionType: '',
    budget: '',
    timeline: '',
    referral: ''
  });
  
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [isSubmitted, setIsSubmitted] = useState(false);
  const [error, setError] = useState('');
  const [hpValue, setHpValue] = useState('');
  const [vendorInfo, setVendorInfo] = useState<any>(null);

  useEffect(() => {
    if (userId) {
      // Fetch basic vendor info to personalize the form
      fetch(`/api/public-booking?type=portrait_settings&userId=${userId}`)
        .then(res => res.json())
        .then(data => {
          if (data.success && data.settings) {
            setVendorInfo(data.settings);
          }
        })
        .catch(console.error);
    }
  }, [userId]);

  if (!userId) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-slate-50 font-inter">
        <div className="text-center p-8 max-w-md">
          <h2 className="text-2xl font-bold text-slate-800 mb-4">Invalid Link</h2>
          <p className="text-slate-600">This booking link is missing a vendor ID. Please contact the photographer for a valid link.</p>
        </div>
      </div>
    );
  }

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!formData.name || !formData.email || !formData.sessionType) {
      setError('Please fill in all required fields.');
      return;
    }
    
    setIsSubmitting(true);
    setError('');

    try {
      const res = await fetch('/api/portrait/inquiry', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          userId,
          _hp: hpValue,
          ...formData
        })
      });

      const data = await res.json();
      
      if (data.success) {
        if (vendorInfo?.showWelcomePage === false) {
          setIsSubmitted(true);
          setIsSubmitting(false);
        } else {
          router.push(`/portrait/welcome?userId=${userId}&inquiryId=${data.inquiryId}`);
        }
      } else {
        setError(data.error || 'Failed to submit inquiry. Please try again.');
        setIsSubmitting(false);
      }
    } catch (err: any) {
      setError(err.message || 'Network error occurred.');
      setIsSubmitting(false);
    }
  };

  const handleChange = (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement>) => {
    setFormData({ ...formData, [e.target.name]: e.target.value });
  };

  const sessionTypes = ['Family Portrait', 'Maternity', 'Newborn', 'Couples/Engagement', 'Solo/Editorial', 'Senior Portraits', 'Other'];
  const budgets = ['Under $500', '$500 - $1,000', '$1,000 - $2,500', '$2,500+'];
  const timelines = ['As soon as possible', 'Within 1-2 months', 'Within 3-6 months', 'Just browsing/No strict timeline'];

  const themeColor = vendorInfo?.brandColor || vendorInfo?.Brand_Color || '#0f766e';
  const companyName = vendorInfo?.companyName || vendorInfo?.Company_Name || 'Portrait Sessions';
  const businessLogo = vendorInfo?.businessLogo || vendorInfo?.Business_Logo;

  if (isSubmitted) {
    return (
      <div className="min-h-[100dvh] flex items-center justify-center p-4 sm:p-8 bg-[#f8f9fb]">
        <div className="crm-card p-7 sm:p-12 text-center max-w-[540px] w-full">
          <div className="w-20 h-20 rounded-full bg-emerald-50 text-emerald-600 flex items-center justify-center mx-auto mb-6">
            <CheckCircle2 size={44} />
          </div>
          <h2 className="text-2xl sm:text-3xl font-extrabold text-slate-900 mb-3 tracking-tight">{vendorInfo?.confirmationTitle || 'Booking Confirmed!'}</h2>
          <p className="text-base sm:text-lg text-slate-500 leading-relaxed whitespace-pre-line">{vendorInfo?.confirmationMessage || "Your deposit has been received and your session is securely booked. We look forward to working with you!"}</p>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-[100dvh] flex items-center justify-center p-4 sm:p-8 bg-[#f8f9fb]">
      <div className="crm-card w-full max-w-[860px] flex flex-col md:flex-row overflow-hidden p-0">
        
        {/* Left Column: Visual/Brand */}
        <div
          className="md:flex-1 text-white p-7 sm:p-10 md:p-12 flex flex-col justify-center relative"
          style={{ backgroundColor: themeColor }}
        >
          <div className="relative z-10">
            {businessLogo ? (
              <img src={businessLogo} alt={companyName} className="h-10 mb-6 sm:mb-8 object-contain" />
            ) : (
              <h1 className="text-lg sm:text-xl font-extrabold mb-6 sm:mb-8 tracking-tight">{companyName}</h1>
            )}
            
            <h2 className="text-2xl sm:text-3xl md:text-4xl font-extrabold mb-4 leading-tight tracking-tight">Let&apos;s create something beautiful.</h2>
            <p className="text-sm sm:text-base text-white/85 leading-relaxed">
              Every great portrait starts with a simple conversation. Tell me a bit about what you&apos;re looking for, and I&apos;ll send you all the details to get started.
            </p>
          </div>
        </div>

        {/* Right Column: Form */}
        <div className="md:flex-1 bg-white p-6 sm:p-10 md:p-12">
          <h3 className="text-xl sm:text-2xl font-extrabold text-slate-900 tracking-tight mb-1">Start Your Inquiry</h3>
          <p className="text-sm text-slate-500 mb-6">Takes less than 2 minutes to complete.</p>

          {error && (
            <div className="p-3.5 bg-red-50 border border-red-200 text-red-700 text-sm font-medium rounded-xl mb-5">
              {error}
            </div>
          )}

          <form onSubmit={handleSubmit} style={{ display: 'flex', flexDirection: 'column', gap: '1.25rem' }}>
            {/* Honeypot Spam Protection */}
            <input 
              type="text" 
              name="website_url" 
              style={{ display: 'none', visibility: 'hidden', opacity: 0, position: 'absolute', left: '-9999px' }} 
              tabIndex={-1} 
              autoComplete="off" 
              value={hpValue} 
              onChange={(e) => setHpValue(e.target.value)} 
            />
            <div>
              <label className="label">Full Name *</label>
              <input required name="name" value={formData.name} onChange={handleChange} type="text" className="input" placeholder="Jane Doe" />
            </div>
            <div>
              <label className="label">Email Address *</label>
              <input required name="email" value={formData.email} onChange={handleChange} type="email" className="input" placeholder="jane@example.com" />
            </div>
            <div>
              <label className="label">Phone Number</label>
              <input name="phone" value={formData.phone} onChange={handleChange} type="tel" className="input" placeholder="(555) 123-4567" />
            </div>

            <div style={{ borderTop: '1px solid #e2e8f0', margin: '1rem 0' }}></div>

            <div>
              <label className="label">Session Type *</label>
              <select required name="sessionType" value={formData.sessionType} onChange={handleChange} className="input">
                <option value="" disabled>Select a session type...</option>
                {sessionTypes.map(type => (
                  <option key={type} value={type}>{type}</option>
                ))}
              </select>
            </div>
            
            <div>
              <label className="label">Ideal Timeline</label>
              <select name="timeline" value={formData.timeline} onChange={handleChange} className="input">
                <option value="" disabled>When are you looking to shoot?</option>
                {timelines.map(time => (
                  <option key={time} value={time}>{time}</option>
                ))}
              </select>
            </div>


            <button 
              type="submit" 
              disabled={isSubmitting}
              className="btn btn-primary"
              style={{ width: '100%', marginTop: '1rem', padding: '1rem', fontSize: '1rem', backgroundColor: themeColor }}
            >
              {isSubmitting ? 'Submitting...' : 'View Pricing & Information'}
            </button>
          </form>
        </div>

      </div>
    </div>
  );
}

export default function PortraitInquiryPage() {
  return (
    <Suspense fallback={<div className="login-wrapper">Loading...</div>}>
      <InquiryFormContent />
    </Suspense>
  );
}
