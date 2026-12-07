# Shepard's Comb

A dual-mode **Shepard-Wrapped Barberpole Phaser & Pitch-Stable Spectral Flanger** built in [Cmajor](https://cmajor.dev/).

Derived from the architecture behind my **PrismaRing** patch, **Shepard's Comb** pairs a real-time 64-stage Shepard-wrapped all-pass filter bank with a 2048-point STFT phase-coherent spectral comb engine—complete with bidirectional sweep rates, stereo phase offsetting, and an interactive log-frequency response analyzer. Generated with **Gemini 4 Hydrogen**.

## Features

* **Dual Barberpole Engines:** Switch clicklessly between **Shepard Phaser** (up to 64 cascaded Shepard-wrapped 2nd-order all-pass stages with soft-clipped feedback and a 640 Hz spectral tilt filter) and **Spectral Flanger** (2048-point STFT complex comb filtering with continuous linear-to-logarithmic tooth morphing).
* **9-Parameter Modulation & Tone Deck:** Shape the sweep and spectrum using **Cutoff** (`20 Hz–20 kHz`), **Width** (`0.5–10 octaves`), **Teeth** (stage count / comb density), **Rate** (`-4 Hz` to `+4 Hz` rising/falling/frozen), **Res** (bipolar feedback), **Tilt**, **Morph** (APF Q / linear-to-log comb spacing), **Stereo** (`±180°` channel phase offset), and **Mix**, plus a quick power/bypass toggle.
* **Interactive Frequency Response Display:** Real-time dual-channel magnitude curve plot (`dB` vs. log frequency) with direct click-and-drag control over **Cutoff** (horizontal) and **Tilt** (vertical).

## How to Use

1. **Download Cmajor:** Install the Cmajor tools/plugin from [cmajor.dev](https://cmajor.dev/) (or the Cmajor extension in VS Code).
2. **Download the code:** Clone this repository or download and unzip the release files (keep `Shepard's Comb.cmajorpatch`, `Shepard's Comb.cmajor`, and `index.js` in the same folder).
3. **Load the patch:** Open `Shepard's Comb.cmajorpatch` in Cmajor or load it as an audio effect inside the Cmajor plugin in your host/DAW.

## Known Limitations & Notes

* **DAW latency reporting (PDC):** Although the internal delay lines and FFT processor run at a fixed 2048-sample latency, the top-level `BarberpoleFX` graph does not yet forward `[[ latency: 2048 ]]` to the host DAW.
* **Logo typography:** The rotated-`m` glyph spacing in the *Shepard's Comb* wordmark is a bit uneven and needs proper typographic refinement.
* **Cmajor wrapper format:** Shipped as a raw Cmajor patch rather than a compiled native plugin binary, so standard VST3/CLAP host integration features depend on the Cmajor wrapper (including shared UI window/drag quirks).
* The code is full of typical for AI weird terms, technobabble or general verbosity.

## Roadmap

* Forward the 2048-sample latency declaration on the main graph so DAWs automatically compensate plugin delay.
* Rework the logo wordmark and glyph spacing around the inverted `m`.
* Export and ship native **VST3** and **CLAP** builds in a future release.

## License

MIT