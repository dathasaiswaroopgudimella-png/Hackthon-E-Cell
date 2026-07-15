<div align="center">

```
██╗███╗   ███╗██████╗  █████╗  ██████╗████████╗ ██████╗ ██████╗ ██████╗ ███████╗
██║████╗ ████║██╔══██╗██╔══██╗██╔════╝╚══██╔══╝██╔════╝██╔═══██╗██╔══██╗██╔════╝
██║██╔████╔██║██████╔╝███████║██║        ██║   ██║     ██║   ██║██████╔╝█████╗  
██║██║╚██╔╝██║██╔═══╝ ██╔══██║██║        ██║   ██║     ██║   ██║██╔══██╗██╔══╝  
██║██║ ╚═╝ ██║██║     ██║  ██║╚██████╗   ██║   ╚██████╗╚██████╔╝██║  ██║███████╗
╚═╝╚═╝     ╚═╝╚═╝     ╚═╝  ╚═╝ ╚═════╝   ╚═╝    ╚═════╝ ╚═════╝ ╚═╝  ╚═╝╚══════╝
```

### **Explainable Operational Decision Intelligence**
*Where AI reasoning meets human-controlled decision making*

<br />

[![Next.js](https://img.shields.io/badge/Next.js-16.2-black?style=for-the-badge&logo=next.js&logoColor=white)](https://nextjs.org/)
[![TypeScript](https://img.shields.io/badge/TypeScript-5.x-3178C6?style=for-the-badge&logo=typescript&logoColor=white)](https://www.typescriptlang.org/)
[![React Flow](https://img.shields.io/badge/React_Flow-12.x-FF0072?style=for-the-badge&logo=react&logoColor=white)](https://reactflow.dev/)
[![Zustand](https://img.shields.io/badge/Zustand-State-FF6B35?style=for-the-badge)](https://zustand-demo.pmnd.rs/)
[![Supabase](https://img.shields.io/badge/Supabase-PostgreSQL-3ECF8E?style=for-the-badge&logo=supabase&logoColor=white)](https://supabase.com/)
[![NVIDIA NIM](https://img.shields.io/badge/NVIDIA_NIM-LLM-76B900?style=for-the-badge&logo=nvidia&logoColor=white)](https://build.nvidia.com/)
[![License: MIT](https://img.shields.io/badge/License-MIT-yellow.svg?style=for-the-badge)](LICENSE)

<br />

> **Built for E-Cell Hackathon · 7-Day Sprint · Production-Grade MVP**

<br />

[**🚀 Live Demo**](#running-locally) · [**📐 Architecture**](#system-architecture) · [**⚡ Features**](#features) · [**🧠 How It Works**](#how-it-works) · [**🛠 Setup**](#setup)

</div>

---

## 🌌 What Is ImpactCore?

ImpactCore is a **production-grade Explainable AI Decision System** that lets operational managers see *exactly why* a delay, resource conflict, or capacity failure is cascading through their organisation — and lets AI rank recovery paths while keeping a **human in control of every final decision**.

Unlike black-box ML systems, ImpactCore uses a **deterministic graph propagation engine** as its reasoning core. The AI language model is strictly constrained to *explaining trade-offs* that the engine has already computed — it never calculates values on its own. Every decision is fully traceable back to source data.

```
┌─────────────────────────────────────────────────────────────────┐
│                      IMPACTCORE PHILOSOPHY                      │
│                                                                 │
│   Deterministic Reasoning  ──►  AI Explanation  ──►  Human Go  │
│                                                                 │
│   The engine COMPUTES.  The LLM EXPLAINS.  You DECIDE.         │
└─────────────────────────────────────────────────────────────────┘
```

---

## ✨ Features

### 🔬 Core Intelligence
- **Deterministic BFS Propagation Engine** — topological graph traversal with cycle detection traces delay cascades to every downstream node with mathematical precision
- **Constraint Violation Detection** — real-time checks for capacity overflows, deadline breaches, and resource conflicts across the entire operational graph
- **Ranked Recovery Simulation** — candidate recovery paths are individually simulated through the engine and scored; the best option rises to the top automatically
- **Full Data Lineage** — every value displayed in the UI is traced back to its source file, row number, and column offset

### 🤖 AI Layer
- **NVIDIA NIM (Llama-3.1-70b)** as primary AI provider for rich, fast explanations
- **Google Gemini 1.5 Flash** as automatic fallback — zero downtime if one provider is unavailable
- **Prompt-bounded LLM** — the model is architecturally prevented from performing any computation; it receives only pre-computed constraint data to explain

### 🏭 Operational Profiles
| Profile | Domain | Demo Scenario |
|---|---|---|
| 🏥 Healthcare | Surgical scheduling, OR allocation | Emergency surgery delay cascade |
| 🏗️ Manufacturing | CNC machine scheduling, technician allocation | Machine breakdown bottleneck |
| 🚚 Logistics | Delivery bay management, driver routing | Bay congestion ripple effect |
| 🎓 Education | Exam hall booking, invigilator assignment | Hall conflict resolution |

### 🎨 Visual Intelligence Canvas
- **WebGL Neural Lattice** — a living, mouse-reactive shader background with dual-layer grid system and flowing noise fields
- **React Flow Workspace** — custom squircle nodes, animated energy edges, real-time propagation wave visualisation
- **Floating Sidebar Inspector** — live constraint telemetry, AI insight prose, recovery candidate rankings
- **Timeline Scrubber** — scroll through historical and projected operational states
- **Drag & Drop Ingestion** — upload Excel (.xlsx), CSV, and JSON operational datasets with live parsing

---

## 🏗 System Architecture

```
┌──────────────────────────────────────────────────────────────────────────────┐
│                              IMPACTCORE SYSTEM                               │
│                                                                              │
│  ╔════════════════╗    ╔═══════════════════╗    ╔══════════════════════════╗ │
│  ║   DATA LAYER   ║    ║  REASONING LAYER  ║    ║      AI LAYER            ║ │
│  ╠════════════════╣    ╠═══════════════════╣    ╠══════════════════════════╣ │
│  ║ CSV / XLSX / JSON   ║ Graph BFS Engine  ║    ║ NVIDIA NIM (primary)     ║ │
│  ║ Ingestion Parser ║  ║ Constraint Check  ║    ║ Gemini Flash (fallback)  ║ │
│  ║ Lineage Tracker  ║  ║ Impact Propagator ║    ║ Prompt-bounded LLM       ║ │
│  ║ Supabase Store   ║  ║ Recovery Ranker   ║    ║ Explanation Generator    ║ │
│  ╚════════════════╝    ╚═══════════════════╝    ╚══════════════════════════╝ │
│          │                      │                          │                 │
│          └──────────────────────┼──────────────────────────┘                 │
│                                 ▼                                            │
│  ╔════════════════════════════════════════════════════════════════════════╗  │
│  ║                         STATE LAYER (Zustand)                         ║  │
│  ║   graph · mutatedGraph · impactTree · score · candidates · report    ║  │
│  ╚══════════════════════════════════╦═══════════════════════════════════╝  │
│                                     ║                                       │
│  ╔════════════════════════════╗      ║     ╔══════════════════════════════╗  │
│  ║     UI LAYER               ║◄─────╝     ║  API ROUTE LAYER             ║  │
│  ╠════════════════════════════╣            ╠══════════════════════════════╣  │
│  ║ NeuralLattice (WebGL)      ║            ║ POST /api/decide             ║  │
│  ║ WorkspaceCanvas (ReactFlow)║◄──────────►║ POST /api/ingest             ║  │
│  ║ SidebarInspector           ║            ║ Next.js App Router           ║  │
│  ║ ScrubberTimeline           ║            ╚══════════════════════════════╝  │
│  ║ UploadModal                ║                                              │
│  ╚════════════════════════════╝                                              │
└──────────────────────────────────────────────────────────────────────────────┘
```

---

## ⚙️ How It Works

### The 5-Step Decision Pipeline

```
  [1] INGEST          [2] PROPAGATE         [3] EVALUATE
  ┌──────────┐        ┌──────────────┐       ┌──────────────┐
  │ Upload   │──────► │ BFS through  │──────►│ Simulate     │
  │ CSV/XLSX │        │ dependency   │       │ recovery     │
  │ dataset  │        │ graph with   │       │ candidates   │
  │          │        │ cycle guard  │       │ individually │
  └──────────┘        └──────────────┘       └──────────────┘
                            │                       │
  [5] APPROVE         [4] EXPLAIN                   │
  ┌──────────┐        ┌──────────────┐              │
  │ Human    │◄───────│ LLM explains │◄─────────────┘
  │ reviews  │        │ trade-offs   │
  │ and      │        │ in plain     │
  │ confirms │        │ language     │
  └──────────┘        └──────────────┘
```

### BFS Propagation Engine

When an operational change is injected (e.g. "Surgery A1 delayed by 40 minutes"), the engine:

1. **Marks** the target node as the change origin
2. **BFS traverses** all downstream dependent nodes, layer by layer
3. **Applies delay factors** at each hop — capacity constraints amplify cascades
4. **Detects cycles** to prevent infinite loops in circular dependencies
5. **Returns** a `PropagationScore` containing depth, breadth, affected nodes, and an overall impact coefficient

```typescript
// Simplified engine signature
propagateImpact(
  graph: OperationalGraph,
  change: OperationalChange,
  constraints: Constraint[]
) → ImpactTree & PropagationScore
```

---

## 📁 Repository Structure

```
impactcore/
├── src/
│   ├── app/
│   │   ├── page.tsx                   # Main workspace view
│   │   ├── layout.tsx                 # Root layout with fonts
│   │   ├── globals.css                # Design system tokens
│   │   └── api/
│   │       ├── decide/route.ts        # Decision execution endpoint
│   │       └── ingest/route.ts        # File parsing endpoint
│   │
│   ├── components/
│   │   ├── NeuralLattice.tsx          # WebGL background shader
│   │   ├── WorkspaceCanvas.tsx        # React Flow graph visualiser
│   │   ├── SidebarInspector.tsx       # Context panel + AI insights
│   │   ├── ScrubberTimeline.tsx       # Interactive timeline footer
│   │   └── UploadModal.tsx            # Drag & drop file ingestion
│   │
│   ├── lib/
│   │   ├── reasoning/
│   │   │   ├── engine.ts              # BFS propagation core
│   │   │   └── workflow-adapters.ts   # Domain-specific profiles
│   │   ├── ai/
│   │   │   └── provider.ts            # NIM + Gemini abstraction
│   │   ├── ingestion/
│   │   │   └── parser.ts              # CSV/XLSX/JSON + lineage
│   │   ├── db/
│   │   │   └── schema.sql             # PostgreSQL DDL
│   │   └── state/
│   │       └── store.ts               # Zustand workspace store
│   │
│   ├── utils/supabase/
│   │   ├── client.ts                  # Browser Supabase client
│   │   └── server.ts                  # Server-side Supabase client
│   │
│   └── __tests__/
│       └── reasoning.test.ts          # Engine unit tests
│
├── .env                               # API keys (gitignored)
├── .gitignore
├── next.config.ts
├── tsconfig.json
└── package.json
```

---

## 🚀 Setup

### Prerequisites

- Node.js 18+
- npm 9+
- A Supabase project (free tier works fine)
- NVIDIA NIM API key **or** Google Gemini API key

### 1. Clone & install

```bash
git clone https://github.com/dathasaiswaroopgudimella-png/Hackthon-E-Cell.git
cd Hackthon-E-Cell
npm install
```

### 2. Configure environment

Create a `.env` file in the project root:

```env
# ── Supabase ──────────────────────────────────────────
NEXT_PUBLIC_SUPABASE_URL=https://your-project.supabase.co
NEXT_PUBLIC_SUPABASE_ANON_KEY=your_publishable_key

# ── AI Providers ──────────────────────────────────────
NVIDIA_API_KEY=nvapi-xxxxxxxxxxxxxxxxxxxxxxxxxxxx
GEMINI_API_KEY=your_gemini_key_here
```

### 3. Set up the database

Open the Supabase SQL editor and run the contents of:
```
src/lib/db/schema.sql
```

### 4. Run locally

```bash
npm run dev
```

Open [http://localhost:3000](http://localhost:3000) — the app is live. ✅

### 5. Build for production

```bash
npm run build
npm start
```

---

## 🧪 Testing

```bash
# Type-check the entire codebase
npx tsc --noEmit

# Run unit tests (requires Jest or Vitest)
npm test
```

The reasoning engine tests cover:
- BFS propagation across multi-hop dependency chains
- Constraint violation detection on over-allocated resources
- Recovery candidate evaluation and ranking by delta score

---

## 🔌 API Reference

### `POST /api/decide`

The central decision orchestrator. Handles initialization, propagation, recovery, and explanation phases.

```jsonc
// Request
{
  "action": "initialize" | "propagate" | "recover" | "explain" | "approve",
  "profileId": "healthcare" | "manufacturing" | "logistics" | "education",
  "change": { "type": "DELAY_ACTIVITY", "targetId": "A1", "value": 40 },
  "selectedCandidateId": "REC_2",
  "decisionNotes": "Approved after review"
}
```

```jsonc
// Response
{
  "graph": { /* OperationalGraph */ },
  "impactTree": { /* ImpactTree */ },
  "score": { "score": 72, "maxDepth": 3, "breadth": 5 },
  "candidates": [ /* RecoveryCandidate[] */ ],
  "explanation": "The 40-minute delay in Surgery A1..."
}
```

### `POST /api/ingest`

Parses uploaded operational data files with full lineage tracking.

```
Content-Type: multipart/form-data
Body: file=<CSV | XLSX | JSON>
```

```jsonc
// Response
{
  "records": [ /* parsed rows */ ],
  "lineage": {
    "row_0": { "source": "ops_data.xlsx", "row": 1, "col": "activity_id" }
  }
}
```

---

## 🎨 Design System

ImpactCore uses a custom **Material You–inspired dark design system** with HSL-defined tokens:

| Token | Value | Usage |
|---|---|---|
| `--primary` | `hsl(215 90% 70%)` | Action blue — CTAs, active states |
| `--tertiary` | `hsl(160 60% 60%)` | Success green — nominal states |
| `--error` | `hsl(0 75% 65%)` | Cascade warnings |
| `--surface` | `hsl(230 20% 6%)` | Deep-space background |
| `--on-surface` | `hsl(220 20% 90%)` | Primary text |

Typography is set in **Inter** (UI text) and **JetBrains Mono** (labels and telemetry data).

---

## 🤝 Contributing

Contributions, issues, and feature requests are welcome. For major changes, please open an issue first to discuss what you would like to change.

1. Fork the repository
2. Create your feature branch (`git checkout -b feat/amazing-feature`)
3. Commit your changes (`git commit -m 'feat: add amazing feature'`)
4. Push to the branch (`git push origin feat/amazing-feature`)
5. Open a Pull Request

---

## 📄 License

Distributed under the MIT License. See `LICENSE` for more information.

---

<div align="center">

**Built with obsessive attention to engineering quality**

*ImpactCore · E-Cell Hackathon 2026 · 7-Day Sprint*

<br/>

[![GitHub stars](https://img.shields.io/github/stars/dathasaiswaroopgudimella-png/Hackthon-E-Cell?style=social)](https://github.com/dathasaiswaroopgudimella-png/Hackthon-E-Cell/stargazers)
[![GitHub forks](https://img.shields.io/github/forks/dathasaiswaroopgudimella-png/Hackthon-E-Cell?style=social)](https://github.com/dathasaiswaroopgudimella-png/Hackthon-E-Cell/network)

</div>
