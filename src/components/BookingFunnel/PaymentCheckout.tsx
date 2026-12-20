'use client';
import React, { useState } from 'react';
import { Lock, ArrowLeft, CheckCircle, AlertCircle, CreditCard, Building2, Smartphone, Wallet, FileText } from 'lucide-react';
import PayPalCheckoutButton from '@/components/PayPalCheckoutButton';
import SquareCheckoutButton from '@/components/SquareCheckoutButton';
import PaymentInstruction from '@/components/PaymentInstruction';
import CurrencySwitcher, { useCurrencyConverter } from '@/components/CurrencySwitcher';
import { useSearchParams } from 'next/navigation';

interface Props {
  questionnaire: any;
  pkg: any;
  addons: any[];
  signature: string;
  contractHtml: string;
  onBack: () => void;
  funnelSettings: any;
  userId?: string | null;
}

function PaymentIcon({ iconId }: { iconId: string }) {
  if (iconId === 'card')  return <CreditCard size={20} />;
  if (iconId === 'square') return <CreditCard size={20} />;
  if (iconId === 'bank')  return <Building2 size={20} />;
  if (iconId === 'zelle') return <Smartphone size={20} />;
  if (iconId === 'paypal') return <Wallet size={20} />;
  return <CreditCard size={20} />;
}

export default function PaymentCheckout({ questionnaire, pkg, addons, signature, contractHtml, onBack, funnelSettings, userId: propUserId }: Props) {
  const searchParams = useSearchParams();
  const userId = propUserId || searchParams.get('userId');
  const fxState = useCurrencyConverter({ userId });
  const { currency, setCurrency, fx, enabled: fxEnabled, supportedCurrencies, convert, format, activeRate, isConverted } = fxState;

  const [selectedMethodId, setSelectedMethodId] = useState<string>('');
  const [isProcessing, setIsProcessing] = useState(false);
  const [success, setSuccess] = useState(false);
  const [portalLink, setPortalLink] = useState<string | null>(null);
  const [portalPin, setPortalPin] = useState<string | null>(null);
  const [copiedPin, setCopiedPin] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [hpValue, setHpValue] = useState('');
  
  const [receiptFile, setReceiptFile] = useState<File | null>(null);
  const [receiptUrl, setReceiptUrl] = useState('');

  // ── Pricing ──────────────────────────────────────────────────────────────
  const pkgPrice  = pkg?.Price || 0;
  const addonsTotal = addons.reduce((sum, a) => sum + (a.price || 0), 0);
  const total     = pkgPrice + addonsTotal;

  // Retainer: fixed amount OR percent of total
  const retainerType   = funnelSettings?.retainerType || 'percent';
  const retainerSetting = funnelSettings?.retainerAmount ?? 50;
  const retainerDue = retainerType === 'fixed'
    ? Math.min(Number(retainerSetting), total)
    : Math.round((total * Number(retainerSetting)) / 100 * 100) / 100;
  const balanceDue = Math.max(0, total - retainerDue);
  const canSplitDeposit = retainerDue > 0 && retainerDue < total;
  const [paymentChoice, setPaymentChoice] = useState<'deposit' | 'full'>(
    canSplitDeposit ? 'deposit' : 'full'
  );
  const effectiveChoice: 'deposit' | 'full' = canSplitDeposit ? paymentChoice : 'full';
  const amountToPayToday = effectiveChoice === 'full' ? total : retainerDue;
  const remainingBalance = effectiveChoice === 'full' ? 0 : balanceDue;

  // ── Payment Methods ───────────────────────────────────────────────────────
  const rawMethods: any[] = funnelSettings?.paymentMethods?.length > 0
    ? funnelSettings.paymentMethods.filter((m: any) => m.enabled !== false)
    : [
        { id: 'bank',  name: 'Bank Transfer', icon: 'bank',  details: 'Please contact us for bank transfer details.' },
        { id: 'zelle', name: 'Zelle',          icon: 'zelle', details: 'Send to: payments@studio.com' },
      ];

  const paypalClientId = funnelSettings?.paypalClientId || null;
  const enablePaypal = funnelSettings?.enablePaypal ?? true;
  const squareAppId = funnelSettings?.squareAppId || null;
  const squareLocationId = funnelSettings?.squareLocationId || null;
  const enableSquare = funnelSettings?.enableSquare ?? false;

  const allMethods = [
    ...rawMethods,
    ...(paypalClientId && enablePaypal ? [{ id: 'paypal', name: 'PayPal', icon: 'paypal', details: '' }] : []),
    ...(squareAppId && squareLocationId && enableSquare ? [{ id: 'square', name: 'Credit Card (Square)', icon: 'square', details: '' }] : []),
  ];

  const activeMethodId = selectedMethodId || allMethods[0]?.id || '';
  const activeMethod   = allMethods.find(m => m.id === activeMethodId) || allMethods[0];

  // ── Copy ─────────────────────────────────────────────────────────────────
  const step           = funnelSettings?.steps?.[3];
  const stepTitle      = step?.title   || 'Secure Your Booking';
  const stepSubtitle   = step?.subtitle || 'Submit the retainer to officially lock in your date.';
  const confirmTitle   = funnelSettings?.confirmationTitle   || 'Booking Confirmed!';
  const confirmMessage = funnelSettings?.confirmationMessage || 'Your retainer has been received and your contract is signed. Your date is officially locked in!';
  const clientName     = questionnaire['Full Name'] || questionnaire['Name'] || questionnaire.name || 'Client';
  const firstName      = typeof clientName === 'string' ? clientName.split(' ')[0] : 'Client';
  const retainerLabel  = retainerType === 'fixed'
    ? `Fixed Retainer`
    : `${retainerSetting}% Retainer`;

  // ── Submit Handler ────────────────────────────────────────────────────────
  const handleSubmit = async (squareToken?: string) => {
    setIsProcessing(true);
    setErrorMsg('');
    try {
      let finalReceiptUrl = receiptUrl;
      const requireUpload =
        funnelSettings?.requireReceiptUpload &&
        activeMethodId !== 'paypal' &&
        activeMethodId !== 'square';

      if (requireUpload && !receiptFile && !finalReceiptUrl) {
        throw new Error('Please upload a screenshot or receipt of your payment to continue.');
      }

      if (receiptFile && !finalReceiptUrl) {
        const upRes = await fetch('/api/public-booking/upload-receipt', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ filename: receiptFile.name, contentType: receiptFile.type })
        });
        const upData = await upRes.json();
        if (!upData.success) throw new Error('Failed to get upload URL for receipt');

        await new Promise<void>((resolve, reject) => {
          const xhr = new XMLHttpRequest();
          xhr.open('PUT', upData.uploadUrl);
          xhr.setRequestHeader('Content-Type', receiptFile.type);
          xhr.onload = () => { if (xhr.status === 200) resolve(); else reject(new Error('Upload failed')); };
          xhr.onerror = () => reject(new Error('Upload failed'));
          xhr.send(receiptFile);
        });
        finalReceiptUrl = upData.publicUrl;
        setReceiptUrl(upData.publicUrl);
      }

      let paymentData: any = {
        userId,
        contractId: searchParams.get('contractId'),
        proposalId: searchParams.get('proposalId'),
        inquiryId: searchParams.get('inquiryId'),
        questionnaire,
        pkg,
        addons,
        signature,
        contractHtml,
        totalAmount: total,
        depositAmount: amountToPayToday,
        currency,
        fxRate: activeRate,
        paymentChoice: effectiveChoice,
        paymentMethod: activeMethodId,
        receiptUrl: finalReceiptUrl,
        _hp: hpValue,
      };

      if (squareToken) {
        paymentData.squareToken = squareToken;
      }

      const res = await fetch('/api/public-booking/submit', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(paymentData),
      });
      const data = await res.json();
      if (!data.success) throw new Error(data.error || 'Failed to submit booking');
      setPortalLink(data.portalLink || null);
      setPortalPin(data.portalPin || null);
      setSuccess(true);
    } catch (err: any) {
      setErrorMsg(err.message || 'An error occurred.');
      window.scrollTo(0, 0);
    } finally {
      setIsProcessing(false);
    }
  };

  // ── Success Screen ────────────────────────────────────────────────────────
  if (success) {
    return (
      <div className="animate-fade-in" style={{ textAlign: 'center', padding: '60px 24px', background: '#fff', borderRadius: 20, border: '1px solid #e2e8f0', boxShadow: '0 4px 24px rgba(0,0,0,0.06)' }}>
        <div style={{ width: 80, height: 80, borderRadius: '50%', background: '#ecfdf5', display: 'flex', alignItems: 'center', justifyContent: 'center', margin: '0 auto 24px' }}>
          <CheckCircle size={44} color="#10b981" />
        </div>
        <h1 style={{ fontSize: 30, fontWeight: 900, color: '#111827', margin: '0 0 12px' }}>{confirmTitle}</h1>
        <p style={{ fontSize: 16, color: '#6b7280', maxWidth: 500, margin: '0 auto 32px', lineHeight: 1.7 }}>
          Thank you, {firstName}! {confirmMessage.replace('[name]', firstName).replace('{name}', firstName)}
        </p>
        {portalPin && (
          <div style={{ maxWidth: 340, margin: '0 auto 24px', padding: '18px 20px', background: '#f8fafc', border: '1px solid #e2e8f0', borderRadius: 14 }}>
            <div style={{ fontSize: 11, fontWeight: 700, textTransform: 'uppercase', letterSpacing: '0.1em', color: '#64748b', marginBottom: 6 }}>
              Your Private Portal PIN
            </div>
            <div style={{ fontSize: 30, fontWeight: 900, letterSpacing: '0.25em', color: '#0f172a', marginBottom: 10 }}>
              {portalPin}
            </div>
            <button
              type="button"
              onClick={() => {
                navigator.clipboard.writeText(portalPin);
                setCopiedPin(true);
                setTimeout(() => setCopiedPin(false), 2000);
              }}
              style={{ padding: '6px 14px', borderRadius: 8, border: '1px solid #cbd5e1', background: '#fff', fontSize: 12, fontWeight: 600, color: '#334155', cursor: 'pointer' }}
            >
              {copiedPin ? 'PIN Copied!' : 'Copy PIN'}
            </button>
            <p style={{ fontSize: 12, color: '#64748b', margin: '10px 0 0' }}>
              Keep this 6-digit PIN safe — you&apos;ll enter it to unlock your client portal.
            </p>
          </div>
        )}
        {portalLink && (
          <a
            href={portalLink}
            style={{ display: 'inline-block', marginBottom: 20, padding: '14px 28px', background: '#111827', color: '#fff', borderRadius: 10, fontWeight: 700, fontSize: 15, textDecoration: 'none' }}
          >
            Access Your Client Portal →
          </a>
        )}
      </div>
    );
  }

  // ── Main UI ───────────────────────────────────────────────────────────────
  return (
    <div className="animate-fade-in" style={{ paddingBottom: 40 }}>

      {/* Header */}
      <div style={{ textAlign: 'center', marginBottom: 36 }}>
        <h2 style={{ fontSize: 26, fontWeight: 900, color: '#111827', margin: '0 0 8px' }}>{stepTitle}</h2>
        <p style={{ fontSize: 15, color: '#6b7280', margin: '0 0 14px' }}>{stepSubtitle}</p>
        <div style={{ display: 'flex', justifyContent: 'center' }}>
          <CurrencySwitcher
            currency={currency}
            onChange={setCurrency}
            supportedCurrencies={supportedCurrencies}
            fx={fx}
            enabled={fxEnabled}
          />
        </div>
      </div>

      {errorMsg && (
        <div style={{ display: 'flex', alignItems: 'center', gap: 10, background: '#fef2f2', color: '#b91c1c', padding: '14px 18px', borderRadius: 10, border: '1px solid #fca5a5', marginBottom: 24, fontSize: 14, fontWeight: 500 }}>
          <AlertCircle size={18} /> {errorMsg}
        </div>
      )}

      {/* Honeypot */}
      <input type="text" name="website_url_payment" style={{ display: 'none', visibility: 'hidden', opacity: 0, position: 'absolute', left: '-9999px' }} tabIndex={-1} autoComplete="off" value={hpValue} onChange={e => setHpValue(e.target.value)} />

      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(300px, 1fr))', gap: 24, alignItems: 'flex-start' }}>

        {/* LEFT: Invoice Summary */}
        <div style={{ background: '#f8fafc', border: '1px solid #e2e8f0', borderRadius: 16, padding: 28 }}>
          <h3 style={{ fontSize: 11, fontWeight: 800, color: '#64748b', textTransform: 'uppercase', letterSpacing: '0.08em', marginBottom: 20, paddingBottom: 14, borderBottom: '1px solid #e2e8f0', margin: '0 0 20px' }}>
            Invoice Summary
          </h3>

          {/* Package */}
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 12 }}>
            <span style={{ fontSize: 14, fontWeight: 600, color: '#374151' }}>{pkg?.Name || 'Session Package'}</span>
            <span style={{ fontSize: 14, fontWeight: 700, color: '#111827' }}>{format(pkgPrice)}</span>
          </div>

          {/* Add-ons */}
          {addons.map(a => (
            <div key={a.id} style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 10 }}>
              <span style={{ fontSize: 13, color: '#6b7280' }}>+ {a.name}</span>
              <span style={{ fontSize: 13, color: '#6b7280' }}>{format(a.price || 0)}</span>
            </div>
          ))}

          {/* Divider */}
          <div style={{ borderTop: '1px solid #e2e8f0', margin: '16px 0', paddingTop: 16 }}>
            {/* Total */}
            <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 10, fontSize: 14 }}>
              <span style={{ color: '#374151', fontWeight: 600 }}>Total Package Value</span>
              <span style={{ fontWeight: 700, color: '#111827' }}>{format(total)}</span>
            </div>

            {canSplitDeposit && (
              <div style={{ margin: '12px 0 14px', display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 10 }}>
                <button
                  type="button"
                  onClick={() => setPaymentChoice('deposit')}
                  style={{
                    padding: '10px 12px',
                    borderRadius: 10,
                    textAlign: 'left',
                    cursor: 'pointer',
                    border: effectiveChoice === 'deposit' ? '2px solid #0f172a' : '1px solid #cbd5e1',
                    background: effectiveChoice === 'deposit' ? '#ffffff' : '#f1f5f9',
                  }}
                >
                  <div style={{ fontSize: 11, fontWeight: 800, color: '#0f172a', textTransform: 'uppercase' }}>
                    Pay Deposit
                  </div>
                  <div style={{ fontSize: 14, fontWeight: 800, color: '#0f766e', marginTop: 2 }}>
                    {format(retainerDue)}
                  </div>
                  <div style={{ fontSize: 11, color: '#64748b' }}>{retainerLabel}</div>
                </button>
                <button
                  type="button"
                  onClick={() => setPaymentChoice('full')}
                  style={{
                    padding: '10px 12px',
                    borderRadius: 10,
                    textAlign: 'left',
                    cursor: 'pointer',
                    border: effectiveChoice === 'full' ? '2px solid #0f172a' : '1px solid #cbd5e1',
                    background: effectiveChoice === 'full' ? '#ffffff' : '#f1f5f9',
                  }}
                >
                  <div style={{ fontSize: 11, fontWeight: 800, color: '#0f172a', textTransform: 'uppercase' }}>
                    Pay in Full
                  </div>
                  <div style={{ fontSize: 14, fontWeight: 800, color: '#0f766e', marginTop: 2 }}>
                    {format(total)}
                  </div>
                  <div style={{ fontSize: 11, color: '#64748b' }}>100% Settled</div>
                </button>
              </div>
            )}

            {/* Balance due later */}
            {remainingBalance > 0 && (
              <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 10, fontSize: 13 }}>
                <span style={{ color: '#6b7280' }}>Remaining Balance (Due Later)</span>
                <span style={{ color: '#6b7280' }}>{format(remainingBalance)}</span>
              </div>
            )}
          </div>

          {/* Due Today */}
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', background: '#0f172a', padding: '18px 20px', borderRadius: 12, marginTop: 4 }}>
            <div>
              <div style={{ color: '#fff', fontWeight: 800, fontSize: 14 }}>Due Today</div>
              <div style={{ color: '#94a3b8', fontSize: 12, marginTop: 3 }}>
                {effectiveChoice === 'full' ? 'Full Payment (100%)' : retainerLabel}
              </div>
            </div>
            <div style={{ textAlign: 'right' }}>
              <div style={{ color: '#fff', fontWeight: 900, fontSize: 24 }}>
                {format(amountToPayToday)}
              </div>
              {isConverted && (
                <div style={{ color: '#94a3b8', fontSize: 11, marginTop: 2 }}>
                  ${amountToPayToday.toLocaleString()} USD base
                </div>
              )}
            </div>
          </div>
        </div>

        {/* RIGHT: Payment Methods */}
        <div style={{ background: '#fff', border: '1px solid #e2e8f0', borderRadius: 16, padding: 28, boxShadow: '0 4px 12px rgba(0,0,0,0.03)' }}>
          <h3 style={{ fontSize: 11, fontWeight: 800, color: '#64748b', textTransform: 'uppercase', letterSpacing: '0.08em', marginBottom: 20, paddingBottom: 14, borderBottom: '1px solid #e2e8f0', margin: '0 0 20px' }}>
            Select Payment Method
          </h3>

          <div style={{ display: 'flex', flexDirection: 'column', gap: 12, marginBottom: 24 }}>
            {allMethods.map(m => {
              const isActive = activeMethodId === m.id;
              return (
                <div
                  key={m.id}
                  onClick={() => setSelectedMethodId(m.id)}
                  style={{
                    padding: '14px 16px', borderRadius: 12, border: `2px solid ${isActive ? '#111827' : '#e2e8f0'}`,
                    background: isActive ? '#f8fafc' : '#fff', cursor: 'pointer', transition: 'all 0.15s',
                    display: 'flex', flexDirection: 'column', gap: 8
                  }}
                >
                  <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
                    <div style={{ width: 36, height: 36, borderRadius: 8, background: isActive ? '#111827' : '#f1f5f9', display: 'flex', alignItems: 'center', justifyContent: 'center', color: isActive ? '#fff' : '#64748b', flexShrink: 0, transition: 'all 0.15s' }}>
                      <PaymentIcon iconId={m.icon || m.id} />
                    </div>
                    <span style={{ fontSize: 14, fontWeight: 700, color: '#111827' }}>{m.name}</span>
                  </div>

                  {isActive && m.id !== 'paypal' && m.details && (
                    <div style={{ marginLeft: 48, background: '#f8fafc', borderRadius: 8, padding: '10px 14px', border: '1px solid #e2e8f0', fontSize: 13, color: '#475569', whiteSpace: 'pre-wrap', lineHeight: 1.6 }}>
                      {m.details.split('\n').map((line: string, i: number) => (
                        <div key={i}><PaymentInstruction text={line} color="#475569" /></div>
                      ))}
                    </div>
                  )}
                </div>
              );
            })}
          </div>

          {activeMethodId && activeMethodId !== 'paypal' && (
            <div style={{ marginBottom: 24, padding: 16, border: '1px dashed #cbd5e1', borderRadius: 12, background: '#f8fafc' }}>
              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 8 }}>
                <span style={{ fontSize: 13, fontWeight: 700, color: '#334155' }}>
                  Payment Proof {funnelSettings?.requireReceiptUpload ? <span style={{ color: '#ef4444' }}>*</span> : '(Optional)'}
                </span>
                {receiptFile && <span style={{ fontSize: 12, color: '#10b981', fontWeight: 600 }}>✓ Attached</span>}
              </div>
              <p style={{ fontSize: 12, color: '#64748b', marginBottom: 12, lineHeight: 1.5 }}>
                {funnelSettings?.requireReceiptUpload 
                  ? 'Please attach a screenshot of your sent payment to proceed.' 
                  : 'You can attach a screenshot of your sent payment here for our records.'}
              </p>
              <input
                type="file"
                accept="image/*,.pdf"
                onChange={(e) => {
                  if (e.target.files && e.target.files.length > 0) {
                    setReceiptFile(e.target.files[0]);
                    setReceiptUrl(''); // Reset url so it re-uploads on submit
                  }
                }}
                style={{ fontSize: 13 }}
              />
            </div>
          )}

          {activeMethodId === 'paypal' && paypalClientId ? (
            <PayPalCheckoutButton
              clientId={paypalClientId}
              amount={convert(amountToPayToday)}
              currency={currency}
              description={`${effectiveChoice === 'full' ? 'Full payment' : 'Retainer'} for ${pkg?.Name || 'Session'}`}
              onSuccess={() => handleSubmit()}
              onError={() => setErrorMsg('PayPal payment failed. Please try another method.')}
            />
          ) : activeMethodId === 'square' && squareAppId && squareLocationId ? (
            <SquareCheckoutButton
              appId={squareAppId}
              locationId={squareLocationId}
              amount={convert(amountToPayToday)}
              currency={currency}
              onSuccess={async (token) => {
                await handleSubmit(token);
              }}
              onError={(err) => setErrorMsg(err.message || 'Square payment failed.')}
            />
          ) : (
            <button
              onClick={() => handleSubmit()}
              disabled={isProcessing}
              style={{
                width: '100%', background: isProcessing ? '#9ca3af' : '#111827', color: '#fff',
                padding: '16px', border: 'none', borderRadius: 10, fontSize: 15, fontWeight: 800,
                cursor: isProcessing ? 'not-allowed' : 'pointer',
                display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 8, transition: 'all 0.2s'
              }}
            >
              {isProcessing ? 'Processing...' : `Confirm & Pay ${format(amountToPayToday)}`}
              {!isProcessing && <Lock size={16} />}
            </button>
          )}

          <p style={{ textAlign: 'center', fontSize: 12, color: '#9ca3af', marginTop: 12, display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 4 }}>
            <Lock size={11} /> Secure & encrypted
          </p>
        </div>
      </div>

      <div style={{ display: 'flex', justifyContent: 'flex-start', borderTop: '1px solid #e5e7eb', paddingTop: 24, marginTop: 36 }}>
        <button
          onClick={onBack}
          disabled={isProcessing}
          style={{ background: 'transparent', color: '#6b7280', padding: '12px 20px', border: 'none', fontSize: 14, fontWeight: 700, cursor: isProcessing ? 'not-allowed' : 'pointer', display: 'flex', alignItems: 'center', gap: 6 }}
        >
          <ArrowLeft size={16} /> Back to Contract
        </button>
      </div>
    </div>
  );
}
