import React, { useState } from 'react';
import { 
  Key, 
  Terminal, 
  Webhook, 
  Code2, 
  Play, 
  Copy, 
  Check, 
  Plus, 
  Trash2, 
  ExternalLink, 
  ShieldCheck, 
  CheckCircle2, 
  Clock, 
  RefreshCw, 
  Layers,
  Send,
  Cpu,
  Fingerprint
} from 'lucide-react';
import { APIKey, WebhookConfig, BiometricDeviceConfig, ClientCompany, UserProfile } from '../types';

interface APIIntegrationModuleProps {
  company: ClientCompany;
  activeUser: UserProfile;
  apiKeys: APIKey[];
  webhooks: WebhookConfig[];
  biometricDevices: BiometricDeviceConfig[];
  onAddApiKey: (key: APIKey) => void;
  onRevokeApiKey: (id: string) => void;
  onAddWebhook: (wh: WebhookConfig) => void;
  onDeleteWebhook: (id: string) => void;
}

export const APIIntegrationModule: React.FC<APIIntegrationModuleProps> = ({
  company,
  activeUser,
  apiKeys,
  webhooks,
  biometricDevices,
  onAddApiKey,
  onRevokeApiKey,
  onAddWebhook,
  onDeleteWebhook
}) => {
  const [activeTab, setActiveTab] = useState<'console' | 'keys' | 'webhooks' | 'devices' | 'docs'>('console');
  
  // Interactive API Console State
  const [selectedEndpoint, setSelectedEndpoint] = useState('/api/v1/payroll/employees');
  const [httpMethod, setHttpMethod] = useState<'GET' | 'POST'>('GET');
  const [requestBody, setRequestBody] = useState(
    JSON.stringify({ companyId: company.id, status: 'Active' }, null, 2)
  );
  const [responseOutput, setResponseOutput] = useState<any>(null);
  const [responseStatus, setResponseStatus] = useState<number | null>(null);
  const [responseLatency, setResponseLatency] = useState<number | null>(null);
  const [isLoading, setIsLoading] = useState(false);
  const [copiedText, setCopiedText] = useState<string | null>(null);

  // New Key Modal
  const [isKeyModalOpen, setIsKeyModalOpen] = useState(false);
  const [newKeyName, setNewKeyName] = useState('');
  const [newKeyScope, setNewKeyScope] = useState<'all' | 'attendance:sync' | 'payroll:read' | 'vouchers:read'>('all');

  // New Webhook Modal
  const [isWebhookModalOpen, setIsWebhookModalOpen] = useState(false);
  const [webhookUrl, setWebhookUrl] = useState('');
  const [webhookEvent, setWebhookEvent] = useState<'attendance.punch' | 'voucher.posted' | 'payroll.disbursed' | 'all'>('attendance.punch');

  const copyToClipboard = (text: string, id: string) => {
    navigator.clipboard.writeText(text);
    setCopiedText(id);
    setTimeout(() => setCopiedText(null), 2500);
  };

  // Endpoint Presets
  const endpoints = [
    {
      url: '/api/v1/payroll/employees',
      method: 'GET',
      desc: 'List all company employees with PAN, UAN, CTC structures',
      defaultBody: ''
    },
    {
      url: '/api/v1/payroll/attendance',
      method: 'GET',
      desc: 'Fetch real-time daily attendance punch logs',
      defaultBody: ''
    },
    {
      url: '/api/v1/payroll/attendance',
      method: 'POST',
      desc: 'Push live punch from Biometric Machine or Mobile GPS',
      defaultBody: JSON.stringify({
        employeeId: 'emp-101',
        punchType: 'IN',
        punchTime: new Date().toLocaleTimeString(),
        punchMethod: 'Biometric Device',
        deviceId: 'bio-01',
        location: 'Cyber Tower Main Gate'
      }, null, 2)
    },
    {
      url: '/api/v1/vouchers',
      method: 'GET',
      desc: 'Retrieve posted GST Sales, Purchase & Journal vouchers',
      defaultBody: ''
    },
    {
      url: '/api/v1/tax-summary',
      method: 'GET',
      desc: 'Get live GST ITC balance, TDS liability & Advance Tax computation',
      defaultBody: ''
    },
    {
      url: '/api/cloud-sync/status',
      method: 'GET',
      desc: 'Inspect multi-user active sessions & cloud database replica',
      defaultBody: ''
    }
  ];

  const handleSelectPreset = (ep: typeof endpoints[0]) => {
    setSelectedEndpoint(ep.url);
    setHttpMethod(ep.method as 'GET' | 'POST');
    if (ep.defaultBody) {
      setRequestBody(ep.defaultBody);
    }
  };

  // Execute Live API Request
  const handleExecuteRequest = async () => {
    setIsLoading(true);
    const startTime = performance.now();
    try {
      const activeKey = apiKeys[0]?.key || 'tx_live_sample_token';
      const options: RequestInit = {
        method: httpMethod,
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${activeKey}`,
          'X-Company-ID': company.id
        }
      };

      if (httpMethod === 'POST' && requestBody.trim()) {
        options.body = requestBody;
      }

      const res = await fetch(selectedEndpoint, options);
      const latency = Math.round(performance.now() - startTime);
      setResponseStatus(res.status);
      setResponseLatency(latency);

      const json = await res.json();
      setResponseOutput(json);
    } catch (err: any) {
      setResponseStatus(500);
      setResponseLatency(Math.round(performance.now() - startTime));
      setResponseOutput({ error: err.message || 'Failed to connect to API endpoint' });
    } finally {
      setIsLoading(false);
    }
  };

  // Create API Key
  const handleCreateKey = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newKeyName) return;

    const randomHash = Math.random().toString(36).substring(2, 15) + Math.random().toString(36).substring(2, 15);
    const keyString = `tx_live_${randomHash}`;
    const newKey: APIKey = {
      id: `key-${Date.now()}`,
      name: newKeyName,
      key: keyString,
      keyPrefix: `${keyString.slice(0, 10)}...${keyString.slice(-4)}`,
      scopes: [newKeyScope],
      createdAt: new Date().toISOString(),
      status: 'Active'
    };

    onAddApiKey(newKey);
    setIsKeyModalOpen(false);
    setNewKeyName('');
  };

  // Create Webhook
  const handleCreateWebhook = (e: React.FormEvent) => {
    e.preventDefault();
    if (!webhookUrl) return;

    const newWh: WebhookConfig = {
      id: `wh-${Date.now()}`,
      url: webhookUrl,
      event: webhookEvent,
      secret: `whsec_${Math.random().toString(36).substring(2, 12)}`,
      createdAt: new Date().toISOString(),
      status: 'Active'
    };

    onAddWebhook(newWh);
    setIsWebhookModalOpen(false);
    setWebhookUrl('');
  };

  return (
    <div className="space-y-5 animate-in fade-in duration-200" id="api-integration-hub">
      
      {/* Header Banner */}
      <div className="bg-slate-900 border border-slate-800 rounded-2xl p-5 text-white shadow-xl relative overflow-hidden">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 relative z-10">
          <div>
            <div className="flex items-center gap-2 mb-1">
              <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-indigo-500/20 text-indigo-300 border border-indigo-500/30">
                REST API & WEBHOOKS
              </span>
              <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-emerald-500/20 text-emerald-300 border border-emerald-500/30 flex items-center gap-1">
                <span className="w-1.5 h-1.5 rounded-full bg-emerald-400"></span> LIVE ENDPOINTS READY
              </span>
            </div>
            <h2 className="text-xl font-extrabold tracking-tight">API Integration & External ERP Hub</h2>
            <p className="text-xs text-slate-400 mt-0.5">
              Connect Tally Prime, Zoho Books, SAP, ZKTeco Biometric Timeclocks, and Banking APIs via real-time JSON REST endpoints.
            </p>
          </div>

          <div className="flex items-center gap-2">
            <button
              onClick={() => setIsKeyModalOpen(true)}
              className="flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-bold transition shadow-lg shadow-indigo-600/30"
            >
              <Key className="w-3.5 h-3.5" />
              <span>Generate API Key</span>
            </button>
          </div>
        </div>
      </div>

      {/* Sub Navigation Strip */}
      <div className="flex items-center gap-2 border-b border-slate-200 dark:border-slate-800 pb-2">
        <button
          onClick={() => setActiveTab('console')}
          className={`flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-bold transition ${
            activeTab === 'console'
              ? 'bg-indigo-600 text-white shadow-xs'
              : 'bg-white dark:bg-slate-850 text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white border border-slate-200 dark:border-slate-800'
          }`}
        >
          <Terminal className="w-3.5 h-3.5" />
          <span>Interactive Live API Console</span>
        </button>

        <button
          onClick={() => setActiveTab('keys')}
          className={`flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-bold transition ${
            activeTab === 'keys'
              ? 'bg-indigo-600 text-white shadow-xs'
              : 'bg-white dark:bg-slate-850 text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white border border-slate-200 dark:border-slate-800'
          }`}
        >
          <Key className="w-3.5 h-3.5" />
          <span>API Access Keys ({apiKeys.length})</span>
        </button>

        <button
          onClick={() => setActiveTab('webhooks')}
          className={`flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-bold transition ${
            activeTab === 'webhooks'
              ? 'bg-indigo-600 text-white shadow-xs'
              : 'bg-white dark:bg-slate-850 text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white border border-slate-200 dark:border-slate-800'
          }`}
        >
          <Webhook className="w-3.5 h-3.5" />
          <span>Webhooks ({webhooks.length})</span>
        </button>

        <button
          onClick={() => setActiveTab('devices')}
          className={`flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-bold transition ${
            activeTab === 'devices'
              ? 'bg-indigo-600 text-white shadow-xs'
              : 'bg-white dark:bg-slate-850 text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white border border-slate-200 dark:border-slate-800'
          }`}
        >
          <Fingerprint className="w-3.5 h-3.5" />
          <span>Biometric Timeclock Sync ({biometricDevices.length})</span>
        </button>

        <button
          onClick={() => setActiveTab('docs')}
          className={`flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-bold transition ${
            activeTab === 'docs'
              ? 'bg-indigo-600 text-white shadow-xs'
              : 'bg-white dark:bg-slate-850 text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white border border-slate-200 dark:border-slate-800'
          }`}
        >
          <Code2 className="w-3.5 h-3.5" />
          <span>cURL & SDK Code Snippets</span>
        </button>
      </div>

      {/* --- TAB 1: INTERACTIVE LIVE API CONSOLE --- */}
      {activeTab === 'console' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
          
          {/* Left: Endpoint Presets & Request Builder */}
          <div className="lg:col-span-5 space-y-4">
            <div className="bg-white dark:bg-slate-850 border border-slate-200 dark:border-slate-800 rounded-2xl p-4 shadow-xs space-y-3">
              <div className="text-xs font-bold text-slate-900 dark:text-white uppercase tracking-wider">
                API Endpoint Presets
              </div>
              <div className="space-y-1.5 max-h-56 overflow-y-auto pr-1">
                {endpoints.map((ep, idx) => (
                  <button
                    key={idx}
                    onClick={() => handleSelectPreset(ep)}
                    className={`w-full text-left p-2 rounded-xl border text-xs transition flex items-start justify-between gap-2 ${
                      selectedEndpoint === ep.url && httpMethod === ep.method
                        ? 'bg-indigo-50 dark:bg-indigo-950/60 border-indigo-300 dark:border-indigo-800 text-indigo-900 dark:text-indigo-200'
                        : 'bg-slate-50 dark:bg-slate-900 border-slate-200 dark:border-slate-800 text-slate-700 dark:text-slate-300 hover:border-slate-300'
                    }`}
                  >
                    <div>
                      <div className="flex items-center gap-1.5">
                        <span className={`px-1.5 py-0.2 rounded text-[9px] font-bold ${
                          ep.method === 'GET' ? 'bg-emerald-100 text-emerald-800 dark:bg-emerald-950 dark:text-emerald-300' : 'bg-blue-100 text-blue-800 dark:bg-blue-950 dark:text-blue-300'
                        }`}>
                          {ep.method}
                        </span>
                        <span className="font-mono font-bold text-[11px]">{ep.url}</span>
                      </div>
                      <p className="text-[10px] text-slate-400 mt-0.5">{ep.desc}</p>
                    </div>
                  </button>
                ))}
              </div>
            </div>

            {/* Request Configuration */}
            <div className="bg-white dark:bg-slate-850 border border-slate-200 dark:border-slate-800 rounded-2xl p-4 shadow-xs space-y-3">
              <div className="text-xs font-bold text-slate-900 dark:text-white uppercase tracking-wider">
                Request Parameters
              </div>

              <div className="flex items-center gap-2">
                <select
                  value={httpMethod}
                  onChange={(e) => setHttpMethod(e.target.value as 'GET' | 'POST')}
                  className="bg-slate-100 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl px-2.5 py-2 text-xs font-bold text-slate-800 dark:text-slate-200"
                >
                  <option value="GET">GET</option>
                  <option value="POST">POST</option>
                </select>

                <input
                  type="text"
                  value={selectedEndpoint}
                  onChange={(e) => setSelectedEndpoint(e.target.value)}
                  className="flex-1 bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl px-3 py-2 text-xs font-mono text-slate-800 dark:text-slate-200"
                />
              </div>

              {httpMethod === 'POST' && (
                <div>
                  <label className="block text-[11px] font-semibold text-slate-600 dark:text-slate-400 mb-1">
                    JSON Request Body:
                  </label>
                  <textarea
                    rows={6}
                    value={requestBody}
                    onChange={(e) => setRequestBody(e.target.value)}
                    className="w-full bg-slate-950 border border-slate-800 rounded-xl p-3 font-mono text-xs text-emerald-400 focus:outline-none"
                  />
                </div>
              )}

              <button
                onClick={handleExecuteRequest}
                disabled={isLoading}
                className="w-full flex items-center justify-center gap-2 py-2.5 bg-indigo-600 hover:bg-indigo-500 text-white font-bold text-xs rounded-xl shadow-lg shadow-indigo-600/30 transition"
              >
                <Play className="w-4 h-4 fill-current" />
                <span>{isLoading ? 'Sending Request...' : 'Send Live Request'}</span>
              </button>
            </div>
          </div>

          {/* Right: Live Response Terminal */}
          <div className="lg:col-span-7 bg-slate-950 border border-slate-800 rounded-2xl p-5 shadow-2xl space-y-3 flex flex-col">
            <div className="flex items-center justify-between border-b border-slate-800 pb-3">
              <div className="flex items-center gap-2">
                <Terminal className="w-4 h-4 text-emerald-400" />
                <span className="font-mono text-xs font-bold text-slate-200">Server Response Stream</span>
              </div>

              {responseStatus !== null && (
                <div className="flex items-center gap-3">
                  <span className={`px-2 py-0.5 rounded text-[10px] font-bold font-mono ${
                    responseStatus >= 200 && responseStatus < 300
                      ? 'bg-emerald-950 text-emerald-300 border border-emerald-800'
                      : 'bg-rose-950 text-rose-300 border border-rose-800'
                  }`}>
                    HTTP {responseStatus} OK
                  </span>
                  <span className="text-[10px] text-slate-400 font-mono flex items-center gap-1">
                    <Clock className="w-3 h-3" />
                    {responseLatency} ms
                  </span>
                </div>
              )}
            </div>

            <div className="flex-1 bg-slate-900/90 rounded-xl p-4 border border-slate-800 overflow-auto font-mono text-xs min-h-[320px] max-h-[480px]">
              {isLoading ? (
                <div className="flex items-center justify-center h-full text-slate-500 gap-2">
                  <RefreshCw className="w-4 h-4 animate-spin text-indigo-400" />
                  <span>Awaiting response from TaxFlow Pro API Gateway...</span>
                </div>
              ) : responseOutput ? (
                <pre className="text-emerald-400 whitespace-pre-wrap">
                  {JSON.stringify(responseOutput, null, 2)}
                </pre>
              ) : (
                <div className="text-slate-500 text-center py-20">
                  Select an endpoint from the left and click "Send Live Request" to test live REST API connectivity.
                </div>
              )}
            </div>
          </div>

        </div>
      )}

      {/* --- TAB 2: API ACCESS KEYS --- */}
      {activeTab === 'keys' && (
        <div className="bg-white dark:bg-slate-850 border border-slate-200 dark:border-slate-800 rounded-2xl p-5 shadow-xs space-y-4">
          <div className="flex items-center justify-between border-b border-slate-100 dark:border-slate-800 pb-3">
            <div>
              <h3 className="text-xs font-bold text-slate-900 dark:text-white">Active API Authentication Tokens</h3>
              <p className="text-[11px] text-slate-500">Bearer tokens used by Tally Prime, SAP, and Biometric device bridges</p>
            </div>

            <button
              onClick={() => setIsKeyModalOpen(true)}
              className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-bold transition shadow-xs"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>New API Key</span>
            </button>
          </div>

          <div className="space-y-3">
            {apiKeys.map((key) => (
              <div
                key={key.id}
                className="p-4 bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl flex flex-col sm:flex-row sm:items-center justify-between gap-3"
              >
                <div>
                  <div className="flex items-center gap-2">
                    <span className="font-bold text-slate-900 dark:text-white text-xs">{key.name}</span>
                    <span className="px-2 py-0.5 bg-emerald-50 dark:bg-emerald-950 text-emerald-700 dark:text-emerald-300 text-[10px] font-bold rounded-full border border-emerald-200 dark:border-emerald-800">
                      {key.status}
                    </span>
                  </div>
                  <div className="font-mono text-xs text-slate-500 mt-1 flex items-center gap-2">
                    <span>Key: {key.key}</span>
                    <button
                      onClick={() => copyToClipboard(key.key, key.id)}
                      className="text-indigo-600 dark:text-indigo-400 hover:underline flex items-center gap-0.5 text-[10px]"
                    >
                      {copiedText === key.id ? <Check className="w-3 h-3 text-emerald-500" /> : <Copy className="w-3 h-3" />}
                      <span>{copiedText === key.id ? 'Copied' : 'Copy'}</span>
                    </button>
                  </div>
                  <div className="text-[10px] text-slate-400 mt-0.5">
                    Scopes: {key.scopes.join(', ')} • Created on: {new Date(key.createdAt).toLocaleDateString()}
                  </div>
                </div>

                <button
                  onClick={() => onRevokeApiKey(key.id)}
                  className="px-3 py-1.5 rounded-lg text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950 border border-rose-200 dark:border-rose-800 text-xs font-semibold transition"
                >
                  Revoke Key
                </button>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* --- TAB 3: WEBHOOKS --- */}
      {activeTab === 'webhooks' && (
        <div className="bg-white dark:bg-slate-850 border border-slate-200 dark:border-slate-800 rounded-2xl p-5 shadow-xs space-y-4">
          <div className="flex items-center justify-between border-b border-slate-100 dark:border-slate-800 pb-3">
            <div>
              <h3 className="text-xs font-bold text-slate-900 dark:text-white">Configured Real-Time Webhooks</h3>
              <p className="text-[11px] text-slate-500">Receive instant push notifications upon attendance punches or voucher posting</p>
            </div>

            <button
              onClick={() => setIsWebhookModalOpen(true)}
              className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-bold transition shadow-xs"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>Register Webhook</span>
            </button>
          </div>

          <div className="space-y-3">
            {webhooks.map((wh) => (
              <div
                key={wh.id}
                className="p-4 bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl flex flex-col sm:flex-row sm:items-center justify-between gap-3"
              >
                <div>
                  <div className="flex items-center gap-2">
                    <span className="font-mono font-bold text-slate-900 dark:text-white text-xs">{wh.url}</span>
                    <span className="px-2 py-0.5 bg-indigo-50 dark:bg-indigo-950 text-indigo-700 dark:text-indigo-300 text-[10px] font-bold rounded-full border border-indigo-200 dark:border-indigo-800">
                      Event: {wh.event}
                    </span>
                  </div>
                  <div className="text-[10px] text-slate-400 font-mono mt-1">
                    Signing Secret: {wh.secret} • Last Triggered: {wh.lastTriggeredAt ? new Date(wh.lastTriggeredAt).toLocaleTimeString() : 'Never'}
                  </div>
                </div>

                <button
                  onClick={() => onDeleteWebhook(wh.id)}
                  className="p-1.5 text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950 rounded-lg transition"
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* --- TAB 4: BIOMETRIC DEVICES --- */}
      {activeTab === 'devices' && (
        <div className="bg-white dark:bg-slate-850 border border-slate-200 dark:border-slate-800 rounded-2xl p-5 shadow-xs space-y-4">
          <div className="flex items-center justify-between border-b border-slate-100 dark:border-slate-800 pb-3">
            <div>
              <h3 className="text-xs font-bold text-slate-900 dark:text-white">Connected Biometric Fingerprint & Face Terminals</h3>
              <p className="text-[11px] text-slate-500">Live socket & API synchronization with office attendance hardware</p>
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {biometricDevices.map((dev) => (
              <div
                key={dev.id}
                className="p-4 bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl space-y-3"
              >
                <div className="flex items-start justify-between">
                  <div className="flex items-center gap-2.5">
                    <div className="w-9 h-9 rounded-xl bg-indigo-50 dark:bg-indigo-950 text-indigo-600 dark:text-indigo-400 flex items-center justify-center font-bold">
                      <Fingerprint className="w-5 h-5" />
                    </div>
                    <div>
                      <h4 className="font-bold text-slate-900 dark:text-white text-xs">{dev.deviceName}</h4>
                      <div className="text-[10px] text-slate-400">{dev.deviceType} • {dev.location}</div>
                    </div>
                  </div>
                  <span className="px-2 py-0.5 bg-emerald-50 dark:bg-emerald-950 text-emerald-700 dark:text-emerald-300 text-[10px] font-bold rounded-full border border-emerald-200 dark:border-emerald-800 flex items-center gap-1">
                    <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 animate-pulse"></span>
                    {dev.status}
                  </span>
                </div>

                <div className="p-2.5 bg-white dark:bg-slate-850 rounded-lg text-[11px] font-mono space-y-1 text-slate-600 dark:text-slate-400 border border-slate-200/60 dark:border-slate-800">
                  <div>IP Address: {dev.ipAddress}:{dev.port}</div>
                  <div>Sync Interval: Every {dev.autoSyncIntervalMinutes} minutes</div>
                  <div>Last Punch Synced: {dev.lastSyncTime}</div>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* --- TAB 5: cURL & SDK CODE SNIPPETS --- */}
      {activeTab === 'docs' && (
        <div className="bg-slate-950 border border-slate-800 rounded-2xl p-5 shadow-2xl text-slate-100 space-y-4 font-mono text-xs">
          <div className="flex items-center justify-between border-b border-slate-800 pb-3">
            <h3 className="font-bold text-white text-sm">ERP & Biometric Hardware Integration Snippets</h3>
            <span className="text-[10px] text-slate-400">cURL / Node.js / Python</span>
          </div>

          <div className="space-y-4">
            {/* cURL Attendance Punch */}
            <div className="p-4 bg-slate-900 rounded-xl border border-slate-800 space-y-2">
              <div className="flex justify-between items-center text-slate-400 text-[11px]">
                <span className="font-bold text-indigo-400"># Push Attendance Punch via cURL:</span>
                <button
                  onClick={() => copyToClipboard(`curl -X POST https://api.taxflowpro.in/api/v1/payroll/attendance \\\n  -H "Authorization: Bearer tx_live_YOUR_KEY" \\\n  -H "Content-Type: application/json" \\\n  -d '{"employeeId": "emp-101", "punchType": "IN", "location": "Cyber Tower Gate 1"}'`, 'curl-1')}
                  className="flex items-center gap-1 text-indigo-400 hover:text-white"
                >
                  <Copy className="w-3 h-3" />
                  <span>Copy cURL</span>
                </button>
              </div>
              <pre className="text-emerald-400 overflow-x-auto">
{`curl -X POST https://api.taxflowpro.in/api/v1/payroll/attendance \\
  -H "Authorization: Bearer tx_live_YOUR_KEY" \\
  -H "Content-Type: application/json" \\
  -d '{
    "employeeId": "emp-101",
    "punchType": "IN",
    "punchTime": "09:15:00 AM",
    "location": "Cyber Tower Hinjewadi"
  }'`}
              </pre>
            </div>

            {/* Python Sync Script */}
            <div className="p-4 bg-slate-900 rounded-xl border border-slate-800 space-y-2">
              <div className="flex justify-between items-center text-slate-400 text-[11px]">
                <span className="font-bold text-indigo-400"># Python Biometric Sync Script (ZKTeco PyZK):</span>
              </div>
              <pre className="text-emerald-400 overflow-x-auto">
{`import requests
from zk import ZK

API_URL = "https://api.taxflowpro.in/api/v1/payroll/attendance"
AUTH_TOKEN = "Bearer tx_live_YOUR_KEY"

def sync_attendance(emp_code, punch_time):
    payload = {
        "empCode": emp_code,
        "punchTime": punch_time.strftime("%I:%M:%S %p"),
        "punchMethod": "Biometric Device"
    }
    requests.post(API_URL, json=payload, headers={"Authorization": AUTH_TOKEN})`}
              </pre>
            </div>
          </div>
        </div>
      )}

      {/* New API Key Modal */}
      {isKeyModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/80 backdrop-blur-sm p-4 animate-in fade-in duration-200">
          <div className="bg-slate-900 border border-slate-800 rounded-2xl max-w-md w-full shadow-2xl p-5 text-slate-100 space-y-4">
            <h3 className="font-bold text-sm text-white">Generate New API Key</h3>
            <form onSubmit={handleCreateKey} className="space-y-3 text-xs">
              <div>
                <label className="block text-slate-400 mb-1">Key Name / Description</label>
                <input
                  type="text"
                  required
                  placeholder="e.g. Tally Prime Sync Key"
                  value={newKeyName}
                  onChange={(e) => setNewKeyName(e.target.value)}
                  className="w-full bg-slate-800 border border-slate-700 rounded-lg p-2 text-slate-100"
                />
              </div>

              <div>
                <label className="block text-slate-400 mb-1">Permission Scope</label>
                <select
                  value={newKeyScope}
                  onChange={(e) => setNewKeyScope(e.target.value as any)}
                  className="w-full bg-slate-800 border border-slate-700 rounded-lg p-2 text-slate-100"
                >
                  <option value="all">Full Access (All Modules)</option>
                  <option value="attendance:sync">Attendance Sync Only (Biometric Devices)</option>
                  <option value="payroll:read">Payroll & Salary Read Only</option>
                  <option value="vouchers:read">Vouchers & Ledgers Read Only</option>
                </select>
              </div>

              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setIsKeyModalOpen(false)}
                  className="px-3 py-1.5 bg-slate-800 text-slate-300 rounded-lg"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-4 py-1.5 bg-indigo-600 hover:bg-indigo-500 text-white font-bold rounded-lg shadow-xs"
                >
                  Generate Key
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* New Webhook Modal */}
      {isWebhookModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/80 backdrop-blur-sm p-4 animate-in fade-in duration-200">
          <div className="bg-slate-900 border border-slate-800 rounded-2xl max-w-md w-full shadow-2xl p-5 text-slate-100 space-y-4">
            <h3 className="font-bold text-sm text-white">Register Webhook Endpoint</h3>
            <form onSubmit={handleCreateWebhook} className="space-y-3 text-xs">
              <div>
                <label className="block text-slate-400 mb-1">Payload Target URL</label>
                <input
                  type="url"
                  required
                  placeholder="https://myerp.com/webhook"
                  value={webhookUrl}
                  onChange={(e) => setWebhookUrl(e.target.value)}
                  className="w-full bg-slate-800 border border-slate-700 rounded-lg p-2 text-slate-100 font-mono"
                />
              </div>

              <div>
                <label className="block text-slate-400 mb-1">Trigger Event</label>
                <select
                  value={webhookEvent}
                  onChange={(e) => setWebhookEvent(e.target.value as any)}
                  className="w-full bg-slate-800 border border-slate-700 rounded-lg p-2 text-slate-100"
                >
                  <option value="attendance.punch">On Attendance Punch</option>
                  <option value="payroll.disbursed">On Monthly Salary Disbursed</option>
                  <option value="voucher.posted">On GST Voucher Posted</option>
                  <option value="all">All System Events</option>
                </select>
              </div>

              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setIsWebhookModalOpen(false)}
                  className="px-3 py-1.5 bg-slate-800 text-slate-300 rounded-lg"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-4 py-1.5 bg-indigo-600 hover:bg-indigo-500 text-white font-bold rounded-lg shadow-xs"
                >
                  Register
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

    </div>
  );
};
