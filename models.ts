import type { DataRecord, Label, FeatureKey, PredictionInput, PredictionResult, ModelMetrics, ModelName } from "./types";
import { LABELS, encode, encodeLabel, prepareData, trainTestValSplit } from "./encoder";

// ===== Decision Tree =====
interface TreeNode {
  isLeaf: boolean;
  label?: number;
  feature?: number;
  threshold?: number;
  left?: TreeNode;
  right?: TreeNode;
}

function giniFromCounts(c0: number, c1: number, c2: number): number {
  const n = c0 + c1 + c2;
  if (n === 0) return 0;
  let imp = 1;
  for (const c of [c0, c1, c2]) {
    const p = c / n;
    imp -= p * p;
  }
  return imp;
}

function labelCounts(y: number[]): [number, number, number] {
  const c: [number, number, number] = [0, 0, 0];
  for (const v of y) c[v]++;
  return c;
}

// Optimized best split: sort indices once per feature, scan thresholds
function bestSplit(X: number[][], y: number[], features: number[]): { feature: number; threshold: number; gain: number } {
  let best = { feature: -1, threshold: -1, gain: -1 };
  const n = y.length;
  if (n < 2) return best;

  const [pc0, pc1, pc2] = labelCounts(y);
  const parentGini = giniFromCounts(pc0, pc1, pc2);

  for (const f of features) {
    // Sort indices by feature value
    const indices = Array.from({ length: n }, (_, i) => i);
    indices.sort((a, b) => X[a][f] - X[b][f]);

    // Sweep left to right, accumulating counts
    let lc: [number, number, number] = [0, 0, 0];
    for (let i = 0; i < n - 1; i++) {
      const idx = indices[i];
      lc[y[idx]]++;
      const val = X[idx][f];
      const nextVal = X[indices[i + 1]][f];
      if (val === nextVal) continue; // skip identical thresholds
      const threshold = (val + nextVal) / 2;
      const leftN = i + 1;
      const rightN = n - leftN;
      const rc: [number, number, number] = [pc0 - lc[0], pc1 - lc[1], pc2 - lc[2]];
      const g = parentGini - (leftN / n) * giniFromCounts(lc[0], lc[1], lc[2]) - (rightN / n) * giniFromCounts(rc[0], rc[1], rc[2]);
      if (g > best.gain) best = { feature: f, threshold, gain: g };
    }
  }
  return best;
}

function buildTree(X: number[][], y: number[], features: number[], depth: number, maxDepth: number, minSamples: number): TreeNode {
  const counts = labelCounts(y);
  const majority = counts.indexOf(Math.max(...counts));

  if (depth >= maxDepth || y.length <= minSamples || counts[majority] === y.length) {
    return { isLeaf: true, label: majority };
  }

  const split = bestSplit(X, y, features);
  if (split.feature === -1) {
    return { isLeaf: true, label: majority };
  }

  const leftX: number[][] = [], leftY: number[] = [], rightX: number[][] = [], rightY: number[] = [];
  for (let i = 0; i < X.length; i++) {
    if (X[i][split.feature] <= split.threshold) {
      leftX.push(X[i]);
      leftY.push(y[i]);
    } else {
      rightX.push(X[i]);
      rightY.push(y[i]);
    }
  }

  if (leftX.length === 0 || rightX.length === 0) {
    return { isLeaf: true, label: majority };
  }

  return {
    isLeaf: false,
    feature: split.feature,
    threshold: split.threshold,
    left: buildTree(leftX, leftY, features, depth + 1, maxDepth, minSamples),
    right: buildTree(rightX, rightY, features, depth + 1, maxDepth, minSamples),
  };
}

function predictTree(node: TreeNode, x: number[]): number {
  while (!node.isLeaf) {
    if (x[node.feature!] <= node.threshold!) node = node.left!;
    else node = node.right!;
  }
  return node.label!;
}

function predictTreeProb(node: TreeNode, x: number[], numLabels: number): number[] {
  while (!node.isLeaf) {
    if (x[node.feature!] <= node.threshold!) node = node.left!;
    else node = node.right!;
  }
  const probs = new Array(numLabels).fill(0);
  probs[node.label!] = 1;
  return probs;
}

// ===== Random Forest =====
interface RandomForest {
  trees: TreeNode[];
  numLabels: number;
}

function trainRandomForest(X: number[][], y: number[], numTrees: number, maxDepth: number, numFeatures: number, seed: number): RandomForest {
  let s = seed;
  const random = () => {
    s = (s * 1103515245 + 12345) & 0x7fffffff;
    return s / 0x7fffffff;
  };

  const numLabels = 3;
  const totalFeatures = X[0].length;
  const featureIndices = Array.from({ length: totalFeatures }, (_, i) => i);
  const trees: TreeNode[] = [];

  // Use a smaller bootstrap sample to speed up training
  const sampleSize = Math.min(X.length, 800);

  for (let t = 0; t < numTrees; t++) {
    const sampleX: number[][] = [];
    const sampleY: number[] = [];
    for (let i = 0; i < sampleSize; i++) {
      const idx = Math.floor(random() * X.length);
      sampleX.push(X[idx]);
      sampleY.push(y[idx]);
    }

    const shuffled = [...featureIndices];
    for (let i = shuffled.length - 1; i > 0; i--) {
      const j = Math.floor(random() * (i + 1));
      [shuffled[i], shuffled[j]] = [shuffled[j], shuffled[i]];
    }
    const subset = shuffled.slice(0, Math.min(numFeatures, totalFeatures));

    trees.push(buildTree(sampleX, sampleY, subset, 0, maxDepth, 5));
  }

  return { trees, numLabels };
}

function predictRandomForest(rf: RandomForest, x: number[]): number[] {
  const sum = new Array(rf.numLabels).fill(0);
  for (const tree of rf.trees) {
    const probs = predictTreeProb(tree, x, rf.numLabels);
    for (let i = 0; i < rf.numLabels; i++) sum[i] += probs[i];
  }
  const total = sum.reduce((a, b) => a + b, 0);
  return sum.map((v) => v / total);
}

// ===== Gradient Boosting (simplified) =====
interface GradientBoosting {
  trees: TreeNode[];
  initProbs: number[];
  numLabels: number;
  learningRate: number;
}

function softmax(arr: number[]): number[] {
  const max = Math.max(...arr);
  const exp = arr.map((x) => Math.exp(x - max));
  const sum = exp.reduce((a, b) => a + b, 0);
  return exp.map((e) => e / sum);
}

function trainGradientBoosting(X: number[][], y: number[], numTrees: number, maxDepth: number, learningRate: number, seed: number): GradientBoosting {
  const numLabels = 3;
  const counts = [0, 0, 0];
  for (const v of y) counts[v]++;
  const initProbs = counts.map((c) => c / y.length);

  const featureIndices = Array.from({ length: X[0].length }, (_, i) => i);
  const trees: TreeNode[] = [];

  const logits = X.map(() => initProbs.map((p) => Math.log(Math.max(p, 1e-10))));

  let s = seed;
  const random = () => {
    s = (s * 1103515245 + 12345) & 0x7fffffff;
    return s / 0x7fffffff;
  };

  // Use a subsample for each tree to speed up
  const sampleSize = Math.min(X.length, 800);

  for (let t = 0; t < numTrees; t++) {
    const targetClass = t % numLabels;

    // Subsample
    const sampleX: number[][] = [];
    const sampleY: number[] = [];
    for (let i = 0; i < sampleSize; i++) {
      const idx = Math.floor(random() * X.length);
      sampleX.push(X[idx]);
      sampleY.push(y[idx]);
    }

    const residualY = sampleY.map((origY) => {
      const probs = softmax(logits[0]); // simplified
      const res = (origY === targetClass ? 1 : 0) - probs[targetClass];
      return res > 0 ? targetClass : (targetClass + 1) % numLabels;
    });

    const tree = buildTree(sampleX, residualY, featureIndices, 0, maxDepth, 10);
    trees.push(tree);

    // Update logits on full data
    for (let i = 0; i < X.length; i++) {
      const pred = predictTree(tree, X[i]);
      logits[i][targetClass] += learningRate * (pred === targetClass ? 1 : -0.5);
    }
  }

  return { trees, initProbs, numLabels, learningRate };
}

function predictGradientBoosting(gb: GradientBoosting, x: number[]): number[] {
  const logits = [...gb.initProbs.map((p) => Math.log(Math.max(p, 1e-10)))];
  for (let t = 0; t < gb.trees.length; t++) {
    const targetClass = t % gb.numLabels;
    const pred = predictTree(gb.trees[t], x);
    logits[targetClass] += gb.learningRate * (pred === targetClass ? 1 : -0.5);
  }
  return softmax(logits);
}

// ===== Logistic Regression (multinomial) =====
interface LogisticRegression {
  weights: number[][];
  bias: number[];
  numLabels: number;
}

function trainLogisticRegression(X: number[][], y: number[], epochs: number, lr: number): LogisticRegression {
  const numLabels = 3;
  const numFeatures = X[0].length;
  const weights: number[][] = Array.from({ length: numLabels }, () => new Array(numFeatures).fill(0));
  const bias: number[] = new Array(numLabels).fill(0);

  for (let epoch = 0; epoch < epochs; epoch++) {
    for (let i = 0; i < X.length; i++) {
      const logits = new Array(numLabels).fill(0);
      for (let c = 0; c < numLabels; c++) {
        for (let f = 0; f < numFeatures; f++) {
          logits[c] += weights[c][f] * X[i][f];
        }
        logits[c] += bias[c];
      }
      const probs = softmax(logits);

      for (let c = 0; c < numLabels; c++) {
        const err = (y[i] === c ? 1 : 0) - probs[c];
        for (let f = 0; f < numFeatures; f++) {
          weights[c][f] += lr * err * X[i][f];
        }
        bias[c] += lr * err;
      }
    }
  }

  return { weights, bias, numLabels };
}

function predictLogisticRegression(lr: LogisticRegression, x: number[]): number[] {
  const logits = new Array(lr.numLabels).fill(0);
  for (let c = 0; c < lr.numLabels; c++) {
    for (let f = 0; f < x.length; f++) {
      logits[c] += lr.weights[c][f] * x[f];
    }
    logits[c] += lr.bias[c];
  }
  return softmax(logits);
}

// ===== Evaluation =====
function evaluate(X: number[][], y: number[], predictFn: (x: number[]) => number[]): { accuracy: number; precision: number; recall: number; f1: number; confusion: number[][] } {
  const confusion = Array.from({ length: 3 }, () => [0, 0, 0]);
  for (let i = 0; i < X.length; i++) {
    const probs = predictFn(X[i]);
    const pred = probs.indexOf(Math.max(...probs));
    confusion[y[i]][pred]++;
  }

  let correct = 0;
  for (let i = 0; i < 3; i++) correct += confusion[i][i];
  const accuracy = X.length > 0 ? correct / X.length : 0;

  let totalPrecision = 0, totalRecall = 0, totalF1 = 0;
  let count = 0;
  for (let c = 0; c < 3; c++) {
    const tp = confusion[c][c];
    const fp = confusion[0][c] + confusion[1][c] + confusion[2][c] - tp;
    const fn = confusion[c][0] + confusion[c][1] + confusion[c][2] - tp;
    if (tp + fp > 0 && tp + fn > 0) {
      const precision = tp / (tp + fp);
      const recall = tp / (tp + fn);
      const f1 = (2 * precision * recall) / (precision + recall);
      totalPrecision += precision;
      totalRecall += recall;
      totalF1 += f1;
      count++;
    }
  }

  return {
    accuracy,
    precision: count > 0 ? totalPrecision / count : 0,
    recall: count > 0 ? totalRecall / count : 0,
    f1: count > 0 ? totalF1 / count : 0,
    confusion,
  };
}

// ===== Feature importance helper =====
function computeTreeFeatureUsage(trees: TreeNode[], numFeatures: number): number[] {
  const usage = new Array(numFeatures).fill(0);
  function countUsage(node: TreeNode) {
    if (!node.isLeaf && node.feature !== undefined) {
      usage[node.feature]++;
      countUsage(node.left!);
      countUsage(node.right!);
    }
  }
  for (const tree of trees) countUsage(tree);
  return usage;
}

// ===== Main training function =====
export interface TrainedModel {
  name: ModelName;
  predict: (x: number[]) => number[];
  metrics: ModelMetrics;
  encoders: Record<string, Map<string, number>>;
  featureImportance: { feature: string; importance: number }[];
}

export function trainModel(
  name: ModelName,
  trainData: DataRecord[],
  testData: DataRecord[],
  valData: DataRecord[],
  features: FeatureKey[]
): TrainedModel {
  const { X: XTrain, y: yTrain, encoders } = prepareData(trainData, features);
  const { X: XTest, y: yTest } = prepareData(testData, features);
  const { X: XVal, y: yVal } = prepareData(valData, features);

  let predictFn: (x: number[]) => number[];
  let featureImportance: { feature: string; importance: number }[] = [];

  if (name === "RandomForest") {
    // 10 trees, depth 8, bootstrap 800 samples — fast but still effective
    const rf = trainRandomForest(XTrain, yTrain, 10, 8, Math.max(2, Math.floor(Math.sqrt(features.length))), 42);
    predictFn = (x) => predictRandomForest(rf, x);
    const usage = computeTreeFeatureUsage(rf.trees, features.length);
    const total = usage.reduce((a, b) => a + b, 0) || 1;
    featureImportance = features.map((f, i) => ({ feature: f, importance: usage[i] / total }));
  } else if (name === "GradientBoosting") {
    // 15 trees, depth 4 — lightweight
    const gb = trainGradientBoosting(XTrain, yTrain, 15, 4, 0.3, 42);
    predictFn = (x) => predictGradientBoosting(gb, x);
    const usage = computeTreeFeatureUsage(gb.trees, features.length);
    const total = usage.reduce((a, b) => a + b, 0) || 1;
    featureImportance = features.map((f, i) => ({ feature: f, importance: usage[i] / total }));
  } else if (name === "DecisionTree") {
    const tree = buildTree(XTrain, yTrain, Array.from({ length: features.length }, (_, i) => i), 0, 10, 5);
    predictFn = (x) => predictTreeProb(tree, x, 3);
    const usage = computeTreeFeatureUsage([tree], features.length);
    const total = usage.reduce((a, b) => a + b, 0) || 1;
    featureImportance = features.map((f, i) => ({ feature: f, importance: usage[i] / total }));
  } else {
    // LogisticRegression — 30 epochs
    const lr = trainLogisticRegression(XTrain, yTrain, 30, 0.01);
    predictFn = (x) => predictLogisticRegression(lr, x);
    const importance: number[] = new Array(features.length).fill(0);
    for (let c = 0; c < 3; c++) {
      for (let f = 0; f < features.length; f++) {
        importance[f] += Math.abs(lr.weights[c][f]);
      }
    }
    const total = importance.reduce((a, b) => a + b, 0) || 1;
    featureImportance = features.map((f, i) => ({ feature: f, importance: importance[i] / total }));
  }

  const trainEval = evaluate(XTrain, yTrain, predictFn);
  const testEval = evaluate(XTest, yTest, predictFn);
  const valEval = evaluate(XVal, yVal, predictFn);

  return {
    name,
    predict: predictFn,
    encoders,
    featureImportance,
    metrics: {
      name,
      accuracy: testEval.accuracy,
      precision: testEval.precision,
      recall: testEval.recall,
      f1Score: testEval.f1,
      confusionMatrix: testEval.confusion,
      trainAccuracy: trainEval.accuracy,
      valAccuracy: valEval.accuracy,
      testAccuracy: testEval.accuracy,
    },
  };
}

export function predictInput(
  model: TrainedModel,
  input: PredictionInput,
  features: FeatureKey[]
): PredictionResult {
  const x = encode(input, model.encoders, features);
  const probs = model.predict(x);
  const maxIdx = probs.indexOf(Math.max(...probs));

  return {
    prediction: LABELS[maxIdx] as Label,
    probabilities: {
      "إنهاء": probs[0],
      "تخرج": probs[1],
      "تمديد": probs[2],
    },
    confidence: probs[maxIdx],
  };
}

export { trainTestValSplit };
