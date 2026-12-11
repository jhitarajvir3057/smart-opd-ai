import React, { useState } from 'react';
import { Calculator, Clock, AlertCircle, ArrowRight, RotateCcw } from 'lucide-react';
import type { OpdAnalyticsSummary } from '../types/opd';

interface WaitSimulatorViewProps {
  analytics: OpdAnalyticsSummary;
  onRunAiPrompt: (prompt: string, testTag?: string) => void;
}

export const WaitSimulatorView: React.FC<WaitSimulatorViewProps> = ({
  analytics,
  onRunAiPrompt,
}) => {
  // Queue Wait Estimator state (defaults aligned with Test 2)
  const [patientsAhead, setPatientsAhead] = useState<number>(4);
  const [consultMinutes, setConsultMinutes] = useState<number>(10);
  const [doctorAvailable, setDoctorAvailable] = useState<boolean>(true);
  const [doctorDelayMin, setDoctorDelayMin] = useState<number>(15);

  // What-If Reduction Decision Support state (defaults aligned with Test 4)
  const [baselineWaitMin, setBaselineWaitMin] = useState<number>(12);
  const [reductionPct, setReductionPct] = useState<number>(25);
  const [dailyVolume, setDailyVolume] = useState<number>(
    analytics.dateRange.days > 0
      ? Math.round(analytics.totalVisits / analytics.dateRange.days)
      : 100
  );

  const estimatedBaseWait = patientsAhead * consultMinutes + (doctorAvailable ? 0 : doctorDelayMin);
  const estimatedLowRange = Math.max(0, Math.round(estimatedBaseWait * 0.85));
  const estimatedHighRange = Math.round(estimatedBaseWait * 1.25);

  const timeSavedPerPatient = Math.round(baselineWaitMin * (reductionPct / 100) * 100) / 100;
  const revisedWaitMin = Math.round((baselineWaitMin - timeSavedPerPatient) * 100) / 100;
  const dailyPatientHoursSaved = Math.round(((timeSavedPerPatient * dailyVolume) / 60) * 10) / 10;

  return (
    <div className="space-y-8">
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 items-start">
        {/* Tool 1: Queue Wait Estimator (Operational Efficiency) */}
        <section className="bg-white border border-slate-200 rounded-lg p-6 space-y-6">
          <div className="flex items-start justify-between gap-4">
            <div>
              <div className="flex items-center gap-2 text-xs font-medium text-teal-700">
                <Clock className="w-4 h-4" aria-hidden="true" />
                <span>Operational Efficiency Tool</span>
              </div>
              <h2 className="mt-1 text-lg font-semibold text-slate-900">
                OPD Queue Waiting-Time Estimator
              </h2>
              <p className="text-xs text-slate-500 mt-1">
                Linear queue wait estimation with realistic operational variance bounds.
              </p>
            </div>
            <button
              type="button"
              onClick={() => {
                setPatientsAhead(4);
                setConsultMinutes(10);
                setDoctorAvailable(true);
                setDoctorDelayMin(15);
              }}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-slate-600 border border-slate-200 rounded-md hover:bg-slate-50 whitespace-nowrap shrink-0 cursor-pointer"
            >
              <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Reset Defaults</span>
            </button>
          </div>

          <div className="space-y-4">
            <div>
              <div className="flex items-center justify-between text-sm mb-1.5">
                <label htmlFor="patients-ahead" className="font-medium text-slate-700">
                  Patients Ahead in Queue
                </label>
                <span className="font-mono tabular-nums font-semibold text-slate-900">
                  {patientsAhead} patients
                </span>
              </div>
              <input
                id="patients-ahead"
                type="range"
                min={0}
                max={25}
                value={patientsAhead}
                onChange={(e) => setPatientsAhead(Number(e.target.value))}
                className="w-full accent-teal-700"
              />
            </div>

            <div>
              <div className="flex items-center justify-between text-sm mb-1.5">
                <label htmlFor="consult-min" className="font-medium text-slate-700">
                  Average Consultation Duration
                </label>
                <span className="font-mono tabular-nums font-semibold text-slate-900">
                  {consultMinutes} min / patient
                </span>
              </div>
              <input
                id="consult-min"
                type="range"
                min={5}
                max={25}
                step={0.5}
                value={consultMinutes}
                onChange={(e) => setConsultMinutes(Number(e.target.value))}
                className="w-full accent-teal-700"
              />
              {analytics.byDepartment.length > 0 && (
                <div className="mt-2 flex flex-wrap items-center gap-1.5 text-xs text-slate-500">
                  <span>Load dataset dept avg:</span>
                  {analytics.byDepartment.map((d) => (
                    <button
                      key={d.department}
                      type="button"
                      onClick={() => setConsultMinutes(Math.round(d.avgConsultDuration * 2) / 2)}
                      className="text-teal-700 hover:underline font-medium cursor-pointer"
                    >
                      {d.department} ({d.avgConsultDuration}m)
                    </button>
                  ))}
                </div>
              )}
            </div>

            <div className="pt-1 flex items-center justify-between border-t border-slate-100">
              <span className="text-sm font-medium text-slate-700">Doctor Availability Status</span>
              <div className="flex items-center gap-1 p-1 bg-slate-100 rounded-lg">
                <button
                  type="button"
                  onClick={() => setDoctorAvailable(true)}
                  className={`px-3 py-1 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                    doctorAvailable
                      ? 'bg-white text-slate-900 shadow-sm'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  Available Now
                </button>
                <button
                  type="button"
                  onClick={() => setDoctorAvailable(false)}
                  className={`px-3 py-1 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                    !doctorAvailable
                      ? 'bg-white text-slate-900 shadow-sm'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  Delayed / In Rounds
                </button>
              </div>
            </div>

            {!doctorAvailable && (
              <div>
                <div className="flex items-center justify-between text-sm mb-1.5">
                  <label htmlFor="doctor-delay" className="font-medium text-slate-700">
                    Expected Doctor Resume Delay
                  </label>
                  <span className="font-mono tabular-nums font-semibold text-amber-700">
                    +{doctorDelayMin} min
                  </span>
                </div>
                <input
                  id="doctor-delay"
                  type="range"
                  min={5}
                  max={60}
                  step={5}
                  value={doctorDelayMin}
                  onChange={(e) => setDoctorDelayMin(Number(e.target.value))}
                  className="w-full accent-amber-600"
                />
              </div>
            )}
          </div>

          {/* Calculation Result */}
          <div className="bg-slate-50 border border-slate-200 rounded-lg p-5 space-y-3">
            <div className="flex items-baseline justify-between">
              <span className="text-xs font-medium text-slate-500">Estimated Waiting Time</span>
              <span className="text-xs font-mono tabular-nums text-slate-500">
                {patientsAhead} × {consultMinutes}m
                {!doctorAvailable ? ` + ${doctorDelayMin}m` : ''}
              </span>
            </div>
            <div className="text-3xl font-bold font-mono tabular-nums text-slate-900">
              {estimatedBaseWait} <span className="text-base font-normal text-slate-500">minutes</span>
            </div>
            <div className="text-xs text-slate-600">
              Expected real-world range:{' '}
              <span className="font-mono tabular-nums font-medium text-slate-900">
                {estimatedLowRange} – {estimatedHighRange} minutes
              </span>
            </div>
          </div>

          {/* Mandatory Limitations Notice */}
          <div className="space-y-2 text-xs text-slate-600">
            <div className="flex items-center gap-1.5 font-semibold text-slate-800">
              <AlertCircle className="w-4 h-4 text-amber-600 shrink-0" aria-hidden="true" />
              <span>Limitations of This Estimate</span>
            </div>
            <ul className="list-disc pl-5 space-y-1 leading-relaxed">
              <li>
                Consultation times vary significantly with clinical complexity, diagnostic reviews,
                and follow-up procedures.
              </li>
              <li>
                Clinically urgent triage insertions or emergency calls can pause or reorder routine
                OPD queues.
              </li>
              <li>
                Assumes continuous doctor availability without breaks, inpatient rounds, or
                registration desk delays.
              </li>
            </ul>
          </div>

          <button
            type="button"
            onClick={() =>
              onRunAiPrompt(
                `There are ${patientsAhead} patients ahead of me. Each consultation takes ${consultMinutes} minutes, and the doctor is ${
                  doctorAvailable
                    ? 'currently available'
                    : `delayed by approximately ${doctorDelayMin} minutes`
                }. What is my estimated waiting time?`,
                patientsAhead === 4 && consultMinutes === 10 && doctorAvailable ? 'Test 2' : undefined
              )
            }
            className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 text-sm font-medium text-white bg-teal-700 rounded-lg hover:bg-teal-800 transition-colors cursor-pointer"
          >
            <span>Verify Estimate with SmartOPD AI</span>
            <ArrowRight className="w-4 h-4" aria-hidden="true" />
          </button>
        </section>

        {/* Tool 2: What-If Reduction Decision Support (Mathematical Accuracy) */}
        <section className="bg-white border border-slate-200 rounded-lg p-6 space-y-6">
          <div className="flex items-start justify-between gap-4">
            <div>
              <div className="flex items-center gap-2 text-xs font-medium text-teal-700">
                <Calculator className="w-4 h-4" aria-hidden="true" />
                <span>Mathematical Decision Support</span>
              </div>
              <h2 className="mt-1 text-lg font-semibold text-slate-900">
                Waiting-Time Reduction What-If Model
              </h2>
              <p className="text-xs text-slate-500 mt-1">
                Model hypothetical percentage reductions in average consultation waiting time.
              </p>
            </div>
            <button
              type="button"
              onClick={() => {
                setBaselineWaitMin(12);
                setReductionPct(25);
              }}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-slate-600 border border-slate-200 rounded-md hover:bg-slate-50 whitespace-nowrap shrink-0 cursor-pointer"
            >
              <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Reset Defaults</span>
            </button>
          </div>

          <div className="space-y-4">
            <div>
              <div className="flex items-center justify-between text-sm mb-1.5">
                <label htmlFor="baseline-wait" className="font-medium text-slate-700">
                  Baseline Avg Consultation Wait
                </label>
                <span className="font-mono tabular-nums font-semibold text-slate-900">
                  {baselineWaitMin} min
                </span>
              </div>
              <input
                id="baseline-wait"
                type="number"
                min={1}
                max={120}
                step={0.5}
                value={baselineWaitMin}
                onChange={(e) => setBaselineWaitMin(Math.max(0, Number(e.target.value)))}
                className="w-full px-3 py-2 text-sm font-mono tabular-nums border border-slate-300 rounded-md focus:outline-none focus:ring-2 focus:ring-teal-600"
              />
              <div className="mt-2 flex flex-wrap items-center gap-2 text-xs text-slate-500">
                <span>Quick baseline:</span>
                <button
                  type="button"
                  onClick={() => setBaselineWaitMin(12)}
                  className="text-teal-700 hover:underline font-medium cursor-pointer"
                >
                  12 min baseline
                </button>
                <span aria-hidden="true">·</span>
                <button
                  type="button"
                  onClick={() => setBaselineWaitMin(analytics.avgConsultWait)}
                  className="text-teal-700 hover:underline font-medium cursor-pointer"
                >
                  Dataset Overall ({analytics.avgConsultWait}m)
                </button>
                <span aria-hidden="true">·</span>
                <button
                  type="button"
                  onClick={() =>
                    setBaselineWaitMin(analytics.bottleneck.mostCongestedDeptAvgConsultWait)
                  }
                  className="text-teal-700 hover:underline font-medium cursor-pointer"
                >
                  {analytics.bottleneck.mostCongestedDepartment} (
                  {analytics.bottleneck.mostCongestedDeptAvgConsultWait}m)
                </button>
              </div>
            </div>

            <div>
              <div className="flex items-center justify-between text-sm mb-1.5">
                <label htmlFor="reduction-pct" className="font-medium text-slate-700">
                  Target Hypothetical Reduction
                </label>
                <span className="font-mono tabular-nums font-semibold text-teal-700">
                  {reductionPct}%
                </span>
              </div>
              <input
                id="reduction-pct"
                type="range"
                min={5}
                max={60}
                step={1}
                value={reductionPct}
                onChange={(e) => setReductionPct(Number(e.target.value))}
                className="w-full accent-teal-700"
              />
            </div>

            <div>
              <div className="flex items-center justify-between text-sm mb-1.5">
                <label htmlFor="daily-volume" className="font-medium text-slate-700">
                  Estimated Daily OPD Patient Volume
                </label>
                <span className="font-mono tabular-nums font-semibold text-slate-900">
                  {dailyVolume} visits / day
                </span>
              </div>
              <input
                id="daily-volume"
                type="range"
                min={20}
                max={400}
                step={10}
                value={dailyVolume}
                onChange={(e) => setDailyVolume(Number(e.target.value))}
                className="w-full accent-teal-700"
              />
            </div>
          </div>

          {/* Calculation Output Grid */}
          <div className="grid grid-cols-3 gap-3 bg-slate-50 border border-slate-200 rounded-lg p-5">
            <div>
              <div className="text-xs text-slate-500">Revised Wait Time</div>
              <div className="mt-1 text-2xl font-bold font-mono tabular-nums text-slate-900">
                {revisedWaitMin} <span className="text-xs font-normal text-slate-500">min</span>
              </div>
            </div>
            <div>
              <div className="text-xs text-slate-500">Saved / Patient</div>
              <div className="mt-1 text-2xl font-bold font-mono tabular-nums text-emerald-700">
                {timeSavedPerPatient}{' '}
                <span className="text-xs font-normal text-slate-500">min</span>
              </div>
            </div>
            <div>
              <div className="text-xs text-slate-500">Daily Hours Saved</div>
              <div className="mt-1 text-2xl font-bold font-mono tabular-nums text-teal-700">
                {dailyPatientHoursSaved}{' '}
                <span className="text-xs font-normal text-slate-500">hrs</span>
              </div>
            </div>
          </div>

          {/* Hypothetical Scenario Disclaimer */}
          <div className="space-y-1.5 text-xs text-slate-600">
            <div className="font-semibold text-slate-800">
              Hypothetical Improvement Notice (Planning Estimate Only)
            </div>
            <p className="leading-relaxed">
              Formula:{' '}
              <span className="font-mono tabular-nums text-slate-800">
                {baselineWaitMin} × (1 − {reductionPct / 100}) = {revisedWaitMin} min
              </span>{' '}
              (saving{' '}
              <span className="font-mono tabular-nums text-slate-800">
                {timeSavedPerPatient} min
              </span>{' '}
              per patient). This calculation represents a <strong>hypothetical target</strong> for
              capacity planning and is not a guaranteed operational outcome without supporting
              roster, scheduling, and registration workflow changes.
            </p>
          </div>

          <button
            type="button"
            onClick={() =>
              onRunAiPrompt(
                `If the average consultation waiting time is ${baselineWaitMin} minutes and we reduce it by ${reductionPct}%, what will be the revised waiting time? How much time will each patient save?`,
                baselineWaitMin === 12 && reductionPct === 25 ? 'Test 4' : undefined
              )
            }
            className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 text-sm font-medium text-white bg-teal-700 rounded-lg hover:bg-teal-800 transition-colors cursor-pointer"
          >
            <span>Verify Scenario with SmartOPD AI</span>
            <ArrowRight className="w-4 h-4" aria-hidden="true" />
          </button>
        </section>
      </div>
    </div>
  );
};
