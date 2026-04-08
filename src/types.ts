export interface CallRecord {
  accountNumber: string;
  date: string; // YYYY-MM-DD
  time: string; // HH:MM:SS
  to: string; // Standardized
  duration: number; // Seconds
  amount: number; // AED
  callType: string;
  billingPeriod: string;
  isAnomaly?: boolean;
  anomalyReason?: string;
  batchId?: string;
}

export interface UploadBatch {
  id: string;
  timestamp: number;
  fileName: string;
  recordCount: number;
  accountNumber: string;
  billingPeriod: string;
}

export interface Contact {
  phoneNumber: string;
  name?: string;
  tags: string[];
  notes?: string;
  lastUpdated?: number;
}
