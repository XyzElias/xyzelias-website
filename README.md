<img src="docs/hero.jpg" alt="The start of the site: XyzElias in big letters above a pastel block world at sunset, with the character waving" width="100%">

# XyzElias, the website

**[xyzelias.dev](https://xyzelias.dev)**

My corner of the internet is a small block world. You scroll through it along **x**, then **y**, then **z**, until you reach the origin and there are zero blocks to go.

No game engine and no 3D models: every block, tree, house and shadow is generated in the browser with [three.js](https://threejs.org) and a few hand-tuned shaders.

|  |  |  |
| --- | --- | --- |
| <img src="docs/web.jpg" alt="Station Web"> | <img src="docs/cube.jpg" alt="Station Minecraft with the cube"> | <img src="docs/links.jpg" alt="Station Links by the campfire"> |
| **x** · I build for the web | **y** · I build in Minecraft | **origin** · You made it |

## Things to try

- **Touch the ground.** Blocks lift under the pointer, a click sends a ripple through the world.
- **Turn the cube.** It is a real one, scrambled on every visit. Solving it is worth it.
- **Leave a light.** Every visitor gets exactly one, everybody sees it live, and you can take it away again. Old lights become stars in the night sky.
- **Say hi to the character.** Hover to talk, click for a face. Clicking a lot is allowed.
- **Open the console.** There is something in there.

## It changes with the seasons

| | | |
| --- | --- | --- |
| <img src="docs/sunset.jpg" alt="Default theme"> | <img src="docs/newyear.jpg" alt="New Year theme"> | <img src="docs/valentine.jpg" alt="Valentine theme"> |
| Most of the year | New Year | Valentine's Day |
| <img src="docs/easter.jpg" alt="Easter theme"> | <img src="docs/halloween.jpg" alt="Halloween theme"> | <img src="docs/christmas.jpg" alt="Christmas theme"> |
| Easter | Halloween | Christmas |

Each season brings its own colours, weather and things to click: rockets to launch, eggs to find, pumpkins with a light switch. Your date decides which one you get.

## How it works

| File | What it does |
| --- | --- |
| [`src/world.js`](src/world.js) | The world as plain data and rules, shared by browser and server |
| [`src/scene.js`](src/scene.js) | Turns that data into instanced blocks |
| [`src/shaders.js`](src/shaders.js) | Light, soft shadows, sky, aurora, and the ground that moves |
| [`src/seasons.js`](src/seasons.js) | Themes, dates and everything seasonal |
| [`src/cube.js`](src/cube.js) | The cube, including the maths for dragging a layer |
| [`src/main.js`](src/main.js) | Camera, scrolling, input, lights and the render loop |
| [`server/lights.js`](server/lights.js) | Tiny service for the visitor lights, no dependencies |

Some details I care about:

- Things that belong together move together. A tree and its block share one anchor, so nothing slides through anything.
- Shadows are real. The world has a shadow map, moving things have their own, and the hand-drawn character gets a round body just to throw the right shadow ([`src/bake.js`](src/bake.js)).
- The pointer uses the same maths as the shader, so you hit a block where you see it, even while it is moving.
- Quality steps down on its own when a device struggles.
- Reduced motion is respected, and without WebGL or JavaScript it is still a normal, readable page.
- No trackers, no cookies, no third-party requests. A light is stored as a position, a time and a hashed random key.

## Run it

```bash
npm install
npm test          # builds, then tests the lights service
```

`npm run build` writes the site to `dist/`, ready for any static host. The lights need the small service next to it:

```bash
PORT=8742 FILE=./data/lights.json ORIGINS=https://your.site node server/dist/lights.mjs
```

Send `/api/` to that port, through a proxy that sets `X-Real-IP` itself. The service limits every visitor, every network and new lights as a whole, so a script cannot take over the world. Without it the site still works, your light just stays on your own device.

## Credits

Music by [HoliznaCC0](https://freemusicarchive.org/music/holiznacc0) (CC0). Typefaces: Unbounded, Big Shoulders Display and Hanken Grotesk ([OFL](docs/fonts)). Brand icons from [Simple Icons](https://simpleicons.org).

Code is [MIT](LICENSE). The character and artwork are mine, please leave them here.
