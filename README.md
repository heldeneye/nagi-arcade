# Nagi Arcade

[**Download the game**](https://github.com/heldeneye/nagi-arcade/releases/latest/download/Nagi-Arcade.html) · Open the HTML file in your browser to play offline.

Step out of the rain and into a tiny seaside arcade. Watch the harbor lights through the window, then pull up to one of three vintage cabinets. Each game runs on its own curved CRT, right where you’re standing.

## Preview

[![Three arcade cabinets under paper lanterns beside a rain-streaked window](docs/nagi-arcade.jpg)](https://github.com/heldeneye/nagi-arcade/releases/latest)

[Download the 30-second gameplay video](https://github.com/heldeneye/nagi-arcade/releases/download/v1.0.0/Nagi-Arcade-30s.mp4)

## Controls

- **Desktop** — Walk with WASD. Drag or use the arrow keys to look around. Press **E** or **Enter** at a cabinet to play, then **Esc** to step away.
- **Mobile** — Walk with the left stick and swipe to look around. Pinch or slide along the right edge to zoom. Tap **Play** to start and **Exit** to return to the room.
- **Settings** — Open the settings menu to see the controls or turn off sound and head bob. Press **P** or tap the pause button to pause or resume.

## Cabinets

| Game | Goal | Keyboard |
| --- | --- | --- |
| Seaside Racer | Pass the other cars and stay on the coast road. | ← → steer, ↑ accelerate, ↓ brake |
| Blossom Bunny | Collect flowers and jump over low-flying birds. | ← → move, hold Space to jump higher |
| Ocean Explorers | Gather pearls and dash through sea creatures. | WASD or arrow keys to swim, Space to dash |

## Run locally

Use Node.js 24 and a browser that supports WebGL 2.

```sh
npm ci
npm run dev
```

Open [localhost:4177](http://127.0.0.1:4177/). Run `npm test` to check the games, room and controls. Run `npm run build` to create a self-contained `dist/index.html`.

The lighting is already baked into the included assets. If you change the room geometry or lights, use `npm run bake` with a C++17 compiler to regenerate the lightmap.

See the [design brief](prompt.md) for the inspiration behind the arcade.

## License

Released under the [MIT License](LICENSE). See [third-party notices](THIRD_PARTY_NOTICES.txt) for the bundled libraries.
