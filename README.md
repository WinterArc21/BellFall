# Bellfall

Explore a fantasy kingdom in your browser. Ride a horse through forests and markets, fly over the mountains, or call a dragon. Bellfall uses Three.js and Vite.

## Run locally

Use Node.js 22.12 or later and a browser with WebGL 2.

```sh
npm install
npm run dev
```

Open the address Vite prints. To start on horseback at a specific stop, append `?at=<Place>&mount=1` to that address. For example, use `/?at=Frostgate&mount=1` or `/?at=Anvil%20Deep&mount=1`. Press M for the list of places.

## Controls

| Action | Control |
| --- | --- |
| Move forward or back | W / S or ↑ / ↓ |
| Turn or move sideways | ← / → to turn, A / D to move sideways |
| Look or zoom | Drag or scroll |
| Mount or dismount a horse | E |
| Change gait or gallop | G to cycle gaits, hold Shift to gallop |
| Side view while mounted | Hold C, drag to orbit |
| Fly or land | F |
| Ride or dismount a dragon | R |
| Rise or dive in flight | Space / Q |
| Fast travel | M |
| Show help or hide the interface | / for help, H to toggle the interface |

Run `node --test` for the riding tests and `npm run build` for a production build in `dist/`.
