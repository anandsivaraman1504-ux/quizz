// ENERGY CONNEXION — Main Live Show Controller
// Supports single-screen (dock + hotkeys) AND dual-screen Host Console sync
// over both postMessage (works on file://) and BroadcastChannel (works on http://).

(function () {
  const STORAGE_KEY = "energy_connexion_state_v1";
  const CIRCUMFERENCE = 2 * Math.PI * 60; // r = 60 -> 376.99

  const CFG = window.GAME_CONFIG;
  const QS = window.QUESTIONS;
  const EXAMPLE_Q = window.EXAMPLE_QUESTION;
  const TBS = window.TIEBREAKER_QUESTIONS || [];

  // ---------- Application State ----------
  let state = createFreshState();
  let timerInterval = null;
  let hostPopup = null;
  let standingsNextAction = "stage"; // "stage" | "round2" | "round3" | "finale"
  let bc = null;
  try { bc = new BroadcastChannel("energy_connexion_sync_v1"); } catch (_) {}

  // Kahoot LAN Server state
  let serverOnline = false;
  let stageES = null;
  let mobileInfo = { pin: "", shortUrl: "", joinUrl: "", qrSvg: "" };
  let pinCustomized = false;
  let mobilePlayers = [];
  let mobileQueue = [];

  function createFreshState() {
    return {
      screen: "home", // home | round-intro | play | standings | finale
      eventTitle: CFG.defaultEventTitle,
      companyName: CFG.defaultCompanyName,
      teams: CFG.defaultTeams.map((t) => ({ ...t, score: 0 })),
      currentRound: 1,
      qIndex: 0, // 0..47
      specialMode: null, // null | "example" | "tiebreaker"
      tbIndex: 0,
      revealedCount: 2, // how many clues are face-up
      answerRevealed: false,
      hintShown: false,
      activeTeamId: 1, // 1..4 for turn mode, 0 for open buzzer
      buzzedTeamId: 0, // 1..4 if a team is currently buzzed in
      buzzedBy: "", // mobile player name + avatar if buzzed via phone
      isPass: false,
      lockedTeams: [], // team ids locked out for current question
      solvedTeams: [], // [{ teamId, rank, pts, by }] for scoring
      buzzQueue: [], // [{ teamId, byName }] ordered buzz priority queue
      timerTotal: 20,
      timerLeft: 20,
      timerRunning: false,
      completedQs: [], // array of question ids resolved/revealed
      history: [], // undo stack for score edits
      dockVisible: true,
      started: false
    };
  }

  function saveState() {
    try {
      const snap = { ...state, timerRunning: false };
      localStorage.setItem(STORAGE_KEY, JSON.stringify(snap));
    } catch (_) {}
  }

  function loadSavedState() {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (!raw) return null;
      const parsed = JSON.parse(raw);
      if (parsed && Array.isArray(parsed.teams) && parsed.teams.length === CFG.defaultTeams.length) return parsed;
    } catch (_) {}
    return null;
  }

  // ---------- Helpers ----------
  const $ = (id) => document.getElementById(id);
  const getRound = (id = state.currentRound) => CFG.rounds.find((r) => r.id === id) || CFG.rounds[0];
  const getQ = (idx = state.qIndex) => {
    if (state.specialMode === "example") return EXAMPLE_Q;
    if (state.specialMode === "tiebreaker") return TBS[state.tbIndex || 0] || TBS[0];
    return QS[idx] || QS[0];
  };
  const getTeam = (id) => state.teams.find((t) => t.id === id);

  function getTimeCapPts(sec = state.timerLeft) {
    if (sec > 10) return 100;
    if (sec > 5) return 50;
    return 25;
  }

  function getCurrentStakes() {
    const q = getQ();
    if (q.isExample) {
      return { label: "💡 PRACTICE DEMO · 0 PTS", pts: 0, wrong: 0, mega: false };
    }
    const wrongCnt = (state.lockedTeams || []).length;
    const priorityTiers = CFG.tierPoints || [100, 50, 25, 10];
    const pts = wrongCnt === 0
      ? getTimeCapPts()
      : priorityTiers[Math.min(wrongCnt, priorityTiers.length - 1)];

    if (q.isTiebreaker) {
      return { label: `⚡ TIEBREAKER · +${pts} PTS`, pts, wrong: 0, mega: true };
    }
    const label = wrongCnt === 0
      ? `>10s: 100 · ≤10s: 50 · ≤5s: 25 (NOW: +${pts})`
      : `PASS #${wrongCnt + 1} PRIORITY · +${pts} PTS (0 NEGATIVE)`;
    return {
      label,
      pts,
      wrong: 0,
      mega: !!q.doubleVoltage
    };
  }

  function applyRoundTheme(roundId) {
    const r = getRound(roundId);
    document.documentElement.style.setProperty("--round-accent", r.accent);
    document.documentElement.style.setProperty("--round-accent-2", r.accent2);
  }

  function showScreen(name) {
    state.screen = name;
    document.querySelectorAll(".screen").forEach((s) => s.classList.remove("active"));
    const target = $(`screen-${name}`);
    if (target) target.classList.add("active");
    syncHost();
    syncMobileStage();
  }

  function pushUndo(teamId, delta, reason) {
    state.history.push({ teamId, delta, reason, ts: Date.now() });
    if (state.history.length > 40) state.history.shift();
  }

  function adjustScore(teamId, delta, showFloat = true) {
    const t = getTeam(teamId);
    if (!t || delta === 0) return;
    t.score += delta;
    pushUndo(teamId, delta, "score");
    renderPodiums();
    if (showFloat) spawnDeltaFloat(teamId, delta);
    saveState();
    syncHost();
    syncMobileStage();
  }

  function undoLastScore() {
    const last = state.history.pop();
    if (!last) return;
    const t = getTeam(last.teamId);
    if (!t) return;
    t.score -= last.delta;
    renderPodiums();
    spawnDeltaFloat(last.teamId, -last.delta);
    saveState();
    syncHost();
  }

  function spawnDeltaFloat(teamId, delta) {
    const pod = document.querySelector(`.podium[data-team="${teamId}"]`);
    if (!pod) return;
    const el = document.createElement("div");
    el.className = `podium-delta ${delta > 0 ? "pos" : "neg"}`;
    el.textContent = delta > 0 ? `+${delta}` : `${delta}`;
    pod.appendChild(el);
    setTimeout(() => el.remove(), 1100);
  }

  // ---------- Preload Next Question Images ----------
  function preloadUpcoming(idx) {
    for (let i = idx; i < Math.min(QS.length, idx + 4); i++) {
      QS[i].clues.forEach((cid) => {
        const img = new Image();
        img.src = `assets/clues/${cid}.jpg`;
      });
    }
  }

  // ---------- Home / Setup Rendering ----------
  function renderHome() {
    $("input-event").value = state.eventTitle;
    $("input-company").value = state.companyName;
    updateHomePill();

    const grid = $("teams-setup-grid");
    grid.innerHTML = "";
    state.teams.forEach((t) => {
      const wrap = document.createElement("div");
      wrap.className = "team-input-wrap";
      wrap.style.setProperty("--t-color", t.color);
      wrap.innerHTML = `
        <span class="team-num-dot">${t.id}</span>
        <input type="text" maxlength="18" value="${escapeHtml(t.name)}" data-team-input="${t.id}" />
      `;
      grid.appendChild(wrap);
    });

    grid.querySelectorAll("input").forEach((inp) => {
      inp.addEventListener("input", (e) => {
        const id = Number(e.target.dataset.teamInput);
        const team = getTeam(id);
        if (team) {
          team.name = e.target.value.toUpperCase() || `TEAM ${id}`;
          saveState();
          syncHost();
        }
      });
    });

    const saved = loadSavedState();
    const hasProgress = saved && saved.started;
    $("btn-resume-show").style.display = hasProgress ? "inline-flex" : "none";
    $("btn-reset-saved").style.display = hasProgress ? "inline-flex" : "none";
  }

  function updateHomePill() {
    const ev = escapeHtml(state.eventTitle || CFG.defaultEventTitle);
    const co = escapeHtml(state.companyName || "CONNECT • CONSERVE • CONQUER");
    $("home-event-pill").innerHTML = `<span>${ev}</span><span>·</span><span>${co}</span>`;
  }

  // ---------- Round Intro ----------
  function openRoundIntro(roundId, playSound = true) {
    stopTimer();
    state.currentRound = roundId;
    applyRoundTheme(roundId);
    const r = getRound(roundId);
    $("ri-code").textContent = `${r.code} · ${r.questionCount} QUESTIONS`;
    $("ri-title").textContent = r.name;
    $("ri-sub").textContent = r.subtitle;
    $("ri-tag").textContent = r.tagline;
    $("ri-rules").innerHTML = r.rules
      .map((rule, i) => `<li><span class="rule-num">${i + 1}</span><span>${rule}</span></li>`)
      .join("");
    $("btn-demo-intro").style.display = roundId === 1 ? "inline-flex" : "none";
    if (playSound) {
      if (roundId === 1) SFX.intro();
      else SFX.nextRound(roundId);
    }
    showScreen("round-intro");
    saveState();
  }

  // ---------- Load Question / Example / Tiebreaker ----------
  function loadExample() {
    stopTimer();
    state.specialMode = "example";
    applyRoundTheme(1);
    state.revealedCount = EXAMPLE_Q.clues.length;
    state.answerRevealed = false;
    state.hintShown = false;
    state.buzzedTeamId = 0;
    state.buzzedBy = "";
    state.solvedBy = "";
    mobileQueue = [];
    state.isPass = false;
    state.lockedTeams = [];
    state.solvedTeams = [];
    state.buzzQueue = [];
    state.activeTeamId = 0;
    state.timerTotal = 20;
    state.timerLeft = 20;
    state.timerRunning = false;
    renderStage(true);
    showScreen("play");
    SFX.flip();
    startTimer();
  }

  function loadTiebreaker(tbIdx = 0) {
    stopTimer();
    state.specialMode = "tiebreaker";
    state.tbIndex = Math.max(0, Math.min(TBS.length - 1, tbIdx));
    const q = getQ();
    applyRoundTheme(3);
    state.revealedCount = q.clues.length;
    state.answerRevealed = false;
    state.hintShown = false;
    state.buzzedTeamId = 0;
    state.buzzedBy = "";
    state.solvedBy = "";
    mobileQueue = [];
    state.isPass = false;
    state.lockedTeams = [];
    state.solvedTeams = [];
    state.buzzQueue = [];
    state.activeTeamId = 0;
    state.timerTotal = 25;
    state.timerLeft = 25;
    state.timerRunning = false;
    renderStage(true);
    showScreen("play");
    SFX.megaVolt();
    startTimer();
  }

  function loadQuestion(idx, { playAudio = true } = {}) {
    stopTimer();
    state.specialMode = null;
    state.qIndex = Math.max(0, Math.min(QS.length - 1, idx));
    const q = getQ();
    state.currentRound = q.round;
    const r = getRound(q.round);
    applyRoundTheme(q.round);

    state.revealedCount = r.revealStyle === "stretch" ? 1 : q.clues.length;
    state.answerRevealed = false;
    state.hintShown = false;
    state.buzzedTeamId = 0;
    state.buzzedBy = "";
    state.solvedBy = "";
    mobileQueue = [];
    state.isPass = false;
    state.lockedTeams = [];
    state.solvedTeams = [];
    state.buzzQueue = [];
    state.activeTeamId = 0;
    state.timerTotal = r.timerSeconds;
    state.timerLeft = r.timerSeconds;
    state.timerRunning = false;
    state.started = true;

    renderStage(true);
    showScreen("play");
    preloadUpcoming(state.qIndex);
    if (playAudio) {
      if (q.doubleVoltage) SFX.megaVolt();
      else SFX.flip();
    }
    saveState();
    startTimer();
  }

  function renderStage(rebuildCards = false) {
    const q = getQ();
    const r = q.round ? getRound(q.round) : { id: 0, name: q.isExample ? "EXAMPLE" : "TIEBREAKER", revealStyle: "all", mode: "open", timerSeconds: 20 };

    // Header
    if (q.isExample) {
      $("hdr-round-pill").textContent = "💡 EXAMPLE · DEMO";
      $("btn-q-jump").textContent = "DEMO";
      $("progress-fill").style.width = "0%";
    } else if (q.isTiebreaker) {
      $("hdr-round-pill").textContent = "⚡ TIEBREAKER";
      $("btn-q-jump").textContent = `${q.tbLabel || "TB"}`;
      $("progress-fill").style.width = "100%";
    } else {
      $("hdr-round-pill").textContent = `R${r.id} · ${r.name}`;
      $("btn-q-jump").textContent = `Q ${String(q.id).padStart(2, "0")} / ${QS.length}`;
      $("progress-fill").style.width = `${(q.id / QS.length) * 100}%`;
    }

    // Turn / Buzzer Pill
    const turnPill = $("hdr-turn-pill");
    const turnText = $("hdr-turn-text");
    if (state.buzzedTeamId) {
      const bt = getTeam(state.buzzedTeamId);
      turnPill.style.setProperty("--active-team-color", bt.color);
      const qLen = (state.buzzQueue || []).length;
      const qNote = qLen > 1 ? ` · ${qLen} IN QUEUE` : "";
      turnText.textContent = state.buzzedBy ? `🔔 ${state.buzzedBy} (${bt.name})${qNote}` : `🔔 ${bt.name}${qNote}`;
    } else if (state.lockedTeams.length >= state.teams.length && !state.answerRevealed) {
      turnPill.style.setProperty("--active-team-color", "#ff2e93");
      turnText.textContent = "ALL TEAMS TRIED · CLICK REVEAL (R)";
    } else if (state.timerLeft === 0 && !state.answerRevealed) {
      turnPill.style.setProperty("--active-team-color", "#ffb703");
      turnText.textContent = "TIME'S UP · BUZZ OR CLICK REVEAL (R)";
    } else if ((state.solvedTeams || []).length > 0) {
      const last = state.solvedTeams[state.solvedTeams.length - 1];
      const lt = getTeam(last.teamId);
      turnPill.style.setProperty("--active-team-color", lt ? lt.color : "#10e88a");
      turnText.textContent = `${state.solvedTeams.length} SOLVED · NEXT: +${getCurrentStakes().pts} PTS`;
    } else {
      turnPill.style.setProperty("--active-team-color", "#00e5ff");
      turnText.textContent = "ALL 4 TEAMS RACE · 0 NEGATIVE PTS";
    }

    // Stakes Pill
    const stakes = getCurrentStakes();
    const sp = $("hdr-stakes-pill");
    sp.textContent = stakes.label;
    sp.classList.toggle("mega", stakes.mega);

    // Power Stretch Bar (hide once answer is revealed to give answer banner breathing room)
    const sb = $("stretch-bar");
    sb.classList.toggle("visible", r.revealStyle === "stretch" && !state.answerRevealed);
    if (r.revealStyle === "stretch") {
      sb.querySelectorAll(".stretch-step").forEach((step) => {
        const tier = Number(step.dataset.tier);
        step.classList.toggle("active", tier === state.revealedCount);
        step.classList.toggle("passed", tier < state.revealedCount);
      });
    }

    // Clue Cards
    const row = $("clues-row");
    row.className = `clues-row count-${q.clues.length}`;
    if (rebuildCards || row.children.length === 0) {
      row.innerHTML = "";
      q.clues.forEach((cid, i) => {
        if (i > 0) {
          const plus = document.createElement("div");
          plus.className = "clue-plus";
          plus.textContent = "+";
          row.appendChild(plus);
        }
        const card = document.createElement("div");
        card.className = "clue-card";
        card.dataset.clueIdx = i;
        const ptsText = r.stretchPoints ? `+${r.stretchPoints[i] || 10} PTS` : "CLUE";
        card.innerHTML = `
          <div class="clue-card-inner">
            <div class="clue-face clue-front">
              <img src="assets/clues/${cid}.jpg" alt="Clue ${i + 1}" />
              <span class="clue-badge-num">${i + 1}</span>
              <div class="clue-label-reveal">${escapeHtml(q.breakdown[i] || "")}</div>
            </div>
            <div class="clue-face clue-back">
              <div class="clue-back-q">?</div>
              <div class="clue-back-sub">CLUE #${i + 1} · STRETCH</div>
              <div class="clue-back-pts">${ptsText}</div>
            </div>
          </div>
        `;
        card.addEventListener("click", () => {
          if (card.classList.contains("hidden-clue")) {
            revealUpTo(i + 1);
          }
        });
        row.appendChild(card);
      });
    }

    row.querySelectorAll(".clue-card").forEach((card) => {
      const i = Number(card.dataset.clueIdx);
      const isHidden = i >= state.revealedCount && !state.answerRevealed;
      card.classList.toggle("hidden-clue", isHidden);
      card.classList.toggle("show-label", state.answerRevealed);
    });

    // Buzzer Lock-In Banner + Priority Queue
    const bb = $("buzz-banner");
    if (state.buzzedTeamId && !state.answerRevealed) {
      const bt = getTeam(state.buzzedTeamId);
      bb.style.setProperty("--buzz-color", bt.color);
      const ptsNow = getCurrentStakes().pts;
      const baseLabel = state.buzzedBy ? `${state.buzzedBy} · ${bt.name} (+${ptsNow})` : `${bt.name} (+${ptsNow})`;
      const waiting = (state.buzzQueue || []).slice(1);
      const waitStr = waiting.length
        ? ` | NEXT: ${waiting.map((w, i) => `#${i + 2} ${getTeam(w.teamId)?.name || "T" + w.teamId}`).join(" → ")}`
        : "";
      $("buzz-team-name").textContent = baseLabel + waitStr;
      bb.classList.add("visible");
    } else {
      bb.classList.remove("visible");
    }

    // Hint Banner
    const hb = $("hint-banner");
    hb.textContent = `💡 HINT: ${q.hint}`;
    hb.classList.toggle("visible", state.hintShown && !state.answerRevealed);

    // Answer Banner
    const ab = $("answer-banner");
    const winnersHtml = (state.solvedTeams || []).map((s) => {
      const tm = getTeam(s.teamId);
      const who = s.by ? ` (${escapeHtml(s.by)})` : "";
      return `<span style="display:inline-block;margin:2px 4px;padding:2px 9px;border-radius:999px;background:rgba(16,232,138,0.18);border:1px solid ${tm ? tm.color : "#10e88a"};color:#fff;font-size:0.74rem;vertical-align:middle;">#${s.rank} ${escapeHtml(tm ? tm.name : "T" + s.teamId)}${who} +${s.pts}</span>`;
    }).join("");
    $("answer-word").innerHTML = `${escapeHtml(q.answer)} ${winnersHtml}`;
    $("answer-fact").innerHTML = `<strong>⚡ Why it matters:</strong> ${escapeHtml(q.fact)}`;
    ab.classList.toggle("visible", state.answerRevealed);

    // Dock visibility & contextual buttons
    $("host-dock").classList.toggle("hidden", !state.dockVisible);
    $("btn-toggle-dock").classList.toggle("active", state.dockVisible);

    const stretchBtn = $("dock-stretch");
    const canStretch = r.revealStyle === "stretch" && state.revealedCount < q.clues.length && !state.answerRevealed;
    stretchBtn.style.display = r.revealStyle === "stretch" ? "inline-flex" : "none";
    stretchBtn.disabled = !canStretch;

    $("dock-pass").style.display = "none";
    $("dock-reveal").disabled = state.answerRevealed;
    if (q.isExample) {
      $("dock-next").innerHTML = 'Start R1 → <span class="kbd">→</span>';
    } else if (q.isTiebreaker) {
      $("dock-next").innerHTML = state.tbIndex < TBS.length - 1 ? 'Next TB → <span class="kbd">→</span>' : '🏆 Finale <span class="kbd">→</span>';
    } else {
      $("dock-next").innerHTML = state.qIndex === QS.length - 1
        ? '🏆 Finale <span class="kbd">→</span>'
        : 'Next → <span class="kbd">→</span>';
    }

    renderTimer();
    renderPodiums();
  }

  function renderPodiums() {
    const row = $("podiums-row");
    // Calculate live ranks (only show crown if someone has > 0)
    const maxScore = Math.max(...state.teams.map((t) => t.score));
    const sorted = [...state.teams].sort((a, b) => b.score - a.score);
    const hasTie = sorted.length >= 2 && sorted[0].score === sorted[1].score;
    $("fin-sub").textContent = hasTie
      ? `⚡ TIE DETECTED AT ${sorted[0].score} PTS — Click "Play Tiebreaker" to crown a solo winner!`
      : "Thank you for playing — remember: the cleanest unit of energy is the one you save!";
    const rankOf = (t) => sorted.findIndex((x) => x.score === t.score) + 1;

    row.innerHTML = "";
    state.teams.forEach((t) => {
      const pod = document.createElement("div");
      pod.className = "podium";
      pod.dataset.team = t.id;
      pod.style.setProperty("--t-color", t.color);
      const isLocked = state.lockedTeams.includes(t.id);
      const solvedEntry = (state.solvedTeams || []).find((x) => x.teamId === t.id);
      const isBuzzed = state.buzzedTeamId === t.id;
      const isTurn = !state.buzzedTeamId && state.activeTeamId === t.id;
      if (isLocked) pod.classList.add("locked");
      if (solvedEntry) pod.classList.add("solved");
      if (isBuzzed) pod.classList.add("buzzed");
      if (isTurn) pod.classList.add("is-turn");

      const r = rankOf(t);
      const rankBadge = maxScore > 0 ? (r === 1 ? "👑" : `#${r}`) : "";
      const mobCnt = mobilePlayers.filter((p) => p.teamId === t.id).length;
      const qPos = (state.buzzQueue || []).findIndex((b) => b.teamId === t.id) + 1;
      const topRightBadge = solvedEntry
        ? `<span class="podium-solved-badge">#${solvedEntry.rank} +${solvedEntry.pts}</span>`
        : (qPos > 0 && !state.answerRevealed
            ? `<span class="podium-rank" style="color:#ffb703;">#${qPos}</span>`
            : (!isLocked && rankBadge ? `<span class="podium-rank">${rankBadge}</span>` : ""));

      pod.innerHTML = `
        <span class="podium-key">${t.id}</span>
        ${topRightBadge}
        <div class="podium-name" title="${escapeHtml(t.name)}">${escapeHtml(t.name)}</div>
        <div class="podium-score">${t.score}</div>
        ${mobCnt ? `<span class="podium-mobile-cnt">📱${mobCnt}</span>` : ""}
        <div class="podium-adj">
          <button data-adj="+25" title="Add 25">+25</button>
          <button data-adj="+50" title="Add 50">+50</button>
          <button data-adj="+100" title="Add 100">+100</button>
        </div>
      `;

      pod.addEventListener("click", (e) => {
        if (e.target.dataset.adj) {
          e.stopPropagation();
          adjustScore(t.id, Number(e.target.dataset.adj));
          return;
        }
        if (state.screen === "play") buzzTeam(t.id);
      });

      row.appendChild(pod);
    });
  }

  // ---------- Timer Engine ----------
  function renderTimer() {
    const wrap = $("timer-ring-wrap");
    const num = $("timer-num");
    const lbl = $("timer-label");
    const prog = $("timer-prog-circle");

    num.textContent = state.timerLeft;
    const ratio = state.timerTotal > 0 ? Math.max(0, state.timerLeft / state.timerTotal) : 0;
    prog.style.strokeDasharray = CIRCUMFERENCE.toFixed(2);
    prog.style.strokeDashoffset = (CIRCUMFERENCE * (1 - ratio)).toFixed(2);

    wrap.classList.remove("warning", "danger");
    if (state.timerLeft === 0) {
      wrap.classList.add("danger");
      lbl.textContent = "TIME UP!";
    } else if (state.timerLeft <= 5 && state.timerRunning) {
      wrap.classList.add("danger");
      lbl.textContent = "HURRY!";
    } else if (state.timerLeft <= 10 && state.timerRunning) {
      wrap.classList.add("warning");
      lbl.textContent = "RUNNING";
    } else if (state.timerRunning) {
      lbl.textContent = state.isPass ? "STEAL" : "RUNNING";
    } else if (state.timerLeft < state.timerTotal) {
      lbl.textContent = "PAUSED";
    } else {
      lbl.textContent = state.isPass ? "STEAL" : "READY";
    }

    const txt = state.timerRunning ? "⏸ Pause" : "▶ Start";
    $("btn-timer-toggle").textContent = txt;
    $("dock-timer").innerHTML = `${state.timerRunning ? "⏸ Pause" : "▶ Timer"} <span class="kbd">Space</span>`;

    // Keep live time-band stakes badge synced every second
    const sp = $("hdr-stakes-pill");
    if (sp) {
      const stakes = getCurrentStakes();
      sp.textContent = stakes.label;
      if (!state.buzzedTeamId && (state.solvedTeams || []).length > 0) {
        $("hdr-turn-text").textContent = `${state.solvedTeams.length} SOLVED · NEXT: +${stakes.pts} PTS`;
      }
    }
  }

  function startTimer() {
    if (state.timerRunning || state.answerRevealed) return;
    if (state.timerLeft <= 0) state.timerLeft = state.timerTotal;
    state.timerRunning = true;
    SFX.timerStart();
    renderTimer();
    timerInterval = setInterval(() => {
      state.timerLeft = Math.max(0, state.timerLeft - 1);
      if (state.timerLeft === 0) {
        stopTimer();
        SFX.timeout();
        // Never auto-reveal answer when timer hits 0; host reveals manually via Reveal (R).
        renderStage(false);
      } else if (state.timerLeft <= 5) {
        SFX.urgent();
      } else {
        SFX.tick();
      }
      renderTimer();
      syncHost();
      syncMobileStage();
    }, 1000);
    syncHost();
    syncMobileStage();
  }

  function stopTimer() {
    if (timerInterval) {
      clearInterval(timerInterval);
      timerInterval = null;
    }
    state.timerRunning = false;
  }

  function toggleTimer() {
    if (state.timerRunning) {
      stopTimer();
      renderTimer();
      syncHost();
      syncMobileStage();
    } else {
      startTimer();
    }
  }

  function resetTimer(seconds = null) {
    stopTimer();
    const r = getRound();
    const target = seconds != null ? seconds : (state.isPass ? (r.passTimerSeconds || 10) : r.timerSeconds);
    state.timerTotal = target;
    state.timerLeft = target;
    renderTimer();
    syncHost();
    syncMobileStage();
  }

  // ---------- Gameplay Actions ----------
  function stretchNextClue() {
    const q = getQ();
    if (state.revealedCount >= q.clues.length || state.answerRevealed) return;
    state.revealedCount += 1;
    SFX.stretch();
    renderStage(false);
    saveState();
    syncHost();
    syncMobileStage();
  }

  function revealUpTo(count) {
    const q = getQ();
    const next = Math.min(q.clues.length, Math.max(state.revealedCount, count));
    if (next === state.revealedCount) return;
    state.revealedCount = next;
    SFX.stretch();
    renderStage(false);
    saveState();
    syncHost();
    syncMobileStage();
  }

  function buzzTeam(teamId, byName = "") {
    if (state.answerRevealed) return;
    if (state.lockedTeams.includes(teamId)) return;
    if ((state.solvedTeams || []).some((x) => x.teamId === teamId)) return;
    if (!Array.isArray(state.buzzQueue)) state.buzzQueue = [];
    if (state.buzzQueue.some((b) => b.teamId === teamId)) return;

    state.buzzQueue.push({ teamId, byName });
    if (!state.buzzedTeamId) {
      stopTimer();
      state.buzzedTeamId = teamId;
      state.buzzedBy = byName;
      SFX.buzz(teamId);
    } else {
      SFX.tick();
    }
    renderStage(false);
    syncHost();
    syncMobileStage();
  }

  function cancelBuzz() {
    if (Array.isArray(state.buzzQueue) && state.buzzedTeamId) {
      state.buzzQueue = state.buzzQueue.filter((b) => b.teamId !== state.buzzedTeamId);
    }
    if (state.buzzQueue && state.buzzQueue.length > 0) {
      const nxt = state.buzzQueue[0];
      state.buzzedTeamId = nxt.teamId;
      state.buzzedBy = nxt.byName || "";
    } else {
      state.buzzedTeamId = 0;
      state.buzzedBy = "";
    }
    renderStage(false);
    syncHost();
    syncMobileStage();
  }

  function markCorrect(explicitTeamId = null, fromMobile = false) {
    if (state.answerRevealed) return;
    const q = getQ();
    if (q.isExample) {
      stopTimer();
      state.buzzQueue = [];
      state.buzzedTeamId = 0;
      state.buzzedBy = "";
      revealAnswer(false);
      SFX.correct();
      return;
    }
    const tid = explicitTeamId || state.buzzedTeamId || state.activeTeamId;
    if (!tid) {
      $("timer-label").textContent = "PICK 1–4!";
      return;
    }
    if ((state.solvedTeams || []).some((x) => x.teamId === tid)) return;
    if (state.lockedTeams.includes(tid)) return;

    const rank = state.solvedTeams.length + 1;
    const pts = getCurrentStakes().pts;
    const by = state.buzzedBy || "";
    state.solvedTeams.push({ teamId: tid, rank, pts, by });

    stopTimer();
    adjustScore(tid, pts, true);
    state.buzzQueue = [];
    state.buzzedTeamId = 0;
    state.buzzedBy = "";
    revealAnswer(false);
    SFX.correct();
    launchConfetti(55);
  }

  function markWrong(explicitTeamId = null) {
    if (state.answerRevealed) return;
    const tid = explicitTeamId || state.buzzedTeamId || state.activeTeamId;
    if (!tid) return;

    stopTimer();
    // Zero negative points! Lock out this team for the current question.
    if (!state.lockedTeams.includes(tid)) state.lockedTeams.push(tid);
    state.buzzQueue = (state.buzzQueue || []).filter((b) => b.teamId !== tid);
    SFX.wrong();

    // Automatically move priority to the next team waiting in the buzz queue!
    if (state.buzzQueue.length > 0) {
      const nxt = state.buzzQueue[0];
      state.buzzedTeamId = nxt.teamId;
      state.buzzedBy = nxt.byName || "";
      SFX.buzz(nxt.teamId);
      renderStage(false);
      syncHost();
      syncMobileStage();
      return;
    }

    state.buzzedTeamId = 0;
    state.buzzedBy = "";

    // Never auto-reveal answer even if all teams tried; host reveals with R.
    if (state.timerLeft > 0 && (state.solvedTeams.length + state.lockedTeams.length < state.teams.length) && !state.timerRunning) {
      startTimer();
    } else {
      renderStage(false);
      syncHost();
      syncMobileStage();
    }
  }

  function passToNextTeam(playSound = true) {
    if (state.answerRevealed) return;
    const r = getRound();
    if (r.mode !== "turn") return;
    stopTimer();
    let start = state.activeTeamId || 1;
    let next = 0;
    const totalTeams = state.teams.length;
    for (let step = 1; step <= totalTeams; step++) {
      const candidate = ((start - 1 + step) % totalTeams) + 1;
      if (!state.lockedTeams.includes(candidate)) {
        next = candidate;
        break;
      }
    }
    if (!next) {
      revealAnswer(true);
      return;
    }
    state.activeTeamId = next;
    state.buzzedTeamId = 0;
    state.buzzedBy = "";
    state.isPass = true;
    state.timerTotal = r.passTimerSeconds || 10;
    state.timerLeft = state.timerTotal;
    if (playSound) SFX.pass();
    renderStage(false);
    syncHost();
    syncMobileStage();
  }

  function toggleHint() {
    if (state.answerRevealed) return;
    state.hintShown = !state.hintShown;
    if (state.hintShown) SFX.hint();
    renderStage(false);
    syncHost();
  }

  function revealAnswer(playSound = true) {
    if (state.answerRevealed) return;
    stopTimer();
    const q = getQ();
    state.revealedCount = q.clues.length;
    state.answerRevealed = true;
    state.buzzQueue = [];
    state.buzzedTeamId = 0;
    state.buzzedBy = "";
    if (!q.isExample && !q.isTiebreaker && !state.completedQs.includes(q.id)) state.completedQs.push(q.id);
    if (playSound) SFX.reveal();
    renderStage(false);
    saveState();
    syncHost();
    syncMobileStage();
  }

  function nextQuestion() {
    stopTimer();
    if (state.specialMode === "example") {
      openRoundIntro(1);
      return;
    }
    if (state.specialMode === "tiebreaker") {
      if (state.tbIndex < TBS.length - 1) loadTiebreaker(state.tbIndex + 1);
      else openFinale();
      return;
    }
    const q = getQ();
    // End of Round 1 (Q16) or Round 2 (Q32) -> show Standings intermission!
    if (q.id === 16) {
      openStandings("ROUND 1 COMPLETE", "AFTER SPARK LINK · NO ELIMINATION", "round2");
      return;
    }
    if (q.id === 32) {
      openStandings("ROUND 2 COMPLETE", "AFTER POWER STRETCH · ALL TEAMS ADVANCE", "round3");
      return;
    }
    if (state.qIndex >= QS.length - 1) {
      openFinale();
      return;
    }
    loadQuestion(state.qIndex + 1);
  }

  function prevQuestion() {
    if (state.specialMode === "example") return;
    if (state.specialMode === "tiebreaker") {
      if (state.tbIndex > 0) loadTiebreaker(state.tbIndex - 1);
      else openFinale();
      return;
    }
    if (state.qIndex <= 0) return;
    loadQuestion(state.qIndex - 1, { playAudio: false });
  }

  // ---------- Standings & Finale ----------
  function openStandings(badge = "LIVE LEADERBOARD", title = "CURRENT STANDINGS", nextAction = "stage") {
    stopTimer();
    standingsNextAction = nextAction;
    $("st-badge").textContent = badge;
    $("st-title").textContent = title;

    const sorted = [...state.teams].sort((a, b) => b.score - a.score);
    const hasTie = sorted.length >= 2 && sorted[0].score === sorted[1].score;
    $("fin-sub").textContent = hasTie
      ? `⚡ TIE DETECTED AT ${sorted[0].score} PTS — Click "Play Tiebreaker" to crown a solo winner!`
      : "Thank you for playing — remember: the cleanest unit of energy is the one you save!";
    const medals = ["🥇", "🥈", "🥉", "4", "5", "6"];
    $("standings-list").innerHTML = sorted
      .map((t, i) => `
        <div class="standing-row ${i === 0 && t.score > 0 ? "rank-1" : ""}" style="--t-color:${t.color};">
          <div class="standing-medal">${medals[i]}</div>
          <div class="standing-name">${escapeHtml(t.name)}</div>
          <div class="standing-pts">${t.score} <span style="font-size:0.75rem;color:#9fb3d9;">PTS</span></div>
        </div>
      `)
      .join("");

    const btn = $("btn-st-continue");
    if (nextAction === "round2") btn.textContent = "▶ Start Round 2: Power Stretch";
    else if (nextAction === "round3") btn.textContent = "⚡ Start Round 3: High Voltage";
    else if (nextAction === "finale") btn.textContent = "🏆 Reveal Grand Champions";
    else btn.textContent = "Resume Game →";

    showScreen("standings");
    SFX.standings();
  }

  function openFinale() {
    stopTimer();
    $("fin-title").textContent = state.eventTitle || "ENERGY CONNEXION 2026";
    const sorted = [...state.teams].sort((a, b) => b.score - a.score);
    const hasTie = sorted.length >= 2 && sorted[0].score === sorted[1].score;
    $("fin-sub").textContent = hasTie
      ? `⚡ TIE DETECTED AT ${sorted[0].score} PTS — Click "Play Tiebreaker" to crown a solo winner!`
      : "Thank you for playing — remember: the cleanest unit of energy is the one you save!";

    const p1 = sorted[0], p2 = sorted[1], p3 = sorted[2];
    const order = [
      { team: p2, cls: "p2", crown: "🥈", place: "2ND PLACE" },
      { team: p1, cls: "p1", crown: "👑", place: "CHAMPIONS" },
      { team: p3, cls: "p3", crown: "🥉", place: "3RD PLACE" }
    ];

    $("winner-stage").innerHTML = order
      .map(({ team, cls, crown, place }) => `
        <div class="wpod ${cls}" style="--t-color:${team.color};">
          <div class="wpod-crown">${crown}</div>
          <div class="wpod-place">${place}</div>
          <div class="wpod-name">${escapeHtml(team.name)}</div>
          <div class="wpod-score">${team.score} <span style="font-size:0.7rem;color:#cbd5e1;">PTS</span></div>
        </div>
      `)
      .join("");

    $("finale-others").innerHTML = sorted
      .slice(3)
      .map((t, i) => `
        <div class="finale-chip" style="--t-color:${t.color};">
          #${i + 4} ${escapeHtml(t.name)} · ${t.score} pts
        </div>
      `)
      .join("");

    showScreen("finale");
    SFX.victory();
    launchConfetti(180);
    setTimeout(() => launchConfetti(120), 900);
  }

  // ---------- Question Jump Modal ----------
  function openQGrid() {
    const body = $("qgrid-body");
    body.innerHTML = "";

    const exH = document.createElement("div");
    exH.className = "qgrid-section-title";
    exH.style.color = "#ffb703";
    exH.textContent = "DEMO / BEFORE STARTING";
    body.appendChild(exH);
    const exBtn = document.createElement("button");
    exBtn.className = "btn btn-amber btn-sm";
    exBtn.textContent = "💡 Example Question: SOLAR PANEL (0 pts)";
    exBtn.addEventListener("click", () => {
      $("modal-qgrid").classList.remove("open");
      loadExample();
    });
    body.appendChild(exBtn);

    CFG.rounds.forEach((r) => {
      const h = document.createElement("div");
      h.className = "qgrid-section-title";
      h.style.color = r.accent;
      h.textContent = `${r.code}: ${r.name} (${r.questionCount} questions)`;
      body.appendChild(h);

      const grid = document.createElement("div");
      grid.className = "qgrid";
      QS.filter((q) => q.round === r.id).forEach((q) => {
        const b = document.createElement("button");
        b.className = "qgrid-btn";
        if (!state.specialMode && q.id - 1 === state.qIndex) b.classList.add("current");
        else if (state.completedQs.includes(q.id)) b.classList.add("done");
        if (q.doubleVoltage) b.classList.add("mega");
        b.textContent = q.doubleVoltage ? `${q.id}⚡` : q.id;
        b.title = `Jump to Question ${q.id}`;
        b.addEventListener("click", () => {
          $("modal-qgrid").classList.remove("open");
          loadQuestion(q.id - 1);
        });
        grid.appendChild(b);
      });
      body.appendChild(grid);
    });

    const tbH = document.createElement("div");
    tbH.className = "qgrid-section-title";
    tbH.style.color = "#ff2e93";
    tbH.textContent = "TIEBREAKER BANK (Includes removed R2 questions)";
    body.appendChild(tbH);
    const tbRow = document.createElement("div");
    tbRow.style.display = "flex";
    tbRow.style.flexWrap = "wrap";
    tbRow.style.gap = "8px";
    TBS.forEach((tb, idx) => {
      const b = document.createElement("button");
      b.className = "btn btn-ghost btn-sm";
      b.style.borderColor = "#ff2e93";
      b.textContent = `⚡ ${tb.tbLabel}`;
      b.title = `Launch Tiebreaker ${idx + 1}`;
      b.addEventListener("click", () => {
        $("modal-qgrid").classList.remove("open");
        loadTiebreaker(idx);
      });
      tbRow.appendChild(b);
    });
    body.appendChild(tbRow);

    $("modal-qgrid").classList.add("open");
  }

  // ---------- Dual-Screen Host Console Sync ----------
  function openHostConsole() {
    hostPopup = window.open(
      "host.html",
      "EnergyConnexionHostConsole",
      "width=1020,height=740,menubar=no,toolbar=no,location=no,status=no"
    );
    if (!hostPopup) {
      alert("Pop-up blocked! Please allow pop-ups for this file, or use the built-in bottom Host Dock & host-guide.html.");
      return;
    }
    setTimeout(syncHost, 350);
    setTimeout(syncHost, 900);
  }

  function buildHostPayload() {
    return {
      type: "EC_STATE",
      state: {
        screen: state.screen,
        eventTitle: state.eventTitle,
        companyName: state.companyName,
        teams: state.teams,
        currentRound: state.currentRound,
        qIndex: state.qIndex,
        specialMode: state.specialMode,
        tbIndex: state.tbIndex,
        revealedCount: state.revealedCount,
        answerRevealed: state.answerRevealed,
        hintShown: state.hintShown,
        activeTeamId: state.activeTeamId,
        buzzedTeamId: state.buzzedTeamId,
        buzzedBy: state.buzzedBy,
        isPass: state.isPass,
        lockedTeams: state.lockedTeams,
        solvedTeams: state.solvedTeams,
        buzzQueue: state.buzzQueue,
        timerTotal: state.timerTotal,
        timerLeft: state.timerLeft,
        timerRunning: state.timerRunning,
        completedQs: state.completedQs,
        dockVisible: state.dockVisible,
        muted: SFX.isMuted(),
        stakes: getCurrentStakes(),
        mobilePin: mobileInfo.pin,
        mobilePlayerCount: mobilePlayers.length,
        mobileQueue
      }
    };
  }

  function syncHost() {
    const payload = buildHostPayload();
    if (hostPopup && !hostPopup.closed) {
      try { hostPopup.postMessage(payload, "*"); } catch (_) {}
    }
    if (bc) {
      try { bc.postMessage(payload); } catch (_) {}
    }
  }

  function handleHostCommand(cmd) {
    if (!cmd || cmd.type !== "EC_CMD") return;
    switch (cmd.action) {
      case "PING": syncHost(); break;
      case "TOGGLE_TIMER": toggleTimer(); break;
      case "RESET_TIMER": resetTimer(); break;
      case "STRETCH": stretchNextClue(); break;
      case "PASS": passToNextTeam(); break;
      case "HINT": toggleHint(); break;
      case "REVEAL": revealAnswer(); break;
      case "CORRECT": markCorrect(cmd.teamId || null); break;
      case "WRONG": markWrong(cmd.teamId || null); break;
      case "BUZZ": buzzTeam(cmd.teamId); break;
      case "CANCEL_BUZZ": cancelBuzz(); break;
      case "ADJUST": adjustScore(cmd.teamId, cmd.delta); break;
      case "UNDO": undoLastScore(); break;
      case "NEXT": nextQuestion(); break;
      case "PREV": prevQuestion(); break;
      case "JUMP": loadQuestion(cmd.qIndex); break;
      case "ROUND_INTRO": openRoundIntro(cmd.roundId); break;
      case "BEGIN_ROUND": beginCurrentRound(); break;
      case "STANDINGS": openStandings("LIVE LEADERBOARD", "CURRENT STANDINGS", "stage"); break;
      case "BACK_STAGE": showScreen("play"); renderStage(false); break;
      case "FINALE": openFinale(); break;
      case "TOGGLE_DOCK":
        state.dockVisible = !state.dockVisible;
        renderStage(false);
        syncHost();
        break;
      case "TOGGLE_MUTE":
        toggleMuteAll();
        break;
      case "SET_TURN":
        state.activeTeamId = cmd.teamId;
        state.buzzedTeamId = 0;
        renderStage(false);
        syncHost();
        break;
      case "SFX":
        if (cmd.name && typeof SFX[cmd.name] === "function") {
          SFX[cmd.name](cmd.arg);
        }
        break;
      case "MOBILE_LOBBY":
        openMobileLobby();
        break;
      case "EXAMPLE":
        loadExample();
        break;
      case "TIEBREAKER":
        loadTiebreaker(cmd.tbIndex || 0);
        break;
      case "ACCEPT_MOBILE": {
        const item = mobileQueue[cmd.idx];
        if (item) {
          state.buzzedBy = `${item.avatar} ${item.playerName}`;
          mobileQueue.splice(cmd.idx, 1);
          markCorrect(item.teamId);
        }
        break;
      }
      case "REJECT_MOBILE": {
        const item = mobileQueue[cmd.idx];
        if (item) {
          mobileQueue.splice(cmd.idx, 1);
          markWrong(item.teamId);
        }
        break;
      }
    }
  }

  window.addEventListener("message", (e) => handleHostCommand(e.data));
  if (bc) bc.onmessage = (e) => handleHostCommand(e.data);

  function beginCurrentRound() {
    SFX.nextRound(state.currentRound);
    if (state.currentRound === 1) {
      loadQuestion(state.qIndex < 16 && state.completedQs.some((id) => id <= 16) ? state.qIndex : 0, { playAudio: false });
    } else if (state.currentRound === 2) {
      loadQuestion(state.qIndex >= 16 && state.qIndex < 32 ? state.qIndex : 16, { playAudio: false });
    } else {
      loadQuestion(state.qIndex >= 32 ? state.qIndex : 32, { playAudio: false });
    }
  }

  function toggleMuteAll() {
    const m = SFX.toggleMute();
    $("btn-mute").textContent = m ? "🔇" : "🔊";
    $("btn-mute-home").textContent = m ? "🔇 Muted" : "🔊 Sound";
    syncHost();
  }

  function toggleFullscreen() {
    if (!document.fullscreenElement) {
      document.documentElement.requestFullscreen?.().catch(() => {});
    } else {
      document.exitFullscreen?.().catch(() => {});
    }
  }

  function escapeHtml(str) {
    return String(str)
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;");
  }

  // ---------- Confetti Canvas ----------
  let confettiPieces = [];
  let confettiRaf = null;
  function launchConfetti(count = 80) {
    const canvas = $("confetti-canvas");
    canvas.width = window.innerWidth;
    canvas.height = window.innerHeight;
    const colors = ["#00e5ff", "#ffb703", "#ff2e93", "#10e88a", "#ff5c00", "#ffffff", "#a3e635"];
    for (let i = 0; i < count; i++) {
      confettiPieces.push({
        x: Math.random() * canvas.width,
        y: -20 - Math.random() * 140,
        w: 7 + Math.random() * 7,
        h: 10 + Math.random() * 10,
        vx: (Math.random() - 0.5) * 6,
        vy: 3.2 + Math.random() * 5.2,
        rot: Math.random() * 360,
        vrot: (Math.random() - 0.5) * 14,
        color: colors[i % colors.length],
        life: 140 + Math.random() * 70
      });
    }
    if (!confettiRaf) tickConfetti();
  }

  function tickConfetti() {
    const canvas = $("confetti-canvas");
    const ctx = canvas.getContext("2d");
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    confettiPieces.forEach((p) => {
      p.x += p.vx;
      p.y += p.vy;
      p.vy += 0.08;
      p.rot += p.vrot;
      p.life -= 1;
      ctx.save();
      ctx.translate(p.x, p.y);
      ctx.rotate((p.rot * Math.PI) / 180);
      ctx.globalAlpha = Math.max(0, Math.min(1, p.life / 40));
      ctx.fillStyle = p.color;
      ctx.fillRect(-p.w / 2, -p.h / 2, p.w, p.h);
      ctx.restore();
    });
    confettiPieces = confettiPieces.filter((p) => p.life > 0 && p.y < canvas.height + 40);
    if (confettiPieces.length > 0) {
      confettiRaf = requestAnimationFrame(tickConfetti);
    } else {
      ctx.clearRect(0, 0, canvas.width, canvas.height);
      confettiRaf = null;
    }
  }

  // ---------- Event Wiring ----------
  $("input-event").addEventListener("input", (e) => {
    state.eventTitle = e.target.value.toUpperCase();
    updateHomePill();
    saveState();
  });
  $("input-company").addEventListener("input", (e) => {
    state.companyName = e.target.value.toUpperCase();
    updateHomePill();
    saveState();
  });

  $("btn-start-show").addEventListener("click", () => {
    // Keep renamed team names & titles, reset scores for a fresh show if not resuming
    const ev = state.eventTitle || CFG.defaultEventTitle;
    const co = state.companyName || CFG.defaultCompanyName;
    const names = state.teams.map((t) => t.name);
    state = createFreshState();
    state.eventTitle = ev;
    state.companyName = co;
    state.teams.forEach((t, i) => { t.name = names[i]; });
    state.started = true;
    saveState();
    openRoundIntro(1);
  });

  $("btn-resume-show").addEventListener("click", () => {
    const saved = loadSavedState();
    if (!saved) return;
    state = { ...createFreshState(), ...saved, timerRunning: false };
    loadQuestion(state.qIndex || 0, { playAudio: false });
  });

  $("btn-reset-saved").addEventListener("click", () => {
    if (!confirm("Reset all saved scores and progress to zero?")) return;
    localStorage.removeItem(STORAGE_KEY);
    state = createFreshState();
    renderHome();
  });

  $("btn-begin-round").addEventListener("click", beginCurrentRound);
  $("btn-ri-home").addEventListener("click", () => { renderHome(); showScreen("home"); });

  $("btn-mini-home").addEventListener("click", () => {
    stopTimer();
    renderHome();
    showScreen("home");
  });
  $("btn-q-jump").addEventListener("click", openQGrid);
  $("btn-close-qgrid").addEventListener("click", () => $("modal-qgrid").classList.remove("open"));
  $("btn-jump-finale").addEventListener("click", () => {
    $("modal-qgrid").classList.remove("open");
    openFinale();
  });

  $("btn-show-rules").addEventListener("click", () => openRoundIntro(state.currentRound, false));
  $("btn-standings").addEventListener("click", () => openStandings("LIVE LEADERBOARD", "CURRENT STANDINGS", "stage"));
  $("btn-open-host").addEventListener("click", openHostConsole);
  $("btn-open-host-home").addEventListener("click", openHostConsole);
  $("btn-test-sfx").addEventListener("click", () => SFX.soundCheck());
  $("btn-sfx-board").addEventListener("click", () => $("modal-sfx").classList.add("open"));
  $("btn-close-sfx").addEventListener("click", () => $("modal-sfx").classList.remove("open"));
  document.querySelectorAll("[data-sfx]").forEach((btn) => {
    btn.addEventListener("click", () => {
      const fn = btn.dataset.sfx;
      if (typeof SFX[fn] === "function") SFX[fn](state.currentRound);
    });
  });
  $("btn-toggle-dock").addEventListener("click", () => {
    state.dockVisible = !state.dockVisible;
    renderStage(false);
    syncHost();
  });
  $("btn-shortcuts").addEventListener("click", () => $("modal-shortcuts").classList.add("open"));
  $("btn-close-shortcuts").addEventListener("click", () => $("modal-shortcuts").classList.remove("open"));
  $("btn-mute").addEventListener("click", toggleMuteAll);
  $("btn-mute-home").addEventListener("click", toggleMuteAll);
  $("btn-fs").addEventListener("click", toggleFullscreen);
  $("btn-fs-home").addEventListener("click", toggleFullscreen);

  $("timer-ring-wrap").addEventListener("click", toggleTimer);
  $("btn-timer-toggle").addEventListener("click", toggleTimer);
  $("btn-timer-reset").addEventListener("click", () => resetTimer());

  $("btn-buzz-correct").addEventListener("click", () => markCorrect());
  $("btn-buzz-wrong").addEventListener("click", () => markWrong());
  $("btn-buzz-cancel").addEventListener("click", cancelBuzz);

  $("dock-timer").addEventListener("click", toggleTimer);
  $("dock-stretch").addEventListener("click", stretchNextClue);
  $("dock-pass").addEventListener("click", () => passToNextTeam(true));
  $("dock-hint").addEventListener("click", toggleHint);
  $("dock-correct").addEventListener("click", () => markCorrect());
  $("dock-wrong").addEventListener("click", () => markWrong());
  $("dock-reveal").addEventListener("click", () => revealAnswer(true));
  $("dock-undo").addEventListener("click", undoLastScore);
  $("dock-prev").addEventListener("click", prevQuestion);
  $("dock-next").addEventListener("click", nextQuestion);

  $("btn-st-continue").addEventListener("click", () => {
    if (standingsNextAction === "round2") openRoundIntro(2);
    else if (standingsNextAction === "round3") openRoundIntro(3);
    else if (standingsNextAction === "finale") openFinale();
    else { showScreen("play"); renderStage(false); }
  });
  $("btn-st-back").addEventListener("click", () => { showScreen("play"); renderStage(false); });

  $("btn-demo-home").addEventListener("click", loadExample);
  $("btn-demo-lobby").addEventListener("click", loadExample);
  $("btn-demo-intro").addEventListener("click", loadExample);
  $("btn-fin-tiebreaker").addEventListener("click", () => loadTiebreaker(0));
  $("btn-confetti-again").addEventListener("click", () => { SFX.victory(); launchConfetti(160); });
  $("btn-fin-review").addEventListener("click", () => loadQuestion(QS.length - 1, { playAudio: false }));
  $("btn-fin-home").addEventListener("click", () => { renderHome(); showScreen("home"); });

  // Close modals on backdrop click
  ["modal-qgrid", "modal-shortcuts", "modal-sfx"].forEach((id) => {
    $(id).addEventListener("click", (e) => {
      if (e.target.id === id) $(id).classList.remove("open");
    });
  });

  // Keyboard Shortcuts
  window.addEventListener("keydown", (e) => {
    const tag = (e.target.tagName || "").toLowerCase();
    if (tag === "input" || tag === "textarea") return;

    const key = e.key.toLowerCase();
    if (key === "escape") {
      $("modal-qgrid").classList.remove("open");
      $("modal-shortcuts").classList.remove("open");
      $("modal-sfx").classList.remove("open");
      return;
    }
    if (key === "m") { toggleMuteAll(); return; }
    if (key === "f") { toggleFullscreen(); return; }
    if (key === "h") { openHostConsole(); return; }
    if (e.key === "?") { $("modal-shortcuts").classList.toggle("open"); return; }

    if (state.screen === "round-intro" && (key === "enter" || e.code === "Space")) {
      e.preventDefault();
      beginCurrentRound();
      return;
    }

    if (state.screen === "standings" && (key === "l" || key === "enter")) {
      $("btn-st-continue").click();
      return;
    }

    if (state.screen !== "play") return;

    if (e.code === "Space") { e.preventDefault(); toggleTimer(); }
    else if (key === "t") resetTimer();
    else if (key === "n") stretchNextClue();
    else if (key === "p") passToNextTeam(true);
    else if (key === "i") toggleHint();
    else if (key === "r") revealAnswer(true);
    else if (key === "c") markCorrect();
    else if (key === "x") markWrong();
    else if (key === "z") undoLastScore();
    else if (key === "d") { state.dockVisible = !state.dockVisible; renderStage(false); syncHost(); }
    else if (key === "g") openQGrid();
    else if (key === "l") openStandings("LIVE LEADERBOARD", "CURRENT STANDINGS", "stage");
    else if (e.key === "ArrowRight") nextQuestion();
    else if (e.key === "ArrowLeft") prevQuestion();
    else if (["1", "2", "3", "4"].includes(key)) buzzTeam(Number(key));
  });

  // ---------- Kahoot LAN Mobile Integration ----------
  function normalizeAns(s) {
    return String(s || "")
      .toLowerCase()
      .replace(/[^a-z0-9]/g, "");
  }

  function renderLobby() {
    $("home-player-count").textContent = mobilePlayers.length;
    $("cta-player-count").textContent = mobilePlayers.length;
    $("lobby-total-players").textContent = mobilePlayers.length;

    const customQrHtml = `<img src="assets/custom_join_qr.png" alt="Scan to Join" style="width:100%;height:100%;object-fit:contain;display:block;border-radius:8px;" />`;
    const pinEl = $("lobby-pin");
    if (serverOnline) {
      $("btn-open-lobby-cta").style.display = "inline-flex";
      $("lobby-offline-note").style.display = "none";
      $("lobby-short-url").textContent = mobileInfo.shortUrl || (location.origin + "/join");
      if (document.activeElement !== pinEl) {
        pinEl.value = mobileInfo.pin || "";
      }
      pinEl.disabled = false;
      $("lobby-qr-wrap").innerHTML = (pinCustomized && mobileInfo.qrSvg) ? mobileInfo.qrSvg : customQrHtml;
    } else {
      $("btn-open-lobby-cta").style.display = "none";
      $("lobby-offline-note").style.display = "block";
      $("lobby-short-url").textContent = "Server not running";
      pinEl.value = "OFFLINE";
      pinEl.disabled = true;
      $("lobby-qr-wrap").innerHTML = customQrHtml;
    }

    const grid = $("lobby-teams-grid");
    grid.innerHTML = state.teams.map((t) => {
      const members = mobilePlayers.filter((p) => p.teamId === t.id);
      return `
        <div class="lobby-team-box" style="--tc:${t.color};">
          <div class="lobby-team-hdr">
            <span>${t.id}. ${escapeHtml(t.name)}</span>
            <span style="font-size:0.78rem;color:#fff;">${members.length}</span>
          </div>
          <div class="lobby-pills">
            ${members.length
              ? members.map((m) => `<span class="player-chip">${m.avatar} ${escapeHtml(m.name)}</span>`).join("")
              : `<span style="font-size:0.78rem;color:#64748b;">Waiting for players…</span>`}
          </div>
        </div>
      `;
    }).join("");
  }

  function openMobileLobby() {
    stopTimer();
    renderLobby();
    showScreen("lobby");
  }

  function syncMobileStage() {
    if (!serverOnline) return;
    const q = getQ();
    const r = q.round ? getRound(q.round) : { code: q.isExample ? "DEMO" : "TIEBREAKER", name: q.isExample ? "EXAMPLE" : "FINAL TIEBREAKER", mode: "open", revealStyle: "all" };
    const stakes = getCurrentStakes();
    const payload = {
      screen: state.screen,
      eventTitle: state.eventTitle,
      companyName: state.companyName,
      teams: state.teams,
      currentRound: state.currentRound,
      roundCode: r.code,
      roundName: r.name,
      qIndex: state.qIndex,
      qId: q.id,
      totalQuestions: QS.length,
      mode: r.mode,
      revealStyle: r.revealStyle,
      clues: q.clues.map((cid, i) => ({
        id: cid,
        revealed: state.answerRevealed || i < state.revealedCount
      })),
      answerRevealed: state.answerRevealed,
      revealedAnswer: state.answerRevealed ? q.answer : "",
      fact: state.answerRevealed ? q.fact : "",
      activeTeamId: state.activeTeamId,
      buzzedTeamId: state.buzzedTeamId,
      buzzedBy: state.buzzedBy,
      isPass: state.isPass,
      lockedTeams: state.lockedTeams,
      solvedTeams: state.solvedTeams,
      buzzQueue: state.buzzQueue,
      timerTotal: state.timerTotal,
      timerLeft: state.timerLeft,
      timerRunning: state.timerRunning,
      stakesLabel: stakes.label,
      doubleVoltage: !!q.doubleVoltage
    };
    fetch("/api/stage/state", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload)
    }).catch(() => {});
  }

  async function initKahootBridge() {
    if (!location.protocol.startsWith("http")) {
      renderLobby();
      return;
    }
    try {
      const info = await fetch("/api/info").then((r) => r.json());
      if (!info || !info.ok) return;
      serverOnline = true;
      mobileInfo = info;
      mobilePlayers = info.players || [];
      renderLobby();
      syncMobileStage();

      if (stageES) stageES.close();
      stageES = new EventSource("/api/events?role=stage");

      stageES.addEventListener("players", (e) => {
        try {
          const prevCount = mobilePlayers.length;
          const d = JSON.parse(e.data);
          mobilePlayers = d.players || [];
          if (mobilePlayers.length > prevCount && state.screen === "lobby") {
            SFX.hint();
          }
          renderLobby();
          if (state.screen === "play") renderPodiums();
          syncHost();
        } catch (_) {}
      });

      stageES.addEventListener("buzz_attempt", (e) => {
        try {
          const evt = JSON.parse(e.data);
          if (state.screen === "play" && !state.answerRevealed) {
            buzzTeam(evt.teamId, `${evt.avatar} ${evt.playerName}`);
          }
        } catch (_) {}
      });

      stageES.addEventListener("mobile_answer", (e) => {
        try {
          const evt = JSON.parse(e.data);
          if (state.screen !== "play" || state.answerRevealed) return;
          const q = getQ();
          if (evt.qId && evt.qId !== q.id) return;
          if (state.lockedTeams.includes(evt.teamId)) return;
          if ((state.solvedTeams || []).some((x) => x.teamId === evt.teamId)) return;

          const normGuess = normalizeAns(evt.text);
          const accepted = [q.answer, ...(q.aliases || [])].map(normalizeAns);
          if (normGuess && accepted.includes(normGuess)) {
            state.buzzedBy = `${evt.avatar} ${evt.playerName}`;
            markCorrect(evt.teamId, true);
          } else {
            mobileQueue.push(evt);
            if (mobileQueue.length > 8) mobileQueue.shift();
            SFX.flip();
            syncHost();
          }
        } catch (_) {}
      });
    } catch (_) {
      serverOnline = false;
      renderLobby();
    }
  }

  $("btn-mobile-lobby").addEventListener("click", openMobileLobby);
  $("btn-open-lobby-cta").addEventListener("click", openMobileLobby);
  $("btn-lobby-back").addEventListener("click", () => { renderHome(); showScreen("home"); });
  $("btn-lobby-start").addEventListener("click", () => {
    const ev = state.eventTitle || CFG.defaultEventTitle;
    const co = state.companyName || CFG.defaultCompanyName;
    const names = state.teams.map((t) => t.name);
    state = createFreshState();
    state.eventTitle = ev;
    state.companyName = co;
    state.teams.forEach((t, i) => { t.name = names[i]; });
    state.started = true;
    saveState();
    openRoundIntro(1);
  });
  let pinSaveTimer = null;
  async function commitCustomPin(rawVal) {
    if (!serverOnline) return;
    const clean = String(rawVal || "").replace(/\D/g, "").slice(0, 6);
    if (clean.length < 4 || clean === mobileInfo.pin) return;
    const res = await fetch("/api/lobby/pin", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ pin: clean })
    }).then((r) => r.json()).catch(() => null);
    if (res && res.ok) {
      pinCustomized = true;
      mobileInfo = res;
      renderLobby();
      syncHost();
    }
  }
  $("lobby-pin").addEventListener("input", (e) => {
    const clean = e.target.value.replace(/\D/g, "").slice(0, 6);
    if (e.target.value !== clean) e.target.value = clean;
    clearTimeout(pinSaveTimer);
    if (clean.length >= 4) {
      pinSaveTimer = setTimeout(() => commitCustomPin(clean), 250);
    }
  });
  $("lobby-pin").addEventListener("blur", (e) => {
    const clean = e.target.value.replace(/\D/g, "").slice(0, 6);
    if (clean.length >= 4) {
      commitCustomPin(clean);
    } else if (serverOnline) {
      e.target.value = mobileInfo.pin || "";
    }
  });
  $("lobby-pin").addEventListener("keydown", (e) => {
    if (e.key === "Enter") {
      e.target.blur();
    }
  });

  $("btn-shuffle-teams").addEventListener("click", async () => {
    if (!serverOnline) return;
    const res = await fetch("/api/lobby/shuffle", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: "{}"
    }).then((r) => r.json()).catch(() => null);
    if (res && res.ok) {
      mobilePlayers = res.players || [];
      SFX.stretch();
      renderLobby();
      syncHost();
    }
  });
  $("btn-rotate-pin").addEventListener("click", async () => {
    if (!serverOnline) return;
    if (!confirm("Generate a new Game PIN and clear joined players?")) return;
    const res = await fetch("/api/lobby/reset", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ rotatePin: true })
    }).then((r) => r.json()).catch(() => null);
    if (res && res.ok) {
      pinCustomized = true;
      mobileInfo = res;
      mobilePlayers = [];
      renderLobby();
      syncHost();
    }
  });

  // ---------- Boot ----------
  const saved = loadSavedState();
  if (saved) {
    state.eventTitle = saved.eventTitle || CFG.defaultEventTitle;
    state.companyName = saved.companyName || CFG.defaultCompanyName;
    state.teams = saved.teams.map((t, i) => ({ ...CFG.defaultTeams[i], name: t.name, score: 0 }));
  }
  renderHome();
  preloadUpcoming(0);
  initKahootBridge();
})();
