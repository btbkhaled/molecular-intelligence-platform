import { tanimotoSimilarity } from "@/lib/chem/fingerprints";

export type DescriptorSpec = {
  key: string;
  label: string;
  unit: string;
  digits: number;
};

export type Scaler = {
  mean: number[];
  scale: number[];
};

export type ClassificationMetrics = {
  n: number;
  prevalence: number;
  roc_auc: number;
  pr_auc: number;
  mcc: number;
  f1: number;
  precision: number;
  recall: number;
  specificity: number;
  brier: number;
  ece: number;
  confusion_matrix: { tn: number; fp: number; fn: number; tp: number };
};

export type RegressionMetrics = {
  n: number;
  mae: number;
  rmse: number;
  r2: number;
  pearson: number;
  spearman: number;
};

export type SplitMetrics<T> = {
  test: T;
  validation?: T;
  split: Record<string, number>;
  alpha?: number;
};

export type QsarModel = {
  schema_version: number;
  model: {
    name: string;
    version: string;
    trained_at: string;
    dataset: string;
    target: string;
    endpoint: string;
    split: string;
    seed: number;
    status: string;
  };
  features: {
    morgan: {
      radius: number;
      nBits: number;
      bitOrder: "lsb" | "msb";
    };
    descriptors: DescriptorSpec[];
  };
  classification: {
    scaler: Scaler;
    active_threshold: number;
    inactive_threshold: number;
    coefficients: number[];
    intercept: number;
    calibration: { a: number; b: number };
    decision_threshold: number;
    feature_means: number[];
    base_logit: number;
    base_probability: number;
    global_importance: {
      descriptors: { key: string; label: string; mean_abs_shap: number }[];
      morgan_bits: { bit: number; mean_abs_shap: number }[];
    };
    metrics: {
      scaffold: SplitMetrics<ClassificationMetrics>;
      random: SplitMetrics<ClassificationMetrics>;
    };
    training: {
      n_features: number;
      n_train: number;
      n_val: number;
      n_test: number;
    };
  };
  regression: {
    scaler: Scaler;
    coefficients: number[];
    intercept: number;
    alpha: number;
    metrics: {
      scaffold: SplitMetrics<RegressionMetrics>;
      random: SplitMetrics<RegressionMetrics>;
    };
    training: {
      n_features: number;
      n_train: number;
      n_val: number;
      n_test: number;
    };
  };
  applicability_domain: {
    method: string;
    sample_size: number;
    in_domain_threshold: number;
    out_domain_threshold: number;
    median_max_similarity: number;
    training_fingerprints: string;
    count: number;
    n_bits: number;
  };
  dataset: {
    n_molecules: number;
    n_scaffolds: number;
    source: string;
  };
};

export type ApplicabilityDomain = {
  maxSimilarity: number;
  status: "in-domain" | "borderline" | "out-of-domain";
};

export type Contribution = {
  index: number;
  label: string;
  value: number;
  contribution: number;
  kind: "descriptor" | "morgan";
};

let modelPromise: Promise<QsarModel> | null = null;
let fingerprintPromise: Promise<Uint8Array> | null = null;

export function loadQsarModel(): Promise<QsarModel> {
  if (!modelPromise) {
    modelPromise = fetch("/models/egfr/qsar_baseline.json")
      .then((response) => {
        if (!response.ok) {
          throw new Error(`Failed to load QSAR model (${response.status}).`);
        }
        return response.json() as Promise<QsarModel>;
      })
      .catch((error) => {
        modelPromise = null;
        throw error;
      });
  }
  return modelPromise;
}

export function loadTrainingFingerprints(model: QsarModel): Promise<Uint8Array> {
  if (!fingerprintPromise) {
    fingerprintPromise = fetch(model.applicability_domain.training_fingerprints)
      .then((response) => {
        if (!response.ok) {
          throw new Error(`Failed to load applicability-domain fingerprints (${response.status}).`);
        }
        return response.arrayBuffer();
      })
      .then((buffer) => new Uint8Array(buffer))
      .catch((error) => {
        fingerprintPromise = null;
        throw error;
      });
  }
  return fingerprintPromise;
}

/**
 * RDKit.js returns Morgan fingerprints packed with the least-significant bit
 * first. Python's MorganGenerator returns the same bit order. Expand the bytes
 * into a 0/1 vector so coefficients trained in Python apply directly.
 */
export function morganBitsFromBytes(bytes: Uint8Array, nBits: number): Uint8Array {
  const bits = new Uint8Array(nBits);
  const limit = Math.min(bytes.length * 8, nBits);

  for (let index = 0; index < limit; index += 1) {
    const byte = bytes[Math.floor(index / 8)];
    bits[index] = (byte >> (index % 8)) & 1;
  }

  return bits;
}

export function scaledDescriptors(
  values: number[],
  scaler: Scaler,
): number[] {
  return values.map((value, index) => {
    const mean = scaler.mean[index] ?? 0;
    const scale = scaler.scale[index] || 1;
    return (value - mean) / scale;
  });
}

export function buildFeatureVector(
  morganBits: Uint8Array,
  descriptors: number[],
): Float32Array {
  const vector = new Float32Array(morganBits.length + descriptors.length);
  vector.set(morganBits, 0);
  vector.set(descriptors, morganBits.length);
  return vector;
}

export function dot(coefficients: number[], features: Float32Array): number {
  let total = 0;
  const length = Math.min(coefficients.length, features.length);
  for (let index = 0; index < length; index += 1) {
    total += coefficients[index] * features[index];
  }
  return total;
}

export function sigmoid(value: number): number {
  if (value >= 0) {
    const exp = Math.exp(-value);
    return 1 / (1 + exp);
  }
  const exp = Math.exp(value);
  return exp / (1 + exp);
}

export function predictClassification(model: QsarModel, features: Float32Array) {
  const score = dot(model.classification.coefficients, features) + model.classification.intercept;
  const probability = sigmoid(
    model.classification.calibration.a * score + model.classification.calibration.b,
  );
  return { score, probability };
}

export function predictRegression(model: QsarModel, features: Float32Array) {
  return dot(model.regression.coefficients, features) + model.regression.intercept;
}

export function computeApplicabilityDomain(
  queryBytes: Uint8Array,
  trainingFingerprints: Uint8Array,
  model: QsarModel,
): ApplicabilityDomain {
  const bytesPerMolecule = model.applicability_domain.n_bits / 8;
  const count = model.applicability_domain.count;
  let maxSimilarity = 0;

  for (let index = 0; index < count; index += 1) {
    const start = index * bytesPerMolecule;
    const end = start + bytesPerMolecule;
    const similarity = tanimotoSimilarity(queryBytes, trainingFingerprints.subarray(start, end));
    if (similarity > maxSimilarity) {
      maxSimilarity = similarity;
    }
  }

  const status: ApplicabilityDomain["status"] =
    maxSimilarity >= model.applicability_domain.in_domain_threshold
      ? "in-domain"
      : maxSimilarity >= model.applicability_domain.out_domain_threshold
        ? "borderline"
        : "out-of-domain";

  return { maxSimilarity, status };
}

export function topContributions(
  coefficients: number[],
  features: Float32Array,
  descriptorSpecs: DescriptorSpec[],
  nBits: number,
  featureMeans?: number[],
  top = 6,
): { descriptors: Contribution[]; bits: Contribution[] } {
  const descriptorContributions: Contribution[] = descriptorSpecs.map((spec, index) => {
    const featureIndex = nBits + index;
    const value = features[featureIndex] ?? 0;
    const mean = featureMeans?.[featureIndex] ?? 0;
    return {
      index: featureIndex,
      label: spec.label,
      value,
      contribution: (coefficients[featureIndex] ?? 0) * (value - mean),
      kind: "descriptor",
    };
  });

  const bitContributions: Contribution[] = [];
  for (let index = 0; index < nBits; index += 1) {
    const value = features[index] ?? 0;
    const mean = featureMeans?.[index] ?? 0;
    const contribution = (coefficients[index] ?? 0) * (value - mean);
    if (Math.abs(contribution) < 1e-9) continue;
    bitContributions.push({
      index,
      label: `Morgan bit ${index}`,
      value,
      contribution,
      kind: "morgan",
    });
  }

  const sortByImpact = (a: Contribution, b: Contribution) =>
    Math.abs(b.contribution) - Math.abs(a.contribution);

  return {
    descriptors: descriptorContributions.sort(sortByImpact).slice(0, top),
    bits: bitContributions.sort(sortByImpact).slice(0, top),
  };
}

export function adLabel(status: ApplicabilityDomain["status"]): string {
  switch (status) {
    case "in-domain":
      return "In domain";
    case "borderline":
      return "Borderline";
    default:
      return "Out of domain";
  }
}
