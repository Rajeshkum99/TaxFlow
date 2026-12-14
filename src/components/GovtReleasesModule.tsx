import React, { useState } from 'react';
import { 
  Newspaper, 
  Search, 
  Filter, 
  ExternalLink, 
  Sparkles, 
  Calendar, 
  CheckCircle2, 
  AlertCircle, 
  Clock,
  Building,
  FileText,
  ChevronDown,
  ChevronUp
} from 'lucide-react';
import { GovtCircular, ComplianceDeadline, ClientCompany } from '../types';

interface GovtReleasesModuleProps {
  circulars: GovtCircular[];
  deadlines: ComplianceDeadline[];
  company: ClientCompany;
  onAskAIAboutCircular: (circular: GovtCircular) => void;
}

export const GovtReleasesModule: React.FC<GovtReleasesModuleProps> = ({
  circulars,
  deadlines,
  company,
  onAskAIAboutCircular
}) => {
  const [filterAuthority, setFilterAuthority] = useState<string>('all');
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [expandedCircularId, setExpandedCircularId] = useState<string | null>(circulars[0]?.id || null);
  const [viewTab, setViewTab] = useState<'releases' | 'calendar'>('releases');

  const filteredCirculars = circulars.filter(c => {
    const matchAuth = filterAuthority === 'all' || c.authority === filterAuthority;
    const matchSearch = c.title.toLowerCase().includes(searchQuery.toLowerCase()) ||
                        c.summary.toLowerCase().includes(searchQuery.toLowerCase()) ||
                        (c.circularNumber || c.circularNo || '').toLowerCase().includes(searchQuery.toLowerCase());
    return matchAuth && matchSearch;
  });

  return (
    <div className="space-y-6 pb-12">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 bg-white dark:bg-slate-850 p-5 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-xs">
        <div>
          <div className="flex items-center gap-2">
            <h2 className="text-lg font-bold text-slate-900 dark:text-white">Official Government Gazette & Statutory Releases</h2>
            <span className="px-2 py-0.5 rounded text-xs font-semibold bg-emerald-100 text-emerald-800 dark:bg-emerald-950 dark:text-emerald-300">
              Live Verified Feed
            </span>
          </div>
          <p className="text-xs text-slate-500 mt-1">
            Real-time updates from Central Board of Indirect Taxes (CBIC), Central Board of Direct Taxes (CBDT), and Ministry of Finance.
          </p>
        </div>

        <div className="flex items-center gap-2">
          <button
            onClick={() => setViewTab('releases')}
            className={`px-3.5 py-1.5 rounded-lg text-xs font-semibold transition ${
              viewTab === 'releases' ? 'bg-indigo-600 text-white' : 'bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300'
            }`}
          >
            Gazette Notifications ({circulars.length})
          </button>
          <button
            onClick={() => setViewTab('calendar')}
            className={`px-3.5 py-1.5 rounded-lg text-xs font-semibold transition ${
              viewTab === 'calendar' ? 'bg-indigo-600 text-white' : 'bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300'
            }`}
          >
            Compliance Calendar ({deadlines.length})
          </button>
        </div>
      </div>

      {viewTab === 'releases' && (
        <div className="space-y-4">
          {/* Filter Bar */}
          <div className="flex flex-col sm:flex-row items-center justify-between gap-3 bg-white dark:bg-slate-850 p-4 rounded-xl border border-slate-200 dark:border-slate-800">
            <div className="relative w-full sm:w-80">
              <Search className="w-4 h-4 text-slate-400 absolute left-3 top-2.5" />
              <input
                type="text"
                placeholder="Search circulars, section #, keywords..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="w-full pl-9 pr-3 py-1.5 text-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-white focus:outline-none focus:ring-1 focus:ring-indigo-500"
              />
            </div>

            <div className="flex items-center gap-2 w-full sm:w-auto justify-end">
              <span className="text-xs text-slate-500">Authority:</span>
              <select
                value={filterAuthority}
                onChange={(e) => setFilterAuthority(e.target.value)}
                className="text-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-800 dark:text-slate-200 py-1.5 px-3"
              >
                <option value="all">All Authorities</option>
                <option value="CBIC">CBIC (GST & Customs)</option>
                <option value="CBDT">CBDT (Income Tax & TDS)</option>
                <option value="Ministry of Finance">Ministry of Finance</option>
              </select>
            </div>
          </div>

          {/* Circulars List */}
          <div className="space-y-4">
            {filteredCirculars.map(c => {
              const isExpanded = expandedCircularId === c.id;
              return (
                <div
                  key={c.id}
                  className="bg-white dark:bg-slate-850 rounded-xl border border-slate-200 dark:border-slate-800 overflow-hidden shadow-xs transition hover:border-slate-300 dark:hover:border-slate-700"
                >
                  <div
                    onClick={() => setExpandedCircularId(isExpanded ? null : c.id)}
                    className="p-5 cursor-pointer flex items-start justify-between gap-4"
                  >
                    <div className="space-y-1.5">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className={`px-2 py-0.5 rounded text-[10px] font-bold uppercase tracking-wider ${
                          c.authority === 'CBIC' ? 'bg-blue-100 text-blue-800 dark:bg-blue-950 dark:text-blue-300' :
                          c.authority === 'CBDT' ? 'bg-purple-100 text-purple-800 dark:bg-purple-950 dark:text-purple-300' :
                          'bg-amber-100 text-amber-800 dark:bg-amber-950 dark:text-amber-300'
                        }`}>
                          {c.authority}
                        </span>
                        <span className="font-mono text-xs font-semibold text-slate-500 dark:text-slate-400">
                          {c.circularNumber || c.circularNo}
                        </span>
                        <span className="text-xs text-slate-400">• Date: {c.issueDate || c.date}</span>
                        {c.effectiveDate && <span className="text-xs text-slate-400">• Effective: {c.effectiveDate}</span>}
                      </div>

                      <h3 className="text-base font-bold text-slate-900 dark:text-white leading-snug">
                        {c.title}
                      </h3>

                      <p className="text-xs text-slate-600 dark:text-slate-300 line-clamp-2">
                        {c.summary}
                      </p>
                    </div>

                    <div className="shrink-0 flex items-center gap-2">
                      <span className="px-2.5 py-1 rounded-full text-xs font-semibold bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300">
                        {c.impactArea}
                      </span>
                      {isExpanded ? <ChevronUp className="w-5 h-5 text-slate-400" /> : <ChevronDown className="w-5 h-5 text-slate-400" />}
                    </div>
                  </div>

                  {/* Expanded Detail Panel */}
                  {isExpanded && (
                    <div className="px-5 pb-5 pt-2 border-t border-slate-100 dark:border-slate-800/80 bg-slate-50/50 dark:bg-slate-900/30 space-y-4">
                      
                      {/* Key Takeaways */}
                      <div>
                        <h4 className="text-xs font-bold text-slate-700 dark:text-slate-300 uppercase tracking-wider mb-2">
                          Key Statutory Takeaways for Businesses & Practitioners:
                        </h4>
                        <ul className="space-y-1.5 text-xs text-slate-600 dark:text-slate-300">
                          {c.keyTakeaways.map((takeaway, idx) => (
                            <li key={idx} className="flex items-start gap-2">
                              <CheckCircle2 className="w-3.5 h-3.5 text-emerald-500 shrink-0 mt-0.5" />
                              <span>{takeaway}</span>
                            </li>
                          ))}
                        </ul>
                      </div>

                      {/* Action Bar */}
                      <div className="flex flex-wrap items-center justify-between gap-3 pt-3 border-t border-slate-200 dark:border-slate-800 text-xs">
                        <div className="flex items-center gap-2">
                          <span className="text-slate-500">Applicable to:</span>
                          <span className="font-semibold text-slate-800 dark:text-slate-200">{company.name} ({company.constitution})</span>
                        </div>

                        <div className="flex items-center gap-2">
                          <button
                            onClick={() => onAskAIAboutCircular(c)}
                            className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-indigo-600 hover:bg-indigo-500 text-white font-medium shadow-xs transition"
                          >
                            <Sparkles className="w-3.5 h-3.5" />
                            <span>Explain Impact on My Company with AI</span>
                          </button>
                        </div>
                      </div>

                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* --- TAB 2: COMPLIANCE CALENDAR --- */}
      {viewTab === 'calendar' && (
        <div className="bg-white dark:bg-slate-850 rounded-xl border border-slate-200 dark:border-slate-800 p-6 shadow-xs space-y-4">
          <div className="border-b border-slate-200 dark:border-slate-750 pb-3">
            <h3 className="text-base font-bold text-slate-900 dark:text-white">Master Statutory Compliance Calendar (FY 2025-26)</h3>
            <p className="text-xs text-slate-500">All mandatory filing deadlines for GST, Income Tax, TDS, and Company Audits</p>
          </div>

          <div className="space-y-3">
            {deadlines.map(dl => (
              <div
                key={dl.id}
                className="p-4 rounded-xl border border-slate-200 dark:border-slate-750 bg-slate-50 dark:bg-slate-800/60 flex items-center justify-between gap-4"
              >
                <div className="flex items-start gap-3">
                  <div className="p-2 rounded-lg bg-indigo-100 text-indigo-700 dark:bg-indigo-950 dark:text-indigo-300 mt-0.5">
                    <Calendar className="w-4 h-4" />
                  </div>
                  <div>
                    <div className="text-sm font-bold text-slate-900 dark:text-white flex items-center gap-2">
                      <span>{dl.title}</span>
                      <span className="text-[10px] font-bold uppercase px-2 py-0.5 rounded bg-slate-200 dark:bg-slate-700 text-slate-700 dark:text-slate-300">
                        {dl.authority}
                      </span>
                    </div>
                    <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">{dl.description}</p>
                  </div>
                </div>

                <div className="text-right shrink-0">
                  <div className="text-sm font-bold text-slate-900 dark:text-white">{dl.dueDate}</div>
                  <span className={`inline-block mt-1 px-2 py-0.5 rounded text-[10px] font-bold uppercase ${
                    dl.status === 'due_soon' ? 'bg-amber-100 text-amber-800 dark:bg-amber-950 dark:text-amber-300' :
                    dl.status === 'completed' ? 'bg-emerald-100 text-emerald-800 dark:bg-emerald-950 dark:text-emerald-300' :
                    'bg-slate-200 text-slate-700 dark:bg-slate-700 dark:text-slate-300'
                  }`}>
                    {dl.status.replace('_', ' ')}
                  </span>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
};
