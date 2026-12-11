"use client";

import { useState, useEffect, useMemo } from "react";
import { createPortal } from "react-dom";
import Link from "next/link";
import {
  FileText,
  DollarSign,
  Plus,
  Edit2,
  Trash2,
  Check,
  X,
  Printer,
  Search,
  PieChart,
  Send,
  ShoppingBag,
  FolderKanban,
  ArrowUpRight,
  Split,
  Bell,
} from "lucide-react";
import ContractBuilder from "@/components/ContractBuilder";
import InvoiceBuilder from "@/components/InvoiceBuilder";
import PaymentScheduleModal from "@/components/finance/PaymentScheduleModal";
import { formatDate } from "@/lib/formatDate";
import {
  computeFinanceSummary,
  formatCurrency,
  type FinanceExpense,
  type FinanceInvoice,
} from "@/lib/finance-utils";
import FinanceKpiStrip from "@/components/finance/FinanceKpiStrip";
import ExpensesSection from "@/components/finance/ExpensesSection";
import { printContractPdf, printInvoicePdf } from "@/lib/pdf-document";

interface InquiryOption {
  Inquiry_ID: number;
  Contact_Name: string;
  Service_Type: string;
  Event_Date?: string;
  Estimated_Value?: number;
}

interface Invoice {
  Invoice_ID: number;
  Inquiry_ID: number;
  Contact_Name: string;
  Contact_Email?: string;
  Service_Type: string;
  Issue_Date: string;
  Due_Date: string;
  Status: string;
  Total_Amount: number;
  Invoice_Items?: { Item_ID: number; Description: string; Quantity: number; Price: number }[];
}

interface Expense {
  Expense_ID: number;
  Category: string;
  Amount: number;
  Expense_Date: string;
  Description: string;
}

interface Contract {
  Contract_ID: number;
  Inquiry_ID: number;
  Contact_Name: string;
  Service_Type: string;
  Contract_Text: string;
  Contract_Title: string;
  Status: string;
  Sent_Date: string;
  Signed_Date: string;
  Provider_Signature?: string;
  Client_Signature?: string;
  Signers?: string;
  Type?: string;
}

export default function FinancePage() {
  const [activeTab, setActiveTab] = useState("overview");
  const [inquiries, setInquiries] = useState<InquiryOption[]>([]);
  
  // Invoice State
  const [invoices, setInvoices] = useState<Invoice[]>([]);
  const [loadingInvoices, setLoadingInvoices] = useState(false);

  // Expense State
  const [expenses, setExpenses] = useState<FinanceExpense[]>([]);
  const [loadingExpenses, setLoadingExpenses] = useState(false);
  const [expenseForm, setExpenseForm] = useState({ category: "Gear & Equipment", amount: "", date: new Date().toISOString().split('T')[0], description: "" });
  const [showExpenseForm, setShowExpenseForm] = useState(false);

  // Contract State
  const [contracts, setContracts] = useState<Contract[]>([]);
  const [loadingContracts, setLoadingContracts] = useState(false);
  const [showContractForm, setShowContractForm] = useState(false);
  const [contractForm, setContractForm] = useState({ inquiryId: "", contractText: "This agreement is between the Service Provider and the Client...", status: "Draft", sentDate: "" });
  const [viewContract, setViewContract] = useState<Contract | null>(null);
  const [showFullBuilder, setShowFullBuilder] = useState(false);
  const [builderType, setBuilderType] = useState<"Contract" | "Proposal">("Contract");
  const [builderDrafts, setBuilderDrafts] = useState<{Draft_ID:number;Title:string;Status:string;Updated_At:string;Signers:string;Type?:string}[]>([]);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [showNewContractModal, setShowNewContractModal] = useState(false);
  const [allContacts, setAllContacts] = useState<{Contact_ID:number;Name:string;Email:string}[]>([]);
  const [selectedClient, setSelectedClient] = useState<{Contact_ID:number;Name:string;Email:string} | null>(null);
  const [contactSearch, setContactSearch] = useState('');

  // Invoice Builder State
  const [showInvoiceBuilder, setShowInvoiceBuilder] = useState(false);
  const [showScheduleModal, setShowScheduleModal] = useState(false);
  const [runningReminders, setRunningReminders] = useState(false);
  const [reminderNotice, setReminderNotice] = useState<string | null>(null);
  const [invoiceBuilderDrafts, setInvoiceBuilderDrafts] = useState<{Draft_ID:number;Title:string;Status:string;Updated_At:string;Client_Name:string;Client_Email:string;Due_Date:string}[]>([]);
  const [studioBranding, setStudioBranding] = useState<{
    companyName: string;
    businessLogo: string | null;
    businessAddress: string;
    brandColor: string;
  }>({ companyName: "", businessLogo: null, businessAddress: "", brandColor: "#0f766e" });

  useEffect(() => {
    fetchInquiries();
    fetchInvoices();
    fetchContracts();
    fetchExpenses();
    fetchBuilderDrafts();
    fetchInvoiceBuilderDrafts();
    fetch("/api/settings")
      .then((r) => r.json())
      .then((d) => {
        const cfg = d.config || d;
        setStudioBranding({
          companyName: cfg.companyName || cfg.Company_Name || "",
          businessLogo: cfg.businessLogo || cfg.Business_Logo || null,
          businessAddress: cfg.businessAddress || cfg.Business_Address || "",
          brandColor: cfg.brandColor || cfg.Brand_Color || "#0f766e",
        });
      })
      .catch(() => {});
    const params = new URLSearchParams(window.location.search);
    const tab = params.get("tab");
    const create = params.get("create");
    const clientId = params.get("client");

    fetch('/api/contacts').then(r=>r.json()).then(d=>{ 
      if(d.success) {
        setAllContacts(d.contacts); 
        if (clientId) {
          const clientObj = d.contacts.find((c: any) => c.Contact_ID === Number(clientId));
          if (clientObj) {
            setSelectedClient(clientObj);
          }
        }
      } 
    });
    
    if (tab) {
      setActiveTab(tab);
    }
    
    if (create === "invoice") {
      setShowInvoiceBuilder(true);
    } else if (create === "contract") {
      setBuilderType("Contract");
      setShowNewContractModal(true);
    }
  }, []);

  const fetchInquiries = () => {
    fetch("/api/inquiries")
      .then(res => res.json())
      .then(data => { if (data.success) setInquiries(data.inquiries); });
  };

  const fetchInvoices = () => {
    setLoadingInvoices(true);
    fetch("/api/invoices")
      .then(res => res.json())
      .then(data => { if (data.success) setInvoices(data.invoices); })
      .finally(() => setLoadingInvoices(false));
  };

  const fetchExpenses = () => {
    setLoadingExpenses(true);
    fetch("/api/expenses")
      .then(res => res.json())
      .then(data => { if (data.success) setExpenses(data.expenses || []); })
      .finally(() => setLoadingExpenses(false));
  };

  const fetchContracts = () => {
    setLoadingContracts(true);
    fetch("/api/contracts")
      .then(res => res.json())
      .then(data => { if (data.success) setContracts(data.contracts); })
      .finally(() => setLoadingContracts(false));
  };

  const fetchBuilderDrafts = () => {
    fetch("/api/contract-actions")
      .then(res => res.json())
      .then(data => { if (data.success) setBuilderDrafts(data.drafts || []); })
      .catch(() => {});
  };

  const fetchInvoiceBuilderDrafts = () => {
    fetch("/api/invoice-actions")
      .then(res => res.json())
      .then(data => { if (data.success) setInvoiceBuilderDrafts(data.drafts || []); })
      .catch(() => {});
  };

  const deleteInvoiceBuilderDraft = async (id: number) => {
    await fetch(`/api/invoice-actions?id=${id}`, { method: "DELETE" });
    fetchInvoiceBuilderDrafts();
    fetchInvoices();
  };

  // Handlers

  const handleCreateContract = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      const res = await fetch("/api/contracts", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ ...contractForm, inquiryId: parseInt(contractForm.inquiryId) })
      });
      if (res.ok) {
        setShowContractForm(false);
        fetchContracts();
        setContractForm({ inquiryId: "", contractText: "This agreement is between the Service Provider and the Client...", status: "Draft", sentDate: "" });
      }
    } catch (err) { console.error(err); }
  };

  const deleteInvoice = async (id: number) => {
    const key = `inv-${id}`;
    if (confirmDeleteId !== key) { setConfirmDeleteId(key); setTimeout(() => setConfirmDeleteId(null), 3000); return; }
    setConfirmDeleteId(null);
    await fetch(`/api/invoices?id=${id}`, { method: "DELETE" });
    fetchInvoices();
  };

  const handleCreateExpense = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      const res = await fetch("/api/expenses", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          category: expenseForm.category,
          amount: parseFloat(expenseForm.amount),
          date: expenseForm.date,
          description: expenseForm.description
        })
      });
      if (res.ok) {
        setShowExpenseForm(false);
        setExpenseForm({ category: "Gear & Equipment", amount: "", date: new Date().toISOString().split('T')[0], description: "" });
        fetchExpenses();
      } else {
        const errorData = await res.json();
        alert(`Error saving expense: ${errorData.error || 'Unknown error'}\nDid you run the create_expenses_table.sql script?`);
      }
    } catch (err: any) { 
      console.error(err); 
      alert(`Network error: ${err.message}`);
    }
  };

  const deleteExpense = async (id: number) => {
    const key = `exp-${id}`;
    if (confirmDeleteId !== key) { setConfirmDeleteId(key); setTimeout(() => setConfirmDeleteId(null), 3000); return; }
    setConfirmDeleteId(null);
    await fetch(`/api/expenses?id=${id}`, { method: "DELETE" });
    fetchExpenses();
  };

  const deleteContract = async (id: number) => {
    const key = `cnt-${id}`;
    if (confirmDeleteId !== key) { setConfirmDeleteId(key); setTimeout(() => setConfirmDeleteId(null), 3000); return; }
    setConfirmDeleteId(null);
    await fetch(`/api/contracts?id=${id}`, { method: "DELETE" });
    fetchContracts();
  };

  const deleteBuilderDraft = async (id: number) => {
    const key = `draft-${id}`;
    if (confirmDeleteId !== key) { setConfirmDeleteId(key); setTimeout(() => setConfirmDeleteId(null), 3000); return; }
    setConfirmDeleteId(null);
    await fetch(`/api/contract-actions?id=${id}`, { method: "DELETE" });
    fetchBuilderDrafts();
  };

  const updateInvoiceStatus = async (id: number, status: string) => {
    await fetch("/api/invoices", { method: "PUT", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ invoiceId: id, status }) });
    fetchInvoices();
  };

  const updateContractStatus = async (id: number, status: string) => {
    const body: any = { contractId: id, status };
    if (status === "Signed") body.signedDate = new Date().toISOString().split('T')[0];
    await fetch("/api/contracts", { method: "PUT", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });
    fetchContracts();
  };

  const [resendingId, setResendingId] = useState<number | null>(null);
  const resendContract = async (id: number) => {
    setResendingId(id);
    try {
      const res = await fetch("/api/contract-actions", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "resend_contract", contractId: id })
      });
      const data = await res.json();
      if (data.success) {
        alert("Resent successfully to " + data.sentTo.join(', '));
      } else {
        alert("Failed to resend: " + data.error);
      }
    } catch (err) {
      alert("Error resending document.");
    } finally {
      setResendingId(null);
    }
  };

  const openExpenseForm = (presetCategory?: string) => {
    setActiveTab("overview");
    if (presetCategory) {
      setExpenseForm((prev) => ({ ...prev, category: presetCategory }));
    }
    setShowExpenseForm(true);
  };

  const financeMetrics = useMemo(
    () => computeFinanceSummary(invoices as FinanceInvoice[], expenses),
    [invoices, expenses]
  );

  const contractDocs = useMemo(
    () => contracts.filter((c) => (c.Type || "Contract") === "Contract"),
    [contracts]
  );
  const proposalDocs = useMemo(
    () => contracts.filter((c) => (c.Type || "Contract") === "Proposal"),
    [contracts]
  );
  const contractDrafts = useMemo(
    () => builderDrafts.filter((d) => (d.Type || "Contract") === "Contract"),
    [builderDrafts]
  );
  const proposalDrafts = useMemo(
    () => builderDrafts.filter((d) => (d.Type || "Contract") === "Proposal"),
    [builderDrafts]
  );

  const totalInvoicesBadge = invoices.length + invoiceBuilderDrafts.length;
  const totalProposalsBadge = proposalDocs.length + proposalDrafts.length;
  const totalContractsBadge = contractDocs.length + contractDrafts.length;

  const activeDocDrafts = activeTab === "contracts" ? contractDrafts : proposalDrafts;
  const activeDocs = activeTab === "contracts" ? contractDocs : proposalDocs;
  const signedActiveDocsCount = activeDocs.filter((c) => c.Status === "Signed").length;

  return (
    <div className="animate-fade-in overflow-x-clip">
      {/* ── New Contract Modal (Portal) ── */}
      {showNewContractModal && typeof window !== 'undefined' && createPortal(
        <div style={{ position: 'fixed', inset: 0, zIndex: 10000, background: 'rgba(0,0,0,0.45)', display: 'flex', alignItems: 'center', justifyContent: 'center', padding: '5vh 16px' }}
          onClick={() => setShowNewContractModal(false)}>
          <div style={{ background: '#fff', borderRadius: 12, padding: 28, width: '100%', maxWidth: 460, display: 'flex', flexDirection: 'column', boxShadow: '0 20px 60px rgba(0,0,0,0.2)' }}
            onClick={e => e.stopPropagation()}>
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 20 }}>
              <div>
                <h2 style={{ margin: 0, fontSize: 18, fontWeight: 700 }}>Create Contract</h2>
                <p style={{ margin: '4px 0 0', fontSize: 13, color: '#6b7280' }}>Select a client to add as a signer</p>
              </div>
              <button onClick={() => setShowNewContractModal(false)} style={{ border: 'none', background: 'none', cursor: 'pointer', color: '#9ca3af', padding: 4 }}><X size={18} /></button>
            </div>
            {/* Search */}
            <div style={{ display: 'flex', alignItems: 'center', gap: 8, border: '1px solid #e5e7eb', borderRadius: 8, padding: '8px 12px', marginBottom: 14 }}>
              <Search size={15} style={{ color: '#9ca3af', flexShrink: 0 }} />
              <input
                autoFocus
                value={contactSearch}
                onChange={e => setContactSearch(e.target.value)}
                placeholder="Search contacts by name or email…"
                style={{ flex: 1, border: 'none', outline: 'none', fontSize: 13, color: '#374151', background: 'transparent' }}
              />
            </div>
            {/* List */}
            <div style={{ overflowY: 'auto', maxHeight: 320, minHeight: 0, display: 'flex', flexDirection: 'column', gap: 2, marginBottom: 16 }}>
              {allContacts
                .filter(c => !contactSearch || c.Name?.toLowerCase().includes(contactSearch.toLowerCase()) || c.Email?.toLowerCase().includes(contactSearch.toLowerCase()))
                .map((c, i) => {
                  const colors = [['#166534','#dcfce7'],['#1e40af','#dbeafe'],['#6b21a8','#f3e8ff'],['#9a3412','#ffedd5']];
                  const [col, bg] = colors[i % colors.length];
                  const initials = c.Name?.split(' ').map((w:string)=>w[0]).join('').slice(0,2).toUpperCase()||'?';
                  const isSel = selectedClient?.Contact_ID === c.Contact_ID;
                  return (
                    <div key={c.Contact_ID}
                      onClick={() => setSelectedClient(c)}
                      style={{ display: 'flex', alignItems: 'center', gap: 12, padding: '10px 12px', borderRadius: 8, cursor: 'pointer',
                        background: isSel ? '#f0fdfa' : 'transparent', border: isSel ? '1px solid #99f6e4' : '1px solid transparent'
                      }}
                      onMouseEnter={e => { if(!isSel)(e.currentTarget as HTMLDivElement).style.background='#f9fafb'; }}
                      onMouseLeave={e => { if(!isSel)(e.currentTarget as HTMLDivElement).style.background='transparent'; }}
                    >
                      <div style={{ width:36, height:36, borderRadius:'50%', background:bg, color:col, fontWeight:700, fontSize:13, display:'flex', alignItems:'center', justifyContent:'center', flexShrink:0 }}>{initials}</div>
                      <div style={{ flex:1, minWidth:0 }}>
                        <div style={{ fontWeight:600, fontSize:13 }}>{c.Name}</div>
                        <div style={{ fontSize:12, color:'#9ca3af', overflow:'hidden', textOverflow:'ellipsis', whiteSpace:'nowrap' }}>{c.Email}</div>
                      </div>
                      {isSel && <Check size={16} style={{ color:'#0d9488', flexShrink:0 }} />}
                    </div>
                  );
                })}
              {allContacts.length === 0 && <div style={{ textAlign:'center', color:'#9ca3af', fontSize:13, padding:24 }}>No contacts found</div>}
            </div>
            {/* Actions */}
            <div style={{ display:'flex', gap:10 }}>
              <button
                onClick={() => { setSelectedClient(null); setShowNewContractModal(false); setShowFullBuilder(true); }}
                style={{ flex:1, padding:'10px', border:'1px solid #e5e7eb', borderRadius:8, background:'transparent', cursor:'pointer', fontSize:13, fontWeight:600, color:'#374151' }}
              >
                Skip – open blank
              </button>
              <button
                onClick={() => { setShowNewContractModal(false); setShowFullBuilder(true); }}
                disabled={!selectedClient}
                style={{ flex:2, padding:'10px', border:'none', borderRadius:8, background: selectedClient ? '#0d9488' : '#d1d5db', color:'#fff', cursor: selectedClient ? 'pointer' : 'not-allowed', fontSize:13, fontWeight:700 }}
              >
                {selectedClient ? `Create with ${selectedClient.Name.split(' ')[0]}` : 'Select a client'}
              </button>
            </div>
          </div>
        </div>,
        document.body
      )}

      {showFullBuilder && typeof window !== 'undefined' && createPortal(
        <ContractBuilder 
          onClose={() => { setShowFullBuilder(false); setSelectedClient(null); }} 
          onDraftSaved={fetchBuilderDrafts}
          initialClient={selectedClient || undefined}
          documentType={builderType}
          onSave={(html) => { 
            setContractForm({...contractForm, contractText: html}); 
            setShowFullBuilder(false);
            setSelectedClient(null);
            fetchBuilderDrafts();
            fetchContracts();
          }} 
        />,
        document.body
      )}

      {showInvoiceBuilder && typeof window !== 'undefined' && createPortal(
        <InvoiceBuilder
          onClose={() => setShowInvoiceBuilder(false)}
          onDraftSaved={() => { fetchInvoiceBuilderDrafts(); fetchInvoices(); }}
        />,
        document.body
      )}

      {showScheduleModal && typeof window !== 'undefined' && createPortal(
        <PaymentScheduleModal
          inquiries={inquiries}
          onClose={() => setShowScheduleModal(false)}
          onCreated={() => {
            fetchInvoices();
            setReminderNotice("Split payment schedule invoices and email reminders created!");
            setTimeout(() => setReminderNotice(null), 5000);
          }}
        />,
        document.body
      )}
      
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3 mb-5">
        <div>
          <h1 className="page-title !mb-1">Finance &amp; Legal</h1>
          <p className="page-subtitle !mb-0">
            Track studio revenue, expenses, client invoices, proposals, and digital contracts.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Link
            href="/dashboard/pipeline"
            className="btn btn-outline !py-2 !px-3 text-xs inline-flex items-center gap-1.5"
          >
            <FolderKanban size={14} /> Projects
          </Link>
          <Link
            href="/dashboard/store"
            className="btn btn-outline !py-2 !px-3 text-xs inline-flex items-center gap-1.5"
          >
            <ShoppingBag size={14} /> Print Store
          </Link>
          <button
            type="button"
            onClick={() => openExpenseForm()}
            className="btn btn-primary !py-2 !px-3.5 text-xs inline-flex items-center gap-1.5"
          >
            <Plus size={15} /> Log Expense
          </button>
        </div>
      </div>

      {/* Top KPI Summary Strip */}
      <FinanceKpiStrip
        metrics={financeMetrics}
        onJumpToInvoices={() => setActiveTab("invoices")}
        onQuickLogExpense={() => openExpenseForm()}
      />

      {viewContract && (
        <div className="mobile-overlay open" style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', padding: '2rem', zIndex: 100 }}>
          <div className="glass-panel" style={{ width: '100%', maxWidth: '860px', maxHeight: '90vh', overflowY: 'auto', padding: '2rem', backgroundColor: 'var(--background)' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: '2rem' }}>
              <div>
                <h2 className="section-header" style={{ marginBottom: 4, border: 'none' }}>{viewContract.Contract_Title || 'Contract Document'}</h2>
                {viewContract.Status === 'Signed' && (
                  <span style={{ display: 'inline-flex', alignItems: 'center', gap: 5, padding: '3px 10px', borderRadius: 20, background: '#dcfce7', color: '#15803d', fontWeight: 700, fontSize: 12 }}>✓ Signed {viewContract.Signed_Date ? `· ${formatDate(viewContract.Signed_Date)}` : ''}</span>
                )}
              </div>
              <div style={{ display: 'flex', gap: '1rem' }}>
                <button
                  type="button"
                  onClick={() =>
                    printContractPdf({
                      title: viewContract.Contract_Title || "Contract Document",
                      companyName: studioBranding.companyName || "Your Studio",
                      businessLogo: studioBranding.businessLogo,
                      businessAddress: studioBranding.businessAddress,
                      clientName: viewContract.Contact_Name,
                      serviceType: viewContract.Service_Type,
                      status: viewContract.Status,
                      sentDate: viewContract.Sent_Date,
                      signedDate: viewContract.Signed_Date,
                      contractHtml: viewContract.Contract_Text,
                      providerSignature: viewContract.Provider_Signature,
                      clientSignature: viewContract.Client_Signature,
                      accentColor: studioBranding.brandColor,
                      documentType: viewContract.Type || "Contract",
                    })
                  }
                  className="btn btn-outline"
                  style={{ width: 'auto', padding: '0.5rem 1rem' }}
                >
                  <Printer size={18} /> Print / PDF
                </button>
                <button onClick={() => setViewContract(null)} className="btn btn-outline" style={{ width: 'auto', padding: '0.5rem 1rem' }}><X size={18} /> Close</button>
              </div>
            </div>

            {/* Contract body */}
            <div
              style={{
                lineHeight: 1.8, fontFamily: 'Georgia, serif', fontSize: 15,
                padding: '56px 72px', backgroundColor: 'white', color: '#1f2937',
                border: '1px solid #e5e7eb', borderRadius: 4,
                minHeight: 400, boxShadow: '0 1px 8px rgba(0,0,0,0.06)',
                marginBottom: 24,
              }}
              dangerouslySetInnerHTML={{ __html: viewContract.Contract_Text || '' }}
            />

            {/* Signatures block */}
            <div style={{ background: '#fff', border: '1px solid #e5e7eb', borderRadius: 8, padding: '28px 32px' }}>
              <div style={{ fontSize: 11, fontWeight: 800, color: '#9ca3af', textTransform: 'uppercase', letterSpacing: '0.08em', marginBottom: 20 }}>Signatures</div>
              <div style={{ display: 'flex', gap: 32, flexWrap: 'wrap' }}>

                {/* Provider signature */}
                {viewContract.Provider_Signature && (
                  <div style={{ flex: 1, minWidth: 220 }}>
                    <div style={{ fontSize: 11, fontWeight: 700, color: '#9ca3af', marginBottom: 8 }}>SERVICE PROVIDER</div>
                    <div style={{ border: '1px solid #e5e7eb', borderRadius: 8, padding: '12px 16px', background: '#f9fafb', position: 'relative' }}>
                      <img src={viewContract.Provider_Signature} alt="Provider signature" style={{ maxHeight: 70, maxWidth: '100%', objectFit: 'contain', display: 'block' }} />
                      <span style={{ position: 'absolute', top: 8, right: 8, fontSize: 10, color: '#0d9488', fontWeight: 700 }}>✓ Pre-signed</span>
                    </div>
                  </div>
                )}

                {/* Client signature */}
                <div style={{ flex: 1, minWidth: 220 }}>
                  <div style={{ fontSize: 11, fontWeight: 700, color: '#9ca3af', marginBottom: 8 }}>CLIENT</div>
                  {viewContract.Client_Signature ? (
                    <div style={{ border: '1px solid #e5e7eb', borderRadius: 8, padding: '12px 16px', background: '#f9fafb', position: 'relative' }}>
                      <img src={viewContract.Client_Signature} alt="Client signature" style={{ maxHeight: 70, maxWidth: '100%', objectFit: 'contain', display: 'block' }} />
                      <span style={{ position: 'absolute', top: 8, right: 8, fontSize: 10, color: '#15803d', fontWeight: 700 }}>✓ Signed</span>
                    </div>
                  ) : (
                    <div style={{ border: '2px dashed #d1d5db', borderRadius: 8, padding: '20px 16px', textAlign: 'center', color: '#9ca3af', fontSize: 13 }}>
                      Awaiting client signature
                    </div>
                  )}
                </div>
              </div>

              {viewContract.Status !== 'Signed' && (
                <p style={{ marginTop: 16, fontSize: 11, color: '#9ca3af' }}>Digital signatures are legally binding under ESIGN and UETA.</p>
              )}
            </div>
          </div>
        </div>
      )}

      <div className="crm-card overflow-hidden">
        <div className="tabs-scroll px-2 border-b border-slate-200/80" role="tablist" aria-label="Finance sections">
          {[
            {
              id: "overview",
              label: "Overview & Expenses",
              icon: PieChart,
              count: expenses.length,
              highlight: false,
            },
            {
              id: "invoices",
              label: "Invoices",
              icon: DollarSign,
              count: totalInvoicesBadge,
              highlight: financeMetrics.pendingInvoiceCount > 0,
            },
            {
              id: "proposals",
              label: "Proposals",
              icon: FileText,
              count: totalProposalsBadge,
              highlight: false,
            },
            {
              id: "contracts",
              label: "Contracts",
              icon: FileText,
              count: totalContractsBadge,
              highlight: false,
            },
          ].map((tab) => {
            const Icon = tab.icon;
            const active = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => setActiveTab(tab.id)}
                className={`inline-flex items-center gap-2 px-4 py-3 text-sm font-semibold border-b-2 transition-colors cursor-pointer bg-transparent border-t-0 border-x-0 whitespace-nowrap ${
                  active
                    ? "border-teal-700 text-teal-700"
                    : "border-transparent text-slate-500 hover:text-slate-900"
                }`}
              >
                <Icon size={16} aria-hidden="true" />
                <span>{tab.label}</span>
                {tab.count > 0 && (
                  <span
                    className={`px-1.5 py-0.5 rounded-full text-[11px] font-bold tabular-nums leading-none ${
                      tab.highlight
                        ? "bg-amber-100 text-amber-800"
                        : active
                          ? "bg-teal-50 text-teal-700"
                          : "bg-slate-100 text-slate-600"
                    }`}
                  >
                    {tab.count}
                  </span>
                )}
              </button>
            );
          })}
        </div>

        <div className="p-4 sm:p-6">
          
          {/* OVERVIEW & EXPENSES TAB */}
          {activeTab === "overview" && (
            <div className="animate-fade-in">
              <ExpensesSection
                expenses={expenses}
                loading={loadingExpenses}
                showExpenseForm={showExpenseForm}
                expenseForm={expenseForm}
                confirmDeleteId={confirmDeleteId}
                onChangeExpenseForm={setExpenseForm}
                onOpenExpenseForm={openExpenseForm}
                onCloseExpenseForm={() => setShowExpenseForm(false)}
                onSubmitExpense={handleCreateExpense}
                onDeleteExpense={deleteExpense}
              />
            </div>
          )}

          {/* INVOICES TAB */}
          {activeTab === "invoices" && (
            <div className="animate-fade-in">
              <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-4 mb-6">
                <div>
                  <h2 className="section-header !mb-0 !pb-0 !border-none">Client Invoices</h2>
                  <p className="text-xs text-slate-500 mt-1 mb-0">
                    {financeMetrics.paidInvoiceCount} paid/deposit
                    {financeMetrics.pendingInvoiceCount > 0
                      ? ` • ${financeMetrics.pendingInvoiceCount} awaiting payment (${formatCurrency(
                          financeMetrics.pendingBalance
                        )})`
                      : " • No unpaid balances"}
                  </p>
                </div>
                <div className="flex flex-wrap items-center gap-2 w-full md:w-auto">
                  <button
                    type="button"
                    disabled={runningReminders}
                    onClick={async () => {
                      setRunningReminders(true);
                      try {
                        const r = await fetch("/api/process-reminders", { method: "POST" });
                        const d = await r.json();
                        setReminderNotice(d.message || "Reminders processed.");
                        fetchInvoices();
                        setTimeout(() => setReminderNotice(null), 5000);
                      } catch {
                        setReminderNotice("Could not process reminders right now.");
                      } finally {
                        setRunningReminders(false);
                      }
                    }}
                    className="btn btn-outline !py-2 !px-3 text-xs inline-flex items-center justify-center gap-1.5"
                  >
                    <Bell size={14} /> {runningReminders ? "Checking..." : "Run Reminders"}
                  </button>
                  <button
                    type="button"
                    onClick={() => setShowScheduleModal(true)}
                    className="btn btn-outline !py-2 !px-3 text-xs inline-flex items-center justify-center gap-1.5 border-teal-200 text-teal-800 hover:bg-teal-50"
                  >
                    <Split size={14} /> Split Payment Schedule
                  </button>
                  <button onClick={() => setShowInvoiceBuilder(true)} className="btn btn-primary !py-2 !px-3.5 text-xs flex items-center justify-center gap-1.5">
                    <Plus size={15} /> New Invoice
                  </button>
                </div>
              </div>

              {reminderNotice && (
                <div className="mb-4 px-3.5 py-2.5 rounded-xl bg-teal-50 border border-teal-200 text-teal-800 text-xs font-semibold flex items-center justify-between gap-2">
                  <span>{reminderNotice}</span>
                  <button
                    type="button"
                    onClick={() => setReminderNotice(null)}
                    className="text-teal-700 hover:text-teal-900 bg-transparent border-0 cursor-pointer"
                  >
                    <X size={14} />
                  </button>
                </div>
              )}

              {loadingInvoices ? <div className="text-slate-500 text-sm py-4">Loading...</div> : (
                <div className="table-wrapper" tabIndex={0} role="region" aria-label="Client invoices">
                  <table className="w-full border-collapse text-left min-w-[800px]">
                    <thead>
                      <tr style={{ borderBottom: "2px solid var(--border)", color: "var(--muted)", fontSize: "0.75rem", textTransform: "uppercase" }}>
                        <th style={{ padding: "1rem 0.5rem" }}>Invoice #</th>
                        <th style={{ padding: "1rem 0.5rem" }}>Client</th>
                        <th style={{ padding: "1rem 0.5rem" }}>Amount</th>
                        <th style={{ padding: "1rem 0.5rem" }}>Due Date</th>
                        <th style={{ padding: "1rem 0.5rem" }}>Status</th>
                        <th style={{ padding: "1rem 0.5rem", textAlign: "right" }}>Actions</th>
                      </tr>
                    </thead>
                    <tbody>
                      {invoices.map(inv => (
                        <tr key={inv.Invoice_ID} style={{ borderBottom: "1px solid var(--border)" }} className="hover:bg-[var(--muted-bg)]">
                          <td style={{ padding: "1rem 0.5rem", fontWeight: 700 }}>INV-{inv.Invoice_ID.toString().padStart(4, '0')}</td>
                          <td style={{ padding: "1rem 0.5rem" }}>
                            <div style={{ fontWeight: 600 }}>{inv.Contact_Name}</div>
                            <div style={{ fontSize: "0.75rem", color: "var(--muted)" }}>{inv.Service_Type}</div>
                          </td>
                          <td style={{ padding: "1rem 0.5rem", fontWeight: 800 }}>{formatCurrency(inv.Total_Amount)}</td>
                          <td style={{ padding: "1rem 0.5rem" }}>{formatDate(inv.Due_Date)}</td>
                          <td style={{ padding: "1rem 0.5rem" }}>
                            <select 
                              value={inv.Status} 
                              onChange={(e) => updateInvoiceStatus(inv.Invoice_ID, e.target.value)}
                              style={{ padding: "0.25rem 0.5rem", borderRadius: "0.25rem", border: "1px solid var(--border)", backgroundColor: inv.Status === 'Paid' ? 'var(--status-green)' : inv.Status === 'Overdue' ? 'var(--status-red)' : 'var(--background)', color: inv.Status === 'Paid' ? 'var(--status-green-fg)' : inv.Status === 'Overdue' ? 'var(--status-red-fg)' : 'inherit', fontWeight: 600, fontSize: "0.75rem" }}
                            >
                              <option value="Draft">Draft</option>
                              <option value="Sent">Sent</option>
                              <option value="Paid">Paid</option>
                              <option value="Overdue">Overdue</option>
                            </select>
                          </td>
                          <td style={{ padding: "1rem 0.5rem", textAlign: "right" }}>
                            <div className="inline-flex items-center justify-end gap-2">
                              <button
                                type="button"
                                onClick={() =>
                                  printInvoicePdf({
                                    invoiceNumber: inv.Invoice_ID,
                                    companyName: studioBranding.companyName || "Your Studio",
                                    businessLogo: studioBranding.businessLogo,
                                    businessAddress: studioBranding.businessAddress,
                                    clientName: inv.Contact_Name,
                                    clientEmail: inv.Contact_Email,
                                    serviceType: inv.Service_Type,
                                    issueDate: inv.Issue_Date,
                                    dueDate: inv.Due_Date,
                                    status: inv.Status,
                                    lineItems: (inv.Invoice_Items || []).map((it) => ({
                                      description: it.Description,
                                      quantity: Number(it.Quantity || 1),
                                      price: Number(it.Price || 0),
                                    })),
                                    totalAmount: Number(inv.Total_Amount || 0),
                                    accentColor: studioBranding.brandColor,
                                  })
                                }
                                className="btn btn-outline px-2.5 min-h-[32px] text-xs inline-flex items-center gap-1"
                                title="Download / Print Invoice PDF"
                              >
                                <Printer size={14} /> PDF
                              </button>
                              <button
                                type="button"
                                onClick={() => deleteInvoice(inv.Invoice_ID)}
                                className={confirmDeleteId === `inv-${inv.Invoice_ID}` ? "btn-danger-solid px-2.5 min-h-[32px] text-xs" : "btn btn-outline px-2.5 min-h-[32px] text-red-600 border-red-200 hover:bg-red-50"}
                                aria-label="Delete invoice"
                              >
                                {confirmDeleteId === `inv-${inv.Invoice_ID}` ? "Confirm?" : <Trash2 size={15} />}
                              </button>
                            </div>
                          </td>
                        </tr>
                      ))}
                {invoices.length === 0 && <tr><td colSpan={6} style={{ padding: "2rem", textAlign: "center", color: "var(--muted)" }}>No invoices found.</td></tr>}
                    </tbody>
                  </table>
                </div>
              )}

              {/* Invoice Builder Drafts */}
              {invoiceBuilderDrafts.length > 0 && (
                <div style={{ marginTop: "2rem" }}>
                  <h3 className="section-header" style={{ fontSize: "0.95rem", marginBottom: "1rem" }}>Invoice Builder Drafts</h3>
                  <div style={{ overflowX: "auto" }}>
                    <table style={{ width: "100%", borderCollapse: "collapse", textAlign: "left" }}>
                      <thead>
                        <tr style={{ borderBottom: "2px solid var(--border)", color: "var(--muted)", fontSize: "0.75rem", textTransform: "uppercase" }}>
                          <th style={{ padding: "0.75rem 0.5rem" }}>#</th>
                          <th style={{ padding: "0.75rem 0.5rem" }}>Title</th>
                          <th style={{ padding: "0.75rem 0.5rem" }}>Client</th>
                          <th style={{ padding: "0.75rem 0.5rem" }}>Due Date</th>
                          <th style={{ padding: "0.75rem 0.5rem" }}>Status</th>
                          <th style={{ padding: "0.75rem 0.5rem" }}>Updated</th>
                          <th style={{ padding: "0.75rem 0.5rem", textAlign: "right" }}>Actions</th>
                        </tr>
                      </thead>
                      <tbody>
                        {invoiceBuilderDrafts.map(draft => (
                          <tr key={draft.Draft_ID} style={{ borderBottom: "1px solid var(--border)", background: "#fffbeb" }}>
                            <td style={{ padding: "0.75rem 0.5rem", fontWeight: 700, color: "#92400e", fontSize: "0.8rem" }}>INV-B{String(draft.Draft_ID).padStart(3,'0')}</td>
                            <td style={{ padding: "0.75rem 0.5rem", fontWeight: 600 }}>{draft.Title}</td>
                            <td style={{ padding: "0.75rem 0.5rem", color: "var(--muted)", fontSize: "0.875rem" }}>{draft.Client_Name || "—"}{draft.Client_Email ? ` · ${draft.Client_Email}` : ""}</td>
                            <td style={{ padding: "0.75rem 0.5rem", fontSize: "0.875rem" }}>{draft.Due_Date ? formatDate(draft.Due_Date) : "—"}</td>
                            <td style={{ padding: "0.75rem 0.5rem" }}>
                              <span style={{ padding: "0.2rem 0.6rem", borderRadius: "0.25rem", background: draft.Status === 'Sent' ? 'var(--status-blue)' : '#fef3c7', color: draft.Status === 'Sent' ? 'var(--status-blue-fg)' : '#92400e', fontWeight: 700, fontSize: "0.75rem" }}>{draft.Status}</span>
                            </td>
                            <td style={{ padding: "0.75rem 0.5rem", color: "var(--muted)", fontSize: "0.875rem" }}>{formatDate(draft.Updated_At)}</td>
                            <td style={{ padding: "0.75rem 0.5rem", textAlign: "right" }}>
                              <div style={{ display: "flex", gap: "0.5rem", justifyContent: "flex-end" }}>
                                <button onClick={() => setShowInvoiceBuilder(true)} className="btn btn-outline" style={{ padding: "0.4rem 0.75rem", width: "auto", fontSize: "0.75rem", fontWeight: 600 }}>
                                  <Edit2 size={14}/> Open
                                </button>
                                <button onClick={() => deleteInvoiceBuilderDraft(draft.Draft_ID)} className="btn btn-outline" style={{ padding: "0.4rem 0.6rem", width: "auto", color: "var(--status-red-fg)", borderColor: "var(--status-red)" }}>
                                  <Trash2 size={14}/>
                                </button>
                              </div>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>
              )}
            </div>
          )}

          {/* CONTRACTS & PROPOSALS TAB */}
          {(activeTab === "contracts" || activeTab === "proposals") && (
            <div className="animate-fade-in">
              <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-4 mb-6">
                <div>
                  <h2 className="section-header !mb-0 !pb-0 !border-none">
                    {activeTab === "contracts" ? "Legal Contracts" : "Proposals"}
                  </h2>
                  <p className="text-xs text-slate-500 mt-1 mb-0">
                    {signedActiveDocsCount}{" "}
                    {activeTab === "contracts" ? "signed" : "accepted"} •{" "}
                    {activeDocs.length - signedActiveDocsCount + activeDocDrafts.length} pending or draft
                  </p>
                </div>
                <div className="flex flex-wrap items-center gap-2 w-full md:w-auto">
                  {activeTab === "proposals" && (
                    <Link
                      href="/dashboard/proposals"
                      className="btn btn-outline text-xs inline-flex items-center justify-center gap-1.5 flex-1 md:flex-initial"
                    >
                      Custom Proposals <ArrowUpRight size={14} />
                    </Link>
                  )}
                  <button
                    onClick={() => {
                      setSelectedClient(null);
                      setContactSearch('');
                      setBuilderType(activeTab === 'contracts' ? 'Contract' : 'Proposal');
                      setShowNewContractModal(true);
                    }}
                    className="btn btn-primary flex-1 md:flex-initial flex items-center justify-center gap-2"
                  >
                    <Plus size={18} /> {activeTab === "contracts" ? "Create Contract" : "Create Proposal"}
                  </button>
                </div>
              </div>


              {loadingContracts ? <div className="text-slate-500 text-sm py-4">Loading...</div> : (
                <div className="table-wrapper" tabIndex={0} role="region" aria-label="Contracts and proposals">
                  <table className="w-full border-collapse text-left min-w-[800px]">
                    <thead>
                      <tr style={{ borderBottom: "2px solid var(--border)", color: "var(--muted)", fontSize: "0.75rem", textTransform: "uppercase" }}>
                        <th style={{ padding: "1rem 0.5rem" }}>Contract #</th>
                        <th style={{ padding: "1rem 0.5rem" }}>Client</th>
                        <th style={{ padding: "1rem 0.5rem" }}>Status</th>
                        <th style={{ padding: "1rem 0.5rem" }}>Signed Date</th>
                        <th style={{ padding: "1rem 0.5rem", textAlign: "right" }}>Actions</th>
                      </tr>
                    </thead>
                    <tbody>
                      {/* Builder Drafts */}
                      {builderDrafts.filter(d => (d.Type || 'Contract') === (activeTab === 'contracts' ? 'Contract' : 'Proposal')).map(draft => {
                        const signerList = (() => { try { return JSON.parse(draft.Signers); } catch { return []; } })();
                        const clientSigner = signerList.find((s: any) => s.name && !s.name.includes('Photography'));
                        return (
                          <tr key={`draft-${draft.Draft_ID}`} style={{ borderBottom: "1px solid var(--border)", background: "#fffbeb" }}>
                            <td style={{ padding: "1rem 0.5rem", fontWeight: 700, color: "#92400e" }}>DRAFT-{draft.Draft_ID.toString().padStart(3,'0')}</td>
                            <td style={{ padding: "1rem 0.5rem" }}>
                              <div style={{ fontWeight: 600 }}>{draft.Title}</div>
                              {clientSigner && <div style={{ fontSize: "0.75rem", color: "var(--muted)" }}>{clientSigner.name} · {clientSigner.email}</div>}
                            </td>
                            <td style={{ padding: "1rem 0.5rem" }}>
                              <span style={{ padding: "0.2rem 0.6rem", borderRadius: "0.25rem", background: draft.Status === 'Sent' ? 'var(--status-blue)' : '#fef3c7', color: draft.Status === 'Sent' ? 'var(--status-blue-fg)' : '#92400e', fontWeight: 700, fontSize: "0.75rem" }}>
                                {draft.Status}
                              </span>
                            </td>
                            <td style={{ padding: "1rem 0.5rem", color: "var(--muted)", fontSize: "0.875rem" }}>{formatDate(draft.Updated_At)}</td>
                            <td style={{ padding: "1rem 0.5rem", textAlign: "right" }}>
                              <div style={{ display: "flex", gap: "0.5rem", justifyContent: "flex-end" }}>
                                <button onClick={() => setShowFullBuilder(true)} className="btn btn-outline" style={{ padding: "0.5rem", width: "auto" }} title="Open in Builder"><Edit2 size={16} /></button>
                                <button
                                  onClick={() => deleteBuilderDraft(draft.Draft_ID)}
                                  className="btn btn-outline"
                                  style={{ padding: "0.4rem 0.75rem", width: "auto", fontSize: "0.75rem", fontWeight: 600,
                                    color: confirmDeleteId === `draft-${draft.Draft_ID}` ? "#fff" : "var(--status-red-fg)",
                                    background: confirmDeleteId === `draft-${draft.Draft_ID}` ? "#dc2626" : "transparent",
                                    borderColor: "#dc2626", transition: "all 0.15s"
                                  }}
                                >
                                  {confirmDeleteId === `draft-${draft.Draft_ID}` ? "Confirm?" : <Trash2 size={16} />}
                                </button>
                              </div>
                            </td>
                          </tr>
                        );
                      })}
                      {/* Saved Contracts */}
                      {contracts.filter(c => (c.Type || 'Contract') === (activeTab === 'contracts' ? 'Contract' : 'Proposal')).map(cnt => (
                        <tr key={cnt.Contract_ID} style={{ borderBottom: "1px solid var(--border)", background: cnt.Status === 'Signed' ? 'rgba(22,163,74,0.03)' : 'transparent' }} className="hover:bg-[var(--muted-bg)]">
                          <td style={{ padding: "1rem 0.5rem", fontWeight: 700 }}>
                            {activeTab === "contracts" ? 'CNT-' : 'PRP-'}
                            {cnt.Contract_ID.toString().padStart(4, '0')}
                          </td>
                          <td style={{ padding: "1rem 0.5rem" }}>
                            <div style={{ fontWeight: 600 }}>{cnt.Contact_Name}</div>
                            <div style={{ fontSize: "0.75rem", color: "var(--muted)" }}>{cnt.Service_Type}</div>
                          </td>
                          <td style={{ padding: "1rem 0.5rem" }}>
                            {cnt.Status === 'Signed' ? (
                              <span style={{ display: 'inline-flex', alignItems: 'center', gap: 5, padding: '4px 10px', borderRadius: 20, background: '#dcfce7', color: '#15803d', fontWeight: 700, fontSize: '0.75rem' }}>
                                ✓ {activeTab === "contracts" ? "Signed" : "Accepted"}
                              </span>
                            ) : (
                              <select 
                                value={cnt.Status} 
                                onChange={(e) => updateContractStatus(cnt.Contract_ID, e.target.value)}
                                style={{ padding: "0.25rem 0.5rem", borderRadius: "0.25rem", border: "1px solid var(--border)", backgroundColor: cnt.Status === 'Sent' ? 'var(--status-blue)' : 'var(--background)', color: cnt.Status === 'Sent' ? 'var(--status-blue-fg)' : 'inherit', fontWeight: 600, fontSize: "0.75rem" }}
                              >
                                <option value="Draft">Draft</option>
                                <option value="Sent">Sent</option>
                                <option value="Signed">{activeTab === "contracts" ? "Signed" : "Accepted"}</option>
                              </select>
                            )}
                          </td>
                          <td style={{ padding: "1rem 0.5rem", fontSize: "0.875rem" }}>
                            {cnt.Signed_Date ? (
                              <span style={{ color: '#15803d', fontWeight: 600 }}>📅 {formatDate(cnt.Signed_Date)}</span>
                            ) : (
                              <span style={{ color: "var(--muted)" }}>—</span>
                            )}
                          </td>
                          <td style={{ padding: "1rem 0.5rem", textAlign: "right" }}>
                            <div style={{ display: "flex", gap: "0.5rem", justifyContent: "flex-end" }}>
                              <button onClick={() => setViewContract(cnt)} className="btn btn-outline" style={{ padding: "0.5rem", width: "auto" }} title="View Document"><FileText size={16} /></button>
                              <button
                                type="button"
                                onClick={() =>
                                  printContractPdf({
                                    title: cnt.Contract_Title || `${cnt.Type || "Contract"} #${cnt.Contract_ID}`,
                                    companyName: studioBranding.companyName || "Your Studio",
                                    businessLogo: studioBranding.businessLogo,
                                    businessAddress: studioBranding.businessAddress,
                                    clientName: cnt.Contact_Name,
                                    serviceType: cnt.Service_Type,
                                    status: cnt.Status,
                                    sentDate: cnt.Sent_Date,
                                    signedDate: cnt.Signed_Date,
                                    contractHtml: cnt.Contract_Text,
                                    providerSignature: cnt.Provider_Signature,
                                    clientSignature: cnt.Client_Signature,
                                    accentColor: studioBranding.brandColor,
                                    documentType: cnt.Type || "Contract",
                                  })
                                }
                                className="btn btn-outline"
                                style={{ padding: "0.5rem", width: "auto" }}
                                title="Download / Print PDF"
                              >
                                <Printer size={16} />
                              </button>
                              <button onClick={() => resendContract(cnt.Contract_ID)} disabled={resendingId === cnt.Contract_ID} className="btn btn-outline" style={{ padding: "0.5rem", width: "auto", opacity: resendingId === cnt.Contract_ID ? 0.5 : 1 }} title="Resend Email"><Send size={16} /></button>
                              <button
                                onClick={() => deleteContract(cnt.Contract_ID)}
                                className="btn btn-outline"
                                style={{ padding: "0.4rem 0.75rem", width: "auto", fontSize: "0.75rem", fontWeight: 600,
                                  color: confirmDeleteId === `cnt-${cnt.Contract_ID}` ? "#fff" : "var(--status-red-fg)",
                                  background: confirmDeleteId === `cnt-${cnt.Contract_ID}` ? "#dc2626" : "transparent",
                                  borderColor: "#dc2626", transition: "all 0.15s"
                                }}
                              >
                                {confirmDeleteId === `cnt-${cnt.Contract_ID}` ? "Confirm?" : <Trash2 size={16} />}
                              </button>
                            </div>
                          </td>
                        </tr>
                      ))}
                      {activeDocs.length === 0 && activeDocDrafts.length === 0 && (
                        <tr>
                          <td colSpan={5} style={{ padding: "2rem", textAlign: "center", color: "var(--muted)" }}>
                            No {activeTab === "contracts" ? "contracts" : "proposals"} found. Click &quot;Create {activeTab === "contracts" ? "Contract" : "Proposal"}&quot; to get started.
                          </td>
                        </tr>
                      )}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          )}

        </div>
      </div>
    </div>
  );
}
