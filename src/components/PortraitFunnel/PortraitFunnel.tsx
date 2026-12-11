'use client';
import React, { useState, useEffect } from 'react';
import { useSearchParams } from 'next/navigation';
import { Check, ArrowLeft, Calendar, FileSignature, CreditCard } from 'lucide-react';
import CalendarPicker from './CalendarPicker';
import PortraitContract from './PortraitContract';
import RetainerCheckout from './RetainerCheckout';

export default function PortraitFunnel() {
  const [currentStep, setCurrentStep] = useState(1);
  const [loading, setLoading] = useState(true);
  const [vendorInfo, setVendorInfo] = useState<any>(null);
  const [bookedDates, setBookedDates] = useState<string[]>([]);
  const [contactName, setContactName] = useState<string>('');
  const searchParams = useSearchParams();
  
  const urlUserId = searchParams.get('userId');
  const inquiryId = searchParams.get('inquiryId');

  // Funnel State
  const [resolvedUserId, setResolvedUserId] = useState<string | null>(urlUserId);
  const [selectedDate, setSelectedDate] = useState<string | null>(null);
  const [selectedTime, setSelectedTime] = useState<string | null>(null);
  const [signature, setSignature] = useState('');
  const [contractHtml, setContractHtml] = useState('');

  useEffect(() => {
    // If there is no inquiryId, we still can't proceed (as portrait booking requires one)
    if (!inquiryId) {
      setLoading(false);
      return;
    }

    const customDomain = window.location.hostname;

    const fetchVendorInfo = fetch(`/api/public-booking?type=portrait_settings&customDomain=${customDomain}${urlUserId ? `&userId=${urlUserId}` : ''}`)
      .then(res => res.json())
      .then(data => { 
        if (data.success) {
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
      .catch(() => {});

    // For availability and inquiry details, we can use the domain as well.
    const fetchAvailability = fetch(`/api/portrait/availability?customDomain=${customDomain}${urlUserId ? `&userId=${urlUserId}` : ''}`)
      .then(res => res.json())
      .then(data => { if (data.success) setBookedDates(data.bookedDates); })
      .catch(() => {});

    const fetchInquiryDetails = fetch(`/api/public-booking?type=inquiry_details&inquiryId=${inquiryId}&customDomain=${customDomain}${urlUserId ? `&userId=${urlUserId}` : ''}`)
      .then(res => res.json())
      .then(data => { if (data.success) setContactName(data.inquiryDetails.contactName); })
      .catch(() => {});

    Promise.all([fetchVendorInfo, fetchAvailability, fetchInquiryDetails]).finally(() => setLoading(false));
  }, [urlUserId, inquiryId]);

  if (loading) {
    return (
      <div className="min-h-[100dvh] flex items-center justify-center bg-[#f8f9fb] p-4">
        <div className="flex flex-col items-center gap-3">
          <div className="w-9 h-9 rounded-full border-[3px] border-slate-200 border-t-teal-700 animate-spin" />
          <p className="text-sm font-medium text-slate-500">Loading booking steps...</p>
        </div>
      </div>
    );
  }

  if (!resolvedUserId || !inquiryId) {
    return (
      <div className="min-h-[100dvh] flex items-center justify-center bg-[#f8f9fb] p-4">
        <div className="crm-card max-w-md w-full p-8 text-center">
          <h2 className="text-xl font-bold text-slate-900 mb-2">Invalid Link</h2>
          <p className="text-sm text-slate-500">This portrait booking link is incomplete or expired. Please contact your studio for a fresh link.</p>
        </div>
      </div>
    );
  }

  const steps = [
    { label: 'Select Date', icon: Calendar },
    { label: 'Contract', icon: FileSignature },
    { label: 'Retainer', icon: CreditCard }
  ];

  const themeColor = vendorInfo?.brandColor || vendorInfo?.Brand_Color || '#0f766e';

  return (
    <div className="min-h-[100dvh] bg-[#f8f9fb] pb-16 overflow-x-hidden">
      {/* Top Progress Bar */}
      <div className="bg-white/95 backdrop-blur border-b border-slate-200/80 sticky top-0 z-30 pt-[env(safe-area-inset-top)]">
        <div className="max-w-[896px] mx-auto flex items-center justify-between gap-2 px-4 sm:px-6 py-3.5">
          {steps.map((step, idx) => {
            const stepNum = idx + 1;
            const isActive = currentStep === stepNum;
            const isPast = currentStep > stepNum;

            return (
              <div
                key={step.label}
                className={`flex items-center ${isActive || isPast ? 'opacity-100' : 'opacity-45'} ${idx < steps.length - 1 ? 'flex-1 sm:flex-initial' : ''}`}
              >
                <div
                  className="w-8 h-8 rounded-full flex items-center justify-center text-xs font-extrabold shrink-0 shadow-xs transition-colors"
                  style={{
                    backgroundColor: isPast ? themeColor : isActive ? '#0f172a' : '#e2e8f0',
                    color: isPast || isActive ? '#fff' : '#64748b',
                  }}
                >
                  {isPast ? <Check size={14} /> : stepNum}
                </div>
                <span className="hidden sm:inline ml-2.5 text-sm font-bold text-slate-900 whitespace-nowrap">
                  {step.label}
                </span>
                {idx < steps.length - 1 && (
                  <div
                    className="h-0.5 flex-1 sm:w-10 sm:flex-none mx-2 sm:mx-4 rounded-full transition-colors"
                    style={{ backgroundColor: isPast ? themeColor : '#e2e8f0' }}
                  />
                )}
              </div>
            );
          })}
        </div>
        <div className="sm:hidden text-center pb-2.5 px-4 text-xs font-semibold text-slate-600">
          Step {currentStep} of {steps.length}: <span className="text-slate-900">{steps[currentStep - 1]?.label}</span>
        </div>
      </div>

      <div className="max-w-[896px] mx-auto mt-6 sm:mt-8 px-4 sm:px-6">
        {currentStep === 1 && (
          <CalendarPicker 
            bookedDates={bookedDates}
            selectedDate={selectedDate}
            selectedTime={selectedTime}
            onSelect={(date, time) => {
              setSelectedDate(date);
              setSelectedTime(time);
            }}
            onNext={() => setCurrentStep(2)}
            themeColor={themeColor}
          />
        )}

        {currentStep === 2 && (
          <PortraitContract 
            userId={resolvedUserId}
            inquiryId={inquiryId}
            contactName={contactName}
            selectedDate={selectedDate}
            selectedTime={selectedTime}
            signature={signature}
            setSignature={setSignature}
            setContractHtml={setContractHtml}
            onNext={() => setCurrentStep(3)}
            onBack={() => setCurrentStep(1)}
            themeColor={themeColor}
            vendorInfo={vendorInfo}
          />
        )}

        {currentStep === 3 && (
          <RetainerCheckout 
            userId={resolvedUserId}
            inquiryId={inquiryId}
            selectedDate={selectedDate}
            selectedTime={selectedTime}
            signature={signature}
            contractHtml={contractHtml}
            onBack={() => setCurrentStep(2)}
            themeColor={themeColor}
            vendorInfo={vendorInfo}
            selectedPackageName={searchParams.get('package')}
          />
        )}
      </div>
    </div>
  );
}
