import React, { useState, useCallback } from 'react';
import { Upload, FileText, X, Loader2 } from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';
import { cn } from '@/src/lib/utils';

interface FileUploaderProps {
  onUpload: (files: File[]) => void;
  isProcessing: boolean;
}

export const FileUploader: React.FC<FileUploaderProps> = ({ onUpload, isProcessing }) => {
  const [isDragging, setIsDragging] = useState(false);
  const [files, setFiles] = useState<{ name: string }[]>([]);
  const [mode, setMode] = useState<'single' | 'bulk'>('bulk');

  const handleFiles = useCallback((fileList: FileList) => {
    let newFiles = Array.from(fileList).filter(f => f.type === 'application/pdf');
    if (newFiles.length === 0) {
      // We'll let the parent handle the error or just show a local message
      return;
    }
    
    if (mode === 'single') {
      newFiles = [newFiles[0]];
      setFiles([{ name: newFiles[0].name }]);
    } else {
      setFiles(prev => [...prev, ...newFiles.map(f => ({ name: f.name }))]);
    }
    
    onUpload(newFiles, true);
  }, [onUpload, mode]);

  const onDrop = (e: React.DragEvent) => {
    e.preventDefault();
    setIsDragging(false);
    if (e.dataTransfer.files) handleFiles(e.dataTransfer.files);
  };

  return (
    <div className="w-full max-w-2xl mx-auto space-y-4">
      <div className="flex justify-center">
        <div className="bg-zinc-100 p-1 rounded-xl flex gap-1">
          <button
            onClick={() => { setMode('single'); setFiles([]); }}
            className={cn(
              "px-4 py-1.5 rounded-lg text-sm font-medium transition-all",
              mode === 'single' ? "bg-white text-zinc-900 shadow-sm" : "text-zinc-500 hover:text-zinc-700"
            )}
          >
            Single Report
          </button>
          <button
            onClick={() => { setMode('bulk'); setFiles([]); }}
            className={cn(
              "px-4 py-1.5 rounded-lg text-sm font-medium transition-all",
              mode === 'bulk' ? "bg-white text-zinc-900 shadow-sm" : "text-zinc-500 hover:text-zinc-700"
            )}
          >
            Bulk Upload
          </button>
        </div>
      </div>

      {/* Removed checkbox to always reset data on upload as requested */}

      <div
        onDragOver={(e) => { e.preventDefault(); setIsDragging(true); }}
        onDragLeave={() => setIsDragging(false)}
        onDrop={onDrop}
        className={cn(
          "relative border-2 border-dashed rounded-2xl p-12 transition-all duration-300 flex flex-col items-center justify-center gap-4 cursor-pointer",
          isDragging ? "border-orange-500 bg-orange-50/50" : "border-zinc-200 hover:border-orange-400 hover:bg-zinc-50/50",
          isProcessing && "pointer-events-none opacity-50"
        )}
        onClick={() => !isProcessing && document.getElementById('file-input')?.click()}
      >
        <input
          id="file-input"
          type="file"
          accept=".pdf"
          multiple={mode === 'bulk'}
          className="hidden"
          onChange={(e) => {
            if (e.target.files) handleFiles(e.target.files);
          }}
        />

        <AnimatePresence mode="wait">
          {isProcessing ? (
            <motion.div
              key="processing"
              initial={{ opacity: 0, scale: 0.9 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.9 }}
              className="flex flex-col items-center gap-4"
            >
              <Loader2 className="w-12 h-12 text-orange-500 animate-spin" />
              <div className="text-center">
                <p className="text-lg font-semibold text-zinc-900">Processing {mode === 'single' ? 'Report' : 'Reports'}...</p>
                <p className="text-sm text-zinc-500">
                  {mode === 'single' ? 'Gemini is analyzing your file' : 'Gemini is analyzing multiple files in parallel'}
                </p>
              </div>
            </motion.div>
          ) : files.length > 0 ? (
            <motion.div
              key="files"
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              className="flex flex-col items-center gap-3 w-full"
            >
              <div className="flex flex-wrap justify-center gap-2 max-h-40 overflow-y-auto p-2">
                {files.map((f, i) => (
                  <div key={i} className="flex items-center gap-2 bg-white border border-zinc-200 px-3 py-1.5 rounded-lg shadow-sm">
                    <FileText className="w-4 h-4 text-orange-500" />
                    <span className="text-xs font-medium text-zinc-700 truncate max-w-[150px]">{f.name}</span>
                  </div>
                ))}
              </div>
              <button
                onClick={(e) => {
                  e.stopPropagation();
                  setFiles([]);
                }}
                className="text-xs text-zinc-400 hover:text-zinc-600 transition-colors underline"
              >
                Clear {mode === 'single' ? 'file' : 'all files'}
              </button>
              <p className="text-sm text-zinc-500 mt-2">
                {mode === 'single' ? 'Click or drop to replace file' : 'Click or drop more files to add'}
              </p>
            </motion.div>
          ) : (
            <motion.div
              key="idle"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              className="flex flex-col items-center gap-4"
            >
              <div className="w-16 h-16 bg-orange-100 rounded-full flex items-center justify-center">
                <Upload className="w-8 h-8 text-orange-600" />
              </div>
              <div className="text-center">
                <p className="text-lg font-semibold text-zinc-900">
                  {mode === 'single' ? 'Upload Single Report' : 'Bulk Upload Reports'}
                </p>
                <p className="text-sm text-zinc-500">
                  {mode === 'single' ? 'Select one PDF billing report' : 'Upload multiple PDF billing reports at once'}
                </p>
              </div>
              <button className="mt-2 px-6 py-2 bg-zinc-900 text-white rounded-full text-sm font-medium hover:bg-zinc-800 transition-colors">
                Select {mode === 'single' ? 'File' : 'Files'}
              </button>
            </motion.div>
          )}
        </AnimatePresence>
      </div>
    </div>
  );
};
