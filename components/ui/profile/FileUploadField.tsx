import { Ionicons } from "@expo/vector-icons";
import * as DocumentPicker from "expo-document-picker";
import * as ImagePicker from "expo-image-picker";
import { File } from "expo-file-system";
import { useState } from "react";
import { ActivityIndicator, Alert, Image, Keyboard, Linking, Modal, Pressable, View } from "react-native";
import { Button, IconButton, Text, useTheme } from "react-native-paper";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { guessMimeTypeFromName } from "@/lib/utils/utils";
import { remoteFile, type PickedFile } from "./profile-save";
import type { FileKey, ProfileSaving } from "./useProfileSaving";

type Props = {
  label: string;
  field: FileKey;
  uri?: string;
  saving: ProfileSaving;
};
type Source = "camera" | "gallery" | "files";

async function choose(source: Source, avatar: boolean): Promise<PickedFile | null> {
  let uri: string, name: string, mime: string | undefined, size: number | undefined;
  if (source === "files") {
    const result = await DocumentPicker.getDocumentAsync({
      type: avatar ? ["image/*"] : ["image/*", "application/pdf"],
      multiple: false, copyToCacheDirectory: true,
    });
    if (result.canceled) return null;
    const asset = result.assets[0];
    ({ uri, name, size } = asset);
    mime = asset.mimeType;
  } else {
    if (source === "camera" && !(await ImagePicker.requestCameraPermissionsAsync()).granted) {
      Alert.alert("Camera access needed", "Allow camera access in Settings or choose a photo from your gallery.");
      return null;
    }
    const options: ImagePicker.ImagePickerOptions = {
      mediaTypes: ["images"], quality: avatar ? 0.65 : 0.85, allowsEditing: avatar, aspect: [1, 1],
    };
    const result = source === "camera" ? await ImagePicker.launchCameraAsync(options)
      : await ImagePicker.launchImageLibraryAsync(options);
    if (result.canceled) return null;
    const asset = result.assets[0];
    uri = asset.uri;
    name = asset.fileName || uri;
    size = asset.fileSize;
    mime = asset.mimeType;
  }
  const type = !mime || mime === "application/octet-stream" ? guessMimeTypeFromName(name) : mime;
  const formats: Record<string, string> = {
    "image/jpeg": "jpg", "image/png": "png", "image/gif": "gif", "image/webp": "webp",
    "image/heic": "heic", "image/heif": "heif", "application/pdf": "pdf",
  };
  const ext = formats[type];
  if (!ext || (avatar && ext === "pdf")) {
    Alert.alert("Unsupported file", avatar ? "Choose a photo." : "Choose an image or PDF.");
    return null;
  }
  const bytes = size ?? new File(uri).size;
  const limit = avatar ? 2 : 10;
  if (!bytes || bytes > limit * 1024 * 1024) {
    Alert.alert("Choose another file", !bytes ? "The file is empty or unavailable." : "Choose a file under " + limit + " MB.");
    return null;
  }
  return { uri, type, name: "upload." + ext };
}

export default function FileUploadField({ field, label, uri, saving }: Props) {
  const { colors } = useTheme();
  const insets = useSafeAreaInsets();
  const [modal, setModal] = useState<"source" | "preview" | null>(null);
  const [picking, setPicking] = useState(false);
  const [imageError, setImageError] = useState(false);
  const avatar = field === "avatar";
  const url = remoteFile(uri);
  const pdf = !!url && /\.pdf(?:[?#]|$)/i.test(url);
  const stage = saving.files[field];
  const busy = picking || stage === "uploading" || stage === "saving";
  const failed = stage === "error";
  const status = picking ? "Selecting…" : stage === "uploading" ? "Uploading…"
    : stage === "saving" ? "Saving…" : failed ? "Not saved" : url ? "Saved" : uri ? "Upload again" : "Not uploaded";
  const openOptions = () => {
    Keyboard.dismiss();
    saving.flush();
    setModal("source");
  };
  const pick = async (source: Source) => {
    setModal(null);
    setPicking(true);
    try {
      const file = await choose(source, avatar);
      if (file) saving.changeFile(field, file);
    } catch {
      Alert.alert("Could not open file", "Try again or choose a different file.");
    } finally {
      setPicking(false);
    }
  };
  const openExternal = () => {
    if (url) void Linking.openURL(url).catch(() => Alert.alert("Cannot open file", "Try again or use a device with a PDF viewer."));
  };
  const preview = () => {
    if (pdf) return openExternal();
    setImageError(false);
    setModal("preview");
  };
  const remove = () => Alert.alert("Remove " + label + "?", "This will remove it from your profile.", [
    { text: "Cancel", style: "cancel" },
    { text: "Remove", style: "destructive", onPress: () => saving.changeFile(field, null) },
  ]);
  const actions = [
    { key: "camera", title: "Take a photo", icon: "camera-outline" },
    { key: "gallery", title: "Choose from gallery", icon: "images-outline" },
    { key: "files", title: avatar ? "Choose from files" : "Choose PDF or image", icon: "folder-open-outline" },
  ] as const;

  return (
    <View style={{ marginVertical: 6, padding: 14, borderRadius: 16, backgroundColor: colors.surface,
      borderWidth: 1, borderColor: failed ? colors.error : colors.outlineVariant }}>
      <View style={{ flexDirection: "row", alignItems: "center", gap: 12 }}>
        <Pressable accessibilityRole="button" accessibilityLabel={(url ? "View " : "Add ") + label}
          onPress={url ? preview : openOptions} disabled={busy}
          style={{ flex: 1, flexDirection: "row", alignItems: "center", gap: 12, minHeight: 48 }}>
          <View style={{ width: avatar ? 66 : 44, height: avatar ? 66 : 44, borderRadius: avatar ? 33 : 12,
            backgroundColor: colors.primaryContainer, alignItems: "center", justifyContent: "center", overflow: "hidden" }}>
            {busy ? <ActivityIndicator color={colors.primary} /> : avatar && url ?
              <Image source={{ uri: url }} style={{ width: 66, height: 66 }} /> :
              <Ionicons name={avatar ? "person" : pdf ? "document-text-outline" : url ? "image-outline" : "cloud-upload-outline"}
                color={colors.onPrimaryContainer} size={24} />}
          </View>
          <View style={{ flex: 1 }}>
            <Text variant="titleSmall" style={{ fontWeight: "700" }}>{label}</Text>
            <Text accessibilityLiveRegion="polite" variant="bodySmall" style={{ marginTop: 2,
              color: failed ? colors.error : colors.onSurfaceVariant }}>
              {url && !busy && !failed ? "✓ " : ""}{status}
            </Text>
          </View>
        </Pressable>
        {!busy && !!url && <IconButton icon="trash-can-outline" accessibilityLabel={"Remove " + label}
          size={21} onPress={remove} iconColor={colors.error} />}
      </View>
      {failed && <Text variant="bodySmall" style={{ color: colors.error, marginTop: 8 }}>
        {url ? "Your previous file is still shown. Retry or replace it." : "Check your connection and retry."}
      </Text>}
      {!busy && <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 8, marginTop: 10 }}>
        {failed && <Button mode="contained" icon="refresh" onPress={() => saving.retryFile(field)}>Retry</Button>}
        {!!url && <Button mode="outlined" icon="eye-outline" onPress={preview} accessibilityLabel={"View " + label}>View</Button>}
        <Button mode={url || failed ? "contained-tonal" : "contained"} icon={url ? "swap-horizontal" : "plus"}
          onPress={openOptions} style={{ flexGrow: 1 }} contentStyle={{ minHeight: 46 }}
          accessibilityLabel={(url ? "Replace " : "Upload ") + label}>
          {url ? "Replace" : avatar ? "Add photo" : "Upload"}
        </Button>
      </View>}
      <Modal transparent visible={modal !== null} animationType="none" onRequestClose={() => setModal(null)}>
        {modal === "preview" && url ? (
          <View style={{ flex: 1, backgroundColor: "#10151c", paddingTop: insets.top + 8, paddingBottom: insets.bottom }}>
            <View style={{ flexDirection: "row", alignItems: "center", paddingLeft: 18 }}>
              <Text style={{ color: "white", flex: 1, fontWeight: "700" }}>{label}</Text>
              <IconButton icon="close" iconColor="white" accessibilityLabel="Close preview" onPress={() => setModal(null)} />
            </View>
            {imageError ? <Button mode="contained" onPress={openExternal}>Open file</Button> :
              <Image source={{ uri: url }} resizeMode="contain" style={{ flex: 1 }} onError={() => setImageError(true)} />}
          </View>
        ) : (
          <View style={{ flex: 1, justifyContent: "flex-end", backgroundColor: "rgba(0,0,0,0.45)" }}>
            <Pressable accessibilityLabel="Dismiss" accessibilityRole="button" onPress={() => setModal(null)} style={{ flex: 1 }} />
            <View style={{ borderTopLeftRadius: 24, borderTopRightRadius: 24, padding: 20,
              paddingBottom: insets.bottom + 12, backgroundColor: colors.surface }}>
              <Text variant="titleLarge" style={{ fontWeight: "700" }}>{label}</Text>
              <Text style={{ marginVertical: 8, color: colors.onSurfaceVariant }}>
                {avatar ? "Image up to 2 MB" : "Image or PDF up to 10 MB"} · Saves automatically
              </Text>
              {actions.map(item => (
                <Pressable key={item.key} accessibilityRole="button" onPress={() => pick(item.key)}
                  style={({ pressed }) => ({ minHeight: 56, flexDirection: "row", alignItems: "center", gap: 14,
                    opacity: pressed ? 0.55 : 1, borderBottomWidth: 1, borderBottomColor: colors.outlineVariant })}>
                  <Ionicons name={item.icon} size={23} color={colors.primary} />
                  <Text variant="titleMedium" style={{ flex: 1 }}>{item.title}</Text>
                  <Ionicons name="chevron-forward" size={18} color={colors.onSurfaceVariant} />
                </Pressable>
              ))}
              <Button onPress={() => setModal(null)} style={{ marginTop: 10 }}>Cancel</Button>
            </View>
          </View>
        )}
      </Modal>
    </View>
  );
}
