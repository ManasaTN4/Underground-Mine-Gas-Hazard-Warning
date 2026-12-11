import React, { useState } from 'react';
import { Check, Copy, Printer, X } from 'lucide-react';
import { MODULE_3_MAPPING } from '../data/academicContent';
import { CapturedSnapshot, RunMetrics, ScenarioTestResult } from '../types/telemetry';

interface ReportExportModalProps {
  open: boolean;
  onClose: () => void;
  metrics: RunMetrics;
  scenarioResults: Record<'NORMAL' | 'WARNING' | 'CRITICAL', ScenarioTestResult>;
  snapshots: CapturedSnapshot[];
}

export const ReportExportModal: React.FC<ReportExportModalProps> = ({
  open,
  onClose,
  metrics,
  scenarioResults,
  snapshots,
}) => {
  const [copied, setCopied] = useState(false);

  if (!open) return null;

  const markdownReport = `# Underground Mine Gas Hazard Warning — Edge Computing Lab Report

## 1. Run-Derived Performance Metrics
- Total Samples Processed (1-by-1 stream): ${metrics.totalSamples}
- Edge Bandwidth Reduction: ${metrics.bandwidthReductionPct.toFixed(1)}% (Edge ${metrics.edgeTotalBytes} B vs Raw ${metrics.rawTotalBytes} B)
- Packets Suppressed at Edge: ${metrics.suppressedPackets} / ${metrics.totalSamples}
- Edge Decision Latency vs Cloud RTT: ${metrics.avgEdgeLatencyMs.toFixed(2)} ms vs ${metrics.avgCloudLatencyMs.toFixed(1)} ms (${metrics.latencyReductionPct.toFixed(2)}% reduction)
- Task Detection Metrics: Precision ${metrics.precision.toFixed(1)}%, Recall ${metrics.recall.toFixed(1)}%, F1 ${metrics.f1.toFixed(1)}%, FAR ${metrics.falseAlarmRate.toFixed(1)}%
- Confusion Matrix: TP=${metrics.tp}, FP=${metrics.fp}, FN=${metrics.fn}, TN=${metrics.tn}

## 2. Scenario Verification Summary
- Normal: ${scenarioResults.NORMAL.status} (${scenarioResults.NORMAL.samplesTested} samples, Peak CH4 ${scenarioResults.NORMAL.peakCh4.toFixed(2)}%, BW Saved ${scenarioResults.NORMAL.bandwidthSavedPct.toFixed(1)}%)
- Warning: ${scenarioResults.WARNING.status} (${scenarioResults.WARNING.samplesTested} samples, Peak CH4 ${scenarioResults.WARNING.peakCh4.toFixed(2)}%, Actuator: ${scenarioResults.WARNING.actuatorVerified})
- Critical: ${scenarioResults.CRITICAL.status} (${scenarioResults.CRITICAL.samplesTested} samples, Peak CH4 ${scenarioResults.CRITICAL.peakCh4.toFixed(2)}%, Actuator: ${scenarioResults.CRITICAL.actuatorVerified})

## 3. Module 3 Mapping Summary
${MODULE_3_MAPPING.map((r) => `- ${r.moduleConcept}: ${r.codeReference} (${r.figureOrPanel})`).join('\n')}

## 4. Captured Figure Captions
${
  snapshots.length > 0
    ? snapshots.map((s, i) => `- Figure ${i + 1} (${s.title}): ${s.caption}`).join('\n')
    : '- No figures captured yet.'
}
`;

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(markdownReport);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      setCopied(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-slate-900/50 flex items-center justify-center p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="export-modal-title"
    >
      <div className="bg-white border border-slate-200 rounded-lg max-w-2xl w-full max-h-[85vh] flex flex-col">
        <div className="flex items-center justify-between px-5 py-4 border-b border-slate-200">
          <div>
            <h2 id="export-modal-title" className="text-base font-semibold text-slate-900">
              Export Academic Lab Report
            </h2>
            <p className="text-xs text-slate-500">
              Includes live run-calculated bandwidth, latency, confusion matrix, and captions
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-md text-slate-500 hover:bg-slate-100 hover:text-slate-900"
            aria-label="Close export modal"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-5 overflow-y-auto flex-1">
          <pre className="bg-slate-50 border border-slate-200 rounded-md p-4 text-xs font-mono text-slate-800 whitespace-pre-wrap leading-relaxed">
            {markdownReport}
          </pre>
        </div>

        <div className="flex items-center justify-end gap-3 px-5 py-3 border-t border-slate-200 bg-slate-50 rounded-b-lg">
          <button
            type="button"
            onClick={() => window.print()}
            className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium rounded-md border border-slate-200 bg-white text-slate-700 hover:bg-slate-50 whitespace-nowrap shrink-0"
          >
            <Printer className="w-3.5 h-3.5" />
            Print / Save PDF
          </button>
          <button
            type="button"
            onClick={handleCopy}
            className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-medium rounded-md bg-blue-600 text-white hover:bg-blue-700 whitespace-nowrap shrink-0"
          >
            {copied ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
            {copied ? 'Copied Markdown' : 'Copy Markdown Report'}
          </button>
        </div>
      </div>
    </div>
  );
};
