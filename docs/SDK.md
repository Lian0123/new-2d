# Installable editor and motion controller

This repository includes the full local workbench and a separate ESM browser SDK. The SDK is **not published to the npm registry**. Install the generated tarball; do not assume `npm install @mio-2d/studio` can fetch it from the registry.

## Local workbench

Use Node.js 22.12+ (Node 24 LTS recommended) and npm:

```sh
npm install
npm run dev
```

Open the Vite URL printed in the terminal (normally http://127.0.0.1:5173). The export API runs on http://127.0.0.1:4311. For a production local server, use `npm run build && npm start`, then open http://127.0.0.1:4311. Installing dependencies does not start a server.

## Build and install the SDK

From this repository:

```sh
npm run pack:sdk
```

In a React 19 application with a browser bundler (for example Vite):

```sh
npm install /absolute/path/to/new-2d/output/npm/mio-2d-studio-1.1.0.tgz
# TypeScript projects also need React types:
npm install --save-dev @types/react @types/react-dom
```

Copy `node_modules/@mio-2d/studio/assets/` into your application's `public/mio-assets/`. Keep subdirectories intact. These are the bundled character PNGs; external and inline project images remain supported. The package has typed ESM exports, React 19 peer dependencies, and no Node export server dependency. It requires a browser with Canvas 2D and ES2022 support; GPU rendering has a Canvas fallback.

## Embed the editor

```tsx
import { MioEditor } from '@mio-2d/studio/editor';
import '@mio-2d/studio/editor.css';
import { createDefaultProject, resolveProjectAssets } from '@mio-2d/studio';

const project = resolveProjectAssets(createDefaultProject(), '/mio-assets/');

export function CharacterWorkspace() {
  return <MioEditor
    initialProject={project}
    assetBaseUrl="/mio-assets/"
    storage={false}
    exportEndpoint={null}
    guideUrl="/guide/"
    onProjectChange={next => console.log(next.id)}
  />;
}
```

Mount one editor per page in a full-width container. `initialProject` is read on mount; use a React `key` to open a different host project. `storage={false}` disables the workbench's shared IndexedDB/localStorage restoration and saves. The host can persist `onProjectChange` results. This callback receives project data; JSON portability additionally embeds external PNG assets when the editor's Save Project action is used.

PNG and portable project JSON downloads work without a server. ZIP web export requires the repository's Node API: set `exportEndpoint` to its `/api/export` URL and configure server CORS for the embedding origin. The standalone workbench defaults to same-origin `/api/export`; passing `null` explicitly disables ZIP export in embedded use. The editor UI currently uses Traditional Chinese; the operation manual is available in Traditional Chinese and English. It is not a fully translated enterprise administration suite.

## Control a character without React

```ts
import { MotionController, createDefaultProject, motionNames } from '@mio-2d/studio';

const canvas = document.querySelector<HTMLCanvasElement>('#character')!;
// Give the canvas a visible CSS width and height before creating the controller.
const controller = await MotionController.create(canvas, createDefaultProject(), {
  assetBaseUrl: '/mio-assets/', playing: false,
  autoBlink: false, idleMotion: false, pointerTracking: false,
});
controller.setMotion(motionNames[0]);
controller.play();
controller.pause();
controller.setParameters({ eyeOpenLeft: 0, eyeOpenRight: 0 });
controller.seek(1); // applies the current overrides immediately
const png = await controller.capture();
controller.clearParameters(); // resume timeline values
controller.dispose(); // on unmount: listeners, animation frame, GPU resources
```

`setMotion` accepts names from `motionNames`; it resets playback time and clears overrides but preserves the play/pause state. `setParameters` merges validated parameter values; out-of-range, unknown or non-finite values throw a RangeError. `seek` accepts finite seconds and clamps to the project duration. Creation validates project data, awaits PNG loading and rejects on a missing asset. `dispose` is idempotent; subsequent operations throw. `CharacterPlayer` remains exported for lower-level integration.

Imported layers are editable image layers. They do not automatically gain anatomical rigging, hidden-surface completion, facial expressions or a deformation rig. Prepare those in the artwork and binding workflow; see the operation manual.

## Verify installation

```sh
npm run audit:sdk
npm run test:enterprise
```

The SDK audit builds and packs the real artifact, installs it into a separate consumer directory, checks ESM exports and TypeScript use. Browser audits render the installed package, control a motion, capture a transparent PNG, and dispose. Results are saved under `docs/qa/enterprise/` and `test-results/enterprise/`.

Packaging follows [npm pack](https://docs.npmjs.com/cli/commands/npm-pack) and [Node package exports](https://nodejs.org/api/packages.html#package-entry-points).

### 動作腳本

`MotionController.setMotionScript('breeze')` 可播放內建的「微風中的對話」。也可傳入專案 `motionScripts` 內的自訂 ID，或呼叫 `setMotionScript()` 回到時間軸。兩種切換皆回到播放起點。使用 `playbackDuration(project)` 取得目前腳本或時間軸的長度，以便設定播放滑桿與時間顯示。 [動作腳本格式](FORMAT.md#動作腳本)
