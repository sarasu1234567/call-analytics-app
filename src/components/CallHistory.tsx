import React, { useState, useMemo } from 'react';
import { CallRecord } from '../types';
import { formatDuration } from '../lib/utils';
import { Phone, Search, ArrowDownLeft, ArrowUpRight, XCircle, Clock } from 'lucide-react';

interface CallHistoryProps {
  records: CallRecord[];
}

export const CallHistory: React.FC<CallHistoryProps> = ({ records }) => {
  const [filter, setFilter] = useState<'All' | 'Incoming' | 'Outgoing' | 'Missed'>('All');
  const [search, setSearch] = useState('');

  const filteredRecords = useMemo(() => {
    return records.filter(r => {
      const matchesFilter = filter === 'All' || r.callType === filter;
      const matchesSearch = r.to.toLowerCase().includes(search.toLowerCase()) || r.accountNumber.toLowerCase().includes(search.toLowerCase());
      return matchesFilter && matchesSearch;
    });
  }, [records, filter, search]);

  const getStatusIcon = (type: string) => {
    switch (type.toLowerCase()) {
      case 'incoming': return <ArrowDownLeft className="w-4 h-4 text-emerald-500" />;
      case 'outgoing': return <ArrowUpRight className="w-4 h-4 text-sky-500" />;
      case 'missed': return <XCircle className="w-4 h-4 text-red-500" />;
      default: return <Phone className="w-4 h-4 text-zinc-400" />;
    }
  };

  return (
    <div className="space-y-6">
      <div className="bg-white p-6 rounded-2xl border border-zinc-200 shadow-sm">
        <h2 className="text-xl font-bold text-zinc-900 mb-6">Call History</h2>
        
        <div className="flex gap-4 mb-6">
          {['All', 'Incoming', 'Outgoing', 'Missed'].map(f => (
            <button
              key={f}
              onClick={() => setFilter(f as any)}
              className={`px-4 py-2 rounded-lg text-sm font-medium transition-colors ${
                filter === f ? 'bg-orange-600 text-white' : 'bg-zinc-100 text-zinc-600 hover:bg-zinc-200'
              }`}
            >
              {f} Calls
            </button>
          ))}
        </div>

        <div className="flex items-center justify-between gap-4 mb-6">
          <div className="relative flex-1">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-5 h-5 text-zinc-400" />
            <input
              type="text"
              placeholder="Search..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="w-full pl-10 pr-4 py-3 bg-zinc-50 border border-zinc-200 rounded-xl outline-none focus:ring-2 focus:ring-orange-500"
            />
          </div>
          <button 
            onClick={() => {
              setFilter('All');
              setSearch('');
            }}
            className="px-4 py-2 text-zinc-500 hover:text-zinc-900 transition-colors text-sm font-medium"
          >
            Reset
          </button>
        </div>

        <div className="space-y-4">
          {filteredRecords.map((r, i) => (
            <div key={i} className="flex items-center justify-between p-4 bg-white border border-zinc-100 rounded-xl hover:bg-zinc-50 transition-colors">
              <div className="flex items-center gap-4">
                <div className="w-10 h-10 rounded-full bg-zinc-100 flex items-center justify-center">
                  {getStatusIcon(r.callType)}
                </div>
                <div>
                  <p className="font-bold text-zinc-900">{r.to}</p>
                  <p className="text-xs text-zinc-500">{r.accountNumber}</p>
                </div>
              </div>
              <div className="flex items-center gap-6">
                <div className="flex items-center gap-2 text-zinc-500">
                  <Clock className="w-4 h-4" />
                  <span className="text-sm font-medium">{formatDuration(r.duration)}</span>
                </div>
                <div className="text-right">
                  <p className="text-sm font-bold text-zinc-900">{r.time}</p>
                  <p className="text-xs text-zinc-500">{r.date}</p>
                </div>
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
};
