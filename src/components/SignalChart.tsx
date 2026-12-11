import React, { useMemo, useRef, useState } from 'react';
import { Camera } from 'lucide-react';
import { EdgeConfig, ProcessedSample } from '../types/telemetry';

export type ChartChannel = 'CH4' | 'CO' | 'O2';

interface SignalChartProps {
  samples: ProcessedSample[];
  config: EdgeConfig;
  channel: ChartChannel;
  onChannelChange: (c: ChartChannel) => void;
  onCaptureSnapshot: () => void;
  title?: string;
  compact?: boolean;
}

export const SignalChart: React.FC<SignalChartProps> = ({
  samples,
  config,
  channel,
  onChannelChange,
  onCaptureSnapshot,
  title = 'Real-Time Gas Signal, Thresholds & Detected Events',
  compact = false,
}) => {
  const [showRollingMean, setShowRollingMean] = useState(true);
  const [hoverIdx, setHoverIdx] = useState<number | null>(null);
  const svgRef = useRef<SVGSVGElement | null>(null);

  const width = 880;
  const height = compact ? 230 : 320;
  const pad = { top: 24, right: 24, bottom: 38, left: 58 };
  const plotW = width - pad.left - pad.right;
  const plotH = height - pad.top - pad.bottom;

  // Show sliding window of latest 60 samples in live view for crisp readability
  const visibleSamples = useMemo(() => samples.slice(-60), [samples]);

  const yDomain = useMemo(() => {
    if (channel === 'CH4') {
      const maxVal = Math.max(
        config.ch4CritThreshold * 1.4,
        ...visibleSamples.map((s) => s.ch4),
        2.2
      );
      return { min: 0, max: Number((Math.ceil(maxVal * 4) / 4).toFixed(2)), unit: '% vol' };
    }
    if (channel === 'CO') {
      const maxVal = Math.max(
        config.coCritThreshold * 1.4,
        ...visibleSamples.map((s) => s.co),
        75
      );
      return { min: 0, max: Math.ceil(maxVal / 10) * 10, unit: 'ppm' };
    }
    const minVal = Math.min(config.o2CritThreshold - 0.8, ...visibleSamples.map((s) => s.o2), 18.2);
    return { min: Number(Math.floor(minVal * 2) / 2), max: 21.2, unit: '% vol' };
  }, [channel, config, visibleSamples]);

  const getVal = (s: ProcessedSample) => {
    if (channel === 'CH4') return s.ch4;
    if (channel === 'CO') return s.co;
    return s.o2;
  };

  const warnVal =
    channel === 'CH4'
      ? config.ch4WarnThreshold
      : channel === 'CO'
        ? config.coWarnThreshold
        : config.o2WarnThreshold;

  const critVal =
    channel === 'CH4'
      ? config.ch4CritThreshold
      : channel === 'CO'
        ? config.coCritThreshold
        : config.o2CritThreshold;

  const yToPx = (val: number) => {
    const ratio = (val - yDomain.min) / (yDomain.max - yDomain.min || 1);
    return pad.top + plotH - Math.max(0, Math.min(1, ratio)) * plotH;
  };

  const xToPx = (idxInVisible: number) => {
    if (visibleSamples.length <= 1) return pad.left;
    return pad.left + (idxInVisible / Math.max(1, visibleSamples.length - 1)) * plotW;
  };

  const signalPath = useMemo(() => {
    if (visibleSamples.length === 0) return '';
    return visibleSamples
      .map((s, i) => `${i === 0 ? 'M' : 'L'} ${xToPx(i).toFixed(1)} ${yToPx(getVal(s)).toFixed(1)}`)
      .join(' ');
  }, [visibleSamples, channel, yDomain]);

  const meanPath = useMemo(() => {
    if (visibleSamples.length === 0 || channel !== 'CH4') return '';
    return visibleSamples
      .map(
        (s, i) =>
          `${i === 0 ? 'M' : 'L'} ${xToPx(i).toFixed(1)} ${yToPx(s.rollingMeanCh4).toFixed(1)}`
      )
      .join(' ');
  }, [visibleSamples, channel, yDomain]);

  const yTicks = useMemo(() => {
    const count = 5;
    const ticks: number[] = [];
    for (let i = 0; i <= count; i++) {
      ticks.push(yDomain.min + ((yDomain.max - yDomain.min) * i) / count);
    }
    return ticks;
  }, [yDomain]);

  const warnY = yToPx(warnVal);
  const critY = yToPx(critVal);

  const handleMouseMove = (e: React.MouseEvent<SVGSVGElement>) => {
    if (!svgRef.current || visibleSamples.length === 0) return;
    const rect = svgRef.current.getBoundingClientRect();
    const relX = ((e.clientX - rect.left) / rect.width) * width;
    if (relX < pad.left || relX > width - pad.right) {
      setHoverIdx(null);
      return;
    }
    const ratio = (relX - pad.left) / plotW;
    const idx = Math.round(ratio * (visibleSamples.length - 1));
    setHoverIdx(Math.max(0, Math.min(visibleSamples.length - 1, idx)));
  };

  const hoveredSample = hoverIdx !== null ? visibleSamples[hoverIdx] : null;
  const latestSample = visibleSamples[visibleSamples.length - 1] ?? null;

  return (
    <div className="bg-white border border-slate-200 rounded-lg p-4">
      <div className="flex flex-wrap items-center justify-between gap-3 mb-3">
        <div>
          <h3 className="text-sm font-semibold text-slate-900">{title}</h3>
          <p className="text-xs text-slate-500 mt-0.5">
            Sliding 60-sample stream · Single-reading edge evaluation ·{' '}
            {visibleSamples.length > 0
              ? `Samples #${visibleSamples[0].index}–#${visibleSamples[visibleSamples.length - 1].index}`
              : 'Waiting for stream start'}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="flex items-center gap-1 p-1 bg-slate-100 rounded-md">
            {(['CH4', 'CO', 'O2'] as ChartChannel[]).map((ch) => (
              <button
                key={ch}
                type="button"
                onClick={() => onChannelChange(ch)}
                className={`px-2.5 py-1 text-xs font-medium rounded transition-colors whitespace-nowrap shrink-0 ${
                  channel === ch
                    ? 'bg-white text-slate-900 shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                {ch === 'CH4' ? 'CH4 (%)' : ch === 'CO' ? 'CO (ppm)' : 'O2 (%)'}
              </button>
            ))}
          </div>

          {channel === 'CH4' && (
            <button
              type="button"
              onClick={() => setShowRollingMean((v) => !v)}
              className={`px-2.5 py-1.5 text-xs font-medium rounded-md border transition-colors whitespace-nowrap shrink-0 ${
                showRollingMean
                  ? 'border-sky-300 bg-sky-50 text-sky-800'
                  : 'border-slate-200 bg-white text-slate-600 hover:text-slate-900'
              }`}
            >
              5-pt Mean {showRollingMean ? 'On' : 'Off'}
            </button>
          )}

          {!compact && (
            <button
              type="button"
              onClick={onCaptureSnapshot}
              disabled={samples.length === 0}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-md border border-slate-200 bg-white text-slate-700 hover:bg-slate-50 disabled:opacity-40 transition-colors whitespace-nowrap shrink-0"
            >
              <Camera className="w-3.5 h-3.5" />
              Capture Figure
            </button>
          )}
        </div>
      </div>

      <div className="relative bg-slate-50/70 border border-slate-200 rounded-md overflow-hidden">
        {/* Live or Hovered Monospace Coordinate Readout */}
        <div className="flex flex-wrap items-center justify-between gap-2 px-3 py-1.5 border-b border-slate-200 bg-white text-[11px] font-mono tabular-nums text-slate-600">
          <div className="flex flex-wrap items-center gap-3">
            {hoveredSample ? (
              <>
                <span className="font-semibold text-slate-900">
                  Probe #{hoveredSample.index}
                </span>
                <span>t={(hoveredSample.timestampMs / 1000).toFixed(0)}s</span>
                <span>CH4={hoveredSample.ch4.toFixed(3)}%</span>
                <span>Mean={hoveredSample.rollingMeanCh4.toFixed(3)}%</span>
                <span>CO={hoveredSample.co.toFixed(1)}ppm</span>
                <span>O2={hoveredSample.o2.toFixed(2)}%</span>
                <span
                  className={
                    hoveredSample.edgeDecision === 'CRITICAL'
                      ? 'text-rose-700 font-semibold'
                      : hoveredSample.edgeDecision === 'WARNING'
                        ? 'text-amber-700 font-semibold'
                        : 'text-emerald-700 font-semibold'
                  }
                >
                  {hoveredSample.edgeDecision}
                </span>
              </>
            ) : latestSample ? (
              <>
                <span className="font-semibold text-slate-900">
                  Latest #{latestSample.index}
                </span>
                <span>CH4={latestSample.ch4.toFixed(3)}%</span>
                <span>dCH4/dt={latestSample.slopeCh4 >= 0 ? '+' : ''}{latestSample.slopeCh4.toFixed(3)}%/s</span>
                <span>CO={latestSample.co.toFixed(1)}ppm</span>
                <span>O2={latestSample.o2.toFixed(2)}%</span>
                <span>
                  Uplink: {latestSample.transmittedToCloud ? `${latestSample.bytesEdge}B (${latestSample.transmissionReason})` : '0B (Edge Suppressed)'}
                </span>
              </>
            ) : (
              <span>Press Start Simulation or Step +1 Sample to stream telemetry.</span>
            )}
          </div>
          <div className="flex items-center gap-3 text-[11px]">
            <span className="inline-flex items-center gap-1 text-blue-700">
              <span className="w-3 h-0.5 bg-blue-600 inline-block" /> Signal
            </span>
            {channel === 'CH4' && showRollingMean && (
              <span className="inline-flex items-center gap-1 text-sky-700">
                <span className="w-3 h-0.5 bg-sky-500 border-b border-dashed inline-block" /> 5-pt Mean
              </span>
            )}
            <span className="inline-flex items-center gap-1 text-amber-700">▲ Warn</span>
            <span className="inline-flex items-center gap-1 text-rose-700">✖ Critical</span>
          </div>
        </div>

        <svg
          ref={svgRef}
          viewBox={`0 0 ${width} ${height}`}
          className="w-full h-auto block cursor-crosshair select-none"
          onMouseMove={handleMouseMove}
          onMouseLeave={() => setHoverIdx(null)}
          role="img"
          aria-label={`Live ${channel} telemetry signal chart with thresholds and detected events`}
        >
          {/* Hazard Background Bands */}
          {channel !== 'O2' ? (
            <>
              <rect
                x={pad.left}
                y={pad.top}
                width={plotW}
                height={Math.max(0, critY - pad.top)}
                fill="rgba(220, 38, 38, 0.06)"
              />
              <rect
                x={pad.left}
                y={critY}
                width={plotW}
                height={Math.max(0, warnY - critY)}
                fill="rgba(217, 119, 6, 0.06)"
              />
            </>
          ) : (
            <>
              <rect
                x={pad.left}
                y={critY}
                width={plotW}
                height={Math.max(0, pad.top + plotH - critY)}
                fill="rgba(220, 38, 38, 0.06)"
              />
              <rect
                x={pad.left}
                y={warnY}
                width={plotW}
                height={Math.max(0, critY - warnY)}
                fill="rgba(217, 119, 6, 0.06)"
              />
            </>
          )}

          {/* Grid Lines & Y-Axis Ticks */}
          {yTicks.map((tick, idx) => {
            const y = yToPx(tick);
            return (
              <g key={idx}>
                <line
                  x1={pad.left}
                  y1={y}
                  x2={pad.left + plotW}
                  y2={y}
                  stroke="#E2E8F0"
                  strokeWidth="1"
                />
                <text
                  x={pad.left - 8}
                  y={y + 4}
                  textAnchor="end"
                  className="fill-slate-500 text-[10px] font-mono"
                >
                  {channel === 'CO' ? tick.toFixed(0) : tick.toFixed(2)}
                </text>
              </g>
            );
          })}

          {/* Y-Axis Unit Label */}
          <text
            x={16}
            y={pad.top + plotH / 2}
            textAnchor="middle"
            transform={`rotate(-90 16 ${pad.top + plotH / 2})`}
            className="fill-slate-500 text-[10px] font-mono"
          >
            {channel} ({yDomain.unit})
          </text>

          {/* Threshold Lines */}
          <line
            x1={pad.left}
            y1={warnY}
            x2={pad.left + plotW}
            y2={warnY}
            stroke="#D97706"
            strokeWidth="1.5"
            strokeDasharray="6 4"
          />
          <text
            x={pad.left + 6}
            y={warnY - 5}
            className="fill-amber-700 text-[10px] font-mono font-semibold"
          >
            ▲ Warning Threshold ({channel === 'CO' ? `${warnVal} ppm` : `${warnVal.toFixed(2)}%`})
          </text>

          <line
            x1={pad.left}
            y1={critY}
            x2={pad.left + plotW}
            y2={critY}
            stroke="#DC2626"
            strokeWidth="1.5"
            strokeDasharray="4 3"
          />
          <text
            x={pad.left + 6}
            y={critY - 5}
            className="fill-rose-700 text-[10px] font-mono font-semibold"
          >
            ✖ Critical Threshold ({channel === 'CO' ? `${critVal} ppm` : `${critVal.toFixed(2)}%`})
          </text>

          {/* Axes */}
          <line
            x1={pad.left}
            y1={pad.top}
            x2={pad.left}
            y2={pad.top + plotH}
            stroke="#94A3B8"
            strokeWidth="1"
          />
          <line
            x1={pad.left}
            y1={pad.top + plotH}
            x2={pad.left + plotW}
            y2={pad.top + plotH}
            stroke="#94A3B8"
            strokeWidth="1"
          />

          {/* Rolling Mean Curve */}
          {channel === 'CH4' && showRollingMean && meanPath && (
            <path
              d={meanPath}
              fill="none"
              stroke="#0284C7"
              strokeWidth="1.6"
              strokeDasharray="3 3"
              opacity={0.85}
            />
          )}

          {/* Primary Raw Signal Curve */}
          {signalPath && (
            <path
              d={signalPath}
              fill="none"
              stroke="#1D4ED8"
              strokeWidth="2.2"
              strokeLinejoin="round"
              strokeLinecap="round"
            />
          )}

          {/* Detected Event Markers along the Signal */}
          {visibleSamples.map((s, i) => {
            const x = xToPx(i);
            const y = yToPx(getVal(s));
            const prev = i > 0 ? visibleSamples[i - 1] : null;
            const isTransition = !prev || prev.edgeDecision !== s.edgeDecision;

            if (s.edgeDecision === 'CRITICAL' && (isTransition || i % 3 === 0)) {
              return (
                <g key={s.index} transform={`translate(${x}, ${y})`}>
                  <circle r={4.5} fill="#DC2626" stroke="#FFFFFF" strokeWidth="1.5" />
                  {isTransition && (
                    <text
                      y={-10}
                      textAnchor="middle"
                      className="fill-rose-700 text-[9px] font-mono font-semibold"
                    >
                      ✖ CRIT #{s.index}
                    </text>
                  )}
                </g>
              );
            }
            if (s.edgeDecision === 'WARNING' && (isTransition || i % 4 === 0)) {
              return (
                <g key={s.index} transform={`translate(${x}, ${y})`}>
                  <polygon
                    points="0,-5 4.5,3.5 -4.5,3.5"
                    fill="#D97706"
                    stroke="#FFFFFF"
                    strokeWidth="1"
                  />
                  {isTransition && (
                    <text
                      y={-10}
                      textAnchor="middle"
                      className="fill-amber-700 text-[9px] font-mono font-semibold"
                    >
                      ▲ WARN #{s.index}
                    </text>
                  )}
                </g>
              );
            }
            return null;
          })}

          {/* X-Axis Sample Labels */}
          {visibleSamples.map((s, i) => {
            const step = Math.max(1, Math.floor(visibleSamples.length / 8));
            if (i % step !== 0 && i !== visibleSamples.length - 1) return null;
            const x = xToPx(i);
            return (
              <text
                key={`xt-${s.index}`}
                x={x}
                y={pad.top + plotH + 16}
                textAnchor="middle"
                className="fill-slate-500 text-[10px] font-mono"
              >
                #{s.index}
              </text>
            );
          })}

          <text
            x={pad.left + plotW / 2}
            y={height - 6}
            textAnchor="middle"
            className="fill-slate-500 text-[10px] font-mono"
          >
            Sample Index (1 reading / tick · 1.0 Hz physical cadence)
          </text>

          {/* Interactive Crosshair */}
          {hoveredSample && hoverIdx !== null && (
            <g>
              <line
                x1={xToPx(hoverIdx)}
                y1={pad.top}
                x2={xToPx(hoverIdx)}
                y2={pad.top + plotH}
                stroke="#475569"
                strokeWidth="1"
                strokeDasharray="3 3"
              />
              <line
                x1={pad.left}
                y1={yToPx(getVal(hoveredSample))}
                x2={pad.left + plotW}
                y2={yToPx(getVal(hoveredSample))}
                stroke="#475569"
                strokeWidth="1"
                strokeDasharray="3 3"
              />
              <circle
                cx={xToPx(hoverIdx)}
                cy={yToPx(getVal(hoveredSample))}
                r={5}
                fill="#0F172A"
                stroke="#FFFFFF"
                strokeWidth="2"
              />
            </g>
          )}
        </svg>
      </div>
    </div>
  );
};
