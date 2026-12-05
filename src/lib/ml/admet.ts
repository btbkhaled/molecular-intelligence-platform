import { tanimotoSimilarity } from "@/lib/chem/fingerprints";
import {
  buildFeatureVector,
  morganBitsFromBytes,
  scaledDescriptors,
  sigmoid,
  type ApplicabilityDomain,
  type DescriptorSpec,
  type Scaler,
} from "@/lib/ml/qsar";

export type AdmetEndpointSpec = {
  key: string;
  name: string;
  task: "regression" | "classification";
  dimension: string;
  units: string;
  onnx: string;
  scaler: Scaler;
  calibration: { a: number; b: number } | null;
  decision_threshold: number | null;
  conformal: {
    method: string;
    coverage: number;
    alpha: number;
    q: number;
    n_calibration: number;
    unit?: string;
  };
  metrics: Record<string, number>;
  dummy_metrics: Record<string, number | null>;
  training: {
    n_train: number;
    n_val: number;
    n_test: number;
    n_raw_rows: number;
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

export type AdmetSpec = {
  schema_version: number;
  source: string;
  generated_at: string;
  features: {
    morgan: { radius: number; nBits: number; bitOrder: "lsb" | "msb" };
    descriptors: DescriptorSpec[];
  };
  endpoints: AdmetEndpointSpec[];
};

type OrtModule = typeof import("onnxruntime-web/wasm");

export type AdmetModel = {
  ort: OrtModule;
  spec: AdmetSpec;
  sessions: Record<string, import("onnxruntime-web/wasm").InferenceSession>;
  fingerprints: Record<string, Uint8Array>;
};

export type AdmetPrediction = {
  endpoint: AdmetEndpointSpec;
  value: number | null;
  probability: number | null;
  positive: boolean | null;
  ad: ApplicabilityDomain;
  interval: { low: number; high: number; coverage: number } | null;
  conformalStatus: "confident-positive" | "confident-negative" | "uncertain" | "empty" | null;
  error: string | null;
};

let admetPromise: Promise<AdmetModel> | null = null;

export function loadAdmet(): Promise<AdmetModel> {
  if (!admetPromise) {
    admetPromise = (async () => {
      const ort = await import("onnxruntime-web/wasm");
      ort.env.wasm.wasmPaths = "/ort/";
      ort.env.wasm.numThreads = 1;
      ort.env.wasm.proxy = false;

      const specResponse = await fetch("/models/admet/admet_spec.json");
      if (!specResponse.ok) {
        throw new Error(`Failed to load ADMET spec (${specResponse.status}).`);
      }
      const spec = (await specResponse.json()) as AdmetSpec;

      const [sessions, fingerprints] = await Promise.all([
        Promise.all(
          spec.endpoints.map(async (endpoint) => {
            const response = await fetch(endpoint.onnx);
            if (!response.ok) {
              throw new Error(`Failed to load ${endpoint.name} model (${response.status}).`);
            }
            const session = await ort.InferenceSession.create(
              new Uint8Array(await response.arrayBuffer()),
              { executionProviders: ["wasm"] },
            );
            return [endpoint.key, session] as const;
          }),
        ).then((entries) => Object.fromEntries(entries)),
        Promise.all(
          spec.endpoints.map(async (endpoint) => {
            const response = await fetch(endpoint.applicability_domain.training_fingerprints);
            if (!response.ok) {
              throw new Error(`Failed to load ${endpoint.name} fingerprints (${response.status}).`);
            }
            return [endpoint.key, new Uint8Array(await response.arrayBuffer())] as const;
          }),
        ).then((entries) => Object.fromEntries(entries)),
      ]);

      return { ort, spec, sessions, fingerprints };
    })().catch((error) => {
      admetPromise = null;
      throw error;
    });
  }

  return admetPromise;
}

export async function predictAdmet(
  model: AdmetModel,
  morganBytes: Uint8Array,
  descriptorValues: number[],
): Promise<AdmetPrediction[]> {
  const { spec, ort } = model;
  const morganBits = morganBitsFromBytes(morganBytes, spec.features.morgan.nBits);

  return Promise.all(
    spec.endpoints.map(async (endpoint) => {
      try {
        const features = buildFeatureVector(
          morganBits,
          scaledDescriptors(descriptorValues, endpoint.scaler),
        );
        const tensor = new ort.Tensor("float32", features, [1, features.length]);
        const session = model.sessions[endpoint.key];
        const outputs = await session.run({
          [session.inputNames[0]]: tensor,
        });

        let value: number | null = null;
        let probability: number | null = null;
        let positive: boolean | null = null;
        let interval: AdmetPrediction["interval"] = null;
        let conformalStatus: AdmetPrediction["conformalStatus"] = null;

        if (endpoint.task === "regression") {
          const outputName = session.outputNames[0];
          value = Number((outputs[outputName].data as Float32Array)[0]);
          interval = {
            low: value - endpoint.conformal.q,
            high: value + endpoint.conformal.q,
            coverage: endpoint.conformal.coverage,
          };
        } else {
          const probabilityName =
            session.outputNames.find((name) => name.toLowerCase().includes("prob")) ??
            session.outputNames[session.outputNames.length - 1];
          const data = outputs[probabilityName].data as Float32Array;
          const rawProbability = data.length === 1 ? Number(data[0]) : Number(data[1]);
          probability = endpoint.calibration
            ? sigmoid(endpoint.calibration.a * rawProbability + endpoint.calibration.b)
            : rawProbability;
          positive = probability >= (endpoint.decision_threshold ?? 0.5);

          const q = endpoint.conformal.q;
          const positiveIncluded = probability >= 1 - q;
          const negativeIncluded = 1 - probability >= 1 - q;
          conformalStatus =
            positiveIncluded && negativeIncluded
              ? "uncertain"
              : positiveIncluded
                ? "confident-positive"
                : negativeIncluded
                  ? "confident-negative"
                  : "empty";
        }

        return {
          endpoint,
          value,
          probability,
          positive,
          ad: computeAdmetApplicabilityDomain(
            morganBytes,
            model.fingerprints[endpoint.key],
            endpoint,
          ),
          interval,
          conformalStatus,
          error: null,
        };
      } catch (cause) {
        console.error(`ADMET ${endpoint.key} failed`, cause);
        return {
          endpoint,
          value: null,
          probability: null,
          positive: null,
          ad: { maxSimilarity: 0, status: "out-of-domain" as const },
          interval: null,
          conformalStatus: null,
          error: cause instanceof Error ? cause.message : "Endpoint inference failed.",
        };
      }
    }),
  );
}

export function computeAdmetApplicabilityDomain(
  queryBytes: Uint8Array,
  trainingFingerprints: Uint8Array,
  endpoint: AdmetEndpointSpec,
): ApplicabilityDomain {
  const bytesPerMolecule = endpoint.applicability_domain.n_bits / 8;
  const count = endpoint.applicability_domain.count;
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
    maxSimilarity >= endpoint.applicability_domain.in_domain_threshold
      ? "in-domain"
      : maxSimilarity >= endpoint.applicability_domain.out_domain_threshold
        ? "borderline"
        : "out-of-domain";

  return { maxSimilarity, status };
}

export function admetConformalLabel(
  endpoint: AdmetEndpointSpec,
  status: AdmetPrediction["conformalStatus"],
): string {
  switch (status) {
    case "confident-positive":
      return `Confident: ${admetClassificationLabel(endpoint, true)}`;
    case "confident-negative":
      return `Confident: ${admetClassificationLabel(endpoint, false)}`;
    case "uncertain":
      return "Uncertain (both labels in set)";
    case "empty":
      return "Abstain (empty set)";
    default:
      return "—";
  }
}

export function admetClassificationLabel(
  endpoint: AdmetEndpointSpec,
  positive: boolean | null,
): string {
  if (positive === null) return "—";
  if (endpoint.key === "herg") {
    return positive ? "High hERG risk" : "Low hERG risk";
  }
  if (endpoint.key === "ames") {
    return positive ? "Mutagenicity positive" : "Mutagenicity negative";
  }
  if (endpoint.key === "cyp3a4") {
    return positive ? "CYP3A4 inhibitor" : "Non-inhibitor";
  }
  return positive ? "Positive" : "Negative";
}
