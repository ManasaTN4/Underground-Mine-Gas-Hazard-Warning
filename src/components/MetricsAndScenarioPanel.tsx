import React from 'react';
import { CheckCircle2, Clock } from 'lucide-react';
import { ProcessedSample, RunMetrics, ScenarioTestResult } from '../types/telemetry';

interface MetricsAndScenarioPanelProps {
  metrics: RunMetrics;
  latest: ProcessedSample | null;
  samples: ProcessedSample[];
  scenarioResults: Record<'NORMAL' | 'WARNING' | 'CRITICAL', ScenarioTestResult>;
  onRunScenario: (s: 'NORMAL' | 'WARNING' | 'CRITICAL') => void;
  onRunFullSuite: () => void;
}

export const MetricsAndScenarioPanel: React.FC<MetricsAndScenarioPanelProps> = ({
  metrics,
  latest,
  samples,
  scenarioResults,
  onRunScenario,
  onRunFullSuite,
}) => {
  const recentSamples = [...samples].reverse().slice(0, 12);

  return (
    <div className="space-y-5">
      {/* 4-Column Live Run-Computed KPI Strip */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
        <div className="bg-white border border-slate-200 rounded-lg p-4">
          <div className="text-xs font-medium text-slate-500">
            Bandwidth Reduction (Live Run)
          </div>
          <div className="mt-1 flex items-baseline gap-1.5">
            <span className="text-2xl font-mono font-semibold tabular-nums text-slate-900">
              {metrics.bandwidthReductionPct.toFixed(1)}%
            </span>
          </div>
          <div className="mt-1.5 text-xs font-mono tabular-nums text-slate-600">
            Edge {metrics.edgeTotalBytes.toLocaleString()} B vs Raw{' '}
            {metrics.rawTotalBytes.toLocaleString()} B
          </div>
          <div className="mt-0.5 text-[11px] text-slate-500 font-mono tabular-nums">
            {metrics.suppressedPackets} suppressed / {metrics.transmittedPackets} sent
          </div>
        </div>

        <div className="bg-white border border-slate-200 rounded-lg p-4">
          <div className="text-xs font-medium text-slate-500">
            Latency Reduction (Edge vs Cloud)
          </div>
          <div className="mt-1 flex items-baseline gap-1.5">
            <span className="text-2xl font-mono font-semibold tabular-nums text-slate-900">
              {metrics.latencyReductionPct.toFixed(2)}%
            </span>
          </div>
          <div className="mt-1.5 text-xs font-mono tabular-nums text-slate-600">
            Edge {metrics.avgEdgeLatencyMs.toFixed(2)} ms vs Cloud{' '}
            {metrics.avgCloudLatencyMs.toFixed(0)} ms
          </div>
          <div className="mt-0.5 text-[11px] text-slate-500 font-mono tabular-nums">
            Saved {metrics.latencyReductionMs.toFixed(1)} ms per event
          </div>
        </div>

        <div className="bg-white border border-slate-200 rounded-lg p-4">
          <div className="text-xs font-medium text-slate-500">
            Task Detection Performance
          </div>
          <div className="mt-1 flex items-baseline gap-1.5">
            <span className="text-2xl font-mono font-semibold tabular-nums text-slate-900">
              F1 {metrics.f1.toFixed(1)}%
            </span>
          </div>
          <div className="mt-1.5 text-xs font-mono tabular-nums text-slate-600">
            Prec {metrics.precision.toFixed(1)}% · Rec {metrics.recall.toFixed(1)}%
          </div>
          <div className="mt-0.5 text-[11px] text-slate-500 font-mono tabular-nums">
            FAR {metrics.falseAlarmRate.toFixed(1)}% · MTTD{' '}
            {metrics.mttdSamples !== null ? `${metrics.mttdSamples} samp` : '0 samp'}
          </div>
        </div>

        <div className="bg-white border border-slate-200 rounded-lg p-4">
          <div className="text-xs font-medium text-slate-500">
            Current Multi-Gas Telemetry
          </div>
          <div className="mt-1 flex items-baseline gap-2">
            <span className="text-2xl font-mono font-semibold tabular-nums text-slate-900">
              {latest ? `${latest.ch4.toFixed(2)}%` : '0.00%'}
            </span>
            <span className="text-xs font-mono text-slate-500">CH4</span>
          </div>
          <div className="mt-1.5 text-xs font-mono tabular-nums text-slate-600">
            CO {latest ? `${latest.co.toFixed(1)} ppm` : '0.0 ppm'} · O2{' '}
            {latest ? `${latest.o2.toFixed(2)}%` : '20.8%'}
          </div>
          <div className="mt-0.5 text-[11px] text-slate-500 font-mono tabular-nums">
            Airflow {latest ? `${latest.airflowMs.toFixed(2)} m/s` : '—'} · Peak CH4{' '}
            {metrics.peakCh4.toFixed(2)}%
          </div>
        </div>
      </div>

      {/* 3-Scenario Verification Suite + Confusion Matrix */}
      <div className="grid grid-cols-1 xl:grid-cols-3 gap-4">
        <div className="xl:col-span-2 bg-white border border-slate-200 rounded-lg p-4">
          <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
            <div>
              <h3 className="text-sm font-semibold text-slate-900">
                Normal, Warning & Critical Scenario Verification Matrix
              </h3>
              <p className="text-xs text-slate-500">
                Execute individual scenarios or run the automated 3-scenario test sequence
              </p>
            </div>
            <button
              type="button"
              onClick={onRunFullSuite}
              className="px-3 py-1.5 text-xs font-medium rounded-md bg-blue-600 text-white hover:bg-blue-700 transition-colors whitespace-nowrap shrink-0"
            >
              Run 3-Scenario Suite
            </button>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="border-b border-slate-200 text-slate-500 font-medium">
                  <th className="py-2 pr-3">Scenario</th>
                  <th className="py-2 px-3">Status</th>
                  <th className="py-2 px-3">Samples</th>
                  <th className="py-2 px-3">Peak CH4 / CO</th>
                  <th className="py-2 px-3">BW Saved</th>
                  <th className="py-2 px-3">Verified Actuator</th>
                  <th className="py-2 pl-3 text-right">Test</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 font-mono tabular-nums">
                {(['NORMAL', 'WARNING', 'CRITICAL'] as const).map((key) => {
                  const row = scenarioResults[key];
                  return (
                    <tr key={key} className="text-slate-700">
                      <td className="py-2.5 pr-3 font-sans font-medium text-slate-900">
                        {key === 'NORMAL'
                          ? '● Normal Baseline'
                          : key === 'WARNING'
                            ? '▲ Warning Drift'
                            : '✖ Critical Outburst'}
                      </td>
                      <td className="py-2.5 px-3 font-sans">
                        {row.status === 'PASSED' ? (
                          <span className="inline-flex items-center gap-1 text-emerald-700 font-medium">
                            <CheckCircle2 className="w-3.5 h-3.5" /> Tested
                          </span>
                        ) : row.status === 'RUNNING' ? (
                          <span className="text-blue-700 font-medium">Running</span>
                        ) : (
                          <span className="inline-flex items-center gap-1 text-slate-500">
                            <Clock className="w-3.5 h-3.5" /> Pending
                          </span>
                        )}
                      </td>
                      <td className="py-2.5 px-3">{row.samplesTested}</td>
                      <td className="py-2.5 px-3">
                        {row.samplesTested > 0
                          ? `${row.peakCh4.toFixed(2)}% / ${row.peakCo.toFixed(0)}ppm`
                          : '—'}
                      </td>
                      <td className="py-2.5 px-3">
                        {row.samplesTested > 0 ? `${row.bandwidthSavedPct.toFixed(1)}%` : '—'}
                      </td>
                      <td className="py-2.5 px-3 font-sans text-slate-600 max-w-[200px] truncate">
                        {row.actuatorVerified}
                      </td>
                      <td className="py-2.5 pl-3 text-right font-sans">
                        <button
                          type="button"
                          onClick={() => onRunScenario(key)}
                          className="px-2.5 py-1 text-xs font-medium rounded border border-slate-200 bg-white text-slate-700 hover:bg-slate-50 whitespace-nowrap shrink-0"
                        >
                          Test
                        </button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>

        {/* Confusion Matrix & Formulas */}
        <div className="bg-white border border-slate-200 rounded-lg p-4">
          <h3 className="text-sm font-semibold text-slate-900">
            Edge Detection Confusion Matrix
          </h3>
          <p className="text-xs text-slate-500 mt-0.5 mb-3">
            Hazard (Warning/Critical) vs Ground Truth across {metrics.totalSamples} samples
          </p>
          <div className="grid grid-cols-2 gap-2 text-xs font-mono tabular-nums">
            <div className="border border-emerald-200 bg-emerald-50/50 rounded p-2.5">
              <div className="text-[11px] font-sans text-slate-600">True Positive (TP)</div>
              <div className="text-lg font-semibold text-emerald-800 mt-0.5">{metrics.tp}</div>
            </div>
            <div className="border border-amber-200 bg-amber-50/50 rounded p-2.5">
              <div className="text-[11px] font-sans text-slate-600">False Positive (FP)</div>
              <div className="text-lg font-semibold text-amber-800 mt-0.5">{metrics.fp}</div>
            </div>
            <div className="border border-rose-200 bg-rose-50/50 rounded p-2.5">
              <div className="text-[11px] font-sans text-slate-600">False Negative (FN)</div>
              <div className="text-lg font-semibold text-rose-800 mt-0.5">{metrics.fn}</div>
            </div>
            <div className="border border-slate-200 bg-slate-50 rounded p-2.5">
              <div className="text-[11px] font-sans text-slate-600">True Negative (TN)</div>
              <div className="text-lg font-semibold text-slate-900 mt-0.5">{metrics.tn}</div>
            </div>
          </div>

          <div className="mt-3 pt-3 border-t border-slate-200 text-[11px] font-mono text-slate-600 space-y-1">
            <div>BW_Red = (1 - EdgeBytes / RawBytes) × 100</div>
            <div>Lat_Red = (CloudRTT - EdgeDecision) / CloudRTT</div>
          </div>
        </div>
      </div>

      {/* Real-Time Sample-by-Sample Processing Log */}
      <div className="bg-white border border-slate-200 rounded-lg p-4">
        <div className="flex items-center justify-between gap-2 mb-3">
          <div>
            <h3 className="text-sm font-semibold text-slate-900">
              Sample-by-Sample Edge Processing Ledger
            </h3>
            <p className="text-xs text-slate-500">
              Latest 12 single-reading evaluations showing local rule decision and cloud packet gating
            </p>
          </div>
          <span className="text-xs font-mono tabular-nums text-slate-500">
            Total Processed: {samples.length}
          </span>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-xs">
            <thead>
              <tr className="border-b border-slate-200 text-slate-500 font-medium">
                <th className="py-2 pr-3">#</th>
                <th className="py-2 px-2">CH4 (%)</th>
                <th className="py-2 px-2">5-pt Mean</th>
                <th className="py-2 px-2">Slope (%/s)</th>
                <th className="py-2 px-2">CO (ppm)</th>
                <th className="py-2 px-2">O2 (%)</th>
                <th className="py-2 px-2">Edge Decision</th>
                <th className="py-2 px-2">Edge Lat</th>
                <th className="py-2 pl-2">Cloud Gate (Bytes)</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 font-mono tabular-nums">
              {recentSamples.length === 0 ? (
                <tr>
                  <td colSpan={9} className="py-6 text-center font-sans text-slate-500">
                    No samples processed yet. Click Start Simulation or Step +1 Sample.
                  </td>
                </tr>
              ) : (
                recentSamples.map((s) => (
                  <tr key={s.index} className="hover:bg-slate-50">
                    <td className="py-1.5 pr-3 text-slate-900 font-medium">#{s.index}</td>
                    <td className="py-1.5 px-2">{s.ch4.toFixed(3)}</td>
                    <td className="py-1.5 px-2">{s.rollingMeanCh4.toFixed(3)}</td>
                    <td className="py-1.5 px-2">
                      {s.slopeCh4 >= 0 ? '+' : ''}
                      {s.slopeCh4.toFixed(3)}
                    </td>
                    <td className="py-1.5 px-2">{s.co.toFixed(1)}</td>
                    <td className="py-1.5 px-2">{s.o2.toFixed(2)}</td>
                    <td className="py-1.5 px-2 font-sans font-medium">
                      {s.edgeDecision === 'CRITICAL' ? (
                        <span className="text-rose-700">✖ Critical</span>
                      ) : s.edgeDecision === 'WARNING' ? (
                        <span className="text-amber-700">▲ Warning</span>
                      ) : (
                        <span className="text-emerald-700">● Normal</span>
                      )}
                    </td>
                    <td className="py-1.5 px-2">{s.modeledEdgeLatencyMs.toFixed(2)} ms</td>
                    <td className="py-1.5 pl-2 font-sans text-slate-600">
                      {s.transmittedToCloud
                        ? `Sent ${s.bytesEdge} B (${s.transmissionReason})`
                        : '0 B · Suppressed'}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};
