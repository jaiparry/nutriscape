// Copies the barcode reader's WebAssembly file into public/ so the web app
// serves it itself (works offline, no third-party CDN).
import { copyFileSync, mkdirSync } from 'node:fs';
mkdirSync('public', { recursive: true });
copyFileSync('node_modules/zxing-wasm/dist/reader/zxing_reader.wasm', 'public/zxing_reader.wasm');
