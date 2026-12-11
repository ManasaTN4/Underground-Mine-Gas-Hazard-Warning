import {
  EdgeConfig,
  HazardLevel,
  ProcessedSample,
  RawSensorSample,
  RunMetrics,
  TransmissionReason,
} from '../types/telemetry';

export const DEFAULT_EDGE_CONFIG: EdgeConfig = {
  ch4WarnThreshold: 0.8,
  ch4CritThreshold: 1.5,
  coWarnThreshold: 25,
  coCritThreshold: 50,
  o2WarnThreshold: 19.5,
  o2CritThreshold: 19.0,
  slopeWarnThreshold: 0.14,
  noiseSigma: 0.035,
  heartbeatInterval: 10,
  cloudRttMs: 420,
  rawPacketBytes: 48,
  sampleIntervalMs: 1000,
};

/**
 * Deterministic Edge Decision Engine (simulating an ESP32-S3 / ARM Cortex-M4 mine gateway).
 * Processes ONE incoming sensor reading at a time using a local sliding window (no cloud round-trip).
 */
export function evaluateEdgeSample(
  raw: RawSensorSample,
  history: ProcessedSample[],
  config: EdgeConfig
): ProcessedSample {
  const tStart = performance.now();

  // 1. Sliding-window feature extraction at the edge (last 5 samples including current)
  const windowSamples = [...history.slice(-4), raw];
  const rollingMeanCh4 = Number(
    (windowSamples.reduce((acc, s) => acc + s.ch4, 0) / windowSamples.length).toFixed(3)
  );

  // Instantaneous rate of change (dCH4 / dt) in %/s
  const prevSample = history[history.length - 1];
  const dtSeconds = config.sampleIntervalMs / 1000;
  const slopeCh4 = prevSample
    ? Number(((raw.ch4 - prevSample.ch4) / dtSeconds).toFixed(3))
    : 0;

  // 2. Deterministic IF / THEN Edge Rule Evaluation
  let edgeDecision: HazardLevel = 'NORMAL';
  let ruleTriggered = 'IF (CH4 < 0.80% AND CO < 25ppm AND O2 > 19.5%) THEN NORMAL';
  let actuatorAction = 'Monitor locally · Suppress redundant cloud packet';
  let sirenActive = false;
  let powerCutoutTrip = false;
  let ventFanDutyPct = 40;

  const isCritCh4 = rollingMeanCh4 >= config.ch4CritThreshold || raw.ch4 >= config.ch4CritThreshold * 1.04;
  const isCritCo = raw.co >= config.coCritThreshold;
  const isCritO2 = raw.o2 <= config.o2CritThreshold;

  const isWarnCh4 = rollingMeanCh4 >= config.ch4WarnThreshold;
  const isWarnCo = raw.co >= config.coWarnThreshold;
  const isWarnO2 = raw.o2 <= config.o2WarnThreshold;
  const isWarnSlope = slopeCh4 >= config.slopeWarnThreshold && raw.ch4 >= config.ch4WarnThreshold * 0.65;

  if (isCritCh4 || isCritCo || isCritO2) {
    edgeDecision = 'CRITICAL';
    const triggers: string[] = [];
    if (isCritCh4) triggers.push(`CH4_avg=${rollingMeanCh4.toFixed(2)}% >= ${config.ch4CritThreshold.toFixed(2)}%`);
    if (isCritCo) triggers.push(`CO=${raw.co.toFixed(1)}ppm >= ${config.coCritThreshold}ppm`);
    if (isCritO2) triggers.push(`O2=${raw.o2.toFixed(2)}% <= ${config.o2CritThreshold.toFixed(1)}%`);
    ruleTriggered = `IF (${triggers.join(' OR ')}) THEN CRITICAL`;
    actuatorAction = 'Fire Horn/Strobe Siren · Trip Power Cutout Relay · Vent Fan 100%';
    sirenActive = true;
    powerCutoutTrip = true;
    ventFanDutyPct = 100;
  } else if (isWarnCh4 || isWarnCo || isWarnO2 || isWarnSlope) {
    edgeDecision = 'WARNING';
    const triggers: string[] = [];
    if (isWarnCh4) triggers.push(`CH4_avg=${rollingMeanCh4.toFixed(2)}% >= ${config.ch4WarnThreshold.toFixed(2)}%`);
    if (isWarnCo) triggers.push(`CO=${raw.co.toFixed(1)}ppm >= ${config.coWarnThreshold}ppm`);
    if (isWarnO2) triggers.push(`O2=${raw.o2.toFixed(2)}% <= ${config.o2WarnThreshold.toFixed(1)}%`);
    if (isWarnSlope) triggers.push(`dCH4/dt=${slopeCh4.toFixed(2)}%/s >= ${config.slopeWarnThreshold.toFixed(2)}`);
    ruleTriggered = `ELSE IF (${triggers.join(' OR ')}) THEN WARNING`;
    actuatorAction = 'Activate Amber Beacon · Ramp Auxiliary Vent Fan 75%';
    sirenActive = false;
    powerCutoutTrip = false;
    ventFanDutyPct = 75;
  } else {
    ruleTriggered = `ELSE (CH4=${rollingMeanCh4.toFixed(2)}% < ${config.ch4WarnThreshold.toFixed(2)}%, CO=${raw.co.toFixed(0)}ppm, O2=${raw.o2.toFixed(1)}%) THEN NORMAL`;
  }

  // 3. Edge Bandwidth Gate (only transmit alerts, state transitions, or periodic heartbeats)
  const prevDecision = prevSample?.edgeDecision ?? 'NORMAL';
  const stateChanged = edgeDecision !== prevDecision;
  const isHeartbeat = raw.index % config.heartbeatInterval === 0;

  let transmittedToCloud = false;
  let transmissionReason: TransmissionReason = 'SUPPRESSED_NORMAL';
  let bytesEdge = 0;

  if (edgeDecision === 'CRITICAL') {
    transmittedToCloud = true;
    transmissionReason = 'CRITICAL_ALERT';
    bytesEdge = 32; // compact alert frame with priority flag
  } else if (stateChanged) {
    transmittedToCloud = true;
    transmissionReason = 'STATE_TRANSITION';
    bytesEdge = 24; // transition summary packet
  } else if (isHeartbeat) {
    transmittedToCloud = true;
    transmissionReason = 'HEARTBEAT';
    bytesEdge = 16; // compressed health heartbeat
  }

  const tEnd = performance.now();
  const edgeComputeUs = Math.max(8, Math.round((tEnd - tStart) * 1000));

  // Modeled hardware edge latency: 0.9ms ADC + compute + 0.5ms GPIO relay actuation (~1.4ms total)
  // Scaled slightly by actual browser compute jitter so every sample reflects live execution.
  const modeledEdgeLatencyMs = Number((1.25 + Math.min(0.65, edgeComputeUs / 1000)).toFixed(2));
  const modeledCloudLatencyMs = Number(
    (config.cloudRttMs + (edgeDecision === 'CRITICAL' ? 35 : 0)).toFixed(1)
  );

  return {
    ...raw,
    rollingMeanCh4,
    slopeCh4,
    edgeDecision,
    ruleTriggered,
    actuatorAction,
    sirenActive,
    powerCutoutTrip,
    ventFanDutyPct,
    transmittedToCloud,
    transmissionReason,
    edgeComputeUs,
    modeledEdgeLatencyMs,
    modeledCloudLatencyMs,
    bytesRaw: config.rawPacketBytes,
    bytesEdge,
  };
}

/**
 * Computes all run-derived metrics directly from the processed stream history.
 * Zero hardcoded statistics: every figure reflects the actual current run.
 */
export function computeRunMetrics(samples: ProcessedSample[]): RunMetrics {
  const totalSamples = samples.length;
  if (totalSamples === 0) {
    return {
      totalSamples: 0,
      transmittedPackets: 0,
      suppressedPackets: 0,
      rawTotalBytes: 0,
      edgeTotalBytes: 0,
      bandwidthReductionPct: 0,
      avgEdgeLatencyMs: 0,
      avgCloudLatencyMs: 0,
      latencyReductionMs: 0,
      latencyReductionPct: 0,
      tp: 0,
      fp: 0,
      fn: 0,
      tn: 0,
      precision: 0,
      recall: 0,
      f1: 0,
      falseAlarmRate: 0,
      mttdSamples: null,
      mttdMs: null,
      peakCh4: 0,
      peakCo: 0,
      minO2: 20.9,
      warningsTriggered: 0,
      criticalsTriggered: 0,
    };
  }

  let transmittedPackets = 0;
  let suppressedPackets = 0;
  let rawTotalBytes = 0;
  let edgeTotalBytes = 0;
  let sumEdgeLatency = 0;
  let sumCloudLatency = 0;

  let tp = 0;
  let fp = 0;
  let fn = 0;
  let tn = 0;

  let peakCh4 = 0;
  let peakCo = 0;
  let minO2 = 21.0;
  let warningsTriggered = 0;
  let criticalsTriggered = 0;

  // Compute Mean Time To Detect (MTTD) across hazard episodes
  const detectionDelays: number[] = [];
  let episodeStartIndex: number | null = null;
  let episodeDetected = false;

  for (let i = 0; i < samples.length; i++) {
    const s = samples[i];
    if (s.transmittedToCloud) transmittedPackets++;
    else suppressedPackets++;

    rawTotalBytes += s.bytesRaw;
    edgeTotalBytes += s.bytesEdge;
    sumEdgeLatency += s.modeledEdgeLatencyMs;
    sumCloudLatency += s.modeledCloudLatencyMs;

    if (s.ch4 > peakCh4) peakCh4 = s.ch4;
    if (s.co > peakCo) peakCo = s.co;
    if (s.o2 < minO2) minO2 = s.o2;

    const prevDecision = i > 0 ? samples[i - 1].edgeDecision : 'NORMAL';
    if (s.edgeDecision === 'WARNING' && prevDecision !== 'WARNING') warningsTriggered++;
    if (s.edgeDecision === 'CRITICAL' && prevDecision !== 'CRITICAL') criticalsTriggered++;

    const actualHazard = s.groundTruth !== 'NORMAL';
    const predictedHazard = s.edgeDecision !== 'NORMAL';

    if (actualHazard && predictedHazard) tp++;
    else if (!actualHazard && predictedHazard) fp++;
    else if (actualHazard && !predictedHazard) fn++;
    else tn++;

    if (actualHazard && episodeStartIndex === null) {
      episodeStartIndex = s.index;
      episodeDetected = false;
    }
    if (episodeStartIndex !== null && predictedHazard && !episodeDetected) {
      detectionDelays.push(s.index - episodeStartIndex);
      episodeDetected = true;
    }
    if (!actualHazard) {
      episodeStartIndex = null;
      episodeDetected = false;
    }
  }

  const bandwidthReductionPct =
    rawTotalBytes > 0 ? ((rawTotalBytes - edgeTotalBytes) / rawTotalBytes) * 100 : 0;
  const avgEdgeLatencyMs = sumEdgeLatency / totalSamples;
  const avgCloudLatencyMs = sumCloudLatency / totalSamples;
  const latencyReductionMs = avgCloudLatencyMs - avgEdgeLatencyMs;
  const latencyReductionPct =
    avgCloudLatencyMs > 0 ? (latencyReductionMs / avgCloudLatencyMs) * 100 : 0;

  const precision = tp + fp > 0 ? tp / (tp + fp) : 1;
  const recall = tp + fn > 0 ? tp / (tp + fn) : 1;
  const f1 = precision + recall > 0 ? (2 * precision * recall) / (precision + recall) : 0;
  const falseAlarmRate = fp + tn > 0 ? (fp / (fp + tn)) * 100 : 0;

  const mttdSamples =
    detectionDelays.length > 0
      ? detectionDelays.reduce((a, b) => a + b, 0) / detectionDelays.length
      : null;
  const mttdMs =
    mttdSamples !== null ? mttdSamples * (samples[0]?.timestampMs || 1000) + avgEdgeLatencyMs : null;

  return {
    totalSamples,
    transmittedPackets,
    suppressedPackets,
    rawTotalBytes,
    edgeTotalBytes,
    bandwidthReductionPct: Number(bandwidthReductionPct.toFixed(1)),
    avgEdgeLatencyMs: Number(avgEdgeLatencyMs.toFixed(2)),
    avgCloudLatencyMs: Number(avgCloudLatencyMs.toFixed(1)),
    latencyReductionMs: Number(latencyReductionMs.toFixed(1)),
    latencyReductionPct: Number(latencyReductionPct.toFixed(2)),
    tp,
    fp,
    fn,
    tn,
    precision: Number((precision * 100).toFixed(1)),
    recall: Number((recall * 100).toFixed(1)),
    f1: Number((f1 * 100).toFixed(1)),
    falseAlarmRate: Number(falseAlarmRate.toFixed(1)),
    mttdSamples: mttdSamples !== null ? Number(mttdSamples.toFixed(2)) : null,
    mttdMs: mttdMs !== null ? Number(mttdMs.toFixed(1)) : null,
    peakCh4: Number(peakCh4.toFixed(3)),
    peakCo: Number(peakCo.toFixed(1)),
    minO2: Number(minO2.toFixed(2)),
    warningsTriggered,
    criticalsTriggered,
  };
}
