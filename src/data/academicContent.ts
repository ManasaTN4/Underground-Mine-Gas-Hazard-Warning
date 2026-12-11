export interface DataTypeRow {
  channel: string;
  sensorHardware: string;
  unit: string;
  rawDataType: string;
  sampleRate: string;
  packetContribution: string;
  normalRange: string;
  warningThreshold: string;
  criticalThreshold: string;
  noiseAndDrift: string;
}

export const DATA_TYPE_ANALYSIS: DataTypeRow[] = [
  {
    channel: 'Methane (CH4)',
    sensorHardware: 'Catalytic Pellistor / NDIR IR',
    unit: '% vol (0–5%)',
    rawDataType: 'float32 (4 B) / uint16 ADC',
    sampleRate: '1.0 Hz (1,000 ms)',
    packetContribution: '16 B (with timestamp + CRC)',
    normalRange: '0.00 – 0.50 %',
    warningThreshold: '>= 0.80 % (16% LEL)',
    criticalThreshold: '>= 1.50 % (30% LEL)',
    noiseAndDrift: 'Gaussian N(0, 0.035%), slow thermal drift',
  },
  {
    channel: 'Carbon Monoxide (CO)',
    sensorHardware: 'Electrochemical Cell',
    unit: 'ppm (0–500)',
    rawDataType: 'float32 (4 B) / int16 scaled',
    sampleRate: '1.0 Hz (1,000 ms)',
    packetContribution: '12 B',
    normalRange: '0 – 15 ppm',
    warningThreshold: '>= 25 ppm (TLV-TWA)',
    criticalThreshold: '>= 50 ppm (Immediate Evacuation)',
    noiseAndDrift: 'Gaussian N(0, 1.47 ppm), blasting exhaust peaks',
  },
  {
    channel: 'Oxygen (O2)',
    sensorHardware: 'Galvanic Fuel Cell',
    unit: '% vol (14–21%)',
    rawDataType: 'float32 (4 B)',
    sampleRate: '1.0 Hz (1,000 ms)',
    packetContribution: '10 B',
    normalRange: '20.2 – 20.9 %',
    warningThreshold: '<= 19.5 % (Deficiency)',
    criticalThreshold: '<= 19.0 % (Asphyxiation Risk)',
    noiseAndDrift: 'Gaussian N(0, 0.028%), inverse correlation to CH4',
  },
  {
    channel: 'Tunnel Airflow Velocity',
    sensorHardware: 'Ultrasonic Anemometer',
    unit: 'm/s (0–6 m/s)',
    rawDataType: 'float32 (4 B)',
    sampleRate: '1.0 Hz (1,000 ms)',
    packetContribution: '10 B (Total Raw Frame = 48 B)',
    normalRange: '1.8 – 3.2 m/s',
    warningThreshold: '< 1.2 m/s (Brattice Leak)',
    criticalThreshold: '< 0.6 m/s (Ventilation Stall)',
    noiseAndDrift: 'Turbulence sine wave + Gaussian gusts',
  },
];

export interface Module3MappingRow {
  id: string;
  moduleConcept: string;
  implementationDetail: string;
  codeReference: string;
  figureOrPanel: string;
  targetTab: 'telemetry' | 'problem' | 'mapping' | 'architecture' | 'viva';
  codeSnippet: string;
}

export const MODULE_3_MAPPING: Module3MappingRow[] = [
  {
    id: 'm3-1',
    moduleConcept: '1. Problem Definition & Data Types',
    implementationDetail:
      'Multi-gas underground mine safety stream modeled with float32 physical channels (CH4 %, CO ppm, O2 %, Airflow m/s) at 1 Hz and 48-byte raw telemetry frames.',
    codeReference: 'src/types/telemetry.ts → RawSensorSample & src/data/academicContent.ts',
    figureOrPanel: 'Tab 2 · Table 1: Data Type & Threshold Matrix',
    targetTab: 'problem',
    codeSnippet: `export interface RawSensorSample {
  index: number;
  timestampMs: number;
  ch4: number;       // float32 % volume (Warning >= 0.80%, Critical >= 1.50%)
  co: number;        // float32 ppm (Warning >= 25 ppm, Critical >= 50 ppm)
  o2: number;        // float32 % volume (Warning <= 19.5%, Critical <= 19.0%)
  airflowMs: number; // float32 m/s
}`,
  },
  {
    id: 'm3-2',
    moduleConcept: '2. Realistic Signal Synthesis (Noise + Trend + Anomaly)',
    implementationDetail:
      'Non-random composite signal generator combining baseline, ventilation sinusoid, accumulation trend, Box-Muller Gaussian noise, and coal-seam gas pocket outburst anomalies.',
    codeReference: 'src/engine/gasSimulator.ts → generateNextSample()',
    figureOrPanel: 'Tab 1 · Live Signal Waveform & Tab 2 · Signal Decomposition',
    targetTab: 'telemetry',
    codeSnippet: `const noiseCh4 = sampleGaussianNoise(config.noiseSigma); // Box-Muller N(0, sigma^2)
const cycleCh4 = 0.032 * Math.sin((2 * Math.PI * sampleIndex) / 24);
const trueCh4 = Math.max(0.05, baselineCh4 + trendCh4 + cycleCh4 + anomalyCh4);
const ch4 = Number(Math.max(0.02, trueCh4 + noiseCh4).toFixed(3));`,
  },
  {
    id: 'm3-3',
    moduleConcept: '3. Sample-by-Sample Stream Ingestion',
    implementationDetail:
      'Strict sequential one-reading-at-a-time processing via timer tick or manual Step +1 Sample control, maintaining a 5-sample causal sliding ring buffer.',
    codeReference: 'src/App.tsx → stepOneSample() & src/engine/edgeEngine.ts',
    figureOrPanel: 'Tab 1 · Real-Time Streaming Chart & Sample Trace',
    targetTab: 'telemetry',
    codeSnippet: `const windowSamples = [...history.slice(-4), raw];
const rollingMeanCh4 = windowSamples.reduce((acc, s) => acc + s.ch4, 0) / windowSamples.length;
const slopeCh4 = prevSample ? (raw.ch4 - prevSample.ch4) / dtSeconds : 0;`,
  },
  {
    id: 'm3-4',
    moduleConcept: '4. Edge Inference (Deterministic IF / THEN Rules)',
    implementationDetail:
      'Zero-cloud local rule evaluator checks smoothed CH4 mean, raw spike guard, CO toxic limits, O2 depletion, and rapid positive slope dCH4/dt directly on the edge node.',
    codeReference: 'src/engine/edgeEngine.ts → evaluateEdgeSample()',
    figureOrPanel: 'Tab 1 · Live Edge Decision Trace & Rule Evaluator',
    targetTab: 'telemetry',
    codeSnippet: `if (isCritCh4 || isCritCo || isCritO2) {
  edgeDecision = 'CRITICAL';
  sirenActive = true; powerCutoutTrip = true; ventFanDutyPct = 100;
} else if (isWarnCh4 || isWarnCo || isWarnO2 || isWarnSlope) {
  edgeDecision = 'WARNING';
  ventFanDutyPct = 75;
} else {
  edgeDecision = 'NORMAL';
}`,
  },
  {
    id: 'm3-5',
    moduleConcept: '5. Local Edge Actuation & Fail-Safe Action',
    implementationDetail:
      'Immediate hardware-equivalent response at the underground face: Horn/Strobe Siren, Auxiliary Ventilation VFD ramp (40% -> 75% -> 100%), and Intrinsic-Safety Power Cutout Relay.',
    codeReference: 'src/components/ActuatorPanel.tsx & evaluateEdgeSample()',
    figureOrPanel: 'Tab 1 · Edge Actuators & Local Safety Relays',
    targetTab: 'telemetry',
    codeSnippet: `// Local relay actuation completes in ~1.4 ms without waiting for surface/cloud RTT
actuatorAction = 'Fire Horn/Strobe Siren · Trip Power Cutout Relay · Vent Fan 100%';`,
  },
  {
    id: 'm3-6',
    moduleConcept: '6. Latency & Bandwidth Reduction Quantification',
    implementationDetail:
      'Suppresses normal redundant packets at the edge (transmitting only state transitions, critical alerts, and 1-in-N heartbeats) while measuring live sample-to-decision latency.',
    codeReference: 'src/engine/edgeEngine.ts → computeRunMetrics()',
    figureOrPanel: 'Tab 1 · Bandwidth & Latency Reduction KPIs',
    targetTab: 'telemetry',
    codeSnippet: `const bandwidthReductionPct = ((rawTotalBytes - edgeTotalBytes) / rawTotalBytes) * 100;
const latencyReductionMs = avgCloudLatencyMs - avgEdgeLatencyMs;
const latencyReductionPct = (latencyReductionMs / avgCloudLatencyMs) * 100;`,
  },
  {
    id: 'm3-7',
    moduleConcept: '7. Multi-Scenario Verification & Classification Metrics',
    implementationDetail:
      'Automated 3-Scenario Verification Suite (Normal -> Warning -> Critical) computes TP, FP, FN, TN, Precision, Recall, F1, False Alarm Rate, and MTTD from the live run.',
    codeReference: 'src/engine/edgeEngine.ts → computeRunMetrics() & Scenario Matrix',
    figureOrPanel: 'Tab 1 · 3-Scenario Suite Matrix & Tab 4 · Captured Figures',
    targetTab: 'architecture',
    codeSnippet: `if (actualHazard && predictedHazard) tp++;
else if (!actualHazard && predictedHazard) fp++;
else if (actualHazard && !predictedHazard) fn++;
else tn++;`,
  },
];

export interface VivaQuestion {
  id: string;
  category: 'Edge Architecture' | 'Signal & Noise' | 'Decision Logic' | 'Metrics & Safety';
  question: string;
  answer: string;
  keyTakeaway: string;
}

export const VIVA_QUESTIONS: VivaQuestion[] = [
  {
    id: 'vq-1',
    category: 'Edge Architecture',
    question:
      'Why is edge computing mandatory for underground mine gas warning instead of a pure cloud IoT pipeline?',
    answer:
      'Underground mine galleries suffer from severe RF attenuation, leaky-feeder/mesh multi-hop latency (300–600 ms+), and frequent backhaul link drops during rockfalls or blasting. Methane ignition can occur within seconds once concentration crosses LEL. Processing readings at the local gateway executes the IF/THEN safety logic and trips the power cutout relay and siren in ~1.4 ms even if the surface link is completely severed.',
    keyTakeaway: 'Sub-2 ms fail-safe actuation + resilience against underground backhaul outages.',
  },
  {
    id: 'vq-2',
    category: 'Signal & Noise',
    question:
      'Why did you simulate the gas signal with trend, periodic cycle, Gaussian noise, and anomalies rather than pure random numbers?',
    answer:
      'Pure uniform random numbers lack temporal correlation and fail to represent physical gas dispersion. Real mine telemetry exhibits a baseline concentration, slow ventilation/thermal drift (trend), periodic airflow turbulence (sinusoid), electronic sensor jitter (zero-mean Gaussian noise via Box-Muller), and sudden geological pocket releases (anomalies). Testing against this composite signal proves our edge filter rejects noise without missing real leaks.',
    keyTakeaway: 'Composite signal x(t) = baseline + trend + cycle + N(0, sigma^2) + anomaly.',
  },
  {
    id: 'vq-3',
    category: 'Signal & Noise',
    question:
      'How does your edge node prevent single-sample noise spikes from causing false critical evacuations?',
    answer:
      'The edge engine computes a 5-sample causal rolling mean (rollingMeanCh4) before evaluating the warning/critical threshold, smoothing out high-frequency zero-mean Gaussian noise. At the same time, a high-margin raw spike guard (1.04x critical threshold) and positive slope check (dCH4/dt) ensure genuine rapid gas outbursts are caught immediately without waiting for the entire window to fill.',
    keyTakeaway: '5-sample rolling mean filters jitter while slope + high-margin guard preserves sensitivity.',
  },
  {
    id: 'vq-4',
    category: 'Decision Logic',
    question:
      'Why use deterministic IF/THEN rules at the edge instead of deploying a deep neural network?',
    answer:
      'Mine safety standards (MSHA, DGMS) mandate deterministic, auditable, and explainable threshold behavior for intrinsic-safety equipment. An IF/THEN rule tree runs in microseconds on low-power microcontrollers (Cortex-M4 / ESP32) with minimal SRAM (< 2 KB), zero floating-point matrix overhead, and 100% explainable audit logs showing exactly which threshold triggered an evacuation or power trip.',
    keyTakeaway: 'Deterministic explainability, regulatory compliance, and ultra-low MCU compute footprint.',
  },
  {
    id: 'vq-5',
    category: 'Metrics & Safety',
    question:
      'How are bandwidth reduction and latency reduction calculated in your implementation?',
    answer:
      'Every sample tracks rawBytes (48 B if streamed unconditionally) versus edgeBytes (0 B when Normal and suppressed, 16 B on periodic N-sample heartbeats, 24 B on state changes, 32 B on critical alerts). Bandwidth Reduction = (1 - sum(edgeBytes)/sum(rawBytes)) * 100. Latency Reduction compares the measured local edge inference + relay time (~1.4 ms) against the underground-to-cloud round-trip latency (420 ms), yielding > 99.6% response latency reduction.',
    keyTakeaway: 'Computed dynamically from live run packet counters and measured execution/RTT delta.',
  },
  {
    id: 'vq-6',
    category: 'Metrics & Safety',
    question:
      'In mine hazard detection, which error is more dangerous—a False Positive or a False Negative—and how does your confusion matrix reflect that?',
    answer:
      'A False Negative (missing an actual Warning/Critical gas buildup) is catastrophic because it leaves miners unwarned in an explosive or toxic atmosphere. Therefore, we tune thresholds and slope triggers to prioritize Recall (~100% sensitivity) while keeping the False Alarm Rate low via our 5-sample moving average.',
    keyTakeaway: 'Safety-critical bias toward high Recall (minimal False Negatives) with smoothed FAR.',
  },
  {
    id: 'vq-7',
    category: 'Edge Architecture',
    question:
      'What happens when the power cutout relay trips during a CRITICAL methane event?',
    answer:
      'At >= 1.50% CH4 (30% LEL), non-intrinsically-safe mining machinery and high-voltage haulage feeders are de-energized by the local relay to eliminate electrical spark ignition sources, while the intrinsically safe auxiliary ventilation fan ramps to 100% duty and the horn/strobe siren guides personnel along the escape drift.',
    keyTakeaway: 'De-energize spark hazards, maximize dilution airflow, and trigger local egress alarm.',
  },
];
