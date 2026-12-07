export default function createPatchView(patchConnection) {
    const BG_COLOR = "#262e21";
    const TINT_YELLOW = "#F7E88C";
    const TINT_YELLOW_DIM = "rgba(247, 232, 140, 0.45)";
    const TINT_YELLOW_FAINT = "rgba(247, 232, 140, 0.16)";
    const TINT_YELLOW_GRID = "rgba(247, 232, 140, 0.08)";
    const TINT_YELLOW_FILL = "rgba(247, 232, 140, 0.09)";
    const TINT_YELLOW_MUTED = "rgba(247, 232, 140, 0.62)";
    const TINT_RIGHT_CHANNEL = "#e5b869";
    const SERIF_FONT = '"Latin Modern Roman", "CMU Serif", "Bodoni MT", "Baskerville", "Times New Roman", Georgia, serif';

    const root = document.createElement("div");
    root.style.cssText = `
        width: 760px;
        height: 440px;
        box-sizing: border-box;
        background: ${BG_COLOR};
        color: ${TINT_YELLOW};
        font-family: ${SERIF_FONT};
        display: flex;
        flex-direction: column;
        justify-content: space-between;
        padding: 18px 22px 16px 22px;
        user-select: none;
        -webkit-user-select: none;
        overflow: hidden;
    `;

    // State model synchronized with Cmajor endpoints
    const state = {
        mode: 0,
        cutoff: 420.0,
        width: 0.75,
        teeth: 0.35,
        rate: 0.35,
        feedback: 0.65,
        tilt: -0.25,
        morph: 0.0,
        stereoPhase: 0.25,
        mix: 1.0
    };

    const defaults = {
        mode: 0,
        cutoff: 420.0,
        width: 0.75,
        teeth: 0.35,
        rate: 0.35,
        feedback: 0.65,
        tilt: -0.25,
        morph: 0.0,
        stereoPhase: 0.25,
        mix: 1.0
    };

    let bypassed = false;
    let savedMixBeforeBypass = 1.0;
    let visualPhase = 0.0;
    let lastFrameTime = performance.now();

    function fract(x) {
        return x - Math.floor(x);
    }

    function formatFreq(hz) {
        if (hz >= 10000) return `${(hz / 1000).toFixed(1)}k`;
        if (hz >= 1000) return `${(hz / 1000).toFixed(2)}k`;
        if (hz >= 100) return `${Math.round(hz)}Hz`;
        return `${hz.toFixed(1)}Hz`;
    }

    // =========================================================================
    // Header: Italic Serif "Shepard’s Co[inverted-m]b" & Flat Serif Mode Switcher
    // =========================================================================
    const header = document.createElement("div");
    header.style.cssText = `
        display: flex;
        align-items: center;
        justify-content: space-between;
        height: 30px;
        margin-bottom: 12px;
    `;

    const titleEl = document.createElement("div");
    titleEl.style.cssText = `
        font-family: ${SERIF_FONT};
        font-style: italic;
        font-weight: 400;
        font-size: 23px;
        letter-spacing: 0.3px;
        color: ${TINT_YELLOW};
        line-height: 1;
        padding-left: 4px;
        display: inline-flex;
        align-items: baseline;
    `;

    const partBefore = document.createElement("span");
    partBefore.textContent = "Shepard\u2019s Co";

    // Rotated italic serif 'm' matching the exact glyph metrics
    const invertedM = document.createElement("span");
    invertedM.textContent = "m";
    invertedM.style.cssText = `
        display: inline-block;
        transform: rotate(180deg) translateY(-1.5px);
        transform-origin: center 54%;
        margin: 0 0.5px;
    `;

    const partAfter = document.createElement("span");
    partAfter.textContent = "b";

    titleEl.appendChild(partBefore);
    titleEl.appendChild(invertedM);
    titleEl.appendChild(partAfter);

    // Flat Rectangular Serif Mode Toggle
    const modeContainer = document.createElement("div");
    modeContainer.style.cssText = `
        display: flex;
        background: transparent;
        border: 1px solid ${TINT_YELLOW_DIM};
        border-radius: 0px;
        padding: 2px;
        gap: 2px;
    `;

    const btnShepard = document.createElement("button");
    const btnSpectral = document.createElement("button");

    const modeBtnBaseStyle = `
        border: none;
        border-radius: 0px;
        padding: 4px 11px;
        font-family: ${SERIF_FONT};
        font-size: 10px;
        font-weight: 600;
        letter-spacing: 1px;
        cursor: pointer;
        transition: background 0.12s ease, color 0.12s ease;
        outline: none;
    `;

    btnShepard.textContent = "SHEPARD PHASER";
    btnSpectral.textContent = "SPECTRAL FLANGER";

    function updateModeButtons() {
        if (state.mode === 0) {
            btnShepard.style.cssText = modeBtnBaseStyle + `
                background: ${TINT_YELLOW};
                color: ${BG_COLOR};
            `;
            btnSpectral.style.cssText = modeBtnBaseStyle + `
                background: transparent;
                color: ${TINT_YELLOW_MUTED};
            `;
        } else {
            btnShepard.style.cssText = modeBtnBaseStyle + `
                background: transparent;
                color: ${TINT_YELLOW_MUTED};
            `;
            btnSpectral.style.cssText = modeBtnBaseStyle + `
                background: ${TINT_YELLOW};
                color: ${BG_COLOR};
            `;
        }
    }

    btnShepard.addEventListener("click", () => setParameter("mode", 0, true));
    btnSpectral.addEventListener("click", () => setParameter("mode", 1, true));

    modeContainer.appendChild(btnShepard);
    modeContainer.appendChild(btnSpectral);

    header.appendChild(titleEl);
    header.appendChild(modeContainer);
    root.appendChild(header);

    // =========================================================================
    // Sharp-Cornered Rectangular Visualizer Frame (#F7E88C Border)
    // =========================================================================
    const vizWrapper = document.createElement("div");
    vizWrapper.style.cssText = `
        position: relative;
        width: 100%;
        height: 244px;
        background: ${BG_COLOR};
        border: 1px solid ${TINT_YELLOW_DIM};
        border-radius: 0px;
        overflow: hidden;
        box-sizing: border-box;
    `;

    const canvas = document.createElement("canvas");
    const dpr = window.devicePixelRatio || 1;
    const canvasWidth = 716;
    const canvasHeight = 244;
    canvas.width = canvasWidth * dpr;
    canvas.height = canvasHeight * dpr;
    canvas.style.cssText = `
        width: 100%;
        height: 100%;
        display: block;
        cursor: crosshair;
    `;
    vizWrapper.appendChild(canvas);
    root.appendChild(vizWrapper);

    const ctx = canvas.getContext("2d");

    const MIN_FREQ = 20.0;
    const MAX_FREQ = 20000.0;
    const LOG_MIN = Math.log10(MIN_FREQ);
    const LOG_MAX = Math.log10(MAX_FREQ);
    const PAD_L = 42;
    const PAD_R = 16;
    const PAD_T = 24;
    const PAD_B = 22;

    const DB_MAX = 14.0;
    const DB_MIN = -36.0;

    function freqToX(freq) {
        const plotW = canvasWidth - PAD_L - PAD_R;
        const norm = (Math.log10(Math.max(MIN_FREQ, Math.min(MAX_FREQ, freq))) - LOG_MIN) / (LOG_MAX - LOG_MIN);
        return PAD_L + norm * plotW;
    }

    function xToFreq(x) {
        const plotW = canvasWidth - PAD_L - PAD_R;
        const norm = Math.max(0, Math.min(1, (x - PAD_L) / plotW));
        return Math.pow(10, LOG_MIN + norm * (LOG_MAX - LOG_MIN));
    }

    function dbToY(db) {
        const plotH = canvasHeight - PAD_T - PAD_B;
        const clamped = Math.max(DB_MIN, Math.min(DB_MAX, db));
        const norm = (DB_MAX - clamped) / (DB_MAX - DB_MIN);
        return PAD_T + norm * plotH;
    }

    let isCanvasDragging = false;
    let dragStartY = 0;
    let dragStartTilt = 0;
    let hoverPos = null;

    canvas.addEventListener("pointerdown", (e) => {
        isCanvasDragging = true;
        dragStartY = e.clientY;
        dragStartTilt = state.tilt;
        canvas.setPointerCapture(e.pointerId);

        const rect = canvas.getBoundingClientRect();
        const scaleX = canvasWidth / rect.width;
        const x = (e.clientX - rect.left) * scaleX;
        setParameter("cutoff", xToFreq(x), true);
    });

    canvas.addEventListener("pointermove", (e) => {
        const rect = canvas.getBoundingClientRect();
        const scaleX = canvasWidth / rect.width;
        const scaleY = canvasHeight / rect.height;
        const x = (e.clientX - rect.left) * scaleX;
        const y = (e.clientY - rect.top) * scaleY;
        hoverPos = { x, y };

        if (isCanvasDragging) {
            setParameter("cutoff", xToFreq(x), true);
            const sens = e.shiftKey ? 0.0025 : 0.009;
            const dy = dragStartY - e.clientY;
            let newTilt = Math.max(-1.0, Math.min(1.0, dragStartTilt + dy * sens));
            if (!e.shiftKey && Math.abs(newTilt) < 0.03) newTilt = 0.0;
            setParameter("tilt", newTilt, true);
        }
    });

    canvas.addEventListener("pointerup", (e) => {
        if (isCanvasDragging) {
            isCanvasDragging = false;
            canvas.releasePointerCapture(e.pointerId);
        }
    });

    canvas.addEventListener("pointerleave", () => {
        hoverPos = null;
    });

    // =========================================================================
    // Real-Time Analytical Barberpole Comb Curve Computation (dB vs Log Freq)
    // =========================================================================
    function computeChannelDbCurve(psiChannel, sampleRate, freqs) {
        const numPts = freqs.length;
        const dbCurve = new Float32Array(numPts);
        const g = state.feedback;
        const mix = state.mix;

        if (state.mode === 0) {
            const nStages = Math.max(4, Math.min(64, Math.floor(state.teeth * 60.0 + 4.0)));
            const invStages = 1.0 / nStages;
            const bandOctaves = 0.5 + state.width * 9.5;
            const maxFreq = 0.48 * sampleRate;

            const b0Arr = new Float64Array(nStages);
            const b1Arr = new Float64Array(nStages);
            const wArr = new Float64Array(nStages);

            for (let i = 0; i < nStages; i++) {
                const u = fract(i * invStages + psiChannel);
                const f = Math.max(20.0, Math.min(maxFreq, state.cutoff * Math.pow(2.0, bandOctaves * (u - 0.5))));
                const w = 0.5 * (1.0 - Math.cos(2.0 * Math.PI * u));
                const q = 0.707 + state.morph * 7.293 * w;
                const w0 = (2.0 * Math.PI * f) / sampleRate;
                const alpha = Math.sin(w0) / (2.0 * q);
                const invA0 = 1.0 / (1.0 + alpha);

                b0Arr[i] = (1.0 - alpha) * invA0;
                b1Arr[i] = (-2.0 * Math.cos(w0)) * invA0;
                wArr[i] = w;
            }

            const tiltGain = Math.pow(2.0, state.tilt * 1.5);
            const kPivot = Math.tan((Math.PI * 640.0) / sampleRate);
            const sqrtG = Math.sqrt(tiltGain);
            const invSqrtG = 1.0 / sqrtG;
            const invA0Tilt = 1.0 / (kPivot * invSqrtG + 1.0);
            const tB0 = (kPivot * sqrtG + 1.0) * invA0Tilt;
            const tB1 = (kPivot * sqrtG - 1.0) * invA0Tilt;
            const tA1 = (kPivot * invSqrtG - 1.0) * invA0Tilt;

            const invMixDen = 1.0 / (1.0 + mix);

            for (let m = 0; m < numPts; m++) {
                const f = freqs[m];
                const w = (2.0 * Math.PI * f) / sampleRate;
                const cw = Math.cos(w);
                const sw = Math.sin(w);
                const c2w = Math.cos(2.0 * w);
                const s2w = Math.sin(2.0 * w);

                let hRe = 1.0;
                let hIm = 0.0;

                for (let i = 0; i < nStages; i++) {
                    const wi = wArr[i];
                    if (wi < 1e-5) continue;

                    const b0 = b0Arr[i];
                    const b1 = b1Arr[i];

                    const numRe = b0 + b1 * cw + c2w;
                    const numIm = -(b1 * sw + s2w);
                    const denRe = 1.0 + b1 * cw + b0 * c2w;
                    const denIm = -(b1 * sw + b0 * s2w);

                    const invDenMagSq = 1.0 / (denRe * denRe + denIm * denIm + 1e-12);
                    const apfRe = (numRe * denRe + numIm * denIm) * invDenMagSq;
                    const apfIm = (numIm * denRe - numRe * denIm) * invDenMagSq;

                    const stgRe = (1.0 - wi) + wi * apfRe;
                    const stgIm = wi * apfIm;

                    const nextRe = hRe * stgRe - hIm * stgIm;
                    const nextIm = hRe * stgIm + hIm * stgRe;
                    hRe = nextRe;
                    hIm = nextIm;
                }

                const fbDenRe = 1.0 - g * hRe;
                const fbDenIm = -g * hIm;
                const invFbDen = 1.0 / (fbDenRe * fbDenRe + fbDenIm * fbDenIm + 1e-12);

                const fbRe = (hRe * fbDenRe + hIm * fbDenIm) * invFbDen;
                const fbIm = (hIm * fbDenRe - hRe * fbDenIm) * invFbDen;

                const tnRe = tB0 + tB1 * cw;
                const tnIm = -tB1 * sw;
                const tdRe = 1.0 + tA1 * cw;
                const tdIm = -tA1 * sw;
                const invTd = 1.0 / (tdRe * tdRe + tdIm * tdIm + 1e-12);
                const tiltRe = (tnRe * tdRe + tnIm * tdIm) * invTd;
                const tiltIm = (tnIm * tdRe - tnRe * tdIm) * invTd;

                const wetRe = fbRe * tiltRe - fbIm * tiltIm;
                const wetIm = fbRe * tiltIm + fbIm * tiltRe;

                const totRe = (1.0 + mix * wetRe) * invMixDen;
                const totIm = (mix * wetIm) * invMixDen;
                const mag = Math.sqrt(totRe * totRe + totIm * totIm);

                dbCurve[m] = 20.0 * Math.log10(Math.max(1e-4, mag));
            }

            return dbCurve;
        } else {
            const toothDensity = 0.5 + state.teeth * 15.5;
            const halfBandOct = 0.25 + state.width * 4.75;
            const invHalfBandOct = 1.0 / halfBandOct;
            const fullBand = state.width >= 0.995;
            const invCutoff = 1.0 / state.cutoff;

            for (let m = 0; m < numPts; m++) {
                const f = freqs[m];
                const fkClamped = f < 20.0 ? 20.0 : f;

                const octRel = Math.log2(fkClamped * invCutoff);
                const distOct = Math.abs(octRel) * invHalfBandOct;
                const bandWin = fullBand ? 1.0 : (distOct >= 1.0 ? 0.0 : 0.5 * (1.0 + Math.cos(Math.PI * distOct)));
                const effMix = mix * bandWin;

                const pLin = f * invCutoff;
                const pLog = octRel;
                const p = (1.0 - state.morph) * pLin + state.morph * pLog;

                const sNorm = Math.max(0.0, Math.min(1.0, Math.log2(fkClamped * 0.05) * 0.1));
                const resDamp = (state.tilt < 0.0)
                    ? (1.0 + 0.72 * state.tilt * sNorm)
                    : (1.0 - 0.72 * state.tilt * (1.0 - sNorm));
                const gEff = g * resDamp;
                const numGain = 1.0 - Math.abs(gEff);
                const envTilt = Math.pow(2.0, state.tilt * 2.0 * (sNorm - 0.5));

                const theta = 2.0 * Math.PI * (toothDensity * p - psiChannel);
                const denRe = 1.0 - gEff * Math.cos(theta);
                const denIm = gEff * Math.sin(theta);
                const invDenMagSq = (envTilt * numGain) / (denRe * denRe + denIm * denIm + 1e-9);

                const hRe = denRe * invDenMagSq;
                const hIm = -denIm * invDenMagSq;

                const totRe = (1.0 - effMix) + effMix * hRe;
                const totIm = effMix * hIm;
                const mag = Math.sqrt(totRe * totRe + totIm * totIm);

                dbCurve[m] = 20.0 * Math.log10(Math.max(1e-4, mag));
            }

            return dbCurve;
        }
    }

    function drawVisualizer() {
        ctx.save();
        try {
            ctx.scale(dpr, dpr);

            const plotW = canvasWidth - PAD_L - PAD_R;
            const plotH = canvasHeight - PAD_T - PAD_B;
            const zeroDbY = Math.round(dbToY(0.0)) + 0.5;

            ctx.fillStyle = BG_COLOR;
            ctx.fillRect(0, 0, canvasWidth, canvasHeight);

            ctx.globalAlpha = bypassed ? 0.32 : 1.0;

            // Subtle Bandwidth Window around Cutoff
            if (state.mode === 0 || state.width < 0.995) {
                const bandOctaves = 0.5 + state.width * 9.5;
                const fLow = Math.max(MIN_FREQ, state.cutoff * Math.pow(2.0, -0.5 * bandOctaves));
                const fHigh = Math.min(MAX_FREQ, state.cutoff * Math.pow(2.0, 0.5 * bandOctaves));
                const xLow = freqToX(fLow);
                const xHigh = freqToX(fHigh);

                ctx.fillStyle = "rgba(247, 232, 140, 0.045)";
                ctx.fillRect(xLow, PAD_T, Math.max(2, xHigh - xLow), plotH);
            }

            // Minimalist vertical frequency grid (Serif labels)
            const gridFreqs = [20, 50, 100, 200, 500, 1000, 2000, 5000, 10000, 20000];
            ctx.font = `10px ${SERIF_FONT}`;
            ctx.textAlign = "center";

            for (const f of gridFreqs) {
                const x = Math.round(freqToX(f)) + 0.5;
                ctx.beginPath();
                ctx.moveTo(x, PAD_T);
                ctx.lineTo(x, PAD_T + plotH);
                ctx.strokeStyle = TINT_YELLOW_GRID;
                ctx.lineWidth = 1;
                ctx.stroke();

                ctx.fillStyle = TINT_YELLOW_MUTED;
                const label = f >= 1000 ? `${f / 1000}k` : `${f}`;
                ctx.fillText(label, x, PAD_T + plotH + 14);
            }

            // Horizontal dB lines
            const dbTicks = [12, 0, -12, -24, -36];
            ctx.textAlign = "right";
            for (const db of dbTicks) {
                const y = Math.round(dbToY(db)) + 0.5;
                ctx.beginPath();
                ctx.moveTo(PAD_L, y);
                ctx.lineTo(PAD_L + plotW, y);
                if (db === 0) {
                    ctx.strokeStyle = "rgba(247, 232, 140, 0.28)";
                    ctx.lineWidth = 1;
                    ctx.fillStyle = TINT_YELLOW;
                } else {
                    ctx.strokeStyle = "rgba(247, 232, 140, 0.06)";
                    ctx.lineWidth = 1;
                    ctx.fillStyle = TINT_YELLOW_MUTED;
                }
                ctx.stroke();

                const label = db > 0 ? `+${db}` : `${db}`;
                ctx.fillText(label, PAD_L - 6, y + 3);
            }

            const numPts = 520;
            const freqs = new Float64Array(numPts);
            for (let m = 0; m < numPts; m++) {
                const norm = m / (numPts - 1);
                freqs[m] = Math.pow(10, LOG_MIN + norm * (LOG_MAX - LOG_MIN));
            }

            const sampleRate = 48000.0;
            const psiL = visualPhase;
            const psiR = fract(visualPhase + state.stereoPhase);
            const hasStereoOffset = Math.abs(state.stereoPhase) >= 0.004;

            const leftDb = computeChannelDbCurve(psiL, sampleRate, freqs);
            const rightDb = hasStereoOffset ? computeChannelDbCurve(psiR, sampleRate, freqs) : leftDb;

            function drawFlatMagnitudeCurve(dbArr, strokeColor, fillColor, lineWidth) {
                ctx.beginPath();
                for (let m = 0; m < numPts; m++) {
                    const x = PAD_L + (m / (numPts - 1)) * plotW;
                    const y = dbToY(dbArr[m]);
                    if (m === 0) ctx.moveTo(x, y);
                    else ctx.lineTo(x, y);
                }
                ctx.strokeStyle = strokeColor;
                ctx.lineWidth = lineWidth;
                ctx.stroke();

                if (fillColor) {
                    ctx.lineTo(PAD_L + plotW, PAD_T + plotH);
                    ctx.lineTo(PAD_L, PAD_T + plotH);
                    ctx.closePath();
                    ctx.fillStyle = fillColor;
                    ctx.fill();
                }
            }

            if (!hasStereoOffset) {
                drawFlatMagnitudeCurve(leftDb, TINT_YELLOW, TINT_YELLOW_FILL, 1.75);
            } else {
                drawFlatMagnitudeCurve(leftDb, TINT_YELLOW, "rgba(247, 232, 140, 0.07)", 1.65);
                drawFlatMagnitudeCurve(rightDb, TINT_RIGHT_CHANNEL, "rgba(229, 184, 105, 0.06)", 1.55);
            }

            // Cutoff Anchor Line
            const cutX = freqToX(state.cutoff);
            ctx.beginPath();
            ctx.moveTo(cutX, PAD_T);
            ctx.lineTo(cutX, PAD_T + plotH);
            ctx.strokeStyle = TINT_YELLOW;
            ctx.lineWidth = 1;
            ctx.setLineDash([3, 3]);
            ctx.stroke();
            ctx.setLineDash([]);

            ctx.beginPath();
            ctx.arc(cutX, PAD_T + 5, 3.8, 0, Math.PI * 2);
            ctx.fillStyle = BG_COLOR;
            ctx.fill();
            ctx.lineWidth = 1.6;
            ctx.strokeStyle = TINT_YELLOW;
            ctx.stroke();

            // Serif Telemetry Readout
            ctx.textAlign = "left";
            ctx.font = `italic 10.5px ${SERIF_FONT}`;
            const sweepDir = Math.abs(state.rate) < 0.005
                ? "Frozen"
                : (state.rate > 0 ? "Rising" : "Falling");

            if (!hasStereoOffset) {
                ctx.fillStyle = TINT_YELLOW;
                ctx.fillText(`Cut ${formatFreq(state.cutoff)}  ·  ${sweepDir}`, PAD_L + 4, 15);
            } else {
                ctx.fillStyle = TINT_YELLOW;
                ctx.fillText("L", PAD_L + 4, 15);
                ctx.fillStyle = TINT_RIGHT_CHANNEL;
                ctx.fillText(`R ${Math.round(state.stereoPhase * 360)}°`, PAD_L + 16, 15);
                ctx.fillStyle = TINT_YELLOW_MUTED;
                ctx.fillText(`·  ${formatFreq(state.cutoff)}  ·  ${sweepDir}`, PAD_L + 60, 15);
            }

            ctx.textAlign = "right";
            ctx.fillStyle = TINT_YELLOW_MUTED;
            if (state.mode === 0) {
                const stages = Math.round(state.teeth * 60 + 4);
                ctx.fillText(`${stages} stages`, PAD_L + plotW - 4, 15);
            } else {
                const dens = (0.5 + state.teeth * 15.5).toFixed(1);
                ctx.fillText(`${dens}× comb`, PAD_L + plotW - 4, 15);
            }

            if (hoverPos || isCanvasDragging) {
                const pos = hoverPos || { x: cutX, y: zeroDbY };
                const clampedX = Math.max(PAD_L, Math.min(PAD_L + plotW, pos.x));
                const clampedY = Math.max(PAD_T, Math.min(PAD_T + plotH, pos.y));
                const normX = (clampedX - PAD_L) / plotW;
                const hFreq = xToFreq(clampedX);
                const binIdx = Math.max(0, Math.min(numPts - 1, Math.round(normX * (numPts - 1))));
                const hDb = leftDb[binIdx];

                ctx.beginPath();
                ctx.moveTo(clampedX, PAD_T);
                ctx.lineTo(clampedX, PAD_T + plotH);
                ctx.strokeStyle = "rgba(247, 232, 140, 0.18)";
                ctx.lineWidth = 1;
                ctx.stroke();

                const tiltPct = Math.round(state.tilt * 100);
                const badgeText = isCanvasDragging
                    ? `Cut ${formatFreq(state.cutoff)} · Tilt ${tiltPct >= 0 ? "+" : ""}${tiltPct}%`
                    : `${formatFreq(hFreq)} · ${hDb >= 0 ? "+" : ""}${hDb.toFixed(1)} dB`;

                ctx.font = `10px ${SERIF_FONT}`;
                const textW = ctx.measureText(badgeText).width + 10;
                const bx = Math.min(PAD_L + plotW - textW - 4, Math.max(PAD_L + 4, clampedX + 8));
                const by = Math.max(PAD_T + 4, clampedY - 20);

                ctx.fillStyle = BG_COLOR;
                ctx.strokeStyle = TINT_YELLOW_DIM;
                ctx.lineWidth = 1;
                ctx.fillRect(bx, by, textW, 16);
                ctx.strokeRect(bx, by, textW, 16);

                ctx.fillStyle = TINT_YELLOW;
                ctx.textAlign = "left";
                ctx.fillText(badgeText, bx + 5, by + 11.5);
            }
        } finally {
            ctx.restore();
        }
    }

    let animFrameId = null;
    function animationLoop(now) {
        const dt = Math.min(0.1, (now - lastFrameTime) * 0.001);
        lastFrameTime = now;
        visualPhase = fract(visualPhase + dt * state.rate);
        drawVisualizer();
        animFrameId = requestAnimationFrame(animationLoop);
    }

    // =========================================================================
    // Bottom Row: Power/Bypass Button (#F7E88C) + 9 Flat Yellow-Tinted Knobs
    // =========================================================================
    const bottomRow = document.createElement("div");
    bottomRow.style.cssText = `
        display: flex;
        align-items: center;
        justify-content: space-between;
        margin-top: 14px;
        height: 112px;
        gap: 12px;
    `;

    // Bottom-Left Power / Bypass Button (#F7E88C stroke matching sketch)
    const powerBtn = document.createElement("button");
    powerBtn.title = "Bypass";
    powerBtn.style.cssText = `
        width: 52px;
        height: 52px;
        flex-shrink: 0;
        background: transparent;
        border: none;
        padding: 0;
        margin-left: 4px;
        cursor: pointer;
        display: flex;
        align-items: center;
        justify-content: center;
        outline: none;
    `;

    const powerSvg = document.createElementNS("http://www.w3.org/2000/svg", "svg");
    powerSvg.setAttribute("viewBox", "0 0 48 48");
    powerSvg.setAttribute("width", "44");
    powerSvg.setAttribute("height", "44");

    const powerArc = document.createElementNS("http://www.w3.org/2000/svg", "path");
    powerArc.setAttribute("d", "M 15.5 11.5 A 16 16 0 1 0 32.5 11.5");
    powerArc.setAttribute("fill", "none");
    powerArc.setAttribute("stroke-width", "2.6");
    powerArc.setAttribute("stroke-linecap", "round");

    const powerStem = document.createElementNS("http://www.w3.org/2000/svg", "line");
    powerStem.setAttribute("x1", "24");
    powerStem.setAttribute("y1", "6");
    powerStem.setAttribute("x2", "24");
    powerStem.setAttribute("y2", "21");
    powerStem.setAttribute("stroke-width", "2.6");
    powerStem.setAttribute("stroke-linecap", "round");

    powerSvg.appendChild(powerArc);
    powerSvg.appendChild(powerStem);
    powerBtn.appendChild(powerSvg);

    function updatePowerButton() {
        const strokeColor = bypassed ? "rgba(247, 232, 140, 0.30)" : TINT_YELLOW;
        powerArc.setAttribute("stroke", strokeColor);
        powerStem.setAttribute("stroke", strokeColor);
    }

    powerBtn.addEventListener("click", () => {
        if (!bypassed) {
            savedMixBeforeBypass = state.mix > 0.001 ? state.mix : 1.0;
            bypassed = true;
            setParameter("mix", 0.0, true);
        } else {
            bypassed = false;
            setParameter("mix", savedMixBeforeBypass, true);
        }
    });

    bottomRow.appendChild(powerBtn);

    // 9-Knob Flat Minimalist Deck (#F7E88C + Serif Typography)
    const knobsGrid = document.createElement("div");
    knobsGrid.style.cssText = `
        flex: 1;
        display: grid;
        grid-template-columns: repeat(9, 1fr);
        gap: 3px;
        height: 100%;
        align-items: center;
    `;

    const knobConfigs = [
        {
            id: "cutoff",
            label: "CUTOFF",
            min: 20.0,
            max: 20000.0,
            isLog: true,
            bipolar: false,
            detented: false,
            format: (v) => formatFreq(v)
        },
        {
            id: "width",
            label: "WIDTH",
            min: 0.0,
            max: 1.0,
            isLog: false,
            bipolar: false,
            detented: false,
            format: (v) => {
                if (state.mode === 1 && v >= 0.995) return "Full";
                return `${(0.5 + v * 9.5).toFixed(1)}o`;
            }
        },
        {
            id: "teeth",
            label: "TEETH",
            min: 0.0,
            max: 1.0,
            isLog: false,
            bipolar: false,
            detented: false,
            format: (v) => {
                if (state.mode === 0) return `${Math.round(v * 60 + 4)}`;
                return `${(0.5 + v * 15.5).toFixed(1)}×`;
            }
        },
        {
            id: "rate",
            label: "RATE",
            min: -4.0,
            max: 4.0,
            isLog: false,
            bipolar: true,
            detented: true,
            format: (v) => {
                if (Math.abs(v) < 0.005) return "0.0Hz";
                return `${v > 0 ? "+" : ""}${v.toFixed(2)}Hz`;
            }
        },
        {
            id: "feedback",
            label: "RES",
            min: -0.90,
            max: 0.90,
            isLog: false,
            bipolar: true,
            detented: true,
            format: (v) => {
                const pct = Math.round(v * 100);
                if (pct === 0) return "0%";
                return pct > 0 ? `+${pct}%` : `${pct}%`;
            }
        },
        {
            id: "tilt",
            label: "TILT",
            min: -1.0,
            max: 1.0,
            isLog: false,
            bipolar: true,
            detented: true,
            format: (v) => {
                const pct = Math.round(v * 100);
                if (pct === 0) return "0%";
                return pct > 0 ? `+${pct}%` : `${pct}%`;
            }
        },
        {
            id: "morph",
            label: "MORPH",
            min: 0.0,
            max: 1.0,
            isLog: false,
            bipolar: false,
            detented: false,
            format: (v) => {
                if (state.mode === 0) return `Q${(0.707 + v * 7.293).toFixed(1)}`;
                if (v <= 0.01) return "Lin";
                if (v >= 0.99) return "Log";
                return `${Math.round(v * 100)}%`;
            }
        },
        {
            id: "stereoPhase",
            label: "STEREO",
            min: -0.5,
            max: 0.5,
            isLog: false,
            bipolar: true,
            detented: true,
            format: (v) => {
                const deg = Math.round(v * 360);
                if (deg === 0) return "0°";
                return deg > 0 ? `+${deg}°` : `${deg}°`;
            }
        },
        {
            id: "mix",
            label: "MIX",
            min: 0.0,
            max: 1.0,
            isLog: false,
            bipolar: false,
            detented: false,
            format: (v) => `${Math.round(v * 100)}%`
        }
    ];

    const knobUpdaters = {};

    function valToNorm(cfg, val) {
        if (cfg.isLog) {
            return (Math.log10(val) - Math.log10(cfg.min)) / (Math.log10(cfg.max) - Math.log10(cfg.min));
        }
        return (val - cfg.min) / (cfg.max - cfg.min);
    }

    function normToVal(cfg, norm) {
        const clamped = Math.max(0, Math.min(1, norm));
        if (cfg.isLog) {
            return Math.pow(10, Math.log10(cfg.min) + clamped * (Math.log10(cfg.max) - Math.log10(cfg.min)));
        }
        return cfg.min + clamped * (cfg.max - cfg.min);
    }

    for (const cfg of knobConfigs) {
        const cell = document.createElement("div");
        cell.style.cssText = `
            display: flex;
            flex-direction: column;
            align-items: center;
            justify-content: space-between;
            height: 92px;
        `;

        const labelEl = document.createElement("div");
        labelEl.textContent = cfg.label;
        labelEl.style.cssText = `
            font-family: ${SERIF_FONT};
            font-size: 9px;
            font-weight: 600;
            letter-spacing: 0.9px;
            color: ${TINT_YELLOW_MUTED};
        `;

        const knobCanvas = document.createElement("canvas");
        const kSize = 46;
        knobCanvas.width = kSize * dpr;
        knobCanvas.height = kSize * dpr;
        knobCanvas.style.cssText = `
            width: ${kSize}px;
            height: ${kSize}px;
            cursor: ns-resize;
        `;
        const kCtx = knobCanvas.getContext("2d");

        const readoutEl = document.createElement("div");
        readoutEl.style.cssText = `
            font-family: ${SERIF_FONT};
            font-size: 10px;
            font-weight: 400;
            color: ${TINT_YELLOW};
            text-align: center;
        `;

        function drawKnob() {
            kCtx.save();
            try {
                kCtx.scale(dpr, dpr);
                kCtx.clearRect(0, 0, kSize, kSize);

                const cx = kSize / 2;
                const cy = kSize / 2;
                const radius = 17.5;
                const startAngle = 0.75 * Math.PI;
                const endAngle = 2.25 * Math.PI;
                const norm = valToNorm(cfg, state[cfg.id]);
                const valAngle = startAngle + norm * (endAngle - startAngle);

                const activeStroke = bypassed ? "rgba(247, 232, 140, 0.30)" : TINT_YELLOW;

                // Flat outer track arc
                kCtx.beginPath();
                kCtx.arc(cx, cy, radius, startAngle, endAngle);
                kCtx.strokeStyle = TINT_YELLOW_FAINT;
                kCtx.lineWidth = 2.0;
                kCtx.lineCap = "round";
                kCtx.stroke();

                // Active value arc
                kCtx.beginPath();
                if (cfg.bipolar) {
                    const centerAngle = 1.5 * Math.PI;
                    kCtx.arc(cx, cy, radius, Math.min(centerAngle, valAngle), Math.max(centerAngle, valAngle));
                } else {
                    kCtx.arc(cx, cy, radius, startAngle, valAngle);
                }
                kCtx.strokeStyle = activeStroke;
                kCtx.lineWidth = 2.0;
                kCtx.lineCap = "round";
                kCtx.stroke();

                // Flat inner dial circle (#F7E88C outline)
                kCtx.beginPath();
                kCtx.arc(cx, cy, 12.5, 0, Math.PI * 2);
                kCtx.fillStyle = BG_COLOR;
                kCtx.fill();
                kCtx.lineWidth = 1.1;
                kCtx.strokeStyle = bypassed ? "rgba(247, 232, 140, 0.25)" : TINT_YELLOW_DIM;
                kCtx.stroke();

                // Minimal pointer line
                const px1 = cx + Math.cos(valAngle) * 4.0;
                const py1 = cy + Math.sin(valAngle) * 4.0;
                const px2 = cx + Math.cos(valAngle) * 11.2;
                const py2 = cy + Math.sin(valAngle) * 11.2;

                kCtx.beginPath();
                kCtx.moveTo(px1, py1);
                kCtx.lineTo(px2, py2);
                kCtx.strokeStyle = activeStroke;
                kCtx.lineWidth = 1.8;
                kCtx.lineCap = "round";
                kCtx.stroke();
            } finally {
                kCtx.restore();
            }
            readoutEl.style.color = bypassed ? "rgba(247, 232, 140, 0.35)" : TINT_YELLOW;
            readoutEl.textContent = cfg.format(state[cfg.id]);
        }

        knobUpdaters[cfg.id] = drawKnob;

        let dragging = false;
        let startY = 0;
        let startNorm = 0;

        knobCanvas.addEventListener("pointerdown", (e) => {
            dragging = true;
            startY = e.clientY;
            startNorm = valToNorm(cfg, state[cfg.id]);
            knobCanvas.setPointerCapture(e.pointerId);
        });

        knobCanvas.addEventListener("pointermove", (e) => {
            if (!dragging) return;
            const sensitivity = e.shiftKey ? 0.0012 : 0.0055;
            const deltaNorm = (startY - e.clientY) * sensitivity;
            const newNorm = Math.max(0, Math.min(1, startNorm + deltaNorm));
            let newVal = normToVal(cfg, newNorm);
            if (cfg.detented && !e.shiftKey && Math.abs(newNorm - 0.5) < 0.025) {
                newVal = 0.0;
            }
            if (cfg.id === "mix" && newVal > 0.001) {
                bypassed = false;
            }
            setParameter(cfg.id, newVal, true);
        });

        knobCanvas.addEventListener("pointerup", (e) => {
            if (dragging) {
                dragging = false;
                knobCanvas.releasePointerCapture(e.pointerId);
            }
        });

        knobCanvas.addEventListener("dblclick", () => {
            if (cfg.id === "mix") bypassed = false;
            setParameter(cfg.id, defaults[cfg.id], true);
        });

        knobCanvas.addEventListener("wheel", (e) => {
            e.preventDefault();
            const step = e.shiftKey ? 0.005 : 0.025;
            const dir = e.deltaY < 0 ? 1 : -1;
            const newNorm = Math.max(0, Math.min(1, valToNorm(cfg, state[cfg.id]) + dir * step));
            let newVal = normToVal(cfg, newNorm);
            if (cfg.detented && !e.shiftKey && Math.abs(newNorm - 0.5) < 0.02) {
                newVal = 0.0;
            }
            if (cfg.id === "mix" && newVal > 0.001) {
                bypassed = false;
            }
            setParameter(cfg.id, newVal, true);
        }, { passive: false });

        cell.appendChild(labelEl);
        cell.appendChild(knobCanvas);
        cell.appendChild(readoutEl);
        knobsGrid.appendChild(cell);
    }

    bottomRow.appendChild(knobsGrid);
    root.appendChild(bottomRow);

    // =========================================================================
    // Bidirectional Cmajor Patch Connection & State Sync
    // =========================================================================
    function refreshAllUI() {
        updateModeButtons();
        updatePowerButton();
        for (const id of Object.keys(knobUpdaters)) {
            knobUpdaters[id]();
        }
        drawVisualizer();
    }

    function setParameter(id, value, sendToPatch) {
        if (id === "mode") {
            state.mode = Math.round(value) > 0 ? 1 : 0;
        } else {
            state[id] = value;
        }

        if (sendToPatch && patchConnection) {
            patchConnection.sendEventOrValue(id, state[id]);
        }

        refreshAllUI();
    }

    const paramIds = ["mode", "cutoff", "width", "teeth", "rate", "feedback", "tilt", "morph", "stereoPhase", "mix"];
    const listeners = {};

    if (patchConnection) {
        for (const id of paramIds) {
            const listener = (val) => {
                if (id === "mix" && val > 0.001) bypassed = false;
                setParameter(id, val, false);
            };
            listeners[id] = listener;
            patchConnection.addParameterListener(id, listener);
            patchConnection.requestParameterValue(id);
        }
    }

    refreshAllUI();
    lastFrameTime = performance.now();
    animFrameId = requestAnimationFrame(animationLoop);

    return root;
}