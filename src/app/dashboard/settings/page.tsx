"use client";

import { useEffect, useState, Suspense } from "react";
import { Settings as SettingsIcon, Mail, Link as LinkIcon, CheckCircle2, RefreshCw, Eye, EyeOff, Send, ShieldCheck, Copy, Plus, Trash2, CreditCard } from "lucide-react";
import { useSearchParams } from "next/navigation";
import { createClient } from "@/utils/supabase/client";
import ImageDropzone from "@/components/ui/ImageDropzone";
import MacWidgetSettingsCard from "@/components/settings/MacWidgetSettingsCard";
import { DEFAULT_BILLING_DEFAULTS, type StudioBillingDefaults } from "@/lib/invoice-pricing";
import {
  DEFAULT_CURRENCY_CONFIG,
  type FxRatesSnapshot,
  type StudioCurrencyConfig,
} from "@/lib/currency";

function SettingsInner() {
  const [companyName, setCompanyName] = useState("");
  const [firstName, setFirstName] = useState("");
  const [lastName, setLastName] = useState("");
  const [contactEmail, setContactEmail] = useState("");
  const [website, setWebsite] = useState("");
  const [phone, setPhone] = useState("");
  const [timeZone, setTimeZone] = useState("(GMT-05:00) America, Jamaica");
  const [dateFormat, setDateFormat] = useState("dd/mm/yyyy");
  const [businessSlug, setBusinessSlug] = useState("");

  const [hasToken, setHasToken] = useState(false);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [syncing, setSyncing] = useState(false);
  const [activeTab, setActiveTab] = useState("general");
  const tabs = ["General", "Security", "Integrations", "Domains"];
  const [customDomain, setCustomDomain] = useState("");
  const [domainStatus, setDomainStatus] = useState<any>(null);
  const [savingDomain, setSavingDomain] = useState(false);
  const [checkingDomain, setCheckingDomain] = useState(false);
  const [isCheckingAvailability, setIsCheckingAvailability] = useState(false);
  const [domainAvailable, setDomainAvailable] = useState<boolean | null>(null);
  const [message, setMessage] = useState<{type: "success" | "error", text: string} | null>(null);

  // Account Security state
  const [loginEmail, setLoginEmail] = useState("");
  const [loginPassword, setLoginPassword] = useState("");
  const [updatingAccount, setUpdatingAccount] = useState(false);
  const [accountMsg, setAccountMsg] = useState<{type: "success" | "error", text: string} | null>(null);

  // Email config state
  const [emailUser, setEmailUser] = useState("");
  const [emailPass, setEmailPass] = useState("");
  const [hasEmailPass, setHasEmailPass] = useState(false);
  const [showPass, setShowPass] = useState(false);
  const [savingEmail, setSavingEmail] = useState(false);
  const [testingEmail, setTestingEmail] = useState(false);
  const [emailMsg, setEmailMsg] = useState<{type: "success" | "error", text: string} | null>(null);

  // Business branding state
  const [businessLogo, setBusinessLogo] = useState("");
  const [businessAddress, setBusinessAddress] = useState("");
  const [brandColor, setBrandColor] = useState("#0f172a");

  // Twilio state
  const [twilioSid, setTwilioSid] = useState("");
  const [twilioAuthToken, setTwilioAuthToken] = useState("");
  const [twilioPhone, setTwilioPhone] = useState("");
  const [testingSms, setTestingSms] = useState(false);

  // Payment Gateways
  const [paypalClientId, setPaypalClientId] = useState("");
  const [squareAppId, setSquareAppId] = useState("");
  const [squareLocationId, setSquareLocationId] = useState("");
  const [squareAccessToken, setSquareAccessToken] = useState("");
  const [enablePaypal, setEnablePaypal] = useState(true);
  const [enableSquare, setEnableSquare] = useState(false);

  // Stripe + Auto-Pay + Studio Billing Defaults
  const [enableStripe, setEnableStripe] = useState(false);
  const [enableAutoPay, setEnableAutoPay] = useState(false);
  const [stripePublishableKey, setStripePublishableKey] = useState("");
  const [stripeSecretKey, setStripeSecretKey] = useState("");
  const [stripeWebhookSecret, setStripeWebhookSecret] = useState("");
  const [hasStripeSecretKey, setHasStripeSecretKey] = useState(false);
  const [hasStripeWebhookSecret, setHasStripeWebhookSecret] = useState(false);
  const [billingDefaults, setBillingDefaults] = useState<StudioBillingDefaults>(DEFAULT_BILLING_DEFAULTS);
  const [currencyConfig, setCurrencyConfig] = useState<StudioCurrencyConfig>(DEFAULT_CURRENCY_CONFIG);
  const [liveFx, setLiveFx] = useState<FxRatesSnapshot | null>(null);
  const [newPromoCode, setNewPromoCode] = useState("");
  const [newPromoType, setNewPromoType] = useState<"percent" | "fixed">("percent");
  const [newPromoValue, setNewPromoValue] = useState("10");
  const [copiedWebhook, setCopiedWebhook] = useState<string | null>(null);

  // Reset CRM state
  const [showResetModal, setShowResetModal] = useState(false);
  const [resetConfirmText, setResetConfirmText] = useState("");
  const [isResetting, setIsResetting] = useState(false);

  const searchParams = useSearchParams();

  useEffect(() => {
    if (searchParams.get("success") === "connected") {
      setMessage({ type: "success", text: "Successfully connected to Gmail!" });
    } else if (searchParams.get("error")) {
      setMessage({ type: "error", text: `Gmail Connection Error: ${searchParams.get("error")}` });
    }

    fetch("/api/settings")
      .then(res => res.json())
      .then(data => {
        if (data.success && data.config) {
          setCompanyName(data.config.companyName || "");
          setFirstName(data.config.firstName || "");
          setLastName(data.config.lastName || "");
          setContactEmail(data.config.contactEmail || "");
          setWebsite(data.config.website || "");
          setPhone(data.config.phone || "");
          if (data.config.timeZone) setTimeZone(data.config.timeZone);
          if (data.config.dateFormat) setDateFormat(data.config.dateFormat);
          
          setHasToken(data.config.hasRefreshToken || false);
          setEmailUser(data.config.emailUser || "");
          setHasEmailPass(data.config.hasEmailPass || false);
          setBusinessLogo(data.config.businessLogo || "");
          setBusinessAddress(data.config.businessAddress || "");
          setBrandColor(data.config.brandColor || "#0f172a");
          setTwilioSid(data.config.twilioSid || "");
          setTwilioAuthToken(data.config.twilioAuthToken || "");
          setTwilioPhone(data.config.twilioPhone || "");
          setBusinessSlug(data.config.businessSlug || "");
          setPaypalClientId(data.config.paypalClientId || "");
          setSquareAppId(data.config.squareAppId || "");
          setSquareLocationId(data.config.squareLocationId || "");
          setSquareAccessToken(data.config.squareAccessToken || "");
          setEnablePaypal(data.config.enablePaypal ?? true);
          setEnableSquare(data.config.enableSquare ?? false);
          setEnableStripe(Boolean(data.config.enableStripe));
          setEnableAutoPay(Boolean(data.config.enableAutoPay));
          setStripePublishableKey(data.config.stripePublishableKey || "");
          setHasStripeSecretKey(Boolean(data.config.hasStripeSecretKey));
          setHasStripeWebhookSecret(Boolean(data.config.hasStripeWebhookSecret));
          if (data.config.billingDefaults) {
            setBillingDefaults(data.config.billingDefaults);
          }
          if (data.config.currencyConfig) {
            setCurrencyConfig(data.config.currencyConfig);
          }
          if (data.config.customDomain) {
            setCustomDomain(data.config.customDomain);
            handleCheckDomain(data.config.customDomain);
          }
        }
      })
      .finally(() => setLoading(false));

    // Fetch live FX preview
    fetch("/api/fx-rates")
      .then(res => res.json())
      .then(data => {
        if (data?.success && data.fx) setLiveFx(data.fx);
      })
      .catch(() => {});

    // Fetch user's current login email
    const supabase = createClient();
    supabase.auth.getUser().then(({ data: { user } }: any) => {
      if (user?.email) setLoginEmail(user.email);
    });
  }, [searchParams]);

  useEffect(() => {
    if (!customDomain || !customDomain.includes('.')) {
      setDomainAvailable(null);
      return;
    }
    const timer = setTimeout(async () => {
      setIsCheckingAvailability(true);
      try {
        const res = await fetch(`/api/settings/domain/check?domain=${customDomain}`);
        if (res.ok) {
          const data = await res.json();
          setDomainAvailable(data.available);
        }
      } catch (err) {
        console.error(err);
      } finally {
        setIsCheckingAvailability(false);
      }
    }, 500);

    return () => clearTimeout(timer);
  }, [customDomain]);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setMessage(null);
    try {
      const res = await fetch("/api/settings", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          companyName, firstName, lastName, contactEmail, website, phone, timeZone, dateFormat,
          emailUser,
          emailPass,
          businessLogo,
          businessAddress,
          brandColor,
          twilioSid,
          twilioAuthToken,
          twilioPhone,
          businessSlug,
          paypalClientId,
          squareAppId,
          squareLocationId,
          squareAccessToken,
          enablePaypal,
          enableSquare,
          enableStripe,
          enableAutoPay,
          stripePublishableKey,
          ...(stripeSecretKey.trim() ? { stripeSecretKey: stripeSecretKey.trim() } : {}),
          ...(stripeWebhookSecret.trim() ? { stripeWebhookSecret: stripeWebhookSecret.trim() } : {}),
          billingDefaults,
          currencyConfig,
        })
      });
      if (res.ok) {
        if (stripeSecretKey.trim()) {
          setHasStripeSecretKey(true);
          setStripeSecretKey("");
        }
        if (stripeWebhookSecret.trim()) {
          setHasStripeWebhookSecret(true);
          setStripeWebhookSecret("");
        }
        fetch("/api/fx-rates")
          .then(r => r.json())
          .then(d => {
            if (d?.success && d.fx) setLiveFx(d.fx);
          })
          .catch(() => {});
        setMessage({ type: "success", text: "Settings saved successfully!" });
      }
      else setMessage({ type: "error", text: "Failed to save settings." });
    } catch {
      setMessage({ type: "error", text: "An error occurred." });
    } finally {
      setSaving(false);
    }
  };

  const handleUpdateAccount = async (e: React.FormEvent) => {
    e.preventDefault();
    setUpdatingAccount(true);
    setAccountMsg(null);
    const supabase = createClient();
    
    const updates: any = {};
    if (loginEmail) updates.email = loginEmail;
    if (loginPassword) updates.password = loginPassword;
    
    if (Object.keys(updates).length === 0) {
      setUpdatingAccount(false);
      return;
    }

    try {
      const { error } = await supabase.auth.updateUser(updates);
      if (error) {
        setAccountMsg({ type: "error", text: error.message });
      } else {
        setAccountMsg({ type: "success", text: "Account credentials updated successfully. You may need to verify your new email." });
        setLoginPassword("");
      }
    } catch (err: any) {
      setAccountMsg({ type: "error", text: "An error occurred updating account." });
    } finally {
      setUpdatingAccount(false);
    }
  };

  const handleSaveEmail = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!emailUser) { setEmailMsg({ type: "error", text: "Email address is required." }); return; }
    setSavingEmail(true);
    setEmailMsg(null);
    try {
      const res = await fetch("/api/settings", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ emailUser, emailPass: emailPass || undefined })
      });
      const data = await res.json();
      if (data.success) {
        setEmailMsg({ type: "success", text: "Email configuration saved!" });
        if (emailPass) setHasEmailPass(true);
        setEmailPass("");
      } else {
        setEmailMsg({ type: "error", text: data.error || "Failed to save." });
      }
    } catch {
      setEmailMsg({ type: "error", text: "An error occurred." });
    } finally {
      setSavingEmail(false);
    }
  };

  const handleTestEmail = async () => {
    if (!emailUser) { setEmailMsg({ type: "error", text: "Save your email configuration first." }); return; }
    setTestingEmail(true);
    setEmailMsg(null);
    try {
      const res = await fetch("/api/contract-actions", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "send_contract",
          title: "CRM Configuration Test Email",
          content: "<p>This is a test email to verify your email configuration is working correctly.</p>",
          signers: [{ name: "Test Recipient", email: emailUser, isOwner: false }],
        }),
      });
      const data = await res.json();
      if (data.success) {
        setEmailMsg({ type: "success", text: `✓ Test email sent to ${emailUser}. Check your inbox!` });
      } else {
        setEmailMsg({ type: "error", text: data.error || "Failed to send test email." });
      }
    } catch {
      setEmailMsg({ type: "error", text: "An error occurred during test." });
    } finally {
      setTestingEmail(false);
    }
  };

  const handleSync = async () => {
    setSyncing(true);
    setMessage(null);
    try {
      const res = await fetch("/api/gmail/sync", { method: "POST" });
      const data = await res.json();
      if (data.success) setMessage({ type: "success", text: `Successfully synced ${data.count} new emails!` });
      else setMessage({ type: "error", text: data.error || "Failed to sync emails." });
    } catch {
      setMessage({ type: "error", text: "An error occurred during sync." });
    } finally {
      setSyncing(false);
    }
  };

  const handleDisconnectGoogle = async () => {
    if (!confirm("Are you sure you want to disconnect your Google account?")) return;
    try {
      const res = await fetch("/api/gmail/auth", { method: "DELETE" });
      if (res.ok) {
        setHasToken(false);
        setMessage({ type: "success", text: "Google account disconnected successfully." });
      } else {
        setMessage({ type: "error", text: "Failed to disconnect account." });
      }
    } catch {
      setMessage({ type: "error", text: "An error occurred while disconnecting." });
    }
  };

  const handleTestSms = async () => {
    if (!twilioSid || !twilioAuthToken || !twilioPhone) {
      setMessage({ type: "error", text: "Please save your Twilio configuration first." });
      return;
    }
    setTestingSms(true);
    setMessage(null);
    try {
      const res = await fetch("/api/process-reminders?test=sms", { method: "POST" });
      const data = await res.json();
      if (data.success) {
        setMessage({ type: "success", text: "Test SMS sent successfully!" });
      } else {
        setMessage({ type: "error", text: data.error || "Failed to send test SMS." });
      }
    } catch {
      setMessage({ type: "error", text: "An error occurred during SMS test." });
    } finally {
      setTestingSms(false);
    }
  };

  const handleCheckDomain = async (domainToCheck: string) => {
    setCheckingDomain(true);
    try {
      const res = await fetch(`/api/settings/domain?domain=${domainToCheck}`);
      const data = await res.json();
      if (data.success) {
        setDomainStatus(data.status);
      }
    } catch (err) {
      console.error(err);
    } finally {
      setCheckingDomain(false);
    }
  };

  const handleSaveDomain = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!customDomain || !customDomain.includes('.')) {
      setMessage({ type: "error", text: "Please enter a valid domain name." });
      return;
    }
    setSavingDomain(true);
    setMessage(null);
    try {
      const res = await fetch("/api/settings/domain", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ domain: customDomain.toLowerCase().trim() })
      });
      const data = await res.json();
      if (data.success) {
        setMessage({ type: "success", text: "Domain added successfully! Please configure your DNS settings." });
        handleCheckDomain(customDomain);
      } else {
        setMessage({ type: "error", text: data.error || "Failed to add domain." });
      }
    } catch {
      setMessage({ type: "error", text: "An error occurred." });
    } finally {
      setSavingDomain(false);
    }
  };

  const handleRemoveDomain = async () => {
    if (!confirm("Are you sure you want to remove this domain? Your clients will no longer be able to access the portal via this domain.")) return;
    setSavingDomain(true);
    setMessage(null);
    try {
      const res = await fetch("/api/settings/domain", {
        method: "DELETE",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ domain: customDomain })
      });
      if (res.ok) {
        setCustomDomain("");
        setDomainStatus(null);
        setMessage({ type: "success", text: "Domain removed successfully." });
      } else {
        const data = await res.json();
        setMessage({ type: "error", text: data.error || "Failed to remove domain." });
      }
    } catch {
      setMessage({ type: "error", text: "An error occurred." });
    } finally {
      setSavingDomain(false);
    }
  };

  const handleResetCrm = async (e: React.FormEvent) => {
    e.preventDefault();
    if (resetConfirmText !== "RESET") {
      setAccountMsg({ type: "error", text: "You must type exactly 'RESET' to confirm." });
      return;
    }
    if (!confirm("Are you absolutely sure? This action is permanent and will wipe all CRM data.")) {
      return;
    }

    setIsResetting(true);
    try {
      const res = await fetch("/api/settings/reset", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ confirmText: resetConfirmText })
      });
      const data = await res.json();
      
      if (data.success) {
        setAccountMsg({ type: "success", text: data.message });
        setShowResetModal(false);
        setResetConfirmText("");
        // Optionally trigger a page reload to clear cached client state
        setTimeout(() => window.location.reload(), 1500);
      } else {
        setAccountMsg({ type: "error", text: data.error || "Failed to reset CRM." });
      }
    } catch (error) {
      setAccountMsg({ type: "error", text: "An error occurred during reset." });
    } finally {
      setIsResetting(false);
    }
  };

  if (loading) return <div className="empty-state">Loading settings...</div>;

  const inputStyle = { textAlign: "left" as const, letterSpacing: "normal", fontSize: "0.875rem", width: "100%", padding: "10px 14px", border: "1px solid var(--border)", borderRadius: 8, background: "var(--background)" };
  const labelStyle = { display: "block", marginBottom: "0.5rem", fontWeight: 600, fontSize: "0.875rem", color: "var(--foreground)" };

  return (
    <div className="animate-fade-in">
      <h1 className="page-title">Settings & Integrations</h1>
      <p className="page-subtitle">Configure your CRM, email sending, and external integrations.</p>

      {message && (
        <div style={{ marginBottom: "2rem", padding: "1rem", borderRadius: "0.5rem", fontWeight: 600,
          backgroundColor: message.type === "success" ? "var(--status-green)" : "var(--status-red)",
          color: message.type === "success" ? "var(--status-green-fg)" : "var(--status-red-fg)" }}>
          {message.text}
        </div>
      )}

      <div className="tabs-scroll mb-6 gap-1" role="tablist" aria-label="Settings sections">
        {tabs.map(tab => {
          const active = activeTab === tab.toLowerCase();
          return (
            <button
              key={tab}
              type="button"
              role="tab"
              aria-selected={active}
              onClick={() => setActiveTab(tab.toLowerCase())}
              className={`px-4 py-2.5 text-sm font-semibold border-b-2 border-t-0 border-x-0 bg-transparent cursor-pointer transition-colors whitespace-nowrap ${
                active
                  ? "border-teal-700 text-teal-700"
                  : "border-transparent text-slate-500 hover:text-slate-900"
              }`}
            >
              {tab}
            </button>
          );
        })}
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">

        {/* Business Profile Settings */}
        {activeTab === 'general' && (
        <div className="crm-card p-5 sm:p-6">
          <div className="flex items-center gap-2 section-header mb-2">
            <h2 className="text-base font-semibold m-0">Business Profile</h2>
          </div>
          <p className="text-sm text-slate-500 mb-6 leading-relaxed">
            Your business profile information appears on invoices, receipts, payment statements, and client portals.
          </p>
          <form onSubmit={handleSave} className="grid grid-cols-1 sm:grid-cols-[150px_1fr] gap-y-3 sm:gap-y-4 gap-x-4 items-center">
            
            <div style={{ color: "var(--muted)", fontSize: "0.875rem", fontWeight: 500 }}>Business name</div>
            <input type="text" style={inputStyle} value={companyName} onChange={e => setCompanyName(e.target.value)} />
            
            <div style={{ color: "var(--muted)", fontSize: "0.875rem", fontWeight: 500 }}>
              Business Slug
              <div style={{ fontSize: "0.75rem", fontWeight: 400, marginTop: "0.25rem" }}>Used in booking links. e.g. /book/<strong>your-slug</strong>/...</div>
            </div>
            <input 
              type="text" 
              style={inputStyle} 
              value={businessSlug} 
              onChange={e => setBusinessSlug(e.target.value.toLowerCase().replace(/[^a-z0-9-]/g, ''))} 
              placeholder="e.g. acme-corp"
            />
            
            <div style={{ color: "var(--muted)", fontSize: "0.875rem", fontWeight: 500 }}>First name</div>
            <input type="text" style={inputStyle} value={firstName} onChange={e => setFirstName(e.target.value)} />
            
            <div style={{ color: "var(--muted)", fontSize: "0.875rem", fontWeight: 500 }}>Last name</div>
            <input type="text" style={inputStyle} value={lastName} onChange={e => setLastName(e.target.value)} />
            
            <div style={{ color: "var(--muted)", fontSize: "0.875rem", fontWeight: 500 }}>Email</div>
            <input type="email" style={inputStyle} value={contactEmail} onChange={e => setContactEmail(e.target.value)} />
            
            <div style={{ color: "var(--muted)", fontSize: "0.875rem", fontWeight: 500 }}>Website</div>
            <input type="url" style={inputStyle} value={website} onChange={e => setWebsite(e.target.value)} />
            
            <div style={{ color: "var(--muted)", fontSize: "0.875rem", fontWeight: 500 }}>Phone</div>
            <input type="tel" style={inputStyle} value={phone} onChange={e => setPhone(e.target.value)} />
            
            <div style={{ color: "var(--muted)", fontSize: "0.875rem", fontWeight: 500 }}>Address</div>
            <input type="text" style={inputStyle} value={businessAddress} onChange={e => setBusinessAddress(e.target.value)} />
            
            <div style={{ color: "var(--muted)", fontSize: "0.875rem", fontWeight: 500 }}>Time zone</div>
            <input type="text" style={inputStyle} value={timeZone} onChange={e => setTimeZone(e.target.value)} />
            
            <div style={{ color: "var(--muted)", fontSize: "0.875rem", fontWeight: 500 }}>Date format</div>
            <input type="text" style={inputStyle} value={dateFormat} onChange={e => setDateFormat(e.target.value)} />
            
            <div style={{ gridColumn: "1 / -1", borderTop: "1px solid var(--border)", margin: "1rem 0", paddingTop: "1rem" }}>
              <ImageDropzone 
                label="Business Logo" 
                value={businessLogo} 
                onChange={setBusinessLogo} 
                aspectRatio="auto"
                thumbnailMode={true}
              />
            </div>

            <div style={{ gridColumn: "1 / -1", borderTop: "1px solid var(--border)", margin: "1rem 0", paddingTop: "1rem" }}>
              <label style={labelStyle}>Brand Color (Hex)</label>
              <div style={{ display: 'flex', gap: '0.5rem', alignItems: 'center' }}>
                <input type="color" value={brandColor} onChange={e => setBrandColor(e.target.value)} style={{ width: '40px', height: '40px', padding: 0, border: 'none', borderRadius: '4px', cursor: 'pointer' }} />
                <input type="text" style={inputStyle} value={brandColor} onChange={e => setBrandColor(e.target.value)} placeholder="#0f172a" />
              </div>
              <p style={{ fontSize: '0.75rem', color: '#64748b', marginTop: '0.5rem' }}>This color syncs directly to the Client Portal theme.</p>
            </div>


            <div style={{ gridColumn: "1 / -1", marginTop: "1rem" }}>
              <button type="submit" className="btn btn-primary" disabled={saving} style={{ width: "auto" }}>
                {saving ? "Saving..." : "Save Business Profile"}
              </button>
            </div>
          </form>
        </div>
        )}

        {/* Account Security */}
        {activeTab === 'security' && (
        <div className="glass-panel" style={{ padding: "2rem" }}>
          <div className="flex items-center gap-2 section-header">
            <ShieldCheck size={20} className="text-[var(--primary)]" />
            <h2>Account Security</h2>
          </div>
          <p style={{ fontSize: "0.875rem", color: "var(--muted)", marginBottom: "1.5rem" }}>
            Update your login credentials here. This is the email you use to sign into the CRM.
          </p>

          {accountMsg && (
            <div style={{ marginBottom: "1rem", padding: "0.75rem 1rem", borderRadius: "0.5rem", fontWeight: 600, fontSize: "0.875rem",
              backgroundColor: accountMsg.type === "success" ? "var(--status-green)" : "var(--status-red)",
              color: accountMsg.type === "success" ? "var(--status-green-fg)" : "var(--status-red-fg)" }}>
              {accountMsg.text}
            </div>
          )}

          <form onSubmit={handleUpdateAccount} className="space-y-4 mb-6">

            <div>
              <label style={labelStyle}>Login Email</label>
              <input type="email" style={inputStyle} value={loginEmail} onChange={e => setLoginEmail(e.target.value)} />
            </div>
            <div>
              <label style={labelStyle}>New Password <span style={{ color: "var(--muted)", fontWeight: 400 }}>(leave blank to keep current)</span></label>
              <input type="password" style={inputStyle} value={loginPassword} onChange={e => setLoginPassword(e.target.value)} placeholder="••••••••" />
            </div>
            <button type="submit" className="btn btn-primary" disabled={updatingAccount} style={{ width: "auto" }}>
              {updatingAccount ? "Updating..." : "Update Credentials"}
            </button>
          </form>

          {/* Danger Zone */}
          <div className="mt-8 border-t border-slate-200 pt-6">
            <h3 className="text-base font-bold text-red-700 mb-1.5 mt-0">Danger Zone</h3>
            <p className="text-sm text-red-700/90 mb-4 leading-relaxed">
              Permanently delete all CRM data including contacts, inquiries, communications, meetings, contracts, invoices, and expenses. Configuration settings and your account will remain.
            </p>
            <button
              type="button"
              onClick={() => setShowResetModal(true)}
              className="btn btn-outline border-red-300 text-red-700 hover:bg-red-50 hover:border-red-400"
            >
              Reset CRM Data
            </button>
          </div>

          {/* Reset Modal */}
          {showResetModal && (
            <div className="modal-overlay" role="dialog" aria-modal="true" aria-label="Factory Reset CRM" onClick={() => setShowResetModal(false)}>
              <div className="modal-box modal-sm" onClick={e => e.stopPropagation()}>
                <div className="modal-header">
                  <h2 className="modal-title text-red-700">Factory Reset CRM</h2>
                  <button type="button" onClick={() => { setShowResetModal(false); setResetConfirmText(""); }} aria-label="Close modal" className="modal-close">
                    ×
                  </button>
                </div>
                <form onSubmit={handleResetCrm} className="flex flex-col flex-1 min-h-0">
                  <div className="modal-body">
                    <p className="text-sm text-slate-600 m-0 leading-relaxed">
                      This will permanently delete all client records, files, forms, contracts, emails, and history. <strong>This cannot be undone.</strong>
                    </p>
                    <div className="form-group">
                      <label className="form-label">
                        Type <strong className="text-red-700">RESET</strong> to confirm
                      </label>
                      <input
                        type="text"
                        value={resetConfirmText}
                        onChange={e => setResetConfirmText(e.target.value)}
                        placeholder="RESET"
                        required
                      />
                    </div>
                  </div>
                  <div className="modal-footer">
                    <button type="button" className="btn-cancel" onClick={() => { setShowResetModal(false); setResetConfirmText(""); }}>
                      Cancel
                    </button>
                    <button type="submit" className="btn-danger-solid" disabled={isResetting || resetConfirmText !== "RESET"}>
                      {isResetting ? "Wiping..." : "Permanently Delete Data"}
                    </button>
                  </div>
                </form>
              </div>
            </div>
          )}
        </div>
        )}

        {/* macOS Desktop Widget */}
        {activeTab === 'integrations' && <MacWidgetSettingsCard />}

        {/* Email Configuration */}
        {activeTab === 'integrations' && (
        <div className="glass-panel" style={{ padding: "2rem" }}>
          <div className="flex items-center gap-2 section-header">
            <Send size={20} className="text-[var(--primary)]" />
            <h2>Email Configuration</h2>
          </div>

          <p style={{ fontSize: "0.875rem", color: "var(--muted)", marginBottom: "1.5rem" }}>
            Used to send contracts to clients. Requires a Gmail address and a{" "}
            <a href="https://myaccount.google.com/apppasswords" target="_blank" rel="noreferrer"
              style={{ color: "var(--primary)", textDecoration: "underline" }}>
              Google App Password
            </a>{" "}
            (16-character password — requires 2FA enabled on your Google account).
          </p>

          {emailMsg && (
            <div style={{ marginBottom: "1rem", padding: "0.75rem 1rem", borderRadius: "0.5rem", fontWeight: 600, fontSize: "0.875rem",
              backgroundColor: emailMsg.type === "success" ? "var(--status-green)" : "var(--status-red)",
              color: emailMsg.type === "success" ? "var(--status-green-fg)" : "var(--status-red-fg)" }}>
              {emailMsg.text}
            </div>
          )}

          <form onSubmit={handleSaveEmail} className="space-y-4">
            {/* Status indicator */}
            <div style={{ display: "flex", alignItems: "center", gap: 8, padding: "0.6rem 1rem",
              background: hasEmailPass && emailUser ? "var(--status-green)" : "var(--muted-bg)",
              borderRadius: 8, border: "1px solid var(--border)", marginBottom: 4 }}>
              <ShieldCheck size={16} style={{ color: hasEmailPass && emailUser ? "var(--status-green-fg)" : "var(--muted)", flexShrink: 0 }} />
              <span style={{ fontSize: "0.8rem", fontWeight: 600,
                color: hasEmailPass && emailUser ? "var(--status-green-fg)" : "var(--muted)" }}>
                {hasEmailPass && emailUser ? `Configured — sending as ${emailUser}` : "Not configured"}
              </span>
            </div>

            <div>
              <label style={labelStyle}>Gmail Address</label>
              <input
                type="email" className="input" style={inputStyle}
                value={emailUser} onChange={e => setEmailUser(e.target.value)}
                placeholder="yourname@gmail.com"
              />
            </div>

            <div>
              <label style={labelStyle}>
                App Password {hasEmailPass && <span style={{ color: "var(--muted)", fontWeight: 400 }}>(leave blank to keep current)</span>}
              </label>
              <div style={{ position: "relative" }}>
                <input
                  type={showPass ? "text" : "password"}
                  className="input"
                  style={{ ...inputStyle, paddingRight: "3rem", letterSpacing: showPass ? "normal" : "0.2em" }}
                  value={emailPass}
                  onChange={e => setEmailPass(e.target.value)}
                  placeholder={hasEmailPass ? "••••••••••••••••" : "xxxx xxxx xxxx xxxx"}
                />
                <button type="button" onClick={() => setShowPass(!showPass)}
                  style={{ position: "absolute", right: 12, top: "50%", transform: "translateY(-50%)",
                    border: "none", background: "transparent", cursor: "pointer", color: "var(--muted)", padding: 2 }}>
                  {showPass ? <EyeOff size={16} /> : <Eye size={16} />}
                </button>
              </div>
              <p style={{ fontSize: "0.75rem", color: "var(--muted)", marginTop: "0.4rem" }}>
                Generate an App Password at Google Account → Security → 2-Step Verification → App passwords.
              </p>
            </div>

            <div style={{ display: "flex", gap: 10 }}>
              <button type="submit" className="btn btn-primary" disabled={savingEmail} style={{ width: "auto" }}>
                {savingEmail ? "Saving..." : "Save Email Config"}
              </button>
              <button type="button" onClick={handleTestEmail} disabled={testingEmail || !emailUser}
                className="btn btn-outline" style={{ width: "auto", display: "flex", alignItems: "center", gap: 6 }}>
                <Send size={14} /> {testingEmail ? "Sending..." : "Send Test Email"}
              </button>
            </div>
          </form>
        </div>
        )}

        {/* Google Integration */}
        {activeTab === 'integrations' && (
        <div className="glass-panel" style={{ padding: "2rem" }}>
          <div className="flex items-center gap-2 section-header">
            <Mail size={20} className="text-[var(--primary)]" />
            <h2>Google Account Integration</h2>
          </div>

          <p style={{ fontSize: "0.875rem", color: "var(--muted)", marginBottom: "1.5rem" }}>
            Connect your Google account via OAuth to enable <strong>Calendar Sync</strong> for meetings and automatically pull client <strong>Gmail</strong> replies into your Communications tab.
          </p>

          <div style={{ padding: "1.5rem", backgroundColor: "var(--muted-bg)", borderRadius: "0.5rem", border: "1px solid var(--border)" }}>
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: hasToken ? "1rem" : "0" }}>
              <div>
                <div style={{ fontWeight: 800 }}>Connection Status</div>
                <div style={{ display: "flex", alignItems: "center", gap: "0.5rem", fontSize: "0.875rem", marginTop: "0.25rem",
                  color: hasToken ? "var(--status-green-fg)" : "var(--muted)" }}>
                  {hasToken ? <><CheckCircle2 size={16} /> Connected</> : "Not Connected"}
                </div>
              </div>
              {!hasToken ? (
                <a href="/api/gmail/auth" 
                  className="btn btn-primary" 
                  style={{ width: "auto", textDecoration: "none" }}
                >
                  <LinkIcon size={16} /> Sign in with Google
                </a>
              ) : (
                <div style={{ display: "flex", gap: "0.5rem" }}>
                  <button onClick={handleSync} disabled={syncing} className="btn btn-primary" style={{ width: "auto" }}>
                    <RefreshCw size={16} className={syncing ? "animate-spin" : ""} />
                    {syncing ? "Syncing..." : "Sync Emails Now"}
                  </button>
                  <button onClick={handleDisconnectGoogle} className="btn btn-outline" style={{ width: "auto", color: "var(--status-red-fg)", borderColor: "var(--status-red-fg)" }}>
                    Disconnect
                  </button>
                </div>
              )}
            </div>
            {hasToken && (
              <p style={{ fontSize: "0.75rem", color: "var(--muted)", margin: 0 }}>
                Syncing will look for recent emails from addresses in your Contacts list and log them automatically.
              </p>
            )}
          </div>
        </div>
        )}

        {/* SMS Configuration */}
        {activeTab === 'integrations' && (
        <div className="glass-panel" style={{ padding: "2rem" }}>
          <div className="flex items-center gap-2 section-header">
            <ShieldCheck size={20} className="text-[var(--primary)]" />
            <h2>SMS Configuration</h2>
          </div>

          <p style={{ fontSize: "0.875rem", color: "var(--muted)", marginBottom: "1.5rem" }}>
            Connect your Twilio account to send automated text messages and reminders to clients.
          </p>

          <form onSubmit={handleSave} className="space-y-4 mb-6">
            <div>
              <label style={labelStyle}>Twilio Account SID</label>
              <input type="text" style={inputStyle} value={twilioSid}
                onChange={e => setTwilioSid(e.target.value)} placeholder="ACxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxx" />
            </div>
            <div>
              <label style={labelStyle}>Twilio Auth Token</label>
              <input type="password" style={inputStyle} value={twilioAuthToken}
                onChange={e => setTwilioAuthToken(e.target.value)} placeholder="••••••••••••••••••••••••••••••••" />
            </div>
            <div>
              <label style={labelStyle}>Twilio Phone Number</label>
              <input type="text" style={inputStyle} value={twilioPhone}
                onChange={e => setTwilioPhone(e.target.value)} placeholder="+1234567890" />
            </div>
            <div style={{ padding: "10px 12px", borderRadius: 8, background: "var(--muted-bg)", border: "1px solid var(--border)", fontSize: 12 }}>
              <div style={{ fontWeight: 700, marginBottom: 4 }}>2-Way SMS Inbound Webhook (Twilio)</div>
              <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 8 }}>
                <code style={{ fontSize: 11, wordBreak: "break-all" }}>
                  {typeof window !== "undefined" ? `${window.location.origin}/api/sms/webhook` : "/api/sms/webhook"}
                </code>
                <button
                  type="button"
                  className="btn btn-outline"
                  style={{ width: "auto", padding: "4px 10px", fontSize: 11 }}
                  onClick={() => {
                    const url = typeof window !== "undefined" ? `${window.location.origin}/api/sms/webhook` : "/api/sms/webhook";
                    navigator.clipboard?.writeText(url);
                    setCopiedWebhook("sms");
                    setTimeout(() => setCopiedWebhook(null), 2000);
                  }}
                >
                  <Copy size={12} /> {copiedWebhook === "sms" ? "Copied" : "Copy"}
                </button>
              </div>
            </div>
            <div style={{ display: "flex", gap: 10 }}>
              <button type="submit" className="btn btn-primary" style={{ width: "auto" }}>Save SMS Config</button>
              <button type="button" onClick={handleTestSms} disabled={testingSms} className="btn btn-outline" style={{ width: "auto" }}>
                {testingSms ? "Sending..." : "Send Test SMS"}
              </button>
            </div>
          </form>
        </div>
        )}

        {/* Payment Gateways */}
        {activeTab === 'integrations' && (
        <div className="glass-panel" style={{ padding: "2rem" }}>
          <div className="flex items-center gap-2 section-header">
            <ShieldCheck size={20} className="text-[var(--primary)]" />
            <h2>Payment Gateways</h2>
          </div>

          <p style={{ fontSize: "0.875rem", color: "var(--muted)", marginBottom: "1.5rem" }}>
            Connect your payment gateways to allow clients to pay invoices and retainers directly from their portal.
          </p>

          <form onSubmit={handleSave} className="space-y-4 mb-6">
            {/* Stripe Checkout & Auto-Pay */}
            <div style={{ padding: '1.15rem', borderRadius: 12, border: '1px solid var(--border)', background: '#FAF9F6' }}>
              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: 10, marginBottom: 12 }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                  <CreditCard size={17} className="text-[var(--primary)]" />
                  <h3 style={{ fontSize: 15, fontWeight: 700, margin: 0 }}>Stripe Checkout (Cards, Apple Pay, Google Pay &amp; ACH)</h3>
                </div>
                <label style={{ display: 'flex', alignItems: 'center', gap: 6, cursor: 'pointer', fontSize: 13, fontWeight: 600 }}>
                  <input type="checkbox" checked={enableStripe} onChange={e => setEnableStripe(e.target.checked)} /> Enable Stripe
                </label>
              </div>

              <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
                <div>
                  <label style={labelStyle}>Stripe Publishable Key</label>
                  <input type="text" style={inputStyle} value={stripePublishableKey}
                    onChange={e => setStripePublishableKey(e.target.value)} placeholder="pk_live_... or pk_test_..." />
                </div>
                <div>
                  <label style={labelStyle}>
                    Stripe Secret Key {hasStripeSecretKey && <span style={{ color: '#0F766E', fontWeight: 700 }}>(Saved)</span>}
                  </label>
                  <input type="password" style={inputStyle} value={stripeSecretKey}
                    onChange={e => setStripeSecretKey(e.target.value)} placeholder={hasStripeSecretKey ? "Enter new key to replace existing secret" : "sk_live_... or sk_test_..."} />
                </div>
                <div>
                  <label style={labelStyle}>
                    Stripe Webhook Signing Secret {hasStripeWebhookSecret && <span style={{ color: '#0F766E', fontWeight: 700 }}>(Saved)</span>}
                  </label>
                  <input type="password" style={inputStyle} value={stripeWebhookSecret}
                    onChange={e => setStripeWebhookSecret(e.target.value)} placeholder={hasStripeWebhookSecret ? "Enter new signing secret to replace existing" : "whsec_..."} />
                </div>

                <label style={{ display: 'flex', alignItems: 'center', gap: 8, cursor: 'pointer', fontSize: 13, fontWeight: 600, marginTop: 4 }}>
                  <input type="checkbox" checked={enableAutoPay} onChange={e => setEnableAutoPay(e.target.checked)} />
                  Enable Auto-Pay (save client card during checkout &amp; auto-charge future installment due dates)
                </label>

                <div style={{ padding: "8px 10px", borderRadius: 8, background: "#fff", border: "1px solid var(--border)", fontSize: 12 }}>
                  <div style={{ fontWeight: 700, marginBottom: 4 }}>Stripe Webhook Endpoint</div>
                  <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 8 }}>
                    <code style={{ fontSize: 11, wordBreak: "break-all" }}>
                      {typeof window !== "undefined" ? `${window.location.origin}/api/stripe/webhook` : "/api/stripe/webhook"}
                    </code>
                    <button
                      type="button"
                      className="btn btn-outline"
                      style={{ width: "auto", padding: "4px 10px", fontSize: 11 }}
                      onClick={() => {
                        const url = typeof window !== "undefined" ? `${window.location.origin}/api/stripe/webhook` : "/api/stripe/webhook";
                        navigator.clipboard?.writeText(url);
                        setCopiedWebhook("stripe");
                        setTimeout(() => setCopiedWebhook(null), 2000);
                      }}
                    >
                      <Copy size={12} /> {copiedWebhook === "stripe" ? "Copied" : "Copy"}
                    </button>
                  </div>
                </div>
              </div>
            </div>

            {/* Studio Billing Defaults: Tax, Tips, Late Fees & Promo Codes */}
            <div style={{ padding: '1.15rem', borderRadius: 12, border: '1px solid var(--border)', background: '#fff' }}>
              <h3 style={{ fontSize: 15, fontWeight: 700, margin: '0 0 12px' }}>Invoice Billing Defaults (Tax, Tips, Late Fees &amp; Promo Codes)</h3>
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(180px, 1fr))', gap: 12 }}>
                <div>
                  <label style={labelStyle}>Default Sales Tax (%)</label>
                  <input
                    type="number"
                    min="0"
                    max="50"
                    step="0.1"
                    style={inputStyle}
                    value={billingDefaults.defaultTaxRatePct}
                    onChange={e => setBillingDefaults(prev => ({ ...prev, defaultTaxRatePct: Number(e.target.value) || 0 }))}
                  />
                </div>
                <div>
                  <label style={labelStyle}>Late Fee Amount ($)</label>
                  <input
                    type="number"
                    min="0"
                    step="1"
                    style={inputStyle}
                    value={billingDefaults.lateFeeAmount}
                    onChange={e => setBillingDefaults(prev => ({ ...prev, lateFeeAmount: Number(e.target.value) || 0 }))}
                  />
                </div>
                <div>
                  <label style={labelStyle}>Grace Period (Days)</label>
                  <input
                    type="number"
                    min="0"
                    max="60"
                    style={inputStyle}
                    value={billingDefaults.lateFeeGraceDays}
                    onChange={e => setBillingDefaults(prev => ({ ...prev, lateFeeGraceDays: Math.max(0, Number(e.target.value) || 0) }))}
                  />
                </div>
              </div>

              <div style={{ display: 'flex', flexWrap: 'wrap', gap: 18, marginTop: 12 }}>
                <label style={{ display: 'flex', alignItems: 'center', gap: 6, fontSize: 13, fontWeight: 600, cursor: 'pointer' }}>
                  <input
                    type="checkbox"
                    checked={billingDefaults.enableTips}
                    onChange={e => setBillingDefaults(prev => ({ ...prev, enableTips: e.target.checked }))}
                  />
                  Allow Client Tips / Gratuity in Portal
                </label>
                <label style={{ display: 'flex', alignItems: 'center', gap: 6, fontSize: 13, fontWeight: 600, cursor: 'pointer' }}>
                  <input
                    type="checkbox"
                    checked={billingDefaults.lateFeeEnabled}
                    onChange={e => setBillingDefaults(prev => ({ ...prev, lateFeeEnabled: e.target.checked }))}
                  />
                  Auto-Apply Late Fee Past Grace Period
                </label>
              </div>

              {/* Invoice Promo Codes */}
              <div style={{ marginTop: 16, paddingTop: 14, borderTop: '1px solid var(--border)' }}>
                <label style={labelStyle}>Invoice Promo Codes</label>
                <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8, marginBottom: 10 }}>
                  <input
                    type="text"
                    style={{ ...inputStyle, width: 150, textTransform: 'uppercase' }}
                    placeholder="SPRING15"
                    value={newPromoCode}
                    onChange={e => setNewPromoCode(e.target.value.toUpperCase())}
                  />
                  <select
                    style={{ ...inputStyle, width: 120 }}
                    value={newPromoType}
                    onChange={e => setNewPromoType(e.target.value === 'fixed' ? 'fixed' : 'percent')}
                  >
                    <option value="percent">% Off</option>
                    <option value="fixed">$ Off</option>
                  </select>
                  <input
                    type="number"
                    min="1"
                    style={{ ...inputStyle, width: 90 }}
                    value={newPromoValue}
                    onChange={e => setNewPromoValue(e.target.value)}
                  />
                  <button
                    type="button"
                    className="btn btn-outline"
                    style={{ width: 'auto' }}
                    onClick={() => {
                      const clean = newPromoCode.trim().toUpperCase();
                      const val = Number(newPromoValue) || 0;
                      if (!clean || val <= 0) return;
                      setBillingDefaults(prev => ({
                        ...prev,
                        promoCodes: [
                          ...prev.promoCodes.filter(p => p.code !== clean),
                          { code: clean, type: newPromoType, value: val, active: true },
                        ],
                      }));
                      setNewPromoCode("");
                    }}
                  >
                    <Plus size={14} /> Add Code
                  </button>
                </div>
                {billingDefaults.promoCodes.length > 0 && (
                  <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>
                    {billingDefaults.promoCodes.map((p) => (
                      <span
                        key={p.code}
                        style={{
                          display: 'inline-flex',
                          alignItems: 'center',
                          gap: 6,
                          padding: '4px 10px',
                          borderRadius: 999,
                          background: '#EAF5F1',
                          color: '#0B5D56',
                          fontSize: 12,
                          fontWeight: 700,
                        }}
                      >
                        {p.code} ({p.type === 'percent' ? `${p.value}%` : `$${p.value}`} off)
                        <button
                          type="button"
                          onClick={() =>
                            setBillingDefaults(prev => ({
                              ...prev,
                              promoCodes: prev.promoCodes.filter(x => x.code !== p.code),
                            }))
                          }
                          style={{ background: 'none', border: 'none', cursor: 'pointer', padding: 0, color: '#B91C1C' }}
                          aria-label={`Remove ${p.code}`}
                        >
                          <Trash2 size={12} />
                        </button>
                      </span>
                    ))}
                  </div>
                )}
              </div>
            </div>

            {/* Multi-Currency Converter & RBC Daily FX Rate */}
            <div style={{ marginBottom: '2rem', paddingBottom: '1.5rem', borderBottom: '1px solid var(--border)' }}>
              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 10 }}>
                <div>
                  <h3 style={{ fontSize: 15, fontWeight: 700, margin: 0 }}>Multi-Currency Converter (USD / CAD / GBP)</h3>
                  <p style={{ fontSize: '0.78rem', color: 'var(--muted)', margin: '4px 0 0' }}>
                    Quotes stay stored in USD. Clients can switch to CAD or GBP using the daily Bank of Canada rate + RBC bank spread (or your manual daily RBC override).
                  </p>
                </div>
                <label style={{ display: 'flex', alignItems: 'center', gap: 6, cursor: 'pointer', fontSize: 13, fontWeight: 600, whiteSpace: 'nowrap' }}>
                  <input
                    type="checkbox"
                    checked={currencyConfig.enabled}
                    onChange={e => setCurrencyConfig(prev => ({ ...prev, enabled: e.target.checked }))}
                  />
                  Enable Converter
                </label>
              </div>

              {liveFx && (
                <div style={{ display: 'flex', flexWrap: 'wrap', gap: 12, padding: '10px 14px', borderRadius: 10, background: 'var(--bg-subtle, #f8fafc)', border: '1px solid var(--border)', marginBottom: 14, fontSize: 12.5 }}>
                  <div>
                    <span style={{ color: 'var(--muted)', fontWeight: 600 }}>Active CAD Rate: </span>
                    <strong style={{ color: 'var(--foreground)' }}>1 USD = {liveFx.rates.CAD.toFixed(4)} CAD</strong>
                    <span style={{ color: 'var(--muted)', marginLeft: 6 }}>(BoC mid: {liveFx.midMarketRates.CAD.toFixed(4)})</span>
                  </div>
                  <div>
                    <span style={{ color: 'var(--muted)', fontWeight: 600 }}>Active GBP Rate: </span>
                    <strong style={{ color: 'var(--foreground)' }}>1 USD = {liveFx.rates.GBP.toFixed(4)} GBP</strong>
                    <span style={{ color: 'var(--muted)', marginLeft: 6 }}>(BoC mid: {liveFx.midMarketRates.GBP.toFixed(4)})</span>
                  </div>
                  <div style={{ color: 'var(--muted)', width: '100%', fontSize: 11.5 }}>
                    Source: {liveFx.source} · As of {liveFx.asOfDate}
                  </div>
                </div>
              )}

              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(180px, 1fr))', gap: 12 }}>
                <div>
                  <label style={labelStyle}>RBC Bank Spread (%)</label>
                  <input
                    type="number"
                    min="0"
                    max="15"
                    step="0.1"
                    style={inputStyle}
                    value={currencyConfig.rbcSpreadPct}
                    onChange={e =>
                      setCurrencyConfig(prev => ({
                        ...prev,
                        rbcSpreadPct: Math.max(0, Math.min(15, Number(e.target.value) || 0)),
                      }))
                    }
                  />
                  <p style={{ fontSize: '0.72rem', color: 'var(--muted)', marginTop: 4 }}>
                    RBC retail FX typically adds ~2.5% over Bank of Canada mid-market.
                  </p>
                </div>
                <div>
                  <label style={labelStyle}>Manual Daily RBC CAD Override (optional)</label>
                  <input
                    type="number"
                    min="0"
                    step="0.0001"
                    style={inputStyle}
                    value={currencyConfig.manualCadRate ?? ''}
                    placeholder={liveFx ? `Auto (${liveFx.rates.CAD.toFixed(4)})` : 'e.g. 1.4350'}
                    onChange={e =>
                      setCurrencyConfig(prev => ({
                        ...prev,
                        manualCadRate: e.target.value.trim() === '' ? null : Number(e.target.value),
                        manualRateDate: new Date().toISOString().slice(0, 10),
                      }))
                    }
                  />
                </div>
                <div>
                  <label style={labelStyle}>Manual Daily GBP Override (optional)</label>
                  <input
                    type="number"
                    min="0"
                    step="0.0001"
                    style={inputStyle}
                    value={currencyConfig.manualGbpRate ?? ''}
                    placeholder={liveFx ? `Auto (${liveFx.rates.GBP.toFixed(4)})` : 'e.g. 0.8100'}
                    onChange={e =>
                      setCurrencyConfig(prev => ({
                        ...prev,
                        manualGbpRate: e.target.value.trim() === '' ? null : Number(e.target.value),
                        manualRateDate: new Date().toISOString().slice(0, 10),
                      }))
                    }
                  />
                </div>
              </div>

              {(currencyConfig.manualCadRate !== null || currencyConfig.manualGbpRate !== null) && (
                <button
                  type="button"
                  onClick={() =>
                    setCurrencyConfig(prev => ({
                      ...prev,
                      manualCadRate: null,
                      manualGbpRate: null,
                      manualRateDate: null,
                    }))
                  }
                  style={{
                    marginTop: 10,
                    background: 'none',
                    border: 'none',
                    padding: 0,
                    color: 'var(--primary)',
                    fontSize: 12.5,
                    fontWeight: 600,
                    cursor: 'pointer',
                    textDecoration: 'underline',
                  }}
                >
                  Clear manual overrides (return to auto daily Bank of Canada + RBC spread)
                </button>
              )}
            </div>

            <div>
              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
                <label style={labelStyle}>PayPal Client ID</label>
                <label style={{ display: 'flex', alignItems: 'center', gap: 6, cursor: 'pointer', fontSize: 13, fontWeight: 600 }}>
                  <input type="checkbox" checked={enablePaypal} onChange={e => setEnablePaypal(e.target.checked)} /> Enable PayPal
                </label>
              </div>
              <input type="text" style={inputStyle} value={paypalClientId}
                onChange={e => setPaypalClientId(e.target.value)} placeholder="AYxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxx" />
              <p style={{ fontSize: "0.75rem", color: "var(--muted)", marginTop: "0.4rem" }}>
                Find this in your <a href="https://developer.paypal.com/dashboard/applications/live" target="_blank" rel="noreferrer" style={{ color: "var(--primary)", textDecoration: "underline" }}>PayPal Developer Dashboard</a>.
              </p>
            </div>
            
            <div style={{ marginTop: '2rem', paddingTop: '1.5rem', borderTop: '1px solid var(--border)' }}>
              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 12 }}>
                <h3 style={{ fontSize: 15, fontWeight: 700, margin: 0 }}>Square Web Payments</h3>
                <label style={{ display: 'flex', alignItems: 'center', gap: 6, cursor: 'pointer', fontSize: 13, fontWeight: 600 }}>
                  <input type="checkbox" checked={enableSquare} onChange={e => setEnableSquare(e.target.checked)} /> Enable Square
                </label>
              </div>
              <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
                <div>
                  <label style={labelStyle}>Square Application ID</label>
                  <input type="text" style={inputStyle} value={squareAppId}
                    onChange={e => setSquareAppId(e.target.value)} placeholder="sq0idp-xxxxxxxxxxxxxxxx" />
                </div>
                <div>
                  <label style={labelStyle}>Square Location ID</label>
                  <input type="text" style={inputStyle} value={squareLocationId}
                    onChange={e => setSquareLocationId(e.target.value)} placeholder="LXXXXXXXXXXXX" />
                </div>
                <div>
                  <label style={labelStyle}>Square Access Token (Secret)</label>
                  <input type="password" style={inputStyle} value={squareAccessToken}
                    onChange={e => setSquareAccessToken(e.target.value)} placeholder="EAAAExxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxx" />
                </div>
              </div>
            </div>
            <div style={{ display: "flex", gap: 10 }}>
              <button type="submit" className="btn btn-primary" style={{ width: "auto" }} disabled={saving}>
                {saving ? "Saving..." : "Save Gateways"}
              </button>
            </div>
          </form>
        </div>
        )}
      </div>

        {/* Custom Domains */}
        {activeTab === 'domains' && (
        <div className="glass-panel" style={{ padding: "2rem", gridColumn: "1 / -1" }}>
          <div className="flex items-center gap-2 section-header">
            <h2>Custom Domain</h2>
          </div>

          <p style={{ fontSize: "0.875rem", color: "var(--muted)", marginBottom: "1.5rem" }}>
            Map your own custom domain (e.g., <code>portal.yourbusiness.com</code>) to your CRM to white-label your public links.
          </p>

          <form onSubmit={handleSaveDomain} className="space-y-4 mb-6" style={{ maxWidth: 500 }}>
            <div>
              <label style={labelStyle}>Your Custom Domain</label>
              <input type="text" style={inputStyle} value={customDomain}
                onChange={e => setCustomDomain(e.target.value)} placeholder="portal.yourdomain.com" />
              {isCheckingAvailability && (
                <div style={{ fontSize: '0.75rem', color: 'var(--muted)', marginTop: '0.25rem' }}>Checking availability...</div>
              )}
              {domainAvailable === false && !isCheckingAvailability && (
                <div className="text-xs text-red-700 mt-1 font-semibold">
                  Not available or already taken
                </div>
              )}
              {domainAvailable === true && !isCheckingAvailability && customDomain.includes('.') && (
                <div className="text-xs text-emerald-700 mt-1 font-semibold">
                  Domain is available!
                </div>
              )}
            </div>
            <div style={{ display: "flex", gap: 10 }}>
              <button type="submit" className="btn btn-primary" style={{ width: "auto" }} disabled={savingDomain || domainAvailable === false || isCheckingAvailability}>
                {savingDomain ? "Saving..." : "Add Domain"}
              </button>
              {customDomain && (
                <button type="button" onClick={handleRemoveDomain} disabled={savingDomain} className="btn btn-outline" style={{ width: "auto", color: "var(--status-red-fg)", borderColor: "var(--status-red-fg)" }}>
                  Remove Domain
                </button>
              )}
            </div>
          </form>

          {customDomain && (
            <div style={{ padding: "1.5rem", backgroundColor: "var(--muted-bg)", borderRadius: "0.5rem", border: "1px solid var(--border)" }}>
              <div style={{ fontWeight: 800, marginBottom: "0.5rem" }}>DNS Configuration</div>
              
              {domainStatus?.verified ? (
                <div style={{ color: "var(--status-green-fg)", display: "flex", alignItems: "center", gap: "0.5rem" }}>
                  <CheckCircle2 size={16} /> Domain Verified and Active
                </div>
              ) : (
                <>
                  <p style={{ fontSize: "0.875rem", marginBottom: "1rem" }}>
                    Please configure your DNS settings to point to Vercel:
                  </p>
                  <table style={{ width: "100%", fontSize: "0.875rem", textAlign: "left", borderCollapse: "collapse", marginBottom: "1rem" }}>
                    <thead>
                      <tr style={{ borderBottom: "1px solid var(--border)" }}>
                        <th style={{ padding: "0.5rem" }}>Type</th>
                        <th style={{ padding: "0.5rem" }}>Name</th>
                        <th style={{ padding: "0.5rem" }}>Value</th>
                      </tr>
                    </thead>
                    <tbody>
                      <tr>
                        <td style={{ padding: "0.5rem" }}>CNAME</td>
                        <td style={{ padding: "0.5rem" }}>{customDomain.split('.').slice(0, -2).join('.') || '@'}</td>
                        <td style={{ padding: "0.5rem", fontFamily: "monospace" }}>cname.vercel-dns.com</td>
                      </tr>
                      {customDomain.split('.').length === 2 && (
                        <tr>
                          <td style={{ padding: "0.5rem" }}>A</td>
                          <td style={{ padding: "0.5rem" }}>@</td>
                          <td style={{ padding: "0.5rem", fontFamily: "monospace" }}>76.76.21.21</td>
                        </tr>
                      )}
                    </tbody>
                  </table>
                  <div style={{ display: "flex", gap: "1rem" }}>
                    <button onClick={() => handleCheckDomain(customDomain)} disabled={checkingDomain} className="btn btn-outline" style={{ width: "auto" }}>
                      {checkingDomain ? "Checking..." : "Refresh Status"}
                    </button>
                  </div>
                </>
              )}
            </div>
          )}

        </div>
        )}

    </div>
  );
}

export default function SettingsPage() {
  return (
    <Suspense fallback={<div className="empty-state">Loading settings…</div>}>
      <SettingsInner />
    </Suspense>
  );
}
