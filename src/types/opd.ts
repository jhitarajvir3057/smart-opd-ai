export interface OpdVisit {
  visitId: string;
  visitDate: string;
  department: string;
  visitType: 'Appointment' | 'Walk-in' | string;
  appointmentTime: string;
  arrivalTime: string;
  registrationStart: string;
  registrationEnd: string;
  consultationStart: string;
  consultationEnd: string;
  exitTime: string;
  registrationWaitMin: number;
  registrationProcessMin: number;
  consultationWaitMin: number;
  consultationDurationMin: number;
  totalTatMin: number;
  satisfactionScore: number;
  appointmentStatus: string;
}

export interface DepartmentStats {
  department: string;
  visits: number;
  sharePct: number;
  walkInCount: number;
  walkInPct: number;
  avgRegWait: number;
  avgRegProcess: number;
  avgConsultWait: number;
  medianConsultWait: number;
  maxConsultWait: number;
  avgConsultDuration: number;
  avgTotalTat: number;
  avgSatisfaction: number;
  severeWaitCount: number; // Consultation wait >= 30 min
}

export interface HourlyStats {
  hourLabel: string;
  hourNum: number;
  arrivals: number;
  walkInArrivals: number;
  appointmentArrivals: number;
  avgRegWait: number;
  avgConsultWait: number;
  maxConsultWait: number;
  avgTotalTat: number;
  avgSatisfaction: number;
}

export interface DailyStats {
  date: string;
  visits: number;
  avgRegWait: number;
  avgConsultWait: number;
  avgTotalTat: number;
  maxConsultWait: number;
  avgSatisfaction: number;
}

export interface SegmentStats {
  label: string;
  visits: number;
  sharePct: number;
  avgRegWait: number;
  avgRegProcess: number;
  avgConsultWait: number;
  avgConsultDuration: number;
  avgTotalTat: number;
  avgSatisfaction: number;
}

export interface SatisfactionWaitBucket {
  bucket: string;
  visits: number;
  avgSatisfaction: number;
  avgTotalTat: number;
}

export interface BottleneckSummary {
  primaryStage: string;
  primaryStageAvgMin: number;
  primaryStageShareOfWaitPct: number;
  mostCongestedDepartment: string;
  mostCongestedDeptAvgConsultWait: number;
  mostCongestedDeptMaxConsultWait: number;
  mostCongestedDeptVisits: number;
  secondCongestedDepartment: string;
  secondCongestedDeptAvgConsultWait: number;
  peakArrivalWindow: string;
  peakWindowArrivals: number;
  peakWindowAvgConsultWait: number;
  peakWindowAvgRegWait: number;
  worstVisitId: string;
  worstVisitDepartment: string;
  worstVisitDate: string;
  worstVisitConsultWait: number;
  worstVisitTotalTat: number;
  highestRegWaitHour: string;
  highestRegWaitAvg: number;
}

export interface OpdAnalyticsSummary {
  datasetLabel: string;
  totalVisits: number;
  dateRange: { start: string; end: string; days: number };
  avgRegWait: number;
  medianRegWait: number;
  maxRegWait: number;
  avgRegProcess: number;
  avgConsultWait: number;
  medianConsultWait: number;
  maxConsultWait: number;
  avgConsultDuration: number;
  avgPostConsultExitGap: number;
  avgTotalTat: number;
  medianTotalTat: number;
  maxTotalTat: number;
  avgSatisfaction: number;
  waitOver30MinCount: number;
  waitOver30MinPct: number;
  tatOver60MinCount: number;
  tatOver60MinPct: number;
  byDepartment: DepartmentStats[];
  byHour: HourlyStats[];
  byDate: DailyStats[];
  byVisitType: SegmentStats[];
  byAppointmentStatus: SegmentStats[];
  satisfactionByWaitBucket: SatisfactionWaitBucket[];
  bottleneck: BottleneckSummary;
}

export interface ChatMessage {
  id: string;
  role: 'user' | 'assistant';
  content: string;
  timestamp: string;
  testTag?: string;
  isError?: boolean;
}

export interface EvaluationTest {
  id: string;
  code: string;
  title: string;
  category: string;
  question: string;
  expectedOutcome: string;
}
