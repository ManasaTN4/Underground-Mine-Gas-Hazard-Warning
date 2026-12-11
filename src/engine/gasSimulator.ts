import { EdgeConfig, HazardLevel, ManualFault, RawSensorSample } from '../types/telemetry';

/**
 * Box-Muller transform for zero-mean Gaussian sensor noise N(0, sigma^2).
 */
export function sampleGaussianNoise(sigma: number): number {
  let u1 = 0;
  let u2 = 0;
  while (u1 === 0) u1 = Math.random();
  while (u2 === 0) u2 = Math.random();
  const z0 = Math.sqrt(-2.0 * Math.log(u1)) * Math.cos(2.0 * Math.PI * u2);
  return z0 * sigma;
}

/**
 * Generates strictly ONE telemetry sample at discrete step `sampleIndex`.
 * Signal model: x(t) = baseline + trend(t) + ventilationCycle(t) + anomaly(t) + N(0, sigma^2)
 * Readings are produced and processed one-by-one in real time, never as a pre-loaded file.
 */
export function generateNextSample(
  sampleIndex: number,
  scenario: 'NORMAL' | 'WARNING' | 'CRITICAL',
  scenarioTick: number,
  config: EdgeConfig,
  manualFault: ManualFault,
  burstDecay: number
): RawSensorSample {
  const baselineCh4 = 0.22; // % vol ambient trace methane in active coal heading
  const baselineCo = 4.0; // ppm background diesel/blasting residual
  const baselineO2 = 20.82; // % vol standard fresh intake air

  // Periodic ventilation cycle (turbulence & auxiliary duct oscillation)
  const cycleCh4 = 0.032 * Math.sin((2 * Math.PI * sampleIndex) / 24);
  const cycleCo = 1.2 * Math.cos((2 * Math.PI * sampleIndex) / 20);
  const cycleO2 = 0.05 * Math.sin((2 * Math.PI * sampleIndex) / 28);

  let trendCh4 = 0;
  let trendCo = 0;
  let trendO2 = 0;
  let anomalyCh4 = 0;
  let anomalyCo = 0;
  let anomalyO2 = 0;
  let airflowMs = 2.4 + 0.12 * Math.sin((2 * Math.PI * sampleIndex) / 18);
  let isAnomalyInjected = false;

  if (scenario === 'NORMAL') {
    // Bounded micro-drift balanced by healthy mine ventilation
    trendCh4 = 0.04 * (1 - Math.exp(-scenarioTick / 18));
    trendCo = 1.5 * (1 - Math.exp(-scenarioTick / 20));
    trendO2 = -0.04 * (1 - Math.exp(-scenarioTick / 25));
  } else if (scenario === 'WARNING') {
    // Progressive methane seepage + restricted auxiliary brattice ventilation
    const ramp = Math.min(scenarioTick / 26, 1.0);
    trendCh4 = 0.88 * ramp; // climbs from ~0.22% up toward ~1.10% (crosses 0.80% warning)
    trendCo = 27 * ramp; // climbs toward ~31 ppm (crosses 25 ppm warning)
    trendO2 = -1.38 * ramp; // dips toward ~19.44% (crosses 19.5% warning)
    airflowMs = 2.4 - 0.9 * ramp;

    // Moderate localized gas pocket bump mid-warning
    if (scenarioTick >= 14 && scenarioTick <= 20) {
      const dist = (scenarioTick - 17) / 2.2;
      anomalyCh4 = 0.16 * Math.exp(-0.5 * dist * dist);
      anomalyCo = 4.5 * Math.exp(-0.5 * dist * dist);
      isAnomalyInjected = true;
    }
  } else if (scenario === 'CRITICAL') {
    // Pre-outburst accumulation trend followed by sudden coal-seam gas pocket fracture
    const preRamp = Math.min(scenarioTick / 18, 1.0);
    trendCh4 = 0.56 * preRamp;
    trendCo = 18 * preRamp;
    trendO2 = -0.82 * preRamp;
    airflowMs = 2.2 - 1.15 * preRamp;

    // Sudden methane + CO outburst anomaly starting around tick 8
    if (scenarioTick >= 8) {
      const peakOffset = scenarioTick - 14;
      const pulse =
        scenarioTick < 14
          ? Math.min(1, (scenarioTick - 7) / 4.5)
          : Math.max(0.72, Math.exp(-0.045 * peakOffset));
      anomalyCh4 = 1.32 * pulse; // pushes total CH4 above 1.85% - 2.10% (Critical > 1.50%)
      anomalyCo = 46 * pulse; // pushes total CO above 65 ppm (Critical > 50 ppm)
      anomalyO2 = -1.25 * pulse; // pushes O2 down near 18.7% (Critical <= 19.0%)
      isAnomalyInjected = true;
    }
  }

  // Manual fault injection overrides / superimposes on live stream
  if (manualFault === 'SENSOR_DRIFT') {
    trendCh4 += Math.min(0.95, 0.045 * scenarioTick);
    trendCo += Math.min(34, 1.6 * scenarioTick);
  } else if (manualFault === 'VENT_FAILURE') {
    airflowMs = Math.max(0.35, airflowMs - 1.65);
    trendCh4 += 1.05;
    trendCo += 38;
    trendO2 -= 1.45;
    isAnomalyInjected = true;
  }

  if (burstDecay > 0.02) {
    anomalyCh4 += 1.45 * burstDecay;
    anomalyCo += 48 * burstDecay;
    anomalyO2 -= 1.35 * burstDecay;
    isAnomalyInjected = true;
  }

  // Gaussian measurement noise
  const noiseCh4 = sampleGaussianNoise(config.noiseSigma);
  const noiseCo = sampleGaussianNoise(config.noiseSigma * 42);
  const noiseO2 = sampleGaussianNoise(config.noiseSigma * 0.8);

  // Underlying noiseless signal determines ground truth hazard state
  const trueCh4 = Math.max(0.05, baselineCh4 + trendCh4 + cycleCh4 + anomalyCh4);
  const trueCo = Math.max(0.5, baselineCo + trendCo + cycleCo + anomalyCo);
  const trueO2 = Math.min(20.95, Math.max(15.0, baselineO2 + trendO2 + cycleO2 + anomalyO2));

  let groundTruth: HazardLevel = 'NORMAL';
  if (
    trueCh4 >= config.ch4CritThreshold ||
    trueCo >= config.coCritThreshold ||
    trueO2 <= config.o2CritThreshold
  ) {
    groundTruth = 'CRITICAL';
  } else if (
    trueCh4 >= config.ch4WarnThreshold ||
    trueCo >= config.coWarnThreshold ||
    trueO2 <= config.o2WarnThreshold
  ) {
    groundTruth = 'WARNING';
  }

  const ch4 = Number(Math.max(0.02, trueCh4 + noiseCh4).toFixed(3));
  const co = Number(Math.max(0.0, trueCo + noiseCo).toFixed(1));
  const o2 = Number(Math.min(20.95, Math.max(14.5, trueO2 + noiseO2)).toFixed(2));

  return {
    index: sampleIndex,
    timestampMs: sampleIndex * config.sampleIntervalMs,
    scenario,
    ch4,
    co,
    o2,
    airflowMs: Number(Math.max(0.2, airflowMs + sampleGaussianNoise(0.04)).toFixed(2)),
    components: {
      baselineCh4: Number(baselineCh4.toFixed(3)),
      trendCh4: Number(trendCh4.toFixed(3)),
      cycleCh4: Number(cycleCh4.toFixed(3)),
      noiseCh4: Number(noiseCh4.toFixed(3)),
      anomalyCh4: Number(anomalyCh4.toFixed(3)),
    },
    groundTruth,
    isAnomalyInjected,
  };
}
