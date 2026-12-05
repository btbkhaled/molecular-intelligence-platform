"use client";

import * as React from "react";
import Papa from "papaparse";
import {
  AlertTriangle,
  Check,
  Download,
  FileSpreadsheet,
  Files,
  Loader2,
  Sparkles,
  Upload,
  X,
} from "lucide-react";
import { toast } from "sonner";

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Separator } from "@/components/ui/separator";
import { useRDKit } from "@/lib/chem/use-rdkit";
import { cn } from "@/lib/utils";

const MAX_RECORDS = 500;
const DISPLAY_LIMIT = 100;

type RawRecord = {
  label: string;
  input: string;
};

type LibraryRecord = {
  index: number;
  label: string;
  input: string;
  status: "valid" | "rejected";
  canonicalSmiles: string | null;
  transformation: string;
  nFragments: number | null;
  mw: number | null;
  clogp: number | null;
  tpsa: number | null;
  hbd: number | null;
  hba: number | null;
  error: string | null;
};

export function LibraryImporter() {
  const { status, rdkit, error: rdkitError } = useRDKit();
  const inputRef = React.useRef<HTMLInputElement>(null);
  const [records, setRecords] = React.useState<LibraryRecord[]>([]);
  const [fileName, setFileName] = React.useState<string | null>(null);
  const [error, setError] = React.useState<string | null>(null);
  const [isProcessing, setIsProcessing] = React.useState(false);
  const [truncated, setTruncated] = React.useState(false);

  const summary = React.useMemo(() => {
    const valid = records.filter((record) => record.status === "valid").length;
    const rejected = records.length - valid;
    const salts = records.filter(
      (record) => record.status === "valid" && (record.nFragments ?? 1) > 1,
    ).length;
    return { total: records.length, valid, rejected, salts };
  }, [records]);

  const isReady = status === "ready" && Boolean(rdkit);

  async function handleFile(file: File) {
    if (!rdkit) {
      setError("RDKit is still loading. Try again in a moment.");
      return;
    }

    setIsProcessing(true);
    setError(null);
    setRecords([]);
    setTruncated(false);
    setFileName(file.name);

    try {
      const text = await file.text();
      const parsed = parseFile(text, file.name);

      if (parsed.length === 0) {
        throw new Error("No molecular records found in this file.");
      }

      const limited = parsed.slice(0, MAX_RECORDS);
      setTruncated(parsed.length > MAX_RECORDS);

      const processed: LibraryRecord[] = [];

      for (let index = 0; index < limited.length; index += 1) {
        const record = limited[index];
        processed.push(analyzeRecord(rdkit, record, index));
        if (index > 0 && index % 25 === 0) {
          await new Promise((resolve) => setTimeout(resolve, 0));
        }
      }

      setRecords(processed);
      const rejected = processed.filter((item) => item.status === "rejected").length;
      toast.success(
        `Processed ${processed.length} records · ${processed.length - rejected} valid`,
      );
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Unable to read this file.");
      setRecords([]);
    } finally {
      setIsProcessing(false);
    }
  }

  function handleInputChange(event: React.ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    event.target.value = "";
    if (file) {
      void handleFile(file);
    }
  }

  function exportCsv() {
    if (records.length === 0) return;

    const header = [
      "index",
      "label",
      "status",
      "canonical_smiles",
      "transformation",
      "n_fragments",
      "mw",
      "clogp",
      "tpsa",
      "hbd",
      "hba",
      "error",
    ];
    const lines = records.map((record) =>
      [
        record.index + 1,
        record.label,
        record.status,
        record.canonicalSmiles ?? "",
        record.transformation,
        record.nFragments ?? "",
        record.mw ?? "",
        record.clogp ?? "",
        record.tpsa ?? "",
        record.hbd ?? "",
        record.hba ?? "",
        record.error ?? "",
      ]
        .map(csvEscape)
        .join(","),
    );

    const blob = new Blob([[header.join(","), ...lines].join("\n")], {
      type: "text/csv;charset=utf-8",
    });
    downloadBlob(blob, "molecular-library-processed.csv");
    toast.success("Processed library exported");
  }

  function downloadTemplate() {
    const blob = new Blob(
      [
        "name,smiles\nGefitinib,COc1cc2ncnc(Nc3ccc(F)c(Cl)c3)c2cc1OCCCN1CCOCC1\nCaffeine,CN1C=NC2=C1C(=O)N(C(=O)N2C)C\n",
      ],
      { type: "text/csv;charset=utf-8" },
    );
    downloadBlob(blob, "molecular-library-template.csv");
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-4 md:flex-row md:items-end md:justify-between">
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <Badge variant="outline" className="gap-1.5 border-primary/20 bg-primary/5 text-primary">
              <Files className="size-3" />
              Molecular library
            </Badge>
            <Badge variant="secondary" className="font-mono text-[10px]">
              CSV · SDF · SMI
            </Badge>
            <Badge variant="outline" className="font-mono text-[10px]">
              max {MAX_RECORDS} records
            </Badge>
          </div>
          <h2 className="mt-3 text-2xl font-semibold tracking-tight sm:text-3xl">
            Import a molecular library
          </h2>
          <p className="mt-2 max-w-2xl text-sm leading-relaxed text-muted-foreground">
            Validate a collection, keep the largest fragment when salts are
            present, compute descriptors and export a traceable processing log.
            Everything runs locally in the browser.
          </p>
        </div>
        <Badge variant={isReady ? "success" : "warning"}>
          {isReady ? "RDKit ready" : "Loading RDKit"}
        </Badge>
      </div>

      <div className="grid gap-4 lg:grid-cols-[1.2fr_0.8fr]">
        <Card className="bg-card/70">
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-sm">
              <Upload className="size-4 text-primary" />
              Upload a file
            </CardTitle>
            <CardDescription>
              CSV with a <span className="font-mono">smiles</span> column, SDF
              records separated by <span className="font-mono">$$$$</span>, or a
              one-SMILES-per-line file.
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-3">
            <input
              ref={inputRef}
              type="file"
              accept=".csv,.sdf,.smi,.txt,text/csv,chemical/x-mdl-sdfile"
              className="hidden"
              onChange={handleInputChange}
            />

            <button
              type="button"
              onClick={() => inputRef.current?.click()}
              disabled={!isReady || isProcessing}
              className={cn(
                "flex w-full flex-col items-center justify-center rounded-xl border border-dashed border-border/80 bg-background/30 px-6 py-10 text-center transition-colors",
                isReady && !isProcessing
                  ? "hover:border-primary/40 hover:bg-primary/5"
                  : "opacity-60",
              )}
            >
              {isProcessing ? (
                <Loader2 className="size-7 animate-spin text-primary" />
              ) : (
                <FileSpreadsheet className="size-7 text-primary" />
              )}
              <p className="mt-3 text-sm font-medium text-foreground">
                {isProcessing ? "Processing molecules…" : "Choose a CSV, SDF, SMI or TXT file"}
              </p>
              <p className="mt-1 text-[10px] text-muted-foreground">
                {fileName ?? "Nothing leaves your browser."}
              </p>
            </button>

            <div className="flex flex-wrap gap-2">
              <Button type="button" variant="outline" size="sm" onClick={downloadTemplate}>
                <Download className="size-3.5" />
                CSV template
              </Button>
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={exportCsv}
                disabled={records.length === 0}
              >
                <Download className="size-3.5" />
                Export processed CSV
              </Button>
            </div>

            {rdkitError && <InlineError message={rdkitError.message} />}
            {error && <InlineError message={error} />}
            {truncated && (
              <div className="flex items-start gap-2 rounded-lg border border-amber-500/20 bg-amber-500/5 px-3 py-2 text-[11px] text-muted-foreground">
                <AlertTriangle className="mt-0.5 size-3.5 shrink-0 text-amber-500" />
                The file exceeded {MAX_RECORDS} records; only the first {MAX_RECORDS}
                were processed.
              </div>
            )}
          </CardContent>
        </Card>

        <Card className="bg-card/60">
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-sm">
              <Sparkles className="size-4 text-primary" />
              Processing summary
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-3">
            <div className="grid grid-cols-2 gap-2">
              <SummaryStat label="Records" value={summary.total} />
              <SummaryStat label="Valid" value={summary.valid} tone="success" />
              <SummaryStat label="Rejected" value={summary.rejected} tone="danger" />
              <SummaryStat label="Salts stripped" value={summary.salts} tone="warning" />
            </div>
            <Separator />
            <div className="space-y-2 text-[10px] leading-relaxed text-muted-foreground">
              <p>
                <span className="text-foreground">Standardization logged here</span>{" "}
                — canonicalization and largest-fragment selection.
              </p>
              <p>
                Tautomer and charge normalization remain in the offline research
                pipeline; they are not silently applied in the browser.
              </p>
              <p>
                Rejected records keep their input and the RDKit error for audit.
              </p>
            </div>
          </CardContent>
        </Card>
      </div>

      {records.length > 0 && (
        <Card className="bg-card/60">
          <CardHeader className="pb-3">
            <CardTitle className="text-sm">Processing results</CardTitle>
            <CardDescription>
              Showing {Math.min(records.length, DISPLAY_LIMIT)} of {records.length}{" "}
              records. Export the CSV for the full table.
            </CardDescription>
          </CardHeader>
          <CardContent className="overflow-x-auto">
            <table className="w-full min-w-[900px] text-left text-xs">
              <thead>
                <tr className="border-b border-border/60 text-[10px] uppercase tracking-[0.12em] text-muted-foreground/70">
                  <th className="pb-2 pr-3 font-medium">#</th>
                  <th className="pb-2 pr-3 font-medium">Label</th>
                  <th className="pb-2 pr-3 font-medium">Status</th>
                  <th className="pb-2 pr-3 font-medium">Canonical SMILES</th>
                  <th className="pb-2 pr-3 font-medium">Transformation</th>
                  <th className="pb-2 pr-3 font-medium">MW</th>
                  <th className="pb-2 pr-3 font-medium">cLogP</th>
                  <th className="pb-2 font-medium">TPSA</th>
                </tr>
              </thead>
              <tbody>
                {records.slice(0, DISPLAY_LIMIT).map((record) => (
                  <tr key={record.index} className="border-b border-border/40 last:border-b-0">
                    <td className="py-2 pr-3 font-mono text-[10px] text-muted-foreground">
                      {record.index + 1}
                    </td>
                    <td className="max-w-[140px] truncate py-2 pr-3 text-[10px] text-foreground">
                      {record.label}
                    </td>
                    <td className="py-2 pr-3">
                      <Badge
                        variant={record.status === "valid" ? "success" : "danger"}
                        className="gap-1 px-1.5 py-0 text-[9px]"
                      >
                        {record.status === "valid" ? <Check className="size-2.5" /> : <X className="size-2.5" />}
                        {record.status}
                      </Badge>
                    </td>
                    <td className="max-w-[260px] py-2 pr-3">
                      {record.status === "valid" ? (
                        <span className="block truncate font-mono text-[10px] text-muted-foreground" title={record.canonicalSmiles ?? ""}>
                          {record.canonicalSmiles}
                        </span>
                      ) : (
                        <span className="block truncate text-[10px] text-rose-600 dark:text-rose-300" title={record.error ?? ""}>
                          {record.error}
                        </span>
                      )}
                    </td>
                    <td className="py-2 pr-3 text-[10px] text-muted-foreground">
                      {record.transformation}
                    </td>
                    <td className="py-2 pr-3 font-mono text-[10px]">
                      {record.mw?.toFixed(1) ?? "—"}
                    </td>
                    <td className="py-2 pr-3 font-mono text-[10px]">
                      {record.clogp?.toFixed(2) ?? "—"}
                    </td>
                    <td className="py-2 font-mono text-[10px]">
                      {record.tpsa?.toFixed(1) ?? "—"}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </CardContent>
        </Card>
      )}
    </div>
  );
}

function parseFile(text: string, fileName: string): RawRecord[] {
  const extension = fileName.split(".").pop()?.toLowerCase() ?? "";

  if (extension === "sdf" || text.includes("$$$$")) {
    return text
      .split(/\$\$\$\$/)
      .map((block) => block.trim())
      .filter(Boolean)
      .map((block, index) => ({
        label: `SDF record ${index + 1}`,
        input: block,
      }));
  }

  if (extension === "csv") {
    const parsed = Papa.parse<string[]>(text, { skipEmptyLines: true });
    if (parsed.errors.length > 0) {
      throw new Error(parsed.errors[0]?.message ?? "Invalid CSV file.");
    }
    const rows = parsed.data
      .map((row) => row.map((cell) => String(cell ?? "").trim()))
      .filter((row) => row.some(Boolean));

    if (rows.length === 0) return [];

    const header = rows[0].map((cell) => cell.toLowerCase());
    const smilesIndex = header.findIndex((cell) =>
      ["smiles", "canonical_smiles", "structure"].includes(cell),
    );
    const labelIndex = header.findIndex((cell) =>
      ["name", "id", "compound_id", "molecule_id"].includes(cell),
    );

    if (smilesIndex >= 0) {
      return rows
        .slice(1)
        .map((row, index) => ({
          label: labelIndex >= 0 ? row[labelIndex] || `Row ${index + 2}` : `Row ${index + 2}`,
          input: row[smilesIndex] ?? "",
        }))
        .filter((record) => record.input);
    }

    return rows
      .map((row, index) => ({ label: `Row ${index + 1}`, input: row[0] ?? "" }))
      .filter((record) => record.input);
  }

  return text
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter((line) => line && !line.startsWith("#"))
    .map((line, index) => ({
      label: `Line ${index + 1}`,
      input: line.split(/\s+/)[0] ?? "",
    }))
    .filter((record) => record.input);
}

function analyzeRecord(
  rdkit: NonNullable<ReturnType<typeof useRDKit>["rdkit"]>,
  record: RawRecord,
  index: number,
): LibraryRecord {
  let mol: ReturnType<typeof rdkit.get_mol> = null;
  let parent: ReturnType<typeof rdkit.get_mol> = null;

  try {
    mol = rdkit.get_mol(record.input);
    if (!mol) {
      throw new Error("RDKit could not parse this record.");
    }
    if (!mol.is_valid()) {
      throw new Error("Chemically invalid structure according to RDKit.");
    }

    let parentSmiles = mol.get_smiles();
    let nFragments = 1;

    try {
      const fragments = mol.get_frags();
      const list = fragments?.molList;
      if (list) {
        nFragments = list.size();
        let bestSmiles = parentSmiles;
        let bestAtoms = -1;
        for (let position = 0; position < nFragments; position += 1) {
          const fragment = list.at(position);
          if (!fragment) continue;
          const atoms = fragment.get_num_atoms(true);
          if (atoms > bestAtoms) {
            bestAtoms = atoms;
            bestSmiles = fragment.get_smiles();
          }
        }
        parentSmiles = bestSmiles;
      }
    } catch {
      // Fragment perception is best-effort; canonicalization still succeeds.
    }

    parent = rdkit.get_mol(parentSmiles);
    if (!parent || !parent.is_valid()) {
      throw new Error("The parent structure could not be re-parsed.");
    }

    const descriptors = JSON.parse(parent.get_descriptors()) as Record<string, number>;

    return {
      index,
      label: record.label,
      input: record.input.slice(0, 280),
      status: "valid",
      canonicalSmiles: parent.get_smiles(),
      transformation:
        nFragments > 1
          ? `Kept largest fragment (${nFragments} fragments)`
          : "No counterion detected",
      nFragments,
      mw: numberOrNull(descriptors.amw),
      clogp: numberOrNull(descriptors.CrippenClogP),
      tpsa: numberOrNull(descriptors.tpsa),
      hbd: numberOrNull(descriptors.lipinskiHBD),
      hba: numberOrNull(descriptors.lipinskiHBA),
      error: null,
    };
  } catch (cause) {
    return {
      index,
      label: record.label,
      input: record.input.slice(0, 280),
      status: "rejected",
      canonicalSmiles: null,
      transformation: "Rejected",
      nFragments: null,
      mw: null,
      clogp: null,
      tpsa: null,
      hbd: null,
      hba: null,
      error: cause instanceof Error ? cause.message : "Unknown parsing error.",
    };
  } finally {
    parent?.delete();
    mol?.delete();
  }
}

function numberOrNull(value: number | undefined) {
  return Number.isFinite(value) ? Number(value) : null;
}

function csvEscape(value: unknown) {
  const text = String(value ?? "");
  return `"${text.replace(/"/g, '""')}"`;
}

function downloadBlob(blob: Blob, fileName: string) {
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement("a");
  anchor.href = url;
  anchor.download = fileName;
  anchor.click();
  URL.revokeObjectURL(url);
}

function InlineError({ message }: { message: string }) {
  return (
    <div className="flex items-start gap-2 rounded-lg border border-rose-500/20 bg-rose-500/10 px-3 py-2 text-[11px] text-rose-600 dark:text-rose-300">
      <AlertTriangle className="mt-0.5 size-3.5 shrink-0" />
      <span>{message}</span>
    </div>
  );
}

function SummaryStat({
  label,
  value,
  tone = "default",
}: {
  label: string;
  value: number;
  tone?: "default" | "success" | "danger" | "warning";
}) {
  return (
    <div className="rounded-lg border border-border/50 bg-background/30 px-2.5 py-2">
      <p className="text-[9px] uppercase tracking-[0.1em] text-muted-foreground/70">{label}</p>
      <p
        className={cn(
          "mt-0.5 font-mono text-lg font-semibold",
          tone === "success" && "text-emerald-600 dark:text-emerald-300",
          tone === "danger" && "text-rose-600 dark:text-rose-300",
          tone === "warning" && "text-amber-600 dark:text-amber-300",
          tone === "default" && "text-foreground",
        )}
      >
        {value.toLocaleString()}
      </p>
    </div>
  );
}
