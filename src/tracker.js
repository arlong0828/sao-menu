import { FilesetResolver, HandLandmarker } from '@mediapipe/tasks-vision';

let landmarker;

export async function loadModel() {
  if (landmarker) return;
  const files = await FilesetResolver.forVisionTasks('/wasm');
  const create = (delegate) =>
    HandLandmarker.createFromOptions(files, {
      baseOptions: { modelAssetPath: '/models/hand_landmarker.task', delegate },
      runningMode: 'VIDEO',
      numHands: 1,
    });
  landmarker = await create('GPU').catch(() => create('CPU'));
}

export async function openCamera(video) {
  video.srcObject = await navigator.mediaDevices.getUserMedia({
    video: { width: { ideal: 1280 }, height: { ideal: 720 }, frameRate: { ideal: 60 }, facingMode: 'user' },
  });
  await video.play();
}

export function closeCamera(video) {
  video.srcObject?.getTracks().forEach((t) => t.stop());
  video.srcObject = null;
}

export function detect(video, now) {
  const { landmarks, worldLandmarks } = landmarker.detectForVideo(video, now);
  return { landmarks: landmarks[0] ?? null, world: worldLandmarks[0] };
}
