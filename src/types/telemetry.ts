export type HazardLevel = 'NORMAL' | 'WARNING' | 'CRITICAL';

export type ScenarioMode = 'NORMAL' | 'WARNING' | 'CRITICAL' | 'SUITE';

export type ManualFault = 'NONE' | 'CH4_BURST' | 'SENSOR_DRIFT' | 'VENT_FAILURE';

export interface SignalComponents {
  baselineCh4: number;
  trendCh4: number;
  cycleCh4: number;
  noiseCh4: number;
  anomalyCh4: number;
}

export interface RawSensorSample {
  index: number;
  timestampMs: number;
  scenario: 'NORMAL' | 'WARNING' | 'CRITICAL';
  ch4: number; // % volume (0 - 5%)
  co: number; // ppm (0 - 200)
  o2: number; // % volume (15 - 21%)
  airflowMs: number; // m/s tunnel air velocity
  components: SignalComponents;
  groundTruth: HazardLevel;
  isAnomalyInjected: boolean;
}

export type TransmissionReason =
  | 'SUPPRESSED_NORMAL'
  | 'HEARTBEAT'
  | 'STATE_TRANSITION'
  | 'CRITICAL_ALERT';

export interface ProcessedSample extends RawSensorSample {
  rollingMeanCh4: number;
  slopeCh4: number; // % / s
  edgeDecision: HazardLevel;
  ruleTriggered: string;
  actuatorAction: string;
  sirenActive: boolean;
  powerCutoutTrip: boolean;
  ventFanDutyPct: number;
  transmittedToCloud: boolean;
  transmissionReason: TransmissionReason;
  edgeComputeUs: number;
  modeledEdgeLatencyMs: number;
  modeledCloudLatencyMs: number;
  bytesRaw: number;
  bytesEdge: number;
}

export interface EdgeConfig {
  ch4WarnThreshold: number; // % vol (default 0.80)
  ch4CritThreshold: number; // % vol (default 1.50)
  coWarnThreshold: number; // ppm (default 25)
  coCritThreshold: number; // ppm (default 50)
  o2WarnThreshold: number; // % vol (default 19.5)
  o2CritThreshold: number; // % vol (default 19.0)
  slopeWarnThreshold: number; // %/s (default 0.14)
  noiseSigma: number; // % vol std dev (default 0.035)
  heartbeatInterval: number; // samples (default 10)
  cloudRttMs: number; // ms (default 420)
  rawPacketBytes: number; // bytes per raw sample (default 48)
  sampleIntervalMs: number; // physical sensor period ms (default 1000)
}

export interface RunMetrics {
  totalSamples: number;
  transmittedPackets: number;
  suppressedPackets: number;
  rawTotalBytes: number;
  edgeTotalBytes: number;
  bandwidthReductionPct: number;
  avgEdgeLatencyMs: number;
  avgCloudLatencyMs: number;
  latencyReductionMs: number;
  latencyReductionPct: number;
  tp: number;
  fp: number;
  fn: number;
  tn: number;
  precision: number;
  recall: number;
  f1: number;
  falseAlarmRate: number;
  mttdSamples: number | null;
  mttdMs: number | null;
  peakCh4: number;
  peakCo: number;
  minO2: number;
  warningsTriggered: number;
  criticalsTriggered: number;
}

export interface ScenarioTestResult {
  scenario: 'NORMAL' | 'WARNING' | 'CRITICAL';
  status: 'PENDING' | 'RUNNING' | 'PASSED';
  samplesTested: number;
  peakCh4: number;
  peakCo: number;
  minO2: number;
  ruleFired: string;
  actuatorVerified: string;
  bandwidthSavedPct: number;
  edgeLatencyMs: number;
}

export interface CapturedSnapshot {
  id: string;
  title: string;
  scenario: 'NORMAL' | 'WARNING' | 'CRITICAL';
  caption: string;
  capturedAt: string;
  sampleRange: string;
  peakCh4: number;
  peakCo: number;
  bandwidthSavedPct: number;
  edgeLatencyMs: number;
  samples: ProcessedSample[];
  ch4Warn: number;
  ch4Crit: number;
}
