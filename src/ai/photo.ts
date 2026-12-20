import { ImageManipulator, SaveFormat } from 'expo-image-manipulator';

/** Shrink a photo before sending it to Gemini: faster upload, and plenty of detail for recognition. */
export async function photoForAi(uri: string, width = 1024): Promise<string> {
  const img = await ImageManipulator.manipulate(uri).resize({ width }).renderAsync();
  const out = await img.saveAsync({ compress: 0.8, format: SaveFormat.JPEG, base64: true });
  if (!out.base64) throw new Error('Could not read the photo');
  return out.base64.replace(/^data:image\/\w+;base64,/, '');
}
