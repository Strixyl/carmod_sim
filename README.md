# carmod_sim — 100% Procedural 3D Supercar Showroom & Drive Simulator

> **Live Demo:** Deployed on Vercel — [**Launch the Showroom**](https://your-vercel-url.vercel.app) *(replace with your live Vercel URL)*

An interactive, **100% procedural** 3D supercar configurator and driving simulator built with **React 18**, **TypeScript**, **Vite**, and **Three.js**. Every car body, interior, PBR paint flake, Japanese license plate, studio HDRI, and multi-cylinder engine note is generated live in code — **zero `.glb` 3D model files and zero `.mp3` audio files required.**

---

## Walkthrough: How to Experience `carmod_sim`

Follow this step-by-step tour after opening the live Vercel deployment to try everything the simulator has to offer.

### Step 1 — Explore the Showroom & Click Directly on the Car
You land inside the **LB★PERFORMANCE / TOKYO STUDIO** with the **Nissan GT-R R35 LB★WORKS** idling on a reflective studio floor.

1. **Orbit & Zoom**: Click and drag anywhere to orbit 360°, scroll (or pinch on touchscreens) to zoom, or toggle turntable auto-rotation with **Orbit / Paused** in the top bar.
2. **Snap Camera Angles**: Click the camera pills (`3/4`, `Front`, `Profile`, `Rear`, `Interior`) or press **`1` – `5`**.
3. **Click Interactive 3D Zones**: Hover over the car itself to reveal a live cursor pill, then click directly on parts of the vehicle:
   - **Hood / Engine Deck** → Open or close the hood/engine cover (`H`)
   - **Doors** → Open or close Conventional, Scissor, or Dihedral doors (`D`)
   - **Engine Bay** → Rev the engine to redline with exhaust pops & flames (`Space`)
   - **Wheels** → Drop or raise the AirRex pneumatic air suspension (`A`)
   - **Front Nose** → Flash the high-beam LEDs

---

### Step 2 — Browse the 6-Car Procedural Garage (`G`)
Click **Garage** in the top-right bar (or press **`G`**) to switch between **6 playable, lazily code-split supercars**. Each vehicle loads its own procedural geometry, door kinematics, handling physics, and multi-cylinder Web Audio synthesizer profile:

| Vehicle | Engine & Drivetrain | Peak Trim Output | Doors & Signature Procedural Details |
| :--- | :--- | :--- | :--- |
| **Nissan GT-R R35 LB★WORKS** | Front · 3.8L Twin-Turbo V6 · AWD | 650–800 HP · 7,780 RPM | Conventional · Widebody fenders, 4-ring taillights, carbon diffuser, VR38DETT bay |
| **Porsche 911 GT2 RS (991.2)** | Rear · 3.8L Twin-Turbo Flat-6 · RWD | 700–740 HP · 7,250 RPM | Conventional · Teardrop fastback, 4-point PDLS LEDs, NACA hood ducts, 3D tail bar |
| **Lamborghini Aventador SVJ** | Mid · 6.5L NA V12 · AWD | 740–800 HP · 8,500 RPM | **Scissor Doors** · Razor wedge hull, Y-signature lights, hex intakes, carbon X-brace V12 |
| **Lexus RC F Track Edition** | Front · 5.0L NA V8 · RWD | 472–510 HP · 7,350 RPM | Conventional · Muscular GT coupe, Spindle honeycomb grille, L-DRLs, stacked quad titanium tips |
| **McLaren 765LT** | Mid · 4.0L Twin-Turbo V8 · RWD | 710–815 HP · 8,500 RPM | **Dihedral Doors** · Teardrop glass canopy, eye-socket LEDs, quad top-center exhausts |
| **Ferrari 488 Pista** | Mid · 3.9L Twin-Turbo V8 · RWD | 661–760 HP · 8,000 RPM | Conventional · F1 S-Duct nose & racing stripe, boomerang LEDs, twin halos, red-crinkle F154CD V8 |

---

### Step 3 — Customize Your Build (Paint, Trim, Stance & Plates)
Use the bottom configurator dock and action strip to dial in your exact spec:

1. **Choose a Paint Finish (5 per car)**: Pick from authentic metallic flake clearcoat and iridescent finishes (e.g., *Midnight Purple*, *Verde Mantis*, *Papaya Spark*, *Rosso Corsa*).
2. **Select a Trim Level (3 per car)**: Upgrading trims dynamically swaps aero wings, carbon roofs, wheel & caliper finishes, exhaust tips, roll cages, ride height, and live performance numbers on the right-hand spec rail (`HP`, `0–100 km/h`, `Torque`, `Top Speed`).
3. **Drop the Stance (`A`)**: Click **Air Out** to slam the car on AirRex pneumatic suspension with realistic negative camber and synthesized air-solenoid dump / compressor fill audio.
4. **Design Custom Plates (`L`)**: Click **Plate** to open the **License Plate Studio**. Switch between *JDM White Plate* and *LB★WORKS Dark Show*, edit the region header and plate number live (or click presets like *Shinagawa JDM*, *Yokohama R-35*, or *Tokyo Wangan*), and watch the front and rear 3D canvas textures update in real time.

---

### Step 4 — Inspect Engineering, Lighting & the 16s Auto-Tour
Use the top architectural bar to change the studio mood or look straight through the bodywork:

- **Studio Lighting Environments**: Switch between **Obsidian Studio** (moody dark reflections), **White Cyclorama** (clean bright studio with adaptive light UI), and **Wet Tokyo Night** (neon-drenched reflections).
- **Inspection View Modes**:
  - **Showcase** — Full PBR clearcoat bodywork with MSAA, GTAO, and selective bloom.
  - **Wireframe** — Precision CAD mesh inspection.
  - **X-Ray** — Translucent Fresnel shell revealing color-coded internals (*Orange*: Engine & Turbos, *Amber*: Suspension & Brakes, *Blue*: Drivetrain & Frame, *Cyan*: Electrical & Cooling).
- **Exploded Blueprint View (`E`)**: Click **Explode** to smoothly separate chassis, body panels, engine, and wheels over 2 seconds with live 3D-projected callout labels.
- **1-Click Cinematic Auto-Tour (`T`)**: Click **Tour** to run an automated 16-second, 4-stage showcase reel:
  1. *Stage 1/4* — Hero 3/4 orbit + AirRex pneumatic bag drop
  2. *Stage 2/4* — Front angle + hood open + redline engine rev with BOV flutter & flames
  3. *Stage 3/4* — Profile sweep in X-Ray mechanical telemetry mode
  4. *Stage 4/4* — Exploded blueprint assembly, followed by a clean reassembly
- **Tech Telemetry (`I`) & Blueprint**: Click **Tech** to open the `100% PROCEDURAL ENGINE` drawer showing live FPS, 120 Hz physics rate, triangle count, draw calls, geometries, and textures. Click **Blueprint** (when available) to view the technical reference sheet.
- **Graphics Preset (`High` / `Perf`)**: Toggle between *High* (MSAA + GTAO + Bloom) and *Performance* mode at any time if you're on a lighter GPU or mobile device.

---

### Step 5 — Shoot & Share in Studio Photo Mode (`P`)
Once your build looks right, click **Photo** (or press **`P`**) to enter the full-screen camera viewfinder:

1. **Frame the Shot**: Drag to position the camera, scroll to zoom, and pick a focal length (`24mm`, `35mm`, `50mm`, or `85mm`).
2. **Sculpt the Light**: Drag the **Light Rig (`0°–360°`)** slider to spin the studio lighting and IBL reflections around the paintwork in real time, then fine-tune **Exposure** and **Bloom**.
3. **Export a PNG**: Toggle **Badge On / Clean** to include or hide the spec watermark, then hit **Capture PNG** for an instant offscreen render with a shutter flash.
4. **Share Your Exact Build**: Click **Share** (in Showroom or Photo Mode) to copy a URL hash that restores your exact car, paint, trim, environment, AirRex stance, and custom license plate when opened by anyone:
   ```text
   https://your-vercel-url.vercel.app/#car=lamborghini-aventador&paint=verde-mantis&trim=svj-63&env=tokyo&air=1&plate=東京+302|77-77|jdm-white
   ```

---

### Step 6 — Take Your Build to the Streets (`DRIVE IT`)
Click the primary **DRIVE IT** button in the bottom-right dock to seamlessly launch your configured car into the 120 Hz driving simulator.

1. **Pick a Driving World** (top bar):
   - **Wangan Wet** — Rain-slicked midnight Tokyo expressway loop with velocity-tilted rain streaks, puddle reflections, 3-sector split timing, and `localStorage` best-lap tracking.
   - **Hakone Snow** — Snowy alpine pass with swaying snowflakes, reduced snow grip, and solid off-track pine/boulder collisions.
2. **Test Launch Control & `0–100 km/h` Sprint**: Come to a complete stop, hold **`W` + `S`** simultaneously until the **LAUNCH CONTROL** pill arms at your vehicle's launch RPM, then release **`S`** to rocket off the line and clock your `0–100 km/h` sprint (with personal best tracking).
3. **Switch Drivetrain & Shifting**:
   - Press **`M`** (or click **Track AWD / Drift Spec**) to switch between high-grip track balance and tail-happy drift physics — chain corners to build up to a **`×5` Drift Combo** (avoid walls or you'll lose the active combo!).
   - Press **`T`** to toggle **Auto** vs. **Manual** DCT shifting, or simply tap **`Q`** (downshift) / **`E`** (upshift) at any time to take manual paddle control.
   - Hold **`Shift`** for **Overboost** (triggers peripheral speed-rush above 190 km/h and exhaust backfire ground-flashes).
4. **Cycle Cameras & Telemetry**: Press **`C`** to cycle between *Chase Cam*, *Cockpit*, *Hood Cam*, and *Cinematic*. Click the `KM/H` / `MPH` label on the digital cluster to toggle units, watch the live SVG minimap in the top-right, and press **`Esc`** (or click **Showroom**) to return to the studio.

---

## Controls Quick Reference

### Showroom Shortcuts

| Input | Action |
| :--- | :--- |
| `Drag` / `Scroll` / `Pinch` | Orbit 360° & zoom camera |
| `Click on Car` | Interactive raycast zones (Hood, Doors, Engine Rev, Wheels AirRex, Front High-Beams) |
| `1` – `5` | Camera presets (`3/4`, `Front`, `Profile`, `Rear`, `Interior`) |
| `G` | Open 6-car Garage Selector |
| `P` | Toggle Studio Photo Mode |
| `T` | Start / stop 16s Cinematic Auto-Tour |
| `H` / `D` | Toggle Hood / Doors (Conventional, Scissor, or Dihedral) |
| `A` | Toggle AirRex Pneumatic Bag Drop |
| `E` | Toggle Exploded Blueprint View |
| `L` | Open Custom Japanese License Plate Studio |
| `I` | Toggle `100% Procedural` Tech Telemetry Drawer |
| `Space` | Rev Engine (vehicle-specific redline & turbo/NA audio) |
| `Esc` | Exit active mode / drawer / reset view |

### Drive Mode Controls

| Input | Action |
| :--- | :--- |
| `W` `A` `S` `D` or `Arrow Keys` | Accelerate / Steer / Brake & Reverse |
| `W` + `S` (at a stop) | Arm Launch Control & `0–100 km/h` sprint timer |
| `Space` | Drift / Handbrake |
| `Shift` | Overboost |
| `Q` / `E` | Manual DCT Downshift / Upshift (auto-engages Manual mode) |
| `T` | Toggle Auto / Manual DCT Transmission |
| `C` | Cycle camera (`Chase`, `Cockpit`, `Hood`, `Cinematic`) |
| `M` | Toggle `Track AWD` / `Drift Spec` handling |
| `H` | Toggle Headlights |
| `R` | Reset vehicle to start straight |
| `Esc` | Return to Showroom |

*On-screen touch/pointer controls (`←`, `→`, `Brake`, `Gas`, `Boost`, plus `−G` / `+G` paddles in Manual mode) are built into the bottom HUD for mobile and tablet play.*

---

## Running Locally & Vercel Deployment

### Local Development
Requires [Node.js](https://nodejs.org/) v18+.

```bash
# 1. Clone the repository
git clone https://github.com/Strixyl/carmod_sim.git
cd carmod_sim

# 2. Install dependencies
npm install

# 3. Start the Vite dev server
npm run dev
```

Open `http://127.0.0.1:5173` in your browser.

### Production Build & Vercel
This project is a zero-backend static Vite SPA — Vercel detects Vite automatically with no custom server config needed:

- **Build Command**: `npm run build` (`tsc && vite build`)
- **Output Directory**: `dist`
- **Local Production Preview**: `npm run preview`

Each of the 6 vehicles is dynamically imported via `src/vehicles/registry.ts`, so Vite automatically splits every car into its own lightweight JS chunk on Vercel for fast initial loads.

---

## Under the Hood

### Project Structure

```text
├── public/
│   └── blueprint.jpg                    # Technical blueprint reference sheet
├── src/
│   ├── components/
│   │   ├── AnimatedNumber.tsx           # Smooth easing spec counter
│   │   ├── BlueprintModal.tsx           # Technical specs & blueprint viewer
│   │   ├── DriveHud.tsx                 # Digital telemetry cluster, minimap, lap/drift & DCT UI
│   │   ├── ExplodedCallouts.tsx         # 3D-to-2D projected exploded part callouts
│   │   ├── GarageSelector.tsx           # 6-car lazy-loaded garage switcher modal
│   │   ├── PhotoModeBar.tsx             # Studio Photo Mode viewfinder, rig controls & PNG export
│   │   ├── PlateEditorModal.tsx         # Live front/rear Japanese license plate studio
│   │   ├── ShowroomOverlay.tsx          # Main configurator HUD, paint/trim dock & action bar
│   │   └── TechTelemetryDrawer.tsx      # Live FPS, physics Hz, triangles & draw-call inspector
│   ├── data/
│   │   └── vehicleConfig.ts             # Shared environment & compatibility exports
│   ├── engine/
│   │   ├── AudioEngine.ts               # Multi-cylinder procedural Web Audio synthesizer
│   │   ├── DriveWorld.ts                # Lazy-built Wangan Wet & Hakone Snow worlds
│   │   ├── ShowroomEngine.ts            # Three.js renderer, post-processing, raycast & 120Hz physics
│   │   ├── WeatherSystem.ts             # Procedural rain & snow particle systems
│   │   └── proceduralAssets.ts          # Procedural PBR textures, plates & HDRI studio maps
│   ├── vehicles/
│   │   ├── types.ts                     # IVehicleModel & VehicleDefinition interfaces
│   │   ├── registry.ts                  # Central vehicle catalog with lazy dynamic imports
│   │   ├── shared/
│   │   │   ├── ProceduralSupercarBase.ts # Shared PBR, door kinematics, X-Ray, Exploded & AirRex base
│   │   │   └── geometryUtils.ts         # Lofted hull & procedural geometry builders
│   │   ├── gtr-r35-lbworks/             # Nissan GT-R R35 LB-WORKS
│   │   ├── porsche-911-gt2rs/           # Porsche 911 GT2 RS
│   │   ├── lamborghini-aventador/       # Lamborghini Aventador SVJ
│   │   ├── lexus-rcf/                   # Lexus RC F Track Edition
│   │   ├── mclaren-765lt/               # McLaren 765LT
│   │   └── ferrari-488-pista/           # Ferrari 488 Pista
│   ├── styles/
│   │   └── showroom.css
│   ├── App.tsx
│   └── main.tsx
├── index.html
├── package.json
├── tsconfig.json
└── vite.config.ts
```

### Extending the Garage (Adding Car #7+)
Because every vehicle implements `IVehicleModel` and extends `ProceduralSupercarBase`:
1. Create `src/vehicles/<car-id>/` with `config.ts`, `<CarName>Model.ts`, and `index.ts`.
2. Register `{ definition, loadModel: () => import('./<car-id>') }` in `src/vehicles/registry.ts`.

It will automatically inherit paint/trim switching, AirRex suspension, Exploded View, X-Ray, Wireframe, Photo Mode, shareable build links, and Drive Mode physics.

### Tech Stack
- [React 18](https://react.dev/) + [TypeScript](https://www.typescriptlang.org/)
- [Vite](https://vitejs.dev/) (per-vehicle dynamic code-splitting)
- [Three.js](https://threejs.org/) (WebGL PBR, MSAA, GTAO, UnrealBloom, Reflector, custom Fresnel shaders)
- [Web Audio API](https://developer.mozilla.org/en-US/docs/Web/API/Web_Audio_API) (100% synthesized engine, turbo/BOV, exhaust & pneumatic acoustics)
- [Phosphor Icons](https://phosphoricons.com/)
