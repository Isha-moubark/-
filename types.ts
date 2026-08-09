export type Label = "إنهاء" | "تخرج" | "تمديد";

export interface DataRecord {
  college: string;
  degree: string;
  specialty: string;
  country: string;
  label: Label;
}

export type FeatureKey = "college" | "degree" | "specialty" | "country";

export interface PredictionInput {
  college: string;
  degree: string;
  specialty: string;
  country: string;
}

export interface PredictionResult {
  prediction: Label;
  probabilities: Record<Label, number>;
  confidence: number;
}

export interface ModelMetrics {
  name: string;
  accuracy: number;
  precision: number;
  recall: number;
  f1Score: number;
  confusionMatrix: number[][];
  trainAccuracy: number;
  valAccuracy: number;
  testAccuracy: number;
}

export interface FeatureImportance {
  feature: string;
  importance: number;
}

export type ModelName = "RandomForest" | "GradientBoosting" | "DecisionTree" | "LogisticRegression";
