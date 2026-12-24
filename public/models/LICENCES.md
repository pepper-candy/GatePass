# Face-check models

Place these files here (or let the app fall back to the public URLs):

- `face_landmarker.task` — MediaPipe Face Landmarker, Apache 2.0
- `face_recognition_sface_2021dec.onnx` — OpenCV Zoo SFace **normal** (not quantized) checkpoint. Directory labelled Apache 2.0. Training-set provenance of the weights is not documented; this prototype is not a cleared commercial biometric licence.

Do not use InsightFace `buffalo_*` weights.

Download (PowerShell, from the repo root):

```powershell
New-Item -ItemType Directory -Force public\models | Out-Null
Invoke-WebRequest -Uri "https://storage.googleapis.com/mediapipe-models/face_landmarker/face_landmarker/float16/1/face_landmarker.task" -OutFile "public\models\face_landmarker.task"
Invoke-WebRequest -Uri "https://github.com/opencv/opencv_zoo/raw/main/models/face_recognition_sface/face_recognition_sface_2021dec.onnx" -OutFile "public\models\face_recognition_sface_2021dec.onnx"
```
