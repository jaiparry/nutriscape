/** Web: localStorage via AsyncStorage. (Native uses SQLite — see storage.native.ts.) */
import AsyncStorage from '@react-native-async-storage/async-storage';
export const kv = AsyncStorage;
