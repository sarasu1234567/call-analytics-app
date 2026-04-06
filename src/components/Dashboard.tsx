import React, { useMemo } from 'react';
import { 
  BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, 
  LineChart, Line, PieChart, Pie, Cell, Legend 
} from 'recharts';
import { CallRecord } from '@/src/types';
import { computeAnalytics, GlobalAnalytics, SalesmanMetrics, CustomerMetrics } from '@/src/services/analyticsService';
import { formatDuration, downloadCSV, cn } from '@/src/lib/utils';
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
  ArrowLeftRight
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
  setCallTypeFilter
}) => {
  const [comparisonSalesmen, setComparisonSalesmen] = React.useState<string[]>([]);

  const uniqueCallTypes = useMemo(() => {
    return Array.from(new Set(records.map(r => r.callType))).filter(Boolean);
  }, [records]);

  const filteredRecords = useMemo(() => {
    let result = records;
    if (globalFilter) {
      result = result.filter(r => 
        r.accountNumber.toLowerCase().includes(globalFilter.toLowerCase()) ||
        r.to.toLowerCase().includes(globalFilter.toLowerCase())
      );
    }
    if (showAnomaliesOnly) {
      result = result.filter(r => r.isAnomaly);
    }
    if (dateRange.start) {
      result = result.filter(r => r.date >= dateRange.start);
    }
    if (dateRange.end) {
      result = result.filter(r => r.date <= dateRange.end);
    }
    if (callTypeFilter) {
      result = result.filter(r => r.callType === callTypeFilter);
    }
    return result;
  }, [records, globalFilter, showAnomaliesOnly, dateRange, callTypeFilter]);

  const analytics = useMemo(() => {
    const hasFilters = globalFilter || showAnomaliesOnly || dateRange.start || dateRange.end || callTypeFilter;
    if (backendAnalytics && !hasFilters) return backendAnalytics;
    return computeAnalytics(filteredRecords);
  }, [filteredRecords, backendAnalytics, globalFilter, showAnomaliesOnly, dateRange, callTypeFilter]);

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
      trendChart: Object.values(trendData).sort((a: any, b: any) => new Date(a.date).getTime() - new Date(b.date).getTime())
    };
  }, [filteredRecords]);

  const comparisonData = useMemo(() => {
    if (comparisonSalesmen.length === 0) return [];
    
    const dates = Array.from(new Set(records.map(r => r.date))).sort();
    return dates.map(date => {
      const entry: any = { date };
      comparisonSalesmen.forEach(s => {
        entry[s] = records.filter(r => r.date === date && r.accountNumber === s).length;
      });
      return entry;
    });
  }, [records, comparisonSalesmen]);

  const handleExport = () => {
    downloadCSV(filteredRecords, `call_analytics_export_${new Date().toISOString().split('T')[0]}.csv`);
  };

  const filterBar = (
    <div className="flex flex-wrap items-center gap-4 bg-white p-4 rounded-2xl border border-zinc-200 shadow-sm">
      <div className="flex-1 flex items-center gap-4 min-w-[200px]">
        <Users className="w-5 h-5 text-zinc-400" />
        <input 
          type="text" 
          placeholder={view === 'customers' ? "Search by Customer Number..." : "Filter by Salesman Account..."} 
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
                    <th className="px-6 py-3 text-xs font-semibold text-zinc-500 uppercase tracking-wider">Customer Number</th>
                    <th className="px-6 py-3 text-xs font-semibold text-zinc-500 uppercase tracking-wider">Score</th>
                    <th className="px-6 py-3 text-xs font-semibold text-zinc-500 uppercase tracking-wider">Last Contact</th>
                    <th className="px-6 py-3 text-xs font-semibold text-zinc-500 uppercase tracking-wider">Frequency</th>
                    <th className="px-6 py-3 text-xs font-semibold text-zinc-500 uppercase tracking-wider">Salesman Phone Number</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-zinc-100">
                  {analytics.topCustomers
                    .slice(0, 50).map((customer, i) => (
                    <tr key={i} className="hover:bg-zinc-50/50 transition-colors">
                      <td className="px-6 py-4 text-sm font-mono text-zinc-900">{customer.to}</td>
                      <td className="px-6 py-4 text-sm">
                        <div className="flex items-center gap-2">
                          <div className="w-12 h-1.5 bg-zinc-100 rounded-full overflow-hidden">
                            <div 
                              className={cn(
                                "h-full rounded-full",
                                customer.relationshipScore > 70 ? "bg-emerald-500" : 
                                customer.relationshipScore > 40 ? "bg-orange-500" : "bg-red-500"
                              )}
                              style={{ width: `${customer.relationshipScore}%` }}
                            />
                          </div>
                          <span className="text-xs font-medium text-zinc-600">{customer.relationshipScore}</span>
                        </div>
                      </td>
                      <td className="px-6 py-4 text-sm text-zinc-600">{customer.lastContactDate}</td>
                      <td className="px-6 py-4 text-sm text-zinc-600">{customer.frequencyPerMonth.toFixed(1)}/mo</td>
                      <td className="px-6 py-4 text-sm text-zinc-600">
                        <div className="flex flex-wrap gap-1">
                          {Array.from(customer.salesmen).map(s => (
                            <span key={s} className="px-2 py-0.5 bg-zinc-100 rounded text-[10px] font-medium text-zinc-600">
                              {s}
                            </span>
                          ))}
                        </div>
                      </td>
                    </tr>
                  ))}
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
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
            <StatCard icon={<PhoneCall className="text-orange-600" />} label="Total Calls" value={stats.totalCalls} />
            <StatCard icon={<Clock className="text-blue-600" />} label="Total Duration" value={stats.totalDuration} />
            <StatCard icon={<DollarSign className="text-emerald-600" />} label="Total Cost (AED)" value={stats.totalAmount} />
            <StatCard 
              icon={<AlertCircle className={cn("w-6 h-6", stats.anomaliesCount > 0 ? "text-red-500" : "text-zinc-400")} />} 
              label="Anomalies" 
              value={stats.anomaliesCount} 
            />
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
            <div className="p-6 border-b border-zinc-100">
              <h3 className="text-lg font-semibold text-zinc-900">Recent Call Records</h3>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="bg-zinc-50 border-y border-zinc-100">
                    <th className="px-6 py-3 text-xs font-semibold text-zinc-500 uppercase tracking-wider">Salesman</th>
                    <th className="px-6 py-3 text-xs font-semibold text-zinc-500 uppercase tracking-wider">Date/Time</th>
                    <th className="px-6 py-3 text-xs font-semibold text-zinc-500 uppercase tracking-wider">To Number</th>
                    <th className="px-6 py-3 text-xs font-semibold text-zinc-500 uppercase tracking-wider">Duration</th>
                    <th className="px-6 py-3 text-xs font-semibold text-zinc-500 uppercase tracking-wider">Type</th>
                    <th className="px-6 py-3 text-xs font-semibold text-zinc-500 uppercase tracking-wider text-right">Amount</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-zinc-100">
                  {filteredRecords.slice(0, 50).map((record, i) => (
                    <tr 
                      key={i} 
                      className={cn(
                        "hover:bg-zinc-50/50 transition-colors",
                        record.isAnomaly && "bg-red-50/50"
                      )}
                    >
                      <td className="px-6 py-4 text-sm font-medium text-zinc-900 flex items-center gap-2">
                        {record.isAnomaly && (
                          <TooltipWrapper content={record.anomalyReason || 'Anomaly detected'}>
                            <AlertCircle className="w-4 h-4 text-red-500" />
                          </TooltipWrapper>
                        )}
                        {record.accountNumber}
                      </td>
                      <td className="px-6 py-4 text-sm text-zinc-600">{record.date} {record.time}</td>
                      <td className="px-6 py-4 text-sm text-zinc-600 font-mono">{record.to}</td>
                      <td className="px-6 py-4 text-sm text-zinc-600">{formatDuration(record.duration)}</td>
                      <td className="px-6 py-4 text-sm text-zinc-600">
                        <span className="inline-flex items-center px-2 py-0.5 rounded text-xs font-medium bg-zinc-100 text-zinc-800">
                          {record.callType}
                        </span>
                      </td>
                      <td className="px-6 py-4 text-sm text-zinc-900 text-right font-medium">{record.amount.toFixed(2)} AED</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </>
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
