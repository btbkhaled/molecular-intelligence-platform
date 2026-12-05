import type { Metadata } from "next";

import { LibraryImporter } from "@/components/library/library-importer";

export const metadata: Metadata = {
  title: "Molecular Library",
  description:
    "Batch-validate a molecular library from CSV, SDF or SMILES with traceable fragment selection.",
};

export default function LibraryPage() {
  return <LibraryImporter />;
}
