'use client';
import React, { useState, useEffect, Suspense } from 'react';
import { useSearchParams, useRouter } from 'next/navigation';
import { ArrowRight, CheckCircle2, Star, Calendar, FileSignature, CreditCard } from 'lucide-react';
import Link from 'next/link';

function WelcomeGuideContent() {
  const searchParams = useSearchParams();
  const urlUserId = searchParams.get('userId');
  const inquiryId = searchParams.get('inquiryId');
  
  const [vendorInfo, setVendorInfo] = useState<any>(null);
  const [resolvedUserId, setResolvedUserId] = useState<string | null>(urlUserId);
  const [loading, setLoading] = useState<boolean>(Boolean(inquiryId));
  const [selectedPackage, setSelectedPackage] = useState<string | null>(null);

  useEffect(() => {
    if (!inquiryId) {
      setLoading(false);
      return;
    }
    const customDomain = window.location.hostname;
    const fetchUrl = `/api/public-booking?type=portrait_settings&customDomain=${customDomain}${urlUserId ? `&userId=${urlUserId}` : ''}`;
    fetch(fetchUrl)
      .then(res => res.json())
      .then(data => {
        if (data.success && data.settings) {
          setVendorInfo(data.settings);
          if (data.userId) setResolvedUserId(data.userId);
          document.title = `${data.settings.companyName || 'Portrait Studio'} | Booking Process`;
          let metaDesc = document.querySelector('meta[name="description"]');
          if (!metaDesc) {
            metaDesc = document.createElement('meta');
            metaDesc.setAttribute('name', 'description');
            document.head.appendChild(metaDesc);
          }
          metaDesc.setAttribute('content', 'Booking Process');
        }
      })
      .catch(console.error)
      .finally(() => setLoading(false));
  }, [urlUserId, inquiryId]);

  if (loading) {
    return (
      <div className="min-h-[100dvh] flex items-center justify-center bg-[#f8f9fb] p-4">
        <div className="flex flex-col items-center gap-3">
          <div className="w-9 h-9 rounded-full border-[3px] border-slate-200 border-t-teal-700 animate-spin" />
          <p className="text-sm text-slate-500 font-medium">Loading your guide...</p>
        </div>
      </div>
    );
  }

  if (!resolvedUserId || !inquiryId) {
    return (
      <div className="min-h-[100dvh] flex items-center justify-center bg-[#f8f9fb] p-4">
        <div className="crm-card max-w-md w-full p-8 text-center">
          <h2 className="text-xl font-bold text-slate-900 mb-2">Invalid Link</h2>
          <p className="text-sm text-slate-500">This guide requires a valid booking link.</p>
        </div>
      </div>
    );
  }

  const themeColor = vendorInfo?.brandColor || '#0f766e';
  const companyName = vendorInfo?.companyName || 'Portrait Sessions';

  return (
    <div className="min-h-[100dvh] bg-[#f8f9fb] text-slate-900 overflow-x-hidden">
      
      {/* Navigation / Header */}
      <nav className="fixed w-full top-0 z-50 bg-white/90 backdrop-blur-md border-b border-slate-200/80 pt-[env(safe-area-inset-top)]">
        <div className="max-w-[1024px] mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-3">
          <div className="font-extrabold text-base sm:text-lg tracking-tight truncate">
            {companyName}
          </div>
          <Link 
            href={`/portrait/book?inquiryId=${inquiryId}${resolvedUserId ? `&userId=${resolvedUserId}` : ''}`}
            className="text-white font-bold text-xs sm:text-sm px-4 sm:px-5 py-2 rounded-full no-underline shrink-0 transition-opacity hover:opacity-95"
            style={{ backgroundColor: themeColor, boxShadow: `0 4px 14px 0 ${themeColor}40` }}
          >
            Book Now
          </Link>
        </div>
      </nav>

      {/* Hero Section */}
      <header className="relative w-full min-h-[88dvh] flex items-center justify-center overflow-hidden bg-slate-900">
        {/* Background Image */}
        {vendorInfo?.welcomeHeroPhotoUrl && (
          <img
            src={vendorInfo.welcomeHeroPhotoUrl}
            alt="Hero"
            style={{
              position: 'absolute', inset: 0, width: '100%', height: '100%',
              objectFit: 'cover', objectPosition: 'center',
            }}
          />
        )}
        {/* Overlay */}
        <div style={{
          position: 'absolute', inset: 0,
          background: vendorInfo?.welcomeHeroPhotoUrl
            ? 'linear-gradient(to bottom, rgba(0,0,0,0.4) 0%, rgba(0,0,0,0.65) 100%)'
            : 'linear-gradient(135deg, #0f172a 0%, #1e3a5f 50%, #0f172a 100%)',
        }} />
        {/* Content */}
        <div style={{
          position: 'relative', zIndex: 10, textAlign: 'center',
          padding: '8rem 1.5rem 5rem', maxWidth: '800px', margin: '0 auto',
        }}>
          <div style={{
            display: 'inline-block', marginBottom: '1.5rem',
            fontSize: '0.75rem', fontWeight: 800, textTransform: 'uppercase',
            letterSpacing: '0.25em', color: 'rgba(255,255,255,0.65)',
          }}>
            {companyName}
          </div>
          <h1 style={{
            fontWeight: 900, letterSpacing: '-0.04em', color: 'white',
            marginBottom: '1.5rem', fontSize: 'clamp(2.5rem, 6vw, 4rem)', lineHeight: 1.1,
          }}>
            {vendorInfo?.welcomeHeroHeadline || 'Welcome to the Experience.'}
          </h1>
          <p style={{
            fontSize: '1.25rem', color: 'rgba(255,255,255,0.75)',
            fontWeight: 400, lineHeight: 1.7, marginBottom: '2.5rem', maxWidth: '600px', margin: '0 auto 2.5rem',
          }}>
            {vendorInfo?.welcomeHeroSubheadline || 'Thank you for inquiring! This guide outlines our signature style, transparent pricing, and the simple three-step process to secure your session.'}
          </p>
          <Link
            href={`/portrait/book?inquiryId=${inquiryId}${resolvedUserId ? `&userId=${resolvedUserId}` : ''}`}
            style={{
              display: 'inline-flex', alignItems: 'center', gap: '0.5rem',
              fontSize: '1rem', fontWeight: 700, padding: '1rem 2rem',
              borderRadius: '9999px', backgroundColor: themeColor, color: 'white',
              textDecoration: 'none', boxShadow: `0 10px 30px -5px ${themeColor}80`,
              border: '2px solid rgba(255,255,255,0.2)',
            }}
          >
            Book Your Session <ArrowRight size={18} />
          </Link>
        </div>
        {/* Scroll indicator */}
        <div style={{
          position: 'absolute', bottom: '2rem', left: '50%', transform: 'translateX(-50%)',
          display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '0.5rem',
          color: 'rgba(255,255,255,0.4)', fontSize: '0.75rem', fontWeight: 600,
          textTransform: 'uppercase', letterSpacing: '0.1em',
        }}>
          <span>Scroll to explore</span>
          <div style={{
            width: '1px', height: '2rem',
            background: 'linear-gradient(to bottom, rgba(255,255,255,0.4), transparent)',
          }} />
        </div>
      </header>

      {/* Feature / Style Section */}
      <section className="bg-white border-y border-slate-100 py-14 sm:py-20 px-4 sm:px-6">
        <div className="max-w-[1024px] mx-auto grid grid-cols-1 lg:grid-cols-2 gap-8 lg:gap-12 items-center">
          <div className="h-[340px] sm:h-[460px] lg:h-[540px] rounded-2xl overflow-hidden relative shadow-lg bg-slate-100">
            {vendorInfo && (
              <img 
                src={vendorInfo.stylePhotoUrl || "https://images.unsplash.com/photo-1494790108377-be9c29b29330?q=80&w=1887&auto=format&fit=crop"}
                alt="Portrait Style" 
                className="w-full h-full object-cover absolute inset-0"
              />
            )}
          </div>
          <div>
            <div style={{ fontSize: '0.75rem', fontWeight: 800, textTransform: 'uppercase', letterSpacing: '0.2em', color: '#94a3b8', marginBottom: '1rem' }}>Our Signature Style</div>
            <h2 style={{ fontSize: '2.25rem', fontWeight: 900, letterSpacing: '-0.025em', color: '#0f172a', marginBottom: '1.5rem' }}>
              {vendorInfo?.styleHeading || 'Candid. Timeless. Authentic.'}
            </h2>
            <p style={{ color: '#475569', fontSize: '1.125rem', lineHeight: 1.6, marginBottom: '2rem' }}>
              {vendorInfo?.styleDescription || 'We specialize in capturing raw, authentic moments rather than stiff poses. Our editing style relies on true-to-life colors with a subtle cinematic warmth, ensuring your portraits look beautiful decades from now.'}
            </p>
            <ul style={{ listStyle: 'none', padding: 0, margin: 0, display: 'flex', flexDirection: 'column', gap: '1rem' }}>
              {(vendorInfo?.styleBullets || [
                'Natural light prioritization',
                'Guided, movement-based posing',
                'True-to-color editing aesthetic',
                'Focus on genuine emotion'
              ]).map((item: string, idx: number) => (
                <li key={idx} style={{ display: 'flex', alignItems: 'flex-start', gap: '0.75rem' }}>
                  <CheckCircle2 size={20} style={{ color: themeColor, marginTop: '0.25rem' }} />
                  <span style={{ color: '#334155', fontWeight: 500 }}>{item}</span>
                </li>
              ))}
            </ul>
          </div>
        </div>
      </section>

      {/* Pricing Transparency */}
      <section className="py-14 sm:py-20 px-4 sm:px-6 max-w-[1024px] mx-auto text-center">
        <div className="text-xs font-extrabold uppercase tracking-[0.2em] text-slate-400 mb-3">The Investment</div>
        <h2 className="text-2xl sm:text-4xl font-extrabold tracking-tight text-slate-900 mb-4 text-balance">
          Transparent, all-inclusive pricing.
        </h2>
        <p className="text-slate-500 text-base sm:text-lg mb-10 sm:mb-14 max-w-2xl mx-auto">
          No hidden fees or post-shoot sales sessions. Every package includes your high-resolution digital files and printing rights.
        </p>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-6 text-left items-stretch">
          {(vendorInfo?.packages || [
            { name: 'The Mini', price: 350, description: 'Perfect for quick updates or headshots.', features: ['30 Minute Session', '15 Edited Images', '1 Location'], featured: false },
            { name: 'The Classic', price: 650, description: 'The ideal balance for families and couples.', features: ['60 Minute Session', '50+ Edited Images', 'Up to 2 Outfits'], featured: true },
            { name: 'The Extended', price: 950, description: 'For editorial or multi-location shoots.', features: ['2 Hour Session', '100+ Edited Images', 'Multiple Locations'], featured: false }
          ]).map((pkg: any, idx: number) => {
            const isSelected = selectedPackage === pkg.name;
            return (
              <div 
                key={idx} 
                onClick={() => setSelectedPackage(pkg.name)}
                className={`p-6 sm:p-8 rounded-2xl relative cursor-pointer transition-all flex flex-col ${pkg.featured ? 'md:-translate-y-3 shadow-xl' : ''}`}
                style={{ 
                  backgroundColor: pkg.featured ? '#0f172a' : 'white', 
                  color: pkg.featured ? 'white' : '#1e293b', 
                  boxShadow: isSelected ? `0 0 0 3px ${themeColor}` : undefined, 
                  border: isSelected ? `2px solid ${themeColor}` : '1px solid #e2e8f0',
                }}
              >
                {pkg.featured && (
                  <div style={{ position: 'absolute', top: 0, right: '2rem', transform: 'translateY(-50%)', backgroundColor: '#facc15', color: '#713f12', fontSize: '0.75rem', fontWeight: 800, textTransform: 'uppercase', letterSpacing: '0.05em', padding: '0.25rem 0.75rem', borderRadius: '9999px', display: 'flex', alignItems: 'center', gap: '0.25rem' }}>
                    <Star size={12}/> Most Popular
                  </div>
                )}
                {isSelected && (
                  <div style={{ position: 'absolute', top: '-0.75rem', left: '2rem', backgroundColor: themeColor, color: 'white', fontSize: '0.75rem', fontWeight: 800, textTransform: 'uppercase', letterSpacing: '0.05em', padding: '0.25rem 0.75rem', borderRadius: '9999px', display: 'flex', alignItems: 'center', gap: '0.25rem', boxShadow: '0 4px 6px -1px rgba(0,0,0,0.1)' }}>
                    <CheckCircle2 size={12}/> Selected
                  </div>
                )}
                <h3 style={{ fontSize: '1.25rem', fontWeight: 800, marginBottom: '0.5rem', color: pkg.featured ? 'white' : '#1e293b' }}>{pkg.name}</h3>
                <div style={{ fontSize: '1.875rem', fontWeight: 900, marginBottom: '1rem', color: pkg.featured ? 'white' : '#0f172a' }}>${pkg.price}</div>
                <p style={{ color: pkg.featured ? '#94a3b8' : '#64748b', fontSize: '0.875rem', marginBottom: '1.5rem' }}>{pkg.description}</p>
                <ul style={{ listStyle: 'none', padding: 0, display: 'flex', flexDirection: 'column', gap: '0.75rem', fontSize: '0.875rem', fontWeight: 500, color: pkg.featured ? 'rgba(255,255,255,0.9)' : '#334155', marginBottom: '2rem' }}>
                  {pkg.features.map((feature: string, fIdx: number) => (
                    <li key={fIdx} style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                      <CheckCircle2 size={16} color={pkg.featured ? "rgba(255,255,255,0.3)" : "#cbd5e1"}/> {feature}
                    </li>
                  ))}
                </ul>
              </div>
            );
          })}
        </div>
      </section>

      {/* How It Works / The Triple Threat */}
      <section className="py-14 sm:py-20 px-4 sm:px-6 bg-slate-900 text-white">
        <div className="max-w-[1024px] mx-auto">
          <div className="text-center mb-10 sm:mb-14">
            <h2 className="text-2xl sm:text-4xl font-extrabold tracking-tight mb-3">
              {vendorInfo?.whatsNextHeading || "What happens next?"}
            </h2>
            <p className="text-slate-400 text-base sm:text-lg">
              {vendorInfo?.whatsNextSub || 'Booking your session is a seamless, 3-step process.'}
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
            {(vendorInfo?.whatsNextSteps || [
              { title: 'Pick Your Date', description: 'View my real-time calendar and select the exact date and time that works for you.' },
              { title: 'Sign Digitally', description: 'Review and sign your digital contract instantly to secure the legalities.' },
              { title: 'Pay Retainer', description: 'Submit your non-refundable retainer securely. Your date is officially locked in!' },
            ]).map((step: any, idx: number) => {
              const icons = [<Calendar key={0} size={100} />, <FileSignature key={1} size={100} />, <CreditCard key={2} size={100} />];
              return (
                <div key={idx} style={{ backgroundColor: 'rgba(255,255,255,0.05)', border: '1px solid rgba(255,255,255,0.1)', padding: '2rem', borderRadius: '1.5rem', position: 'relative', overflow: 'hidden' }}>
                  <div style={{ position: 'absolute', top: 0, right: 0, padding: '2rem', opacity: 0.1 }}>
                    {icons[idx % 3]}
                  </div>
                  <div style={{ width: '3rem', height: '3rem', borderRadius: '1rem', backgroundColor: 'rgba(255,255,255,0.1)', display: 'flex', alignItems: 'center', justifyContent: 'center', color: 'white', marginBottom: '1.5rem', fontWeight: 900, fontSize: '1.25rem', position: 'relative', zIndex: 10 }}>{idx + 1}</div>
                  <h3 style={{ fontSize: '1.25rem', fontWeight: 800, marginBottom: '0.75rem', position: 'relative', zIndex: 10 }}>{step.title}</h3>
                  <p style={{ color: '#94a3b8', lineHeight: 1.6, fontSize: '0.875rem', position: 'relative', zIndex: 10 }}>{step.description}</p>
                </div>
              );
            })}
          </div>
        </div>
      </section>

      {/* Final CTA */}
      <section className="py-16 sm:py-24 px-4 sm:px-6 text-center bg-[#f8f9fb]">
        <h2 className="text-2xl sm:text-4xl font-extrabold tracking-tight text-slate-900 mb-4 text-balance">
          Ready to make it official?
        </h2>
        <p className="text-slate-500 text-base sm:text-lg mb-8 max-w-xl mx-auto">
          Click below to access our live calendar and secure your session immediately.
        </p>
        <Link 
          href={`/portrait/book?inquiryId=${inquiryId}${resolvedUserId ? `&userId=${resolvedUserId}` : ''}${selectedPackage ? `&package=${encodeURIComponent(selectedPackage)}` : ''}`}
          className="inline-flex items-center justify-center gap-2 text-base sm:text-lg font-extrabold px-8 py-4 rounded-full text-white no-underline transition-opacity hover:opacity-95"
          style={{ backgroundColor: themeColor, boxShadow: `0 4px 14px 0 ${themeColor}60` }}
        >
          Book Your Session Now <ArrowRight size={18} />
        </Link>
      </section>

    </div>
  );
}

export default function PortraitWelcomePage() {
  return (
    <Suspense fallback={<div className="login-wrapper">Loading Guide...</div>}>
      <WelcomeGuideContent />
    </Suspense>
  );
}
