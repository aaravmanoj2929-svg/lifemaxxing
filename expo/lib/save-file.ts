import * as FileSystem from "expo-file-system/legacy";
import { Platform, Share } from "react-native";

/**
 * Hands a text file to the person through the system share sheet. iPhone shares the file itself; Android's own
 * share sheet takes text, so it shares the file's contents. Resolves false when the sheet was dismissed.
 */
export async function saveFile(name: string, body: string, _mime: string): Promise<boolean> {
  if (Platform.OS === "ios") {
    const uri = (FileSystem.cacheDirectory ?? FileSystem.documentDirectory ?? "") + name;
    await FileSystem.writeAsStringAsync(uri, body, { encoding: FileSystem.EncodingType.UTF8 });
    const result = await Share.share({ url: uri });
    return result.action !== Share.dismissedAction;
  }
  const result = await Share.share({ title: name, message: body });
  return result.action !== Share.dismissedAction;
}
