import { tanimotoSimilarity } from "@/lib/chem/fingerprints";
import {
  buildFeatureVector,
  morganBitsFromBytes,
  scaledDescriptors,
  sigmoid,
  type ApplicabilityDomain,
  type ClassificationMetrics,
  type DescriptorSpec,
  type RegressionMetrics,
  type Scaler,
} from "@/lib/ml/qsar";

export type TreeQsarSpec = {
  schema_version: number;
  source: string;
  target: string;
  endpoint: string;
  features: {
    morgan: {
      radius: number;
      nBits: number;
      bitOrder: "lsb" | "msb";
    };
    descriptors: DescriptorSpec[];
  };
  classification: {
    name: string;
    onnx: string;
    scaler: Scaler;
    calibration: { a: number; b: number };
    decision_threshold: number;
    metrics: ClassificationMetrics & {
      decision_threshold?: number;
      validation_sensitivity?: number;
      validation_specificity?: number;
    };
    conformal: {
      method: string;
      coverage: number;
      alpha: number;
      q: number;
      n_calibration: number;
    };
    training: { n_train: number; n_val: number; n_test: number };
  };
  regression: {
    name: string;
    onnx: string;
    scaler: Scaler;
    metrics: RegressionMetrics;
    conformal: {
      method: string;
      coverage: number;
      alpha: number;
      q: number;
      n_calibration: number;
      unit: string;
    };
    training: { n_train: number; n_test: number };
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
};

type OrtModule = typeof import("onnxruntime-web/wasm");

export type TreeQsar = {
  ort: OrtModule;
  spec: TreeQsarSpec;
  classifier: import("onnxruntime-web/wasm").InferenceSession;
  regressor: import("onnxruntime-web/wasm").InferenceSession;
  trainingFingerprints: Uint8Array;
};

export type TreePrediction = {
  probability: number;
  rawProbability: number;
  pIC50: number;
  ad: ApplicabilityDomain;
  interval: { low: number; high: number; coverage: number } | null;
  conformalStatus: "confident-active" | "confident-inactive" | "uncertain" | "empty";
};

let treePromise: Promise<TreeQsar> | null = null;

export function loadTreeQsar(): Promise<TreeQsar> {
  if (!treePromise) {
    treePromise = (async () => {
      const ort = await import("onnxruntime-web/wasm");
      ort.env.wasm.wasmPaths = "/ort/";
      ort.env.wasm.numThreads = 1;
      ort.env.wasm.proxy = false;

      const [specResponse, classifierResponse, regressorResponse, fingerprintResponse] =
        await Promise.all([
          fetch("/models/egfr/onnx/qsar_tree_spec.json"),
          fetch("/models/egfr/onnx/xgboost_classifier.onnx"),
          fetch("/models/egfr/onnx/lightgbm_regressor.onnx"),
          fetch("/models/egfr/onnx/tree_training_fingerprints.bin"),
        ]);

      for (const [name, response] of [
        ["spec", specResponse],
        ["classifier", classifierResponse],
        ["regressor", regressorResponse],
        ["fingerprints", fingerprintResponse],
      ] as const) {
        if (!response.ok) {
          throw new Error(`Failed to load tree QSAR ${name} (${response.status}).`);
        }
      }

      const spec = (await specResponse.json()) as TreeQsarSpec;
      const [classifierBytes, regressorBytes, fingerprintBytes] = await Promise.all([
        classifierResponse.arrayBuffer(),
        regressorResponse.arrayBuffer(),
        fingerprintResponse.arrayBuffer(),
      ]);

      const [classifier, regressor] = await Promise.all([
        ort.InferenceSession.create(new Uint8Array(classifierBytes), {
          executionProviders: ["wasm"],
        }),
        ort.InferenceSession.create(new Uint8Array(regressorBytes), {
          executionProviders: ["wasm"],
        }),
      ]);

      return {
        ort,
        spec,
        classifier,
        regressor,
        trainingFingerprints: new Uint8Array(fingerprintBytes),
      };
    })().catch((error) => {
      treePromise = null;
      throw error;
    });
  }

  return treePromise;
}

export async function predictTree(
  tree: TreeQsar,
  morganBytes: Uint8Array,
  descriptorValues: number[],
): Promise<TreePrediction> {
  const { spec, ort } = tree;
  const morganBits = morganBitsFromBytes(morganBytes, spec.features.morgan.nBits);

  const classificationFeatures = buildFeatureVector(
    morganBits,
    scaledDescriptors(descriptorValues, spec.classification.scaler),
  );
  const regressionFeatures = buildFeatureVector(
    morganBits,
    scaledDescriptors(descriptorValues, spec.regression.scaler),
  );

  const classificationTensor = new ort.Tensor("float32", classificationFeatures, [
    1,
    classificationFeatures.length,
  ]);
  const classificationOutputs = await tree.classifier.run({
    [tree.classifier.inputNames[0]]: classificationTensor,
  });
  const classificationKey =
    tree.classifier.outputNames.find((name) => name.toLowerCase().includes("prob")) ??
    tree.classifier.outputNames[tree.classifier.outputNames.length - 1];
  const probabilities = classificationOutputs[classificationKey].data as Float32Array;
  const rawProbability = Number(probabilities[1] ?? probabilities[0]);
  const probability = sigmoid(
    spec.classification.calibration.a * rawProbability + spec.classification.calibration.b,
  );

  const regressionTensor = new ort.Tensor("float32", regressionFeatures, [
    1,
    regressionFeatures.length,
  ]);
  const regressionOutputs = await tree.regressor.run({
    [tree.regressor.inputNames[0]]: regressionTensor,
  });
  const regressionKey = tree.regressor.outputNames[0];
  const pIC50 = Number((regressionOutputs[regressionKey].data as Float32Array)[0]);

  const q = spec.classification.conformal.q;
  const activeIncluded = probability >= 1 - q;
  const inactiveIncluded = 1 - probability >= 1 - q;
  const conformalStatus: TreePrediction["conformalStatus"] =
    activeIncluded && inactiveIncluded
      ? "uncertain"
      : activeIncluded
        ? "confident-active"
        : inactiveIncluded
          ? "confident-inactive"
          : "empty";

  const regressionQ = spec.regression.conformal.q;

  return {
    probability,
    rawProbability,
    pIC50,
    ad: computeTreeApplicabilityDomain(morganBytes, tree.trainingFingerprints, spec),
    interval: {
      low: pIC50 - regressionQ,
      high: pIC50 + regressionQ,
      coverage: spec.regression.conformal.coverage,
    },
    conformalStatus,
  };
}

export function computeTreeApplicabilityDomain(
  queryBytes: Uint8Array,
  trainingFingerprints: Uint8Array,
  spec: TreeQsarSpec,
): ApplicabilityDomain {
  const bytesPerMolecule = spec.applicability_domain.n_bits / 8;
  const count = spec.applicability_domain.count;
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
    maxSimilarity >= spec.applicability_domain.in_domain_threshold
      ? "in-domain"
      : maxSimilarity >= spec.applicability_domain.out_domain_threshold
        ? "borderline"
        : "out-of-domain";

  return { maxSimilarity, status };
}
