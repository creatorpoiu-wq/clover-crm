'use client';
import React, { useState, useEffect } from 'react';
import { DatePicker } from '@/components/ui/DatePicker';

export default function FormEmbedPage({ params }: { params: Promise<{ id: string }> }) {
  const resolvedParams = React.use(params);
  
  const [formConfig, setFormConfig] = useState<any>(null);
  const [formData, setFormData] = useState<Record<string, any>>({});
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [success, setSuccess] = useState(false);
  const [error, setError] = useState('');
  const [hpValue, setHpValue] = useState('');

  useEffect(() => {
    fetch(`/api/forms/${resolvedParams.id}?public=true`)
      .then(res => res.json())
      .then(data => {
        if (data.success) {
          setFormConfig(data.form);
          const initialData: Record<string, any> = {};
          (data.form.fields || []).forEach((f: any) => {
            initialData[f.id] = f.type === 'checkbox' ? [] : '';
          });
          setFormData(initialData);
        } else {
          setError('Form not found.');
        }
      })
      .catch(() => setError('Error loading form.'))
      .finally(() => setLoading(false));
  }, [resolvedParams.id]);

  useEffect(() => {
    if (formConfig) {
      document.title = formConfig.title || 'Form';
    }
  }, [formConfig]);

  const containerRef = React.useRef<HTMLDivElement>(null);

  useEffect(() => {
    const reportHeight = () => {
      if (containerRef.current) {
        const height = containerRef.current.offsetHeight;
        window.parent.postMessage({ type: 'crm-form-resize', id: resolvedParams.id, height: height + 20 }, '*');
      }
    };

    reportHeight();
    window.addEventListener('resize', reportHeight);

    const mutationObserver = new MutationObserver(reportHeight);
    let resizeObserver: ResizeObserver | null = null;
    if (containerRef.current) {
      mutationObserver.observe(containerRef.current, { childList: true, subtree: true, attributes: true });
      if (typeof ResizeObserver !== 'undefined') {
        resizeObserver = new ResizeObserver(reportHeight);
        resizeObserver.observe(containerRef.current);
      }
    }

    return () => {
      window.removeEventListener('resize', reportHeight);
      mutationObserver.disconnect();
      resizeObserver?.disconnect();
    };
  }, [resolvedParams.id, formConfig, success, error]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    setError('');

    try {
      const res = await fetch('/api/public-forms/submit', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ formId: resolvedParams.id, formData, _hp: hpValue })
      });
      const data = await res.json();
      if (data.success) {
        setSuccess(true);
      } else {
        setError(data.error || 'Submission failed');
      }
    } catch (err) {
      setError('Network error. Please try again.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleFieldChange = (id: string, value: any) => {
    setFormData(prev => ({ ...prev, [id]: value }));
  };

  const handleCheckboxChange = (id: string, value: string, checked: boolean) => {
    setFormData(prev => {
      const current = Array.isArray(prev[id]) ? prev[id] : [];
      if (checked) {
        return { ...prev, [id]: [...current, value] };
      } else {
        return { ...prev, [id]: current.filter((v: string) => v !== value) };
      }
    });
  };

  if (loading) return <div style={{ padding: '2rem', textAlign: 'center', fontFamily: 'sans-serif', color: '#64748b' }}>Loading form...</div>;
  if (error && !formConfig) return <div style={{ padding: '2rem', textAlign: 'center', fontFamily: 'sans-serif', color: '#ef4444' }}>{error}</div>;

  const themeColor = formConfig?.theme_color || '#0f172a';
  const styleConfig = (formConfig?.fields || []).find((f: any) => f.type === '_style_config') || {
    inputBgColor: '#ffffff',
    fieldBorderRadius: '0.5rem',
    buttonBorderRadius: '0.5rem',
    labelColor: '#334155',
    inputTextColor: '#0f172a',
    fontFamily: 'system-ui, sans-serif'
  };
  const activeFields = (formConfig?.fields || []).filter((f: any) => f.type !== '_style_config');

  const embedStyles = (
    <style>{`
      html, body {
        background-color: transparent !important;
        min-height: auto !important;
        margin: 0 !important;
        -webkit-overflow-scrolling: touch;
      }
      html {
        -ms-overflow-style: none;
        scrollbar-width: none;
      }
      html::-webkit-scrollbar {
        display: none;
      }
    `}</style>
  );

  if (success) {
    return (
      <>
        {embedStyles}
        <div ref={containerRef} className="py-10 px-5 sm:px-8 text-center max-w-[600px] mx-auto">
          <div
            className="inline-flex items-center justify-center w-16 h-16 rounded-full mb-5"
            style={{ backgroundColor: `${themeColor}20`, color: themeColor }}
          >
            <svg width="30" height="30" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round"><polyline points="20 6 9 17 4 12"></polyline></svg>
          </div>
          <h2 className="text-2xl font-bold text-slate-900 mb-2">Success!</h2>
          <p className="text-slate-500 leading-relaxed">{formConfig.success_message}</p>
        </div>
      </>
    );
  }

  return (
    <>
      {embedStyles}
      <div ref={containerRef} className="pt-5 pb-4 px-4 sm:px-5 max-w-[620px] mx-auto">
        {formConfig.description && <p className="text-slate-500 mb-6 leading-relaxed text-sm sm:text-base">{formConfig.description}</p>}
      
      {error && <div className="p-3.5 bg-red-50 border border-red-200 text-red-700 rounded-xl mb-5 text-sm font-medium">{error}</div>}

      <form onSubmit={handleSubmit} className="grid grid-cols-1 sm:grid-cols-2 gap-4 sm:gap-5" style={{ fontFamily: styleConfig.fontFamily || 'inherit' }}>
        
        {/* Honeypot Spam Protection */}
        <input 
          type="text" 
          name="website" 
          style={{ display: 'none' }} 
          tabIndex={-1} 
          autoComplete="off" 
          value={hpValue} 
          onChange={(e) => setHpValue(e.target.value)} 
        />

        {activeFields.map((field: any) => {
          const isHalf = field.width === 'half';
          return (
            <div key={field.id} className={`flex flex-col gap-1.5 ${isHalf ? 'sm:col-span-1' : 'sm:col-span-2'}`}>
              <label style={{ display: 'block', fontSize: '0.875rem', fontWeight: 600, color: styleConfig.labelColor, marginBottom: '0.25rem' }}>
                {field.label} {field.required && <span style={{ color: '#ef4444' }}>*</span>}
              </label>
              
              {field.type === 'textarea' ? (
                <textarea
                  required={field.required}
                  value={formData[field.id] || ''}
                  onChange={e => handleFieldChange(field.id, e.target.value)}
                  rows={4}
                  style={{ width: '100%', padding: '0.75rem', borderRadius: styleConfig.fieldBorderRadius, border: '1px solid #cbd5e1', fontSize: '1rem', fontFamily: 'inherit', resize: 'vertical', backgroundColor: styleConfig.inputBgColor, color: styleConfig.inputTextColor }}
                />
              ) : field.type === 'select' ? (
                <select
                  required={field.required}
                  value={formData[field.id] || ''}
                  onChange={e => handleFieldChange(field.id, e.target.value)}
                  style={{ width: '100%', padding: '0.75rem', minHeight: '3rem', borderRadius: styleConfig.fieldBorderRadius, border: '1px solid #cbd5e1', fontSize: '1rem', fontFamily: 'inherit', backgroundColor: styleConfig.inputBgColor, color: styleConfig.inputTextColor }}
                >
                  <option value="" disabled>Select an option...</option>
                  {(field.options || []).map((opt: string) => (
                    <option key={opt} value={opt}>{opt}</option>
                  ))}
                </select>
              ) : field.type === 'radio' ? (
                <div style={{ display: 'flex', flexDirection: 'column', gap: '0.5rem', color: styleConfig.inputTextColor }}>
                  {(field.options || []).map((opt: string) => (
                    <label key={opt} style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', fontSize: '0.875rem', cursor: 'pointer' }}>
                      <input
                        type="radio"
                        name={field.id}
                        value={opt}
                        checked={formData[field.id] === opt}
                        onChange={e => handleFieldChange(field.id, e.target.value)}
                        required={field.required && !formData[field.id]}
                      />
                      {opt}
                    </label>
                  ))}
                </div>
              ) : field.type === 'checkbox' ? (
                <div style={{ display: 'flex', flexDirection: 'column', gap: '0.5rem', color: styleConfig.inputTextColor }}>
                  {(field.options || []).map((opt: string) => (
                    <label key={opt} style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', fontSize: '0.875rem', cursor: 'pointer' }}>
                      <input
                        type="checkbox"
                        name={field.id}
                        value={opt}
                        checked={(formData[field.id] || []).includes(opt)}
                        onChange={e => handleCheckboxChange(field.id, opt, e.target.checked)}
                      />
                      {opt}
                    </label>
                  ))}
                </div>
              ) : field.type === 'date' ? (
                <DatePicker
                  value={formData[field.id] || ''}
                  onChange={val => handleFieldChange(field.id, val)}
                  required={field.required}
                  placeholder={`Select ${field.label}`}
                  style={{ width: '100%', padding: '0.75rem', borderRadius: styleConfig.fieldBorderRadius, border: '1px solid #cbd5e1', fontSize: '1rem', fontFamily: 'inherit', backgroundColor: styleConfig.inputBgColor, color: styleConfig.inputTextColor }}
                />
              ) : (
                <input
                  type={field.type === 'email' ? 'email' : field.type === 'phone' ? 'tel' : field.type === 'time' ? 'time' : field.type === 'number' ? 'number' : field.type === 'website' ? 'url' : 'text'}
                  required={field.required}
                  value={formData[field.id] || ''}
                  onChange={e => handleFieldChange(field.id, e.target.value)}
                  pattern={field.type === 'phone' ? '^[\\+]?[(]?[0-9]{3}[)]?[-\\s\\.]?[0-9]{3}[-\\s\\.]?[0-9]{4,6}$' : undefined}
                  title={field.type === 'phone' ? 'Please enter a valid phone number' : undefined}
                  style={{ width: '100%', padding: '0.75rem', minHeight: '3rem', borderRadius: styleConfig.fieldBorderRadius, border: '1px solid #cbd5e1', fontSize: '1rem', fontFamily: 'inherit', backgroundColor: styleConfig.inputBgColor, color: styleConfig.inputTextColor }}
                />
              )}

              {field.description && (
                <p style={{ fontSize: '0.75rem', color: '#64748b', margin: '0.25rem 0 0 0' }}>{field.description}</p>
              )}
            </div>
          );
        })}

        <button
          type="submit"
          disabled={submitting}
          className="sm:col-span-2 mt-2 w-full py-3.5 px-5 text-white font-bold text-base border-0 cursor-pointer transition-opacity hover:opacity-95 disabled:opacity-65 disabled:cursor-not-allowed"
          style={{
            borderRadius: styleConfig.buttonBorderRadius,
            backgroundColor: themeColor,
            fontFamily: 'inherit',
          }}
        >
          {submitting ? 'Submitting...' : formConfig.submit_text}
        </button>
      </form>
    </div>
    </>
  );
}
