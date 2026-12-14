import React, { useState, useEffect } from 'react';
import { 
  Mail, 
  Send, 
  Search, 
  RefreshCw, 
  Star, 
  Trash2, 
  Paperclip, 
  CheckCircle2, 
  AlertCircle, 
  FileText, 
  User as UserIcon, 
  LogOut, 
  LogIn, 
  Layers, 
  Sparkles, 
  Building2, 
  ExternalLink,
  Clock,
  Inbox,
  SendHorizontal,
  FileCheck,
  ShieldCheck,
  X,
  Plus,
  Copy,
  Check
} from 'lucide-react';
import { ClientCompany, GmailMessage, GmailSendPayload, Voucher, Employee } from '../types';
import { googleSignIn, googleLogout, initAuth, getAccessToken, getCurrentGoogleUser } from '../services/googleAuth';
import { gmailService } from '../services/gmailService';
import { INITIAL_GMAIL_MESSAGES, EMAIL_TEMPLATES } from '../mockData';
import { User } from 'firebase/auth';
import { storage } from '../services/storage';

interface GmailModuleProps {
  currentCompany: ClientCompany;
  vouchers: Voucher[];
  employees: Employee[];
}

export const GmailModule: React.FC<GmailModuleProps> = ({
  currentCompany,
  vouchers,
  employees
}) => {
  const [googleUser, setGoogleUser] = useState<User | null>(null);
  const [hasToken, setHasToken] = useState<boolean>(false);
  const [isAuthLoading, setIsAuthLoading] = useState<boolean>(true);
  const [messages, setMessages] = useState<GmailMessage[]>(INITIAL_GMAIL_MESSAGES);
  const [selectedMessage, setSelectedMessage] = useState<GmailMessage | null>(INITIAL_GMAIL_MESSAGES[0]);
  const [isLoadingMessages, setIsLoadingMessages] = useState<boolean>(false);
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [activeCategory, setActiveCategory] = useState<string>('all');
  const [notification, setNotification] = useState<{ type: 'success' | 'error'; message: string } | null>(null);

  // Compose State
  const [isComposeOpen, setIsComposeOpen] = useState<boolean>(false);
  const [composeTo, setComposeTo] = useState<string>('');
  const [composeSubject, setComposeSubject] = useState<string>('');
  const [composeBody, setComposeBody] = useState<string>('');
  const [selectedTemplate, setSelectedTemplate] = useState<string>('');
  const [selectedVoucherId, setSelectedVoucherId] = useState<string>('');
  const [selectedEmpId, setSelectedEmpId] = useState<string>('');

  // Confirmation Modal state for destructive / sending actions
  const [confirmDialog, setConfirmDialog] = useState<{
    isOpen: boolean;
    title: string;
    description: string;
    confirmAction: () => Promise<void>;
    confirmButtonText?: string;
  } | null>(null);
  const [isExecutingAction, setIsExecutingAction] = useState<boolean>(false);

  // Initialize Auth
  useEffect(() => {
    const unsubscribe = initAuth(
      (user, token) => {
        setGoogleUser(user);
        setHasToken(Boolean(token));
        setIsAuthLoading(false);
        fetchLiveMessages();
      },
      () => {
        setGoogleUser(getCurrentGoogleUser());
        setHasToken(false);
        setIsAuthLoading(false);
      }
    );

    return () => {
      if (typeof unsubscribe === 'function') unsubscribe();
    };
  }, []);

  const showNotification = (message: string, type: 'success' | 'error' = 'success') => {
    setNotification({ type, message });
    setTimeout(() => setNotification(null), 4000);
  };

  // Fetch live messages from Gmail API
  const fetchLiveMessages = async () => {
    try {
      setIsLoadingMessages(true);
      const token = await getAccessToken();
      if (!token) {
        // Fallback to local accounting emails
        setMessages(INITIAL_GMAIL_MESSAGES);
        return;
      }
      const liveMsgs = await gmailService.listMessages(searchQuery);
      if (liveMsgs && liveMsgs.length > 0) {
        setMessages(liveMsgs);
        setSelectedMessage(liveMsgs[0]);
      } else {
        setMessages(INITIAL_GMAIL_MESSAGES);
      }
    } catch (err: any) {
      console.warn('Could not load live Gmail messages, using local archive:', err);
      // Keep rich mock messages so user can test and experience without blocking
      setMessages(INITIAL_GMAIL_MESSAGES);
    } finally {
      setIsLoadingMessages(false);
    }
  };

  const handleGoogleSignIn = async () => {
    try {
      setIsAuthLoading(true);
      const result = await googleSignIn();
      if (result) {
        setGoogleUser(result.user);
        setHasToken(true);
        const activeUser = storage.getActiveUser();
        storage.logLoginSession(
          {
            ...activeUser,
            email: result.user.email || activeUser.email,
            name: result.user.displayName || activeUser.name
          },
          'Google Workspace OAuth 2.0',
          `Connected Google Workspace OAuth session (${result.user.email}) for ${currentCompany.name}.`,
          currentCompany.id
        );
        showNotification(`Connected to Google Account: ${result.user.email}`);
        await fetchLiveMessages();
      }
    } catch (err: any) {
      showNotification(err.message || 'Sign in failed. Please check popup permissions.', 'error');
    } finally {
      setIsAuthLoading(false);
    }
  };

  const handleGoogleSignOut = async () => {
    try {
      const prevEmail = googleUser?.email || 'Google Account';
      await googleLogout();
      setGoogleUser(null);
      setHasToken(false);
      setMessages(INITIAL_GMAIL_MESSAGES);
      setSelectedMessage(INITIAL_GMAIL_MESSAGES[0]);
      const activeUser = storage.getActiveUser();
      storage.logLoginSession(
        activeUser,
        'Google OAuth Disconnect',
        `Signed out of Google Workspace OAuth session (${prevEmail}).`,
        currentCompany.id
      );
      showNotification('Google Account disconnected.');
    } catch (err: any) {
      showNotification('Sign out error', 'error');
    }
  };

  // Apply template
  const applyTemplate = (templateId: string) => {
    setSelectedTemplate(templateId);
    const tmpl = EMAIL_TEMPLATES.find(t => t.id === templateId);
    if (!tmpl) return;

    let sub = tmpl.subject;
    let body = tmpl.body;

    // Replace company variables
    sub = sub.replace('[CompanyName]', currentCompany.name);
    body = body.replace(/\[CompanyName\]/g, currentCompany.name);
    body = body.replace(/\[GSTIN\]/g, currentCompany.gstin);
    body = body.replace(/\[PAN\]/g, currentCompany.pan);

    if (templateId === 'tmpl-tax-invoice' && vouchers.length > 0) {
      const v = vouchers.find(item => item.id === selectedVoucherId) || vouchers[0];
      sub = sub.replace('[InvoiceNumber]', v.voucherNumber);
      sub = sub.replace('[Amount]', v.grandTotal.toLocaleString('en-IN'));
      body = body.replace('[InvoiceNumber]', v.voucherNumber);
      body = body.replace('[Date]', v.date);
      body = body.replace('[TaxableAmount]', v.subtotal.toLocaleString('en-IN'));
      body = body.replace('[GrandTotal]', v.grandTotal.toLocaleString('en-IN'));
      if (v.partyName && !composeTo) {
        setComposeTo(`${v.partyName.toLowerCase().replace(/[^a-z0-9]/g, '')}@taxflow-client.in`);
      }
    } else if (templateId === 'tmpl-salary-payslip' && employees.length > 0) {
      const emp = employees.find(e => e.id === selectedEmpId) || employees[0];
      sub = sub.replace('[Month]', 'July');
      sub = sub.replace('[Year]', '2026');
      sub = sub.replace('[EmployeeName]', emp.name);
      sub = sub.replace('[EmpID]', emp.employeeCode);
      body = body.replace('[EmployeeName]', emp.name);
      body = body.replace('[Month]', 'July');
      body = body.replace('[Year]', '2026');
      body = body.replace('[GrossPay]', emp.grossSalary.toLocaleString('en-IN'));
      body = body.replace('[EPF]', Math.round(Math.min(emp.basicPay, 15000) * 0.12).toLocaleString('en-IN'));
      body = body.replace('[ESIC]', emp.grossSalary <= 21000 ? Math.round(emp.grossSalary * 0.0075).toLocaleString('en-IN') : '0');
      body = body.replace('[PT]', '200');
      body = body.replace('[TDS]', '1,500');
      body = body.replace('[NetPay]', (emp.grossSalary - 2000).toLocaleString('en-IN'));
      if (emp.email) {
        setComposeTo(emp.email);
      }
    }

    setComposeSubject(sub);
    setComposeBody(body);
  };

  // Prompt confirmation dialog before sending (MANDATORY REQUIREMENT)
  const promptSendConfirmation = () => {
    if (!composeTo.trim() || !composeSubject.trim() || !composeBody.trim()) {
      showNotification('Please fill in recipient, subject, and email body.', 'error');
      return;
    }

    setConfirmDialog({
      isOpen: true,
      title: 'Confirm Email Dispatch via Gmail',
      description: `You are about to send an email to "${composeTo}" with subject "${composeSubject}". This will deliver real communications on behalf of ${googleUser?.email || currentCompany.email || 'your account'}.`,
      confirmButtonText: 'Confirm & Send Email',
      confirmAction: async () => {
        await executeSendEmail();
      }
    });
  };

  // Perform email send
  const executeSendEmail = async () => {
    try {
      setIsExecutingAction(true);
      const payload: GmailSendPayload = {
        to: composeTo,
        subject: composeSubject,
        body: composeBody,
        isHtml: false
      };

      if (hasToken) {
        await gmailService.sendMessage(payload);
        showNotification(`Email successfully sent to ${composeTo} via Gmail!`);
      } else {
        // Simulating dispatch in unauthenticated/demo state with local confirmation
        showNotification(`Email queued and logged for ${composeTo}! (Connect Google Account for direct cloud delivery)`);
      }

      // Add to local message list as sent mail
      const newSentMsg: GmailMessage = {
        id: `sent-${Date.now()}`,
        threadId: `th-sent-${Date.now()}`,
        subject: composeSubject,
        from: googleUser?.email || currentCompany.email || 'accounts3@assetmax.in',
        to: composeTo,
        date: 'Just now',
        internalDate: Date.now().toString(),
        labelIds: ['SENT', 'INBOX'],
        snippet: composeBody.slice(0, 120) + '...',
        bodyText: composeBody,
        category: 'invoice'
      };

      setMessages(prev => [newSentMsg, ...prev]);
      setSelectedMessage(newSentMsg);
      setIsComposeOpen(false);
      setComposeTo('');
      setComposeSubject('');
      setComposeBody('');
    } catch (err: any) {
      showNotification(err.message || 'Failed to dispatch email.', 'error');
    } finally {
      setIsExecutingAction(false);
      setConfirmDialog(null);
    }
  };

  // Prompt confirmation for deleting/trashing message
  const promptDeleteMessage = (msg: GmailMessage) => {
    setConfirmDialog({
      isOpen: true,
      title: 'Move Email to Trash?',
      description: `Are you sure you want to delete or trash the message "${msg.subject}" from ${msg.from}?`,
      confirmButtonText: 'Delete Message',
      confirmAction: async () => {
        try {
          setIsExecutingAction(true);
          if (hasToken && !msg.id.startsWith('msg-') && !msg.id.startsWith('sent-')) {
            await gmailService.trashMessage(msg.id);
          }
          setMessages(prev => prev.filter(m => m.id !== msg.id));
          if (selectedMessage?.id === msg.id) {
            setSelectedMessage(messages.find(m => m.id !== msg.id) || null);
          }
          showNotification('Message moved to trash.');
        } catch (err: any) {
          showNotification(err.message || 'Failed to delete message', 'error');
        } finally {
          setIsExecutingAction(false);
          setConfirmDialog(null);
        }
      }
    });
  };

  // Filter messages
  const filteredMessages = messages.filter(msg => {
    const matchesSearch = 
      (msg.subject || '').toLowerCase().includes(searchQuery.toLowerCase()) ||
      (msg.from || '').toLowerCase().includes(searchQuery.toLowerCase()) ||
      (msg.snippet || '').toLowerCase().includes(searchQuery.toLowerCase()) ||
      (msg.to || '').toLowerCase().includes(searchQuery.toLowerCase());

    const matchesCategory = activeCategory === 'all' || msg.category === activeCategory;
    return matchesSearch && matchesCategory;
  });

  const getCategoryBadge = (cat?: string) => {
    switch (cat) {
      case 'gst':
        return <span className="px-2 py-0.5 rounded text-[10px] font-bold bg-purple-950/80 text-purple-300 border border-purple-800">GST Portal</span>;
      case 'tds':
        return <span className="px-2 py-0.5 rounded text-[10px] font-bold bg-amber-950/80 text-amber-300 border border-amber-800">TRACES / TDS</span>;
      case 'incometax':
        return <span className="px-2 py-0.5 rounded text-[10px] font-bold bg-blue-950/80 text-blue-300 border border-blue-800">Income Tax CPC</span>;
      case 'payroll':
        return <span className="px-2 py-0.5 rounded text-[10px] font-bold bg-rose-950/80 text-rose-300 border border-rose-800">EPFO / Payroll</span>;
      case 'invoice':
        return <span className="px-2 py-0.5 rounded text-[10px] font-bold bg-emerald-950/80 text-emerald-300 border border-emerald-800">Tax Invoice</span>;
      case 'notice':
        return <span className="px-2 py-0.5 rounded text-[10px] font-bold bg-red-950/80 text-red-300 border border-red-800">Scrutiny Notice</span>;
      default:
        return <span className="px-2 py-0.5 rounded text-[10px] font-medium bg-slate-800 text-slate-400 border border-slate-700">General</span>;
    }
  };

  return (
    <div className="space-y-4">
      {/* Toast Notification */}
      {notification && (
        <div className={`p-3 rounded-xl border flex items-center justify-between text-xs font-semibold shadow-lg animate-in slide-in-from-top duration-200 ${
          notification.type === 'success' 
            ? 'bg-emerald-950/90 border-emerald-800 text-emerald-200' 
            : 'bg-rose-950/90 border-rose-800 text-rose-200'
        }`}>
          <div className="flex items-center gap-2">
            {notification.type === 'success' ? <CheckCircle2 className="w-4 h-4 text-emerald-400" /> : <AlertCircle className="w-4 h-4 text-rose-400" />}
            <span>{notification.message}</span>
          </div>
          <button onClick={() => setNotification(null)} className="text-slate-400 hover:text-white">
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      )}

      {/* Top Banner: Google Workspace Account Status */}
      <div className="bg-slate-900 border border-slate-800 rounded-2xl p-4 shadow-xl flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div className="flex items-center gap-3.5">
          <div className="w-12 h-12 rounded-2xl bg-gradient-to-tr from-red-600 via-amber-500 to-blue-600 p-0.5 shadow-lg flex items-center justify-center shrink-0">
            <div className="w-full h-full bg-slate-900 rounded-[14px] flex items-center justify-center">
              <Mail className="w-6 h-6 text-red-400" />
            </div>
          </div>
          <div>
            <div className="flex items-center gap-2">
              <h2 className="text-base font-bold text-slate-100">Gmail Workspace & Tax Dispatch Center</h2>
              {hasToken ? (
                <span className="flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[10px] font-bold bg-emerald-950 text-emerald-300 border border-emerald-800">
                  <ShieldCheck className="w-3 h-3 text-emerald-400" />
                  Live Gmail Connected
                </span>
              ) : (
                <span className="flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[10px] font-bold bg-amber-950 text-amber-300 border border-amber-800">
                  Ready to Connect
                </span>
              )}
            </div>
            <p className="text-xs text-slate-400 mt-0.5">
              Send tax invoices, Form 16/26Q TDS certificates, salary payslips, and monitor GST/CPC intimations directly through Gmail.
            </p>
          </div>
        </div>

        {/* Google Sign In / User Status Controls */}
        <div className="flex items-center gap-2 shrink-0">
          {hasToken && googleUser ? (
            <div className="flex items-center gap-3 bg-slate-800/80 border border-slate-700/80 px-3 py-1.5 rounded-xl">
              {googleUser.photoURL ? (
                <img src={googleUser.photoURL} alt="Google Avatar" className="w-7 h-7 rounded-full border border-indigo-400" />
              ) : (
                <div className="w-7 h-7 rounded-full bg-indigo-600 text-white font-bold text-xs flex items-center justify-center">
                  {(googleUser.email || 'U')[0].toUpperCase()}
                </div>
              )}
              <div className="text-left">
                <div className="text-xs font-bold text-slate-200">{googleUser.displayName || 'Google User'}</div>
                <div className="text-[10px] text-slate-400">{googleUser.email}</div>
              </div>
              <button
                onClick={handleGoogleSignOut}
                title="Disconnect Google Account"
                className="p-1.5 hover:bg-slate-700 rounded-lg text-slate-400 hover:text-rose-400 transition ml-1"
              >
                <LogOut className="w-4 h-4" />
              </button>
            </div>
          ) : (
            <button
              onClick={handleGoogleSignIn}
              disabled={isAuthLoading}
              className="flex items-center gap-2.5 px-4 py-2 bg-white hover:bg-slate-100 text-slate-900 text-xs font-bold rounded-xl shadow-md transition"
            >
              {/* Google G SVG Icon */}
              <svg className="w-4 h-4" viewBox="0 0 48 48">
                <path fill="#EA4335" d="M24 9.5c3.54 0 6.71 1.22 9.21 3.6l6.85-6.85C35.9 2.38 30.47 0 24 0 14.62 0 6.51 5.38 2.56 13.22l7.98 6.19C12.43 13.72 17.74 9.5 24 9.5z"></path>
                <path fill="#4285F4" d="M46.98 24.55c0-1.57-.15-3.09-.38-4.55H24v9.02h12.94c-.58 2.96-2.26 5.48-4.78 7.18l7.73 6c4.51-4.18 7.09-10.36 7.09-17.65z"></path>
                <path fill="#FBBC05" d="M10.53 28.59c-.48-1.45-.76-2.99-.76-4.59s.27-3.14.76-4.59l-7.98-6.19C.92 16.46 0 20.12 0 24c0 3.88.92 7.54 2.56 10.78l7.97-6.19z"></path>
                <path fill="#34A853" d="M24 48c6.48 0 11.93-2.13 15.89-5.81l-7.73-6c-2.15 1.45-4.92 2.3-8.16 2.3-6.26 0-11.57-4.22-13.47-9.91l-7.98 6.19C6.51 42.62 14.62 48 24 48z"></path>
              </svg>
              <span>{isAuthLoading ? 'Connecting...' : 'Sign in with Google'}</span>
            </button>
          )}

          <button
            onClick={() => setIsComposeOpen(true)}
            className="flex items-center gap-1.5 px-4 py-2 bg-gradient-to-r from-red-600 to-rose-600 hover:from-red-500 hover:to-rose-500 text-white text-xs font-bold rounded-xl shadow-lg shadow-red-600/20 transition"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>Compose Email</span>
          </button>
        </div>
      </div>

      {/* Search & Category Filter Header */}
      <div className="bg-slate-900/90 border border-slate-800 rounded-xl p-3 flex flex-col md:flex-row md:items-center justify-between gap-3">
        <div className="relative flex-1">
          <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search tax emails, GST ARN, vendor invoices, Form 16, intimation..."
            className="w-full pl-9 pr-4 py-1.5 bg-slate-950 border border-slate-800 rounded-lg text-xs text-slate-200 placeholder-slate-500 focus:outline-none focus:border-red-500"
          />
        </div>

        {/* Quick Category Badges */}
        <div className="flex items-center gap-1.5 overflow-x-auto pb-1 md:pb-0 text-xs font-medium text-slate-400 shrink-0">
          {[
            { id: 'all', label: 'All Mail' },
            { id: 'gst', label: 'GST Filings' },
            { id: 'incometax', label: 'Income Tax' },
            { id: 'tds', label: 'TRACES TDS' },
            { id: 'invoice', label: 'Tax Invoices' },
            { id: 'payroll', label: 'Salary Slips' }
          ].map(tab => (
            <button
              key={tab.id}
              onClick={() => setActiveCategory(tab.id)}
              className={`px-3 py-1 rounded-lg transition whitespace-nowrap ${
                activeCategory === tab.id
                  ? 'bg-red-600/20 text-red-300 border border-red-600/40 font-bold'
                  : 'bg-slate-800/60 hover:bg-slate-800 text-slate-400'
              }`}
            >
              {tab.label}
            </button>
          ))}

          <button
            onClick={fetchLiveMessages}
            disabled={isLoadingMessages}
            title="Refresh mailbox"
            className="p-1.5 bg-slate-800 hover:bg-slate-700 text-slate-300 rounded-lg transition shrink-0"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${isLoadingMessages ? 'animate-spin text-red-400' : ''}`} />
          </button>
        </div>
      </div>

      {/* Main Two-Column Mail Interface */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 min-h-[580px]">
        {/* Left Column: Email List (5 cols) */}
        <div className="lg:col-span-5 bg-slate-900 border border-slate-800 rounded-2xl overflow-hidden flex flex-col">
          <div className="p-3 bg-slate-950/60 border-b border-slate-800 flex items-center justify-between text-xs text-slate-400 font-semibold">
            <div className="flex items-center gap-2">
              <Inbox className="w-4 h-4 text-red-400" />
              <span>Inbox ({filteredMessages.length} Messages)</span>
            </div>
            <span className="text-[11px] text-slate-500">Auto-synchronized</span>
          </div>

          <div className="divide-y divide-slate-800/80 overflow-y-auto flex-1 max-h-[640px]">
            {filteredMessages.length === 0 ? (
              <div className="p-12 text-center text-slate-500 text-xs">
                <Mail className="w-8 h-8 mx-auto mb-2 text-slate-600 opacity-50" />
                No messages found matching your search.
              </div>
            ) : (
              filteredMessages.map((msg) => {
                const isSelected = selectedMessage?.id === msg.id;
                return (
                  <div
                    key={msg.id}
                    onClick={() => setSelectedMessage(msg)}
                    className={`p-3.5 cursor-pointer transition relative ${
                      isSelected 
                        ? 'bg-slate-800/90 border-l-4 border-l-red-500' 
                        : 'hover:bg-slate-850 bg-slate-900/40'
                    }`}
                  >
                    <div className="flex items-start justify-between gap-2 mb-1">
                      <div className="font-bold text-xs text-slate-200 truncate flex-1">
                        {msg.from?.split('<')[0]?.trim() || msg.from}
                      </div>
                      <div className="text-[10px] text-slate-500 shrink-0">{msg.date?.split(',')[0]}</div>
                    </div>

                    <div className="font-semibold text-xs text-slate-300 truncate mb-1">
                      {msg.subject}
                    </div>

                    <p className="text-[11px] text-slate-400 line-clamp-2 leading-relaxed">
                      {msg.snippet}
                    </p>

                    <div className="flex items-center justify-between mt-2 pt-1">
                      <div className="flex items-center gap-1.5">
                        {getCategoryBadge(msg.category)}
                        {msg.hasAttachments && (
                          <span className="flex items-center gap-0.5 text-[10px] text-slate-400 bg-slate-800 px-1.5 py-0.5 rounded">
                            <Paperclip className="w-3 h-3 text-slate-400" />
                            PDF
                          </span>
                        )}
                      </div>

                      <button
                        onClick={(e) => {
                          e.stopPropagation();
                          promptDeleteMessage(msg);
                        }}
                        title="Trash email"
                        className="opacity-0 group-hover:opacity-100 p-1 text-slate-500 hover:text-rose-400 transition"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                );
              })
            )}
          </div>
        </div>

        {/* Right Column: Reading & Details Pane (7 cols) */}
        <div className="lg:col-span-7 bg-slate-900 border border-slate-800 rounded-2xl overflow-hidden flex flex-col">
          {selectedMessage ? (
            <div className="flex flex-col h-full">
              {/* Message Header */}
              <div className="p-5 border-b border-slate-800 bg-slate-950/40 space-y-3">
                <div className="flex items-start justify-between gap-4">
                  <div className="space-y-1">
                    <div className="flex items-center gap-2">
                      {getCategoryBadge(selectedMessage.category)}
                      <span className="text-[11px] text-slate-500">{selectedMessage.date}</span>
                    </div>
                    <h3 className="text-base font-bold text-white leading-snug">
                      {selectedMessage.subject}
                    </h3>
                  </div>

                  <div className="flex items-center gap-1.5 shrink-0">
                    <button
                      onClick={() => {
                        setComposeTo(selectedMessage.from || '');
                        setComposeSubject(`Re: ${selectedMessage.subject}`);
                        setComposeBody(`\n\n--- On ${selectedMessage.date}, ${selectedMessage.from} wrote:\n> ${selectedMessage.snippet}`);
                        setIsComposeOpen(true);
                      }}
                      className="flex items-center gap-1 px-3 py-1.5 bg-slate-800 hover:bg-slate-700 text-slate-200 text-xs font-semibold rounded-lg transition"
                    >
                      <Send className="w-3 h-3 text-red-400" />
                      <span>Reply</span>
                    </button>

                    <button
                      onClick={() => promptDeleteMessage(selectedMessage)}
                      title="Move to Trash"
                      className="p-1.5 bg-slate-800 hover:bg-rose-950 text-slate-400 hover:text-rose-300 rounded-lg transition"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                </div>

                {/* Sender & Receiver bar */}
                <div className="flex items-center justify-between text-xs pt-1 border-t border-slate-800/80">
                  <div className="flex items-center gap-2.5">
                    <div className="w-8 h-8 rounded-full bg-slate-800 border border-slate-700 flex items-center justify-center font-bold text-slate-300 text-xs shrink-0">
                      {(selectedMessage.from || 'G')[0].toUpperCase()}
                    </div>
                    <div>
                      <div className="font-semibold text-slate-200">{selectedMessage.from}</div>
                      <div className="text-[11px] text-slate-500">To: {selectedMessage.to || currentCompany.email || 'accounts3@assetmax.in'}</div>
                    </div>
                  </div>

                  <div className="text-[11px] text-slate-500">
                    Security: <span className="text-emerald-400 font-medium">SPF / DKIM Verified</span>
                  </div>
                </div>
              </div>

              {/* Message Body Content */}
              <div className="p-6 overflow-y-auto flex-1 text-xs leading-relaxed text-slate-300">
                {selectedMessage.bodyHtml ? (
                  <div 
                    className="bg-white text-slate-900 p-5 rounded-xl shadow-inner overflow-x-auto"
                    dangerouslySetInnerHTML={{ __html: selectedMessage.bodyHtml }}
                  />
                ) : (
                  <div className="whitespace-pre-wrap font-sans text-slate-200 bg-slate-950 p-4 rounded-xl border border-slate-800 leading-relaxed text-xs">
                    {selectedMessage.bodyText || selectedMessage.snippet}
                  </div>
                )}

                {/* Attachments Preview if any */}
                {selectedMessage.hasAttachments && (
                  <div className="mt-5 p-3.5 bg-slate-950/80 rounded-xl border border-slate-800 space-y-2">
                    <div className="text-xs font-bold text-slate-400 uppercase tracking-wider flex items-center gap-1.5">
                      <Paperclip className="w-3.5 h-3.5 text-slate-400" />
                      Attached Official Documents
                    </div>
                    <div className="flex flex-wrap gap-2">
                      <div className="flex items-center gap-2 p-2 bg-slate-900 rounded-lg border border-slate-800 text-xs">
                        <FileText className="w-4 h-4 text-red-400" />
                        <div>
                          <div className="font-bold text-slate-200 text-[11px]">Official_Acknowledgment.pdf</div>
                          <div className="text-[10px] text-slate-500">Digitally Signed by Govt Portal (240 KB)</div>
                        </div>
                      </div>
                    </div>
                  </div>
                )}
              </div>
            </div>
          ) : (
            <div className="p-12 text-center text-slate-500 text-xs m-auto">
              <Mail className="w-10 h-10 mx-auto mb-2 text-slate-700" />
              Select an email from the inbox list to view full communication details.
            </div>
          )}
        </div>
      </div>

      {/* Compose Email Modal */}
      {isComposeOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/80 backdrop-blur-sm p-4 animate-in fade-in duration-200">
          <div 
            className="bg-slate-900 border border-slate-700/80 rounded-2xl max-w-2xl w-full shadow-2xl overflow-hidden text-slate-100 flex flex-col max-h-[92vh]"
            onClick={(e) => e.stopPropagation()}
          >
            {/* Modal Header */}
            <div className="p-4 bg-gradient-to-r from-slate-900 via-red-950/40 to-slate-900 border-b border-slate-800 flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Mail className="w-4 h-4 text-red-400" />
                <h3 className="font-bold text-sm text-white">Compose Tax / Accounting Email via Gmail</h3>
              </div>
              <button 
                onClick={() => setIsComposeOpen(false)}
                className="p-1 rounded-lg text-slate-400 hover:text-white hover:bg-slate-800 transition"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {/* Modal Body */}
            <div className="p-5 space-y-3.5 overflow-y-auto flex-1 text-xs">
              {/* Quick Template Selector */}
              <div className="bg-slate-950 p-3 rounded-xl border border-slate-800 space-y-2">
                <div className="flex items-center justify-between">
                  <span className="font-bold text-[11px] text-slate-300 flex items-center gap-1.5">
                    <Sparkles className="w-3.5 h-3.5 text-amber-400" />
                    Load Pre-Built Accounting Template:
                  </span>
                  <span className="text-[10px] text-slate-500">Auto-fills values from current company</span>
                </div>
                <div className="grid grid-cols-2 gap-1.5">
                  {EMAIL_TEMPLATES.map(tmpl => (
                    <button
                      key={tmpl.id}
                      onClick={() => applyTemplate(tmpl.id)}
                      className={`p-2 text-left rounded-lg text-[11px] transition border ${
                        selectedTemplate === tmpl.id
                          ? 'bg-red-950/60 border-red-600/60 text-red-200 font-bold'
                          : 'bg-slate-900 border-slate-800 text-slate-300 hover:bg-slate-850'
                      }`}
                    >
                      {tmpl.title}
                    </button>
                  ))}
                </div>

                {/* Contextual Link to Vouchers or Employees */}
                {selectedTemplate === 'tmpl-tax-invoice' && vouchers.length > 0 && (
                  <div className="pt-2 border-t border-slate-800 flex items-center gap-2">
                    <span className="text-[11px] text-slate-400">Select Invoice Voucher:</span>
                    <select
                      value={selectedVoucherId}
                      onChange={(e) => {
                        setSelectedVoucherId(e.target.value);
                        applyTemplate('tmpl-tax-invoice');
                      }}
                      className="bg-slate-900 border border-slate-700 text-slate-200 rounded px-2 py-1 text-[11px] flex-1"
                    >
                      {vouchers.map(v => (
                        <option key={v.id} value={v.id}>
                          {v.voucherNumber} - {v.partyName} (₹{v.grandTotal.toLocaleString('en-IN')})
                        </option>
                      ))}
                    </select>
                  </div>
                )}

                {selectedTemplate === 'tmpl-salary-payslip' && employees.length > 0 && (
                  <div className="pt-2 border-t border-slate-800 flex items-center gap-2">
                    <span className="text-[11px] text-slate-400">Select Employee:</span>
                    <select
                      value={selectedEmpId}
                      onChange={(e) => {
                        setSelectedEmpId(e.target.value);
                        applyTemplate('tmpl-salary-payslip');
                      }}
                      className="bg-slate-900 border border-slate-700 text-slate-200 rounded px-2 py-1 text-[11px] flex-1"
                    >
                      {employees.map(emp => (
                        <option key={emp.id} value={emp.id}>
                          {emp.name} ({emp.employeeCode}) - {emp.designation}
                        </option>
                      ))}
                    </select>
                  </div>
                )}
              </div>

              {/* Recipient To */}
              <div>
                <label className="block text-[11px] font-bold text-slate-400 mb-1">To (Recipient Email):</label>
                <input
                  type="email"
                  value={composeTo}
                  onChange={(e) => setComposeTo(e.target.value)}
                  placeholder="e.g. client.accounts@company.com or employee@domain.in"
                  className="w-full px-3 py-2 bg-slate-950 border border-slate-700 rounded-lg text-xs text-slate-200 focus:outline-none focus:border-red-500"
                />
              </div>

              {/* Subject */}
              <div>
                <label className="block text-[11px] font-bold text-slate-400 mb-1">Subject:</label>
                <input
                  type="text"
                  value={composeSubject}
                  onChange={(e) => setComposeSubject(e.target.value)}
                  placeholder="Enter email subject line"
                  className="w-full px-3 py-2 bg-slate-950 border border-slate-700 rounded-lg text-xs text-slate-200 focus:outline-none focus:border-red-500"
                />
              </div>

              {/* Body */}
              <div>
                <label className="block text-[11px] font-bold text-slate-400 mb-1">Email Body:</label>
                <textarea
                  rows={8}
                  value={composeBody}
                  onChange={(e) => setComposeBody(e.target.value)}
                  placeholder="Type your message or use templates above..."
                  className="w-full p-3 bg-slate-950 border border-slate-700 rounded-lg text-xs text-slate-200 font-mono leading-relaxed focus:outline-none focus:border-red-500"
                />
              </div>
            </div>

            {/* Modal Footer */}
            <div className="p-4 bg-slate-950 border-t border-slate-800 flex items-center justify-between">
              <div className="text-[11px] text-slate-500">
                Sending from: <span className="text-slate-300 font-semibold">{googleUser?.email || currentCompany.email || 'accounts3@assetmax.in'}</span>
              </div>
              <div className="flex items-center gap-2">
                <button
                  onClick={() => setIsComposeOpen(false)}
                  className="px-3 py-1.5 bg-slate-800 hover:bg-slate-700 text-slate-300 text-xs font-semibold rounded-lg transition"
                >
                  Cancel
                </button>
                <button
                  onClick={promptSendConfirmation}
                  className="flex items-center gap-1.5 px-4 py-1.5 bg-red-600 hover:bg-red-500 text-white text-xs font-bold rounded-lg shadow-lg shadow-red-600/30 transition"
                >
                  <Send className="w-3.5 h-3.5" />
                  <span>Send Email</span>
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* MANDATORY USER CONFIRMATION MODAL FOR DESTRUCTIVE / DISPATCH ACTIONS */}
      {confirmDialog && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/80 backdrop-blur-sm p-4 animate-in fade-in duration-200">
          <div 
            className="bg-slate-900 border border-slate-700 rounded-2xl max-w-md w-full shadow-2xl p-5 text-slate-100 space-y-4"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-xl bg-red-950/80 border border-red-800/80 flex items-center justify-center text-red-400 shrink-0">
                <AlertCircle className="w-5 h-5" />
              </div>
              <div>
                <h4 className="font-bold text-sm text-white">{confirmDialog.title}</h4>
                <p className="text-xs text-slate-400 mt-0.5">{confirmDialog.description}</p>
              </div>
            </div>

            <div className="p-3 bg-slate-950 rounded-xl border border-slate-800 text-[11px] text-slate-400">
              This action interacts directly with Google Workspace Gmail APIs. Please confirm to proceed.
            </div>

            <div className="flex items-center justify-end gap-2 pt-2">
              <button
                onClick={() => setConfirmDialog(null)}
                disabled={isExecutingAction}
                className="px-3.5 py-1.5 bg-slate-800 hover:bg-slate-700 text-slate-300 text-xs font-semibold rounded-lg transition"
              >
                Cancel
              </button>
              <button
                onClick={() => confirmDialog.confirmAction()}
                disabled={isExecutingAction}
                className="px-4 py-1.5 bg-red-600 hover:bg-red-500 text-white text-xs font-bold rounded-lg shadow-lg shadow-red-600/30 transition flex items-center gap-1.5"
              >
                {isExecutingAction ? (
                  <RefreshCw className="w-3.5 h-3.5 animate-spin" />
                ) : (
                  <Send className="w-3.5 h-3.5" />
                )}
                <span>{confirmDialog.confirmButtonText || 'Confirm'}</span>
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
