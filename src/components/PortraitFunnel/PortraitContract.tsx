import React, { useRef, useState, useEffect } from 'react';
import { FileText, ArrowRight, ArrowLeft, AlertCircle } from 'lucide-react';
import SignaturePad from 'signature_pad';
import { processContractVariables, syncContractFormDOM, validateRequiredInputs } from '@/lib/processContract';
import { sanitizeHtml } from '@/lib/sanitize-html';

interface PortraitContractProps {
  userId: string;
  inquiryId: string;
  contactName: string;
  selectedDate: string | null;
  selectedTime: string | null;
  signature: string;
  setSignature: (sig: string) => void;
  setContractHtml: (html: string) => void;
  onNext: () => void;
  onBack: () => void;
  themeColor: string;
  vendorInfo?: any;
}

export default function PortraitContract({
  selectedDate, selectedTime, signature, setSignature, setContractHtml, onNext, onBack, themeColor, vendorInfo, contactName
}: PortraitContractProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const sigCanvasRef = useRef<HTMLCanvasElement>(null);
  const sigPadRef = useRef<SignaturePad | null>(null);
  const [error, setError] = useState('');
  const [showSigPad, setShowSigPad] = useState(!signature);

  const [template, setTemplate] = useState<any>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const urlParams = new URLSearchParams(window.location.search);
    const urlContractId = urlParams.get('contractId');

    if (urlContractId) {
      fetch(`/api/public-booking?type=contract&contractId=${encodeURIComponent(urlContractId)}`)
        .then(res => res.json())
        .then(data => {
          if (data.success && data.contract) {
            setTemplate({ Content: data.contract.Contract_Text, Name: data.contract.Contract_Title });
          }
        })
        .catch(() => {})
        .finally(() => setLoading(false));
      return;
    }

    const templateId =
      vendorInfo?.contractTemplateId ||
      vendorInfo?.portraitSettings?.Contract_Template_ID ||
      vendorInfo?.Contract_Template_ID;

    if (templateId) {
      fetch(`/api/public-booking?type=contract_template&templateId=${encodeURIComponent(String(templateId))}`)
        .then(res => res.json())
        .then(data => {
          if (data.success && data.template) {
            setTemplate(data.template);
          }
        })
        .catch(() => {})
        .finally(() => setLoading(false));
    } else {
      setLoading(false);
    }
  }, [vendorInfo]);

  useEffect(() => {
    if (!showSigPad || !sigCanvasRef.current) return;
    const canvas = sigCanvasRef.current;

    const resizeCanvas = () => {
      const existingData = sigPadRef.current && !sigPadRef.current.isEmpty()
        ? sigPadRef.current.toData()
        : null;
      const ratio = Math.max(window.devicePixelRatio || 1, 1);
      canvas.width = canvas.offsetWidth * ratio;
      canvas.height = canvas.offsetHeight * ratio;
      const ctx = canvas.getContext('2d');
      if (ctx) ctx.scale(ratio, ratio);
      if (sigPadRef.current) {
        sigPadRef.current.clear();
        if (existingData) sigPadRef.current.fromData(existingData);
      }
    };

    if (sigPadRef.current) {
      sigPadRef.current.off();
    }

    sigPadRef.current = new SignaturePad(canvas, {
      minWidth: 1,
      maxWidth: 2.5,
      penColor: 'rgb(15, 23, 42)',
    });

    resizeCanvas();
    window.addEventListener('resize', resizeCanvas);

    return () => {
      window.removeEventListener('resize', resizeCanvas);
      if (sigPadRef.current) {
        sigPadRef.current.off();
      }
    };
  }, [showSigPad]);

  const syncAndSaveDOM = () => {
    if (!containerRef.current) return;
    syncContractFormDOM(containerRef.current);
    const targetEl = containerRef.current.querySelector('.ProseMirror') || containerRef.current;
    if (targetEl && template) {
      setTemplate((prev: any) => prev ? { ...prev, Content: targetEl.innerHTML } : prev);
    }
  };

  const clearSignature = () => {
    syncAndSaveDOM();
    if (sigPadRef.current) sigPadRef.current.clear();
  };

  const handleProceed = () => {
    syncAndSaveDOM();
    if (!validateRequiredInputs(containerRef.current)) {
      return;
    }
    if (showSigPad) {
      if (!sigPadRef.current || sigPadRef.current.isEmpty()) {
        setError('Please provide your digital signature before continuing.');
        return;
      }
      setSignature(sigPadRef.current.toDataURL());
    } else if (!signature) {
      setError('Please provide your digital signature before continuing.');
      return;
    }
    syncContractFormDOM(containerRef.current);
    const targetEl = containerRef.current?.querySelector('.ProseMirror') || containerRef.current;
    const finalHtml = targetEl ? targetEl.innerHTML : getProcessedHtml();
    setContractHtml(finalHtml);
    onNext();
  };

  const formattedDate = selectedDate ? new Date(selectedDate + 'T00:00:00').toLocaleDateString(undefined, { weekday: 'long', month: 'long', day: 'numeric', year: 'numeric' }) : 'TBD';

  // Replace variables in template
  const replaceVars = (text: string) => {
    if (!text) return '';
    const selectedPackageName = new URLSearchParams(window.location.search).get('package');
    const selectedPackage = (vendorInfo?.packages || []).find((p: any) => p.name === selectedPackageName) || null;
    const packageTotal = selectedPackage?.price ? Number(selectedPackage.price) : 0;
    const retainerAmount = vendorInfo?.retainerAmount ? Number(vendorInfo.retainerAmount) : Math.round(packageTotal / 2);

    return processContractVariables(text, {
      clientName: contactName || "Client",
      eventDate: formattedDate,
      eventTime: selectedTime || 'TBD',
      packageName: selectedPackage?.name || '',
      totalAmount: packageTotal,
      retainerAmount: retainerAmount,
      todayDate: new Date().toLocaleDateString(),
    });
  };

  const getProcessedHtml = () => {
    if (!template) return '';
    const content = typeof template === 'string' ? template : template.Content;
    return replaceVars(content || '');
  };

  const stepInfo = vendorInfo?.steps?.[1];
  const title = stepInfo?.title || 'Portrait Agreement';
  const subtitle = stepInfo?.subtitle || 'Please review the terms for your session on';

  return (
    <div className="crm-card p-5 sm:p-8 md:p-10">
      <div className="flex items-start sm:items-center justify-between gap-4 mb-6 sm:mb-8">
        <div>
          <h2 className="text-2xl sm:text-3xl font-extrabold tracking-tight text-slate-900 mb-1.5">{title}</h2>
          <p className="text-sm sm:text-base text-slate-500">
            {subtitle} <strong className="text-slate-900">{formattedDate}</strong> at <strong className="text-slate-900">{selectedTime}</strong>.
          </p>
        </div>
        <div className="hidden sm:flex p-3.5 bg-slate-50 border border-slate-200/70 rounded-xl items-center justify-center shrink-0">
          <FileText size={26} className="text-slate-400" />
        </div>
      </div>

      <div
        ref={containerRef}
        onChange={syncAndSaveDOM}
        onInput={() => syncContractFormDOM(containerRef.current)}
        className="custom-scrollbar bg-slate-50/80 border border-slate-200 p-4 sm:p-6 rounded-xl max-h-[26rem] overflow-y-auto text-sm text-slate-600 leading-relaxed mb-6 sm:mb-8"
      >
        {loading ? (
          <div style={{ padding: '2rem', textAlign: 'center', color: '#9ca3af' }}>Loading contract details...</div>
        ) : template ? (
          <div className="ProseMirror" dangerouslySetInnerHTML={{ __html: sanitizeHtml(getProcessedHtml()) }} />
        ) : (
          <>
            <h3 style={{ fontWeight: 700, color: '#1e293b', fontSize: '1rem', marginBottom: '1rem' }}>1. Scope of Work</h3>
            <p style={{ marginBottom: '1rem' }}>
              Photographer agrees to provide portrait photography services on {formattedDate} at {selectedTime}. Photographer will perform these services in a professional manner and according to the signature style discussed.
            </p>
            <h3 style={{ fontWeight: 700, color: '#1e293b', fontSize: '1rem', marginBottom: '1rem' }}>2. Retainer and Payment</h3>
            <p style={{ marginBottom: '1rem' }}>
              A non-refundable retainer is required to secure the session date. The remaining balance (if applicable) is due prior to the delivery of the final images. If the session is canceled by the Client, the retainer serves as a cancellation fee.
            </p>
            <h3 style={{ fontWeight: 700, color: '#1e293b', fontSize: '1rem', marginBottom: '1rem' }}>3. Rescheduling</h3>
            <p style={{ marginBottom: '1rem' }}>
              In the event of inclement weather or emergency, the session may be rescheduled to a mutually agreed-upon date without penalty. Requests to reschedule for non-emergencies must be made at least 48 hours in advance.
            </p>
            <h3 style={{ fontWeight: 700, color: '#1e293b', fontSize: '1rem', marginBottom: '1rem' }}>4. Copyright and Model Release</h3>
            <p style={{ marginBottom: '1rem' }}>
              Photographer retains the copyright to all images. Client receives a print release for personal use. Photographer may use the images for portfolio, marketing, and promotional purposes unless explicitly opted out in writing by the Client.
            </p>
            <h3 style={{ fontWeight: 700, color: '#1e293b', fontSize: '1rem', marginBottom: '1rem' }}>5. Image Delivery</h3>
            <p>
              High-resolution digital files will be delivered via an online gallery within 2-3 weeks of the session date. Unedited RAW files are not provided.
            </p>
          </>
        )}
      </div>

      <div style={{ marginTop: '2.5rem', paddingTop: '2.5rem', borderTop: '1px solid #e2e8f0' }}>
        <label style={{ display: 'block', fontSize: '1.125rem', fontWeight: 800, color: '#0f172a', marginBottom: '1.5rem' }}>
          Digital Signature <span style={{ color: '#ef4444' }}>*</span>
        </label>

        {contactName !== '[Client Name]' && (
          <div style={{ marginBottom: '1rem', fontSize: '1rem', color: '#475569', fontWeight: 600 }}>
            Signee: <span style={{ color: '#0f172a', fontWeight: 800 }}>{contactName}</span>
          </div>
        )}
        
        {error && (
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', color: '#dc2626', fontSize: '0.875rem', fontWeight: 700, backgroundColor: '#fef2f2', padding: '0.75rem', borderRadius: '0.5rem', marginBottom: '1rem' }}>
            <AlertCircle size={16} /> {error}
          </div>
        )}

        <div className="bg-slate-50 border border-slate-200 rounded-xl p-3 sm:p-6 text-center relative">
          {signature && !showSigPad ? (
             <div className="p-3 sm:p-4 relative">
               <img src={signature} alt="Signature" className="max-h-36 mx-auto block object-contain" />
               <button
                 type="button"
                 onClick={() => {
                   syncAndSaveDOM();
                   setSignature('');
                   setShowSigPad(true);
                 }}
                 className="mt-3 sm:mt-0 sm:absolute sm:top-3 sm:right-3 text-xs font-bold text-slate-600 bg-slate-200/80 hover:bg-slate-200 px-3 py-1.5 rounded-lg cursor-pointer transition-colors"
               >
                 Re-sign
               </button>
             </div>
          ) : (
            <div className="p-1 sm:p-2">
              <div className="border-2 border-dashed border-slate-300 rounded-lg h-40 relative bg-white cursor-crosshair touch-none">
                <span className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 text-sm text-slate-400 pointer-events-none select-none">Draw your signature here</span>
                <canvas ref={sigCanvasRef} className="w-full h-full rounded-lg block" />
              </div>
              <div className="flex justify-end mt-3">
                <button
                  type="button"
                  onClick={clearSignature}
                  className="px-3.5 py-2 bg-white border border-slate-200 hover:bg-slate-100 text-slate-600 text-xs font-bold uppercase rounded-lg cursor-pointer transition-colors"
                >
                  Clear
                </button>
              </div>
            </div>
          )}
        </div>
      </div>

      <div className="flex flex-col-reverse sm:flex-row sm:justify-between sm:items-center gap-3 pt-6 mt-6 border-t border-slate-100">
        <button
          type="button"
          onClick={onBack}
          className="flex items-center justify-center gap-2 px-5 py-3 rounded-xl text-slate-600 hover:bg-slate-100 text-sm font-bold uppercase tracking-wide transition-colors cursor-pointer"
        >
          <ArrowLeft size={17} /> Back
        </button>
        <button
          type="button"
          onClick={handleProceed}
          className="flex items-center justify-center gap-2 px-6 py-3.5 rounded-xl text-white text-sm font-bold uppercase tracking-wide transition-opacity hover:opacity-95 cursor-pointer"
          style={{ backgroundColor: themeColor }}
        >
          Agree &amp; Proceed <ArrowRight size={17} />
        </button>
      </div>
    </div>
  );
}
