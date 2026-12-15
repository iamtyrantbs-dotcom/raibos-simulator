// Raibos Simulator: Pixel Rocket & Cosmic Title Reveal Loading Screen
(function () {
    'use strict';

    const screen = document.getElementById('game-loading-screen');
    if (!screen) return;

    const bgCanvas = document.getElementById('loading-canvas');
    const rocketCanvas = document.getElementById('gls-rocket-canvas');
    const barFill = document.getElementById('gls-bar-fill');
    const rocketWrap = document.getElementById('gls-rocket-wrap');
    const pctEl = document.getElementById('gls-pct');
    const statusEl = document.getElementById('gls-status');
    const titleBox = document.getElementById('gls-title-box');
    const titleEl = document.getElementById('gls-title');

    const calm = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const FILL_MS = 1700;
    const TITLE_MS = 850;
    const TOTAL_MS = FILL_MS + TITLE_MS; // ~2.55s + 0.35s fade = ~2.9s

    // Split title into animated spans
    if (titleEl) {
        const text = titleEl.textContent || 'RAIBOS SIMULATOR';
        titleEl.innerHTML = [...text].map(ch =>
            ch === ' ' ? '<span class="gls-ch">&nbsp;</span>' : `<span class="gls-ch">${ch}</span>`
        ).join('');
    }

    // Pixel Rocket Sprite (24x14 logical pixels -> 48x28 display)
    const ROCKET_ART = [
        '........22..............',
        '.......2442.............',
        '....111244222...........',
        '...133311111122.........',
        '..133315551661122.......',
        '.133315775166661122.....',
        '13331155511666666112....',
        '13331155511666666112....',
        '.133315775166661122.....',
        '..133315551661122.......',
        '...133311111122.........',
        '....111244222...........',
        '.......2442.............',
        '........22..............'
    ];
    const ROCKET_PAL = {
        '1': '#150d33',
        '2': '#6a4fb0',
        '3': '#c3b2ec',
        '4': '#f79ad6',
        '5': '#7fe9dc',
        '6': '#fff4e2',
        '7': '#ffffff'
    };

    function drawRocket(tick) {
        if (!rocketCanvas) return;
        const ctx = rocketCanvas.getContext('2d');
        rocketCanvas.width = 32;
        rocketCanvas.height = 18;
        ctx.imageSmoothingEnabled = false;
        ctx.clearRect(0, 0, 32, 18);

        // Flickering pixel thruster flame on the left tail
        const flameLen = 3 + ((tick >> 1) % 4);
        const flameCols = ['#fff4e2', '#ffce7a', '#ff7a2e', '#f79ad6'];
        for (let i = 0; i < flameLen; i++) {
            ctx.fillStyle = flameCols[Math.min(flameCols.length - 1, i)];
            const h = Math.max(1, 4 - i);
            ctx.fillRect(6 - i, 9 - Math.floor(h / 2), 1, h);
        }

        const ox = 7;
        const oy = 2;
        for (let y = 0; y < ROCKET_ART.length; y++) {
            const row = ROCKET_ART[y];
            for (let x = 0; x < row.length; x++) {
                const ch = row[x];
                if (ch === '.') continue;
                ctx.fillStyle = ROCKET_PAL[ch];
                ctx.fillRect(ox + x, oy + y, 1, 1);
            }
        }
    }

    // Background pixel stars, streaks & wormhole burst
    const stars = [];
    const parts = [];
    let W = 0, H = 0, S = 2;
    let g = bgCanvas ? bgCanvas.getContext('2d') : null;

    function resizeBg() {
        if (!bgCanvas || !g) return;
        const dpr = window.devicePixelRatio || 1;
        const want = window.innerWidth <= 820 ? 1.5 : 2;
        S = Math.max(1, Math.round(want * dpr)) / dpr;
        W = bgCanvas.width = Math.ceil(window.innerWidth / S);
        H = bgCanvas.height = Math.ceil(window.innerHeight / S);
        stars.length = 0;
        const count = Math.max(45, Math.floor((W * H) / 2600));
        for (let i = 0; i < count; i++) {
            stars.push({
                x: Math.random() * W,
                y: Math.random() * H,
                sp: 20 + Math.random() * 85,
                size: Math.random() < 0.2 ? 2 : 1,
                c: ['#fff4e2', '#7fe9dc', '#ffce7a', '#c3b2ec'][i % 4]
            });
        }
    }

    function spawnBurst(cx, cy) {
        if (calm) return;
        const cols = ['#fff4e2', '#ffce7a', '#7fe9dc', '#f79ad6', '#a98be8'];
        for (let i = 0; i < 64; i++) {
            const a = (i / 64) * Math.PI * 2 + (Math.random() - 0.5) * 0.2;
            const v = 35 + Math.random() * 145;
            parts.push({
                x: cx,
                y: cy,
                vx: Math.cos(a) * v,
                vy: Math.sin(a) * v,
                t: 0,
                l: 0.45 + Math.random() * 0.55,
                c: cols[i % cols.length]
            });
        }
    }

    let done = false;
    let titleTriggered = false;
    let startTime = performance.now();
    let lastTime = startTime;
    let tick = 0;
    let burstFlash = 0;

    function finish() {
        if (done) return;
        done = true;
        window.__raibosLoadingDone = true;
        screen.classList.add('is-leaving');
        setTimeout(() => {
            if (screen.parentNode) screen.parentNode.removeChild(screen);
            window.dispatchEvent(new CustomEvent('game-loading-done'));
        }, 380);
    }

    screen.addEventListener('click', finish);
    window.addEventListener('keydown', function onKey(e) {
        if (done) {
            window.removeEventListener('keydown', onKey);
            return;
        }
        if (e.key === 'Escape' || e.key === ' ' || e.key === 'Enter') {
            finish();
        }
    });

    resizeBg();
    window.addEventListener('resize', () => { if (!done) resizeBg(); });

    function frame(now) {
        if (done) return;
        requestAnimationFrame(frame);

        const dt = Math.min(0.05, (now - lastTime) / 1000);
        lastTime = now;
        const elapsed = now - startTime;
        tick++;

        // Progress calculation with energetic cosmic acceleration curve
        const rawT = Math.min(1, elapsed / FILL_MS);
        const eased = 1 - Math.pow(1 - rawT, 2.2);
        const pct = Math.round(eased * 100);

        if (barFill) barFill.style.width = `${eased * 100}%`;
        if (rocketWrap) rocketWrap.style.left = `${eased * 100}%`;
        if (pctEl) pctEl.textContent = `${pct}%`;

        if (statusEl) {
            if (pct < 35) statusEl.textContent = '성운 항로 동기화 중...';
            else if (pct < 75) statusEl.textContent = '행성 궤도 워프 가속 중...';
            else if (pct < 100) statusEl.textContent = '라이보스 코어 점화 준비!';
            else statusEl.textContent = '우주 진입 완료!';
        }

        drawRocket(tick);

        // Spawn trail sparks from rocket position
        if (rawT < 1 && !calm && rocketWrap && bgCanvas) {
            const rect = rocketWrap.getBoundingClientRect();
            const rx = (rect.left + 8) / S;
            const ry = (rect.top + 14) / S;
            for (let i = 0; i < 2; i++) {
                parts.push({
                    x: rx,
                    y: ry + (Math.random() - 0.5) * 4,
                    vx: -40 - Math.random() * 55,
                    vy: (Math.random() - 0.5) * 24,
                    t: 0,
                    l: 0.25 + Math.random() * 0.25,
                    c: Math.random() < 0.5 ? '#ffce7a' : '#7fe9dc'
                });
            }
        }

        // Trigger dynamic title reveal at 100%
        if (rawT >= 1 && !titleTriggered) {
            titleTriggered = true;
            burstFlash = calm ? 0.2 : 0.75;
            if (rocketWrap && bgCanvas) {
                const rect = rocketWrap.getBoundingClientRect();
                spawnBurst((rect.left + rect.width / 2) / S, (rect.top + rect.height / 2) / S);
            }
            if (titleBox) {
                titleBox.classList.add('reveal');
                const chars = titleBox.querySelectorAll('.gls-ch');
                chars.forEach((ch, idx) => {
                    setTimeout(() => ch.classList.add('on'), idx * 24);
                });
            }
        }

        // Draw background scene
        if (g && W > 0 && H > 0) {
            g.fillStyle = '#0d0828';
            g.fillRect(0, 0, W, H);

            // Subtle nebula band
            g.fillStyle = '#1a0f45';
            g.fillRect(0, Math.floor(H * 0.22), W, Math.floor(H * 0.56));
            g.fillStyle = '#2b1763';
            g.fillRect(0, Math.floor(H * 0.34), W, Math.floor(H * 0.32));

            // Passing stars
            const speedBoost = rawT < 1 ? (1 + eased * 2.4) : 0.25;
            for (const s of stars) {
                if (!calm) s.x -= s.sp * speedBoost * dt;
                if (s.x < -4) { s.x = W + 2; s.y = Math.random() * H; }
                g.fillStyle = s.c;
                const streak = rawT < 1 && !calm ? Math.max(1, Math.floor(s.sp * eased * 0.06)) : s.size;
                g.fillRect(s.x | 0, s.y | 0, streak, s.size);
            }

            // Particles
            for (let i = parts.length - 1; i >= 0; i--) {
                const p = parts[i];
                p.t += dt;
                if (p.t >= p.l) { parts.splice(i, 1); continue; }
                p.x += p.vx * dt;
                p.y += p.vy * dt;
                g.globalAlpha = 1 - p.t / p.l;
                g.fillStyle = p.c;
                g.fillRect(p.x | 0, p.y | 0, 2, 2);
            }
            g.globalAlpha = 1;

            // Wormhole flash on arrival
            if (burstFlash > 0) {
                burstFlash = Math.max(0, burstFlash - dt * 2.4);
                g.globalAlpha = burstFlash * 0.45;
                g.fillStyle = '#fff4e2';
                g.fillRect(0, 0, W, H);
                g.globalAlpha = 1;
            }
        }

        if (elapsed >= TOTAL_MS) {
            finish();
        }
    }

    drawRocket(0);
    requestAnimationFrame(frame);
})();
