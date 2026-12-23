const files = import.meta.glob(
  [
    "../**/*.{ts,tsx,css}",
    "../../cli/*.ts",
    "../../tests/*.ts",
    "../../examples/**/*",
    "../../*.md",
    "../../LICENSE",
    "../../index.html",
    "../../package.json",
    "../../package-lock.json",
    "../../.gitignore",
    "../../tsconfig.json",
    "../../vite.config.ts",
  ],
  { query: "?raw", import: "default", eager: true },
) as Record<string, string>;

/** The archive is generated from the actual source; there is no invented repository URL. */
export async function downloadSource() {
  const { zipSync, strToU8 } = await import("fflate");
  const entries: Record<string, Uint8Array> = {};
  for (const [key, value] of Object.entries(files)) {
    const clean = key.startsWith("../../") ? key.slice(6) : `src/${key.slice(3)}`;
    entries[clean] = strToU8(value);
  }
  const bytes = zipSync(entries, { level: 6 });
  const url = URL.createObjectURL(new Blob([new Uint8Array(bytes).buffer], { type: "application/zip" }));
  const a = document.createElement("a");
  a.href = url;
  a.download = "speclab-source.zip";
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 1500);
}
