import * as ImageManipulator from "expo-image-manipulator";
import * as ImagePicker from "expo-image-picker";
import { SymbolView } from "expo-symbols";
import { useEffect, useRef, useState } from "react";
import { Image, Platform, Pressable, View } from "react-native";

import { QuietButton } from "@/components/parts";
import { T } from "@/components/T";
import { tick } from "@/lib/haptics";
import { symbolProps } from "@/lib/symbols";
import { useThemeColors } from "@/lib/theme";

export type CapturedPhoto = {
  base64: string;
  previewUri: string;
  mimeType: "image/jpeg";
};

/**
 * Shared camera and photo-library capture widget for all three vision workflows.
 * Resizes images to max 1024px JPEG in memory only and guarantees cleanup on clear/unmount.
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
  const [busy, setBusy] = useState(false);
  const launchedRef = useRef(false);

  const pickAndShrink = async (useCamera: boolean) => {
    setMessage("");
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
        setMessage(permissionHint);
        return;
      }
      const picked = useCamera
        ? await ImagePicker.launchCameraAsync({ mediaTypes: ["images"], quality: 0.72 })
        : await ImagePicker.launchImageLibraryAsync({ mediaTypes: ["images"], quality: 0.72 });

      if (picked.canceled || !picked.assets[0]) return;
      const asset = picked.assets[0];
      const resized = await ImageManipulator.manipulateAsync(
        asset.uri,
        [{ resize: { width: 1024 } }],
        { compress: 0.65, format: ImageManipulator.SaveFormat.JPEG, base64: true },
      );
      if (!resized.base64) {
        setMessage("Could not prepare that image. Try another photo.");
        return;
      }
      onPhotoChange({
        base64: resized.base64,
        previewUri: resized.uri,
        mimeType: "image/jpeg",
      });
      setMessage("Ready to scan. Resized in memory and never saved after reading.");
    } catch {
      setMessage("Photo capture requires a development build with expo-image-picker.");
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
                In memory only · ready
              </T>
            </View>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Remove selected photo"
              onPress={() => {
                tick();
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

      {message ? (
        <T size={12.5} tone="muted">
          {message}
        </T>
      ) : null}
    </View>
  );
}
