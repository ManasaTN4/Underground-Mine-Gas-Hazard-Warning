import React from 'react';
import { Download, Camera } from 'lucide-react';
import { CapturedSnapshot, ProcessedSample, RunMetrics } from '../types/telemetry';

interface ArchitectureAndCapturesSectionProps {
  latest: ProcessedSample | null;
  metrics: RunMetrics;
  snapshots: CapturedSnapshot[];
  onUpdateCaption: (id: string, caption: string) => void;
  onGenerateThreeFigures: () => void;
}

function downloadSvgElement(svgId: string, filename: string) {
  const el = document.getElementById(svgId);
  if (!el) return;
  const serializer = new XMLSerializer();
  const source = serializer.serializeToString(el);
  const blob = new Blob([source], { type: 'image/svg+xml;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}

export const ArchitectureAndCapturesSection: React.FC<
  ArchitectureAndCapturesSectionProps
> = ({ latest, metrics, snapshots, onUpdateCaption, onGenerateThreeFigures }) => {
  const level = latest?.edgeDecision ?? 'NORMAL';
  const cloudSent = latest?.transmittedToCloud ?? false;

  const edgeStroke =
    level === 'CRITICAL' ? '#DC2626' : level === 'WARNING' ? '#D97706' : '#059669';
  const edgeFill =
    level === 'CRITICAL' ? '#FEF2F2' : level === 'WARNING' ? '#FFFBEB' : '#ECFDF5';

  return (
    <div className="space-y-6">
      {/* 01. Interactive 4-Tier Edge Architecture Diagram */}
      <section className="bg-white border border-slate-200 rounded-lg p-6 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 pb-3">
          <div>
            <h2 className="text-lg font-semibold text-slate-900">
              01. Edge-First Underground Mine Gas Warning Architecture
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              Live architectural state synced to current stream · Local actuation loop bypasses surface backhaul
            </p>
          </div>
          <button
            type="button"
            onClick={() =>
              downloadSvgElement('mineguard-architecture-svg', 'mineguard-architecture.svg')
            }
            className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-md border border-slate-200 bg-white text-slate-700 hover:bg-slate-50 whitespace-nowrap shrink-0"
          >
            <Download className="w-3.5 h-3.5" />
            Download Diagram SVG
          </button>
        </div>

        <div className="bg-slate-50 border border-slate-200 rounded-md p-3 overflow-x-auto">
          <svg
            id="mineguard-architecture-svg"
            viewBox="0 0 980 310"
            className="w-full min-w-[740px] h-auto block"
            role="img"
            aria-label="4-tier edge computing architecture diagram for underground mine gas hazard warning"
          >
            <rect width="980" height="310" fill="#F8FAFC" />

            {/* Zone Divider Labels */}
            <text x="16" y="24" className="fill-slate-500 text-[11px] font-semibold">
              UNDERGROUND WORKING FACE (HAZARD ZONE · &lt; 2 ms LOCAL LOOP)
            </text>
            <text x="726" y="24" className="fill-slate-500 text-[11px] font-semibold">
              SURFACE CONTROL &amp; CLOUD
            </text>
            <line
              x1="705"
              y1="14"
              x2="705"
              y2="296"
              stroke="#CBD5E1"
              strokeWidth="1.5"
              strokeDasharray="5 4"
            />

            {/* Tier 1: Sensor Array */}
            <rect
              x="20"
              y="52"
              width="195"
              height="220"
              rx="8"
              fill="#FFFFFF"
              stroke="#CBD5E1"
              strokeWidth="1.5"
            />
            <text x="34" y="76" className="fill-slate-900 text-[13px] font-semibold">
              1. Multi-Gas Sensor Array
            </text>
            <text x="34" y="94" className="fill-slate-500 text-[10px] font-mono">
              1.0 Hz · 48 B Raw Frame
            </text>
            <line x1="34" y1="104" x2="201" y2="104" stroke="#E2E8F0" />

            <text x="34" y="128" className="fill-slate-700 text-[11px] font-mono">
              CH4 Pellistor: {latest ? `${latest.ch4.toFixed(2)}%` : '0.22%'}
            </text>
            <text x="34" y="152" className="fill-slate-700 text-[11px] font-mono">
              CO Cell:       {latest ? `${latest.co.toFixed(1)} ppm` : '4.0 ppm'}
            </text>
            <text x="34" y="176" className="fill-slate-700 text-[11px] font-mono">
              O2 Galvanic:   {latest ? `${latest.o2.toFixed(2)}%` : '20.8%'}
            </text>
            <text x="34" y="200" className="fill-slate-700 text-[11px] font-mono">
              Airflow:       {latest ? `${latest.airflowMs.toFixed(2)} m/s` : '2.4 m/s'}
            </text>
            <text x="34" y="236" className="fill-slate-500 text-[10px]">
              Noise + Drift + Anomaly Stream
            </text>
            <text x="34" y="252" className="fill-slate-500 text-[10px]">
              Sample-by-sample I2C / ADC
            </text>

            {/* Arrow 1 -> 2 */}
            <line x1="215" y1="150" x2="262" y2="150" stroke="#2563EB" strokeWidth="2" />
            <polygon points="262,145 272,150 262,155" fill="#2563EB" />
            <text x="220" y="140" className="fill-blue-700 text-[9px] font-mono">
              1 sample
            </text>

            {/* Tier 2: Edge MCU Gateway */}
            <rect
              x="274"
              y="44"
              width="255"
              height="236"
              rx="8"
              fill={edgeFill}
              stroke={edgeStroke}
              strokeWidth="2"
            />
            <text x="290" y="68" className="fill-slate-900 text-[13px] font-semibold">
              2. Edge Gateway (ESP32 / M4)
            </text>
            <text x="290" y="86" className="fill-slate-600 text-[10px] font-mono">
              Zero-Cloud Local Inference ({latest ? `${latest.modeledEdgeLatencyMs} ms` : '1.4 ms'})
            </text>
            <line x1="290" y1="96" x2="513" y2="96" stroke="#CBD5E1" />

            <rect
              x="290"
              y="108"
              width="223"
              height="44"
              rx="4"
              fill="#FFFFFF"
              stroke="#CBD5E1"
            />
            <text x="300" y="126" className="fill-slate-900 text-[11px] font-semibold">
              Sliding Ring Buffer (5-pt Mean &amp; dCH4/dt)
            </text>
            <text x="300" y="142" className="fill-slate-600 text-[10px] font-mono">
              Mean={latest ? latest.rollingMeanCh4.toFixed(3) : '0.220'}% · Slope=
              {latest ? latest.slopeCh4.toFixed(3) : '0.000'}%/s
            </text>

            <rect
              x="290"
              y="162"
              width="223"
              height="52"
              rx="4"
              fill="#FFFFFF"
              stroke="#CBD5E1"
            />
            <text x="300" y="180" className="fill-slate-900 text-[11px] font-semibold">
              IF / THEN Deterministic Decision Tree
            </text>
            <text x="300" y="196" className="fill-slate-700 text-[10px] font-mono">
              State: {level}
            </text>
            <text x="300" y="208" className="fill-slate-500 text-[9px] font-mono">
              Evaluated locally before uplink
            </text>

            <rect
              x="290"
              y="224"
              width="223"
              height="42"
              rx="4"
              fill="#FFFFFF"
              stroke="#CBD5E1"
            />
            <text x="300" y="241" className="fill-slate-900 text-[11px] font-semibold">
              Edge Bandwidth Gate
            </text>
            <text x="300" y="256" className="fill-slate-600 text-[10px] font-mono">
              {cloudSent ? 'Transmit Alert/Heartbeat' : 'Suppress Normal (0 B sent)'}
            </text>

            {/* Arrow 2 -> 3 (Local Relay Loop) */}
            <line x1="529" y1="115" x2="565" y2="115" stroke={edgeStroke} strokeWidth="2" />
            <polygon points="565,110 575,115 565,120" fill={edgeStroke} />
            <text x="530" y="106" className="fill-slate-700 text-[9px] font-mono">
              GPIO
            </text>

            {/* Tier 3: Local Actuators */}
            <rect
              x="576"
              y="52"
              width="116"
              height="145"
              rx="8"
              fill="#FFFFFF"
              stroke={edgeStroke}
              strokeWidth="1.5"
            />
            <text x="586" y="74" className="fill-slate-900 text-[11px] font-semibold">
              3. Local Actuators
            </text>
            <text x="586" y="96" className="fill-slate-700 text-[10px] font-mono">
              Siren: {latest?.sirenActive ? 'ON' : 'OFF'}
            </text>
            <text x="586" y="118" className="fill-slate-700 text-[10px] font-mono">
              Fan: {latest?.ventFanDutyPct ?? 40}%
            </text>
            <text x="586" y="140" className="fill-slate-700 text-[10px] font-mono">
              Power: {latest?.powerCutoutTrip ? 'TRIP' : 'ON'}
            </text>
            <text x="586" y="170" className="fill-slate-500 text-[9px]">
              Fail-safe even if
            </text>
            <text x="586" y="182" className="fill-slate-500 text-[9px]">
              uplink fails
            </text>

            {/* Arrow 2 -> 4 (Filtered Backhaul) */}
            <path
              d="M 529 245 L 716 245"
              fill="none"
              stroke={cloudSent ? '#2563EB' : '#94A3B8'}
              strokeWidth="2"
              strokeDasharray={cloudSent ? 'none' : '4 4'}
            />
            <polygon
              points="716,240 726,245 716,250"
              fill={cloudSent ? '#2563EB' : '#94A3B8'}
            />
            <text x="560" y="236" className="fill-slate-600 text-[9px] font-mono">
              Leaky Feeder / LoRaWAN ({metrics.avgCloudLatencyMs.toFixed(0)} ms RTT)
            </text>

            {/* Tier 4: Surface Cloud */}
            <rect
              x="728"
              y="62"
              width="230"
              height="210"
              rx="8"
              fill="#FFFFFF"
              stroke="#CBD5E1"
              strokeWidth="1.5"
            />
            <text x="744" y="86" className="fill-slate-900 text-[13px] font-semibold">
              4. Surface Control &amp; Cloud
            </text>
            <text x="744" y="104" className="fill-slate-500 text-[10px] font-mono">
              Filtered Telemetry &amp; Audit Log
            </text>
            <line x1="744" y1="114" x2="942" y2="114" stroke="#E2E8F0" />

            <text x="744" y="140" className="fill-slate-700 text-[11px] font-mono">
              BW Saved: {metrics.bandwidthReductionPct.toFixed(1)}%
            </text>
            <text x="744" y="164" className="fill-slate-700 text-[11px] font-mono">
              Packets Sent: {metrics.transmittedPackets} / {metrics.totalSamples}
            </text>
            <text x="744" y="188" className="fill-slate-700 text-[11px] font-mono">
              Suppressed: {metrics.suppressedPackets} frames
            </text>
            <text x="744" y="218" className="fill-slate-600 text-[10px]">
              Receives critical alerts, state
            </text>
            <text x="744" y="232" className="fill-slate-600 text-[10px]">
              changes &amp; compressed heartbeats
            </text>
            <text x="744" y="246" className="fill-slate-600 text-[10px]">
              for surface dispatch &amp; compliance.
            </text>
          </svg>
        </div>
      </section>

      {/* 02. Captured Waveform Screenshots with Captions */}
      <section className="bg-white border border-slate-200 rounded-lg p-6 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 pb-3">
          <div>
            <h2 className="text-lg font-semibold text-slate-900">
              02. Captured Simulation Figures &amp; Report Captions
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              Generated directly from simulation runs for Normal, Warning, and Critical scenarios
            </p>
          </div>
          <button
            type="button"
            onClick={onGenerateThreeFigures}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-md bg-blue-600 text-white hover:bg-blue-700 transition-colors whitespace-nowrap shrink-0"
          >
            <Camera className="w-3.5 h-3.5" />
            Capture Normal, Warning &amp; Critical Figures
          </button>
        </div>

        {snapshots.length === 0 ? (
          <div className="border border-dashed border-slate-300 rounded-md p-8 text-center text-sm text-slate-600">
            No figure snapshots captured yet. Click{' '}
            <span className="font-medium text-slate-900">
              Capture Normal, Warning &amp; Critical Figures
            </span>{' '}
            above or use <span className="font-medium text-slate-900">Capture Figure</span> on the
            live chart to save downloadable SVG figures with captions.
          </div>
        ) : (
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
            {snapshots.map((snap, idx) => {
              const svgId = `snapshot-svg-${snap.id}`;
              const w = 440;
              const h = 190;
              const p = { t: 18, r: 14, b: 26, l: 40 };
              const pw = w - p.l - p.r;
              const ph = h - p.t - p.b;
              const maxY = Math.max(snap.ch4Crit * 1.35, ...snap.samples.map((s) => s.ch4), 2.1);
              const yPx = (v: number) => p.t + ph - Math.max(0, Math.min(1, v / maxY)) * ph;
              const xPx = (i: number) =>
                p.l + (i / Math.max(1, snap.samples.length - 1)) * pw;
              const pathD = snap.samples
                .map((s, i) => `${i === 0 ? 'M' : 'L'} ${xPx(i).toFixed(1)} ${yPx(s.ch4).toFixed(1)}`)
                .join(' ');

              return (
                <div
                  key={snap.id}
                  className="border border-slate-200 rounded-md bg-slate-50/50 p-3 flex flex-col justify-between gap-3"
                >
                  <div>
                    <div className="flex items-center justify-between gap-2 mb-2">
                      <span className="text-xs font-semibold text-slate-900">
                        Figure {idx + 1}: {snap.title}
                      </span>
                      <button
                        type="button"
                        onClick={() =>
                          downloadSvgElement(svgId, `mineguard-figure-${idx + 1}-${snap.scenario.toLowerCase()}.svg`)
                        }
                        className="inline-flex items-center gap-1 px-2 py-1 text-[11px] font-medium rounded border border-slate-200 bg-white text-slate-700 hover:bg-slate-50 whitespace-nowrap shrink-0"
                      >
                        <Download className="w-3 h-3" />
                        SVG
                      </button>
                    </div>

                    <div className="bg-white border border-slate-200 rounded overflow-hidden">
                      <svg id={svgId} viewBox={`0 0 ${w} ${h}`} className="w-full h-auto block">
                        <rect width={w} height={h} fill="#FFFFFF" />
                        <line
                          x1={p.l}
                          y1={yPx(snap.ch4Warn)}
                          x2={p.l + pw}
                          y2={yPx(snap.ch4Warn)}
                          stroke="#D97706"
                          strokeDasharray="4 3"
                          strokeWidth="1.2"
                        />
                        <text
                          x={p.l + 4}
                          y={yPx(snap.ch4Warn) - 4}
                          className="fill-amber-700 text-[9px] font-mono"
                        >
                          Warn {snap.ch4Warn.toFixed(2)}%
                        </text>
                        <line
                          x1={p.l}
                          y1={yPx(snap.ch4Crit)}
                          x2={p.l + pw}
                          y2={yPx(snap.ch4Crit)}
                          stroke="#DC2626"
                          strokeDasharray="3 2"
                          strokeWidth="1.2"
                        />
                        <text
                          x={p.l + 4}
                          y={yPx(snap.ch4Crit) - 4}
                          className="fill-rose-700 text-[9px] font-mono"
                        >
                          Crit {snap.ch4Crit.toFixed(2)}%
                        </text>
                        <line x1={p.l} y1={p.t} x2={p.l} y2={p.t + ph} stroke="#94A3B8" />
                        <line
                          x1={p.l}
                          y1={p.t + ph}
                          x2={p.l + pw}
                          y2={p.t + ph}
                          stroke="#94A3B8"
                        />
                        <path d={pathD} fill="none" stroke="#1D4ED8" strokeWidth="1.8" />
                        {snap.samples.map((s, i) => {
                          if (s.edgeDecision === 'CRITICAL' && i % 2 === 0) {
                            return (
                              <circle
                                key={s.index}
                                cx={xPx(i)}
                                cy={yPx(s.ch4)}
                                r={3}
                                fill="#DC2626"
                              />
                            );
                          }
                          if (s.edgeDecision === 'WARNING' && i % 3 === 0) {
                            return (
                              <circle
                                key={s.index}
                                cx={xPx(i)}
                                cy={yPx(s.ch4)}
                                r={2.5}
                                fill="#D97706"
                              />
                            );
                          }
                          return null;
                        })}
                        <text
                          x={p.l + pw / 2}
                          y={h - 6}
                          textAnchor="middle"
                          className="fill-slate-500 text-[9px] font-mono"
                        >
                          {snap.sampleRange} · Peak CH4 {snap.peakCh4.toFixed(2)}% · BW Saved{' '}
                          {snap.bandwidthSavedPct.toFixed(1)}%
                        </text>
                      </svg>
                    </div>
                  </div>

                  <div className="space-y-1.5">
                    <div className="text-[11px] font-mono text-slate-500">
                      Captured {snap.capturedAt} · Edge Lat {snap.edgeLatencyMs.toFixed(2)} ms
                    </div>
                    <textarea
                      value={snap.caption}
                      onChange={(e) => onUpdateCaption(snap.id, e.target.value)}
                      rows={3}
                      aria-label={`Caption for Figure ${idx + 1}`}
                      className="w-full text-xs text-slate-700 bg-white border border-slate-200 rounded p-2 focus:outline-none focus:ring-2 focus:ring-blue-500/30"
                    />
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </section>
    </div>
  );
};
