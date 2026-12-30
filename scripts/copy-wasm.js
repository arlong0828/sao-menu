// Serve MediaPipe's runtime from our own origin so the app works offline.
import { cpSync } from 'node:fs';
cpSync('node_modules/@mediapipe/tasks-vision/wasm', 'public/wasm', { recursive: true });
