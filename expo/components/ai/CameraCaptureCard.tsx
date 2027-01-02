import * as FileSystem from "expo-file-system/legacy";
import * as ImageManipulator from "expo-image-manipulator";
import * as ImagePicker from "expo-image-picker";
import { SymbolView } from "expo-symbols";
import { useCallback, useEffect, useRef, useState } from "react";
import { Image, Linking, Platform, Pressable, View } from "react-native";

import { QuietButton } from "@/components/parts";
import { T } from "@/components/T";
import { tick } from "@/lib/haptics";
import { symbolProps } from "@/lib/symbols";
import { useThemeColors } from "@/lib/theme";

const MAX_SAFE_BASE64 = 1_850_000;

export type CapturedPhoto = {
  base64: string;
  previewUri: string;
  mimeType: "image/jpeg";
};

function removeTempFile(uri: string | null | undefined) {
  if (!uri || Platform.OS === "web" || !uri.startsWith("file://")) return;
  FileSystem.deleteAsync(uri, { idempotent: true }).catch(() => {});
}

function resizeAction(width: number | undefined, height: number | undefined, maxEdge: number): ImageManipulator.Action {
  if (height && width && height > width) {
    return { resize: { height: maxEdge } };
  }
  return { resize: { width: maxEdge } };
}

/**
 * Shared camera and photo-library capture widget for all three vision workflows.
 * Resizes the longest edge to max 1024px JPEG (re-compressing if near the server cap)
 * and deletes temporary files when removed or unmounted.
 */
export function CameraCaptureCard({
  photo,
  onPhotoChange,
  permissionHint,
  autoLaunch,
}: {
  photo: CapturedPhoto | null;
  onPhotoChange: (next: CapturedPhoto | null) => void;
  permissionHint: string;
  autoLaunch?: "camera" | "library";
}) {
  const c = useThemeColors();
  const [message, setMessage] = useState("");
  const [permissionDenied, setPermissionDenied] = useState(false);
  const [busy, setBusy] = useState(false);
  const launchedRef = useRef(false);
  const tempUriRef = useRef<string | null>(null);

  const clearTemp = useCallback(() => {
    if (tempUriRef.current) {
      removeTempFile(tempUriRef.current);
      tempUriRef.current = null;
    }
  }, []);

  useEffect(() => {
    return () => {
      clearTemp();
    };
  }, [clearTemp]);

  const pickAndShrink = async (useCamera: boolean) => {
    setMessage("");
    setPermissionDenied(false);
    if (Platform.OS === "web" && useCamera) {
      setMessage("Live camera opens in the iPhone/Android app. Choose a photo below to scan on web.");
      return;
    }
    setBusy(true);
    try {
      const perm = useCamera
        ? await ImagePicker.requestCameraPermissionsAsync()
        : await ImagePicker.requestMediaLibraryPermissionsAsync();
      if (!perm.granted) {
        setPermissionDenied(true);
        setMessage(permissionHint);
        return;
      }
      const picked = useCamera
        ? await ImagePicker.launchCameraAsync({ mediaTypes: ["images"], quality: 0.72 })
        : await ImagePicker.launchImageLibraryAsync({ mediaTypes: ["images"], quality: 0.72 });

      if (picked.canceled || !picked.assets[0]) return;
      const asset = picked.assets[0];

      let resized = await ImageManipulator.manipulateAsync(
        asset.uri,
        [resizeAction(asset.width, asset.height, 1024)],
        { compress: 0.65, format: ImageManipulator.SaveFormat.JPEG, base64: true },
      );

      // Dense whiteboards or low-light photos can still exceed the server limit; run one tighter pass.
      if (!resized.base64 || resized.base64.length > MAX_SAFE_BASE64) {
        const firstUri = resized.uri;
        resized = await ImageManipulator.manipulateAsync(
          asset.uri,
          [resizeAction(asset.width, asset.height, 800)],
          { compress: 0.48, format: ImageManipulator.SaveFormat.JPEG, base64: true },
        );
        if (firstUri !== resized.uri) removeTempFile(firstUri);
      }

      if (!resized.base64 || resized.base64.length > MAX_SAFE_BASE64) {
        removeTempFile(resized.uri);
        setMessage("That photo is still too detailed to send. Try moving closer to the main area or using brighter light.");
        return;
      }

      clearTemp();
      tempUriRef.current = resized.uri;
      onPhotoChange({
        base64: resized.base64,
        previewUri: resized.uri,
        mimeType: "image/jpeg",
      });
      setMessage("Ready to scan. Resized on your phone and removed when you clear or close this screen.");
    } catch {
      setMessage("Photo capture requires a development build with camera access enabled.");
    } finally {
      setBusy(false);
    }
  };

  useEffect(() => {
    if (!autoLaunch || launchedRef.current || photo) return;
    launchedRef.current = true;
    if (autoLaunch === "camera" && Platform.OS === "web") {
      setMessage("Live camera opens in the phone app. Choose a photo or preview a sample below.");
      return;
    }
    pickAndShrink(autoLaunch === "camera");
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [autoLaunch]);

  return (
    <View style={{ gap: 10 }}>
      {photo ? (
        <View style={{ borderRadius: 16, overflow: "hidden", backgroundColor: c.secondary }}>
          <Image
            source={{ uri: photo.previewUri }}
            accessibilityLabel="Selected photo ready to scan"
            style={{ width: "100%", height: 196 }}
            resizeMode="cover"
          />
          <View
            className="flex-row items-center justify-between"
            style={{ paddingHorizontal: 12, paddingVertical: 8, backgroundColor: c.secondary }}
          >
            <View className="flex-row items-center gap-2" style={{ flex: 1 }}>
              <SymbolView {...symbolProps("checkmark.circle.fill")} size={15} tintColor={c.primary} />
              <T size={12.5} weight="600" numberOfLines={1}>
                Ready to scan · not saved
              </T>
            </View>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Remove selected photo"
              onPress={() => {
                tick();
                clearTemp();
                onPhotoChange(null);
                setMessage("");
              }}
              hitSlop={8}
              className="active:opacity-70"
            >
              <T size={12.5} weight="600" tone="destructive">
                Remove
              </T>
            </Pressable>
          </View>
        </View>
      ) : (
        <View
          style={{
            borderRadius: 16,
            borderWidth: 1,
            borderStyle: "dashed",
            borderColor: c.border,
            backgroundColor: c.secondary,
            paddingHorizontal: 16,
            paddingVertical: 18,
            alignItems: "center",
            gap: 8,
          }}
        >
          <SymbolView {...symbolProps("camera.viewfinder")} size={28} tintColor={c.primary} />
          <T size={14} weight="600" style={{ textAlign: "center" }}>
            Take or pick a clear photo
          </T>
          <T size={12.5} tone="muted" style={{ textAlign: "center", maxWidth: 260 }}>
            Shrunk on your phone before reading. Never added to your gallery or kept on the server.
          </T>
        </View>
      )}

      <View className="flex-row flex-wrap" style={{ gap: 8 }}>
        <QuietButton
          label={busy ? "Opening…" : photo ? "Retake" : "Take photo"}
          icon="camera"
          onPress={() => {
            tick();
            pickAndShrink(true);
          }}
        />
        <QuietButton
          label="Choose photo"
          icon="photo"
          onPress={() => {
            tick();
            pickAndShrink(false);
          }}
        />
      </View>

      {permissionDenied && Platform.OS !== "web" ? (
        <QuietButton
          label="Open Settings"
          icon="gear"
          onPress={() => {
            tick();
            Linking.openSettings().catch(() => {});
          }}
        />
      ) : null}

      {message ? (
        <T size={12.5} tone="muted" accessibilityLiveRegion="polite">
          {message}
        </T>
      ) : null}
    </View>
  );
}
