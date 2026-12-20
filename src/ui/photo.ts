/** Taking a photo and preparing it for Gemini. */
import { Platform } from 'react-native';
import * as ImagePicker from 'expo-image-picker';
import { ImageManipulator, SaveFormat } from 'expo-image-manipulator';

/** Shrink before sending: faster upload. Labels need more detail than plates, so pass a larger width. */
export async function photoForAi(uri: string, width = 1024): Promise<string> {
  const img = await ImageManipulator.manipulate(uri).resize({ width }).renderAsync();
  const out = await img.saveAsync({ compress: 0.85, format: SaveFormat.JPEG, base64: true });
  if (!out.base64) throw new Error('Could not read the photo');
  return out.base64.replace(/^data:image\/\w+;base64,/, '');
}

/** Camera (or library). Returns the photo's uri, null if cancelled, or throws with a message to show. */
export async function takePhoto(camera = true): Promise<string | null> {
  const opts: ImagePicker.ImagePickerOptions = { mediaTypes: ['images'], quality: 0.9 };
  if (camera && Platform.OS !== 'web') {
    const p = await ImagePicker.requestCameraPermissionsAsync();
    if (!p.granted) throw new Error('Camera access is off for Nutriscape. Turn it on in Settings, or choose from your library.');
  }
  const r = camera ? await ImagePicker.launchCameraAsync(opts) : await ImagePicker.launchImageLibraryAsync(opts);
  return r.canceled || !r.assets[0] ? null : r.assets[0].uri;
}
