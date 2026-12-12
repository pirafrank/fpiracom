---
layout: post
title: "Post-Quantum Cryptography just became a today problem: A practical guide for engineers"
subtitle: "Making sense of frontier AI disclosures, the December 2026 NSA/CISA advisories, Chrome's P-256 deadline, and what to change right now across APIs, runtimes, BoringSSL, LibreSSL, Tailscale, ZeroTier, SSH, and Git"
description: "A practical, no-panic guide for software engineers explaining what post-quantum cryptography is, what the December 2026 advisories actually mean, minimum PQC versions for JS/TS, Java, Python, Go, Rust, BoringSSL, LibreSSL, and OpenSSH, and how to harden TLS, gateways, JWTs, Tailscale/ZeroTier, SSH, and Git today."
date: 2026-12-09
categories: ["How-tos"]
tags: ["Security", "Cryptography", "PQC", "TLS", "SSH", "Git", "Rust", "Go", "Java", "Python", "TypeScript", "BoringSSL", "LibreSSL", "Tailscale", "ZeroTier", "DevOps"]
seoimage: "https://media.fpira.com/2026/12/cbEjDIcL6eY9eKuA-seo.jpg"
math: false
katex: false
faq:
  - q: "Are NIST's ML-KEM and ML-DSA post-quantum algorithms still safe after November 2026?"
    a: "Yes. IBM Research clarified that Anthropic's November 30, 2026 cryptanalysis is theoretical and still requires a cryptographically relevant quantum computer; migrating to ML-KEM and ML-DSA remains the recommended path."
  - q: "What minimum OpenSSH version supports post-quantum key exchange?"
    a: "OpenSSH 9.9+ enables sntrup761x25519-sha512 by default and OpenSSH 10.0+ defaults to mlkem768x25519-sha256."
---

{% include image.html
url="/static/postimages/3030/seo.jpg"
desc="Classical P-256/X25519 vs. Hybrid Post-Quantum X25519 + ML-KEM protecting APIs, SSH, and Git"
alt="Comparison diagram showing classical P-256 and X25519 cryptography transitioning to hybrid post-quantum X25519 plus ML-KEM protecting APIs, SSH, and Git"
%}

Between late November and early December 2026, a fast sequence of announcements turned post-quantum cryptography (PQC) from a 2030 compliance item into an active engineering task with hard browser deadlines arriving in months.

Responding well does not require a PhD in lattice math. It requires a clear mental model of what PQC protects, a clean separation of the news stories that got conflated in the headlines, and a concrete plan to harden your stack without breaking production or leaking keys during rotation.

## What post-quantum cryptography actually is (without the PhD)

Internet security today rests on a simple bet: certain mathematical problems, such as factoring massive numbers in RSA or solving discrete logarithms on elliptic curves, are too hard for classical computers to solve in a human lifetime.

Quantum computers break that bet by making those specific problems exponentially faster to solve. At the same time, frontier AI is speeding up how quickly researchers, and eventually adversaries, can discover and exploit weaknesses in classical math.

**Post-quantum cryptography (PQC)** is a family of encryption and signature algorithms designed to run on ordinary hardware while remaining secure against both classical and quantum attacks. Instead of factoring or elliptic curves, NIST's primary PQC standards, **ML-KEM** for key exchange and **ML-DSA** for digital signatures, rely on lattice-based math, a different class of problems that current quantum algorithms do not break efficiently.

This matters well before a large-scale quantum computer exists for two reasons. First, adversaries can record encrypted traffic today, store it, and decrypt it years later when attacks mature ("harvest now, decrypt later"). If your data must stay confidential for years rather than hours, you already have a post-quantum problem. Second, cryptography is buried inside load balancers, container base images, mobile clients, hardware tokens, and CA chains. Migrating it takes years, not weekends, and the window closes well before attacks become widespread.

For a plain-English overview of the concepts, see ZeroTier's [*Post-Quantum Cryptography Explained*](https://www.zerotier.com/blog/post-quantum-cryptography-explained/). If you want to go deeper into the lattice math behind **ML-KEM** (Kyber), **ML-DSA** (Dilithium), **FrodoKEM**, and **FN-DSA** (Falcon), Alfred Menezes, Distinguished Professor Emeritus at the University of Waterloo, maintains [*A Gentle Introduction to Lattice-Based Cryptography*](https://eprint.iacr.org/2026/1098) on the IACR Cryptology ePrint Archive.

## Separating the December 2026 headlines

Much of the confusion in early December came from mixing up two separate events that landed within 48 hours of each other.

On **November 30, 2026**, Anthropic published theoretical cryptanalysis exploring a novel approach to attacking the mathematical foundations of **ML-KEM** and **ML-DSA**. [IBM Research](https://research.ibm.com/blog/anthropic-pqc-security), whose cryptographers helped design those NIST standards, clarified what the paper actually shows: it is an interesting theoretical result, but it still requires a cryptographically relevant quantum computer that does not exist and demands far more resources than attacks already known. **ML-KEM and ML-DSA remain safe, and the recommendation to migrate to them has not changed.**

Separately, between **December 1 and December 6, 2026**, U.S. frontier AI labs privately disclosed discoveries to the U.S. government affecting the security of *classical* cryptography currently in use. That disclosure triggered a series of public responses:

* The NSA published [*Immediate Actions to Push Toward Post-Quantum*](https://media.defense.gov/2026/Dec/01/2004039413/-1/-1/0/CSA_Immediate_Actions_Push_Toward_PQC.PDF), advising National Security Systems owners and vendors to inventory cryptography across TLS, SSH, PKI, and code signing, move to TLS 1.3, stand up post-quantum roots of trust, and write CNSA 2.0 into acquisitions.
* CISA, the NSA, and the Office of the National Cyber Director (ONCD) released a [joint statement](https://www.cisa.gov/news-events/news/joint-statement-recent-advances-cryptographic-and-cybersecurity-capabilities) building on Executive Order 14412, noting that while these advances *"do not present an immediate and widespread threat,"* industry and government must expeditiously upgrade digital infrastructure.
* Major cloud and AI providers (Amazon, Anthropic, Apple, Cloudflare, Google, Meta, Microsoft, OpenAI, and Oracle) jointly endorsed accelerating the transition to NIST PQC standards *"as soon as possible,"* with Cloudflare announcing [Project Quantum Leap](https://blog.cloudflare.com/project-quantum-leap/) to pull its fully post-quantum operations target forward from 2029 to the **end of 2027**.
* On **December 5, 2026**, Anthropic and OpenAI published a [joint statement on cryptography](https://www.anthropic.com/news/joint-statement-cryptography) confirming the backstory publicly. While testing unreleased models, both labs independently surfaced underlying mathematical weaknesses in classical cryptography that protects the internet. Four details from their statement stand out: the weaknesses live in the underlying math and have always existed (the models surfaced them rather than inventing a quantum attack); **NIST's post-quantum standards are unaffected** because they rely on different math; both labs pulled their internal PQC migration forward to the **first half of 2027**; and although neither lab is publishing its methods and both tightened model safeguards, they noted that U.S. labs are not the only ones running this research, so pausing locally will not keep the math hidden indefinitely.
* On **December 6, 2026**, [Reuters reported](https://www.reuters.com/world/us-nsa-weighing-restrictions-ai-powered-cryptography-work-2026-12-06/) that the NSA is weighing formal restrictions and tighter oversight on AI-powered cryptography work at private AI labs, including security clearances for researchers, advance ("first look") review of discoveries, and limits on commercial probing of encryption, after prompting major labs to pause or scale back parts of that research.

Q-Day was always framed as a distant quantum-hardware timeline. Frontier AI turned it into an inventory and migration problem for this quarter.

### Reading between the lines: why P-256 is first on the chopping block

Neither the government advisories nor the AI labs named the affected classical algorithms publicly. Cryptography engineer Filippo Valsorda [analyzed the NSA's checklist](https://words.filippo.io/nsa-advisory/) and pointed out a telling pattern: the NSA flags algorithms outside **CNSA 2.0** and **CNSA 1.0**, specifically calling out elliptic curves other than P-384 or P-521 (which singles out **P-256**) and **EdDSA** (**Ed25519**), while explicitly treating **RSA-3072+** and **P-384** as acceptable interim stopgaps.

Mathematician [John D. Cook](https://www.johndcook.com/blog/2026/12/05/dlp-attack/) summarized the more specific, still unconfirmed speculation circulating in the cryptography community: a rumored algorithmic improvement on the elliptic-curve Discrete Logarithm Problem (DLP) that would drop an *N*-bit curve's security from *N*/2 bits to roughly *N*/3 bits, while leaving RSA untouched. If that rumor holds, a 256-bit curve (P-256, X25519, Ed25519) falls from 128 bits of security to roughly **85 bits**, whereas P-384 stays near **128 bits** and RSA-3072+ is unaffected. Cook also adds a useful reality check: 85 bits is not an overnight break, and an attack at that level would still demand enormous energy and roughly tens of millions to a billion dollars in compute. That explains how agencies and AI labs can call the risk "not an immediate widespread threat" while still pushing the industry off 256-bit curves in 2027.

Two days later, browser and CA ecosystems made that signal concrete for the web:

* [**Google Chrome**](https://blog.google/security/keeping-https-connections-safe-in-chrome/) announced that as of **March 15, 2027**, it will stop trusting Certification Authority (CA) keys using **ECDSA P-256 (`secp256r1`)**. Websites whose TLS certificates chain to a P-256 CA will trigger a full-page browser warning unless replaced before that date.
* [**Mozilla Firefox**](https://blog.mozilla.org/security/2026/12/03/accelerating-our-post-quantum-transition/) announced it will prefer **P-384** ahead of X25519 and P-256 whenever hybrid key exchange is unavailable (keeping `X25519MLKEM768` first), without setting a P-256 CA distrust date yet.
* [**Let's Encrypt**](https://letsencrypt.org/2026/12/03/crypto-algorithms.html) confirmed its ECDSA roots and intermediates already use **384-bit keys**, so Let's Encrypt users are not broken by Chrome's March 2027 P-256 CA cutoff, and now recommends that ACME clients default to **ECDSA P-384** or **RSA-3072** for new leaf certificates.

For day-to-day engineering decisions, four rules fall directly out of this:

* Symmetric encryption and hashing are fine. `AES-256-GCM`, `ChaCha20-Poly1305`, `SHA-256/384/512`, and `SHA-3` are not affected, so your AES-256 database encryption at rest remains solid.
* 256-bit elliptic curves (P-256, X25519, Ed25519) should no longer be your sole line of defense where better options exist.
* RSA-3072+ and ECDSA P-384 are practical interim stopgaps for certificates, JWTs, SSH, and signing while PQC signatures roll out.
* ML-KEM (key exchange) and ML-DSA (signatures) are the destination.

## A quick cheat sheet: CNSA 2.0 vs. CNSA 1.0 vs. hybrids

| Category | Role | Target (PQC / CNSA 2.0) | Practical Today (Hybrid / Stopgap) | Avoid Leaving as Sole Option |
| :--- | :--- | :--- | :--- | :--- |
| **Key Exchange** | Protects traffic in transit (TLS, SSH, VPN) | **ML-KEM-1024** (FIPS 203) | RFC 10024 hybrids (`X25519MLKEM768` for widest support, or `SecP384r1MLKEM1024`) | Pure `X25519`, `P-256`, legacy DH |
| **Digital Signatures** | Proves identity (Certs, SSH auth, Git, JWTs) | **ML-DSA-87** (FIPS 204), Merkle Tree Certs (web) | OpenSSH `ssh-mldsa44-ed25519` (10.6+) and `ssh-mldsa87-p384` (upstream commit `fc6f2653`); CNSA 1.0 stopgaps (`RSA-3072+`, `ECDSA P-384`, `ES384` JWTs) | `DSA`, `RSA-1024`, sole `P-256` / `ES256` / `Ed25519` where avoidable |
| **Symmetric / Hash** | Data at rest, bulk TLS, integrity | **AES-256**, **SHA-384 / SHA-512**, **SHA-3** | Same (already quantum-resistant) | `MD5`, `SHA-1`, `3DES` |

A hybrid key exchange group such as `X25519MLKEM768` combines a classical exchange (`X25519`) with a post-quantum one (`ML-KEM-768`). As long as *either* half remains unbroken, the session stays confidential. Hybrids hedge against an undiscovered mathematical flaw in a new lattice algorithm, and they also hedge against standardization and institutional risk, a concern cryptographers like [Daniel J. Bernstein](https://blog.cr.yp.to/20220805-nsa.html) have raised based on the historical record of NSA involvement in NIST standards.

## Assess your own app first: not everything has the same risk

Before touching a single config file, follow Step 1 of the NSA advisory: inventory where your system uses cryptography and rank each surface by blast radius.

1. Start with data longevity. Public APIs are lower urgency than endpoints carrying healthcare records, financial data, session cookies, or proprietary AI prompts that must stay confidential for years.
2. Audit long-lived trust anchors next: TLS CA chains (especially ahead of Chrome's March 15, 2027 deadline), root and intermediate CAs, code-signing keys, container image signing, SSH keys with production access, and CI/CD JWT or OIDC signing keys. For container and artifact signing, ML-DSA support in Sigstore and Cosign is still early and experimental; for now, pin container images by digest and prefer short-lived OIDC keyless signing flows, or P-384 / RSA-3072+ keys where static keys are required.
3. Map your crypto boundaries. Separate where external infrastructure terminates TLS (Cloudflare, AWS ALB, Kong, Envoy, NGINX) from where your own application code makes outbound HTTPS calls.
4. Update vendor and procurement requirements now. If you buy or renew SaaS, PKI, HSM, or network appliances, write CNSA 2.0 and PQC readiness into vendor evaluations and contracts, and plan for post-quantum roots of trust rather than waiting for renewal cycles.

### From inventory to crypto-agility

Inventory is only the first phase. As the Linux Foundation's [Post-Quantum Cryptography Alliance (PQCA) migration guide](https://pqca.org/blog/2026/post-quantum-cryptography-migration-explained-and-how-pqca-helps/) frames it, a durable transition follows three sequential steps: **inventory** where RSA and elliptic-curve cryptography live, build **crypto-agility** so algorithms can be swapped through configuration rather than hard-coded paths, and then **migrate** to finalized NIST standards (ML-KEM, ML-DSA, and SLH-DSA) at the highest supported security levels. Building agility before swapping algorithms matters because hybrid modes and parameter updates will continue evolving over the next few years.

If you don't want to build discovery and testing tooling from scratch, the PQCA maintains four open-source projects and initiatives mapped directly to those stages:

* **CBOMkit** scans source code and dependencies to generate a machine-readable **Cryptographic Bill of Materials (CBOM)**, giving teams a concrete inventory of cryptographic usage.
* **Open Quantum Safe (`liboqs`)** exposes multiple post-quantum algorithms and parameter sets behind a unified C API, alongside protocol integrations such as the OQS OpenSSL provider and OQS-SSH for testing hybrid handshakes before production rollout.
* **PQ Code Package (PQCP)** provides high-assurance implementations of standardized post-quantum algorithms.
* The **PQC Readiness Tracking Working Group** tracks post-quantum support across widely used open-source projects and software stacks so you can check upstream readiness without auditing every dependency by hand.

## Sector-by-sector: what to change right now

### 1. REST APIs, websites, API gateways, and JWTs

For web apps and REST APIs, focus on three immediate tasks: enable hybrid PQC key exchange, audit your TLS certificate chain for P-256, and check your API token signing algorithms.

{% include image.html
url="/static/postimages/3030/001.jpg"
desc="TLS 1.3 hybrid PQC (X25519MLKEM768) flow across WAF, API Gateway, and Backend, highlighting ClientHello fragmentation and TLS 1.2 / FIPS traps"
alt="Architecture diagram of a TLS 1.3 hybrid post-quantum handshake passing through a WAF and API gateway to a backend service, noting ClientHello fragmentation and FIPS build gaps"
%}

Check your CA chain well before **March 15, 2027**. If any intermediate or root CA in your TLS chain uses ECDSA P-256 (`secp256r1`), Chrome will display a full-page interstitial after that date, and both Google and Let's Encrypt recommend migrating new leaf keys to **ECDSA P-384** or **RSA-3072+**. Longer term, web PQC authentication is heading toward **Merkle Tree Certificates (MTCs)**, which Chrome and CAs are targeting for early 2027.

Deprecate TLS 1.2 before expecting PQC protection. Hybrid PQC key exchange (`X25519MLKEM768`) **only exists in TLS 1.3**, so any legacy API client, internal microservice, or gateway still negotiating TLS 1.2 stays classical-only.

Test behind your actual WAF and proxies before rolling out `X25519MLKEM768` globally. Enabling it adds roughly **1.1 KB** to the TLS `ClientHello`, pushing it across multiple TCP packets. Legacy corporate firewalls, DPI appliances, and older load balancers sometimes silently drop or stall fragmented `ClientHello` handshakes.

Verify what your API gateway actually negotiates, especially on FIPS images. [Kong's PQC engineering guidance](https://konghq.com/blog/engineering/post-quantum-cryptography-pqc-in-kong-api-ai-gateway) calls out a subtle trap: hybrid PQC requires **OpenSSL 3.5+** (or BoringSSL/AWS-LC equivalents). Kong AI Gateway 2.0.0+ enables hybrid PQC by default on standard builds, *but* its FIPS build currently ships an older OpenSSL FIPS provider (`3.1.2`) that **lacks ML-KEM support entirely**. Never assume a FIPS container image is PQC-ready; test both client-to-gateway and gateway-to-upstream hops.

Audit cloud-managed services per endpoint and account for silent client fallback. Even within a single cloud provider like AWS, hybrid PQC rollout is uneven. CloudFront, Amplify, S3, DynamoDB, and SQS support hybrid key exchange by default, whereas API Gateway HTTP APIs lack a PQC option (putting CloudFront in front or using REST APIs is the standard workaround) and some endpoints, such as Aurora DSQL or regional `bedrock-runtime` endpoints, remain classical-only or are still rolling out PQC by region. On the client side, older browsers and phones silently fall back to classical key exchange, so check both cloud endpoints and client telemetry regularly.

Finally, rotate JWT and OIDC signing keys off `ES256` (which is ECDSA P-256). Until ML-DSA JOSE/COSE support lands across major Identity Providers, rotate signing keys to **`ES384`** (ECDSA P-384) or **`PS384` / `RS384`** (RSA-3072+) as a clean interim stopgap.

You can verify an endpoint's key exchange and certificate chain in seconds with OpenSSL 3.5+:

```bash
# 1. Verify hybrid PQC key exchange negotiation (requires TLS 1.3)
openssl s_client -connect api.example.com:443 -tls1_3 -groups X25519MLKEM768 </dev/null 2>/dev/null \
  | grep -E "Protocol|Cipher|Peer temp key|Negotiated TLS1.3 group"

# 2. Inspect your certificate chain for ECDSA P-256 (prime256v1 / secp256r1)
tmpdir=$(mktemp -d)
openssl s_client -connect api.example.com:443 -showcerts </dev/null 2>/dev/null \
  | awk -v d="$tmpdir" '/BEGIN CERTIFICATE/,/END CERTIFICATE/{ if(/BEGIN CERTIFICATE/){a++}; out=d"/cert"a".pem"; print >out }'
for f in "$tmpdir"/cert*.pem; do
  echo "=== $(basename "$f") ==="
  openssl x509 -in "$f" -noout -subject -issuer -text | grep -E "Subject:|Issuer:|Public Key Algorithm|ASN1 OID|Public-Key"
done
rm -rf "$tmpdir"
```

### 2. BoringSSL, LibreSSL, and downstream stacks

Alongside **OpenSSL 3.5+**, two other major OpenSSL forks determine whether your browsers, mobile apps, proxies, and CLI tools actually negotiate PQC.

[**BoringSSL**](https://pqc.tencent.com/en/products/boringssl/) (Google's OpenSSL fork) sits underneath Chrome, Android, Envoy, and many gRPC/Go ecosystems. Unlike OpenSSL, BoringSSL does not ship traditional semver releases; consumers pin Git commits or rolling `HEAD` snapshots. It added `X25519MLKEM768`, `ML-KEM-768`/`1024`, and `ML-DSA` in **August 2024** (commit `7fb4d3da5082`), and updated its default TLS group list to offer `X25519MLKEM768` first in **July 2026** commits. Because Google does not offer API stability guarantees or standalone FIPS validation for general third-party BoringSSL use, teams needing versioned releases and FIPS 140-3 validation covering ML-KEM should use **AWS-LC** (BoringSSL-derived, FIPS 140-3 Certificate #5314). Across its major downstream consumers:

* Chrome `131+` (November 2024) enables `X25519MLKEM768` by default on desktop and Android.
* Android `12+` devices receive `X25519MLKEM768` for outbound app TLS via [**Conscrypt**](https://www.ideaxecution.com/post-quantum-tls-android-conscrypt-okhttp/) Project Mainline updates (`Conscrypt 2.7.0+` supports it; `2.8.0+` defaults to it when enabled or bundled, and **OkHttp** inherits Conscrypt's group list automatically). **Android 17** adds full OS-level PQC APIs (Keystore and JCE support for ML-KEM and ML-DSA).
* [Envoy Proxy `v1.35+`](https://github.com/envoyproxy/envoy/issues/33941) supports `X25519MLKEM768` as an opt-in via `ecdh_curves`, and Envoy's `main` branch upgraded to BoringSSL `0.20260413.0` (merged FebΓÇôApr 2026) to unblock full ML-KEM and ML-DSA support.
* [gRPC](https://docs.cloud.google.com/cpp/docs/reference/help/post-quantum-cryptography) enabled `X25519MLKEM768` by default in **June 2026** (PR #42560) when built against BoringSSL or **OpenSSL `3.5.0+`** (and `libcurl >= 7.73.0` for REST transports).

**LibreSSL** (OpenBSD's OpenSSL fork) added its public ML-KEM API in **`4.2.0`** (October 2025) and shipped TLS 1.3 hybrid post-quantum key exchange improvements in [**`4.4.0` / `4.4.1`**](https://www.libressl.org/releases.html) (OctoberΓÇôNovember 2026). Watch out for the macOS trap: Apple's bundled macOS CLI binaries, including `/usr/bin/openssl` and Apple Git, remain frozen on **LibreSSL `3.3.6`** (from March 2022), which has **zero PQC support**. On macOS, verify that your CLI tools and runtimes link against OpenSSL 3.5+ (for example, via Homebrew or `conda-forge`) rather than Apple's system LibreSSL.

### 3. Application runtimes and crypto libraries (minimum supported versions)

Even when your load balancer supports PQC, your backend services make outbound HTTPS calls to databases, payment providers, and third-party APIs. Across every major language, library defaults and OS-bundled OpenSSL or LibreSSL versions are the most common silent gotcha.

{% include image.html
url="/static/postimages/3030/002.jpg"
desc="Exploded view of application runtimes (Go, Node.js, Python, Java, Rust) and their underlying PQC crypto engines (OpenSSL 3.5+, BoringSSL, AWS-LC, crypto/mlkem)"
alt="Exploded view diagram separating high-level programming language runtimes from underlying cryptographic engines like OpenSSL 3.5, BoringSSL, AWS-LC, and Go crypto/mlkem"
%}

Here is the minimum version baseline as of December 2026 to get hybrid TLS (`X25519MLKEM768`) and standardized NIST primitives (`ML-KEM` / `ML-DSA`). Cloudflare also maintains a [post-quantum cryptography support matrix](https://developers.cloudflare.com/ssl/post-quantum-cryptography/pqc-support/) tracking libraries, runtimes, and browsers:

| Ecosystem | Minimum Runtime Version (Hybrid TLS) | Minimum Crypto Library Version | Key Gotcha to Watch Out For |
| :--- | :--- | :--- | :--- |
| **Go (Golang)** | [**Go `1.24+`**](https://go.dev/doc/go1.24) (`crypto/tls` enables `X25519MLKEM768` by default, also covering Caddy & Traefik); [**Go `1.26+`**](https://github.com/golang/go/issues/78178) adds `SecP256r1MLKEM768` & `SecP384r1MLKEM1024` | **Stdlib `crypto/mlkem`** (Go `1.24+`); [**Cloudflare `circl` `v1.5.0+`**](https://github.com/cloudflare/circl/releases) (ML-KEM & ML-DSA; `v1.6.2+` adds SLH-DSA; latest `v1.6.5+`); [**`golang.org/x/crypto/ssh`**](https://pkg.go.dev/golang.org/x/crypto/ssh) (`mlkem768x25519-sha256`) | Under `GODEBUG=fips140=only`, `X25519MLKEM768` fails because X25519 is non-FIPS; use Go `1.26+` with `SecP384r1MLKEM1024`. |
| **JavaScript / TypeScript** | **Node.js `22.20.0+`** (LTS) or **`24.5.0+`** (bundles OpenSSL 3.5+); **TypeScript `5.6+`** (`5.9+` recommended) | [**`@noble/post-quantum` `0.5.0+`**](https://github.com/paulmillr/noble-post-quantum/releases) (`0.6.1+` self-audited; `0.7.0+` adds WebCrypto ML-KEM wrappers; requires Node `20.19+`, ESM-only) | Node 20 and early 22.x bundle older OpenSSL and are classical-only for outbound `fetch`/TLS. |
| **Java (JVM)** | **JDK `25.0.5+`** (JSSE enables `X25519MLKEM768` by default) | [**Bouncy Castle Java `1.87+`**](https://www.bouncycastle.org/resources/new-release-bouncy-castle-java-1-87/) (`bcprov-jdk18on` / `bctls-jdk18on`, works on Java 8+; BCJSSE prefers `X25519MLKEM768` by default) | JDK `24+` (and backports `21.0.13+` / `17.0.21+`) include ML-KEM/ML-DSA *primitives*, but do **not** automatically give you hybrid TLS. |
| **Python** | [**Python `3.14+`**](https://github.com/python/cpython/issues/132339) (full upstream OpenSSL 3.5 support), or [**`3.13+`**](https://docs.python.org/3.13/whatsnew/changelog.html) linked against **OpenSSL `3.5+`** (e.g., via `uv`, Homebrew, Debian 13, RHEL 10) | [**`pyca/cryptography` `48.0.0+`**](https://cryptography.io/en/stable/changelog/) (ML-KEM & ML-DSA primitives on OpenSSL 3.5+ wheels; requires Python 3.9+); **`49.0.0+`** for X.509 ML-DSA certs | System Python on Ubuntu 24.04 still links OpenSSL `3.0.x` (classical-only) even if `cryptography` wheels bundle 3.5+. Even when OpenSSL `3.5+` is present (e.g., AWS Lambda's Python 3.13 runtime), default OpenSSL configs may not offer ML-KEM until explicitly enabled; check both `ssl.OPENSSL_VERSION` and live negotiation. |
| **Rust** | **`rustup` `1.29.4+`** (fixes default PQ preference); **OpenSSL `3.5+`** if using `native-tls` on Linux | **`rustls` `0.23.48+`** with **`aws-lc-rs`** (or `rustls-graviola`); **`reqwest` `0.13+`** ([Rust Foundation guide](https://rustfoundation.org/media/rust-post-quantum-cryptography-and-you/)) | `ring` has **no PQC support** (deprecated in `rustls` 0.23.48), and `native-tls` on macOS has **no PQC support**. |

#### Quick verification commands for your stack

Check Go (`1.24+`, or `1.26+` for FIPS/P-384 hybrids):

```bash
go version
```

Check Node.js's bundled OpenSSL version (must be `3.5.0+`):

```bash
node -p "process.versions.openssl"
```

Check which OpenSSL Python's `ssl` module actually links against (for `urllib3`, `requests`, and `httpx`), separate from `cryptography`:

```bash
python3 -c "import ssl; print(ssl.OPENSSL_VERSION)"
```

Check your JDK version (and verify Bouncy Castle is pinned to `1.87+` if you rely on BCJSSE):

```bash
java -version
```

In Rust, find any crates still pulling in `ring` (no PQC) and verify `rustls >= 0.23.48`:

```bash
cargo tree -i ring
cargo tree -i rustls
```

### 4. Mesh VPNs and overlay networks: Tailscale and ZeroTier

Many engineering teams rely on overlay networks like **Tailscale** or **ZeroTier** to connect developer laptops, CI runners, homelabs, and production servers. Because those tunnels carry internal database traffic, admin panels, and private APIs, they are prime targets for harvest-now, decrypt-later collection.

#### If you use Tailscale

Tailscale relies on WireGuard┬«, which classically uses Curve25519. On December 3, 2026, [Tailscale shipped **v1.106**](https://tailscale.com/blog/pqc-key-exchange), introducing **hybrid post-quantum key exchange** reviewed with cryptographer Deirdre Connolly.

When two peers both run **v1.106 or later**, they automatically perform an ephemeral **ML-KEM-768** key agreement alongside standard WireGuard┬« cryptography, so an attacker must break *both* WireGuard and ML-KEM-768 to decrypt recorded traffic. The catch is that if *either* peer runs an older version, the tunnel silently falls back to the standard WireGuard handshake. Upgrade **all** nodes in your tailnet to **v1.106+**, especially exit nodes, subnet routers, Kubernetes operators, and production servers. A single unpatched jump box or subnet router downgrades every tunnel terminating on it.

#### If you use ZeroTier

ZeroTier has taken an architecture-first approach with [**ZeroTier Quantum**](https://www.zerotier.com/quantum/), a dedicated, Rust-based, end-to-end post-quantum networking platform.

Rather than bolting PQC onto a legacy protocol with negotiable cipher suites, ZeroTier Quantum uses a fixed, non-negotiated cipher suite per protocol version (eliminating downgrade attacks) with **CNSA 2.0 parameter sets** by default: **ML-KEM-1024** for key establishment, **ML-DSA-87** for cryptographic node identities, **AES-256-GCM**, and **HMAC-SHA-512**, with an optional classical **P-384** hybrid mode. Keys stay strictly on your endpoints, and the orchestrator and roots can be self-hosted or air-gapped.

If you run classic **ZeroTier One** for sensitive, regulated, or long-lived internal traffic, evaluate migrating those networks to **ZeroTier Quantum**. In the meantime, make sure sensitive traffic traversing ZeroTier One (HTTP APIs, database connections, SSH) is also protected by PQC-enabled TLS 1.3 or OpenSSH at the application layer.

### 5. SSH for server authentication

SSH has two cryptographic layers to verify: **key exchange (KEX)**, which protects the session, and **authentication keys**, which prove identity.

#### Minimum OpenSSH client and server versions for PQC key exchange

Both client and server must support a KEX algorithm to negotiate it, and **the client's preference order wins** from the overlapping list:

| KEX Algorithm | Minimum Supported (Manual Opt-in) | Offered in Default List (Not First) | Preferred First by Default | Notes |
| :--- | :--- | :--- | :--- | :--- |
| **`sntrup761x25519-sha512@openssh.com`** | **8.5** (Mar 2021) | **8.9** (Feb 2022) | **9.0** (Apr 2022) | An **8.9 server** (e.g., Ubuntu 22.04) negotiates it automatically with a **9.0+ client**; bare name `sntrup761x25519-sha512` added in **9.9**. |
| **`mlkem768x25519-sha256`** | **9.9** (Sep 2024) | **9.9** (Sep 2024) | **10.0** (Apr 2025) | NIST FIPS 203 hybrid; faster than `sntrup761`. A **9.9 server** negotiates it automatically with a **10.0+ client**. |

Keep four operational details in mind when auditing OpenSSH fleets:

* Ignore OpenSSH 8.0ΓÇô8.4; those releases only shipped an experimental predecessor (`sntrup4591761x25519-sha512@tinyssh.org`) that was removed in 8.5.
* OpenSSH **10.1** added client warnings when a session falls back to classical-only KEX, and **10.6** (October 2026) added `WarnWeakCrypto` to `sshd`.
* GitHub enabled `mlkem768x25519-sha256` and enforced a **3072-bit RSA floor** for new keys in October 2026, with final removal of legacy SHA-1 `ssh-rsa` scheduled for **January 13, 2027** (following the December 9, 2026 brownout).
* Enterprise Linux distros such as RHEL and Amazon Linux often manage `KexAlgorithms` through system crypto policies rather than upstream OpenSSH defaults, so always verify what is actually active:

```bash
# On the client: list supported PQC KEX algorithms
ssh -Q kex | grep -E "mlkem|sntrup"

# On the server: check the effective runtime KexAlgorithms policy
sudo sshd -T | grep -i kexalgorithms

# Verify what a live connection actually negotiates
ssh -vv user@your-server.example.com "exit" 2>&1 | grep -i "kex:"
```

#### Upgrading SSH authentication keys

OpenSSH is actively phasing out **Ed25519** as the default key type. On December 3, 2026, OpenSSH developer Damien Miller changed the default algorithm for `ssh-keygen` (when run without options) from **Ed25519** to **ECDSA P-384**, a change that has since been merged into Portable OpenSSH (the upstream tree shipped by Linux distributions). That is a fast reversal, given that Ed25519 only became the default in OpenSSH 9.5 in 2023. Upstream also reordered default digital signature algorithm priority so hybrid **ML-DSA-44/Ed25519** (`ssh-mldsa44-ed25519`) ranks first, followed by **ECDSA P-384**, pushing plain **Ed25519** below both. Existing Ed25519 keys continue to work, and explicit `ssh-keygen -t ed25519` still works, so nothing breaks overnight, but new default keys in the next release will move off 256-bit curves automatically.

Your practical options depend on what OpenSSH version runs on your clients and servers:

* Where both client and server run **OpenSSH 10.6+** (October 2026), use the hybrid post-quantum signature algorithm **`ssh-mldsa44-ed25519`** (10.6p2 also supports it for SSH CAs). If you tested experimental PQ keys in OpenSSH 10.4 or 10.5, regenerate and remove them.
* Watch for **`ssh-mldsa87-p384`** in upcoming releases. In December 2026, OpenSSH landed [commit `fc6f2653`](https://github.com/openssh/openssh-portable/commit/fc6f265302adcbf88c5b4273e9cc9f4e5f81ab94) adding opt-in support for composite **ML-DSA-87 / ECDSA P-384** keys and certificates (`ssh-mldsa87-p384` and `ssh-mldsa87-p384-cert`, following `draft-ietf-sshm-composite-sigs`) across `ssh-keygen`, `ssh-add`, `ssh-agent`, `ssh-keyscan`, client, and `sshd`. Both the ML-DSA-87 and P-384 signatures must verify. Because it aligns directly with CNSA 2.0 (**ML-DSA-87**) and CNSA 1.0 (**P-384**) without relying on 256-bit Ed25519, it will be the cleaner long-term hybrid once it ships in a tagged release.
* On older Linux distros or managed bastions where OpenSSH 10.6 is not available yet, generate an **ECDSA P-384** or **RSA 4096-bit** key to align with CNSA 1.0 interim guidance:

```bash
# OpenSSH 10.6+ hybrid post-quantum key (preferred where supported)
ssh-keygen -t mldsa44-ed25519 -f ~/.ssh/id_mldsa_prod -C "fpira-prod-2026"

# Interim CNSA 1.0 stopgap for older OpenSSH servers (ECDSA P-384 or RSA 4096)
ssh-keygen -t ecdsa -b 384 -f ~/.ssh/id_ecdsa384_prod -C "fpira-prod-2026"
# or:
ssh-keygen -t rsa -b 4096 -f ~/.ssh/id_rsa4096_prod -C "fpira-prod-2026"
```

Pin the new key per host in `~/.ssh/config` with `IdentitiesOnly yes` so your SSH agent does not blindly offer legacy keys first:

```text
Host prod-bastion
    HostName bastion.example.com
    User deploy
    IdentityFile ~/.ssh/id_ecdsa384_prod
    IdentitiesOnly yes
```

### 6. Git commit signing

Most developers sign Git commits with an `ed25519` SSH key or a GPG key. While Git and OpenSSH are moving quickly, major Git forges and CI verifiers do not yet universally validate `ssh-mldsa44-ed25519` or pure ML-DSA GPG signatures for "Verified" badges.

The pragmatic move today is to generate a **dedicated signing key** (separate from your server login key) using an interim CNSA 1.0 key type supported by your forge, such as **RSA-4096** or **ECDSA P-384**, and keep historical commits verifiable when rotating (see Step 4 of the rotation sequence below):

```bash
ssh-keygen -t rsa -b 4096 -f ~/.ssh/id_git_sign_2026 -C "git-sign-2026"

git config --global gpg.format ssh
git config --global user.signingkey ~/.ssh/id_git_sign_2026.pub
git config --global commit.gpgsign true
git config --global tag.gpgsign true
```

> Watch out for [four real-world Git and SSH migration traps on macOS and Ubuntu](https://nordlenord.github.io/my-shared-notes/?id=f86ed9e6f4ac17225617717a5a14255f):
>
> * Apple Git is stuck on **LibreSSL `3.3.6`**. Even on macOS 27.2.1, Apple Git (`2.54.0`) cannot negotiate `X25519MLKEM768` over HTTPS. Switch to a Git build linked against OpenSSL 3.5+ (such as `conda-forge`'s Git `2.56.1` with OpenSSL `3.6.5`).
> * Ubuntu 26.10 still lags on **OpenSSH `10.5p1`**, which only supports the older experimental PQ signature format. Enabling final `ssh-mldsa44-ed25519` host and user auth requires installing OpenSSH `10.6p2` on both client and server.
> * Background services ignore your shell `PATH`. Sync daemons, IDEs, and launch agents often keep calling Apple Git or `/usr/bin/ssh` even after you upgrade your terminal binaries, so configure their executable paths explicitly.
> * Putting `ssh-mldsa44-ed25519` in your shared `~/.ssh/config` causes Apple's older `/usr/bin/ssh` to fail parsing and abort connections to unrelated hosts. Isolate PQC host entries into a dedicated config file and invoke OpenSSH `10.6p2` through a wrapper.

## How to rotate keys without exposing them (or locking yourself out)

During a rushed cryptographic migration, human mistakes during key rotation cause more real outages and leaks than quantum computers: pasting a private key into a chat, syncing `~/.ssh` to an unencrypted cloud folder, or revoking an old key before the new one works.

{% include image.html
url="/static/postimages/3030/003.jpg"
desc="Zero-downtime SSH and Git key rotation pipeline: Generate Locally, Dual-Key Overlap & Test, Timestamp valid-before/valid-after, and Revoke Old Key"
alt="Four-stage horizontal pipeline diagram for safe SSH and Git key rotation using a dual-key overlap window and timestamped allowed_signers"
%}

Follow this sequence every time you rotate SSH or signing keys:

1. Generate keys locally, never on a shared build server or remote host. Always set a strong passphrase (or use a hardware token where supported), and never move private keys via Slack, email, notes apps, or unencrypted cloud sync.
2. Lock down filesystem permissions immediately: private keys must be `chmod 600 ~/.ssh/id_*`, and `~/.ssh` itself must be `chmod 700 ~/.ssh`.
3. Use a dual-key overlap window (add the new key before removing the old one). Append the new `.pub` key to `~/.ssh/authorized_keys` on the server (or via Ansible/Terraform), then open a **brand-new terminal window** and test logging in explicitly with the new key while keeping your existing session open as a lifeline:

   ```bash
   ssh -o IdentitiesOnly=yes -i ~/.ssh/id_ecdsa384_prod user@server
   ```

   Only *after* the new login succeeds, remove the old public key from `authorized_keys`.
4. Timestamp your Git `allowed_signers` file instead of deleting old public keys. Deleting your old public key invalidates historical commit verification. Instead, bound the old key with `valid-before` and the new key with `valid-after` (UTC `YYYYMMDDHHMMSS` format):

   ```text
   you@example.com namespaces="git",valid-before="20261206000000" ssh-ed25519 AAAAC3Nza...old-key...
   you@example.com namespaces="git",valid-after="20261205000000" ssh-rsa AAAAB3Nza...new-key...
   ```

   Historical commits stay verifiable, while any *new* signature forged with the retired key after the cutoff date is rejected.
5. Audit automation and CI/CD before revoking. Check deploy keys, GitHub Actions secrets, Terraform state access, and cron jobs. Rotate them one by one, verify green runs, and only then revoke and securely delete the retired private key from disk.

## What to do this week (a realistic checklist)

1. Check your TLS certificate chains for ECDSA P-256 CAs well ahead of Chrome's **March 15, 2027** cutoff, and switch ACME leaf cert defaults to P-384 or RSA-3072+.
2. Retire TLS 1.2 and verify hybrid PQC (`X25519MLKEM768`) on your edge, CDN, and API gateways (Kong, Envoy, NGINX, ALB), testing behind your actual WAF and middleboxes for `ClientHello` fragmentation and checking whether FIPS builds silently block OpenSSL 3.5+.
3. Rotate API JWT signing keys from `ES256` to `ES384` (or `PS384`/`RS384`) as an interim stopgap.
4. Upgrade your overlay networks: roll out **Tailscale v1.106+** across every node, or evaluate **ZeroTier Quantum** for sensitive ZeroTier networks.
5. Upgrade runtimes and crypto libraries to the minimum PQC floors: Go `1.24+` (`1.26+` for FIPS), Node `22.20+` / `24.5+`, JDK `25.0.5+` (or Bouncy Castle `1.87+`), Python `3.14+` with `cryptography 48.0+`, and `rustls 0.23.48+` with `aws-lc-rs`.
6. Verify OpenSSH KEX (`9.9+` / `10.0+` for `mlkem768x25519-sha256`) and rotate SSH and Git keys cleanly using OpenSSH 10.6's `ssh-mldsa44-ed25519` where supported, or RSA-4096 / ECDSA P-384 as an interim stopgap.

You do not need to replace every cryptographic primitive in your stack this week, and rushing rotations without overlap windows or live handshake checks creates more risk than it removes. Start with your inventory, clear Chrome's March 2027 P-256 CA deadline, enable hybrid TLS 1.3 and OpenSSH KEX where your stack already supports them, and move the rest deliberately as upstream packages catch up.

Thanks for reading.

## References & sources

* NSA Cybersecurity Advisory (Dec 2, 2026), [*Immediate Actions to Push Toward Post-Quantum (CNSA 2.0 and CNSA 1.0 Algorithms)*](https://media.defense.gov/2026/Dec/01/2004039413/-1/-1/0/CSA_Immediate_Actions_Push_Toward_PQC.PDF)
* Filippo Valsorda, [*What to Make of the NSA Advisory*](https://words.filippo.io/nsa-advisory/)
* IBM Research, [*Anthropic's PQC Security Research Explained*](https://research.ibm.com/blog/anthropic-pqc-security)
* Cloudflare (Dec 3, 2026), [*Project Quantum Leap*](https://blog.cloudflare.com/project-quantum-leap/)
* Rust Foundation, [*Rust, Post-Quantum Cryptography, and You*](https://rustfoundation.org/media/rust-post-quantum-cryptography-and-you/)
* Kong Engineering, [*Post-Quantum Cryptography (PQC) in Kong API & AI Gateway*](https://konghq.com/blog/engineering/post-quantum-cryptography-pqc-in-kong-api-ai-gateway)
* CISA, NSA & ONCD (Dec 2, 2026), [*Joint Statement on Recent Advances in Cryptographic and Cybersecurity Capabilities*](https://www.cisa.gov/news-events/news/joint-statement-recent-advances-cryptographic-and-cybersecurity-capabilities)
* Tailscale (Dec 3, 2026), [*Post-Quantum Key Exchange in Tailscale v1.106*](https://tailscale.com/blog/pqc-key-exchange)
* ZeroTier Blog, [*Post-Quantum Cryptography Explained (Without the PhD)*](https://www.zerotier.com/blog/post-quantum-cryptography-explained/)
* ZeroTier, [*ZeroTier Quantum Platform Overview*](https://www.zerotier.com/quantum/)
* Google Chrome Security Team (Dec 3, 2026), [*Keeping HTTPS Connections Safe in Chrome*](https://blog.google/security/keeping-https-connections-safe-in-chrome/)
* Mozilla Security Blog (Dec 3, 2026), [*Accelerating our post-quantum transition*](https://blog.mozilla.org/security/2026/12/03/accelerating-our-post-quantum-transition/)
* Let's Encrypt (Dec 3, 2026), [*Cryptographic Algorithm Plans and Recommendations*](https://letsencrypt.org/2026/12/03/crypto-algorithms.html)
* Cloudflare Docs, [*Post-Quantum Cryptography Support*](https://developers.cloudflare.com/ssl/post-quantum-cryptography/pqc-support/)
* Paul Miller (`@noble/post-quantum`), [*noble-post-quantum Releases & Documentation*](https://github.com/paulmillr/noble-post-quantum/releases)
* Bouncy Castle (Nov 11, 2026), [*New Release: Bouncy Castle Java 1.87*](https://www.bouncycastle.org/resources/new-release-bouncy-castle-java-1-87/)
* CPython Issue #132339, [*Add OpenSSL 3.5 Support to CPython Infrastructure*](https://github.com/python/cpython/issues/132339)
* Python 3.13 Changelog, [*OpenSSL 3.5 Installer Updates*](https://docs.python.org/3.13/whatsnew/changelog.html)
* pyca/cryptography, [*Changelog (48.0.0+ ML-KEM/ML-DSA & OpenSSL 3.5 Support)*](https://cryptography.io/en/stable/changelog/)
* Tencent PQC InfoHub, [*BoringSSL Post-Quantum Support*](https://pqc.tencent.com/en/products/boringssl/)
* Ideaxecution (Dec 4, 2026), [*Post-quantum TLS on Android: Conscrypt and OkHttp*](https://www.ideaxecution.com/post-quantum-tls-android-conscrypt-okhttp/)
* Envoy Proxy GitHub Issue #33941, [*X25519MLKEM768 & BoringSSL PQC Support*](https://github.com/envoyproxy/envoy/issues/33941)
* Google Cloud C++ Docs (Oct 7, 2026), [*Post-Quantum Cryptography (PQC) in gRPC and REST*](https://docs.cloud.google.com/cpp/docs/reference/help/post-quantum-cryptography)
* Go 1.24 Release Notes, [*`crypto/mlkem` and `X25519MLKEM768` in `crypto/tls`*](https://go.dev/doc/go1.24)
* Go GitHub Issue #78178, [*`X25519MLKEM768` and `SecP384r1MLKEM1024` in `GODEBUG=fips140=only`*](https://github.com/golang/go/issues/78178)
* Cloudflare CIRCL, [*Releases (ML-KEM, ML-DSA, SLH-DSA in Go)*](https://github.com/cloudflare/circl/releases)
* Go Packages (`golang.org/x/crypto/ssh`), [*`KeyExchangeMLKEM768X25519`*](https://pkg.go.dev/golang.org/x/crypto/ssh)
* Daniel J. Bernstein (Aug 5, 2022), [*NSA, NIST, and post-quantum cryptography*](https://blog.cr.yp.to/20220805-nsa.html)
* Nordlenord Shared Notes (Dec 5, 2026), [*What Broke When I Enabled PQC for Git and SSH*](https://nordlenord.github.io/my-shared-notes/?id=f86ed9e6f4ac17225617717a5a14255f)
* LibreSSL (OctΓÇôNov 2026), [*LibreSSL 4.4.0 / 4.4.1 Releases*](https://www.libressl.org/releases.html)
* Anthropic & OpenAI (Dec 5, 2026), [*Joint Statement on Cryptography*](https://www.anthropic.com/news/joint-statement-cryptography)
* John D. Cook (Dec 5, 2026), [*Cryptography Rumors Are Getting More Specific*](https://www.johndcook.com/blog/2026/12/05/dlp-attack/)
* OpenSSH Portable (Dec 2026), [*Add Support for Composite ML-DSA-87 / ECDSA P-384 (`fc6f2653`)*](https://github.com/openssh/openssh-portable/commit/fc6f265302adcbf88c5b4273e9cc9f4e5f81ab94)
* Reuters (Dec 6, 2026), [*US NSA Weighing Restrictions on AI-Powered Cryptography Work*](https://www.reuters.com/world/us-nsa-weighing-restrictions-ai-powered-cryptography-work-2026-12-06/)
* Post-Quantum Cryptography Alliance (Dec 7, 2026), [*Post-Quantum Cryptography Migration Explained and How PQCA Helps*](https://pqca.org/blog/2026/post-quantum-cryptography-migration-explained-and-how-pqca-helps/)
* Alfred Menezes, [*A Gentle Introduction to Lattice-Based Cryptography* (IACR ePrint 2026/1098)](https://eprint.iacr.org/2026/1098)
