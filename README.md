# PLOT & PLAN — Live 3D/5D Prototype

> **Residential 3D Studio** — see your house *before it exists*.
> A real-time, interactive product prototype built for the Shark Tank pitch:
> not slides, not screenshots — a living 3D/5D model that runs in any browser.
> **Live on Vercel: https://plotnplan.vercel.app/**

![Stage flow](https://img.shields.io/badge/journey-2D_%E2%86%92_3D_%E2%86%92_4D_%E2%86%92_5D_%E2%86%92_Inside_Tour-2176F0) ![Tech](https://img.shields.io/badge/tech-Three.js_r128_%C2%B7_zero_dependencies-163A67) ![Offline](https://img.shields.io/badge/runs-offline_%C2%B7_double--click-0C8F6B)

![PLOT & PLAN live prototype — furnished villa](docs/screenshot.png)

---

## 🏠 What is this?

This is the **live product demonstration** of PLOT & PLAN. In under two minutes it
walks an investor through exactly what the platform promises:

| Stage | Dimension | What happens live |
|---|---|---|
| **1 · Blueprint** | 2D | An architect-grade drawing sheet draws itself — wall poché, room fills, furniture symbols, door swing, dimensions, title block & north arrow |
| **2 · Build** | 3D | The plan rises into a real modern villa — then the rooms **furnish themselves** (visible through the glass) |
| **3 · Explore** | 3D | Free orbit + zoom. **Click any room** → its area & indicative cost pop up |
| **4 · Time** | 4D | Drag a construction timeline — the house builds itself month by month, furniture included |
| **5 · Cost** | 5D | Cost is joined to time — an aesthetic **summary card pops up** (close it with ✕ or Esc, reopen anytime) and the budget accrues as the build advances |
| **6 · Inside Tour** | Walkthrough | The roof lifts off and you **fly inside** — lounge, dining, kitchen, bedrooms, both baths, stair, garage, terrace/balcony, lawn & garden, poolside. Every room **fully furnished**; drag to look around, pick rooms from the chip bar |

**Auto Orbit Tour**: one button gives a hands-free cinematic fly-around — perfect
for the pitch moment when you want the room watching the screen, not the mouse.

## 🚀 Run it

No install. No build. No server needed.

1. Download / clone this folder
2. **Double-click `index.html`**
3. That's it — everything (including the 3D engine) is vendored locally, so it
   works fully **offline**, even on stage WiFi-free.

Optional: serve it (`python3 -m http.server 8000`) and open
`http://localhost:8000` — needed only if you want the `?embed=1` iframe mode
for embedding inside another page.

### Modes

| URL | Behaviour |
|---|---|
| `index.html` | Full experience: landing card → 6-stage guided journey |
| `index.html?embed=1` | Compact HUD, auto-starts — designed for embedding in a slide deck iframe |

### Keyboard (great for presenting)

- `→` next stage · `←` back
- `1`–`6` jump straight to a stage
- `Esc` closes the 5D cost card

## 🧊 The 5D concept

- **3D** — real geometry: every wall, slab and window is a procedural mesh
  built at load time (no video, no images of a house)
- **4D** — the construction programme mapped onto the model: five phases
  (Foundation → Envelope → Finishes → Fittings → Landscaping) over 9 months
- **5D** — indicative budget joined to the programme: each phase carries a cost
  bucket; as you drag time forward, committed cost accrues and renders live in
  a dismissible popup card
- **Inside Tour** — roof cutaway + warm interior lights + cinematic arc flights
  between 15 stops (13 rooms + lawn & garden + poolside), all furnished
  procedurally: beds, sofas, kitchen counters, baths, wardrobe, staircase,
  car, terrace deck and planters

## 📁 Structure

```
plotnplan/
├── index.html          # UI shell, brand theme, panels, 5D popup, tour chip bar
├── scene.js            # Three.js scene: diorama, villa, architect blueprint, raycasting
├── furniture.js        # Procedural furniture kit + per-room furnished layouts
├── tour.js             # Inside Tour: roof cutaway, arc flights, room chips
├── journey.js          # 6-stage state machine, 4D timeline, 5D cost popup
├── lib/
│   ├── three.min.js    # Three.js r128 (vendored — offline safe)
│   └── OrbitControls.js
└── README.md
```

## 🎨 Design system

Matches the PLOT & PLAN pitch deck ("Big Data Innovation" light theme):

- Deep navy `#163A67` · bright blue `#2176F0` · teal `#0C8F6B` · burnt orange `#C25508`
- Cool gray text `#5C6C86` · hairlines `#DFE9F5` · Inter typeface

## ⚠️ Honesty note

All areas, costs and the 9-month programme are **illustrative demo figures based
on stated assumptions** (≈1,900 sqft covered area, ≈PKR 3,400/sqft indicative
construction rate). They are clearly marked in the UI and are **not a quotation**.

## 👥 Team PLOT & PLAN

| Member | Roll No. |
|---|---|
| Faisal Arslan Khan | L1F24BSSE0297 |
| Abdullah Naeem | L1F24BSSE0118 |
| Abaid Ullah Asif | L1F24BSSE0318 |
