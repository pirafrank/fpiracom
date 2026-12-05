---
title: "Unreal scenes can now run natively on the web (and even on mobile) via #gaussiansplatting."
date: 2025-11-18 00:00:00 +0100
---

Unreal scenes can now run natively on the web (and even on mobile) via #gaussiansplatting.
[...] The full scene weighs in at just 11 MB, thanks to SOGv2. With the upcoming LOD system from PlayCanvas (which we’re about to integrate), these scenes could soon rival pixel streaming in fidelity and performance.

<https://www.linkedin.com/posts/thomas-richter-trummer-72939014_gaussiansplatting-ugcPost-7392273246663905280-D19m?utm_source=share&utm_medium=member_ios&rcm=ACoAAAs8XocBJPtxyqv7ddC5MGjOElOSxUbeG8E>
#gaussiansplatting | Thomas Richter-Trummer | 30 comentarios
Interesting: Unreal scenes can now run natively on the web (and even on mobile) via #gaussiansplatting.
I hooked up the amazing Quixel “Derelict Corridor” scan from Moshpit with the collision and ...

Using Gaussian Splatting, SOG, and LOD in Native Quest 3 Apps: it’s possible to use Gaussian Splatting, SOG compression, and LOD systems in a native Unity app for Meta Quest 3, though there are significant caveats and trade-offs compared to the web-based approaches mentioned in the original article.
Gaussian Splatting rendering works on Quest 3 as a native Unity application. The open-source `UnityGaussianSplatting` project specifically mentions Quest 3 compatibility, and a university thesis documented successful implementation on both Quest Pro and Quest 3 with the Meta XR SDK.

<https://github.com/aras-p/UnityGaussianSplatting>
<https://radiancefields.com/gaussian-splatting-unity-plugin-gets-vr-support>
<https://thesis.unipd.it/retrieve/d9b4c987-bfac-410b-a37a-6525455e4fe8/Rahimzadeh_Sina.pdf>

The primary approach uses Unity’s Visual Effect Graph to render Gaussian splats as particles, which enables rendering of over one million splats in real-time on Quest hardware. This method has been stress-tested and stabilizes around 90 FPS with proper optimization tuning on Quest Pro, maintaining frame times below 11 milliseconds.
Alternatively, some implementations use custom C# shaders combined with GPU compute for more direct control, though this requires more manual optimization work.
Hardware Requirements and Graphics API Constraints
The critical limitation: Gaussian Splatting on native Quest 3 requires Vulkan graphics API, not OpenGL ES. Quest 3 supports Vulkan natively, so this isn’t a blocker, but it’s important to understand that the rendering pipeline differs from standard mobile VR development.
