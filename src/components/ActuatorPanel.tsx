import React from 'react';
import { Bell, Fan, Power, ShieldAlert, ShieldCheck, TriangleAlert } from 'lucide-react';
import { ProcessedSample } from '../types/telemetry';

interface ActuatorPanelProps {
  latest: ProcessedSample | null;
  soundEnabled: boolean;
  onToggleSound: () => void;
}

export const ActuatorPanel: React.FC<ActuatorPanelProps> = ({
  latest,
  soundEnabled,
  onToggleSound,
}) => {
  const level = latest?.edgeDecision ?? 'NORMAL';
  const sirenOn = latest?.sirenActive ?? false;
  const powerTripped = latest?.powerCutoutTrip ?? false;
  const fanDuty = latest?.ventFanDutyPct ?? 40;

  return (
    <div className="bg-white border border-slate-200 rounded-lg p-4 space-y-4">
      <div className="flex items-center justify-between gap-2">
        <h3 className="text-sm font-semibold text-slate-900">
          Edge Decision & Local Actuation
        </h3>
        <button
          type="button"
          onClick={onToggleSound}
          className={`px-2.5 py-1 text-xs font-medium rounded-md border transition-colors whitespace-nowrap shrink-0 ${
            soundEnabled
              ? 'border-blue-300 bg-blue-50 text-blue-800'
              : 'border-slate-200 bg-white text-slate-600 hover:text-slate-900'
          }`}
        >
          Audio Siren: {soundEnabled ? 'On' : 'Muted'}
        </button>
      </div>

      {/* Explicit State Banner (Dual-Coded Icon + Text Label) */}
      <div
        className={`rounded-md border p-3 transition-colors ${
          level === 'CRITICAL'
            ? 'border-rose-300 bg-rose-50 text-rose-900'
            : level === 'WARNING'
              ? 'border-amber-300 bg-amber-50 text-amber-900'
              : 'border-emerald-200 bg-emerald-50/70 text-emerald-900'
        }`}
      >
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2 font-semibold text-sm">
            {level === 'CRITICAL' ? (
              <ShieldAlert className="w-4 h-4 text-rose-700 shrink-0" />
            ) : level === 'WARNING' ? (
              <TriangleAlert className="w-4 h-4 text-amber-700 shrink-0" />
            ) : (
              <ShieldCheck className="w-4 h-4 text-emerald-700 shrink-0" />
            )}
            <span>
              {level === 'CRITICAL'
                ? '✖ Critical Hazard — Immediate Evacuation & Cutout'
                : level === 'WARNING'
                  ? '▲ Warning — Gas Accumulation Detected'
                  : '● Normal — Safe Underground Atmosphere'}
            </span>
          </div>
          <span className="text-xs font-mono tabular-nums">
            {latest ? `${latest.modeledEdgeLatencyMs.toFixed(2)} ms` : '—'}
          </span>
        </div>

        <p className="text-xs font-mono mt-2 break-words opacity-90">
          {latest ? latest.ruleTriggered : 'Awaiting first incoming sensor reading...'}
        </p>
      </div>

      {/* Hardware Actuator Grid */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
        <div
          className={`rounded-md border p-3 ${
            sirenOn
              ? 'border-rose-300 bg-rose-50/80'
              : level === 'WARNING'
                ? 'border-amber-200 bg-amber-50/50'
                : 'border-slate-200 bg-slate-50/60'
          }`}
        >
          <div className="flex items-center justify-between text-xs text-slate-600 mb-1">
            <span>Horn / Strobe</span>
            <Bell className={`w-3.5 h-3.5 ${sirenOn ? 'text-rose-700' : 'text-slate-400'}`} />
          </div>
          <div className="text-sm font-mono font-semibold text-slate-900">
            {sirenOn ? 'ACTIVE (95 dB)' : level === 'WARNING' ? 'AMBER BEACON' : 'STANDBY'}
          </div>
        </div>

        <div
          className={`rounded-md border p-3 ${
            fanDuty >= 100
              ? 'border-rose-300 bg-rose-50/80'
              : fanDuty >= 75
                ? 'border-amber-200 bg-amber-50/50'
                : 'border-slate-200 bg-slate-50/60'
          }`}
        >
          <div className="flex items-center justify-between text-xs text-slate-600 mb-1">
            <span>Ventilation Fan</span>
            <Fan className={`w-3.5 h-3.5 ${fanDuty > 40 ? 'text-blue-700' : 'text-slate-400'}`} />
          </div>
          <div className="text-sm font-mono font-semibold tabular-nums text-slate-900">
            {fanDuty}% Duty
          </div>
        </div>

        <div
          className={`rounded-md border p-3 ${
            powerTripped
              ? 'border-rose-300 bg-rose-50/80'
              : 'border-slate-200 bg-slate-50/60'
          }`}
        >
          <div className="flex items-center justify-between text-xs text-slate-600 mb-1">
            <span>Power Cutout Relay</span>
            <Power className={`w-3.5 h-3.5 ${powerTripped ? 'text-rose-700' : 'text-slate-400'}`} />
          </div>
          <div className="text-sm font-mono font-semibold text-slate-900">
            {powerTripped ? 'TRIPPED (OFF)' : 'ENGAGED (ON)'}
          </div>
        </div>
      </div>

      {/* Latest Signal Synthesis Decomposition */}
      {latest && (
        <div className="border-t border-slate-200 pt-3">
          <div className="text-xs font-medium text-slate-600 mb-2">
            Sample #{latest.index} Non-Random Signal Decomposition (CH4)
          </div>
          <div className="grid grid-cols-2 sm:grid-cols-5 gap-2 text-xs font-mono tabular-nums">
            <div className="bg-slate-50 border border-slate-200 rounded px-2 py-1.5">
              <div className="text-[10px] text-slate-500">Baseline</div>
              <div className="font-semibold text-slate-900">
                {latest.components.baselineCh4.toFixed(3)}%
              </div>
            </div>
            <div className="bg-slate-50 border border-slate-200 rounded px-2 py-1.5">
              <div className="text-[10px] text-slate-500">Trend</div>
              <div className="font-semibold text-slate-900">
                +{latest.components.trendCh4.toFixed(3)}%
              </div>
            </div>
            <div className="bg-slate-50 border border-slate-200 rounded px-2 py-1.5">
              <div className="text-[10px] text-slate-500">Vent Cycle</div>
              <div className="font-semibold text-slate-900">
                {latest.components.cycleCh4 >= 0 ? '+' : ''}
                {latest.components.cycleCh4.toFixed(3)}%
              </div>
            </div>
            <div className="bg-slate-50 border border-slate-200 rounded px-2 py-1.5">
              <div className="text-[10px] text-slate-500">Gaussian Noise</div>
              <div className="font-semibold text-slate-900">
                {latest.components.noiseCh4 >= 0 ? '+' : ''}
                {latest.components.noiseCh4.toFixed(3)}%
              </div>
            </div>
            <div
              className={`border rounded px-2 py-1.5 ${
                latest.components.anomalyCh4 > 0.05
                  ? 'bg-rose-50 border-rose-200'
                  : 'bg-slate-50 border-slate-200'
              }`}
            >
              <div className="text-[10px] text-slate-500">Anomaly</div>
              <div className="font-semibold text-slate-900">
                +{latest.components.anomalyCh4.toFixed(3)}%
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
