import { tanimotoSimilarity } from "@/lib/chem/fingerprints";

export type IndexedMolecule = {
  id: string;
  smiles: string;
  pIC50: number;
  activityBand: "active" | "inactive" | "intermediate";
  scaffold: string;
  mw: number;
  clogp: number;
  tpsa: number;
  hbd: number;
  hba: number;
  rotatable: number;
  nMeasurements: number;
};

export type SimilarityIndex = {
  schema_version: number;
  source: string;
  generated_at: string;
  count: number;
  nBits: number;
  radius: number;
  fingerprints: string;
  molecules: IndexedMolecule[];
};

export type SimilarityHit = {
  molecule: IndexedMolecule;
  similarity: number;
};

let indexPromise: Promise<{ index: SimilarityIndex; fingerprints: Uint8Array }> | null = null;

export function loadSimilarityIndex(): Promise<{
  index: SimilarityIndex;
  fingerprints: Uint8Array;
}> {
  if (!indexPromise) {
    indexPromise = fetch("/data/similarity_index.json")
      .then(async (response) => {
        if (!response.ok) {
          throw new Error(`Failed to load similarity index (${response.status}).`);
        }
        const index = (await response.json()) as SimilarityIndex;

        const fingerprintResponse = await fetch(index.fingerprints);
        if (!fingerprintResponse.ok) {
          throw new Error(`Failed to load similarity fingerprints (${fingerprintResponse.status}).`);
        }

        const fingerprints = new Uint8Array(await fingerprintResponse.arrayBuffer());
        const expectedBytes = index.count * (index.nBits / 8);

        if (index.molecules.length !== index.count) {
          throw new Error("Similarity index metadata is inconsistent.");
        }
        if (fingerprints.byteLength !== expectedBytes) {
          throw new Error("Similarity fingerprint binary does not match the index metadata.");
        }

        return { index, fingerprints };
      })
      .catch((error) => {
        indexPromise = null;
        throw error;
      });
  }

  return indexPromise;
}

export function findNearestNeighbours(
  queryFingerprint: Uint8Array,
  indexFingerprints: Uint8Array,
  index: SimilarityIndex,
  topK = 12,
): SimilarityHit[] {
  const bytesPerMolecule = index.nBits / 8;
  const hits: SimilarityHit[] = [];

  for (let position = 0; position < index.count; position += 1) {
    const start = position * bytesPerMolecule;
    const end = start + bytesPerMolecule;
    const similarity = tanimotoSimilarity(
      queryFingerprint,
      indexFingerprints.subarray(start, end),
    );
    hits.push({ molecule: index.molecules[position], similarity });
  }

  return hits.sort((a, b) => b.similarity - a.similarity).slice(0, topK);
}
