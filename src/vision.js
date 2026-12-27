import { armsUp, isLooking, smileOf } from './body.js'

// Runs a MediaPipe model on the camera, on this device. No frame leaves the browser.
async function watch(everyMs, load) {
  const stream = await navigator.mediaDevices.getUserMedia({ video: { width: 640, height: 480 } })
  const release = () => stream.getTracks().forEach(t => t.stop())
  try {
    const vision = await import('@mediapipe/tasks-vision')
    const files = await vision.FilesetResolver.forVisionTasks('/vision')
    const { model, read } = await load(vision, files)
    const video = Object.assign(document.createElement('video'), {
      srcObject: stream,
      muted: true,
      playsInline: true,
    })
    await video.play()
    let seen = null
    const timer = setInterval(() => {
      seen = read(model.detectForVideo(video, performance.now()), video)
    }, everyMs)
    return {
      video,
      seen: () => seen,
      close() {
        clearInterval(timer)
        model.close()
        release()
      },
    }
  } catch (e) {
    release()
    throw e
  }
}

const options = file => ({
  baseOptions: { modelAssetPath: `/vision/${file}`, delegate: 'GPU' },
  runningMode: 'VIDEO',
})

// seen() is true, false, or null when no face is in view.
export const watchEyes = () =>
  watch(150, async ({ FaceLandmarker }, files) => ({
    model: await FaceLandmarker.createFromOptions(files, {
      ...options('face_landmarker.task'),
      outputFaceBlendshapes: true,
      outputFacialTransformationMatrixes: true,
    }),
    read: r =>
      r.faceBlendshapes[0]
        ? isLooking(r.faceBlendshapes[0].categories, r.facialTransformationMatrixes[0].data)
        : null,
  }))

// seen() is { left, right }, or null when nobody is in view.
export const watchArms = () =>
  watch(40, async ({ PoseLandmarker }, files) => ({
    model: await PoseLandmarker.createFromOptions(files, options('pose_landmarker_lite.task')),
    read: (r, video) =>
      r.landmarks[0] ? armsUp(r.landmarks[0], video.videoWidth / video.videoHeight) : null,
  }))

// seen() is true while somebody smiles or has a hand up, and null when nobody is in view.
export const watchKindness = () =>
  watch(120, async ({ FaceLandmarker, PoseLandmarker }, files) => {
    const face = await FaceLandmarker.createFromOptions(files, {
      ...options('face_landmarker.task'),
      outputFaceBlendshapes: true,
    })
    const body = await PoseLandmarker.createFromOptions(files, options('pose_landmarker_lite.task'))
    return {
      model: {
        detectForVideo: (video, now) => ({
          face: face.detectForVideo(video, now).faceBlendshapes[0],
          body: body.detectForVideo(video, now).landmarks[0],
        }),
        close() {
          face.close()
          body.close()
        },
      },
      read(r, video) {
        if (!r.face && !r.body) return null
        const smiling = r.face && smileOf(r.face.categories) > 0.4
        const arms = r.body ? armsUp(r.body, video.videoWidth / video.videoHeight) : { left: 0, right: 0 }
        return smiling || Math.max(arms.left, arms.right) > 0.55
      },
    }
  })
