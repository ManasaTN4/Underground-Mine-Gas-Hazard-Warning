import React, { useState } from 'react';
import { Code2, ArrowUpRight } from 'lucide-react';
import { MODULE_3_MAPPING } from '../data/academicContent';

interface Module3MappingSectionProps {
  onJumpToTab: (tab: 'telemetry' | 'problem' | 'mapping' | 'architecture' | 'viva') => void;
}

export const Module3MappingSection: React.FC<Module3MappingSectionProps> = ({
  onJumpToTab,
}) => {
  const [expandedId, setExpandedId] = useState<string | null>('m3-4');

  return (
    <div className="bg-white border border-slate-200 rounded-lg p-6 space-y-5">
      <div className="flex flex-wrap items-baseline justify-between gap-2 border-b border-slate-200 pb-3">
        <div>
          <h2 className="text-lg font-semibold text-slate-900">
            Module 3 Curriculum-to-Implementation Mapping Table
          </h2>
          <p className="text-xs text-slate-500 mt-0.5">
            Every Module 3 requirement mapped directly to executable source symbols and live UI figures
          </p>
        </div>
        <span className="text-xs font-mono text-slate-500">
          7 / 7 Module 3 Rows Verified
        </span>
      </div>

      <div className="overflow-x-auto">
        <table className="w-full text-left border-collapse text-xs">
          <thead>
            <tr className="border-b border-slate-200 text-slate-500 font-medium">
              <th className="py-2.5 pr-3">Module 3 Topic</th>
              <th className="py-2.5 px-3">Implementation in Underground Mine System</th>
              <th className="py-2.5 px-3">Tied Source Code Symbol</th>
              <th className="py-2.5 px-3">Tied Figure / Panel</th>
              <th className="py-2.5 pl-3 text-right">Inspect</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {MODULE_3_MAPPING.map((row) => {
              const isOpen = expandedId === row.id;
              return (
                <React.Fragment key={row.id}>
                  <tr className="text-slate-700 align-top hover:bg-slate-50/70">
                    <td className="py-3 pr-3 font-semibold text-slate-900 whitespace-nowrap">
                      {row.moduleConcept}
                    </td>
                    <td className="py-3 px-3 leading-relaxed max-w-md">
                      {row.implementationDetail}
                    </td>
                    <td className="py-3 px-3 font-mono text-[11px] text-blue-800">
                      {row.codeReference}
                    </td>
                    <td className="py-3 px-3">
                      <button
                        type="button"
                        onClick={() => onJumpToTab(row.targetTab)}
                        className="inline-flex items-center gap-1 text-left text-slate-800 hover:text-blue-700 underline decoration-slate-300 underline-offset-2"
                      >
                        <span>{row.figureOrPanel}</span>
                        <ArrowUpRight className="w-3 h-3 shrink-0" />
                      </button>
                    </td>
                    <td className="py-3 pl-3 text-right">
                      <button
                        type="button"
                        onClick={() => setExpandedId(isOpen ? null : row.id)}
                        className="inline-flex items-center gap-1 px-2.5 py-1 rounded border border-slate-200 bg-white text-slate-700 hover:bg-slate-50 whitespace-nowrap shrink-0"
                      >
                        <Code2 className="w-3.5 h-3.5" />
                        {isOpen ? 'Hide Code' : 'View Code'}
                      </button>
                    </td>
                  </tr>
                  {isOpen && (
                    <tr className="bg-slate-50">
                      <td colSpan={5} className="p-3 border-b border-slate-200">
                        <div className="text-[11px] font-mono text-slate-500 mb-1.5">
                          Source Reference: {row.codeReference}
                        </div>
                        <pre className="bg-slate-900 text-slate-100 rounded-md p-3 text-[11px] font-mono overflow-x-auto leading-relaxed">
                          {row.codeSnippet}
                        </pre>
                      </td>
                    </tr>
                  )}
                </React.Fragment>
              );
            })}
          </tbody>
        </table>
      </div>
    </div>
  );
};
