/**
 * Meal photos (native): shrunk to a sensible size and kept in the app's own
 * documents folder. Entries store only the file URI.
 */
import { useEffect, useState } from 'react';
import { Directory, File, Paths } from 'expo-file-system';
import { ImageManipulator, SaveFormat } from 'expo-image-manipulator';

const dir = () => {
  const d = new Directory(Paths.document, 'photos');
  if (!d.exists) d.create({ idempotent: true, intermediates: true });
  return d;
};

export async function savePhoto(uri: string): Promise<string> {
  const img = await ImageManipulator.manipulate(uri).resize({ width: 900 }).renderAsync();
  const out = await img.saveAsync({ compress: 0.72, format: SaveFormat.JPEG });
  const dest = new File(dir(), `${Date.now().toString(36)}.jpg`);
  await new File(out.uri).copy(dest);
  return dest.uri;
}

export function deletePhoto(ref: string) {
  try { const f = new File(ref); if (f.exists) f.delete(); } catch { /* already gone */ }
}

export function usePhoto(ref?: string): string | undefined {
  const [uri, setUri] = useState<string | undefined>(ref);
  useEffect(() => setUri(ref), [ref]);
  return uri;
}
