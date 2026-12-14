/* ================= ROYAL SLOTS ================= */
"use strict";

/* ---------- Herní data ---------- */
const LINES = [[0, 1, 2], [3, 4, 5], [6, 7, 8], [0, 4, 8], [2, 4, 6]];
const SYMBOLS = [
    { s: "🍒", w: 20, pay: 12 },
    { s: "🍋", w: 20, pay: 16 },
    { s: "🍇", w: 18, pay: 24 },
    { s: "🍉", w: 15, pay: 36 },
    { s: "⭐", w: 11, pay: 60 },
    { s: "🔔", w: 9, pay: 100 },
    { s: "💎", w: 6, pay: 200 },
    { s: "7️⃣", w: 4, pay: 600 },
    { s: "🃏", w: 2, pay: 1500, wild: true },
    { s: "🎰", w: 5, pay: 0, scatter: true }
];
const WILD = SYMBOLS.find(x => x.wild);
const TOTAL_WEIGHT = SYMBOLS.reduce((a, x) => a + x.w, 0);
const MIN_BET = 10;
const FREE_MULT = 2;
const SEED_JACKPOT = 25000;

/* ---------- Pomocné ---------- */
const $ = id => document.getElementById(id);
const fmt = n => Math.round(n).toLocaleString("cs-CZ");
const wait = ms => new Promise(r => setTimeout(r, ms));

function pick() {
    let r = Math.random() * TOTAL_WEIGHT;
    for (const sym of SYMBOLS) {
        r -= sym.w;
        if (r < 0) return sym;
    }
    return SYMBOLS[0];
}

const randomGrid = () => Array.from({ length: 9 }, pick);

/* ---------- Uložený stav ---------- */
let saved = {};
try {
    saved = JSON.parse(localStorage.getItem("royalSlots") || "{}");
} catch (e) { saved = {}; }

const oldMoney = Number(localStorage.getItem("casinoMoney"));
let money = [saved.money, oldMoney].find(n => Number.isFinite(n) && n > 0) ?? 10000;

const state = {
    jackpot: Number.isFinite(saved.jackpot) ? saved.jackpot : SEED_JACKPOT,
    sound: saved.sound !== false, spins: saved.spins | 0, wins: saved.wins | 0,
    wagered: saved.wagered | 0, won: saved.won | 0, best: saved.best | 0
};

let busy = false, autoLeft = 0, freeLeft = 0, lastWin = 0;
let riskStake = 0, riskRounds = 0, historyStarted = false, audio = null, autoTimer = null;

function save() {
    localStorage.setItem("casinoMoney", Math.round(money));
    localStorage.setItem("royalSlots", JSON.stringify({ money, ...state }));
}

function updateUI() {
    $("balance").textContent = fmt(money);
    $("jackpot").textContent = fmt(state.jackpot);
    $("statSpins").textContent = fmt(state.spins);
    $("statWins").textContent = fmt(state.wins);
    $("statBest").textContent = fmt(state.best);
    $("statRtp").textContent = state.wagered
        ? (state.won / state.wagered * 100).toFixed(1) + " %" : "—";
    $("bonusBtn").hidden = money >= 100;
    save();
}

/* ---------- Zvuk ---------- */
function tone(freq, dur = 0.08, type = "square", vol = 0.04, delay = 0) {
    if (!state.sound) return;
    try {
        audio = audio || new (window.AudioContext || window.webkitAudioContext)();
        const t = audio.currentTime + delay, osc = audio.createOscillator(), gain = audio.createGain();
        osc.type = type;
        osc.frequency.setValueAtTime(freq, t);
        gain.gain.setValueAtTime(vol, t);
        gain.gain.exponentialRampToValueAtTime(0.0001, t + dur);
        osc.connect(gain).connect(audio.destination);
        osc.start(t);
        osc.stop(t + dur + 0.03);
    } catch (e) {}
}

function winSound(res) {
    const notes = res.jackpotWon ? [523, 659, 784, 1047, 1319] : [523, 659, 784];
    notes.forEach((f, i) => tone(f, 0.2, "triangle", 0.05, i * 0.1));
}

/* ---------- Konfety ---------- */
function confetti(count = 24) {
    const wrap = document.createElement("div"), colors = ["#ffd24a", "#a855f7", "#e040fb", "#7fff9a", "#ff5555"];
    wrap.className = "confetti";
    for (let i = 0; i < count; i++) {
        const piece = document.createElement("i");
        piece.style.left = Math.random() * 100 + "%";
        piece.style.background = colors[i % colors.length];
        piece.style.animationDelay = Math.random() * 0.5 + "s";
        piece.style.animationDuration = 1.4 + Math.random() * 1.2 + "s";
        wrap.appendChild(piece);
    }
    document.body.appendChild(wrap);
    setTimeout(() => wrap.remove(), 3400);
}

/* ---------- UI ---------- */
function buildUI() {
    $("reels").innerHTML = Array.from({ length: 9 }, () =>
        `<div class="cell">🍒</div>`).join("");
    $("paytable").innerHTML = SYMBOLS.filter(x => !x.scatter).map(x =>
        `<div class="pay-item"><span>${x.s.repeat(3)}</span><b>×${fmt(x.pay)}</b></div>`
    ).join("") + `<div class="pay-item"><span>🎰🎰🎰</span><b>free</b></div>`;
    $("soundBtn").textContent = state.sound ? "🔊" : "🔇";
    setBet(100);
    paint(randomGrid());
    updateUI();
}

function paint(grid) {
    document.querySelectorAll(".cell").forEach((cell, i) => {
        cell.textContent = grid[i].s;
        cell.classList.toggle("scatter", !!grid[i].scatter);
    });
}

async function animate(finalGrid) {
    const cells = [...document.querySelectorAll(".cell")];
    cells.forEach(c => { c.classList.remove("hit"); c.classList.add("spinning"); });
    tone(180, 0.25, "sawtooth", 0.03);

    await Promise.all([0, 1, 2].map(col => new Promise(done => {
        let tick = 0;
        const limit = 10 + col * 4, timer = setInterval(() => {
            for (let row = 0; row < 3; row++) cells[row * 3 + col].textContent = pick().s;
            if (++tick <= limit) return;
            clearInterval(timer);
            for (let row = 0; row < 3; row++) {
                const cell = cells[row * 3 + col];
                cell.textContent = finalGrid[row * 3 + col].s;
                cell.classList.remove("spinning");
                cell.classList.add("stopped");
            }
            setTimeout(done, 120 + col * 40);
        }, 55);
    })));

    cells.forEach(c => c.classList.remove("stopped"));
}

/* ---------- Vyhodnocení výher ---------- */
function evaluate(grid, bet, mult) {
    const perLine = bet / LINES.length;
    const hits = new Set();
    const wonLines = [];
    let win = 0;
    let jackpotWon = false;

    for (const line of LINES) {
        const syms = line.map(i => grid[i]);
        if (syms.some(x => x.scatter)) continue;

        const base = syms.find(x => !x.wild);
        const match = base
            ? syms.every(x => x.wild || x.s === base.s)
            : true;
        if (!match) continue;

        const sym = base || WILD;
        win += sym.pay * perLine;
        line.forEach(i => hits.add(i));
        wonLines.push(sym.s);

        if (sym.s === "7️⃣" && syms.every(x => !x.wild)) jackpotWon = true;
    }

    const scatters = grid.filter(x => x.scatter).length;
    let free = 0;

    if (scatters >= 3) {
        free = 5 + (scatters - 3) * 5;
        win += bet * ({ 3: 5, 4: 15 }[scatters] || 50);
    }

    return {
        win: win * mult,
        hits,
        wonLines,
        free,
        scatters,
        jackpotWon
    };
}

/* ---------- Sázka a zprávy ---------- */
function getBet() {
    const n = Math.floor(Number($("slotBet").value));
    return Number.isFinite(n) && n > 0 ? n : 0;
}

function setBet(value) {
    const max = Math.max(MIN_BET, Math.floor(money));
    $("slotBet").value = Math.min(max, Math.max(MIN_BET, Math.round(value) || MIN_BET));
}

function changeBet(delta) { setBet((getBet() || 100) + delta); }
function maxBet() { setBet(money); }

function flash(text) {
    $("slotResult").textContent = text;
    $("slotBet").classList.add("bad");
    setTimeout(() => $("slotBet").classList.remove("bad"), 600);
    tone(160, 0.2, "sawtooth", 0.05);
}

function showResult(res, free) {
    const combo = [...new Set(res.wonLines)].join(" ");
    let html;
    if (res.jackpotWon) {
        html = `💎 <b>JACKPOT!</b> +${fmt(res.win)} kreditů`;
    } else if (res.win > 0) {
        html = `🎉 <b>VÝHRA ${fmt(res.win)}</b>` +
            (combo ? ` <span class="muted">${combo}</span>` : "") +
            (free ? ` <span class="muted">×${FREE_MULT} free</span>` : "");
    } else {
        html = free ? "Free spin bez výhry…" : "Bohužel, žádná výhra. Zkus to znovu!";
    }
    if (res.free) html += ` <span class="free-tag">🎁 +${res.free} FREE</span>`;
    $("slotResult").innerHTML = html;
}

function log(res, bet) {
    const h = $("history");
    if (!historyStarted) { h.innerHTML = ""; historyStarted = true; }
    const net = res.win - bet, p = document.createElement("p");
    p.className = net >= 0 ? "win" : "lose";
    p.innerHTML = `${res.jackpotWon ? "💎 JACKPOT" : "🎰"} <b>${fmt(res.win)}</b> ` +
        `<span class="muted">(${net >= 0 ? "+" : ""}${fmt(net)})</span>`;
    h.prepend(p);
    while (h.children.length > 8) h.lastElementChild.remove();
}

/* ---------- Jedno točení ---------- */
async function spinReels(bet, mult) {
    const grid = randomGrid();
    await animate(grid);
    paint(grid);

    const cells = [...document.querySelectorAll(".cell")];
    cells.forEach(c => c.classList.remove("hit"));

    const res = evaluate(grid, bet, mult);
    if (res.jackpotWon) {
        res.win += state.jackpot;
        state.jackpot = SEED_JACKPOT;
    }
    state.spins++;

    if (res.win > 0) {
        res.hits.forEach(i => cells[i].classList.add("hit"));
        money += res.win;
        state.won += res.win;
        state.wins++;
        state.best = Math.max(state.best, res.win);
        winSound(res);
        confetti(res.jackpotWon ? 90 : res.win >= bet * 25 ? 55 : 22);
        if (res.jackpotWon || res.win >= bet * 25) showWinVideo();
        log(res, bet);
    }

    updateUI();
    return res;
}

/* ---------- Hlavní hra ---------- */
async function spin() {
    if (busy) return;
    const bet = getBet();
    if (bet < MIN_BET) return flash(`⚠️ Minimální sázka je ${MIN_BET}.`);
    if (bet > money) {
        if (autoLeft) stopAuto();
        return flash(`⚠️ Nemáš dost kreditů (max ${fmt(money)}).`);
    }

    closeGamble();
    busy = true;
    $("spinBtn").disabled = true;
    $("autoBtn").disabled = true;
    money -= bet;
    state.wagered += bet;
    state.jackpot += Math.max(1, Math.round(bet * 0.02));
    updateUI();

    const res = await spinReels(bet, 1);
    showResult(res, false);

    let roundWin = res.win, roundJackpot = res.jackpotWon;
    freeLeft = res.free;

    if (freeLeft > 0) {
        $("freeHud").hidden = false;
        $("freeLeft").textContent = freeLeft;
        await wait(900);

        while (freeLeft > 0) {
            freeLeft--;
            $("freeLeft").textContent = freeLeft;
            const r = await spinReels(bet, FREE_MULT);
            roundWin += r.win;
            roundJackpot = roundJackpot || r.jackpotWon;
            freeLeft += r.free;
            showResult(r, true);
            await wait(650);
        }
        $("freeHud").hidden = true;
    }

    lastWin = roundJackpot ? 0 : roundWin;
    $("riskBtn").hidden = !(lastWin > 0) || autoLeft > 0;
    busy = false;
    $("spinBtn").disabled = false;
    $("autoBtn").disabled = false;
    updateUI();

    if (autoLeft > 0) autoNext();
}

/* ---------- Autoplay ---------- */
function startAuto() {
    if (busy) return;
    if (autoLeft) return stopAuto();

    const bet = getBet();
    if (bet < MIN_BET || bet > money) return flash("⚠️ Zkontroluj sázku a kredity.");

    autoLeft = Number($("autoSelect").value) || 10;
    $("autoBtn").textContent = `⏹ STOP (${autoLeft})`;
    $("riskBtn").hidden = true;
    spin();
}

function autoNext() {
    autoLeft--;
    if (autoLeft > 0 && getBet() <= money) {
        $("autoBtn").textContent = `⏹ STOP (${autoLeft})`;
        autoTimer = setTimeout(spin, 800);
    } else {
        stopAuto();
    }
}

function stopAuto() {
    clearTimeout(autoTimer);
    autoLeft = 0; $("autoBtn").textContent = "AUTO ▶";
    if (!busy) $("riskBtn").hidden = lastWin <= 0;
}

/* ---------- Risk / gamble ---------- */
function openGamble() {
    if (busy || autoLeft || lastWin <= 0) return;
    riskStake = lastWin; riskRounds = 0;
    $("gamble").hidden = false;
    $("gambleInfo").textContent = `Riskuješ ${fmt(riskStake)} kreditů. Uhádej barvu karty!`;
    $("gambleCard").textContent = "🂠"; $("gambleCard").className = "gamble-card";
}
function riskGamble(color) {
    if (!riskStake || busy) return;
    const isRed = Math.random() < 0.5;
    const suit = isRed ? (Math.random() < 0.5 ? "♥" : "♦") : (Math.random() < 0.5 ? "♠" : "♣");
    const rank = "A23456789JQK"[Math.floor(Math.random() * 13)];
    const won = (color === "red") === isRed;

    $("gambleCard").textContent = rank + suit;
    $("gambleCard").className = "gamble-card" + (isRed ? " red" : "");

    if (won) {
        money += riskStake;
        state.won += riskStake;
        riskRounds++;
        tone(880, 0.12, "triangle", 0.05);
        if (riskRounds >= 3) {
            $("gambleInfo").textContent = "✅ 3× risk zvládnutý! Výhra ti zůstává.";
            riskStake = 0;
            lastWin = 0;
            $("riskBtn").hidden = true;
            setTimeout(closeGamble, 1400);
        } else {
            riskStake *= 2;
            $("gambleInfo").textContent = `✅ Vyhrál jsi! Teď riskuješ ${fmt(riskStake)}.`;
        }
    } else {
        money -= riskStake;
        tone(140, 0.35, "sawtooth", 0.05);
        $("gambleInfo").textContent = `❌ Smůla! Prohrál jsi ${fmt(riskStake)}.`;
        riskStake = 0;
        lastWin = 0;
        $("riskBtn").hidden = true;
        setTimeout(closeGamble, 1500);
    }
    updateUI();
}

function closeGamble() {
    $("gamble").hidden = true;
    riskStake = lastWin = 0;
    $("riskBtn").hidden = true;
}

/* ---------- Ostatní ---------- */
function claimBonus() {
    if (money >= 100) return;
    money += 500;
    tone(660, 0.15, "triangle", 0.05);
    flash("🎁 Bonus +500 kreditů!");
    updateUI();
}

function toggleSound() {
    state.sound = !state.sound;
    $("soundBtn").textContent = state.sound ? "🔊" : "🔇";
    if (state.sound) tone(660, 0.1, "triangle", 0.05);
    save();
}

/* ---------- VÝHERNÍ VIDEO ---------- */
let winVideoLock = false, winVideoTimer = null;

function startVideo(video, overlay) {
    video.muted = false;
    video.volume = 1;
    const playing = video.play();
    if (!playing || typeof playing.catch !== "function") return;
    playing.catch(() => {
        overlay.onclick = () => {
            video.muted = false;
            video.play().catch(() => {});
        };
    });
}

function showWinVideo() {
    const overlay = $("winVideoOverlay"), video = $("winVideo");
    stopAuto();
    winVideoLock = true;
    overlay.classList.add("show");
    if (video.readyState >= 1 && video.currentTime !== 0) video.currentTime = 0;
    clearTimeout(winVideoTimer);
    winVideoTimer = setTimeout(() => startVideo(video, overlay), 30);
}

function closeWinVideo() {
    const overlay = $("winVideoOverlay"), video = $("winVideo");
    winVideoLock = false;
    clearTimeout(winVideoTimer);
    overlay.classList.remove("show");
    overlay.onclick = null;
    video.pause();
    video.currentTime = 0;
}

// Video nejde přeskočit ani pozastavit, overlay zmizí sám na konci.
(function lockWinVideo() {
    const video = $("winVideo"), overlay = $("winVideoOverlay");
    video.addEventListener("ended", closeWinVideo);
    video.addEventListener("error", closeWinVideo);
    video.addEventListener("pause", () => {
        if (winVideoLock) video.play().catch(() => {});
    });
    document.addEventListener("keydown", e => {
        if (!winVideoLock) return;
        const blocked = [" ", "Escape", "ArrowLeft", "ArrowRight",
            "ArrowUp", "ArrowDown", "k", "j", "l", "K", "J", "L"];
        if (blocked.includes(e.key)) {
            e.preventDefault();
            e.stopPropagation();
        }
    }, true);
    overlay.addEventListener("contextmenu", e => e.preventDefault());
})();

/* ---------- START ---------- */
buildUI();

document.addEventListener("keydown", e => {
    if (e.code !== "Space" || winVideoLock) return;

    const tag = e.target.tagName;
    if (tag === "INPUT" || tag === "SELECT" || tag === "TEXTAREA") return;
    if ($("gameView").hidden) return;

    e.preventDefault();
    spin();
});
