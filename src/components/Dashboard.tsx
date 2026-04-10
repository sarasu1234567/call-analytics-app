import React, { useMemo } from 'react';
import { 
  BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, 
  LineChart, Line, PieChart, Pie, Cell, Legend 
} from 'recharts';
import { CallRecord, Contact } from '@/src/types';
import { computeAnalytics, GlobalAnalytics, SalesmanMetrics, CustomerMetrics } from '@/src/services/analyticsService';
import { formatDuration, downloadCSV, cn, parseDate } from '@/src/lib/utils';
import { 
  Phone, 
  Clock, 
  DollarSign, 
  Users, 
  TrendingUp, 
  PhoneCall, 
  Download, 
  AlertCircle,
  Award,
  Lightbulb,
  ArrowUpRight,
  ArrowDownRight,
  Calendar,
  Zap,
  User,
  ArrowLeftRight,
  Tag,
  Edit2,
  Save,
  Plus,
  X as CloseIcon,
  Hash,
  Repeat,
  Search
} from 'lucide-react';

interface DashboardProps {
  records: CallRecord[];
  analytics?: GlobalAnalytics | null;
  view?: 'analytics' | 'customers';
  globalFilter: string;
  setGlobalFilter: (v: string) => void;
  showAnomaliesOnly: boolean;
  setShowAnomaliesOnly: (v: boolean) => void;
  dateRange: { start: string, end: string };
  setDateRange: (v: { start: string, end: string }) => void;
  callTypeFilter: string;
  setCallTypeFilter: (v: string) => void;
  contacts: Contact[];
  onSaveContact: (contact: Contact) => void;
}

const COLORS = ['#f97316', '#0ea5e9', '#10b981', '#8b5cf6', '#ec4899', '#f59e0b'];

export const Dashboard: React.FC<DashboardProps> = ({ 
  records, 
  analytics: backendAnalytics, 
  view = 'analytics',
  globalFilter,
  setGlobalFilter,
  showAnomaliesOnly,
  setShowAnomaliesOnly,
  dateRange,
  setDateRange,
  callTypeFilter,
  setCallTypeFilter,
  contacts,
  onSaveContact
}) => {
  const [comparisonSalesmen, setComparisonSalesmen] = React.useState<string[]>([]);
  const [editingContact, setEditingContact] = React.useState<Contact | null>(null);
  const [newTag, setNewTag] = React.useState('');
  const [salesmanFilter, setSalesmanFilter] = React.useState('');
  const [dateTimeFilter, setDateTimeFilter] = React.useState('');
  const [toNumberFilter, setToNumberFilter] = React.useState('');
  const [durationFilter, setDurationFilter] = React.useState('');

  const uniqueCallTypes = useMemo(() => {
    return Array.from(new Set(records.map(r => r.callType))).filter(Boolean);
  }, [records]);

  const getContact = React.useCallback((phoneNumber: string) => {
    return contacts.find(c => c.phoneNumber === phoneNumber);
  }, [contacts]);

  const filteredRecords = useMemo(() => {
    let result = records;
    if (globalFilter) {
      const lowerFilter = globalFilter.toLowerCase();
      result = result.filter(r => {
        const salesmanContact = contacts.find(c => c.phoneNumber === r.accountNumber);
        const toContact = contacts.find(c => c.phoneNumber === r.to);
        
        return r.accountNumber.toLowerCase().includes(lowerFilter) ||
               r.to.toLowerCase().includes(lowerFilter) ||
               (salesmanContact?.name?.toLowerCase().includes(lowerFilter)) ||
               (salesmanContact?.tags.some(t => t.toLowerCase().includes(lowerFilter))) ||
               (toContact?.name?.toLowerCase().includes(lowerFilter)) ||
               (toContact?.tags.some(t => t.toLowerCase().includes(lowerFilter)));
      });
    }
    if (showAnomaliesOnly) {
      result = result.filter(r => r.isAnomaly);
    }
    if (callTypeFilter) {
      result = result.filter(r => r.callType === callTypeFilter);
    }
    if (dateRange.start) {
      const start = parseDate(dateRange.start);
      result = result.filter(r => {
        const d = parseDate(r.date);
        return !isNaN(d) ? d >= start : r.date >= dateRange.start;
      });
    }
    if (dateRange.end) {
      const end = parseDate(dateRange.end);
      const endOfDay = end + 24 * 60 * 60 * 1000 - 1;
      result = result.filter(r => {
        const d = parseDate(r.date);
        return !isNaN(d) ? d <= endOfDay : r.date <= dateRange.end;
      });
    }
    return result;
  }, [records, globalFilter, showAnomaliesOnly, callTypeFilter, dateRange, contacts]);

  const displayedRecentRecords = useMemo(() => {
    let result = filteredRecords;
    
    if (salesmanFilter) {
      const lowerFilter = salesmanFilter.toLowerCase();
      result = result.filter(r => {
        const contact = getContact(r.accountNumber);
        return r.accountNumber.toLowerCase().includes(lowerFilter) ||
               (contact?.name?.toLowerCase().includes(lowerFilter)) ||
               (contact?.tags.some(t => t.toLowerCase().includes(lowerFilter)));
      });
    }
    
    if (dateTimeFilter) {
      const lowerFilter = dateTimeFilter.toLowerCase();
      result = result.filter(r => {
        const dateTimeStr = `${r.date} ${r.time}`.toLowerCase();
        return dateTimeStr.includes(lowerFilter);
      });
    }
    
    if (toNumberFilter) {
      const lowerFilter = toNumberFilter.toLowerCase();
      result = result.filter(r => {
        const contact = getContact(r.to);
        return r.to.toLowerCase().includes(lowerFilter) ||
               (contact?.name?.toLowerCase().includes(lowerFilter)) ||
               (contact?.tags.some(t => t.toLowerCase().includes(lowerFilter)));
      });
    }
    
    if (durationFilter) {
      const lowerFilter = durationFilter.toLowerCase();
      result = result.filter(r => {
        const durationStr = formatDuration(r.duration).toLowerCase();
        return durationStr.includes(lowerFilter);
      });
    }
    
    return result;
  }, [filteredRecords, salesmanFilter, dateTimeFilter, toNumberFilter, durationFilter, getContact]);

  const analytics = useMemo(() => {
    const hasFilters = globalFilter || showAnomaliesOnly || callTypeFilter || dateRange.start || dateRange.end;
    if (backendAnalytics && !hasFilters) return backendAnalytics;
    return computeAnalytics(filteredRecords);
  }, [filteredRecords, backendAnalytics, globalFilter, showAnomaliesOnly, callTypeFilter, dateRange]);

  const salesmanMetrics = useMemo(() => {
    if (!globalFilter || view === 'customers') return null;
    return analytics.topSalesmen.find(s => s.accountNumber === globalFilter);
  }, [globalFilter, analytics.topSalesmen, view]);

  const customerDirectory = useMemo(() => {
    if (view !== 'customers') return [];
    const customers: Record<string, { to: string, calls: number, duration: number, salesmen: Set<string> }> = {};
    
    filteredRecords.forEach(r => {
      if (!customers[r.to]) {
        customers[r.to] = { to: r.to, calls: 0, duration: 0, salesmen: new Set() };
      }
      customers[r.to].calls += 1;
      customers[r.to].duration += r.duration;
      customers[r.to].salesmen.add(r.accountNumber);
    });

    return Object.values(customers).sort((a, b) => b.calls - a.calls);
  }, [filteredRecords, view]);

  const stats = useMemo(() => {
    if (filteredRecords.length === 0) return null;
    const totalCalls = filteredRecords.length;
    const totalDuration = filteredRecords.reduce((acc, r) => acc + r.duration, 0);
    const totalAmount = filteredRecords.reduce((acc, r) => acc + r.amount, 0);
    const uniqueSalesmen = new Set(filteredRecords.map(r => r.accountNumber)).size;
    const anomaliesCount = filteredRecords.filter(r => r.isAnomaly).length;

    // Group by Salesman
    const salesmanData = filteredRecords.reduce((acc: any, r) => {
      if (!acc[r.accountNumber]) acc[r.accountNumber] = { name: r.accountNumber, calls: 0, duration: 0, amount: 0 };
      acc[r.accountNumber].calls += 1;
      acc[r.accountNumber].duration += r.duration;
      acc[r.accountNumber].amount += r.amount;
      return acc;
    }, {});

    // Group by Call Type
    const callTypeData = filteredRecords.reduce((acc: any, r) => {
      if (!acc[r.callType]) acc[r.callType] = { name: r.callType, value: 0 };
      acc[r.callType].value += 1;
      return acc;
    }, {});

    // Group by Date for trend
    const trendData = filteredRecords.reduce((acc: any, r) => {
      if (!acc[r.date]) acc[r.date] = { date: r.date, calls: 0 };
      acc[r.date].calls += 1;
      return acc;
    }, {});

    return {
      totalCalls,
      totalDuration: formatDuration(totalDuration),
      totalAmount: totalAmount.toFixed(2),
      uniqueSalesmen,
      anomaliesCount,
      salesmanChart: Object.values(salesmanData).sort((a: any, b: any) => b.calls - a.calls),
      callTypeChart: Object.values(callTypeData),
      trendChart: Object.values(trendData).sort((a: any, b: any) => parseDate(a.date) - parseDate(b.date))
    };
  }, [filteredRecords]);

  const comparisonData = useMemo(() => {
    if (comparisonSalesmen.length === 0) return [];
    
    const dates = Array.from(new Set(filteredRecords.map(r => r.date))).sort((a: string, b: string) => parseDate(a) - parseDate(b));
    return dates.map(date => {
      const entry: any = { date };
      comparisonSalesmen.forEach(s => {
        entry[s] = filteredRecords.filter(r => r.date === date && r.accountNumber === s).length;
      });
      return entry;
    });
  }, [filteredRecords, comparisonSalesmen]);

  const handleExport = () => {
    downloadCSV(filteredRecords, `call_analytics_export_${new Date().toISOString().split('T')[0]}.csv`);
  };

  const editingContactAnalytics = useMemo(() => {
    if (!editingContact?.phoneNumber) return null;
    return analytics.topCustomers.find(c => c.to === editingContact.phoneNumber);
  }, [editingContact?.phoneNumber, analytics.topCustomers]);

  const handleSaveContact = () => {
    if (editingContact) {
      onSaveContact(editingContact);
      setEditingContact(null);
      setNewTag('');
    }
  };

  const filterBar = (
    <div className="flex flex-wrap items-center gap-4 bg-white p-4 rounded-2xl border border-zinc-200 shadow-sm">
      <div className="flex-1 flex items-center gap-4 min-w-[200px]">
        <Users className="w-5 h-5 text-zinc-400" />
        <input 
          type="text" 
          placeholder={view === 'customers' ? "Search by Number, Name, or Tag..." : "Filter by Salesman, Name, or Tag..."} 
          className="flex-1 bg-transparent border-none outline-none text-sm"
          value={globalFilter}
          onChange={(e) => setGlobalFilter(e.target.value)}
        />
      </div>
      
      <div className="flex items-center gap-4 flex-wrap">
        <div className="flex items-center gap-2">
          <Calendar className="w-4 h-4 text-zinc-400" />
          <input 
            type="date" 
            className="bg-transparent border border-zinc-200 rounded-md px-2 py-1 text-sm outline-none text-zinc-600"
            value={dateRange.start}
            onChange={(e) => setDateRange({ ...dateRange, start: e.target.value })}
          />
          <span className="text-zinc-400 text-sm">to</span>
          <input 
            type="date" 
            className="bg-transparent border border-zinc-200 rounded-md px-2 py-1 text-sm outline-none text-zinc-600"
            value={dateRange.end}
            onChange={(e) => setDateRange({ ...dateRange, end: e.target.value })}
          />
        </div>
        
        <select 
          className="bg-transparent border border-zinc-200 rounded-md px-2 py-1 text-sm outline-none text-zinc-600"
          value={callTypeFilter}
          onChange={(e) => setCallTypeFilter(e.target.value)}
        >
          <option value="">All Call Types</option>
          {uniqueCallTypes.map(type => (
            <option key={type} value={type}>{type}</option>
          ))}
        </select>

        {view === 'analytics' && (
          <label className="flex items-center gap-2 cursor-pointer">
            <input 
              type="checkbox" 
              checked={showAnomaliesOnly} 
              onChange={(e) => setShowAnomaliesOnly(e.target.checked)}
              className="w-4 h-4 rounded border-zinc-300 text-orange-600 focus:ring-orange-500"
            />
            <span className="text-sm text-zinc-600">Anomalies Only</span>
          </label>
        )}

        {view !== 'customers' && (
          <button 
            onClick={handleExport}
            className="flex items-center gap-2 px-4 py-2 bg-zinc-900 text-white rounded-lg text-sm font-medium hover:bg-zinc-800 transition-colors ml-auto"
          >
            <Download className="w-4 h-4" />
            Export CSV
          </button>
        )}

        <button 
          onClick={() => {
            setGlobalFilter('');
            setShowAnomaliesOnly(false);
            setDateRange({ start: '', end: '' });
            setCallTypeFilter('');
            setComparisonSalesmen([]);
          }}
          className="flex items-center gap-2 px-4 py-2 text-zinc-500 hover:text-zinc-900 transition-colors text-sm font-medium"
        >
          Reset Filters
        </button>
      </div>
    </div>
  );

  if (!stats) return (
    <div className="space-y-6">
      {filterBar}
      <div className="text-center py-12 text-zinc-500">No records matching your filter.</div>
    </div>
  );

  return (
    <div className="space-y-8">
      {/* Filter Bar */}
      {filterBar}

      {view === 'customers' ? (
        <div className="space-y-6">
          {/* Customer Summary Cards */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="bg-white p-6 rounded-2xl border border-zinc-200 shadow-sm">
              <p className="text-sm text-zinc-500 font-medium mb-1">Total Customers</p>
              <p className="text-2xl font-bold text-zinc-900">{analytics.topCustomers.length}</p>
            </div>
            <div className="bg-white p-6 rounded-2xl border border-zinc-200 shadow-sm">
              <p className="text-sm text-zinc-500 font-medium mb-1 flex items-center gap-2">
                <Zap className="w-4 h-4 text-orange-500" />
                High Engagement
              </p>
              <p className="text-2xl font-bold text-orange-600">
                {analytics.topCustomers.filter(c => c.isHighEngagement).length}
              </p>
            </div>
          </div>

          <div className="bg-white rounded-2xl border border-zinc-200 shadow-sm overflow-hidden">
            <div className="p-6 border-b border-zinc-100 flex items-center justify-between">
              <div>
                <h3 className="text-lg font-semibold text-zinc-900">Customer Directory</h3>
                <p className="text-sm text-zinc-500">Unique contacts identified across all reports.</p>
              </div>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="bg-zinc-50 border-y border-zinc-100">
                    <th className="px-6 py-4 text-left">
                      <div className="flex items-center gap-2 mb-1">
                        <div className="p-1 bg-blue-100 rounded text-blue-600">
                          <Hash className="w-3.5 h-3.5" />
                        </div>
                        <span className="text-xs font-semibold text-zinc-700 uppercase tracking-wider">Customer Number</span>
                      </div>
                      <div className="text-[10px] text-zinc-500 font-normal">Unique ID per customer</div>
                    </th>
                    <th className="px-6 py-4 text-left">
                      <div className="flex items-center gap-2 mb-1">
                        <div className="p-1 bg-green-100 rounded text-green-600">
                          <Tag className="w-3.5 h-3.5" />
                        </div>
                        <span className="text-xs font-semibold text-zinc-700 uppercase tracking-wider">Name / Tags</span>
                      </div>
                      <div className="text-[10px] text-zinc-500 font-normal">Customer identity + labels</div>
                    </th>
                    <th className="px-6 py-4 text-left">
                      <div className="flex items-center gap-2 mb-1">
                        <div className="p-1 bg-orange-100 rounded text-orange-600">
                          <Calendar className="w-3.5 h-3.5" />
                        </div>
                        <span className="text-xs font-semibold text-zinc-700 uppercase tracking-wider">Last Contact</span>
                      </div>
                      <div className="text-[10px] text-zinc-500 font-normal">Most recent interaction date</div>
                    </th>
                    <th className="px-6 py-4 text-left">
                      <div className="flex items-center gap-2 mb-1">
                        <div className="p-1 bg-blue-100 rounded text-blue-600">
                          <Repeat className="w-3.5 h-3.5" />
                        </div>
                        <span className="text-xs font-semibold text-zinc-700 uppercase tracking-wider">Frequency</span>
                      </div>
                      <div className="text-[10px] text-zinc-500 font-normal">Contact cadence or count</div>
                    </th>
                    <th className="px-6 py-4 text-left">
                      <div className="flex items-center gap-2 mb-1">
                        <div className="p-1 bg-purple-100 rounded text-purple-600">
                          <User className="w-3.5 h-3.5" />
                        </div>
                        <span className="text-xs font-semibold text-zinc-700 uppercase tracking-wider">Salesman (No / Name / Tags)</span>
                      </div>
                      <div className="text-[10px] text-zinc-500 font-normal">Assigned rep with tags</div>
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-zinc-100">
                  {analytics.topCustomers
                    .slice(0, 50).map((customer, i) => {
                      const contact = getContact(customer.to);
                      return (
                        <tr key={i} className="hover:bg-zinc-50/50 transition-colors">
                          <td className="px-6 py-4 text-sm font-mono text-zinc-900">
                            <div className="flex items-center gap-2">
                              {customer.to}
                              <button 
                                onClick={() => setEditingContact(contact || { phoneNumber: customer.to, tags: [] })}
                                className="p-1 hover:bg-zinc-100 rounded text-zinc-400 hover:text-zinc-600 transition-colors"
                              >
                                <Edit2 className="w-3 h-3" />
                              </button>
                            </div>
                          </td>
                          <td className="px-6 py-4 text-sm">
                            {contact ? (
                              <div className="space-y-1">
                                {contact.name && <p className="font-medium text-zinc-900">{contact.name}</p>}
                                <div className="flex flex-wrap gap-1">
                                  {contact.tags.map(tag => (
                                    <span key={tag} className="px-1.5 py-0.5 bg-orange-50 text-orange-600 rounded text-[10px] font-medium border border-orange-100">
                                      {tag}
                                    </span>
                                  ))}
                                </div>
                              </div>
                            ) : (
                              <span className="text-zinc-400 italic text-xs">No contact info</span>
                            )}
                          </td>
                          <td className="px-6 py-4 text-sm text-zinc-600">{customer.lastContactDate}</td>
                          <td className="px-6 py-4 text-sm text-zinc-600">{customer.frequencyPerMonth.toFixed(1)}/mo</td>
                          <td className="px-6 py-4 text-sm text-zinc-600">
                            <div className="flex flex-col gap-3">
                              {Array.from(customer.salesmen as Set<string>).map((s: string) => {
                                const sContact = getContact(s);
                                return (
                                  <div key={s} className="flex flex-col gap-1.5">
                                    <div className="flex items-center gap-2">
                                      <span className="font-mono text-xs text-zinc-900">{s}</span>
                                      <button 
                                        onClick={() => setEditingContact(sContact || { phoneNumber: s, tags: [] })}
                                        className="p-1 hover:bg-zinc-100 rounded text-zinc-400 hover:text-zinc-600 transition-colors"
                                      >
                                        <Edit2 className="w-3 h-3" />
                                      </button>
                                    </div>
                                    {sContact && (
                                      <div className="space-y-1">
                                        {sContact.name && <p className="text-xs font-medium text-zinc-700">{sContact.name}</p>}
                                        {sContact.tags.length > 0 && (
                                          <div className="flex flex-wrap gap-1">
                                            {sContact.tags.map(tag => (
                                              <span key={tag} className="px-1.5 py-0.5 bg-blue-50 text-blue-600 rounded text-[10px] font-medium border border-blue-100">
                                                {tag}
                                              </span>
                                            ))}
                                          </div>
                                        )}
                                      </div>
                                    )}
                                  </div>
                                );
                              })}
                            </div>
                          </td>
                        </tr>
                      );
                    })}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      ) : (
        <>
          {/* Recommendations & Top Performers */}
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
            {/* Recommendations */}
            <div className="lg:col-span-2 bg-white p-6 rounded-2xl border border-zinc-200 shadow-sm">
              <div className="flex items-center gap-2 mb-6">
                <Lightbulb className="w-5 h-5 text-orange-500" />
                <h3 className="text-lg font-semibold text-zinc-900">Actionable Insights</h3>
              </div>
              <div className="space-y-3">
                {analytics.recommendations.slice(0, 4).map((rec, i) => (
                  <div key={i} className="flex items-start gap-3 p-3 bg-zinc-50 rounded-xl border border-zinc-100">
                    <div className="mt-1 w-1.5 h-1.5 rounded-full bg-orange-500 flex-shrink-0" />
                    <p className="text-sm text-zinc-700 leading-relaxed">{rec}</p>
                  </div>
                ))}
                {analytics.recommendations.length === 0 && (
                  <p className="text-sm text-zinc-500 italic">No recommendations available yet. Upload more reports to see insights.</p>
                )}
              </div>
            </div>

            {/* Top Salesmen Ranking */}
            <div className="bg-white p-6 rounded-2xl border border-zinc-200 shadow-sm">
              <div className="flex items-center gap-2 mb-6">
                <Award className="w-5 h-5 text-emerald-500" />
                <h3 className="text-lg font-semibold text-zinc-900">Top Salesmen</h3>
              </div>
              <div className="space-y-4">
                {analytics.topSalesmen.slice(0, 5).map((s, i) => (
                  <div key={s.accountNumber} className="flex items-center justify-between">
                    <div className="flex items-center gap-3">
                      <div className="w-8 h-8 rounded-lg bg-zinc-100 flex items-center justify-center text-xs font-bold text-zinc-500">
                        {i + 1}
                      </div>
                      <div>
                        <p className="text-sm font-bold text-zinc-900">{s.accountNumber}</p>
                        <p className="text-[10px] text-zinc-500 uppercase tracking-wider">{s.uniqueCustomers} Customers</p>
                      </div>
                    </div>
                    <div className="text-right">
                      <p className="text-sm font-bold text-zinc-900">{s.totalCalls}</p>
                      <p className="text-[10px] text-zinc-500 uppercase tracking-wider">Calls</p>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>
          {/* Salesman Specific Detail */}
          {salesmanMetrics && (
            <div className="bg-orange-50 border border-orange-100 rounded-2xl p-6 mb-6">
              <div className="flex items-center justify-between mb-4">
                <div className="flex items-center gap-3">
                  <div className="w-10 h-10 rounded-full bg-orange-100 flex items-center justify-center">
                    <User className="w-5 h-5 text-orange-600" />
                  </div>
                  <div>
                    <h3 className="text-lg font-bold text-zinc-900">Salesman: {salesmanMetrics.accountNumber}</h3>
                    <p className="text-sm text-zinc-600">Performance deep-dive for the selected period.</p>
                  </div>
                </div>
                <div className="flex items-center gap-4">
                  <div className="text-right">
                    <p className="text-xs text-zinc-500 uppercase font-bold">Peak Activity</p>
                    <p className="text-sm font-bold text-orange-700">{salesmanMetrics.peakActivitySlot}</p>
                  </div>
                  <div className="text-right">
                    <p className="text-xs text-zinc-500 uppercase font-bold">Avg Activity</p>
                    <p className="text-sm font-bold text-orange-700">{salesmanMetrics.callsPerDay.toFixed(1)} calls/day</p>
                  </div>
                </div>
              </div>
              <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
                <div className="bg-white/50 p-3 rounded-xl border border-orange-100">
                  <p className="text-[10px] text-zinc-500 uppercase font-bold mb-1">Morning</p>
                  <p className="text-lg font-bold text-zinc-900">{salesmanMetrics.timeSlots.morning} <span className="text-xs font-normal text-zinc-500">calls</span></p>
                </div>
                <div className="bg-white/50 p-3 rounded-xl border border-orange-100">
                  <p className="text-[10px] text-zinc-500 uppercase font-bold mb-1">Afternoon</p>
                  <p className="text-lg font-bold text-zinc-900">{salesmanMetrics.timeSlots.afternoon} <span className="text-xs font-normal text-zinc-500">calls</span></p>
                </div>
                <div className="bg-white/50 p-3 rounded-xl border border-orange-100">
                  <p className="text-[10px] text-zinc-500 uppercase font-bold mb-1">Evening</p>
                  <p className="text-lg font-bold text-zinc-900">{salesmanMetrics.timeSlots.evening} <span className="text-xs font-normal text-zinc-500">calls</span></p>
                </div>
                <div className="bg-white/50 p-3 rounded-xl border border-orange-100">
                  <p className="text-[10px] text-zinc-500 uppercase font-bold mb-1">Unique Customers</p>
                  <p className="text-lg font-bold text-zinc-900">{salesmanMetrics.uniqueCustomers}</p>
                </div>
              </div>
            </div>
          )}

          {/* Stats Grid */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <StatCard icon={<PhoneCall className="text-orange-600" />} label="Total Calls" value={stats.totalCalls} />
            <StatCard icon={<Clock className="text-blue-600" />} label="Total Duration" value={stats.totalDuration} />
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
            {/* Salesman Performance */}
            <div className="bg-white p-6 rounded-2xl border border-zinc-200 shadow-sm">
              <div className="flex items-center justify-between mb-6">
                <h3 className="text-lg font-semibold text-zinc-900 flex items-center gap-2">
                  <TrendingUp className="w-5 h-5 text-orange-500" />
                  Salesman Call Volume
                </h3>
              </div>
              <div className="h-[300px]">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={stats.salesmanChart}>
                    <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#f0f0f0" />
                    <XAxis dataKey="name" fontSize={12} tickLine={false} axisLine={false} />
                    <YAxis fontSize={12} tickLine={false} axisLine={false} />
                    <Tooltip 
                      contentStyle={{ borderRadius: '12px', border: 'none', boxShadow: '0 10px 15px -3px rgb(0 0 0 / 0.1)' }}
                    />
                    <Bar dataKey="calls" fill="#f97316" radius={[4, 4, 0, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </div>

            {/* Call Type Distribution */}
            <div className="bg-white p-6 rounded-2xl border border-zinc-200 shadow-sm">
              <h3 className="text-lg font-semibold text-zinc-900 mb-6">Call Type Distribution</h3>
              <div className="h-[300px]">
                <ResponsiveContainer width="100%" height="100%">
                  <PieChart>
                    <Pie
                      data={stats.callTypeChart}
                      cx="50%"
                      cy="50%"
                      innerRadius={60}
                      outerRadius={80}
                      paddingAngle={5}
                      dataKey="value"
                    >
                      {stats.callTypeChart.map((entry, index) => (
                        <Cell key={`cell-${index}`} fill={COLORS[index % COLORS.length]} />
                      ))}
                    </Pie>
                    <Tooltip />
                    <Legend verticalAlign="bottom" height={36}/>
                  </PieChart>
                </ResponsiveContainer>
              </div>
            </div>
          </div>

          {/* Call Trend */}
          <div className="bg-white p-6 rounded-2xl border border-zinc-200 shadow-sm">
            <h3 className="text-lg font-semibold text-zinc-900 mb-6">Daily Call Trend</h3>
            <div className="h-[300px]">
              <ResponsiveContainer width="100%" height="100%">
                <LineChart data={stats.trendChart}>
                  <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#f0f0f0" />
                  <XAxis dataKey="date" fontSize={12} tickLine={false} axisLine={false} />
                  <YAxis fontSize={12} tickLine={false} axisLine={false} />
                  <Tooltip />
                  <Line type="monotone" dataKey="calls" stroke="#f97316" strokeWidth={3} dot={{ r: 4, fill: '#f97316' }} />
                </LineChart>
              </ResponsiveContainer>
            </div>
          </div>

          {/* Salesman Comparison */}
          <div className="bg-white p-6 rounded-2xl border border-zinc-200 shadow-sm">
            <div className="flex items-center justify-between mb-6">
              <div className="flex items-center gap-2">
                <ArrowLeftRight className="w-5 h-5 text-blue-500" />
                <h3 className="text-lg font-semibold text-zinc-900">Salesman Performance Comparison</h3>
              </div>
              <div className="flex gap-2">
                {analytics.topSalesmen.slice(0, 4).map(s => (
                  <button
                    key={s.accountNumber}
                    onClick={() => {
                      if (comparisonSalesmen.includes(s.accountNumber)) {
                        setComparisonSalesmen(prev => prev.filter(id => id !== s.accountNumber));
                      } else if (comparisonSalesmen.length < 3) {
                        setComparisonSalesmen(prev => [...prev, s.accountNumber]);
                      }
                    }}
                    className={cn(
                      "px-3 py-1 rounded-full text-xs font-medium transition-colors",
                      comparisonSalesmen.includes(s.accountNumber)
                        ? "bg-blue-100 text-blue-700 border border-blue-200"
                        : "bg-zinc-100 text-zinc-600 border border-transparent hover:bg-zinc-200"
                    )}
                  >
                    {s.accountNumber}
                  </button>
                ))}
              </div>
            </div>
            
            {comparisonSalesmen.length > 0 ? (
              <div className="h-[300px]">
                <ResponsiveContainer width="100%" height="100%">
                  <LineChart data={comparisonData}>
                    <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#f0f0f0" />
                    <XAxis dataKey="date" fontSize={12} tickLine={false} axisLine={false} />
                    <YAxis fontSize={12} tickLine={false} axisLine={false} />
                    <Tooltip />
                    <Legend />
                    {comparisonSalesmen.map((s, i) => (
                      <Line 
                        key={s} 
                        type="monotone" 
                        dataKey={s} 
                        stroke={COLORS[i % COLORS.length]} 
                        strokeWidth={2} 
                        dot={{ r: 3 }} 
                      />
                    ))}
                  </LineChart>
                </ResponsiveContainer>
              </div>
            ) : (
              <div className="h-[300px] flex items-center justify-center border-2 border-dashed border-zinc-100 rounded-xl">
                <p className="text-sm text-zinc-400">Select salesmen above to compare their performance over time</p>
              </div>
            )}
          </div>

          {/* Detailed Records Table */}
          <div className="bg-white rounded-2xl border border-zinc-200 shadow-sm overflow-hidden">
            <div className="p-6 border-b border-zinc-100 flex items-center justify-between">
              <h3 className="text-lg font-semibold text-zinc-900">Recent Call Records</h3>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="bg-zinc-50 border-y border-zinc-100">
                    <th className="px-6 py-3 text-xs font-semibold text-zinc-500 uppercase tracking-wider">
                      <div className="flex flex-col gap-2">
                        <span>Salesman</span>
                        <div className="flex items-center gap-1 bg-white border border-zinc-200 rounded px-2 py-1 focus-within:border-blue-500 transition-colors">
                          <Search className="w-3 h-3 text-zinc-400" />
                          <input 
                            type="text" 
                            placeholder="Filter..." 
                            className="bg-transparent border-none outline-none text-[10px] w-full font-normal normal-case"
                            value={salesmanFilter}
                            onChange={(e) => setSalesmanFilter(e.target.value)}
                          />
                        </div>
                      </div>
                    </th>
                    <th className="px-6 py-3 text-xs font-semibold text-zinc-500 uppercase tracking-wider">
                      <div className="flex flex-col gap-2">
                        <span>Date/Time</span>
                        <div className="flex items-center gap-1 bg-white border border-zinc-200 rounded px-2 py-1 focus-within:border-blue-500 transition-colors">
                          <Search className="w-3 h-3 text-zinc-400" />
                          <input 
                            type="text" 
                            placeholder="Filter..." 
                            className="bg-transparent border-none outline-none text-[10px] w-full font-normal normal-case"
                            value={dateTimeFilter}
                            onChange={(e) => setDateTimeFilter(e.target.value)}
                          />
                        </div>
                      </div>
                    </th>
                    <th className="px-6 py-3 text-xs font-semibold text-zinc-500 uppercase tracking-wider">
                      <div className="flex flex-col gap-2">
                        <span>To Number</span>
                        <div className="flex items-center gap-1 bg-white border border-zinc-200 rounded px-2 py-1 focus-within:border-blue-500 transition-colors">
                          <Search className="w-3 h-3 text-zinc-400" />
                          <input 
                            type="text" 
                            placeholder="Filter..." 
                            className="bg-transparent border-none outline-none text-[10px] w-full font-normal normal-case"
                            value={toNumberFilter}
                            onChange={(e) => setToNumberFilter(e.target.value)}
                          />
                        </div>
                      </div>
                    </th>
                    <th className="px-6 py-3 text-xs font-semibold text-zinc-500 uppercase tracking-wider align-top">
                      <div className="flex flex-col gap-2">
                        <span>Duration</span>
                        <div className="flex items-center gap-1 bg-white border border-zinc-200 rounded px-2 py-1 focus-within:border-blue-500 transition-colors">
                          <Search className="w-3 h-3 text-zinc-400" />
                          <input 
                            type="text" 
                            placeholder="Filter..." 
                            className="bg-transparent border-none outline-none text-[10px] w-full font-normal normal-case"
                            value={durationFilter}
                            onChange={(e) => setDurationFilter(e.target.value)}
                          />
                        </div>
                      </div>
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-zinc-100">
                  {displayedRecentRecords.slice(0, 50).map((record, i) => {
                    const salesmanContact = getContact(record.accountNumber);
                    const toContact = getContact(record.to);
                    return (
                    <tr 
                      key={i} 
                      className={cn(
                        "hover:bg-zinc-50/50 transition-colors",
                        record.isAnomaly && "bg-red-50/50"
                      )}
                    >
                      <td className="px-6 py-4 text-sm font-medium text-zinc-900">
                        <div className="flex flex-col gap-1">
                          <div className="flex items-center gap-2">
                            {record.isAnomaly && (
                              <TooltipWrapper content={record.anomalyReason || 'Anomaly detected'}>
                                <AlertCircle className="w-4 h-4 text-red-500" />
                              </TooltipWrapper>
                            )}
                            <span className="font-mono">{record.accountNumber}</span>
                            <button 
                              onClick={() => setEditingContact(salesmanContact || { phoneNumber: record.accountNumber, tags: [] })}
                              className="p-1 hover:bg-zinc-100 rounded text-zinc-400 hover:text-zinc-600 transition-colors"
                            >
                              <Edit2 className="w-3 h-3" />
                            </button>
                          </div>
                          {salesmanContact && (
                            <div className="space-y-1">
                              {salesmanContact.name && <p className="text-xs font-medium text-zinc-700">{salesmanContact.name}</p>}
                              {salesmanContact.tags.length > 0 && (
                                <div className="flex flex-wrap gap-1">
                                  {salesmanContact.tags.map(tag => (
                                    <span key={tag} className="px-1.5 py-0.5 bg-blue-50 text-blue-600 rounded text-[10px] font-medium border border-blue-100">
                                      {tag}
                                    </span>
                                  ))}
                                </div>
                              )}
                            </div>
                          )}
                        </div>
                      </td>
                      <td className="px-6 py-4 text-sm text-zinc-600">{record.date} {record.time}</td>
                      <td className="px-6 py-4 text-sm text-zinc-600">
                        <div className="flex flex-col gap-1">
                          <div className="flex items-center gap-2">
                            <span className="font-mono">{record.to}</span>
                            <button 
                              onClick={() => setEditingContact(toContact || { phoneNumber: record.to, tags: [] })}
                              className="p-1 hover:bg-zinc-100 rounded text-zinc-400 hover:text-zinc-600 transition-colors"
                            >
                              <Edit2 className="w-3 h-3" />
                            </button>
                          </div>
                          {toContact && (
                            <div className="space-y-1">
                              {toContact.name && <p className="text-xs font-medium text-zinc-700">{toContact.name}</p>}
                              {toContact.tags.length > 0 && (
                                <div className="flex flex-wrap gap-1">
                                  {toContact.tags.map(tag => (
                                    <span key={tag} className="px-1.5 py-0.5 bg-orange-50 text-orange-600 rounded text-[10px] font-medium border border-orange-100">
                                      {tag}
                                    </span>
                                  ))}
                                </div>
                              )}
                            </div>
                          )}
                        </div>
                      </td>
                      <td className="px-6 py-4 text-sm text-zinc-600">{formatDuration(record.duration)}</td>
                    </tr>
                  )})}
                </tbody>
              </table>
            </div>
          </div>
        </>
      )}

      {/* Contact Edit Modal */}
      {editingContact && (
        <div className="fixed inset-0 z-[60] flex items-center justify-center p-4 bg-black/50 backdrop-blur-sm">
          <div className="bg-white rounded-2xl shadow-2xl border border-zinc-200 w-full max-w-md overflow-hidden">
            <div className="p-6 border-b border-zinc-100 flex items-center justify-between">
              <h3 className="text-lg font-bold text-zinc-900">Manage Contact</h3>
              <button onClick={() => setEditingContact(null)} className="p-1 hover:bg-zinc-100 rounded-lg transition-colors">
                <CloseIcon className="w-5 h-5 text-zinc-400" />
              </button>
            </div>
            <div className="p-6 space-y-4">
              <div>
                <label className="block text-xs font-bold text-zinc-500 uppercase tracking-wider mb-1">Phone Number</label>
                <input 
                  type="text"
                  className="w-full bg-white border border-zinc-200 rounded-lg px-3 py-2 text-sm outline-none focus:ring-2 focus:ring-orange-500 font-mono"
                  placeholder="Enter phone number..."
                  value={editingContact.phoneNumber}
                  onChange={(e) => {
                    const val = e.target.value;
                    const existing = contacts.find(c => c.phoneNumber === val);
                    if (existing) {
                      setEditingContact(existing);
                    } else {
                      setEditingContact({ ...editingContact, phoneNumber: val });
                    }
                  }}
                />
              </div>
              <div>
                <label className="block text-xs font-bold text-zinc-500 uppercase tracking-wider mb-1">Name</label>
                <input 
                  type="text" 
                  className="w-full bg-white border border-zinc-200 rounded-lg px-3 py-2 text-sm outline-none focus:ring-2 focus:ring-orange-500"
                  placeholder="Enter contact name..."
                  value={editingContact.name || ''}
                  onChange={(e) => {
                    const val = e.target.value;
                    const existing = contacts.find(c => c.name?.toLowerCase() === val.toLowerCase());
                    if (existing && !editingContact.phoneNumber) {
                      setEditingContact(existing);
                    } else {
                      setEditingContact({ ...editingContact, name: val });
                    }
                  }}
                />
              </div>
              <div>
                <label className="block text-xs font-bold text-zinc-500 uppercase tracking-wider mb-1">Tags</label>
                <div className="flex flex-wrap gap-2 mb-2">
                  {editingContact.tags.map(tag => (
                    <span key={tag} className="flex items-center gap-1 px-2 py-1 bg-orange-50 text-orange-700 rounded-lg text-xs font-medium border border-orange-100">
                      {tag}
                      <button 
                        onClick={() => setEditingContact({ ...editingContact, tags: editingContact.tags.filter(t => t !== tag) })}
                        className="hover:text-orange-900"
                      >
                        <CloseIcon className="w-3 h-3" />
                      </button>
                    </span>
                  ))}
                </div>
                <div className="flex gap-2">
                  <input 
                    type="text" 
                    className="flex-1 bg-white border border-zinc-200 rounded-lg px-3 py-2 text-sm outline-none focus:ring-2 focus:ring-orange-500"
                    placeholder="Add tag..."
                    value={newTag}
                    onChange={(e) => setNewTag(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter' && newTag.trim()) {
                        if (!editingContact.tags.includes(newTag.trim())) {
                          setEditingContact({ ...editingContact, tags: [...editingContact.tags, newTag.trim()] });
                        }
                        setNewTag('');
                      }
                    }}
                  />
                  <button 
                    onClick={() => {
                      if (newTag.trim() && !editingContact.tags.includes(newTag.trim())) {
                        setEditingContact({ ...editingContact, tags: [...editingContact.tags, newTag.trim()] });
                        setNewTag('');
                      }
                    }}
                    className="p-2 bg-zinc-100 text-zinc-600 rounded-lg hover:bg-zinc-200"
                  >
                    <Plus className="w-5 h-5" />
                  </button>
                </div>
              </div>
              <div>
                <label className="block text-xs font-bold text-zinc-500 uppercase tracking-wider mb-1">Notes</label>
                <textarea 
                  className="w-full bg-white border border-zinc-200 rounded-lg px-3 py-2 text-sm outline-none focus:ring-2 focus:ring-orange-500 h-24 resize-none"
                  placeholder="Add notes about this contact..."
                  value={editingContact.notes || ''}
                  onChange={(e) => setEditingContact({ ...editingContact, notes: e.target.value })}
                />
              </div>
              
              {editingContactAnalytics && (
                <div className="mt-6 pt-6 border-t border-zinc-100">
                  <h4 className="text-sm font-semibold text-zinc-900 mb-3">Interaction History & Engagement</h4>
                  <div className="grid grid-cols-2 gap-4">
                    <div className="bg-zinc-50 p-3 rounded-lg border border-zinc-100">
                      <p className="text-xs text-zinc-500 mb-1">Total Calls</p>
                      <p className="text-lg font-bold text-zinc-900">{editingContactAnalytics.calls}</p>
                    </div>
                    <div className="bg-zinc-50 p-3 rounded-lg border border-zinc-100">
                      <p className="text-xs text-zinc-500 mb-1">Total Duration</p>
                      <p className="text-lg font-bold text-zinc-900">{formatDuration(editingContactAnalytics.duration)}</p>
                    </div>
                    <div className="bg-zinc-50 p-3 rounded-lg border border-zinc-100">
                      <p className="text-xs text-zinc-500 mb-1">Frequency</p>
                      <p className="text-lg font-bold text-zinc-900">{editingContactAnalytics.frequencyPerMonth.toFixed(1)}/mo</p>
                    </div>
                    <div className="bg-zinc-50 p-3 rounded-lg border border-zinc-100">
                      <p className="text-xs text-zinc-500 mb-1">Last Contact</p>
                      <p className="text-sm font-medium text-zinc-900">{editingContactAnalytics.lastContactDate}</p>
                    </div>
                  </div>
                  {editingContactAnalytics.isHighEngagement && (
                    <div className="mt-3 flex items-center gap-2 text-orange-600 bg-orange-50 px-3 py-2 rounded-lg border border-orange-100">
                      <Zap className="w-4 h-4" />
                      <span className="text-sm font-medium">High Engagement Customer</span>
                    </div>
                  )}
                </div>
              )}
            </div>
            <div className="p-4 bg-zinc-50 border-t border-zinc-100 flex justify-end gap-3">
              <button 
                onClick={() => setEditingContact(null)}
                className="px-4 py-2 text-sm font-medium text-zinc-600 hover:text-zinc-900"
              >
                Cancel
              </button>
              <button 
                onClick={handleSaveContact}
                className="flex items-center gap-2 px-6 py-2 bg-orange-600 text-white rounded-lg text-sm font-medium hover:bg-orange-700 transition-colors shadow-sm"
              >
                <Save className="w-4 h-4" />
                Save Contact
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

const StatCard = ({ icon, label, value }: { icon: React.ReactNode, label: string, value: string | number }) => (
  <div className="bg-white p-6 rounded-2xl border border-zinc-200 shadow-sm flex items-center gap-4">
    <div className="w-12 h-12 rounded-xl bg-zinc-50 flex items-center justify-center">
      {icon}
    </div>
    <div>
      <p className="text-sm text-zinc-500 font-medium">{label}</p>
      <p className="text-2xl font-bold text-zinc-900">{value}</p>
    </div>
  </div>
);

const TooltipWrapper = ({ children, content }: { children: React.ReactNode, content: string }) => (
  <div className="group relative flex items-center">
    {children}
    <div className="absolute bottom-full mb-2 left-1/2 -translate-x-1/2 px-2 py-1 bg-zinc-900 text-white text-[10px] rounded opacity-0 group-hover:opacity-100 transition-opacity pointer-events-none whitespace-nowrap z-50">
      {content}
    </div>
  </div>
);
