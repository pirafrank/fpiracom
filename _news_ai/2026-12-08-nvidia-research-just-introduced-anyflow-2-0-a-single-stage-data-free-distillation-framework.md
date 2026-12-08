---
date: 2026-12-08 10:51:07 +0100
title: "NVIDIA Research just introduced AnyFlow 2.0, a single-stage, data-free distillation framework"
---

Compressing 33B-parameter video & audio diffusion models down to 4 steps usually kills output diversity.

NVIDIA’s new AnyFlow 2.0 solves this with Distributional Trajectory Regression (DTR), jointly applying velocity and distribution supervision to the same on-policy student states in a single data-free stage.

The result: 32-step teacher quality and diversity at 4-step speeds across T2I, T2V, video-audio, and real-time world models.

Paper & demos: [https://nvlabs.github.io/AnyFlow/2.0](https://nvlabs.github.io/AnyFlow/2.0/)/
