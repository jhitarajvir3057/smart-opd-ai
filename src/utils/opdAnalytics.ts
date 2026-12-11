import type {
  DepartmentStats,
  DailyStats,
  HourlyStats,
  OpdAnalyticsSummary,
  OpdVisit,
  SatisfactionWaitBucket,
  SegmentStats,
} from '../types/opd';

const REQUIRED_HEADERS = [
  'Visit_ID',
  'Visit_Date',
  'Department',
  'Visit_Type',
  'Arrival_Time',
  'Registration_Wait_Min',
  'Registration_Process_Min',
  'Consultation_Wait_Min',
  'Consultation_Duration_Min',
  'Total_TAT_Min',
  'Satisfaction_Score',
];

function round1(n: number): number {
  return Math.round(n * 10) / 10;
}

function round2(n: number): number {
  return Math.round(n * 100) / 100;
}

function mean(values: number[]): number {
  if (values.length === 0) return 0;
  return values.reduce((acc, v) => acc + v, 0) / values.length;
}

function median(values: number[]): number {
  if (values.length === 0) return 0;
  const sorted = [...values].sort((a, b) => a - b);
  const mid = Math.floor(sorted.length / 2);
  return sorted.length % 2 === 0 ? (sorted[mid - 1] + sorted[mid]) / 2 : sorted[mid];
}

function parseTimeToMin(timeStr: string): number | null {
  const match = /^(\d{1,2}):(\d{2})$/.exec(timeStr.trim());
  if (!match) return null;
  return Number(match[1]) * 60 + Number(match[2]);
}

function parseCsvLine(line: string): string[] {
  const result: string[] = [];
  let current = '';
  let inQuotes = false;

  for (let i = 0; i < line.length; i++) {
    const ch = line[i];
    if (ch === '"') {
      if (inQuotes && line[i + 1] === '"') {
        current += '"';
        i++;
      } else {
        inQuotes = !inQuotes;
      }
    } else if (ch === ',' && !inQuotes) {
      result.push(current.trim());
      current = '';
    } else {
      current += ch;
    }
  }
  result.push(current.trim());
  return result;
}

export function parseOpdCsv(csvText: string): { visits: OpdVisit[]; errors: string[] } {
  const errors: string[] = [];
  const rawLines = csvText
    .replace(/^\uFEFF/, '')
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter((l) => l.length > 0);

  if (rawLines.length < 2) {
    return { visits: [], errors: ['CSV file must contain a header row and at least one visit record.'] };
  }

  const headers = parseCsvLine(rawLines[0]);
  const headerIndex = new Map<string, number>();
  headers.forEach((h, idx) => headerIndex.set(h, idx));

  const missingHeaders = REQUIRED_HEADERS.filter((h) => !headerIndex.has(h));
  if (missingHeaders.length > 0) {
    return {
      visits: [],
      errors: [`Missing required CSV columns: ${missingHeaders.join(', ')}`],
    };
  }

  const getField = (cols: string[], name: string): string => {
    const idx = headerIndex.get(name);
    return idx !== undefined && idx < cols.length ? cols[idx] : '';
  };

  const getNum = (cols: string[], name: string): number => {
    const raw = getField(cols, name);
    const val = Number(raw);
    return Number.isFinite(val) ? val : 0;
  };

  const visits: OpdVisit[] = [];

  for (let i = 1; i < rawLines.length; i++) {
    const cols = parseCsvLine(rawLines[i]);
    if (cols.length < 10) {
      errors.push(`Skipped malformed row ${i + 1}`);
      continue;
    }
    const visitId = getField(cols, 'Visit_ID');
    const department = getField(cols, 'Department');
    if (!visitId || !department) {
      errors.push(`Skipped row ${i + 1} missing Visit_ID or Department`);
      continue;
    }

    visits.push({
      visitId,
      visitDate: getField(cols, 'Visit_Date'),
      department,
      visitType: getField(cols, 'Visit_Type') || 'Walk-in',
      appointmentTime: getField(cols, 'Appointment_Time'),
      arrivalTime: getField(cols, 'Arrival_Time'),
      registrationStart: getField(cols, 'Registration_Start'),
      registrationEnd: getField(cols, 'Registration_End'),
      consultationStart: getField(cols, 'Consultation_Start'),
      consultationEnd: getField(cols, 'Consultation_End'),
      exitTime: getField(cols, 'Exit_Time'),
      registrationWaitMin: getNum(cols, 'Registration_Wait_Min'),
      registrationProcessMin: getNum(cols, 'Registration_Process_Min'),
      consultationWaitMin: getNum(cols, 'Consultation_Wait_Min'),
      consultationDurationMin: getNum(cols, 'Consultation_Duration_Min'),
      totalTatMin: getNum(cols, 'Total_TAT_Min'),
      satisfactionScore: getNum(cols, 'Satisfaction_Score'),
      appointmentStatus: getField(cols, 'Appointment_Status') || 'Not applicable',
    });
  }

  return { visits, errors };
}

function buildSegmentStats(groups: Map<string, OpdVisit[]>, totalVisits: number): SegmentStats[] {
  return Array.from(groups.entries())
    .map(([label, rows]) => ({
      label,
      visits: rows.length,
      sharePct: totalVisits > 0 ? round1((rows.length / totalVisits) * 100) : 0,
      avgRegWait: round1(mean(rows.map((r) => r.registrationWaitMin))),
      avgRegProcess: round1(mean(rows.map((r) => r.registrationProcessMin))),
      avgConsultWait: round1(mean(rows.map((r) => r.consultationWaitMin))),
      avgConsultDuration: round1(mean(rows.map((r) => r.consultationDurationMin))),
      avgTotalTat: round1(mean(rows.map((r) => r.totalTatMin))),
      avgSatisfaction: round2(mean(rows.map((r) => r.satisfactionScore))),
    }))
    .sort((a, b) => b.visits - a.visits);
}

export function computeOpdAnalytics(
  visits: OpdVisit[],
  datasetLabel = 'SmartOPD_Synthetic_Visits.csv (Default 500 Visits)'
): OpdAnalyticsSummary {
  const n = visits.length;
  if (n === 0) {
    return {
      datasetLabel,
      totalVisits: 0,
      dateRange: { start: 'N/A', end: 'N/A', days: 0 },
      avgRegWait: 0,
      medianRegWait: 0,
      maxRegWait: 0,
      avgRegProcess: 0,
      avgConsultWait: 0,
      medianConsultWait: 0,
      maxConsultWait: 0,
      avgConsultDuration: 0,
      avgPostConsultExitGap: 0,
      avgTotalTat: 0,
      medianTotalTat: 0,
      maxTotalTat: 0,
      avgSatisfaction: 0,
      waitOver30MinCount: 0,
      waitOver30MinPct: 0,
      tatOver60MinCount: 0,
      tatOver60MinPct: 0,
      byDepartment: [],
      byHour: [],
      byDate: [],
      byVisitType: [],
      byAppointmentStatus: [],
      satisfactionByWaitBucket: [],
      bottleneck: {
        primaryStage: 'No data',
        primaryStageAvgMin: 0,
        primaryStageShareOfWaitPct: 0,
        mostCongestedDepartment: 'N/A',
        mostCongestedDeptAvgConsultWait: 0,
        mostCongestedDeptMaxConsultWait: 0,
        mostCongestedDeptVisits: 0,
        secondCongestedDepartment: 'N/A',
        secondCongestedDeptAvgConsultWait: 0,
        peakArrivalWindow: 'N/A',
        peakWindowArrivals: 0,
        peakWindowAvgConsultWait: 0,
        peakWindowAvgRegWait: 0,
        worstVisitId: 'N/A',
        worstVisitDepartment: 'N/A',
        worstVisitDate: 'N/A',
        worstVisitConsultWait: 0,
        worstVisitTotalTat: 0,
        highestRegWaitHour: 'N/A',
        highestRegWaitAvg: 0,
      },
    };
  }

  const datesSorted = Array.from(new Set(visits.map((v) => v.visitDate).filter(Boolean))).sort();
  const regWaits = visits.map((v) => v.registrationWaitMin);
  const regProcs = visits.map((v) => v.registrationProcessMin);
  const consultWaits = visits.map((v) => v.consultationWaitMin);
  const consultDurs = visits.map((v) => v.consultationDurationMin);
  const tats = visits.map((v) => v.totalTatMin);
  const sats = visits.map((v) => v.satisfactionScore);

  const exitGaps = visits
    .map((v) => {
      const end = parseTimeToMin(v.consultationEnd);
      const exit = parseTimeToMin(v.exitTime);
      return end !== null && exit !== null && exit >= end ? exit - end : null;
    })
    .filter((x): x is number => x !== null);

  const avgRegWait = round1(mean(regWaits));
  const avgRegProcess = round1(mean(regProcs));
  const avgConsultWait = round1(mean(consultWaits));
  const avgConsultDuration = round1(mean(consultDurs));
  const avgTotalTat = round1(mean(tats));
  const avgPostConsultExitGap = round1(mean(exitGaps));

  const waitOver30MinCount = visits.filter((v) => v.consultationWaitMin >= 30).length;
  const tatOver60MinCount = visits.filter((v) => v.totalTatMin >= 60).length;

  // By Department
  const deptMap = new Map<string, OpdVisit[]>();
  for (const v of visits) {
    const arr = deptMap.get(v.department) ?? [];
    arr.push(v);
    deptMap.set(v.department, arr);
  }

  const byDepartment: DepartmentStats[] = Array.from(deptMap.entries())
    .map(([department, rows]) => {
      const cWaits = rows.map((r) => r.consultationWaitMin);
      const walkInCount = rows.filter((r) => r.visitType.toLowerCase() === 'walk-in').length;
      return {
        department,
        visits: rows.length,
        sharePct: round1((rows.length / n) * 100),
        walkInCount,
        walkInPct: round1((walkInCount / rows.length) * 100),
        avgRegWait: round1(mean(rows.map((r) => r.registrationWaitMin))),
        avgRegProcess: round1(mean(rows.map((r) => r.registrationProcessMin))),
        avgConsultWait: round1(mean(cWaits)),
        medianConsultWait: round1(median(cWaits)),
        maxConsultWait: Math.max(...cWaits),
        avgConsultDuration: round1(mean(rows.map((r) => r.consultationDurationMin))),
        avgTotalTat: round1(mean(rows.map((r) => r.totalTatMin))),
        avgSatisfaction: round2(mean(rows.map((r) => r.satisfactionScore))),
        severeWaitCount: rows.filter((r) => r.consultationWaitMin >= 30).length,
      };
    })
    .sort((a, b) => b.avgConsultWait - a.avgConsultWait);

  // By Hour
  const hourMap = new Map<number, OpdVisit[]>();
  for (const v of visits) {
    const mins = parseTimeToMin(v.arrivalTime);
    const hr = mins !== null ? Math.floor(mins / 60) : 9;
    const arr = hourMap.get(hr) ?? [];
    arr.push(v);
    hourMap.set(hr, arr);
  }

  const byHour: HourlyStats[] = Array.from(hourMap.entries())
    .sort((a, b) => a[0] - b[0])
    .map(([hourNum, rows]) => {
      const pad = (h: number) => String(h).padStart(2, '0');
      const walkInArrivals = rows.filter((r) => r.visitType.toLowerCase() === 'walk-in').length;
      return {
        hourLabel: `${pad(hourNum)}:00–${pad(hourNum + 1)}:00`,
        hourNum,
        arrivals: rows.length,
        walkInArrivals,
        appointmentArrivals: rows.length - walkInArrivals,
        avgRegWait: round1(mean(rows.map((r) => r.registrationWaitMin))),
        avgConsultWait: round1(mean(rows.map((r) => r.consultationWaitMin))),
        maxConsultWait: Math.max(...rows.map((r) => r.consultationWaitMin)),
        avgTotalTat: round1(mean(rows.map((r) => r.totalTatMin))),
        avgSatisfaction: round2(mean(rows.map((r) => r.satisfactionScore))),
      };
    });

  // By Date
  const dateMap = new Map<string, OpdVisit[]>();
  for (const v of visits) {
    const arr = dateMap.get(v.visitDate) ?? [];
    arr.push(v);
    dateMap.set(v.visitDate, arr);
  }

  const byDate: DailyStats[] = Array.from(dateMap.entries())
    .sort((a, b) => a[0].localeCompare(b[0]))
    .map(([date, rows]) => ({
      date,
      visits: rows.length,
      avgRegWait: round1(mean(rows.map((r) => r.registrationWaitMin))),
      avgConsultWait: round1(mean(rows.map((r) => r.consultationWaitMin))),
      avgTotalTat: round1(mean(rows.map((r) => r.totalTatMin))),
      maxConsultWait: Math.max(...rows.map((r) => r.consultationWaitMin)),
      avgSatisfaction: round2(mean(rows.map((r) => r.satisfactionScore))),
    }));

  // By Visit Type
  const visitTypeMap = new Map<string, OpdVisit[]>();
  for (const v of visits) {
    const arr = visitTypeMap.get(v.visitType) ?? [];
    arr.push(v);
    visitTypeMap.set(v.visitType, arr);
  }
  const byVisitType = buildSegmentStats(visitTypeMap, n);

  // By Appointment Status
  const statusMap = new Map<string, OpdVisit[]>();
  for (const v of visits) {
    const arr = statusMap.get(v.appointmentStatus) ?? [];
    arr.push(v);
    statusMap.set(v.appointmentStatus, arr);
  }
  const byAppointmentStatus = buildSegmentStats(statusMap, n);

  // Satisfaction by Wait Bucket
  const bucketDefs: { label: string; test: (w: number) => boolean }[] = [
    { label: '0 min (Immediate)', test: (w) => w === 0 },
    { label: '1–15 min', test: (w) => w >= 1 && w <= 15 },
    { label: '16–30 min', test: (w) => w >= 16 && w <= 30 },
    { label: '31–60 min', test: (w) => w >= 31 && w <= 60 },
    { label: '60+ min', test: (w) => w > 60 },
  ];

  const satisfactionByWaitBucket: SatisfactionWaitBucket[] = bucketDefs.map((b) => {
    const rows = visits.filter((v) => b.test(v.consultationWaitMin));
    return {
      bucket: b.label,
      visits: rows.length,
      avgSatisfaction: rows.length > 0 ? round2(mean(rows.map((r) => r.satisfactionScore))) : 0,
      avgTotalTat: rows.length > 0 ? round1(mean(rows.map((r) => r.totalTatMin))) : 0,
    };
  });

  // Bottleneck identification
  const totalWaitMin = avgRegWait + avgConsultWait;
  const primaryStage =
    avgConsultWait >= avgRegWait ? 'Consultation Waiting Time' : 'Registration Waiting Time';
  const primaryStageAvgMin = Math.max(avgConsultWait, avgRegWait);
  const primaryStageShareOfWaitPct =
    totalWaitMin > 0 ? round1((primaryStageAvgMin / totalWaitMin) * 100) : 0;

  const topDept = byDepartment[0];
  const secondDept = byDepartment[1] ?? topDept;

  const peakConsultHour = [...byHour].sort((a, b) => b.avgConsultWait - a.avgConsultWait)[0];
  const peakRegHour = [...byHour].sort((a, b) => b.avgRegWait - a.avgRegWait)[0];

  const worstVisit = [...visits].sort((a, b) => b.consultationWaitMin - a.consultationWaitMin)[0];

  return {
    datasetLabel,
    totalVisits: n,
    dateRange: {
      start: datesSorted[0] ?? 'N/A',
      end: datesSorted[datesSorted.length - 1] ?? 'N/A',
      days: datesSorted.length,
    },
    avgRegWait,
    medianRegWait: round1(median(regWaits)),
    maxRegWait: Math.max(...regWaits),
    avgRegProcess,
    avgConsultWait,
    medianConsultWait: round1(median(consultWaits)),
    maxConsultWait: Math.max(...consultWaits),
    avgConsultDuration,
    avgPostConsultExitGap,
    avgTotalTat,
    medianTotalTat: round1(median(tats)),
    maxTotalTat: Math.max(...tats),
    avgSatisfaction: round2(mean(sats)),
    waitOver30MinCount,
    waitOver30MinPct: round1((waitOver30MinCount / n) * 100),
    tatOver60MinCount,
    tatOver60MinPct: round1((tatOver60MinCount / n) * 100),
    byDepartment,
    byHour,
    byDate,
    byVisitType,
    byAppointmentStatus,
    satisfactionByWaitBucket,
    bottleneck: {
      primaryStage,
      primaryStageAvgMin,
      primaryStageShareOfWaitPct,
      mostCongestedDepartment: topDept.department,
      mostCongestedDeptAvgConsultWait: topDept.avgConsultWait,
      mostCongestedDeptMaxConsultWait: topDept.maxConsultWait,
      mostCongestedDeptVisits: topDept.visits,
      secondCongestedDepartment: secondDept.department,
      secondCongestedDeptAvgConsultWait: secondDept.avgConsultWait,
      peakArrivalWindow: peakConsultHour.hourLabel,
      peakWindowArrivals: peakConsultHour.arrivals,
      peakWindowAvgConsultWait: peakConsultHour.avgConsultWait,
      peakWindowAvgRegWait: peakConsultHour.avgRegWait,
      worstVisitId: worstVisit.visitId,
      worstVisitDepartment: worstVisit.department,
      worstVisitDate: worstVisit.visitDate,
      worstVisitConsultWait: worstVisit.consultationWaitMin,
      worstVisitTotalTat: worstVisit.totalTatMin,
      highestRegWaitHour: peakRegHour.hourLabel,
      highestRegWaitAvg: peakRegHour.avgRegWait,
    },
  };
}

export function serializeAnalyticsForAI(s: OpdAnalyticsSummary): string {
  const deptLines = s.byDepartment
    .map(
      (d) =>
        `  - ${d.department}: ${d.visits} visits (${d.sharePct}% share, ${d.walkInPct}% walk-ins) | Avg Reg Wait: ${d.avgRegWait} min | Avg Reg Process: ${d.avgRegProcess} min | Avg Consult Wait: ${d.avgConsultWait} min (median ${d.medianConsultWait}, max ${d.maxConsultWait}) | Avg Consult Duration: ${d.avgConsultDuration} min | Avg Total TAT: ${d.avgTotalTat} min | Visits >=30m wait: ${d.severeWaitCount} | Avg Satisfaction: ${d.avgSatisfaction}/5`
    )
    .join('\n');

  const hourLines = s.byHour
    .map(
      (h) =>
        `  - ${h.hourLabel}: ${h.arrivals} arrivals (${h.walkInArrivals} walk-in, ${h.appointmentArrivals} appt) | Avg Reg Wait: ${h.avgRegWait} min | Avg Consult Wait: ${h.avgConsultWait} min (max ${h.maxConsultWait}) | Avg TAT: ${h.avgTotalTat} min | Avg Satisfaction: ${h.avgSatisfaction}/5`
    )
    .join('\n');

  const visitTypeLines = s.byVisitType
    .map(
      (vt) =>
        `  - ${vt.label}: ${vt.visits} visits (${vt.sharePct}%) | Avg Reg Wait: ${vt.avgRegWait} min | Avg Consult Wait: ${vt.avgConsultWait} min | Avg TAT: ${vt.avgTotalTat} min | Avg Satisfaction: ${vt.avgSatisfaction}/5`
    )
    .join('\n');

  const statusLines = s.byAppointmentStatus
    .map(
      (st) =>
        `  - ${st.label}: ${st.visits} visits (${st.sharePct}%) | Avg Reg Wait: ${st.avgRegWait} min | Avg Consult Wait: ${st.avgConsultWait} min | Avg TAT: ${st.avgTotalTat} min | Avg Satisfaction: ${st.avgSatisfaction}/5`
    )
    .join('\n');

  const satLines = s.satisfactionByWaitBucket
    .map(
      (b) =>
        `  - Consult Wait ${b.bucket}: ${b.visits} visits | Avg Satisfaction: ${b.avgSatisfaction}/5 | Avg TAT: ${b.avgTotalTat} min`
    )
    .join('\n');

  const dayLines = s.byDate
    .map(
      (d) =>
        `  - ${d.date}: ${d.visits} visits | Avg Reg Wait: ${d.avgRegWait} min | Avg Consult Wait: ${d.avgConsultWait} min (max ${d.maxConsultWait}) | Avg TAT: ${d.avgTotalTat} min | Avg Satisfaction: ${d.avgSatisfaction}/5`
    )
    .join('\n');

  return `=== ACTIVE UPLOADED OPD DATASET ANALYTICS (EXACT COMPUTED FIGURES) ===
Dataset: ${s.datasetLabel}
Total Visits: ${s.totalVisits} across ${s.dateRange.days} operating days (${s.dateRange.start} to ${s.dateRange.end})

Overall Timing & Satisfaction KPIs:
  - Avg Registration Wait: ${s.avgRegWait} min (median: ${s.medianRegWait} min, max: ${s.maxRegWait} min)
  - Avg Registration Process Duration: ${s.avgRegProcess} min
  - Avg Consultation Wait: ${s.avgConsultWait} min (median: ${s.medianConsultWait} min, max: ${s.maxConsultWait} min)
  - Avg Consultation Duration: ${s.avgConsultDuration} min
  - Avg Post-Consultation Exit Gap: ${s.avgPostConsultExitGap} min
  - Avg Total Turnaround Time (TAT): ${s.avgTotalTat} min (median: ${s.medianTotalTat} min, max: ${s.maxTotalTat} min)
  - Avg Patient Satisfaction Score: ${s.avgSatisfaction} / 5.0
  - Visits experiencing >= 30 min Consultation Wait: ${s.waitOver30MinCount} (${s.waitOver30MinPct}%)
  - Visits experiencing >= 60 min Total TAT: ${s.tatOver60MinCount} (${s.tatOver60MinPct}%)

Identified Primary Waiting-Time Bottleneck:
  - Primary Waiting Stage: ${s.bottleneck.primaryStage} (${s.bottleneck.primaryStageAvgMin} min average — ${s.bottleneck.primaryStageShareOfWaitPct}% of all waiting time vs Registration Wait ${s.avgRegWait} min)
  - Most Congested Department: ${s.bottleneck.mostCongestedDepartment} (${s.bottleneck.mostCongestedDeptVisits} visits, avg consultation wait ${s.bottleneck.mostCongestedDeptAvgConsultWait} min, peak ${s.bottleneck.mostCongestedDeptMaxConsultWait} min)
  - Second Most Congested Department: ${s.bottleneck.secondCongestedDepartment} (avg consultation wait ${s.bottleneck.secondCongestedDeptAvgConsultWait} min)
  - Peak Consultation Bottleneck Hour: ${s.bottleneck.peakArrivalWindow} (${s.bottleneck.peakWindowArrivals} arrivals, avg consultation wait ${s.bottleneck.peakWindowAvgConsultWait} min, avg registration wait ${s.bottleneck.peakWindowAvgRegWait} min)
  - Peak Registration Queue Hour: ${s.bottleneck.highestRegWaitHour} (avg registration wait ${s.bottleneck.highestRegWaitAvg} min)
  - Worst Single-Visit Delay: ${s.bottleneck.worstVisitId} in ${s.bottleneck.worstVisitDepartment} on ${s.bottleneck.worstVisitDate} (${s.bottleneck.worstVisitConsultWait} min consultation wait, ${s.bottleneck.worstVisitTotalTat} min Total TAT)

Department Breakdown (Sorted by Highest Avg Consultation Wait):
${deptLines}

Hourly Arrival & Congestion Curve:
${hourLines}

Visit Type Comparison (Walk-in vs Appointment):
${visitTypeLines}

Appointment Punctuality Breakdown:
${statusLines}

Daily Trend:
${dayLines}

Patient Satisfaction vs Consultation Wait Correlation:
${satLines}`;
}

export function extractQueryRelevantContext(visits: OpdVisit[], query: string): string {
  if (visits.length === 0) return '';

  const qLower = query.toLowerCase();
  const sections: string[] = [];

  // 1. Specific Visit IDs referenced in the user's question (e.g., OPD169, opd044)
  const idMatches = Array.from(new Set(query.toUpperCase().match(/\bOPD\d{1,4}\b/g) ?? []));
  if (idMatches.length > 0) {
    const matchedRows = visits.filter((v) => idMatches.includes(v.visitId.toUpperCase()));
    if (matchedRows.length > 0) {
      const lines = matchedRows.map(
        (v) =>
          `  - ${v.visitId} (${v.visitDate}): Dept=${v.department}, Type=${v.visitType}, ApptTime=${v.appointmentTime || 'N/A'}, Arrival=${v.arrivalTime}, Reg=${v.registrationStart}-${v.registrationEnd} (Wait ${v.registrationWaitMin}m, Process ${v.registrationProcessMin}m), Consult=${v.consultationStart}-${v.consultationEnd} (Wait ${v.consultationWaitMin}m, Dur ${v.consultationDurationMin}m), Exit=${v.exitTime}, TotalTAT=${v.totalTatMin}m, Satisfaction=${v.satisfactionScore}/5, ApptStatus=${v.appointmentStatus}`
      );
      sections.push(`Specific Visit Records Matching Query:\n${lines.join('\n')}`);
    } else {
      sections.push(`Specific Visit IDs queried (${idMatches.join(', ')}): Not found in the active dataset.`);
    }
  }

  // 2. Top 10 longest consultation waits (always helpful for outlier/extreme questions)
  const topWaits = [...visits]
    .sort((a, b) => b.consultationWaitMin - a.consultationWaitMin)
    .slice(0, 10)
    .map(
      (v) =>
        `  - ${v.visitId} (${v.visitDate}, ${v.arrivalTime}): ${v.department} (${v.visitType}) | Consult Wait ${v.consultationWaitMin}m | Reg Wait ${v.registrationWaitMin}m | TAT ${v.totalTatMin}m | Satisfaction ${v.satisfactionScore}/5`
    );
  sections.push(`Top 10 Longest Consultation Wait Visits:\n${topWaits.join('\n')}`);

  // 3. Full Date x Department matrix for granular cross-tab questions
  const matrixMap = new Map<string, OpdVisit[]>();
  for (const v of visits) {
    const key = `${v.visitDate} | ${v.department}`;
    const arr = matrixMap.get(key) ?? [];
    arr.push(v);
    matrixMap.set(key, arr);
  }
  const matrixLines = Array.from(matrixMap.entries())
    .sort((a, b) => a[0].localeCompare(b[0]))
    .map(([key, rows]) => {
      const avgCW = round1(mean(rows.map((r) => r.consultationWaitMin)));
      const avgRW = round1(mean(rows.map((r) => r.registrationWaitMin)));
      const avgTat = round1(mean(rows.map((r) => r.totalTatMin)));
      const avgSat = round2(mean(rows.map((r) => r.satisfactionScore)));
      return `  - ${key}: ${rows.length} visits | Avg RegWait ${avgRW}m | Avg ConsultWait ${avgCW}m | Avg TAT ${avgTat}m | Avg Sat ${avgSat}/5`;
    });
  sections.push(`Date × Department Granular Matrix:\n${matrixLines.join('\n')}`);

  // 4. If user mentions a specific department or date, include hourly breakdown for that slice
  const depts = Array.from(new Set(visits.map((v) => v.department)));
  const matchedDept = depts.find((d) => qLower.includes(d.toLowerCase()));
  const dates = Array.from(new Set(visits.map((v) => v.visitDate)));
  const matchedDate = dates.find((d) => qLower.includes(d));

  if (matchedDept || matchedDate) {
    const filtered = visits.filter(
      (v) =>
        (!matchedDept || v.department === matchedDept) &&
        (!matchedDate || v.visitDate === matchedDate)
    );
    if (filtered.length > 0) {
      const sliceSummary = computeOpdAnalytics(
        filtered,
        `Filtered Slice (${matchedDept || 'All Depts'} / ${matchedDate || 'All Dates'})`
      );
      const hrLines = sliceSummary.byHour.map(
        (h) =>
          `  - ${h.hourLabel}: ${h.arrivals} visits | Avg RegWait ${h.avgRegWait}m | Avg ConsultWait ${h.avgConsultWait}m | Avg TAT ${h.avgTotalTat}m`
      );
      sections.push(
        `Detailed Slice Stats for ${matchedDept || 'All Departments'} on ${matchedDate || 'All Dates'} (${filtered.length} visits):\n  Avg RegWait=${sliceSummary.avgRegWait}m, Avg ConsultWait=${sliceSummary.avgConsultWait}m (max ${sliceSummary.maxConsultWait}m), Avg TAT=${sliceSummary.avgTotalTat}m, Avg Satisfaction=${sliceSummary.avgSatisfaction}/5\nHourly Breakdown:\n${hrLines.join('\n')}`
      );
    }
  }

  return `\n=== QUERY-SPECIFIC DATASET LOOKUPS ===\n${sections.join('\n\n')}`;
}

