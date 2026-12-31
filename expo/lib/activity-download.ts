import * as FileSystem from "expo-file-system/legacy";
import * as Sharing from "expo-sharing";

export async function downloadActivityFile(body: string, format: "csv" | "json") {
  const directory = FileSystem.cacheDirectory ?? FileSystem.documentDirectory;
  if (!directory) throw new Error("No local folder is available for the export.");
  const filename = `lifemaxxing-activity.${format}`;
  const uri = directory + filename;
  await FileSystem.writeAsStringAsync(uri, body, { encoding: FileSystem.EncodingType.UTF8 });
  await Sharing.shareAsync(uri, {
    mimeType: format === "csv" ? "text/csv" : "application/json",
    dialogTitle: `Share ${filename}`,
    UTI: format === "csv" ? "public.comma-separated-values-text" : "public.json",
  });
}
