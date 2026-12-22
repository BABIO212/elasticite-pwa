(() => {
  "use strict";

  const STORAGE_KEY = "mecapath_state_v1";
  const DATA_URL = "./data.json";
  const OPTION_KEYS = ["A", "B", "C", "D", "E", "F"];
  const OFFSET_PATTERN = ["offset-center", "offset-right", "offset-center", "offset-left"];

  const ICONS = {
    compress: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M4 12h6m0 0-2.5-2.5M10 12l-2.5 2.5"/><path d="M20 12h-6m0 0 2.5-2.5M14 12l2.5 2.5"/><path d="M12 5v14"/></svg>`,
    spring: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M3 12h2l2-5 3 10 3-10 3 10 2-5h3"/></svg>`,
    cube: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round"><path d="M12 2 3 7v10l9 5 9-5V7l-9-5Z"/><path d="m3 7 9 5 9-5M12 12v10"/></svg>`,
    lock: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><rect x="5" y="11" width="14" height="10" rx="2"/><path d="M8 11V7a4 4 0 0 1 8 0v4"/></svg>`,
    check: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"><path d="m5 12.5 4.5 4.5L19 7.5"/></svg>`,
    x: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"><path d="M18 6 6 18M6 6l12 12"/></svg>`,
    play: `<svg viewBox="0 0 24 24" fill="currentColor"><path d="M8 5v14l11-7Z"/></svg>`,
    trophy: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M6 9H4.5a2.5 2.5 0 0 1 0-5H6M18 9h1.5a2.5 2.5 0 0 0 0-5H18M4 22h16M10 14.66V17c0 .55-.47.98-.97 1.21C7.85 18.75 7 20.24 7 22M14 14.66V17c0 .55.47.98.97 1.21C16.15 18.75 17 20.24 17 22M18 2H6v7a6 6 0 0 0 12 0V2Z"/></svg>`,
    book: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round"><path d="M4 19.5A2.5 2.5 0 0 1 6.5 17H20"/><path d="M6.5 2H20v20H6.5A2.5 2.5 0 0 1 4 19.5v-15A2.5 2.5 0 0 1 6.5 2Z"/></svg>`,
    external: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M18 13v6a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h6M15 3h6v6M10 14 21 3"/></svg>`,
    star: `<svg viewBox="0 0 24 24" fill="currentColor"><path d="M12 2.5 14.9 8.4l6.5.9-4.7 4.6 1.1 6.5L12 17.3l-5.8 3.1 1.1-6.5L2.6 9.3l6.5-.9L12 2.5Z"/></svg>`
  };

  /* ------------------------------------------------------------------------
     State & DOM References
     ------------------------------------------------------------------------ */
  let courseData = null;
  let flatLessons = [];
  let userState = loadState();
  let deferredInstallPrompt = null;
  let toastTimer = null;
  let resizeObserver = null;

  let session = null; // Active lesson session state

  const dom = {
    header: document.getElementById("app-header"),
    appTitle: document.getElementById("app-title"),
    moduleBadge: document.getElementById("module-badge"),
    streakPill: document.getElementById("stat-streak"),
    xpPill: document.getElementById("stat-xp"),
    streakCount: document.getElementById("streak-count"),
    xpCount: document.getElementById("xp-count"),
    themeToggle: document.getElementById("theme-toggle"),
    metaThemeColor: document.getElementById("meta-theme-color"),

    loadingView: document.getElementById("loading-view"),
    errorView: document.getElementById("error-view"),
    retryLoadBtn: document.getElementById("retry-load-btn"),

    mapView: document.getElementById("map-view"),
    offlineBanner: document.getElementById("offline-banner"),
    progressLabel: document.getElementById("progress-label"),
    progressValue: document.getElementById("progress-value"),
    overallProgressBar: document.getElementById("overall-progress-bar"),
    overallProgressFill: document.getElementById("overall-progress-fill"),
    chaptersContainer: document.getElementById("chapters-container"),
    installBtn: document.getElementById("install-btn"),
    installBtnLabel: document.getElementById("install-btn-label"),
    resetBtn: document.getElementById("reset-btn"),

    lessonView: document.getElementById("lesson-view"),
    exitLessonBtn: document.getElementById("exit-lesson-btn"),
    lessonProgressBar: document.getElementById("lesson-progress-bar"),
    lessonProgressFill: document.getElementById("lesson-progress-fill"),
    lessonStepLabel: document.getElementById("lesson-step-label"),
    lessonStage: document.getElementById("lesson-stage"),
    lessonFooter: document.getElementById("lesson-footer"),
    feedbackBanner: document.getElementById("feedback-banner"),
    lessonActionBtn: document.getElementById("lesson-action-btn"),

    toast: document.getElementById("toast")
  };

  /* ------------------------------------------------------------------------
     Helpers
     ------------------------------------------------------------------------ */
  function el(tag, className, text) {
    const node = document.createElement(tag);
    if (className) node.className = className;
    if (text !== undefined && text !== null) node.textContent = text;
    return node;
  }

  // Isolates inline Latin/math/unit runs inside RTL Arabic prose so equations never reverse
  function appendBidiText(container, text) {
    if (!text) return container;
    const str = String(text);
    const re = /[A-Za-z0-9σενΔ₀₁₂₃₄₅₆₇₈₉²³µ]+(?:[ \t]+(?:[=·/*+\-][ \t]+)?[A-Za-z0-9σενΔ₀₁₂₃₄₅₆₇₈₉²³µ/]+|[=·/*+\-][A-Za-z0-9σενΔ₀₁₂₃₄₅₆₇₈₉²³µ/]+)*/g;
    let lastIndex = 0;
    let match;
    while ((match = re.exec(str)) !== null) {
      if (match.index > lastIndex) {
        container.appendChild(document.createTextNode(str.slice(lastIndex, match.index)));
      }
      const bdi = document.createElement("bdi");
      bdi.dir = "ltr";
      bdi.className = "inline-math";
      bdi.textContent = match[0];
      container.appendChild(bdi);
      lastIndex = match.index + match[0].length;
    }
    if (lastIndex < str.length) {
      container.appendChild(document.createTextNode(str.slice(lastIndex)));
    }
    return container;
  }

  function syncFooterOffset() {
    requestAnimationFrame(() => {
      const h = dom.lessonFooter ? dom.lessonFooter.offsetHeight : 110;
      dom.lessonStage.style.setProperty("--footer-h", `${h}px`);
    });
  }

  function ui(key, fallback = "") {
    return (courseData && courseData.meta && courseData.meta.ui && courseData.meta.ui[key]) || fallback;
  }

  function getLocalDateStr(offsetDays = 0) {
    const d = new Date();
    d.setDate(d.getDate() + offsetDays);
    const y = d.getFullYear();
    const m = String(d.getMonth() + 1).padStart(2, "0");
    const day = String(d.getDate()).padStart(2, "0");
    return `${y}-${m}-${day}`;
  }

  function getDefaultTheme() {
    return window.matchMedia && window.matchMedia("(prefers-color-scheme: dark)").matches
      ? "dark"
      : "light";
  }

  function loadState() {
    const base = {
      xp: 0,
      streak: 0,
      lastActiveDate: null,
      completedLessons: [],
      theme: getDefaultTheme()
    };
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (!raw) return base;
      const parsed = JSON.parse(raw);
      return {
        xp: Number.isFinite(parsed.xp) ? parsed.xp : 0,
        streak: Number.isFinite(parsed.streak) ? parsed.streak : 0,
        lastActiveDate: typeof parsed.lastActiveDate === "string" ? parsed.lastActiveDate : null,
        completedLessons: Array.isArray(parsed.completedLessons) ? parsed.completedLessons : [],
        theme: parsed.theme === "dark" || parsed.theme === "light" ? parsed.theme : base.theme
      };
    } catch {
      return base;
    }
  }

  function saveState() {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(userState));
    } catch {
      // Ignore storage quota errors cleanly
    }
  }

  function getActiveStreak() {
    if (!userState.lastActiveDate || userState.streak <= 0) return 0;
    const today = getLocalDateStr(0);
    const yesterday = getLocalDateStr(-1);
    return userState.lastActiveDate === today || userState.lastActiveDate === yesterday
      ? userState.streak
      : 0;
  }

  function recordDailyActivity() {
    const today = getLocalDateStr(0);
    const yesterday = getLocalDateStr(-1);
    if (userState.lastActiveDate === today) {
      return;
    }
    if (userState.lastActiveDate === yesterday) {
      userState.streak = Math.max(1, userState.streak + 1);
    } else {
      userState.streak = 1;
    }
    userState.lastActiveDate = today;
  }

  function applyTheme(theme) {
    document.documentElement.setAttribute("data-theme", theme);
    if (dom.metaThemeColor) {
      dom.metaThemeColor.setAttribute("content", theme === "dark" ? "#0f151b" : "#1e9e63");
    }
    userState.theme = theme;
    saveState();
  }

  function showToast(message) {
    if (toastTimer) clearTimeout(toastTimer);
    dom.toast.textContent = message;
    dom.toast.hidden = false;
    toastTimer = setTimeout(() => {
      dom.toast.hidden = true;
    }, 2400);
  }

  function playTone(type) {
    const AudioCtx = window.AudioContext || window.webkitAudioContext;
    if (!AudioCtx) return;
    try {
      const ctx = new AudioCtx();
      const now = ctx.currentTime;
      const playNote = (freq, start, duration, wave = "sine", gainVal = 0.08) => {
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = wave;
        osc.frequency.setValueAtTime(freq, now + start);
        gain.gain.setValueAtTime(0.001, now + start);
        gain.gain.exponentialRampToValueAtTime(gainVal, now + start + 0.02);
        gain.gain.exponentialRampToValueAtTime(0.001, now + start + duration);
        osc.connect(gain);
        gain.connect(ctx.destination);
        osc.start(now + start);
        osc.stop(now + start + duration + 0.02);
      };

      if (type === "correct") {
        playNote(523.25, 0, 0.14, "triangle", 0.09);
        playNote(659.25, 0.08, 0.22, "triangle", 0.09);
      } else if (type === "wrong") {
        playNote(220, 0, 0.18, "sawtooth", 0.05);
        playNote(185, 0.1, 0.22, "sawtooth", 0.05);
      } else if (type === "complete") {
        playNote(523.25, 0, 0.15, "triangle", 0.09);
        playNote(659.25, 0.1, 0.15, "triangle", 0.09);
        playNote(783.99, 0.2, 0.28, "triangle", 0.1);
      }
      setTimeout(() => ctx.close().catch(() => {}), 800);
    } catch {
      // Silently ignore audio restrictions
    }
  }

  /* ------------------------------------------------------------------------
     Data Loading & Course Helpers
     ------------------------------------------------------------------------ */
  async function loadCourseData() {
    dom.loadingView.hidden = false;
    dom.errorView.hidden = true;
    dom.header.hidden = true;
    dom.mapView.hidden = true;
    dom.lessonView.hidden = true;

    try {
      const response = await fetch(DATA_URL, { cache: "no-store" });
      if (!response.ok) throw new Error(`HTTP ${response.status}`);
      const json = await response.json();
      if (!json || !Array.isArray(json.chapters)) {
        throw new Error("Invalid data.json structure");
      }

      courseData = json;
      flatLessons = [];
      json.chapters.forEach((chapter) => {
        (chapter.lessons || []).forEach((lesson) => {
          flatLessons.push({ chapter, lesson });
        });
      });

      hydrateHeaderAndChrome();
      showMapView();
    } catch (err) {
      console.error("Failed to load data.json:", err);
      dom.loadingView.hidden = true;
      dom.errorView.hidden = false;
    }
  }

  function hydrateHeaderAndChrome() {
    const meta = courseData.meta || {};
    const title = meta.appTitle || "App";
    document.title = meta.moduleTitle ? `${title} — ${meta.moduleTitle}` : title;
    dom.appTitle.textContent = title;
    dom.moduleBadge.innerHTML = "";
    if (meta.moduleTitle) {
      dom.moduleBadge.appendChild(el("span", "fr", meta.moduleTitle));
    }
    if (meta.moduleTitle && meta.moduleTitleAr) {
      dom.moduleBadge.appendChild(el("span", "", "·"));
    }
    if (meta.moduleTitleAr) {
      dom.moduleBadge.appendChild(el("span", "ar", meta.moduleTitleAr));
    }

    dom.progressLabel.textContent = ui("progressLabel", "Progression");
    dom.installBtnLabel.textContent = ui("installApp", "Installer");
    dom.resetBtn.textContent = ui("resetProgress", "Réinitialiser");
    dom.offlineBanner.textContent = ui("offlineNotice", "Mode hors ligne");
    updateOfflineBanner();
  }

  function updateOfflineBanner() {
    dom.offlineBanner.hidden = navigator.onLine !== false;
  }

  function getLessonStatus(globalIndex, lessonId) {
    if (userState.completedLessons.includes(lessonId)) return "completed";
    if (globalIndex === 0) return "unlocked";
    const prevLessonId = flatLessons[globalIndex - 1].lesson.id;
    return userState.completedLessons.includes(prevLessonId) ? "unlocked" : "locked";
  }

  function updateStatsUI(bump = false) {
    dom.streakCount.textContent = String(getActiveStreak());
    dom.xpCount.textContent = String(userState.xp);

    if (bump) {
      dom.streakPill.classList.remove("bump");
      dom.xpPill.classList.remove("bump");
      void dom.xpPill.offsetWidth;
      dom.streakPill.classList.add("bump");
      dom.xpPill.classList.add("bump");
    }

    const total = flatLessons.length || 1;
    const completed = flatLessons.filter((item) =>
      userState.completedLessons.includes(item.lesson.id)
    ).length;
    const pct = Math.round((completed / total) * 100);

    dom.progressValue.textContent = `${completed} / ${total} (${pct}%)`;
    dom.overallProgressBar.setAttribute("aria-valuenow", String(pct));
    dom.overallProgressFill.style.width = `${pct}%`;
  }

  /* ------------------------------------------------------------------------
     View 1: Vertical Path / Map View
     ------------------------------------------------------------------------ */
  function showMapView(bumpStats = false) {
    session = null;
    dom.loadingView.hidden = true;
    dom.errorView.hidden = true;
    dom.lessonView.hidden = true;
    dom.header.hidden = false;
    dom.mapView.hidden = false;

    updateStatsUI(bumpStats);
    renderPathMap();
  }

  function renderPathMap() {
    dom.chaptersContainer.innerHTML = "";
    let globalIndex = 0;

    courseData.chapters.forEach((chapter) => {
      const section = el("section", "chapter-section");

      // Chapter Banner
      const banner = el("div", "chapter-banner");
      const eyebrow = el("div", "chapter-eyebrow");
      eyebrow.appendChild(
        el("span", "fr", `${ui("chapterPrefix", "Chapitre")} ${chapter.number}`)
      );
      if (ui("chapterPrefixAr")) {
        eyebrow.appendChild(el("span", "ar", `${ui("chapterPrefixAr")} ${chapter.number}`));
      }
      banner.appendChild(eyebrow);

      const chTitle = el("h2", "chapter-title fr", chapter.title);
      banner.appendChild(chTitle);
      if (chapter.titleAr) {
        banner.appendChild(el("p", "chapter-title-ar ar", chapter.titleAr));
      }
      if (chapter.descriptionAr) {
        banner.appendChild(el("p", "chapter-desc-ar ar", chapter.descriptionAr));
      }
      section.appendChild(banner);

      // Vertical Winding Lesson Path
      const path = el("div", "lesson-path");
      const svgNS = "http://www.w3.org/2000/svg";
      const connectorSvg = document.createElementNS(svgNS, "svg");
      connectorSvg.classList.add("path-connectors");
      connectorSvg.setAttribute("aria-hidden", "true");
      path.appendChild(connectorSvg);

      (chapter.lessons || []).forEach((lesson, idx) => {
        const status = getLessonStatus(globalIndex, lesson.id);
        const offsetClass = OFFSET_PATTERN[idx % OFFSET_PATTERN.length];
        const row = el("div", `node-row ${offsetClass} is-${status}`);
        if (status === "unlocked") row.classList.add("is-active");

        if (status === "unlocked") {
          row.appendChild(el("div", "node-callout", ui("startLesson", "Commencer")));
        }

        const wrap = el("div", "lesson-node-wrap");
        if (status !== "locked") {
          wrap.appendChild(el("span", "node-ring"));
        }

        const btn = el("button", `lesson-node ${status}`);
        btn.type = "button";
        btn.id = `node-${lesson.id}`;
        btn.setAttribute(
          "aria-label",
          status === "locked"
            ? `${lesson.title} — ${ui("lockedLabel", "Locked")}`
            : `${lesson.title}`
        );

        const iconKey = status === "locked" ? "lock" : (lesson.icon && ICONS[lesson.icon] ? lesson.icon : "cube");
        btn.innerHTML = status === "completed" ? ICONS.star : ICONS[iconKey];

        if (status === "completed") {
          const badge = el("span", "node-check-badge");
          badge.innerHTML = ICONS.check;
          btn.appendChild(badge);
        }

        const capturedLesson = lesson;
        const capturedChapter = chapter;
        btn.addEventListener("click", () => {
          if (status === "locked") {
            showToast(ui("lockedLabel", "Terminez la leçon précédente"));
            return;
          }
          startLesson(capturedChapter, capturedLesson, status === "completed");
        });

        wrap.appendChild(btn);
        row.appendChild(wrap);

        const caption = el("div", "node-caption");
        caption.appendChild(el("span", "node-title-fr fr", lesson.title));
        if (lesson.titleAr) {
          caption.appendChild(el("span", "node-title-ar ar", lesson.titleAr));
        }
        row.appendChild(caption);

        path.appendChild(row);
        globalIndex += 1;
      });

      section.appendChild(path);
      dom.chaptersContainer.appendChild(section);
    });

    requestAnimationFrame(drawPathConnectors);
    observePathResize();
  }

  function drawPathConnectors() {
    const svgNS = "http://www.w3.org/2000/svg";
    const paths = dom.chaptersContainer.querySelectorAll(".lesson-path");

    paths.forEach((path) => {
      const svg = path.querySelector(".path-connectors");
      const nodes = path.querySelectorAll(".lesson-node");
      if (!svg || nodes.length < 2) return;

      const pRect = path.getBoundingClientRect();
      svg.setAttribute("viewBox", `0 0 ${pRect.width} ${pRect.height}`);
      svg.innerHTML = "";

      for (let i = 0; i < nodes.length - 1; i += 1) {
        const a = nodes[i].getBoundingClientRect();
        const b = nodes[i + 1].getBoundingClientRect();
        const x1 = a.left + a.width / 2 - pRect.left;
        const y1 = a.top + a.height / 2 - pRect.top;
        const x2 = b.left + b.width / 2 - pRect.left;
        const y2 = b.top + b.height / 2 - pRect.top;
        const midY = (y1 + y2) / 2;

        const isCompletedEdge = nodes[i].classList.contains("completed");
        const curve = document.createElementNS(svgNS, "path");
        curve.setAttribute("d", `M ${x1} ${y1} C ${x1} ${midY}, ${x2} ${midY}, ${x2} ${y2}`);
        curve.setAttribute("fill", "none");
        curve.setAttribute(
          "stroke",
          isCompletedEdge ? "var(--amber)" : "var(--border-strong)"
        );
        curve.setAttribute("stroke-width", "6");
        curve.setAttribute("stroke-linecap", "round");
        if (!isCompletedEdge) {
          curve.setAttribute("stroke-dasharray", "8 10");
        }
        svg.appendChild(curve);
      }
    });
  }

  function observePathResize() {
    if (resizeObserver) resizeObserver.disconnect();
    if (!("ResizeObserver" in window)) return;
    resizeObserver = new ResizeObserver(() => {
      if (!dom.mapView.hidden) drawPathConnectors();
    });
    resizeObserver.observe(dom.chaptersContainer);
  }

  /* ------------------------------------------------------------------------
     View 2: Lesson Flow (Concept -> MCQ Quiz -> Feedback -> Complete)
     ------------------------------------------------------------------------ */
  function startLesson(chapter, lesson, isReview) {
    const queue = (lesson.questions || []).map((q) => ({ question: q, isRetry: false }));
    session = {
      chapter,
      lesson,
      isReview,
      phase: lesson.concept ? "concept" : "quiz",
      queue,
      queueIndex: 0,
      selectedOptionId: null,
      checked: false,
      lastCorrect: false,
      firstAttemptTotal: queue.length,
      firstAttemptCorrect: 0,
      seenIds: new Set(),
      xpAwarded: 0
    };

    dom.header.hidden = true;
    dom.mapView.hidden = true;
    dom.lessonView.hidden = false;
    window.scrollTo({ top: 0, behavior: "instant" });

    renderLessonStep();
  }

  function updateLessonProgress() {
    let pct = 0;
    let label = "";
    const total = Math.max(1, session.firstAttemptTotal);

    if (session.phase === "concept") {
      pct = 8;
      label = "Intro";
    } else if (session.phase === "quiz") {
      const done = session.queueIndex + (session.checked && session.lastCorrect ? 1 : 0);
      pct = Math.min(95, Math.round(12 + (done / Math.max(1, session.queue.length)) * 83));
      label = `${Math.min(session.queueIndex + 1, session.queue.length)}/${session.queue.length}`;
    } else {
      pct = 100;
      label = `${total}/${total}`;
    }

    dom.lessonProgressBar.setAttribute("aria-valuenow", String(pct));
    dom.lessonProgressFill.style.width = `${pct}%`;
    dom.lessonStepLabel.textContent = label;
  }

  function resetFooter() {
    dom.lessonFooter.classList.remove("is-correct", "is-wrong");
    dom.feedbackBanner.hidden = true;
    dom.feedbackBanner.innerHTML = "";
    dom.lessonActionBtn.className = "btn btn-primary btn-block";
    dom.lessonActionBtn.disabled = false;
    syncFooterOffset();
  }

  function renderLessonStep() {
    updateLessonProgress();
    resetFooter();
    dom.lessonStage.innerHTML = "";

    if (session.phase === "concept") {
      renderConceptStep();
    } else if (session.phase === "quiz") {
      renderQuizStep();
    } else {
      renderCompleteStep();
    }
  }

  function renderConceptStep() {
    const c = session.lesson.concept;
    const card = el("article", "concept-card step-enter");

    // Eyebrow
    const eyebrow = el("div", "eyebrow-row");
    const badge = el("span", "concept-badge");
    badge.innerHTML = ICONS.book;
    badge.appendChild(el("span", "", ui("conceptLabel", "Concept clé")));
    eyebrow.appendChild(badge);
    card.appendChild(eyebrow);

    // Term (FR + AR)
    const termBlock = el("div", "concept-term-block");
    termBlock.appendChild(el("h2", "concept-term-fr fr", c.termFr));
    if (c.termAr) termBlock.appendChild(el("p", "concept-term-ar ar", c.termAr));
    if (c.summaryFr) termBlock.appendChild(el("p", "concept-summary-fr fr", c.summaryFr));
    card.appendChild(termBlock);

    // Formula Block (strict LTR)
    if (c.formula) {
      const fBlock = el("div", "formula-block");
      const fHeader = el("div", "formula-header");
      fHeader.appendChild(el("span", "", ui("formulaLabel", "Formule")));
      fBlock.appendChild(fHeader);

      fBlock.appendChild(el("div", "formula-expr", c.formula));

      if (Array.isArray(c.formulaLegend) && c.formulaLegend.length > 0) {
        const legend = el("div", "formula-legend");
        c.formulaLegend.forEach((item) => {
          const row = el("div", "legend-item");
          row.appendChild(el("span", "legend-sym", item.symbol));
          const desc = el("div", "legend-desc");
          if (item.meaningFr) desc.appendChild(el("span", "legend-fr fr", item.meaningFr));
          if (item.meaningAr) desc.appendChild(el("span", "legend-ar ar", item.meaningAr));
          row.appendChild(desc);
          legend.appendChild(row);
        });
        fBlock.appendChild(legend);
      }
      card.appendChild(fBlock);
    }

    // Arabic Explanation
    if (c.explanationAr) {
      const expEl = el("p", "concept-explanation-ar ar");
      appendBidiText(expEl, c.explanationAr);
      card.appendChild(expEl);
    }

    // Optional YouTube link button
    if (c.videoUrl) {
      const link = el("a", "video-link-btn");
      link.href = c.videoUrl;
      link.target = "_blank";
      link.rel = "noopener noreferrer";

      const left = el("div", "video-link-left");
      const yt = el("span", "yt-badge");
      yt.innerHTML = ICONS.play;
      left.appendChild(yt);

      const textWrap = el("div", "video-link-text");
      textWrap.appendChild(el("span", "fr", c.videoLabel || ui("watchVideo", "Voir la vidéo")));
      if (ui("watchVideoAr")) {
        textWrap.appendChild(el("span", "video-link-sub ar", ui("watchVideoAr")));
      }
      left.appendChild(textWrap);
      link.appendChild(left);

      const ext = el("span", "icon");
      ext.innerHTML = ICONS.external;
      link.appendChild(ext);
      card.appendChild(link);
    }

    dom.lessonStage.appendChild(card);

    // Bottom button label
    const btnText = [ui("startQuiz", "Passer au quiz"), ui("startQuizAr")].filter(Boolean).join(" · ");
    dom.lessonActionBtn.textContent = btnText;
  }

  function renderQuizStep() {
    const entry = session.queue[session.queueIndex];
    const q = entry.question;
    session.selectedOptionId = null;
    session.checked = false;
    session.lastCorrect = false;

    const wrapper = el("div", "quiz-wrapper step-enter");

    if (entry.isRetry) {
      wrapper.appendChild(el("span", "retry-pill", ui("retryBadge", "À revoir")));
    }

    const qBox = el("div", "question-box");
    qBox.appendChild(el("h2", "question-fr fr", q.promptFr));
    if (q.promptAr) {
      const promptEl = el("p", "question-ar ar");
      appendBidiText(promptEl, q.promptAr);
      qBox.appendChild(promptEl);
    }
    if (q.formula) {
      qBox.appendChild(el("div", "question-formula", q.formula));
    }
    wrapper.appendChild(qBox);

    const list = el("div", "options-list");
    list.setAttribute("role", "radiogroup");
    list.setAttribute("aria-label", q.promptFr);

    (q.options || []).forEach((opt, idx) => {
      const btn = el("button", "option-card");
      btn.type = "button";
      btn.dataset.optionId = opt.id;
      btn.setAttribute("role", "radio");
      btn.setAttribute("aria-checked", "false");

      btn.appendChild(el("span", "option-key", OPTION_KEYS[idx] || String(idx + 1)));

      const textClass = opt.isFormula ? "option-text mono" : (opt.lang === "ar" ? "option-text ar" : "option-text fr");
      btn.appendChild(el("span", textClass, opt.text));

      btn.addEventListener("click", () => selectOption(opt.id));
      list.appendChild(btn);
    });

    wrapper.appendChild(list);
    dom.lessonStage.appendChild(wrapper);

    const checkText = [ui("checkAnswer", "Vérifier"), ui("checkAnswerAr")].filter(Boolean).join(" · ");
    dom.lessonActionBtn.textContent = checkText;
    dom.lessonActionBtn.disabled = true;
  }

  function selectOption(optionId) {
    if (!session || session.phase !== "quiz" || session.checked) return;
    session.selectedOptionId = optionId;

    const cards = dom.lessonStage.querySelectorAll(".option-card");
    cards.forEach((card) => {
      const isSelected = card.dataset.optionId === optionId;
      card.classList.toggle("selected", isSelected);
      card.setAttribute("aria-checked", String(isSelected));
    });

    dom.lessonActionBtn.disabled = false;
  }

  function checkCurrentAnswer() {
    const entry = session.queue[session.queueIndex];
    const q = entry.question;
    const isCorrect = session.selectedOptionId === q.correctOptionId;

    session.checked = true;
    session.lastCorrect = isCorrect;

    // Record first-attempt accuracy
    if (!session.seenIds.has(q.id)) {
      session.seenIds.add(q.id);
      if (isCorrect) session.firstAttemptCorrect += 1;
    }

    // Re-queue missed questions once so student masters them
    if (!isCorrect && !entry.isRetry) {
      session.queue.push({ question: q, isRetry: true });
    }

    // Highlight cards
    const cards = dom.lessonStage.querySelectorAll(".option-card");
    cards.forEach((card) => {
      card.disabled = true;
      const id = card.dataset.optionId;
      card.classList.remove("selected");
      if (id === q.correctOptionId) {
        card.classList.add("correct");
      } else if (id === session.selectedOptionId && !isCorrect) {
        card.classList.add("wrong");
      }
    });

    // Build Feedback Sheet
    dom.lessonFooter.classList.toggle("is-correct", isCorrect);
    dom.lessonFooter.classList.toggle("is-wrong", !isCorrect);

    dom.feedbackBanner.innerHTML = "";
    const head = el("div", "feedback-head");
    const icon = el("span", "feedback-icon");
    icon.innerHTML = isCorrect ? ICONS.check : ICONS.x;
    head.appendChild(icon);

    const titles = el("div", "feedback-titles");
    titles.appendChild(
      el("span", "feedback-title-fr", isCorrect ? ui("correctTitle", "Excellent !") : ui("incorrectTitle", "Pas tout à fait"))
    );
    titles.appendChild(
      el("span", "feedback-title-ar ar", isCorrect ? ui("correctTitleAr") : ui("incorrectTitleAr"))
    );
    head.appendChild(titles);
    dom.feedbackBanner.appendChild(head);

    if (q.explanationAr) {
      const fbExp = el("p", "feedback-explanation ar");
      appendBidiText(fbExp, q.explanationAr);
      dom.feedbackBanner.appendChild(fbExp);
    }

    dom.feedbackBanner.hidden = false;

    const isLast = session.queueIndex >= session.queue.length - 1;
    const labelFr = isLast ? ui("finishBtn", "Terminer") : ui("continueBtn", "Continuer");
    const labelAr = isLast ? ui("finishBtnAr") : ui("continueBtnAr");
    dom.lessonActionBtn.textContent = [labelFr, labelAr].filter(Boolean).join(" · ");
    dom.lessonActionBtn.className = isCorrect ? "btn btn-primary btn-block" : "btn btn-danger btn-block";
    dom.lessonActionBtn.disabled = false;

    syncFooterOffset();
    playTone(isCorrect ? "correct" : "wrong");
    updateLessonProgress();
  }

  function finishLessonAndPersist() {
    const lessonId = session.lesson.id;
    const alreadyDone = userState.completedLessons.includes(lessonId);
    const earnedXp = alreadyDone ? 5 : (session.lesson.xpReward || 20);

    if (!alreadyDone) {
      userState.completedLessons.push(lessonId);
    }
    userState.xp += earnedXp;
    recordDailyActivity();
    saveState();

    session.xpAwarded = earnedXp;
    session.phase = "complete";
    playTone("complete");
    renderLessonStep();
  }

  function renderCompleteStep() {
    const accuracy = Math.round(
      (session.firstAttemptCorrect / Math.max(1, session.firstAttemptTotal)) * 100
    );

    const card = el("div", "complete-card step-enter");

    const trophy = el("div", "complete-trophy");
    trophy.innerHTML = ICONS.trophy;
    card.appendChild(trophy);

    card.appendChild(el("h2", "complete-title fr", ui("completeTitle", "Leçon terminée !")));
    if (ui("completeTitleAr")) {
      card.appendChild(el("p", "complete-subtitle ar", ui("completeTitleAr")));
    }

    const grid = el("div", "reward-grid");

    const xpCard = el("div", "reward-card xp");
    xpCard.appendChild(el("span", "reward-label", ui("xpLabel", "XP")));
    xpCard.appendChild(el("span", "reward-value", `+${session.xpAwarded}`));
    grid.appendChild(xpCard);

    const streakCard = el("div", "reward-card streak");
    streakCard.appendChild(el("span", "reward-label", ui("streakLabel", "Jours")));
    streakCard.appendChild(el("span", "reward-value", `${getActiveStreak()}`));
    grid.appendChild(streakCard);

    const accCard = el("div", "reward-card accuracy");
    accCard.appendChild(el("span", "reward-label", ui("accuracyLabel", "Précision")));
    accCard.appendChild(el("span", "reward-value", `${accuracy}%`));
    grid.appendChild(accCard);

    card.appendChild(grid);
    dom.lessonStage.appendChild(card);

    const backText = [ui("backToPath", "Retour au parcours"), ui("backToPathAr")].filter(Boolean).join(" · ");
    dom.lessonActionBtn.textContent = backText;
  }

  function handleLessonAction() {
    if (!session) return;

    if (session.phase === "concept") {
      if (session.queue.length === 0) {
        finishLessonAndPersist();
      } else {
        session.phase = "quiz";
        renderLessonStep();
        window.scrollTo({ top: 0, behavior: "smooth" });
      }
      return;
    }

    if (session.phase === "quiz") {
      if (!session.checked) {
        if (session.selectedOptionId) checkCurrentAnswer();
      } else if (session.queueIndex < session.queue.length - 1) {
        session.queueIndex += 1;
        renderLessonStep();
        window.scrollTo({ top: 0, behavior: "smooth" });
      } else {
        finishLessonAndPersist();
      }
      return;
    }

    if (session.phase === "complete") {
      showMapView(true);
    }
  }

  /* ------------------------------------------------------------------------
     Event Wiring & PWA Setup
     ------------------------------------------------------------------------ */
  function bindEvents() {
    dom.themeToggle.addEventListener("click", () => {
      const next = userState.theme === "dark" ? "light" : "dark";
      applyTheme(next);
    });

    dom.retryLoadBtn.addEventListener("click", loadCourseData);
    dom.exitLessonBtn.addEventListener("click", () => showMapView(false));
    dom.lessonActionBtn.addEventListener("click", handleLessonAction);

    dom.resetBtn.addEventListener("click", () => {
      const msg = ui("resetConfirm", "Reset all progress?");
      if (!window.confirm(msg)) return;
      userState.xp = 0;
      userState.streak = 0;
      userState.lastActiveDate = null;
      userState.completedLessons = [];
      saveState();
      renderPathMap();
      updateStatsUI(false);
    });

    // Keyboard shortcuts during quiz
    document.addEventListener("keydown", (event) => {
      if (!session || dom.lessonView.hidden) return;
      if (event.key === "Escape") {
        showMapView(false);
        return;
      }
      if (event.key === "Enter" && !dom.lessonActionBtn.disabled) {
        if (document.activeElement && document.activeElement.tagName === "A") return;
        event.preventDefault();
        handleLessonAction();
        return;
      }
      if (session.phase === "quiz" && !session.checked) {
        const idx = parseInt(event.key, 10) - 1;
        const opts = session.queue[session.queueIndex].question.options || [];
        if (idx >= 0 && idx < opts.length) {
          selectOption(opts[idx].id);
        }
      }
    });

    // Online / offline listeners
    window.addEventListener("online", updateOfflineBanner);
    window.addEventListener("offline", updateOfflineBanner);

    // Android PWA Install Prompt
    window.addEventListener("beforeinstallprompt", (event) => {
      event.preventDefault();
      deferredInstallPrompt = event;
      dom.installBtn.hidden = false;
    });

    dom.installBtn.addEventListener("click", async () => {
      if (!deferredInstallPrompt) return;
      deferredInstallPrompt.prompt();
      await deferredInstallPrompt.userChoice;
      deferredInstallPrompt = null;
      dom.installBtn.hidden = true;
    });

    window.addEventListener("appinstalled", () => {
      dom.installBtn.hidden = true;
      deferredInstallPrompt = null;
    });
  }

  function registerServiceWorker() {
    if (!("serviceWorker" in navigator)) return;
    if (location.protocol !== "https:" && location.hostname !== "localhost" && location.hostname !== "127.0.0.1") {
      return;
    }
    window.addEventListener("load", () => {
      navigator.serviceWorker.register("./sw.js").catch((err) => {
        console.warn("Service worker registration skipped:", err);
      });
    });
  }

  /* Boot */
  applyTheme(userState.theme);
  bindEvents();
  registerServiceWorker();
  loadCourseData();
})();
