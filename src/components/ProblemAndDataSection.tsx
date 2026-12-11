import React from 'react';
import { DATA_TYPE_ANALYSIS } from '../data/academicContent';

export const ProblemAndDataSection: React.FC = () => {
  return (
    <div className="space-y-6">
      {/* 01. Problem Statement */}
      <section className="bg-white border border-slate-200 rounded-lg p-6 space-y-4">
        <div className="flex flex-wrap items-baseline justify-between gap-2 border-b border-slate-200 pb-3">
          <h2 className="text-lg font-semibold text-slate-900">
            01. Problem Statement — Underground Mine Gas Hazard Warning
          </h2>
          <span className="text-xs text-slate-500">
            Domain: Industrial Safety IoT · Edge Stream Processing
          </span>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 text-sm text-slate-700 leading-relaxed">
          <div className="space-y-2">
            <h3 className="font-semibold text-slate-900">Operational Hazard</h3>
            <p>
              Deep underground coal and hard-rock workings face sudden releases of explosive
              methane (<span className="font-mono">CH4</span>, Lower Explosive Limit 5.0% vol),
              toxic carbon monoxide (<span className="font-mono">CO</span> from spontaneous
              combustion or diesel exhaust), and oxygen (<span className="font-mono">O2</span>)
              displacement. Delayed warning allows machinery sparks to ignite gas pockets.
            </p>
          </div>

          <div className="space-y-2">
            <h3 className="font-semibold text-slate-900">Why Cloud-Only Monitoring Fails</h3>
            <p>
              Streaming raw multi-gas telemetry at 1 Hz from dozens of headings over leaky-feeder
              or LoRaWAN mesh backhaul wastes scarce underground bandwidth, incurs 350–600 ms+
              round-trip latency, and leaves workers unprotected if roof falls sever the surface
              uplink cable.
            </p>
          </div>

          <div className="space-y-2">
            <h3 className="font-semibold text-slate-900">Edge-First Objective</h3>
            <p>
              Deploy a deterministic IF/THEN edge gateway directly at the working face to ingest
              readings one at a time, filter Gaussian sensor jitter with a 5-sample sliding window,
              trip local sirens/ventilation/power relays in under 2 ms, and suppress redundant
              normal traffic to cut uplink bandwidth by over 75–90%.
            </p>
          </div>
        </div>
      </section>

      {/* 02. Data Type & Threshold Analysis */}
      <section className="bg-white border border-slate-200 rounded-lg p-6 space-y-4">
        <div className="flex flex-wrap items-baseline justify-between gap-2 border-b border-slate-200 pb-3">
          <h2 className="text-lg font-semibold text-slate-900">
            02. Sensor Telemetry Data Type & Threshold Analysis
          </h2>
          <span className="text-xs text-slate-500 font-mono">
            Raw Frame Payload = 48 Bytes / Sample @ 1.0 Hz
          </span>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-xs">
            <thead>
              <tr className="border-b border-slate-200 text-slate-500 font-medium">
                <th className="py-2.5 pr-3">Channel</th>
                <th className="py-2.5 px-3">Sensor Type</th>
                <th className="py-2.5 px-3">Unit</th>
                <th className="py-2.5 px-3">Data Type & Size</th>
                <th className="py-2.5 px-3">Normal</th>
                <th className="py-2.5 px-3">▲ Warning</th>
                <th className="py-2.5 px-3">✖ Critical</th>
                <th className="py-2.5 pl-3">Noise & Drift Model</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {DATA_TYPE_ANALYSIS.map((row) => (
                <tr key={row.channel} className="text-slate-700 align-top">
                  <td className="py-3 pr-3 font-semibold text-slate-900 whitespace-nowrap">
                    {row.channel}
                  </td>
                  <td className="py-3 px-3">{row.sensorHardware}</td>
                  <td className="py-3 px-3 font-mono whitespace-nowrap">{row.unit}</td>
                  <td className="py-3 px-3 font-mono text-slate-800">{row.rawDataType}</td>
                  <td className="py-3 px-3 font-mono text-emerald-700 whitespace-nowrap">
                    {row.normalRange}
                  </td>
                  <td className="py-3 px-3 font-mono text-amber-700 whitespace-nowrap">
                    {row.warningThreshold}
                  </td>
                  <td className="py-3 px-3 font-mono text-rose-700 whitespace-nowrap">
                    {row.criticalThreshold}
                  </td>
                  <td className="py-3 pl-3 text-slate-600">{row.noiseAndDrift}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      {/* 03. Non-Random Composite Signal Model */}
      <section className="bg-white border border-slate-200 rounded-lg p-6 space-y-4">
        <div className="border-b border-slate-200 pb-3">
          <h2 className="text-lg font-semibold text-slate-900">
            03. Composite Signal Synthesis Model (Noise + Trend + Cycle + Anomaly)
          </h2>
        </div>

        <div className="bg-slate-50 border border-slate-200 rounded-md p-4 font-mono text-xs sm:text-sm text-slate-900 overflow-x-auto">
          x(t) = B_base + T_drift(t) + A_vent · sin(2πt / 24) + ε_Gaussian(0, σ²) + Δ_anomaly(t)
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-4 gap-4 text-xs text-slate-700">
          <div className="border border-slate-200 rounded-md p-3.5">
            <div className="font-semibold text-slate-900 mb-1">1. Baseline + Periodic Cycle</div>
            <p>
              Trace coal-face methane (<span className="font-mono">0.22%</span>) modulated by a
              24-sample sinusoidal ventilation duct cycle representing fan turbulence.
            </p>
          </div>
          <div className="border border-slate-200 rounded-md p-3.5">
            <div className="font-semibold text-slate-900 mb-1">2. Accumulation Trend</div>
            <p>
              In Warning scenarios, brattice restriction drives a monotonic ramp{' '}
              <span className="font-mono">T_drift(t)</span> pushing CH4 past{' '}
              <span className="font-mono">0.80%</span> and CO past{' '}
              <span className="font-mono">25 ppm</span>.
            </p>
          </div>
          <div className="border border-slate-200 rounded-md p-3.5">
            <div className="font-semibold text-slate-900 mb-1">3. Box-Muller Gaussian Noise</div>
            <p>
              Zero-mean normal sensor jitter <span className="font-mono">N(0, σ²)</span> tests
              whether the edge 5-sample rolling mean avoids spurious false alarms.
            </p>
          </div>
          <div className="border border-slate-200 rounded-md p-3.5">
            <div className="font-semibold text-slate-900 mb-1">4. Gas Pocket Anomaly</div>
            <p>
              Sudden geological fracture burst <span className="font-mono">Δ_anomaly(t)</span>{' '}
              spikes CH4 above <span className="font-mono">1.8%</span> and CO above{' '}
              <span className="font-mono">60 ppm</span> to verify Critical cutout actuation.
            </p>
          </div>
        </div>
      </section>
    </div>
  );
};
