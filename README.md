# InteractUp, reimagined

Live site: https://interactup-ojxs.vercel.app

My Round 1 entry for the InteractUp Nexus hackathon. It starts behind a curtain. Scroll and it opens on a dark hall with 6,000 people staring at you, then the lights come on. Take the mic: the longer you talk, the more people stand up. Further down there is a roller coaster.

Built with React, three.js, GSAP, Lenis and MediaPipe.

## Run it

```
npm install
npm run dev
```

Open the address it prints in Chrome or Edge. The booth needs a microphone, but you can also play without one. The camera is optional, and its video is never uploaded. Speech-to-text comes from the browser, so pace and filler words show "Not heard" where that is missing.

## Where things are

| File | What it does |
| --- | --- |
| `src/story.js` | Maps scroll position to light, camera and heartbeat |
| `src/scene.js` | Camera, dragging and the render loop |
| `src/crowd.js` | The 6,000 people, drawn as two instanced meshes |
| `src/hall.js` | Tent, bulbs, light beams, petals and the mic |
| `src/Stage.jsx`, `src/useBooth.js` | The stage and the speaking booth |
| `src/audio.js`, `src/ears.js` | Sounds, the mic, and telling claps from shouts |
| `src/vision.js`, `src/body.js` | Camera models: eye contact and raised arms |
| `src/coaster.js` | The roller coaster |
| `src/wordmark.js`, `src/poses.js` | The logo letters, and the shape they take in each section |
| `src/poster.js` | The poster you can save |
| `src/stats.js` | Talk time, silence, pace and filler words |
| `src/sections/` | Everything below the stage |
| `src/content.js` | Text, links and contest deadlines |

## Tests

`npm test` runs the unit tests. The scripts in `test/*.mjs` drive the page in Edge and need `npm run dev` on port 5199.

InteractUp's name, logo, posters and committee photos belong to InteractUp.

Ojas Mali
