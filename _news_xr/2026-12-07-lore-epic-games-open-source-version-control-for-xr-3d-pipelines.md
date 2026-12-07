---
date: 2026-12-07 14:01:47 +0100
title: "Lore: Epic Games’ Open-Source Version Control for XR & 3D Pipelines"
---

XR projects mix heavy codebases with massive binary assets (3D meshes, 8K textures, spatial audio, and volumetric video) where standard Git struggles and legacy centralized tools, such as Unity Version Control and P4, get expensive.

Lore (lore.org) is an MIT-licensed, open-source version control system by Epic Games, originally built to power *Unreal Editor for Fortnite* (UEFN) at scale.

**Key Highlights for XR Teams**

- **Chunked Binary Deduplication:** Splits large assets (`.fbx`, `.usd`, `.glb`, `.uasset`) into reusable chunks, syncing only what changed.
- **On-Demand Hydration:** Sparse workspaces download heavy files only when needed, keeping local drives light.
- **Fast & Verifiable:** Local staging/committing with zero server round-trips, lightweight branching, and Merkle-tree integrity.
- **Artist & Dev Ready:** Includes an open-source Lore Desktop GUI, CLI, VS Code plugin, and SDKs for C/C++, Rust, C#, Python, Go, and JS.

Explore the docs at lore.org or grab the code on [GitHub](https://github.com/EpicGames/lore).
