# InteractUp, reimagined

Live site: https://interactup-ojxs.vercel.app

My Round 1 entry for the InteractUp Nexus hackathon. It starts behind a curtain. Scroll and it opens on a dark hall with 6,000 people staring at you, then the lights come on. Take the mic and a shadow rises behind the crowd. Your voice breaks it, the small room grows, and the roof opens onto a night stadium. Pause after a good line and time stops. Further down there is a roller coaster that climbs a mountain at night, loops over a lake, comes out of a tunnel at dawn and ends on a stage, a corridor of 13 doors, one for each group, and a 3D map of India with their live projects. Afterwards you can hear your own talk from the last row, then sit in the audience and help a nervous newcomer find their voice.

Built with React, three.js, GSAP, Lenis and MediaPipe.

## Run it

```
npm install
npm run dev
```

Open the address it prints in Chrome or Edge. The booth needs a microphone, but you can also play without one. The camera is optional, and its video is never uploaded. Speech-to-text comes from the browser, so pace and filler words are left out where that is missing, and on phones, where it would take the mic away from the page.

## Where things are

| File | What it does |
| --- | --- |
| `src/story.js` | Maps scroll position to light, camera and heartbeat |
| `src/scene.js` | Camera, dragging and the render loop |
| `src/shaders.js`, `src/warmup.js` | Get the heavy drawing ready early, so the page does not stutter |
| `src/people.js`, `src/crowd.js` | How one person is built and dressed, and the 6,000 of them |
| `src/hall.js` | Tent, bulbs, light beams, haze, petals and the mic |
| `src/Stage.jsx`, `src/useBooth.js` | The stage and the speaking booth |
| `src/audio.js`, `src/ears.js` | Sounds, the mic, and telling claps from shouts |
| `src/vision.js`, `src/body.js` | Camera models: eye contact and raised arms |
| `src/shadow.js`, `src/stadium.js` | The fear shadow that shatters into stars, and the night sky, floodlights and fireworks outside the hall |
| `src/Replay.jsx`, `src/Kind.jsx`, `src/encore.js` | The replay from the last row, and the ending where you are in the audience |
| `src/coaster.js` | The roller coaster: the camera, the light, what you can press, and the ride photo |
| `src/ride/` | Everything on the way: track, land, trees, village, tunnel, fair, theatre, your cart, and the sounds in `sound.js` |
| `src/Brake.jsx`, `src/Sound.jsx` | The brake lever that starts the ride, and the sound button |
| `prerender.mjs` | Runs after the build. Puts the page's text, structured data, sitemap and `llms.txt` into `dist` for search engines and AI assistants |
| `src/india.js`, `src/india-outline.js` | The 3D map and its outline |
| `src/wordmark.js`, `src/poses.js` | The logo letters, and the shape they take in each section |
| `src/dare.js` | The link that challenges a friend to beat your crowd |
| `src/poster.js` | The poster you can save |
| `src/stats.js` | Talk time, silence, pace and filler words |
| `src/sections/` | Everything below the stage |
| `src/content.js` | Text, links and contest deadlines |

## Tests

`npm test` runs the unit tests. The scripts in `test/*.mjs` drive the page in Edge and need `npm run dev` on port 5199. `test/seo.mjs` checks the built page instead, so run `npm run build` and `npm run preview` first.

The map outline is simplified from [Map of India](https://mapsvg.com/maps/india) by MapSVG, CC BY 4.0. InteractUp's name, logo, posters and committee photos belong to InteractUp.

Ojas Mali
