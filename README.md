# carmod_sim — 100% Procedural 3D Supercar Showroom & Drive Sim

An interactive, **100% procedural** 3D supercar showroom configurator and driving simulator built with **React 18**, **TypeScript**, **Vite**, and **Three.js** — featuring **6 lazy-loaded playable supercars**, sculpted PBR bodywork, custom door kinematics, synthesized multi-cylinder Web Audio, Studio Photo Mode, and dynamic wet-expressway & alpine-snow driving physics. **Zero external `.glb` models or `.mp3` audio files required.**

## Playable 6-Car Garage

All vehicles are modular, dynamically code-split via `src/vehicles/registry.ts`, and share full feature parity (5 authentic paint finishes, 3 performance/aero trims, Wireframe CAD, X-Ray Fresnel, Exploded View with 3D callouts, AirRex pneumatic drop, custom plates, raycast zones, and bespoke physics/audio profiles):

| Vehicle | Layout & Powertrain | Signature Procedural Details |
| :--- | :--- | :--- |
| **Nissan GT-R R35 LB★WORKS** | Front · 3.8L Twin-Turbo V6 · AWD (690 HP) | Widebody silhouette, 4-ring taillights, carbon diffuser, VR38DETT engine bay |
| **Porsche 911 GT2 RS (991.2)** | Rear · 3.8L Twin-Turbo Flat-6 · RWD (700 HP) | Teardrop fastback, 4-point PDLS LEDs, NACA hood ducts, full-width 3D tail bar |
| **Lamborghini Aventador SVJ** | Mid · 6.5L NA V12 · AWD (770 HP · 8,500 RPM) | Razor wedge hull, Y-signature lights, hex intakes, **Scissor Doors**, carbon X-brace V12 |
| **Lexus RC F Track Edition** | Front · 5.0L NA V8 · RWD (472 HP) | Muscular GT coupe, Spindle honeycomb grille, L-DRLs, stacked diagonal quad titanium pipes |
| **McLaren 765LT** | Mid · 4.0L Twin-Turbo V8 · RWD (755 HP) | Teardrop glass canopy, eye-socket LEDs, **Dihedral Butterfly Doors**, quad top-center exhausts |
| **Ferrari 488 Pista** | Mid · 3.9L Twin-Turbo V8 · RWD (710 HP) | F1 S-Duct nose & racing stripe, boomerang LEDs, twin halo taillights, red-crinkle F154CD V8 |

## Features

### Showroom Configurator
- **Interactive 3D Raycast Zones**: Hover and click directly on the car (hood/engine deck, doors, engine bay, wheels/AirRex suspension, front headlights flash) with a live cursor pill.
- **5 Paint Finishes & 3 Trims per Car**: Metallic flake clearcoat PBR paints (including ChromaFlair-style iridescence) and 3 trims dynamically updating aero wings, carbon roofs, wheel & caliper finishes, exhaust tips, roll cages, ride height, and driving specs.
- **AirRex Pneumatic Suspension**: Bag drop with realistic negative stance camber and synthesized pneumatic solenoid dump / compressor fill SFX.
- **Studio Photo Mode (`P`)**: `24 / 35 / 50 / 85mm` lenses, real-time `0°–360°` rotatable light rig & IBL environment rotation, exposure & bloom sliders, Clean/Badge framing, instant offscreen PNG export with shutter flash, and shareable build URLs (`#car=&paint=&trim=&env=&air=&plate=`).
- **Custom Japanese License Plate Studio (`L`)**: Live front & rear plate editor (region, class code, hiragana, digits, and style) persisted in the URL.
- **Inspection, X-Ray & Auto-Tour**: *Showcase*, *Wireframe CAD*, and *X-Ray Fresnel* modes, **2s Exploded View** with 3D-projected callouts, **1-Click 16s Cinematic Auto-Tour (`T`)**, technical blueprint sheet, and a live **`</> 100% Procedural` Tech Telemetry Drawer (`I`)** displaying FPS, draw calls, triangles, and VRAM stats.
- **3 Studio Environments & Graphics Presets**: Obsidian Studio, White Cyclorama, and Wet Tokyo Night, plus *High* (MSAA + GTAO + Bloom) and *Performance* modes.

### Drive Mode & Procedural Audio
- **2 Lazy-Loaded Driving Worlds**: *Wangan Wet* expressway (with velocity-tilted rain streaks and 3-sector lap timing) and *Hakone Snow* alpine pass (with swaying snowflakes and solid off-track pine/boulder collision).
- **Profile-Driven Physics & Handling**: Per-car power, torque curves, redline, AWD/RWD drivetrain, *Track* vs. *Drift Spec* handling, and **Manual DCT Paddle Shifting (`Q`/`E` + `T`)** with anti-stall protection.
- **Launch Control & Telemetry HUD**: Hold `W` + `S` at a stop to engage two-step limiter & pre-spooled boost with a live `0–100 km/h` sprint timer, SVG live minimap, sector/best-lap timing (`localStorage`), linked-corner drift combo scorer (`×1–×5`), overboost speed-rush overlay, and transient exhaust backfire ground-flash lighting.
- **Multi-Cylinder Procedural Web Audio**: Synthesizes V6, Flat-6, V8, and 8,500 RPM V12 harmonics, twin-turbo spool & BOV flutter (for turbocharged cars only), exhaust overrun crackles, tire scrub, wind rush, and pneumatic suspension acoustics.

## Controls

### Showroom Shortcuts

| Input | Action |
| :--- | :--- |
| `1` – `5` | Camera presets (`3/4`, `Front`, `Profile`, `Rear`, `Interior`) |
| `G` | Open 6-car Garage Selector |
| `P` | Toggle Studio Photo Mode |
| `T` | Start / stop 16s Cinematic Auto-Tour |
| `H` / `D` | Toggle Hood / Doors (Conventional, Scissor, or Dihedral) |
| `A` | Toggle AirRex Pneumatic Bag Drop |
| `E` | Toggle Exploded Blueprint View |
| `L` | Open Custom Japanese License Plate Studio |
| `I` | Toggle `</> 100% Procedural` Tech Telemetry Drawer |
| `Space` | Rev Engine (vehicle-specific redline & turbo/NA profile) |
| `Esc` | Reset view / exit active overlay |

### Drive Mode Controls

| Input | Action |
| :--- | :--- |
| `W` `A` `S` `D` | Accelerate / Steer / Brake & Reverse |
| `W` + `S` (at stop) | Engage Launch Control & `0–100 km/h` sprint timer |
| `Space` | Drift / Handbrake |
| `Shift` | Overboost |
| `Q` / `E` | Manual DCT Downshift / Upshift |
| `T` | Toggle Auto / Manual Transmission |
| `C` | Cycle camera view (Chase, Cockpit, Hood, Cinematic) |
| `M` | Toggle Track / Drift Spec |
| `R` | Reset vehicle on track |
| `Esc` | Return to Showroom |

Touch/pointer controls and two-finger pinch-to-zoom are also supported.

## Getting Started

### Prerequisites
- [Node.js](https://nodejs.org/) (v18+ recommended)

### Install & Run

```bash
npm install
npm run dev
```

Then open `http://127.0.0.1:5173` in your browser.

### Build for Production

```bash
npm run build
npm run preview
```

## Project Structure

```text
├── public/
│   └── blueprint.jpg                    # Technical blueprint sheet
├── src/
│   ├── components/
│   │   ├── BlueprintModal.tsx           # Technical specs & blueprint viewer
│   │   ├── DriveHud.tsx                 # Digital telemetry, minimap, lap/drift & DCT controls
│   │   ├── GarageSelector.tsx           # 6-car garage switcher drawer
│   │   ├── PhotoModeBar.tsx             # Studio Photo Mode & PNG capture UI
│   │   ├── PlateEditorModal.tsx         # Custom Japanese plate studio
│   │   ├── ShowroomOverlay.tsx          # Main configurator HUD & camera controls
│   │   └── TechTelemetryDrawer.tsx      # Live FPS, draw calls, triangles & VRAM inspector
│   ├── data/
│   │   └── vehicleConfig.ts             # Shared environment & compatibility config exports
│   ├── engine/
│   │   ├── AudioEngine.ts               # Multi-cylinder procedural Web Audio synthesizer
│   │   ├── DriveWorld.ts                # Lazy-built Wangan Wet & Hakone Snow worlds
│   │   ├── ShowroomEngine.ts            # Three.js renderer, post-processing, raycast & physics loop
│   │   ├── WeatherSystem.ts             # Procedural rain & snow particle system
│   │   └── proceduralAssets.ts          # Procedural PBR textures, plates & HDRI studio maps
│   ├── vehicles/
│   │   ├── types.ts                     # IVehicleModel & VehicleDefinition contracts
│   │   ├── registry.ts                  # Central vehicle catalog with lazy dynamic imports
│   │   ├── shared/
│   │   │   ├── ProceduralSupercarBase.ts # Shared PBR, kinematics, X-Ray, Exploded & AirRex base
│   │   │   └── geometryUtils.ts         # Lofted hull & procedural geometry helpers
│   │   ├── gtr-r35-lbworks/             # Nissan GT-R R35 LB-WORKS (config, model, index)
│   │   ├── porsche-911-gt2rs/           # Porsche 911 GT2 RS (config, model, index)
│   │   ├── lamborghini-aventador/       # Lamborghini Aventador SVJ (config, model, index)
│   │   ├── lexus-rcf/                   # Lexus RC F Track Edition (config, model, index)
│   │   ├── mclaren-765lt/               # McLaren 765LT (config, model, index)
│   │   └── ferrari-488-pista/           # Ferrari 488 Pista (config, model, index)
│   ├── styles/
│   │   └── showroom.css
│   ├── App.tsx
│   └── main.tsx
├── index.html
├── package.json
├── tsconfig.json
└── vite.config.ts
```

## Tech Stack
- [React 18](https://react.dev/) + [TypeScript](https://www.typescriptlang.org/)
- [Vite](https://vitejs.dev/) (with per-vehicle dynamic code-splitting)
- [Three.js](https://threejs.org/) (WebGL PBR, GTAO, UnrealBloom, Reflector, custom Fresnel shaders)
- [Web Audio API](https://developer.mozilla.org/en-US/docs/Web/API/Web_Audio_API) (100% synthesized engine, turbo, exhaust & pneumatic SFX)
- [Phosphor Icons](https://phosphoricons.com/)
