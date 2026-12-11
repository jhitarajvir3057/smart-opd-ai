import React from 'react';
import { ShieldCheck, Building2, Clock, FileCheck, ArrowRight } from 'lucide-react';
import { APPROVED_HOSPITAL_KB } from '../data/hospitalKnowledgeBase';

interface KnowledgeBaseViewProps {
  onRunAiPrompt: (prompt: string, testTag?: string) => void;
}

export const KnowledgeBaseView: React.FC<KnowledgeBaseViewProps> = ({ onRunAiPrompt }) => {
  const kb = APPROVED_HOSPITAL_KB;

  return (
    <div className="space-y-6">
      {/* Header Summary Card */}
      <section className="bg-white border border-slate-200 rounded-lg p-6 flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4">
        <div className="space-y-1">
          <div className="flex items-center gap-2 text-xs font-medium text-teal-700">
            <FileCheck className="w-4 h-4" aria-hidden="true" />
            <span>{kb.documentVersion}</span>
          </div>
          <h2 className="text-xl font-bold text-slate-900">{kb.hospitalName}</h2>
          <p className="text-sm text-slate-600">{kb.effectiveScope}</p>
        </div>
        <button
          type="button"
          onClick={() =>
            onRunAiPrompt(
              'What are the OPD timings at Aarogya Multispeciality Hospital, and which departments are available?',
              'Test 1'
            )
          }
          className="inline-flex items-center gap-2 px-4 py-2.5 text-sm font-medium text-white bg-teal-700 rounded-lg hover:bg-teal-800 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
        >
          <span>Ask SmartOPD AI</span>
          <ArrowRight className="w-4 h-4" aria-hidden="true" />
        </button>
      </section>

      {/* Operating Timings */}
      <section className="bg-white border border-slate-200 rounded-lg p-6">
        <div className="flex items-center gap-2 mb-4">
          <Clock className="w-4 h-4 text-teal-700" aria-hidden="true" />
          <h3 className="text-base font-semibold text-slate-900">Approved OPD Timings</h3>
        </div>
        <dl className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-x-8 gap-y-4 text-sm">
          <div>
            <dt className="text-xs text-slate-500">Operating Days</dt>
            <dd className="mt-0.5 font-medium text-slate-900">{kb.opdOperatingDays}</dd>
          </div>
          <div>
            <dt className="text-xs text-slate-500">Registration Desk Hours</dt>
            <dd className="mt-0.5 font-mono tabular-nums font-medium text-slate-900">
              {kb.registrationHours}
            </dd>
          </div>
          <div>
            <dt className="text-xs text-slate-500">OPD Consultation Hours</dt>
            <dd className="mt-0.5 font-mono tabular-nums font-medium text-slate-900">
              {kb.consultationHours}
            </dd>
          </div>
          <div>
            <dt className="text-xs text-slate-500">Routine Walk-in Cut-off</dt>
            <dd className="mt-0.5 font-medium text-slate-900">{kb.lastWalkInRegistration}</dd>
          </div>
          <div>
            <dt className="text-xs text-slate-500">Closed Schedule</dt>
            <dd className="mt-0.5 text-slate-700">{kb.closedSchedule}</dd>
          </div>
          <div>
            <dt className="text-xs text-slate-500">Emergency Services</dt>
            <dd className="mt-0.5 text-slate-700">{kb.emergencyNote}</dd>
          </div>
        </dl>
      </section>

      {/* Available Departments */}
      <section className="bg-white border border-slate-200 rounded-lg overflow-hidden">
        <div className="px-6 py-4 border-b border-slate-200 flex items-center gap-2">
          <Building2 className="w-4 h-4 text-teal-700" aria-hidden="true" />
          <h3 className="text-base font-semibold text-slate-900">
            Approved OPD Departments ({kb.departments.length})
          </h3>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-slate-200 bg-slate-50 text-xs font-medium text-slate-600">
                <th className="py-3 px-6">Department</th>
                <th className="py-3 px-4">Location</th>
                <th className="py-3 px-4">OPD Consultation Hours</th>
                <th className="py-3 px-4">Visit Modes</th>
                <th className="py-3 px-6">Scope</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 text-sm">
              {kb.departments.map((dept) => (
                <tr key={dept.name} className="hover:bg-slate-50">
                  <td className="py-3 px-6 font-medium text-slate-900">{dept.name}</td>
                  <td className="py-3 px-4 text-slate-700">{dept.location}</td>
                  <td className="py-3 px-4 font-mono tabular-nums text-xs text-slate-700">
                    {dept.opdHours}
                  </td>
                  <td className="py-3 px-4 text-slate-600">{dept.visitModes}</td>
                  <td className="py-3 px-6 text-xs text-slate-600">{dept.notes}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      {/* Operational Policies & Responsible AI Boundaries */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <section className="bg-white border border-slate-200 rounded-lg p-6 space-y-4">
          <h3 className="text-base font-semibold text-slate-900">
            Queue &amp; Appointment Policies
          </h3>
          <div className="divide-y divide-slate-100">
            {kb.queueAndAppointmentPolicies.map((policy) => (
              <div key={policy.title} className="py-3 first:pt-0 last:pb-0">
                <h4 className="text-sm font-medium text-slate-900">{policy.title}</h4>
                <p className="mt-1 text-xs text-slate-600 leading-relaxed">{policy.detail}</p>
              </div>
            ))}
          </div>
        </section>

        <section className="bg-white border border-slate-200 rounded-lg p-6 space-y-4">
          <div className="flex items-center gap-2">
            <ShieldCheck className="w-4 h-4 text-teal-700" aria-hidden="true" />
            <h3 className="text-base font-semibold text-slate-900">
              Responsible AI &amp; Clinical Safety Guardrails
            </h3>
          </div>
          <ul className="space-y-2.5 text-xs text-slate-700 leading-relaxed list-disc pl-5">
            {kb.responsibleAiBoundaries.map((rule) => (
              <li key={rule}>{rule}</li>
            ))}
          </ul>
        </section>
      </div>
    </div>
  );
};
