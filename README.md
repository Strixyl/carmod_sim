# carmod_sim — Nissan GT-R R35 LB★WORKS 3D Showroom & Drive Sim

An interactive 3D **Nissan GT-R R35 LB★WORKS** showroom configurator and driving simulator built with **React**, **TypeScript**, **Vite**, and **Three.js**, featuring a procedural 3D widebody vehicle model, real-time PBR materials, and synthesized twin-turbo V6 Web Audio.

## Features

### Showroom Configurator
- **5 Paint Finishes**: Pearl Glacier White, Bayside Blue, Crimson Track Red, Stealth Titanium, and Midnight Purple III (ChromaFlair iridescence).
- **3 Trim Levels**: *LB-WORKS Street* (650 HP), *Track Carbon* (720 HP), and *Ultimate Spec* (800 HP) — dynamically updating aero wings, carbon roof, wheel & caliper finishes, burnt titanium exhaust tips, roll cage, center-lock hubs, ride height, and driving physics.
- **3 Studio Environments**: Obsidian Studio, White Cyclorama, and Wet Tokyo Night.
- **Inspection & X-Ray Modes**: Switch between *Showcase*, *Wireframe*, and *X-Ray* (highlighting engine/turbos, suspension/brakes, drivetrain/frame, and electrical/cooling), plus an **Exploded Blueprint View** with 3D-projected callouts.
- **Interactive Parts & Audio**: Open/close hood and doors, rev the VR38DETT V6 engine, orbit 360° or jump between 5 camera presets (`3/4`, `Front`, `Profile`, `Rear`, `Interior`), and inspect the technical blueprint sheet.
- **Graphics Presets**: Toggle between *High* (MSAA + GTAO + Bloom) and *Performance* modes.

### Drive Mode
- **2 Driving Environments**: *Wangan Wet* expressway and *Hakone Snow* alpine pass.
- **2 Handling Modes**: *Track AWD* (ATTESA E-TS torque split) and *Drift Spec*.
- **4 Drive Cameras**: Chase Cam, Cockpit, Hood Cam, and Cinematic.
- **Digital R35 Telemetry HUD**: Live RPM bar, gear indicator, KM/H or MPH speed readout, surface telemetry, twin-turbo boost PSI gauge, AWD torque split, headlights toggle, and audio controls.

## Drive Controls

| Input | Action |
| --- | --- |
| `W` `A` `S` `D` | Accelerate / Steer / Brake & Reverse |
| `Space` | Drift / Handbrake |
| `Shift` | Twin-Turbo Overboost |
| `C` | Cycle camera view |
| `M` | Toggle Track AWD / Drift Spec |
| `R` | Reset vehicle on track |
| `Esc` | Return to Showroom |

Touch/pointer controls are also available in the bottom HUD.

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
│   └── blueprint.jpg            # Technical blueprint sheet
├── src/
│   ├── components/              # Showroom overlay, Drive HUD, Exploded callouts, Blueprint modal
│   ├── data/
│   │   └── vehicleConfig.ts     # Paint finishes, trim specs, visual & physics presets
│   ├── engine/
│   │   ├── AudioEngine.ts       # Procedural Web Audio VR38DETT V6 & turbo synthesizer
│   │   ├── CarModel.ts          # Procedural 3D GT-R R35 LB-WORKS geometry & animations
│   │   ├── DriveWorld.ts        # Wangan Wet & Hakone Snow driving worlds
│   │   ├── ShowroomEngine.ts    # Three.js renderer, post-processing, camera & physics loop
│   │   └── proceduralAssets.ts  # Procedural textures & environment maps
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
- [Vite](https://vitejs.dev/)
- [Three.js](https://threejs.org/)
- [Phosphor Icons](https://phosphoricons.com/)
