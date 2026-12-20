import React, { useState, useEffect } from 'react';
import { ArrowLeft, CheckCircle2, FileText, CreditCard, Landmark, Wallet, AlertCircle } from 'lucide-react';
import PayPalCheckoutButton from '../PayPalCheckoutButton';
import SquareCheckoutButton from '../SquareCheckoutButton';
import CurrencySwitcher, { useCurrencyConverter } from '../CurrencySwitcher';

interface RetainerCheckoutProps {
  userId: string;
  inquiryId: string;
  selectedDate: string | null;
  selectedTime: string | null;
  signature: string;
  contractHtml: string;
  onBack: () => void;
  themeColor: string;
  vendorInfo: any;
  selectedPackageName?: string | null;
}

export default function RetainerCheckout({
  userId, inquiryId, selectedDate, selectedTime, signature, contractHtml, onBack, themeColor, vendorInfo, selectedPackageName
}: RetainerCheckoutProps) {
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState(false);
  const [portalLink, setPortalLink] = useState<string | null>(null);
  const [portalPin, setPortalPin] = useState<string | null>(null);
  const [copiedPin, setCopiedPin] = useState(false);
  const { currency, setCurrency, fx, enabled: fxEnabled, supportedCurrencies, convert, format, activeRate, isConverted } =
    useCurrencyConverter({ userId, inquiryId });

  const formatDisplayDate = (dateStr: string | null) => {
    if (!dateStr) return '';
    try {
      const d = new Date(dateStr + 'T00:00:00');
      return d.toLocaleDateString('en-US', { weekday: 'long', year: 'numeric', month: 'long', day: 'numeric' });
    } catch {
      return dateStr;
    }
  };

  const formattedDueDate = selectedDate ? formatDisplayDate(selectedDate) : 'date selected for the session';

  // Dynamic Retainer Amount and Package Selection
  const selectedPackage = (vendorInfo?.packages || []).find((p: any) => p.name === selectedPackageName) || null;
  const packageTotal = selectedPackage?.price ? Number(selectedPackage.price) : 0;
  const retainerAmount = vendorInfo?.retainerAmount ? Number(vendorInfo.retainerAmount) : 100;
  const balanceDue = packageTotal > retainerAmount ? packageTotal - retainerAmount : 0;

  // Determine if package supports deposit vs full payment selection
  const showPaymentChoice = packageTotal > retainerAmount;
  const [paymentChoice, setPaymentChoice] = useState<'retainer' | 'full' | null>(
    showPaymentChoice ? null : 'retainer'
  );

  const amountToPayToday = paymentChoice === 'full' ? packageTotal : retainerAmount;
  const remainingBalance = paymentChoice === 'full' ? 0 : balanceDue;

  const [selectedMethod, setSelectedMethod] = useState('');

  // Re-map payment methods based on what's active in vendorInfo
  const activeMethods = vendorInfo?.paymentMethods || [];
  const enablePaypal = vendorInfo?.enablePaypal ?? true;
  const hasPaypal = vendorInfo?.paypalClientId && enablePaypal;
  const enableSquare = vendorInfo?.enableSquare ?? false;
  const hasSquare = vendorInfo?.squareAppId && vendorInfo?.squareLocationId && enableSquare;

  // Filter or build the methods list
  const paymentMethodsList = [];
  if (activeMethods.includes('Bank Transfer') || activeMethods.includes('Bank Transfer (BACS / Wire)')) {
    paymentMethodsList.push({
      id: 'bank',
      name: 'Bank Transfer',
      icon: <Landmark size={20} />,
      details: vendorInfo?.paymentInstructions || "Please contact the studio for bank transfer details."
    });
  }
  if (activeMethods.includes('Credit Card (Stripe)')) {
    paymentMethodsList.push({
      id: 'card',
      name: 'Credit Card (Stripe)',
      icon: <CreditCard size={20} />,
      details: "You will be redirected to a secure Stripe checkout page to complete your payment.",
      isPlaceholder: true
    });
  }
  if (hasPaypal) {
    paymentMethodsList.push({
      id: 'paypal',
      name: 'PayPal',
      icon: <Wallet size={20} />,
      details: "Checkout securely with PayPal."
    });
  }
  if (hasSquare) {
    paymentMethodsList.push({
      id: 'square',
      name: 'Credit Card (Square)',
      icon: <CreditCard size={20} />,
      details: "Checkout securely with credit card via Square."
    });
  }
  if (activeMethods.includes('Venmo') || activeMethods.includes('Zelle') || activeMethods.includes('Cash App')) {
    paymentMethodsList.push({
      id: 'digital',
      name: 'Digital Wallet (Venmo / Zelle / Cash App)',
      icon: <Wallet size={20} />,
      details: `Venmo: ${vendorInfo?.venmoHandle || 'N/A'}\nZelle: ${vendorInfo?.zelleContact || 'N/A'}`
    });
  }

  // Fallback if none configured
  if (paymentMethodsList.length === 0) {
    paymentMethodsList.push({
      id: 'manual',
      name: 'Manual / Invoice Later',
      icon: <FileText size={20} />,
      details: "We will send you an invoice manually."
    });
  }

  const defaultMethodId = paymentMethodsList[0]?.id || '';
  const effectiveMethod = selectedMethod || defaultMethodId;

  useEffect(() => {
    if (!selectedMethod && defaultMethodId) {
      setSelectedMethod(defaultMethodId);
    }
  }, [selectedMethod, defaultMethodId]);

  const handleComplete = async (squareToken?: string) => {
    setIsSubmitting(true);
    setError('');

    try {
      let paymentPayload: any = {
        userId,
        inquiryId, // Custom field for portrait funnel to map to existing inquiry
        contractId: null, // New contract
        questionnaire: {
          'Event Date': selectedDate,
          'Event Time': selectedTime
        },
        pkg: selectedPackage ? { Name: selectedPackage.name, Price: packageTotal } : { Name: 'Portrait Session', Price: packageTotal || retainerAmount },
        addons: [],
        signature,
        contractHtml,
        totalAmount: packageTotal || retainerAmount,
        depositAmount: amountToPayToday,
        currency,
        fxRate: activeRate,
        paymentChoice,
        paymentMethod: effectiveMethod
      };

      if (effectiveMethod === 'square' && squareToken) {
        paymentPayload.squareToken = squareToken;
      }

      // Submit the final booking payload (Contract, Invoice, Calendar)
      const res = await fetch('/api/public-booking/submit', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(paymentPayload)
      });

      const data = await res.json();
      
      if (data.success) {
        setPortalLink(data.portalLink || null);
        setPortalPin(data.portalPin || null);
        setSuccess(true);
        // Also update the Inquiry with the exact Date
        await fetch(`/api/portrait/availability/lock`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ inquiryId, selectedDate })
        }).catch(() => {}); // Fire and forget
      } else {
        setError(data.error || 'Failed to complete booking.');
      }
    } catch (err: any) {
      setError(err.message || 'Network error occurred.');
    } finally {
      setIsSubmitting(false);
    }
  };

  if (success) {
    return (
      <div className="crm-card p-6 sm:p-12 text-center">
        <div className="w-20 h-20 rounded-full mx-auto mb-6 flex items-center justify-center bg-emerald-50 text-emerald-600">
          <CheckCircle2 size={40} />
        </div>
        <h2 className="text-2xl sm:text-3xl font-extrabold text-slate-900 mb-3 tracking-tight">You&apos;re officially booked!</h2>
        <p className="text-slate-500 text-base sm:text-lg max-w-lg mx-auto leading-relaxed mb-6">
          Your session on <strong className="text-slate-900">{new Date(selectedDate + 'T00:00:00').toLocaleDateString()}</strong> at <strong className="text-slate-900">{selectedTime}</strong> is securely locked in. A copy of your contract and receipt have been sent to your email.
        </p>
        {portalPin && (
          <div className="max-w-xs mx-auto mb-6 p-5 rounded-2xl bg-slate-50 border border-slate-200">
            <p className="text-[11px] font-bold uppercase tracking-widest text-slate-500 mb-1.5">
              Your Private Portal PIN
            </p>
            <p className="text-3xl font-extrabold tracking-[0.25em] text-slate-900 mb-3">
              {portalPin}
            </p>
            <button
              type="button"
              onClick={() => {
                navigator.clipboard.writeText(portalPin);
                setCopiedPin(true);
                setTimeout(() => setCopiedPin(false), 2000);
              }}
              className="btn-outline px-3.5 py-1.5 text-xs"
            >
              {copiedPin ? 'PIN Copied!' : 'Copy PIN'}
            </button>
          </div>
        )}
        {portalLink && (
          <a
            href={portalLink}
            className="inline-flex items-center justify-center px-6 py-3 rounded-xl text-white text-sm font-bold no-underline transition-opacity hover:opacity-95"
            style={{ backgroundColor: themeColor }}
          >
            Access Your Client Portal →
          </a>
        )}
      </div>
    );
  }

  return (
    <div className="crm-card p-5 sm:p-8 md:p-10">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 mb-6 sm:mb-8">
        <div>
          <h2 className="text-2xl sm:text-3xl font-extrabold text-slate-900 mb-1.5 tracking-tight">Secure Your Date</h2>
          <p className="text-sm sm:text-base text-slate-500">Submit the non-refundable retainer to permanently lock your calendar slot.</p>
        </div>
        <div className="shrink-0">
          <CurrencySwitcher
            currency={currency}
            onChange={setCurrency}
            supportedCurrencies={supportedCurrencies}
            fx={fx}
            enabled={fxEnabled}
          />
        </div>
      </div>

      {showPaymentChoice && (
        <div className="mb-8 border-b border-slate-100 pb-8">
          <h3 className="text-xs font-bold text-slate-700 uppercase tracking-wider mb-4">
            Choose Payment Option
          </h3>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            {/* Pay Retainer Option */}
            <div 
              role="button"
              tabIndex={0}
              onClick={() => setPaymentChoice('retainer')}
              onKeyDown={(e) => { if (e.key === 'Enter' || e.key === ' ') setPaymentChoice('retainer'); }}
              className="p-5 sm:p-6 rounded-2xl border-2 cursor-pointer transition-all text-left outline-none"
              style={{
                backgroundColor: paymentChoice === 'retainer' ? '#ffffff' : '#f8fafc',
                borderColor: paymentChoice === 'retainer' ? themeColor : '#e2e8f0',
                boxShadow: paymentChoice === 'retainer' ? '0 10px 25px -5px rgba(0, 0, 0, 0.06)' : 'none',
              }}
            >
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '0.75rem' }}>
                <h4 style={{ fontSize: '1.125rem', fontWeight: 800, color: '#1e293b', margin: 0 }}>Pay Retainer</h4>
                <div style={{
                  width: '1.25rem', height: '1.25rem', borderRadius: '9999px', border: '2px solid', display: 'flex', alignItems: 'center', justifyContent: 'center',
                  borderColor: paymentChoice === 'retainer' ? themeColor : '#cbd5e1',
                  backgroundColor: paymentChoice === 'retainer' ? themeColor : 'transparent'
                }}>
                  {paymentChoice === 'retainer' && <div style={{ width: '0.5rem', height: '0.5rem', borderRadius: '9999px', backgroundColor: 'white' }} />}
                </div>
              </div>
              <div style={{ fontSize: '1.875rem', fontWeight: 900, color: '#0f172a', marginBottom: '0.5rem' }}>
                {format(retainerAmount, { decimals: 2 })}
              </div>
              <p style={{ fontSize: '0.875rem', color: '#64748b', lineHeight: 1.45, margin: 0 }}>
                Secure your slot now. The remaining balance of {format(balanceDue, { decimals: 2 })} will be due {formattedDueDate}.
              </p>
            </div>

            {/* Pay in Full Option */}
            <div 
              role="button"
              tabIndex={0}
              onClick={() => setPaymentChoice('full')}
              onKeyDown={(e) => { if (e.key === 'Enter' || e.key === ' ') setPaymentChoice('full'); }}
              className="p-5 sm:p-6 rounded-2xl border-2 cursor-pointer transition-all text-left outline-none"
              style={{
                backgroundColor: paymentChoice === 'full' ? '#ffffff' : '#f8fafc',
                borderColor: paymentChoice === 'full' ? themeColor : '#e2e8f0',
                boxShadow: paymentChoice === 'full' ? '0 10px 25px -5px rgba(0, 0, 0, 0.06)' : 'none',
              }}
            >
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '0.75rem' }}>
                <h4 style={{ fontSize: '1.125rem', fontWeight: 800, color: '#1e293b', margin: 0 }}>Pay in Full</h4>
                <div style={{
                  width: '1.25rem', height: '1.25rem', borderRadius: '9999px', border: '2px solid', display: 'flex', alignItems: 'center', justifyContent: 'center',
                  borderColor: paymentChoice === 'full' ? themeColor : '#cbd5e1',
                  backgroundColor: paymentChoice === 'full' ? themeColor : 'transparent'
                }}>
                  {paymentChoice === 'full' && <div style={{ width: '0.5rem', height: '0.5rem', borderRadius: '9999px', backgroundColor: 'white' }} />}
                </div>
              </div>
              <div style={{ fontSize: '1.875rem', fontWeight: 900, color: '#0f172a', marginBottom: '0.5rem' }}>
                {format(packageTotal, { decimals: 2 })}
              </div>
              <p style={{ fontSize: '0.875rem', color: '#64748b', lineHeight: 1.45, margin: 0 }}>
                Complete payment today. No future transactions or balance reminders.
              </p>
            </div>
          </div>
        </div>
      )}

      {paymentChoice === null ? (
        <div style={{ textAlign: 'center', padding: '3.5rem 1.5rem', border: '2px dashed #e2e8f0', borderRadius: '1rem', color: '#64748b', backgroundColor: '#f8fafc', marginBottom: '2.5rem' }}>
          <CreditCard size={40} style={{ margin: '0 auto 1rem', opacity: 0.6, color: themeColor }} />
          <h4 style={{ fontSize: '1.125rem', fontWeight: 700, color: '#1e293b', marginBottom: '0.5rem' }}>Select a payment option to continue</h4>
          <p style={{ fontSize: '0.875rem', maxWidth: '24rem', margin: '0 auto', lineHeight: 1.5 }}>Choose whether you want to pay the retainer or the full amount to see the available payment methods.</p>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6 mb-8">
          
          {/* Invoice Summary */}
          <div className="bg-slate-50 p-5 sm:p-6 rounded-2xl border border-slate-200">
            <h3 style={{ fontSize: '0.875rem', fontWeight: 700, color: '#1e293b', textTransform: 'uppercase', letterSpacing: '0.05em', marginBottom: '1.5rem', borderBottom: '1px solid #e2e8f0', paddingBottom: '1rem' }}>Invoice Summary</h3>
            
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1rem', color: '#475569', fontWeight: 500 }}>
              <span>{selectedPackage?.name || 'Portrait Session'}</span>
              <span>{packageTotal ? format(packageTotal, { decimals: 2 }) : 'TBD'}</span>
            </div>
            
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1.5rem', color: '#64748b', fontSize: '0.875rem' }}>
              <span>Date Lock ({new Date(selectedDate + 'T00:00:00').toLocaleDateString()})</span>
              <span>Included</span>
            </div>

            {packageTotal > 0 && (
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1.5rem', color: '#64748b', fontSize: '0.875rem' }}>
                <span>Remaining Balance (Due Later)</span>
                <span>{format(remainingBalance, { decimals: 2 })}</span>
              </div>
            )}
            
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', paddingTop: '1.5rem', borderTop: '1px solid #e2e8f0', fontWeight: 900, fontSize: '1.25rem', color: '#1e293b' }}>
              <span>{paymentChoice === 'full' ? 'Total Due Today' : 'Retainer Due Today'}</span>
              <div style={{ textAlign: 'right' }}>
                <div>{format(amountToPayToday, { decimals: 2 })}</div>
                {isConverted && (
                  <div style={{ fontSize: '0.75rem', fontWeight: 500, color: '#64748b' }}>
                    ${amountToPayToday.toFixed(2)} USD base
                  </div>
                )}
              </div>
            </div>
          </div>

          {/* Payment Methods */}
          <div>
            <h3 style={{ fontSize: '0.875rem', fontWeight: 700, color: '#1e293b', textTransform: 'uppercase', letterSpacing: '0.05em', marginBottom: '1.5rem', borderBottom: '1px solid #e2e8f0', paddingBottom: '1rem', display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
              Select Payment Method
            </h3>
            
            <div style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
              {paymentMethodsList.map(method => (
                <div 
                  key={method.id}
                  onClick={() => setSelectedMethod(method.id)}
                  className="p-4 rounded-xl border-2 cursor-pointer transition-all flex flex-col"
                  style={effectiveMethod === method.id ? { backgroundColor: '#f8fafc', borderColor: themeColor } : { borderColor: '#f1f5f9', backgroundColor: 'transparent' }}
                >
                  <div className={`flex items-center gap-3 font-bold text-slate-900 ${effectiveMethod === method.id ? 'mb-2' : ''}`}>
                    <div className="p-2 bg-white rounded-lg border border-slate-100 shadow-xs flex items-center justify-center shrink-0" style={{ color: themeColor }}>
                      {method.icon}
                    </div>
                    <span className="text-sm sm:text-base">{method.name}</span>
                  </div>
                  {effectiveMethod === method.id && (
                    <div className="mt-1 text-sm text-slate-600 whitespace-pre-wrap bg-white p-3.5 rounded-lg border border-slate-100">
                      {method.details}
                    </div>
                  )}
                </div>
              ))}
            </div>
          </div>

        </div>
      )}

      {error && (
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '0.5rem', color: '#dc2626', fontSize: '0.875rem', fontWeight: 700, backgroundColor: '#fef2f2', padding: '1rem', borderRadius: '0.75rem', marginBottom: '2rem' }}>
          <AlertCircle size={18} /> {error}
        </div>
      )}

      <div className="flex flex-col-reverse sm:flex-row sm:justify-between sm:items-center gap-4 pt-6 border-t border-slate-100">
        <button
          type="button"
          onClick={onBack}
          disabled={isSubmitting}
          className="flex items-center justify-center gap-2 px-5 py-3 rounded-xl text-slate-600 hover:bg-slate-100 text-sm font-bold uppercase tracking-wide transition-colors cursor-pointer disabled:opacity-50"
        >
          <ArrowLeft size={17} /> Back
        </button>

        {paymentChoice !== null && (
          <div className="w-full sm:w-auto sm:min-w-[240px]">
            {effectiveMethod === 'paypal' ? (
              <PayPalCheckoutButton
                clientId={vendorInfo?.paypalClientId}
                amount={convert(amountToPayToday)}
                currency={currency}
                description={`Retainer for ${selectedPackageName || 'Portrait Session'}`}
                onSuccess={() => handleComplete()}
                onError={() => setError('PayPal payment failed.')}
              />
            ) : effectiveMethod === 'square' ? (
              <SquareCheckoutButton
                appId={vendorInfo?.squareAppId}
                locationId={vendorInfo?.squareLocationId}
                amount={convert(amountToPayToday)}
                currency={currency}
                onSuccess={async (token) => {
                  await handleComplete(token);
                }}
                onError={(err) => setError(err.message || 'Square payment failed.')}
              />
            ) : (
              <button
                type="button"
                onClick={() => handleComplete()}
                disabled={isSubmitting}
                className="w-full px-6 py-3.5 rounded-xl text-white text-sm sm:text-base font-bold flex items-center justify-center gap-2 cursor-pointer transition-opacity hover:opacity-95 disabled:opacity-65 disabled:cursor-not-allowed"
                style={{ backgroundColor: themeColor }}
              >
                {isSubmitting ? 'Processing...' : 'Confirm & Book Session'}
                {!isSubmitting && <CheckCircle2 size={19} />}
              </button>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
