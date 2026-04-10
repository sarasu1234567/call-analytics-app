import { CallRecord } from '../types';
import { parseDate } from '../lib/utils';

export interface SalesmanMetrics {
  accountNumber: string;
  totalCalls: number;
  totalDuration: number;
  averageDuration: number;
  uniqueCustomers: number;
  callsPerDay: Record<string, number>;
  timeSlots: {
    morning: number; // 06:00 - 12:00
    afternoon: number; // 12:00 - 18:00
    evening: number; // 18:00 - 00:00
    night: number; // 00:00 - 06:00
  };
  peakActivitySlot: string;
}

export interface CustomerMetrics {
  to: string;
  totalCalls: number;
  totalDuration: number;
  lastContactDate: string;
  frequencyPerMonth: number;
  relationshipScore: number; // 0-100
  isNeglected: boolean;
  isHighEngagement: boolean;
  salesmen: Set<string>;
}

export interface GlobalAnalytics {
  topSalesmen: SalesmanMetrics[];
  topCustomers: CustomerMetrics[];
  recommendations: string[];
  dailyTrend: { date: string, calls: number, duration: number }[];
}

export function computeAnalytics(records: CallRecord[]): GlobalAnalytics {
  if (records.length === 0) {
    return { topSalesmen: [], topCustomers: [], recommendations: [], dailyTrend: [] };
  }

  const salesmanMap: Record<string, SalesmanMetrics> = {};
  const customerMap: Record<string, CustomerMetrics> = {};
  const dailyTrendMap: Record<string, { calls: number, duration: number }> = {};

  const now = new Date();

  records.forEach(record => {
    // 1. Salesman Analytics
    if (!salesmanMap[record.accountNumber]) {
      salesmanMap[record.accountNumber] = {
        accountNumber: record.accountNumber,
        totalCalls: 0,
        totalDuration: 0,
        averageDuration: 0,
        uniqueCustomers: 0,
        callsPerDay: {},
        timeSlots: { morning: 0, afternoon: 0, evening: 0, night: 0 },
        peakActivitySlot: ''
      };
    }
    const s = salesmanMap[record.accountNumber];
    s.totalCalls++;
    s.totalDuration += record.duration;
    s.callsPerDay[record.date] = (s.callsPerDay[record.date] || 0) + 1;

    // Time slots
    const hour = parseInt(record.time.split(':')[0]);
    if (hour >= 6 && hour < 12) s.timeSlots.morning++;
    else if (hour >= 12 && hour < 18) s.timeSlots.afternoon++;
    else if (hour >= 18 && hour < 24) s.timeSlots.evening++;
    else s.timeSlots.night++;

    // 2. Customer Analytics
    if (!customerMap[record.to]) {
      customerMap[record.to] = {
        to: record.to,
        totalCalls: 0,
        totalDuration: 0,
        lastContactDate: record.date,
        frequencyPerMonth: 0,
        relationshipScore: 0,
        isNeglected: false,
        isHighEngagement: false,
        salesmen: new Set()
      };
    }
    const c = customerMap[record.to];
    c.totalCalls++;
    c.totalDuration += record.duration;
    c.salesmen.add(record.accountNumber);
    if (new Date(record.date) > new Date(c.lastContactDate)) {
      c.lastContactDate = record.date;
    }

    // 3. Daily Trend
    if (!dailyTrendMap[record.date]) {
      dailyTrendMap[record.date] = { calls: 0, duration: 0 };
    }
    dailyTrendMap[record.date].calls++;
    dailyTrendMap[record.date].duration += record.duration;
  });

  // Finalize Salesman Metrics
  const finalizedSalesmen = Object.values(salesmanMap).map(s => {
    s.averageDuration = s.totalDuration / s.totalCalls;
    const customersForSalesman = new Set(records.filter(r => r.accountNumber === s.accountNumber).map(r => r.to));
    s.uniqueCustomers = customersForSalesman.size;
    
    const slots = s.timeSlots;
    const max = Math.max(slots.morning, slots.afternoon, slots.evening, slots.night);
    if (max === slots.morning) s.peakActivitySlot = "06:00 - 12:00";
    else if (max === slots.afternoon) s.peakActivitySlot = "12:00 - 18:00";
    else if (max === slots.evening) s.peakActivitySlot = "18:00 - 00:00";
    else s.peakActivitySlot = "00:00 - 06:00";
    
    return s;
  });

  // Finalize Customer Metrics
  const finalizedCustomers = Object.values(customerMap).map(c => {
    const lastContact = new Date(c.lastContactDate);
    const diffDays = Math.floor((now.getTime() - lastContact.getTime()) / (1000 * 60 * 60 * 24));
    c.isNeglected = diffDays > 14; // Default 14 days
    
    // Frequency (rough estimate based on date range of records)
    const dates = records.map(r => new Date(r.date).getTime());
    const minDate = new Date(Math.min(...dates));
    const maxDate = new Date(Math.max(...dates));
    const monthDiff = Math.max(1, (maxDate.getTime() - minDate.getTime()) / (1000 * 60 * 60 * 24 * 30));
    c.frequencyPerMonth = c.totalCalls / monthDiff;

    // Relationship Score (0-100)
    // Weight: Duration (40%), Frequency (40%), Recency (20%)
    const durationScore = Math.min(40, (c.totalDuration / 3600) * 10); // 1 hour = 10 pts
    const freqScore = Math.min(40, c.frequencyPerMonth * 4); // 10 calls/mo = 40 pts
    const recencyScore = Math.max(0, 20 - diffDays); // 20 days ago = 0 pts
    c.relationshipScore = Math.round(durationScore + freqScore + recencyScore);
    
    c.isHighEngagement = c.relationshipScore > 70;
    
    return c;
  });

  // Recommendations
  const recommendations: string[] = [];
  
  // 1. Neglected High-Value Customers
  finalizedCustomers
    .filter(c => c.isNeglected && c.relationshipScore > 50)
    .slice(0, 3)
    .forEach(c => {
      recommendations.push(`High-value customer ${c.to} is neglected. Last contact was ${c.lastContactDate}. Consider immediate follow-up.`);
    });

  // 2. Salesman Efficiency
  finalizedSalesmen.forEach(s => {
    if (s.averageDuration < 60) {
      recommendations.push(`Salesman ${s.accountNumber} has a very low average call duration (${Math.round(s.averageDuration)}s). Review call quality.`);
    }
    if (s.totalCalls > 50 && s.uniqueCustomers < 10) {
      recommendations.push(`Salesman ${s.accountNumber} is calling the same few customers repeatedly. Encourage prospecting.`);
    }
  });

  // 3. Peak Activity
  const topSalesman = finalizedSalesmen[0];
  if (topSalesman) {
    recommendations.push(`Top performer ${topSalesman.accountNumber} is most active during ${topSalesman.peakActivitySlot}. Sync team schedules for peak coverage.`);
  }

  // 4. General Neglected
  if (recommendations.length < 5) {
    finalizedCustomers
      .filter(c => c.isNeglected && c.relationshipScore <= 50)
      .slice(0, 5 - recommendations.length)
      .forEach(c => {
        recommendations.push(`Customer ${c.to} has not been contacted in over 14 days.`);
      });
  }

  // Daily Trend
  const dailyTrend = Object.entries(dailyTrendMap)
    .map(([date, data]) => ({ date, ...data }))
    .sort((a, b) => parseDate(a.date) - parseDate(b.date));

  return {
    topSalesmen: finalizedSalesmen.sort((a, b) => b.totalCalls - a.totalCalls),
    topCustomers: finalizedCustomers.sort((a, b) => b.relationshipScore - a.relationshipScore),
    recommendations,
    dailyTrend
  };
}
