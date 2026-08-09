import type { DataRecord, Label, FeatureKey } from "./types";

export const LABELS: Label[] = ["إنهاء", "تخرج", "تمديد"];

export function buildEncoders(data: DataRecord[], features: FeatureKey[]) {
  const encoders: Record<string, Map<string, number>> = {};
  for (const f of features) {
    const m = new Map<string, number>();
    for (const r of data) {
      const v = r[f];
      if (!m.has(v)) m.set(v, m.size);
    }
    encoders[f] = m;
  }
  return encoders;
}

export function encode(
  record: { college: string; degree: string; specialty: string; country: string },
  encoders: Record<string, Map<string, number>>,
  features: FeatureKey[]
): number[] {
  return features.map((f) => {
    const m = encoders[f];
    const v = record[f];
    return m.get(v) ?? -1;
  });
}

export function encodeLabel(label: Label): number {
  return LABELS.indexOf(label);
}

export function decodeLabel(idx: number): Label {
  return LABELS[idx] ?? LABELS[0];
}

export function prepareData(data: DataRecord[], features: FeatureKey[]) {
  const encoders = buildEncoders(data, features);
  const X: number[][] = [];
  const y: number[] = [];
  for (const r of data) {
    X.push(encode(r, encoders, features));
    y.push(encodeLabel(r.label));
  }
  return { X, y, encoders };
}

export function trainTestValSplit(
  data: DataRecord[],
  trainRatio = 0.7,
  testRatio = 0.15,
  valRatio = 0.15,
  seed = 42
): { train: DataRecord[]; test: DataRecord[]; val: DataRecord[] } {
  // Seeded shuffle
  let s = seed;
  const random = () => {
    s = (s * 1103515245 + 12345) & 0x7fffffff;
    return s / 0x7fffffff;
  };

  const shuffled = [...data];
  for (let i = shuffled.length - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1));
    [shuffled[i], shuffled[j]] = [shuffled[j], shuffled[i]];
  }

  const n = shuffled.length;
  const trainEnd = Math.floor(n * trainRatio);
  const testEnd = trainEnd + Math.floor(n * testRatio);

  return {
    train: shuffled.slice(0, trainEnd),
    test: shuffled.slice(trainEnd, testEnd),
    val: shuffled.slice(testEnd),
  };
}
