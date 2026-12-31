export async function downloadActivityFile(body: string, format: "csv" | "json") {
  const filename = `lifemaxxing-activity.${format}`;
  const blob = new Blob([body], { type: format === "csv" ? "text/csv;charset=utf-8" : "application/json;charset=utf-8" });
  const url = URL.createObjectURL(blob);
  const anchor = globalThis.document.createElement("a");
  anchor.href = url;
  anchor.download = filename;
  anchor.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
