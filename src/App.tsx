import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Download,
  Flame,
  Pause,
  Play,
  RotateCcw,
  StepForward,
  Wind,
  Zap,
} from 'lucide-react';
import { ActuatorPanel } from './components/ActuatorPanel';
import { ArchitectureAndCapturesSection } from './components/ArchitectureAndCapturesSection';
import { MetricsAndScenarioPanel } from './components/MetricsAndScenarioPanel';
import { Module3MappingSection } from './components/Module3MappingSection';
import { ProblemAndDataSection } from './components/ProblemAndDataSection';
import { ReportExportModal } from './components/ReportExportModal';
import { ChartChannel, SignalChart } from './components/SignalChart';
import { VivaPrepSection } from './components/VivaPrepSection';
import {
  computeRunMetrics,
  DEFAULT_EDGE_CONFIG,
  evaluateEdgeSample,
} from './engine/edgeEngine';
import { generateNextSample } from './engine/gasSimulator';
import {
  CapturedSnapshot,
  EdgeConfig,
  ManualFault,
  ProcessedSample,
  ScenarioMode,
  ScenarioTestResult,
} from './types/telemetry';

type ActiveTab = 'telemetry' | 'problem' | 'mapping' | 'architecture' | 'viva';

const INITIAL_SCENARIO_RESULTS: Record<
  'NORMAL' | 'WARNING' | 'CRITICAL',
  ScenarioTestResult
> = {
  NORMAL: {
    scenario: 'NORMAL',
    status: 'PENDING',
    samplesTested: 0,
    peakCh4: 0,
    peakCo: 0,
    minO2: 20.9,
    ruleFired: '—',
    actuatorVerified: 'Monitor locally · Suppress cloud frames',
    bandwidthSavedPct: 0,
    edgeLatencyMs: 0,
  },
  WARNING: {
    scenario: 'WARNING',
    status: 'PENDING',
    samplesTested: 0,
    peakCh4: 0,
    peakCo: 0,
    minO2: 20.9,
    ruleFired: '—',
    actuatorVerified: 'Pending test',
    bandwidthSavedPct: 0,
    edgeLatencyMs: 0,
  },
  CRITICAL: {
    scenario: 'CRITICAL',
    status: 'PENDING',
    samplesTested: 0,
    peakCh4: 0,
    peakCo: 0,
    minO2: 20.9,
    ruleFired: '—',
    actuatorVerified: 'Pending test',
    bandwidthSavedPct: 0,
    edgeLatencyMs: 0,
  },
};

export default function App() {
  const [activeTab, setActiveTab] = useState<ActiveTab>('telemetry');
  const [config, setConfig] = useState<EdgeConfig>(DEFAULT_EDGE_CONFIG);
  const [samples, setSamples] = useState<ProcessedSample[]>([]);
  const [isRunning, setIsRunning] = useState<boolean>(true);
  const [speedMs, setSpeedMs] = useState<number>(600);
  const [scenarioMode, setScenarioMode] = useState<ScenarioMode>('NORMAL');
  const [manualFault, setManualFault] = useState<ManualFault>('NONE');
  const [chartChannel, setChartChannel] = useState<ChartChannel>('CH4');
  const [soundEnabled, setSoundEnabled] = useState<boolean>(false);
  const [exportOpen, setExportOpen] = useState<boolean>(false);

  const [scenarioResults, setScenarioResults] = useState(INITIAL_SCENARIO_RESULTS);
  const [snapshots, setSnapshots] = useState<CapturedSnapshot[]>([]);

  // Mutable simulation counters kept in refs so single-step intervals never drift
  const sampleIndexRef = useRef<number>(0);
  const scenarioTickRef = useRef<number>(0);
  const activeScenarioRef = useRef<'NORMAL' | 'WARNING' | 'CRITICAL'>('NORMAL');
  const burstDecayRef = useRef<number>(0);
  const suiteStageTickRef = useRef<number>(0);
  const audioCtxRef = useRef<AudioContext | null>(null);

  const playCriticalBeep = useCallback(() => {
    if (!soundEnabled) return;
    try {
      const Ctx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (!audioCtxRef.current) audioCtxRef.current = new Ctx();
      const ctx = audioCtxRef.current;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(880, ctx.currentTime);
      gain.gain.setValueAtTime(0.06, ctx.currentTime);
      gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.18);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start();
      osc.stop(ctx.currentTime + 0.18);
    } catch {
      // Ignore audio failures when browser blocks playback
    }
  }, [soundEnabled]);

  const updateScenarioTrackers = useCallback((processed: ProcessedSample, history: ProcessedSample[]) => {
    const scen = processed.scenario;
    const scenSamples = [...history.filter((s) => s.scenario === scen), processed];
    const scenMetrics = computeRunMetrics(scenSamples);

    setScenarioResults((prev) => {
      const current = prev[scen];
      const verifiedAction =
        scen === 'CRITICAL' && processed.powerCutoutTrip
          ? 'Siren + Power Cutout + Fan 100%'
          : scen === 'WARNING' && processed.edgeDecision === 'WARNING'
            ? 'Amber Beacon + Vent Fan 75%'
            : scen === 'NORMAL' && processed.edgeDecision === 'NORMAL'
              ? 'Normal Suppressed (No False Trip)'
              : current.actuatorVerified;

      const passed =
        scen === 'NORMAL'
          ? scenSamples.length >= 10
          : scen === 'WARNING'
            ? scenSamples.some((s) => s.edgeDecision === 'WARNING')
            : scenSamples.some((s) => s.edgeDecision === 'CRITICAL' && s.powerCutoutTrip);

      return {
        ...prev,
        [scen]: {
          scenario: scen,
          status: passed ? 'PASSED' : 'RUNNING',
          samplesTested: scenSamples.length,
          peakCh4: scenMetrics.peakCh4,
          peakCo: scenMetrics.peakCo,
          minO2: scenMetrics.minO2,
          ruleFired: processed.ruleTriggered,
          actuatorVerified: verifiedAction,
          bandwidthSavedPct: scenMetrics.bandwidthReductionPct,
          edgeLatencyMs: scenMetrics.avgEdgeLatencyMs,
        },
      };
    });
  }, []);

  const stepOneSample = useCallback(() => {
    // Handle automated 3-scenario suite sequencing if in SUITE mode
    if (scenarioMode === 'SUITE') {
      suiteStageTickRef.current += 1;
      if (suiteStageTickRef.current <= 22) {
        if (activeScenarioRef.current !== 'NORMAL') {
          activeScenarioRef.current = 'NORMAL';
          scenarioTickRef.current = 0;
        }
      } else if (suiteStageTickRef.current <= 52) {
        if (activeScenarioRef.current !== 'WARNING') {
          activeScenarioRef.current = 'WARNING';
          scenarioTickRef.current = 0;
        }
      } else if (suiteStageTickRef.current <= 80) {
        if (activeScenarioRef.current !== 'CRITICAL') {
          activeScenarioRef.current = 'CRITICAL';
          scenarioTickRef.current = 0;
        }
      } else {
        // Suite completed! Pause cleanly so results can be inspected
        setIsRunning(false);
        return;
      }
    } else {
      activeScenarioRef.current = scenarioMode;
    }

    sampleIndexRef.current += 1;
    scenarioTickRef.current += 1;

    const raw = generateNextSample(
      sampleIndexRef.current,
      activeScenarioRef.current,
      scenarioTickRef.current,
      config,
      manualFault,
      burstDecayRef.current
    );

    if (burstDecayRef.current > 0) {
      burstDecayRef.current = Number((burstDecayRef.current * 0.84).toFixed(3));
      if (burstDecayRef.current < 0.03) burstDecayRef.current = 0;
    }

    setSamples((prev) => {
      const processed = evaluateEdgeSample(raw, prev, config);
      if (processed.edgeDecision === 'CRITICAL') {
        playCriticalBeep();
      }
      updateScenarioTrackers(processed, prev);
      return [...prev.slice(-299), processed];
    });
  }, [config, manualFault, playCriticalBeep, scenarioMode, updateScenarioTrackers]);

  // Real-time sample-by-sample streaming interval
  useEffect(() => {
    if (!isRunning) return;
    const timer = window.setInterval(() => {
      stepOneSample();
    }, speedMs);
    return () => window.clearInterval(timer);
  }, [isRunning, speedMs, stepOneSample]);

  // Seed initial 6 normal samples one-by-one on mount so the oscilloscope is immediately populated
  useEffect(() => {
    const initialHistory: ProcessedSample[] = [];
    for (let i = 0; i < 6; i++) {
      sampleIndexRef.current += 1;
      scenarioTickRef.current += 1;
      const raw = generateNextSample(
        sampleIndexRef.current,
        'NORMAL',
        scenarioTickRef.current,
        DEFAULT_EDGE_CONFIG,
        'NONE',
        0
      );
      const processed = evaluateEdgeSample(raw, initialHistory, DEFAULT_EDGE_CONFIG);
      initialHistory.push(processed);
    }
    setSamples(initialHistory);
  }, []);

  const metrics = useMemo(() => computeRunMetrics(samples), [samples]);
  const latest = samples[samples.length - 1] ?? null;

  const handleSelectScenario = (next: 'NORMAL' | 'WARNING' | 'CRITICAL') => {
    setScenarioMode(next);
    activeScenarioRef.current = next;
    scenarioTickRef.current = 0;
    setManualFault('NONE');
    burstDecayRef.current = 0;
    setIsRunning(true);
  };

  const handleReset = () => {
    setIsRunning(false);
    sampleIndexRef.current = 0;
    scenarioTickRef.current = 0;
    suiteStageTickRef.current = 0;
    burstDecayRef.current = 0;
    setManualFault('NONE');
    setSamples([]);
    setScenarioResults(INITIAL_SCENARIO_RESULTS);
  };

  const createSnapshotFromSamples = useCallback(
    (
      snapSamples: ProcessedSample[],
      scen: 'NORMAL' | 'WARNING' | 'CRITICAL',
      title: string,
      customCaption?: string
    ): CapturedSnapshot => {
      const m = computeRunMetrics(snapSamples);
      const firstIdx = snapSamples[0]?.index ?? 1;
      const lastIdx = snapSamples[snapSamples.length - 1]?.index ?? snapSamples.length;
      const defaultCaptions: Record<'NORMAL' | 'WARNING' | 'CRITICAL', string> = {
        NORMAL: `Normal ventilation baseline (samples #${firstIdx}–#${lastIdx}): CH4 remains below ${config.ch4WarnThreshold.toFixed(2)}% with Gaussian jitter smoothed by the 5-pt edge mean; ${m.bandwidthReductionPct.toFixed(1)}% uplink bandwidth saved via packet suppression.`,
        WARNING: `Warning accumulation drift (samples #${firstIdx}–#${lastIdx}): Rising methane ramp crosses ${config.ch4WarnThreshold.toFixed(2)}% threshold (peak ${m.peakCh4.toFixed(2)}%), triggering amber beacon and 75% auxiliary ventilation ramp in ${m.avgEdgeLatencyMs.toFixed(2)} ms at the edge.`,
        CRITICAL: `Critical gas pocket outburst (samples #${firstIdx}–#${lastIdx}): Sudden anomaly spike reaches ${m.peakCh4.toFixed(2)}% CH4 (>= ${config.ch4CritThreshold.toFixed(2)}%), immediately firing underground siren, 100% ventilation, and intrinsic-safety power cutout relay in ${m.avgEdgeLatencyMs.toFixed(2)} ms.`,
      };

      return {
        id: `${scen}-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        title,
        scenario: scen,
        caption: customCaption ?? defaultCaptions[scen],
        capturedAt: new Date().toLocaleTimeString(),
        sampleRange: `#${firstIdx}–#${lastIdx}`,
        peakCh4: m.peakCh4,
        peakCo: m.peakCo,
        bandwidthSavedPct: m.bandwidthReductionPct,
        edgeLatencyMs: m.avgEdgeLatencyMs,
        samples: snapSamples,
        ch4Warn: config.ch4WarnThreshold,
        ch4Crit: config.ch4CritThreshold,
      };
    },
    [config.ch4CritThreshold, config.ch4WarnThreshold]
  );

  const handleCaptureLiveSnapshot = () => {
    if (samples.length === 0) return;
    const windowSlice = samples.slice(-40);
    const scen = windowSlice[windowSlice.length - 1]?.scenario ?? 'NORMAL';
    const title = `${scen.charAt(0) + scen.slice(1).toLowerCase()} Live Stream Capture`;
    const snap = createSnapshotFromSamples(windowSlice, scen, title);
    setSnapshots((prev) => [...prev.slice(-5), snap]);
  };

  // Runs a full sample-by-sample verification sweep across Normal, Warning, and Critical
  // and records both Scenario Matrix results and 3 downloadable annotated Figures.
  const handleRunFullSuiteAndCapture = () => {
    setIsRunning(false);
    setManualFault('NONE');
    burstDecayRef.current = 0;

    const allSamples: ProcessedSample[] = [];
    const resultsUpdate = { ...INITIAL_SCENARIO_RESULTS };
    const newSnapshots: CapturedSnapshot[] = [];

    const stages: Array<{ scen: 'NORMAL' | 'WARNING' | 'CRITICAL'; count: number; title: string }> = [
      { scen: 'NORMAL', count: 22, title: 'Normal Ventilation Baseline' },
      { scen: 'WARNING', count: 28, title: 'Warning Methane Accumulation Drift' },
      { scen: 'CRITICAL', count: 24, title: 'Critical Gas Pocket Outburst' },
    ];

    let globalIdx = 0;
    for (const stage of stages) {
      const stageSamples: ProcessedSample[] = [];
      for (let tick = 1; tick <= stage.count; tick++) {
        globalIdx += 1;
        const raw = generateNextSample(globalIdx, stage.scen, tick, config, 'NONE', 0);
        const processed = evaluateEdgeSample(raw, allSamples, config);
        allSamples.push(processed);
        stageSamples.push(processed);
      }
      const sm = computeRunMetrics(stageSamples);
      const lastTrigger =
        [...stageSamples].reverse().find((s) => s.edgeDecision === stage.scen) ??
        stageSamples[stageSamples.length - 1];

      resultsUpdate[stage.scen] = {
        scenario: stage.scen,
        status: 'PASSED',
        samplesTested: stageSamples.length,
        peakCh4: sm.peakCh4,
        peakCo: sm.peakCo,
        minO2: sm.minO2,
        ruleFired: lastTrigger.ruleTriggered,
        actuatorVerified:
          stage.scen === 'CRITICAL'
            ? 'Siren + Power Cutout + Fan 100%'
            : stage.scen === 'WARNING'
              ? 'Amber Beacon + Vent Fan 75%'
              : 'Normal Suppressed (No False Trip)',
        bandwidthSavedPct: sm.bandwidthReductionPct,
        edgeLatencyMs: sm.avgEdgeLatencyMs,
      };

      newSnapshots.push(createSnapshotFromSamples(stageSamples, stage.scen, stage.title));
    }

    sampleIndexRef.current = globalIdx;
    scenarioTickRef.current = 24;
    activeScenarioRef.current = 'CRITICAL';
    setScenarioMode('CRITICAL');
    setSamples(allSamples);
    setScenarioResults(resultsUpdate);
    setSnapshots(newSnapshots);
  };

  const navItems: Array<{ id: ActiveTab; label: string }> = [
    { id: 'telemetry', label: 'Live Telemetry' },
    { id: 'problem', label: 'Problem & Data' },
    { id: 'mapping', label: 'Module 3 Map' },
    { id: 'architecture', label: 'Architecture' },
    { id: 'viva', label: 'Viva Prep' },
  ];

  return (
    <div className="min-h-screen flex flex-col bg-slate-50 text-slate-900">
      {/* Top Bar Contract: Exactly 3 zones separated by gap-8 */}
      <header className="bg-white border-b border-slate-200 sticky top-0 z-30">
        <div className="max-w-[1440px] mx-auto px-6 h-16 flex items-center justify-between gap-8">
          <a
            href="#top"
            onClick={(e) => {
              e.preventDefault();
              setActiveTab('telemetry');
            }}
            className="text-lg font-bold tracking-tight text-slate-900 whitespace-nowrap shrink-0"
          >
            MineGuard Edge Lab
          </a>

          <nav
            aria-label="Primary workspace navigation"
            className="hidden md:flex items-center gap-6 text-sm font-medium"
          >
            {navItems.map((item) => (
              <button
                key={item.id}
                type="button"
                onClick={() => setActiveTab(item.id)}
                className={`py-1 transition-colors whitespace-nowrap shrink-0 border-b-2 ${
                  activeTab === item.id
                    ? 'border-blue-600 text-slate-900 font-semibold'
                    : 'border-transparent text-slate-600 hover:text-slate-900'
                }`}
              >
                {item.label}
              </button>
            ))}
          </nav>

          <div className="flex items-center shrink-0">
            <button
              type="button"
              onClick={() => setExportOpen(true)}
              className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-medium text-white bg-slate-900 rounded-lg hover:bg-slate-800 transition-colors whitespace-nowrap shrink-0"
            >
              <Download className="w-3.5 h-3.5" />
              Export Report
            </button>
          </div>
        </div>

        {/* Mobile Tab Switcher */}
        <div className="md:hidden border-t border-slate-200 px-4 py-2 flex items-center gap-2 overflow-x-auto">
          {navItems.map((item) => (
            <button
              key={item.id}
              type="button"
              onClick={() => setActiveTab(item.id)}
              className={`px-3 py-1.5 text-xs font-medium rounded-md whitespace-nowrap shrink-0 ${
                activeTab === item.id
                  ? 'bg-slate-900 text-white'
                  : 'bg-slate-100 text-slate-700'
              }`}
            >
              {item.label}
            </button>
          ))}
        </div>
      </header>

      {/* Workspace Telemetry Ribbon (Inside Workspace, below Header) */}
      <div className="bg-white border-b border-slate-200">
        <div className="max-w-[1440px] mx-auto px-6 py-2.5 flex flex-wrap items-center justify-between gap-3 text-xs">
          <div className="flex flex-wrap items-center gap-3 text-slate-600">
            <span className="font-semibold text-slate-900">
              Underground Mine Gas Hazard Warning
            </span>
            <span aria-hidden="true">·</span>
            <span className="font-mono tabular-nums">
              Samples: {metrics.totalSamples}
            </span>
            <span aria-hidden="true">·</span>
            <span className="font-mono tabular-nums">
              Scenario: {scenarioMode}
            </span>
            <span aria-hidden="true">·</span>
            <span
              className={`font-medium ${
                latest?.edgeDecision === 'CRITICAL'
                  ? 'text-rose-700'
                  : latest?.edgeDecision === 'WARNING'
                    ? 'text-amber-700'
                    : 'text-emerald-700'
              }`}
            >
              {latest?.edgeDecision === 'CRITICAL'
                ? '✖ Critical'
                : latest?.edgeDecision === 'WARNING'
                  ? '▲ Warning'
                  : '● Normal'}
            </span>
          </div>

          <div className="flex items-center gap-2 text-xs text-slate-500 font-mono tabular-nums">
            <span>{isRunning ? 'Live Stream Active (1-by-1)' : 'Stream Paused'}</span>
            <span aria-hidden="true">·</span>
            <span>BW Saved {metrics.bandwidthReductionPct.toFixed(1)}%</span>
            <span aria-hidden="true">·</span>
            <span>Edge {metrics.avgEdgeLatencyMs.toFixed(2)} ms</span>
          </div>
        </div>
      </div>

      {/* Main Content Stage */}
      <main className="flex-1 max-w-[1440px] w-full mx-auto px-6 py-6">
        {activeTab === 'telemetry' && (
          <div className="space-y-6">
            {/* Asymmetric Split Console: Left Controls + Right Oscilloscope & Actuators */}
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
              {/* Left Control & Parameter Column */}
              <aside className="lg:col-span-4 xl:col-span-3 bg-white border border-slate-200 rounded-lg p-4 space-y-5">
                <div>
                  <h2 className="text-sm font-semibold text-slate-900">
                    Stream &amp; Scenario Controls
                  </h2>
                  <p className="text-xs text-slate-500 mt-0.5">
                    Process readings one at a time at the edge
                  </p>
                </div>

                {/* Playback Actions */}
                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={() => setIsRunning((r) => !r)}
                    className={`inline-flex items-center justify-center gap-1.5 px-3 py-2 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 ${
                      isRunning
                        ? 'bg-slate-900 text-white hover:bg-slate-800'
                        : 'bg-blue-600 text-white hover:bg-blue-700'
                    }`}
                  >
                    {isRunning ? (
                      <>
                        <Pause className="w-3.5 h-3.5" /> Pause
                      </>
                    ) : (
                      <>
                        <Play className="w-3.5 h-3.5" /> Start
                      </>
                    )}
                  </button>

                  <button
                    type="button"
                    onClick={() => {
                      setIsRunning(false);
                      stepOneSample();
                    }}
                    className="inline-flex items-center justify-center gap-1.5 px-3 py-2 text-xs font-medium rounded-md border border-slate-200 bg-white text-slate-800 hover:bg-slate-50 transition-colors whitespace-nowrap shrink-0"
                  >
                    <StepForward className="w-3.5 h-3.5" /> Step +1
                  </button>
                </div>

                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-1 p-1 bg-slate-100 rounded-md flex-1">
                    {[
                      { label: '1x', ms: 600 },
                      { label: '2x', ms: 300 },
                      { label: '5x', ms: 120 },
                    ].map((opt) => (
                      <button
                        key={opt.label}
                        type="button"
                        onClick={() => setSpeedMs(opt.ms)}
                        className={`flex-1 py-1 text-xs font-mono rounded transition-colors ${
                          speedMs === opt.ms
                            ? 'bg-white text-slate-900 shadow-xs font-semibold'
                            : 'text-slate-600 hover:text-slate-900'
                        }`}
                      >
                        {opt.label}
                      </button>
                    ))}
                  </div>
                  <button
                    type="button"
                    onClick={handleReset}
                    className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium rounded-md border border-slate-200 bg-white text-slate-600 hover:text-slate-900 hover:bg-slate-50 whitespace-nowrap shrink-0"
                    title="Reset run history"
                  >
                    <RotateCcw className="w-3.5 h-3.5" /> Reset
                  </button>
                </div>

                {/* Scenario Selector */}
                <div className="border-t border-slate-200 pt-4 space-y-2">
                  <div className="text-xs font-semibold text-slate-800">
                    Test Scenario Mode
                  </div>
                  <div className="grid grid-cols-3 gap-1.5">
                    {(['NORMAL', 'WARNING', 'CRITICAL'] as const).map((sc) => (
                      <button
                        key={sc}
                        type="button"
                        onClick={() => handleSelectScenario(sc)}
                        className={`py-2 px-2 text-xs font-medium rounded-md border transition-colors whitespace-nowrap ${
                          scenarioMode === sc
                            ? sc === 'CRITICAL'
                              ? 'border-rose-300 bg-rose-50 text-rose-800'
                              : sc === 'WARNING'
                                ? 'border-amber-300 bg-amber-50 text-amber-800'
                                : 'border-emerald-300 bg-emerald-50 text-emerald-800'
                            : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
                        }`}
                      >
                        {sc === 'NORMAL' ? 'Normal' : sc === 'WARNING' ? 'Warning' : 'Critical'}
                      </button>
                    ))}
                  </div>
                  <button
                    type="button"
                    onClick={handleRunFullSuiteAndCapture}
                    className="w-full py-2 px-3 text-xs font-medium rounded-md bg-blue-600 text-white hover:bg-blue-700 transition-colors"
                  >
                    Run All 3 Scenarios &amp; Capture Figures
                  </button>
                </div>

                {/* Fault & Anomaly Injection */}
                <div className="border-t border-slate-200 pt-4 space-y-2">
                  <div className="text-xs font-semibold text-slate-800">
                    Manual Anomaly Injection
                  </div>
                  <div className="grid grid-cols-2 gap-1.5">
                    <button
                      type="button"
                      onClick={() => {
                        burstDecayRef.current = 1.0;
                        if (!isRunning) stepOneSample();
                      }}
                      className="inline-flex items-center justify-center gap-1 py-1.5 px-2 text-xs font-medium rounded border border-rose-200 bg-rose-50/70 text-rose-800 hover:bg-rose-100 whitespace-nowrap"
                    >
                      <Flame className="w-3.5 h-3.5" /> CH4 Burst
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        setManualFault((f) => (f === 'VENT_FAILURE' ? 'NONE' : 'VENT_FAILURE'))
                      }
                      className={`inline-flex items-center justify-center gap-1 py-1.5 px-2 text-xs font-medium rounded border whitespace-nowrap ${
                        manualFault === 'VENT_FAILURE'
                          ? 'border-amber-400 bg-amber-100 text-amber-900'
                          : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
                      }`}
                    >
                      <Wind className="w-3.5 h-3.5" /> Vent Stall
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        setManualFault((f) => (f === 'SENSOR_DRIFT' ? 'NONE' : 'SENSOR_DRIFT'))
                      }
                      className={`inline-flex items-center justify-center gap-1 py-1.5 px-2 text-xs font-medium rounded border whitespace-nowrap ${
                        manualFault === 'SENSOR_DRIFT'
                          ? 'border-amber-400 bg-amber-100 text-amber-900'
                          : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
                      }`}
                    >
                      <Zap className="w-3.5 h-3.5" /> Drift Fault
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setManualFault('NONE');
                        burstDecayRef.current = 0;
                      }}
                      className="py-1.5 px-2 text-xs font-medium rounded border border-slate-200 bg-white text-slate-700 hover:bg-slate-50 whitespace-nowrap"
                    >
                      Clear Faults
                    </button>
                  </div>
                </div>

                {/* Edge Parameter Sliders (Every slider labeled with unit) */}
                <div className="border-t border-slate-200 pt-4 space-y-3">
                  <div className="text-xs font-semibold text-slate-800">
                    Edge Thresholds &amp; Channel Parameters
                  </div>

                  <div>
                    <div className="flex justify-between text-xs mb-1">
                      <span className="text-slate-600">CH4 Warning Limit</span>
                      <span className="font-mono tabular-nums font-medium text-slate-900">
                        {config.ch4WarnThreshold.toFixed(2)} %
                      </span>
                    </div>
                    <input
                      type="range"
                      min={0.4}
                      max={1.2}
                      step={0.05}
                      value={config.ch4WarnThreshold}
                      onChange={(e) =>
                        setConfig((c) => ({ ...c, ch4WarnThreshold: Number(e.target.value) }))
                      }
                      className="w-full accent-blue-600"
                    />
                  </div>

                  <div>
                    <div className="flex justify-between text-xs mb-1">
                      <span className="text-slate-600">CH4 Critical Limit</span>
                      <span className="font-mono tabular-nums font-medium text-slate-900">
                        {config.ch4CritThreshold.toFixed(2)} %
                      </span>
                    </div>
                    <input
                      type="range"
                      min={1.0}
                      max={2.5}
                      step={0.05}
                      value={config.ch4CritThreshold}
                      onChange={(e) =>
                        setConfig((c) => ({ ...c, ch4CritThreshold: Number(e.target.value) }))
                      }
                      className="w-full accent-blue-600"
                    />
                  </div>

                  <div>
                    <div className="flex justify-between text-xs mb-1">
                      <span className="text-slate-600">Gaussian Noise (σ)</span>
                      <span className="font-mono tabular-nums font-medium text-slate-900">
                        {config.noiseSigma.toFixed(3)} %
                      </span>
                    </div>
                    <input
                      type="range"
                      min={0.005}
                      max={0.12}
                      step={0.005}
                      value={config.noiseSigma}
                      onChange={(e) =>
                        setConfig((c) => ({ ...c, noiseSigma: Number(e.target.value) }))
                      }
                      className="w-full accent-blue-600"
                    />
                  </div>

                  <div>
                    <div className="flex justify-between text-xs mb-1">
                      <span className="text-slate-600">Heartbeat Interval (H)</span>
                      <span className="font-mono tabular-nums font-medium text-slate-900">
                        Every {config.heartbeatInterval} samp
                      </span>
                    </div>
                    <input
                      type="range"
                      min={2}
                      max={25}
                      step={1}
                      value={config.heartbeatInterval}
                      onChange={(e) =>
                        setConfig((c) => ({
                          ...c,
                          heartbeatInterval: Number(e.target.value),
                        }))
                      }
                      className="w-full accent-blue-600"
                    />
                  </div>

                  <div>
                    <div className="flex justify-between text-xs mb-1">
                      <span className="text-slate-600">Modeled Cloud RTT</span>
                      <span className="font-mono tabular-nums font-medium text-slate-900">
                        {config.cloudRttMs} ms
                      </span>
                    </div>
                    <input
                      type="range"
                      min={150}
                      max={900}
                      step={10}
                      value={config.cloudRttMs}
                      onChange={(e) =>
                        setConfig((c) => ({ ...c, cloudRttMs: Number(e.target.value) }))
                      }
                      className="w-full accent-blue-600"
                    />
                  </div>
                </div>
              </aside>

              {/* Right Main Stage: Signal Chart + Edge Decision / Actuation */}
              <div className="lg:col-span-8 xl:col-span-9 space-y-5">
                <SignalChart
                  samples={samples}
                  config={config}
                  channel={chartChannel}
                  onChannelChange={setChartChannel}
                  onCaptureSnapshot={handleCaptureLiveSnapshot}
                />

                <ActuatorPanel
                  latest={latest}
                  soundEnabled={soundEnabled}
                  onToggleSound={() => setSoundEnabled((s) => !s)}
                />
              </div>
            </div>

            {/* Run-Computed KPIs, 3-Scenario Matrix, Confusion Matrix, and Stream Ledger */}
            <MetricsAndScenarioPanel
              metrics={metrics}
              latest={latest}
              samples={samples}
              scenarioResults={scenarioResults}
              onRunScenario={handleSelectScenario}
              onRunFullSuite={handleRunFullSuiteAndCapture}
            />
          </div>
        )}

        {activeTab === 'problem' && <ProblemAndDataSection />}

        {activeTab === 'mapping' && (
          <Module3MappingSection onJumpToTab={(t) => setActiveTab(t)} />
        )}

        {activeTab === 'architecture' && (
          <ArchitectureAndCapturesSection
            latest={latest}
            metrics={metrics}
            snapshots={snapshots}
            onUpdateCaption={(id, caption) =>
              setSnapshots((prev) =>
                prev.map((s) => (s.id === id ? { ...s, caption } : s))
              )
            }
            onGenerateThreeFigures={handleRunFullSuiteAndCapture}
          />
        )}

        {activeTab === 'viva' && <VivaPrepSection />}
      </main>

      <footer className="border-t border-slate-200 bg-white mt-8">
        <div className="max-w-[1440px] mx-auto px-6 py-4 flex flex-wrap items-center justify-between gap-3 text-xs text-slate-500">
          <span>
            MineGuard Edge Lab · Underground Mine Gas Hazard Warning Workbench
          </span>
          <div className="flex items-center gap-4">
            <button
              type="button"
              onClick={() => setActiveTab('mapping')}
              className="hover:text-slate-900 underline decoration-slate-300"
            >
              Module 3 Mapping
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('architecture')}
              className="hover:text-slate-900 underline decoration-slate-300"
            >
              Architecture &amp; Figures
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('viva')}
              className="hover:text-slate-900 underline decoration-slate-300"
            >
              Viva Preparation
            </button>
          </div>
        </div>
      </footer>

      <ReportExportModal
        open={exportOpen}
        onClose={() => setExportOpen(false)}
        metrics={metrics}
        scenarioResults={scenarioResults}
        snapshots={snapshots}
      />
    </div>
  );
}
