import React from 'react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  ComposedChart,
  Legend,
  Line,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { ArrowRight, AlertTriangle, Clock, Users, Activity, Star } from 'lucide-react';
import type { OpdAnalyticsSummary } from '../types/opd';

interface OverviewDashboardProps {
  analytics: OpdAnalyticsSummary;
  onRunAiPrompt: (prompt: string, testTag?: string) => void;
  onNavigateTab: (tab: 'overview' | 'assistant' | 'simulator' | 'dataset' | 'kb') => void;
}

function severityLabel(avgConsultWait: number): { text: string; className: string } {
  if (avgConsultWait >= 20) {
    return { text: 'Critical bottleneck', className: 'text-red-700 font-medium' };
  }
  if (avgConsultWait >= 10) {
    return { text: 'Elevated wait', className: 'text-amber-700 font-medium' };
  }
  return { text: 'Nominal flow', className: 'text-emerald-700 font-medium' };
}

export const OverviewDashboard: React.FC<OverviewDashboardProps> = ({
  analytics,
  onRunAiPrompt,
  onNavigateTab,
}) => {
  const { bottleneck } = analytics;

  const deptChartData = analytics.byDepartment.map((d) => ({
    department: d.department,
    'Reg Wait': d.avgRegWait,
    'Reg Process': d.avgRegProcess,
    'Consult Wait': d.avgConsultWait,
    'Consult Duration': d.avgConsultDuration,
  }));

  const hourlyChartData = analytics.byHour.map((h) => ({
    hour: h.hourLabel.split('–')[0],
    fullWindow: h.hourLabel,
    Arrivals: h.arrivals,
    'Avg Consult Wait (min)': h.avgConsultWait,
    'Avg Reg Wait (min)': h.avgRegWait,
  }));

  return (
    <div className="space-y-8">
      {/* KPI Summary Strip */}
      <section aria-label="Key OPD performance metrics">
        <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
          <div className="bg-white border border-slate-200 rounded-lg p-5">
            <div className="flex items-center justify-between text-slate-500 text-xs font-medium">
              <span>Total OPD Visits Analysed</span>
              <Users className="w-4 h-4 text-slate-400" aria-hidden="true" />
            </div>
            <div className="mt-2 text-2xl font-bold font-mono tabular-nums text-slate-900">
              {analytics.totalVisits.toLocaleString()}
            </div>
            <div className="mt-1.5 text-xs text-slate-500 flex items-center gap-1.5">
              <span>{analytics.dateRange.days} days</span>
              <span aria-hidden="true">·</span>
              <span className="font-mono tabular-nums">
                {analytics.dateRange.start} to {analytics.dateRange.end}
              </span>
            </div>
          </div>

          <div className="bg-white border border-slate-200 rounded-lg p-5">
            <div className="flex items-center justify-between text-slate-500 text-xs font-medium">
              <span>Avg Consultation Wait</span>
              <Clock className="w-4 h-4 text-slate-400" aria-hidden="true" />
            </div>
            <div className="mt-2 text-2xl font-bold font-mono tabular-nums text-slate-900">
              {analytics.avgConsultWait.toFixed(1)}{' '}
              <span className="text-sm font-normal text-slate-500">min</span>
            </div>
            <div className="mt-1.5 text-xs text-slate-500 flex items-center gap-1.5">
              <span>Peak {analytics.maxConsultWait} min</span>
              <span aria-hidden="true">·</span>
              <span className="text-red-700 font-medium">
                {analytics.waitOver30MinPct}% wait 30+ min
              </span>
            </div>
          </div>

          <div className="bg-white border border-slate-200 rounded-lg p-5">
            <div className="flex items-center justify-between text-slate-500 text-xs font-medium">
              <span>Avg Registration Queue + Process</span>
              <Activity className="w-4 h-4 text-slate-400" aria-hidden="true" />
            </div>
            <div className="mt-2 text-2xl font-bold font-mono tabular-nums text-slate-900">
              {(analytics.avgRegWait + analytics.avgRegProcess).toFixed(1)}{' '}
              <span className="text-sm font-normal text-slate-500">min</span>
            </div>
            <div className="mt-1.5 text-xs text-slate-500 flex items-center gap-1.5">
              <span>Wait {analytics.avgRegWait.toFixed(1)} min</span>
              <span aria-hidden="true">·</span>
              <span>Process {analytics.avgRegProcess.toFixed(1)} min</span>
            </div>
          </div>

          <div className="bg-white border border-slate-200 rounded-lg p-5">
            <div className="flex items-center justify-between text-slate-500 text-xs font-medium">
              <span>Avg Total TAT &amp; Satisfaction</span>
              <Star className="w-4 h-4 text-slate-400" aria-hidden="true" />
            </div>
            <div className="mt-2 text-2xl font-bold font-mono tabular-nums text-slate-900">
              {analytics.avgTotalTat.toFixed(1)}{' '}
              <span className="text-sm font-normal text-slate-500">min</span>
            </div>
            <div className="mt-1.5 text-xs text-slate-500 flex items-center gap-1.5">
              <span>Satisfaction {analytics.avgSatisfaction.toFixed(2)} / 5.0</span>
              <span aria-hidden="true">·</span>
              <span>{analytics.tatOver60MinCount} visits 60+ min</span>
            </div>
          </div>
        </div>
      </section>

      {/* Primary Bottleneck Summary */}
      <section
        aria-label="Primary operational bottleneck diagnostic"
        className="bg-white border border-slate-200 rounded-lg p-6"
      >
        <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4">
          <div className="space-y-1.5 max-w-3xl">
            <div className="flex items-center gap-2 text-xs font-medium text-red-700">
              <AlertTriangle className="w-4 h-4 shrink-0" aria-hidden="true" />
              <span>Primary Waiting-Time Bottleneck Identified from Active Dataset</span>
            </div>
            <h2 className="text-lg font-semibold text-slate-900">
              {bottleneck.mostCongestedDepartment} Consultation Queue During{' '}
              {bottleneck.peakArrivalWindow}
            </h2>
            <p className="text-sm text-slate-600 leading-relaxed">
              <strong className="font-semibold text-slate-900">{bottleneck.primaryStage}</strong>{' '}
              accounts for{' '}
              <span className="font-mono tabular-nums font-semibold text-slate-900">
                {bottleneck.primaryStageShareOfWaitPct}%
              </span>{' '}
              of total patient waiting time (avg{' '}
              <span className="font-mono tabular-nums">{analytics.avgConsultWait} min</span> vs.
              registration wait{' '}
              <span className="font-mono tabular-nums">{analytics.avgRegWait} min</span>).{' '}
              <strong className="font-semibold text-slate-900">
                {bottleneck.mostCongestedDepartment}
              </strong>{' '}
              averages{' '}
              <span className="font-mono tabular-nums font-semibold text-red-700">
                {bottleneck.mostCongestedDeptAvgConsultWait} min
              </span>{' '}
              consultation wait (peaking at{' '}
              <span className="font-mono tabular-nums">
                {bottleneck.mostCongestedDeptMaxConsultWait} min
              </span>{' '}
              on {bottleneck.worstVisitId}), followed by{' '}
              <strong className="font-semibold text-slate-900">
                {bottleneck.secondCongestedDepartment}
              </strong>{' '}
              (avg{' '}
              <span className="font-mono tabular-nums">
                {bottleneck.secondCongestedDeptAvgConsultWait} min
              </span>
              ). Registration desk congestion peaks during{' '}
              <span className="font-mono tabular-nums">{bottleneck.highestRegWaitHour}</span> (avg{' '}
              <span className="font-mono tabular-nums">{bottleneck.highestRegWaitAvg} min</span>).
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-3 shrink-0">
            <button
              type="button"
              onClick={() =>
                onRunAiPrompt(
                  'Analyse the uploaded OPD dataset, identify the biggest waiting-time bottleneck and suggest three administrative improvements.',
                  'Test 3'
                )
              }
              className="inline-flex items-center gap-2 px-4 py-2.5 text-sm font-medium text-white bg-teal-700 rounded-lg hover:bg-teal-800 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <span>Generate AI Action Plan</span>
              <ArrowRight className="w-4 h-4" aria-hidden="true" />
            </button>
            <button
              type="button"
              onClick={() => onNavigateTab('simulator')}
              className="inline-flex items-center gap-2 px-4 py-2.5 text-sm font-medium text-slate-700 bg-white border border-slate-300 rounded-lg hover:bg-slate-50 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <span>Run What-If Simulator</span>
            </button>
          </div>
        </div>
      </section>

      {/* Primary Charts Grid */}
      <section className="grid grid-cols-1 lg:grid-cols-2 gap-6" aria-label="OPD operational charts">
        {/* Chart 1: Department Stage Breakdown */}
        <div className="bg-white border border-slate-200 rounded-lg p-6">
          <div className="mb-5">
            <h3 className="text-base font-semibold text-slate-900">
              OPD Time Components by Department
            </h3>
            <p className="text-xs text-slate-500 mt-0.5">
              Average minutes spent in Registration Wait, Registration Process, Consultation Wait,
              and Consultation Duration
            </p>
          </div>
          <div className="h-72 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart
                data={deptChartData}
                margin={{ top: 8, right: 12, left: -12, bottom: 8 }}
              >
                <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" vertical={false} />
                <XAxis
                  dataKey="department"
                  tick={{ fill: '#475569', fontSize: 11 }}
                  axisLine={{ stroke: '#cbd5e1' }}
                  tickLine={false}
                />
                <YAxis
                  tick={{ fill: '#475569', fontSize: 11 }}
                  axisLine={false}
                  tickLine={false}
                  unit="m"
                />
                <Tooltip
                  contentStyle={{
                    backgroundColor: '#ffffff',
                    borderColor: '#cbd5e1',
                    borderRadius: '8px',
                    fontSize: '12px',
                  }}
                />
                <Legend wrapperStyle={{ fontSize: '12px', paddingTop: '8px' }} />
                <Bar dataKey="Reg Wait" stackId="a" fill="#f59e0b" />
                <Bar dataKey="Reg Process" stackId="a" fill="#94a3b8" />
                <Bar dataKey="Consult Wait" stackId="a" fill="#dc2626" />
                <Bar dataKey="Consult Duration" stackId="a" fill="#0f766e" radius={[4, 4, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        {/* Chart 2: Hourly Arrival Surge & Wait Time */}
        <div className="bg-white border border-slate-200 rounded-lg p-6">
          <div className="mb-5">
            <h3 className="text-base font-semibold text-slate-900">
              Hourly Patient Arrivals vs. Waiting Time
            </h3>
            <p className="text-xs text-slate-500 mt-0.5">
              Morning arrival surges (09:00–12:00) drive compounding consultation queue delays
            </p>
          </div>
          <div className="h-72 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <ComposedChart
                data={hourlyChartData}
                margin={{ top: 8, right: 12, left: -12, bottom: 8 }}
              >
                <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" vertical={false} />
                <XAxis
                  dataKey="hour"
                  tick={{ fill: '#475569', fontSize: 11 }}
                  axisLine={{ stroke: '#cbd5e1' }}
                  tickLine={false}
                />
                <YAxis
                  yAxisId="left"
                  tick={{ fill: '#475569', fontSize: 11 }}
                  axisLine={false}
                  tickLine={false}
                />
                <YAxis
                  yAxisId="right"
                  orientation="right"
                  tick={{ fill: '#475569', fontSize: 11 }}
                  axisLine={false}
                  tickLine={false}
                  unit="m"
                />
                <Tooltip
                  contentStyle={{
                    backgroundColor: '#ffffff',
                    borderColor: '#cbd5e1',
                    borderRadius: '8px',
                    fontSize: '12px',
                  }}
                />
                <Legend wrapperStyle={{ fontSize: '12px', paddingTop: '8px' }} />
                <Bar
                  yAxisId="left"
                  dataKey="Arrivals"
                  fill="#cbd5e1"
                  radius={[4, 4, 0, 0]}
                  barSize={28}
                />
                <Line
                  yAxisId="right"
                  type="monotone"
                  dataKey="Avg Consult Wait (min)"
                  stroke="#dc2626"
                  strokeWidth={2.5}
                  dot={{ r: 4, fill: '#dc2626' }}
                />
                <Line
                  yAxisId="right"
                  type="monotone"
                  dataKey="Avg Reg Wait (min)"
                  stroke="#0f766e"
                  strokeWidth={2}
                  dot={{ r: 3, fill: '#0f766e' }}
                />
              </ComposedChart>
            </ResponsiveContainer>
          </div>
        </div>
      </section>

      {/* Departmental Breakdown Table */}
      <section className="bg-white border border-slate-200 rounded-lg overflow-hidden">
        <div className="px-6 py-4 border-b border-slate-200 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2">
          <div>
            <h3 className="text-base font-semibold text-slate-900">
              Departmental Queue &amp; Waiting-Time Performance
            </h3>
            <p className="text-xs text-slate-500 mt-0.5">
              Ranked from highest to lowest average consultation waiting time
            </p>
          </div>
          <button
            type="button"
            onClick={() => onNavigateTab('dataset')}
            className="text-xs font-medium text-teal-700 hover:text-teal-800 hover:underline whitespace-nowrap shrink-0 cursor-pointer"
          >
            Inspect all {analytics.totalVisits} raw records
          </button>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-slate-200 bg-slate-50 text-xs font-medium text-slate-600">
                <th className="py-3 px-6">Department</th>
                <th className="py-3 px-4 text-right">Visits</th>
                <th className="py-3 px-4 text-right">Walk-in %</th>
                <th className="py-3 px-4 text-right">Avg Reg Wait</th>
                <th className="py-3 px-4 text-right">Avg Consult Wait</th>
                <th className="py-3 px-4 text-right">Peak Wait</th>
                <th className="py-3 px-4 text-right">Avg TAT</th>
                <th className="py-3 px-4 text-right">Satisfaction</th>
                <th className="py-3 px-6">Operational Status</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 text-sm">
              {analytics.byDepartment.map((dept) => {
                const status = severityLabel(dept.avgConsultWait);
                return (
                  <tr key={dept.department} className="hover:bg-slate-50 transition-colors">
                    <td className="py-3 px-6 font-medium text-slate-900">{dept.department}</td>
                    <td className="py-3 px-4 text-right font-mono tabular-nums text-slate-700">
                      {dept.visits}
                    </td>
                    <td className="py-3 px-4 text-right font-mono tabular-nums text-slate-600">
                      {dept.walkInPct.toFixed(1)}%
                    </td>
                    <td className="py-3 px-4 text-right font-mono tabular-nums text-slate-700">
                      {dept.avgRegWait.toFixed(1)} min
                    </td>
                    <td className="py-3 px-4 text-right font-mono tabular-nums font-semibold text-slate-900">
                      {dept.avgConsultWait.toFixed(1)} min
                    </td>
                    <td className="py-3 px-4 text-right font-mono tabular-nums text-slate-700">
                      {dept.maxConsultWait} min
                    </td>
                    <td className="py-3 px-4 text-right font-mono tabular-nums text-slate-700">
                      {dept.avgTotalTat.toFixed(1)} min
                    </td>
                    <td className="py-3 px-4 text-right font-mono tabular-nums text-slate-700">
                      {dept.avgSatisfaction.toFixed(2)} / 5
                    </td>
                    <td className={`py-3 px-6 text-xs ${status.className}`}>{status.text}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </section>

      {/* Bottom Analytical Pair: Visit Type + Satisfaction Decay */}
      <section className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="bg-white border border-slate-200 rounded-lg overflow-hidden">
          <div className="px-6 py-4 border-b border-slate-200">
            <h3 className="text-base font-semibold text-slate-900">
              Walk-in vs. Appointment Flow Comparison
            </h3>
            <p className="text-xs text-slate-500 mt-0.5">
              Impact of visit modality and appointment arrival punctuality on waiting times
            </p>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50 text-xs font-medium text-slate-600">
                  <th className="py-2.5 px-6">Visit Segment</th>
                  <th className="py-2.5 px-4 text-right">Visits</th>
                  <th className="py-2.5 px-4 text-right">Reg Wait</th>
                  <th className="py-2.5 px-4 text-right">Consult Wait</th>
                  <th className="py-2.5 px-6 text-right">Satisfaction</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-sm">
                {analytics.byVisitType.map((vt) => (
                  <tr key={vt.label} className="hover:bg-slate-50">
                    <td className="py-2.5 px-6 font-medium text-slate-900">
                      {vt.label}{' '}
                      <span className="text-xs text-slate-500 font-normal">({vt.sharePct}%)</span>
                    </td>
                    <td className="py-2.5 px-4 text-right font-mono tabular-nums text-slate-700">
                      {vt.visits}
                    </td>
                    <td className="py-2.5 px-4 text-right font-mono tabular-nums text-slate-700">
                      {vt.avgRegWait.toFixed(1)} min
                    </td>
                    <td className="py-2.5 px-4 text-right font-mono tabular-nums text-slate-900 font-medium">
                      {vt.avgConsultWait.toFixed(1)} min
                    </td>
                    <td className="py-2.5 px-6 text-right font-mono tabular-nums text-slate-700">
                      {vt.avgSatisfaction.toFixed(2)} / 5
                    </td>
                  </tr>
                ))}
                {analytics.byAppointmentStatus
                  .filter((st) => st.label !== 'Not applicable')
                  .map((st) => (
                    <tr key={st.label} className="hover:bg-slate-50 bg-slate-50/40">
                      <td className="py-2.5 px-6 text-slate-700 pl-9">
                        Appt: {st.label}
                      </td>
                      <td className="py-2.5 px-4 text-right font-mono tabular-nums text-slate-600">
                        {st.visits}
                      </td>
                      <td className="py-2.5 px-4 text-right font-mono tabular-nums text-slate-600">
                        {st.avgRegWait.toFixed(1)} min
                      </td>
                      <td className="py-2.5 px-4 text-right font-mono tabular-nums text-slate-700">
                        {st.avgConsultWait.toFixed(1)} min
                      </td>
                      <td className="py-2.5 px-6 text-right font-mono tabular-nums text-slate-600">
                        {st.avgSatisfaction.toFixed(2)} / 5
                      </td>
                    </tr>
                  ))}
              </tbody>
            </table>
          </div>
        </div>

        <div className="bg-white border border-slate-200 rounded-lg overflow-hidden">
          <div className="px-6 py-4 border-b border-slate-200">
            <h3 className="text-base font-semibold text-slate-900">
              Patient Satisfaction Erosion by Wait Duration
            </h3>
            <p className="text-xs text-slate-500 mt-0.5">
              Measured relationship between consultation wait brackets and satisfaction score (1–5)
            </p>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50 text-xs font-medium text-slate-600">
                  <th className="py-2.5 px-6">Consultation Wait Bracket</th>
                  <th className="py-2.5 px-4 text-right">Patients</th>
                  <th className="py-2.5 px-4 text-right">Avg Total TAT</th>
                  <th className="py-2.5 px-6 text-right">Avg Satisfaction</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-sm">
                {analytics.satisfactionByWaitBucket.map((b) => (
                  <tr key={b.bucket} className="hover:bg-slate-50">
                    <td className="py-2.5 px-6 font-medium text-slate-900">{b.bucket}</td>
                    <td className="py-2.5 px-4 text-right font-mono tabular-nums text-slate-700">
                      {b.visits}
                    </td>
                    <td className="py-2.5 px-4 text-right font-mono tabular-nums text-slate-700">
                      {b.avgTotalTat.toFixed(1)} min
                    </td>
                    <td className="py-2.5 px-6 text-right font-mono tabular-nums font-semibold">
                      <span
                        className={
                          b.avgSatisfaction < 3
                            ? 'text-red-700'
                            : b.avgSatisfaction < 4
                              ? 'text-amber-700'
                              : 'text-emerald-700'
                        }
                      >
                        {b.visits > 0 ? `${b.avgSatisfaction.toFixed(2)} / 5.0` : '—'}
                      </span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </section>
    </div>
  );
};
