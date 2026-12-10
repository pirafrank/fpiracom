---
date: 2026-12-10 08:19:37 +0100
title: "Meta FAIR Releases Universal Brain Model Across Five Neuroimaging Modalities"
---

Meta FAIR has released **Universal Brain Model (UBM)**, an open-weights foundation model trained to process human brain activity across five distinct recording methods using a single shared encoder.

Previously, neuro-AI models were typically built and trained in silos for individual hardware modalities. UBM maps inputs from five different neuroimaging technologies, **EEG** (scalp electric fields), **MEG** (magnetic fields), **iEEG** (intracranial electrodes), **fMRI** (blood oxygen via MRI), and **fNIRS** (blood oxygen via light), into a unified spatial and temporal frame.

**Key Highlights**

- **Training Scale:** Pretrained on **113,000 hours** of human brain recordings collected from more than 35,000 participants across 526 studies.
- **Unified Architecture:** Uses device-specific input layers feeding into a shared Transformer encoder. During pretraining, the model masks 75% of a recording and predicts the missing brain signals alongside external stimuli (images, speech, and text).
- **Benchmark Performance:** Evaluated on **NeuralBench** (74 tasks across 99 datasets against 60 baseline models), the full-scale model ranks first overall on every single device category. Highlights include 71% character decoding accuracy from MEG typing data (up from 63% for task-specific baselines) and 82% seizure detection accuracy on unseen patients.
- **Open Release & Licensing:** Available now on Hugging Face in four encoder sizes, `xtiny` (1.6M), `tiny` (5.3M), `small` (21M), and `base` (85M), with a 308M `large` checkpoint slated to follow. Training and inference code is MIT-licensed, while model weights carry a non-commercial CC BY-NC 4.0 license and exclude clinical diagnostic use.

**Resources**

• [Interactive Demo & Blog](https://aidemos.atmeta.com/universal-brain/blog/)
• [Technical Paper (PDF](https://github.com/facebookresearch/universal-brain/blob/main/paper/universal_brain_model.pdf))
• [GitHub Repository](https://github.com/facebookresearch/universal-brain)
• [Hugging Face Weights](https://huggingface.co/facebook/universal-brain-base)
• [NeuralBench Repository](https://github.com/facebookresearch/neuroai/tree/main/neuralbench-repo)
