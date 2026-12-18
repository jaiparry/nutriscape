/**
 * Native: SQLite-backed key-value store. AsyncStorage on Android caps out at
 * ~6 MB total, which a few years of food logs would hit; SQLite has no such cap.
 */
import Storage from 'expo-sqlite/kv-store';
export const kv = Storage;
