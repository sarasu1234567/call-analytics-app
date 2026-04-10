import React, { useState, useEffect, useMemo } from 'react';
import { FileUploader } from './components/FileUploader';
import { Dashboard } from './components/Dashboard';
import { CallHistory } from './components/CallHistory';
import { CallRecord, UploadBatch, Contact } from './types';
import { GlobalAnalytics, computeAnalytics } from './services/analyticsService';
import { extractDataFromPdf } from './services/geminiService';
import { 
  Phone, 
  BarChart3, 
  LayoutDashboard, 
  ChevronRight, 
  Trash2, 
  User, 
  History, 
  Users, 
  Clock,
  X,
  Menu,
  PhoneCall
} from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';

export default function App() {
  const [records, setRecords] = useState<CallRecord[]>([]);
  const [batches, setBatches] = useState<UploadBatch[]>([]);
  const [contacts, setContacts] = useState<Contact[]>([]);
  const [isProcessing, setIsProcessing] = useState(false);
  const [activeTab, setActiveTab] = useState<'upload' | 'dashboard' | 'history' | 'customers' | 'call-history'>('upload');
  const [user, setUser] = useState<{ name: string, email: string } | null>(null);
  const [selectedBatchId, setSelectedBatchId] = useState<string | null>(null);
  const [isSidebarOpen, setIsSidebarOpen] = useState(false);
  const [confirmDialog, setConfirmDialog] = useState<{ isOpen: boolean, title: string, message: string, onConfirm: () => void } | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  // Global Filter State
  const [dashboardFilter, setDashboardFilter] = useState('');
  const [customerFilter, setCustomerFilter] = useState('');
  const [showAnomaliesOnly, setShowAnomaliesOnly] = useState(false);
  const [dashboardDateRange, setDashboardDateRange] = useState({ start: '', end: '' });
  const [customerDateRange, setCustomerDateRange] = useState({ start: '', end: '' });
  const [dashboardCallType, setDashboardCallType] = useState('');
  const [customerCallType, setCustomerCallType] = useState('');

  // Load data from API on mount
  useEffect(() => {
    const fetchData = async () => {
      try {
        const [recordsRes, batchesRes, contactsRes] = await Promise.all([
          fetch('/api/records'),
          fetch('/api/batches'),
          fetch('/api/contacts')
        ]);
        if (recordsRes.ok) setRecords(await recordsRes.json());
        if (batchesRes.ok) setBatches(await batchesRes.json());
        if (contactsRes.ok) setContacts(await contactsRes.json());
      } catch (e) {
        console.error("Failed to fetch data", e);
      }
    };
    fetchData();
  }, []);

  const filteredRecords = useMemo(() => {
    let result = selectedBatchId 
      ? records.filter(r => (r as any).batchId === selectedBatchId)
      : records;

    return result;
  }, [records, selectedBatchId]);

  const analytics = useMemo(() => computeAnalytics(filteredRecords), [filteredRecords]);

  const handleBulkUpload = async (files: File[]) => {
    setIsProcessing(true);
    setSelectedBatchId(null); // Reset filter on new upload
    try {
      // Always clear previous data before uploading new reports as requested
      await fetch('/api/clear', { method: 'POST' });
      setRecords([]);
      setBatches([]);
      // We don't clear contacts here as they are persistent directory entries

      const results = [];
      for (const file of files) {
        // Extract data using Gemini in frontend
        const extractedData = await extractDataFromPdf(file);
        
        // Send extracted data to backend
        const response = await fetch('/api/upload', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json'
          },
          body: JSON.stringify({
            fileName: file.name,
            data: extractedData
          })
        });

        if (!response.ok) throw new Error(`Failed to save data for ${file.name}`);
        const result = await response.json();
        results.push(result.batch);
      }
      
      // Refresh data from server
      const [recordsRes, batchesRes, contactsRes] = await Promise.all([
        fetch('/api/records'),
        fetch('/api/batches'),
        fetch('/api/contacts')
      ]);
      if (recordsRes.ok) setRecords(await recordsRes.json());
      if (batchesRes.ok) setBatches(await batchesRes.json());
      if (contactsRes.ok) setContacts(await contactsRes.json());

      if (results.length > 0) {
        setActiveTab('dashboard');
      }
    } catch (error) {
      console.error("Upload failed", error);
      setErrorMessage(error instanceof Error ? error.message : "Failed to process some PDFs. Please try again.");
    } finally {
      setIsProcessing(false);
    }
  };

  const deleteBatch = async (batchId: string) => {
    setConfirmDialog({
      isOpen: true,
      title: "Delete Batch",
      message: "Are you sure you want to delete this batch and all its records?",
      onConfirm: async () => {
        try {
          const response = await fetch(`/api/batches/${batchId}`, {
            method: 'DELETE'
          });
          if (response.ok) {
            setBatches(prev => prev.filter(b => b.id !== batchId));
            setRecords(prev => prev.filter(r => (r as any).batchId !== batchId));
          }
        } catch (e) {
          console.error("Failed to delete batch", e);
        }
        setConfirmDialog(null);
      }
    });
  };

  const clearData = async () => {
    setConfirmDialog({
      isOpen: true,
      title: "Clear All Data",
      message: "Are you sure you want to clear all stored records and history?",
      onConfirm: async () => {
        try {
          const response = await fetch('/api/clear', { method: 'POST' });
          if (response.ok) {
            setRecords([]);
            setBatches([]);
            setActiveTab('upload'); // Reset to upload tab
            setSelectedBatchId(null);
          } else {
            console.error("Failed to clear data on server");
          }
        } catch (e) {
          console.error("Failed to clear data", e);
        }
        setConfirmDialog(null);
      }
    });
  };

  const login = () => {
    setUser({ name: "Demo User", email: "demo@example.com" });
  };

  const saveContact = async (contact: Contact) => {
    try {
      const response = await fetch('/api/contacts', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(contact)
      });
      if (response.ok) {
        const contactsRes = await fetch('/api/contacts');
        if (contactsRes.ok) setContacts(await contactsRes.json());
      }
    } catch (e) {
      console.error("Failed to save contact", e);
    }
  };

  const logout = () => {
    setUser(null);
  };

  if (!user) {
    return (
      <div className="min-h-screen bg-zinc-950 flex items-center justify-center p-4">
        <motion.div 
          initial={{ opacity: 0, scale: 0.9 }}
          animate={{ opacity: 1, scale: 1 }}
          className="w-full max-w-md bg-zinc-900 border border-zinc-800 p-8 rounded-3xl shadow-2xl text-center"
        >
          <div className="w-16 h-16 bg-orange-600 rounded-2xl flex items-center justify-center mx-auto mb-6 text-white">
            <Phone className="w-8 h-8" />
          </div>
          <h1 className="text-2xl font-bold text-white mb-2">Call Analytics Pro</h1>
          <p className="text-zinc-400 mb-8">Securely analyze your telecom reports with AI.</p>
          <button 
            onClick={login}
            className="w-full py-3 bg-white text-black font-semibold rounded-xl hover:bg-zinc-200 transition-colors flex items-center justify-center gap-2"
          >
            <User className="w-5 h-5" />
            Sign in to Dashboard
          </button>
        </motion.div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-[#F8F9FA] flex">
      {/* Sidebar */}
      <aside className={`fixed inset-y-0 left-0 z-20 w-64 bg-white border-r border-zinc-200 flex flex-col transform transition-transform duration-300 ease-in-out ${isSidebarOpen ? 'translate-x-0' : '-translate-x-full'} md:translate-x-0`}>
        <div className="p-6 flex items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 bg-orange-600 rounded-xl flex items-center justify-center text-white">
              <Phone className="w-6 h-6" />
            </div>
            <span className="font-bold text-xl tracking-tight text-zinc-900">CallAnalytics</span>
          </div>
          <button onClick={() => setIsSidebarOpen(false)} className="md:hidden p-2 text-zinc-500">
            <X className="w-6 h-6" />
          </button>
        </div>

        <nav className="flex-1 px-4 py-6 space-y-2">
          <NavItem 
            icon={<LayoutDashboard className="w-5 h-5" />} 
            label="Dashboard" 
            active={activeTab === 'dashboard'} 
            onClick={() => { records.length > 0 && setActiveTab('dashboard'); setIsSidebarOpen(false); }}
            disabled={records.length === 0}
          />
          <NavItem 
            icon={<BarChart3 className="w-5 h-5" />} 
            label="Upload Reports" 
            active={activeTab === 'upload'} 
            onClick={() => { setActiveTab('upload'); setIsSidebarOpen(false); }}
          />
          <NavItem 
            icon={<Clock className="w-5 h-5" />} 
            label="Upload History" 
            active={activeTab === 'history'} 
            onClick={() => { batches.length > 0 && setActiveTab('history'); setIsSidebarOpen(false); }}
            disabled={batches.length === 0}
          />
          <NavItem 
            icon={<PhoneCall className="w-5 h-5" />} 
            label="Call History" 
            active={activeTab === 'call-history'} 
            onClick={() => { records.length > 0 && setActiveTab('call-history'); setIsSidebarOpen(false); }}
            disabled={records.length === 0}
          />
          <NavItem 
            icon={<Users className="w-5 h-5" />} 
            label="Customer Directory" 
            active={activeTab === 'customers'} 
            onClick={() => { records.length > 0 && setActiveTab('customers'); setIsSidebarOpen(false); }}
            disabled={records.length === 0}
          />
        </nav>
      </aside>

      {/* Main Content */}
      <main className="flex-1 md:ml-64 p-4 md:p-8">
        {errorMessage && (
          <div className="mb-6 p-4 bg-red-50 border border-red-100 text-red-600 rounded-xl flex items-center justify-between">
            <p className="text-sm font-medium">{errorMessage}</p>
            <button onClick={() => setErrorMessage(null)} className="p-1 hover:bg-red-100 rounded-lg transition-colors">
              <X className="w-4 h-4" />
            </button>
          </div>
        )}
        <header className="flex items-center justify-between mb-8">
          <div className="flex items-center gap-4">
            <button onClick={() => setIsSidebarOpen(true)} className="md:hidden p-2 text-zinc-600">
              <Menu className="w-6 h-6" />
            </button>
            <div>
              <h1 className="text-2xl font-bold text-zinc-900">
                {activeTab === 'upload' ? 'Upload Call Reports' : 'Performance Analytics'}
              </h1>
              <p className="text-zinc-500 hidden md:block">
                {activeTab === 'upload' 
                  ? 'Import multiple telecom PDFs to start analyzing salesman performance.' 
                  : `Analyzing ${filteredRecords.length} unique call records across all reports.`}
              </p>
            </div>
          </div>
          
          <div className="flex items-center gap-3">
            {records.length > 0 && activeTab === 'upload' && (
              <button 
                onClick={() => setActiveTab('dashboard')}
                className="flex items-center gap-2 px-4 py-2 bg-white border border-zinc-200 rounded-lg text-sm font-medium text-zinc-700 hover:bg-zinc-50 transition-colors shadow-sm"
              >
                View Dashboard
                <ChevronRight className="w-4 h-4" />
              </button>
            )}
          </div>
        </header>

        <AnimatePresence mode="wait">
          {activeTab === 'upload' ? (
            <motion.div
              key="upload-view"
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -20 }}
              className="mt-12"
            >
              <FileUploader onUpload={handleBulkUpload} isProcessing={isProcessing} />
              
              {/* Features Grid */}
              <div className="grid grid-cols-1 md:grid-cols-3 gap-8 mt-24 max-w-5xl mx-auto">
                <FeatureCard 
                  title="Bulk Processing" 
                  description="Upload multiple monthly reports at once. The system automatically merges and deduplicates records."
                />
                <FeatureCard 
                  title="Persistent Storage" 
                  description="Your data is saved locally in your browser. Access your analytics even after refreshing the page."
                />
                <FeatureCard 
                  title="Salesman Tracking" 
                  description="Identify performance trends across different billing periods for each salesman account."
                />
              </div>
            </motion.div>
          ) : activeTab === 'dashboard' ? (
            <motion.div
              key="dashboard-view"
              initial={{ opacity: 0, x: 20 }}
              animate={{ opacity: 1, x: 0 }}
              exit={{ opacity: 0, x: -20 }}
            >
              <div className="mb-6 flex items-center justify-between">
                {selectedBatchId && (
                  <div className="flex items-center gap-2 bg-orange-50 text-orange-700 px-3 py-1.5 rounded-lg text-sm font-medium border border-orange-100">
                    <Clock className="w-4 h-4" />
                    Viewing Report: {batches.find(b => b.id === selectedBatchId)?.fileName}
                    <button 
                      onClick={() => deleteBatch(selectedBatchId)}
                      className="ml-2 hover:text-red-600 transition-colors flex items-center gap-1"
                      title="Clear this report's data"
                    >
                      <Trash2 className="w-3 h-3" />
                      Clear Data
                    </button>
                    <button 
                      onClick={() => setSelectedBatchId(null)}
                      className="ml-2 hover:text-orange-900 transition-colors"
                    >
                      <X className="w-4 h-4" />
                    </button>
                  </div>
                )}
              </div>
              <Dashboard 
                records={filteredRecords} 
                analytics={analytics} 
                view="analytics" 
                globalFilter={dashboardFilter}
                setGlobalFilter={setDashboardFilter}
                showAnomaliesOnly={showAnomaliesOnly}
                setShowAnomaliesOnly={setShowAnomaliesOnly}
                dateRange={dashboardDateRange}
                setDateRange={setDashboardDateRange}
                callTypeFilter={dashboardCallType}
                setCallTypeFilter={setDashboardCallType}
                contacts={contacts}
                onSaveContact={saveContact}
              />
            </motion.div>
          ) : activeTab === 'call-history' ? (
            <motion.div
              key="call-history-view"
              initial={{ opacity: 0, x: 20 }}
              animate={{ opacity: 1, x: 0 }}
              exit={{ opacity: 0, x: -20 }}
            >
              <CallHistory records={filteredRecords} contacts={contacts} />
            </motion.div>
          ) : activeTab === 'customers' ? (
            <motion.div
              key="customers-view"
              initial={{ opacity: 0, x: 20 }}
              animate={{ opacity: 1, x: 0 }}
              exit={{ opacity: 0, x: -20 }}
            >
              <div className="mb-6">
                {selectedBatchId && (
                  <div className="inline-flex items-center gap-2 bg-orange-50 text-orange-700 px-3 py-1.5 rounded-lg text-sm font-medium border border-orange-100">
                    <Clock className="w-4 h-4" />
                    Viewing Report: {batches.find(b => b.id === selectedBatchId)?.fileName}
                    <button 
                      onClick={() => deleteBatch(selectedBatchId)}
                      className="ml-2 hover:text-red-600 transition-colors flex items-center gap-1"
                      title="Clear this report's data"
                    >
                      <Trash2 className="w-3 h-3" />
                      Clear Data
                    </button>
                    <button 
                      onClick={() => setSelectedBatchId(null)}
                      className="ml-2 hover:text-orange-900 transition-colors"
                    >
                      <X className="w-4 h-4" />
                    </button>
                  </div>
                )}
              </div>
              <Dashboard 
                records={filteredRecords} 
                analytics={analytics} 
                view="customers" 
                globalFilter={customerFilter}
                setGlobalFilter={setCustomerFilter}
                showAnomaliesOnly={showAnomaliesOnly}
                setShowAnomaliesOnly={setShowAnomaliesOnly}
                dateRange={customerDateRange}
                setDateRange={setCustomerDateRange}
                callTypeFilter={customerCallType}
                setCallTypeFilter={setCustomerCallType}
                contacts={contacts}
                onSaveContact={saveContact}
              />
            </motion.div>
          ) : (
            <motion.div
              key="history-view"
              initial={{ opacity: 0, x: 20 }}
              animate={{ opacity: 1, x: 0 }}
              exit={{ opacity: 0, x: -20 }}
              className="space-y-6"
            >
              <div className="flex items-center justify-between">
                <h2 className="text-xl font-bold text-zinc-900">Upload History</h2>
                <button 
                  onClick={clearData}
                  className="flex items-center gap-2 px-4 py-2 bg-red-50 text-red-600 rounded-lg text-sm font-medium hover:bg-red-100 transition-colors"
                >
                  <Trash2 className="w-4 h-4" />
                  Clear All Data
                </button>
              </div>
              <div className="bg-white rounded-2xl border border-zinc-200 shadow-sm overflow-hidden">
                <table className="w-full text-left border-collapse">
                  <thead>
                    <tr className="bg-zinc-50 border-y border-zinc-100">
                      <th className="px-6 py-3 text-xs font-semibold text-zinc-500 uppercase tracking-wider">Date</th>
                      <th className="px-6 py-3 text-xs font-semibold text-zinc-500 uppercase tracking-wider">File Name</th>
                      <th className="px-6 py-3 text-xs font-semibold text-zinc-500 uppercase tracking-wider">Account</th>
                      <th className="px-6 py-3 text-xs font-semibold text-zinc-500 uppercase tracking-wider">Period</th>
                      <th className="px-6 py-3 text-xs font-semibold text-zinc-500 uppercase tracking-wider text-right">Records</th>
                      <th className="px-6 py-3 text-xs font-semibold text-zinc-500 uppercase tracking-wider text-right">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-zinc-100">
                    {batches.map((batch) => (
                      <tr key={batch.id} className="hover:bg-zinc-50/50 transition-colors">
                        <td className="px-6 py-4 text-sm text-zinc-600">{new Date(batch.timestamp).toLocaleString()}</td>
                        <td className="px-6 py-4 text-sm font-medium text-zinc-900">{batch.fileName}</td>
                        <td className="px-6 py-4 text-sm text-zinc-600">{batch.accountNumber}</td>
                        <td className="px-6 py-4 text-sm text-zinc-600">{batch.billingPeriod}</td>
                        <td className="px-6 py-4 text-sm text-zinc-900 text-right font-medium">{batch.recordCount}</td>
                        <td className="px-6 py-4 text-sm text-right">
                          <div className="flex items-center justify-end gap-2">
                            <button 
                              onClick={() => {
                                setSelectedBatchId(batch.id);
                                setActiveTab('dashboard');
                              }}
                              className="p-2 text-zinc-400 hover:text-orange-600 transition-colors"
                              title="View Dashboard"
                            >
                              <LayoutDashboard className="w-4 h-4" />
                            </button>
                            <button 
                              onClick={() => deleteBatch(batch.id)}
                              className="p-2 text-zinc-400 hover:text-red-500 transition-colors"
                              title="Delete Batch"
                            >
                              <Trash2 className="w-4 h-4" />
                            </button>
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </motion.div>
          )}
        </AnimatePresence>
      </main>

      {/* Confirmation Dialog */}
      <AnimatePresence>
        {confirmDialog?.isOpen && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50 backdrop-blur-sm">
            <motion.div 
              initial={{ opacity: 0, scale: 0.95 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.95 }}
              className="bg-white rounded-2xl shadow-2xl border border-zinc-200 w-full max-w-md overflow-hidden"
            >
              <div className="p-6">
                <h3 className="text-lg font-bold text-zinc-900 mb-2">{confirmDialog.title}</h3>
                <p className="text-zinc-500 text-sm">{confirmDialog.message}</p>
              </div>
              <div className="p-4 bg-zinc-50 border-t border-zinc-100 flex justify-end gap-3">
                <button 
                  onClick={() => setConfirmDialog(null)}
                  className="px-4 py-2 text-sm font-medium text-zinc-600 hover:text-zinc-900 transition-colors"
                >
                  Cancel
                </button>
                <button 
                  onClick={confirmDialog.onConfirm}
                  className="px-4 py-2 bg-red-600 text-white rounded-lg text-sm font-medium hover:bg-red-700 transition-colors shadow-sm"
                >
                  Confirm
                </button>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>
    </div>
  );
}

const NavItem = ({ icon, label, active, onClick, disabled }: { icon: React.ReactNode, label: string, active?: boolean, onClick?: () => void, disabled?: boolean }) => (
  <button
    onClick={onClick}
    disabled={disabled}
    className={`w-full flex items-center gap-3 px-4 py-3 rounded-xl text-sm font-medium transition-all duration-200 ${
      active 
        ? 'bg-orange-600 text-white shadow-lg shadow-orange-200' 
        : disabled 
          ? 'text-zinc-300 cursor-not-allowed'
          : 'text-zinc-600 hover:bg-zinc-100'
    }`}
  >
    {icon}
    {label}
  </button>
);

const FeatureCard = ({ title, description }: { title: string, description: string }) => (
  <div className="p-6 bg-white rounded-2xl border border-zinc-200 shadow-sm">
    <h3 className="font-semibold text-zinc-900 mb-2">{title}</h3>
    <p className="text-sm text-zinc-500 leading-relaxed">{description}</p>
  </div>
);
