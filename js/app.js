/**
 * EXECUTORS JR OFFICIAL WEBSITE — Main Application Controller
 * Handles Splash Intro, Member & Elder Login, 8 Tabs, Elder Preset Editor,
 * Real-Time Sync, Theme/Mode/Performance Settings, and Bena x Chala Top-Up Cart.
 */

(function () {
  const THEMES = ["gold", "crimson", "cyan", "emerald"];
  const PREFS_KEY = "exjr_user_prefs_v2";

  // Application State
  const state = {
    role: null,           // "member" | "elder"
    elderName: "",
    elderPassword: "",
    previewAsMember: false,
    activeTab: "about",
    expandedResults: { "res-1": true },
    playerUid: "",
    cart: {},             // { [pkgId]: quantity }
    prefs: {
      mode: "dark",
      theme: "gold",
      font: "esports",
      reduceAnimations: false
    }
  };

  // DOM References
  const splashScreen = document.getElementById("splash-screen");
  const portalTransition = document.getElementById("portal-transition");
  const portalBadge = document.getElementById("portal-badge");
  const portalTitle = document.getElementById("portal-title");
  const loginView = document.getElementById("login-view");
  const loginGateCard = document.getElementById("login-gate-card");
  const elderAuthCard = document.getElementById("elder-auth-card");
  const elderStep1Form = document.getElementById("elder-step1-form");
  const elderStep2Form = document.getElementById("elder-step2-form");
  const elderNameInput = document.getElementById("elder-name-input");
  const elderPasswordInput = document.getElementById("elder-password-input");
  const elderStep1Error = document.getElementById("elder-step1-error");
  const elderStep2Error = document.getElementById("elder-step2-error");
  const verifiedElderNameEl = document.getElementById("verified-elder-name");

  const appView = document.getElementById("app-view");
  const tabContent = document.getElementById("tab-content-container");
  const elderCommandBar = document.getElementById("elder-command-bar");
  const elderCmdName = document.getElementById("elder-cmd-name");
  const roleBadgePill = document.getElementById("role-badge-pill");
  const roleBadgeText = document.getElementById("role-badge-text");
  const syncStatusText = document.getElementById("sync-status-text");

  const floatingCartBtn = document.getElementById("floating-cart-btn");
  const cartCountBadge = document.getElementById("cart-count-badge");
  const cartTotalLkr = document.getElementById("cart-total-lkr");

  const editorModal = document.getElementById("editor-modal");
  const editorModalTitle = document.getElementById("editor-modal-title");
  const editorFieldsContainer = document.getElementById("editor-fields-container");
  const editorModalForm = document.getElementById("editor-modal-form");

  let activeEditorHandler = null;
  let pendingElderName = "";

  // =========================================================================
  // 1. PREFERENCES (Dark/Light, Accent Themes, Reduce Animations)
  // =========================================================================
  function loadPrefs() {
    try {
      const saved = JSON.parse(localStorage.getItem(PREFS_KEY) || "null");
      if (saved) state.prefs = { ...state.prefs, ...saved };
    } catch (_) {}
    if (window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      state.prefs.reduceAnimations = true;
    }
    applyPrefs();
  }

  function savePrefs() {
    try {
      localStorage.setItem(PREFS_KEY, JSON.stringify(state.prefs));
    } catch (_) {}
  }

  function applyPrefs() {
    document.documentElement.setAttribute("data-mode", state.prefs.mode);
    document.documentElement.setAttribute("data-theme", state.prefs.theme);
    document.documentElement.setAttribute("data-font", state.prefs.font || "esports");
    document.body.classList.toggle("reduce-animations", Boolean(state.prefs.reduceAnimations));

    if (window.EXJRBgFX) {
      window.EXJRBgFX.setEnabled(!state.prefs.reduceAnimations);
    }

    const toggleAnim = document.getElementById("toggle-reduce-anim");
    if (toggleAnim) toggleAnim.checked = Boolean(state.prefs.reduceAnimations);

    document.querySelectorAll("[data-set-mode]").forEach((btn) => {
      btn.classList.toggle("active", btn.dataset.setMode === state.prefs.mode);
    });
    document.querySelectorAll("[data-set-theme]").forEach((btn) => {
      btn.classList.toggle("active", btn.dataset.setTheme === state.prefs.theme);
    });
    document.querySelectorAll("[data-set-font]").forEach((btn) => {
      btn.classList.toggle("active", btn.dataset.setFont === (state.prefs.font || "esports"));
    });
  }

  function toggleDarkLight() {
    state.prefs.mode = state.prefs.mode === "dark" ? "light" : "dark";
    applyPrefs();
    savePrefs();
  }

  function cycleTheme() {
    const idx = THEMES.indexOf(state.prefs.theme);
    state.prefs.theme = THEMES[(idx + 1) % THEMES.length];
    applyPrefs();
    savePrefs();
    showToast(`Theme switched to ${state.prefs.theme.toUpperCase()}`, "success");
  }

  // =========================================================================
  // 2. REAL-TIME DIGITAL CLOCK
  // =========================================================================
  function startClock() {
    function tick() {
      const now = new Date();
      const formatted = now.toLocaleTimeString("en-US", {
        hour: "2-digit",
        minute: "2-digit",
        second: "2-digit",
        hour12: true
      });
      document.querySelectorAll(".clock-display").forEach((el) => {
        el.textContent = formatted;
      });
    }
    tick();
    setInterval(tick, 1000);
  }

  // =========================================================================
  // 3. INTRO SPLASH & PORTAL TRANSITION ANIMATIONS
  // =========================================================================
  function runSplashIntro() {
    const duration = state.prefs.reduceAnimations ? 350 : 1950;
    setTimeout(() => {
      splashScreen.classList.add("fade-out");
      loginView.classList.remove("hidden");
      setTimeout(() => {
        splashScreen.classList.add("hidden");
      }, 650);
    }, duration);
  }

  function runPortalTransition(type, displayName, onComplete) {
    if (state.prefs.reduceAnimations) {
      onComplete();
      return;
    }
    const isElder = type === "elder";
    portalTransition.classList.toggle("elder-transition", isElder);
    portalBadge.textContent = isElder ? "ELDER ACCESS GRANTED" : "MEMBER PORTAL";
    portalTitle.textContent = isElder
      ? `WELCOME COMMANDER ${displayName.toUpperCase()}`
      : "ENTERING EXECUTORS JR";

    // Restart progress bar animation cleanly
    const bar = portalTransition.querySelector(".portal-loader-bar");
    bar.style.animation = "none";
    void bar.offsetWidth;
    bar.style.animation = "";

    portalTransition.classList.remove("hidden");
    requestAnimationFrame(() => portalTransition.classList.add("active"));

    setTimeout(() => {
      onComplete();
      portalTransition.classList.remove("active");
      setTimeout(() => portalTransition.classList.add("hidden"), 350);
    }, 1150);
  }

  // =========================================================================
  // 4. LOGIN FLOWS (Member Login + Strict 2-Step Elder Login)
  // =========================================================================
  function enterPortal(role, elderName = "", elderPassword = "") {
    state.role = role;
    state.elderName = elderName;
    state.elderPassword = elderPassword;
    state.previewAsMember = false;

    runPortalTransition(role, elderName, () => {
      loginView.classList.add("hidden");
      appView.classList.remove("hidden");
      updateRoleUI();
      renderActiveTab();
      updateFloatingCart();
      window.EXJRSync.startPolling();
      window.scrollTo({ top: 0, behavior: "smooth" });
    });
  }

  function updateRoleUI() {
    const isElderActive = state.role === "elder" && !state.previewAsMember;
    const elderSyncBlock = document.getElementById("elder-sync-settings-block");

    if (state.role === "elder") {
      elderCommandBar.classList.remove("hidden");
      elderCmdName.textContent = state.elderName.toUpperCase();
      if (elderSyncBlock) elderSyncBlock.classList.remove("hidden");
      const previewBtn = document.getElementById("btn-toggle-preview");
      if (previewBtn) {
        previewBtn.textContent = state.previewAsMember ? "🛡️ Back to Elder Edit" : "👁 Member Preview";
      }
    } else {
      elderCommandBar.classList.add("hidden");
      if (elderSyncBlock) elderSyncBlock.classList.add("hidden");
    }

    roleBadgePill.className = `role-badge-pill ${isElderActive ? "elder-role" : "member-role"}`;
    roleBadgeText.textContent = isElderActive ? `ELDER • ${state.elderName.toUpperCase()}` : "MEMBER";
  }

  function isElderEditing() {
    return state.role === "elder" && !state.previewAsMember;
  }

  // =========================================================================
  // 5. RENDERING ALL 8 TABS
  // =========================================================================
  function esc(str) {
    return String(str ?? "")
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;")
      .replace(/'/g, "&#39;");
  }

  function renderActiveTab() {
    const data = window.EXJRSync.getData();
    const editing = isElderEditing();

    document.querySelectorAll("#tab-nav-list .tab-btn").forEach((btn) => {
      btn.classList.toggle("active", btn.dataset.tab === state.activeTab);
    });

    if (state.activeTab !== "topup" && window.BenaStore) {
      window.BenaStore.stopSnow();
    }

    switch (state.activeTab) {
      case "about":
        renderAboutTab(data, editing);
        break;
      case "join-us":
        renderJoinUsTab(data, editing);
        break;
      case "heroes":
        renderHeroesTab(data, editing);
        break;
      case "schedules":
        renderSchedulesTab(data, editing);
        break;
      case "results":
        renderResultsTab(data, editing);
        break;
      case "rules":
        renderRulesTab(data, editing);
        break;
      case "topup":
        renderTopupTab(data, editing);
        break;
      case "designs":
        renderDesignsTab(data, editing);
        break;
    }

    updateFloatingCart();
  }

  // --- TAB 1: ABOUT JR ---
  function renderAboutTab(data, editing) {
    const about = data.about;
    tabContent.innerHTML = `
      <div class="section-header-bar">
        <h2 class="section-title">Who We Are</h2>
        ${editing ? `<button class="elder-add-btn" id="btn-edit-about">✏️ Edit About Story</button>` : ""}
      </div>
      <div class="glass-card content-card">
        ${about.paragraphs.map((p) => `<p>${esc(p)}</p>`).join("")}
      </div>

      <div class="section-header-bar" style="margin-top:26px;">
        <h2 class="section-title">Guild Achievements</h2>
        ${editing ? `<button class="elder-add-btn" id="btn-add-achievement">+ Add Achievement Preset</button>` : ""}
      </div>
      <div class="glass-card content-card">
        <div style="font-family:var(--font-display);font-weight:800;color:var(--accent);margin-bottom:8px;">
          ${esc(about.achievementsTitle || "🏆 2026 GUILD WARS HONORS")}
        </div>
        <div class="achievements-list">
          ${about.achievements
            .map(
              (a, i) => `
            <div class="achievement-item">
              <span>🏅 ${esc(a.text)}</span>
              ${
                editing
                  ? `<div class="item-admin-actions">
                       <button class="mini-action-btn edit" data-edit-ach="${i}">Edit</button>
                       <button class="mini-action-btn del" data-del-ach="${i}">Delete</button>
                     </div>`
                  : ""
              }
            </div>`
            )
            .join("")}
        </div>
      </div>
    `;

    if (editing) {
      document.getElementById("btn-edit-about")?.addEventListener("click", () => openAboutEditor());
      document.getElementById("btn-add-achievement")?.addEventListener("click", () => openAchievementEditor(null));
      tabContent.querySelectorAll("[data-edit-ach]").forEach((btn) =>
        btn.addEventListener("click", () => openAchievementEditor(Number(btn.dataset.editAch)))
      );
      tabContent.querySelectorAll("[data-del-ach]").forEach((btn) =>
        btn.addEventListener("click", () => {
          const d = window.EXJRSync.getData();
          d.about.achievements.splice(Number(btn.dataset.delAch), 1);
          commitChange(d, "Achievement removed");
        })
      );
    }
  }

  // --- TAB 2: JOIN WITH US ---
  function renderJoinUsTab(data, editing) {
    const joinUs = data.joinUs;
    tabContent.innerHTML = `
      <div class="section-header-bar">
        <h2 class="section-title">Connect With Us</h2>
        ${editing ? `<button class="elder-add-btn" id="btn-add-join-link">+ Add Link Preset</button>` : ""}
      </div>
      <p class="section-subtitle">${esc(joinUs.subtitle)}</p>
      <div class="connect-grid">
        ${joinUs.links
          .map(
            (item, i) => `
          <div style="display:flex;flex-direction:column;gap:8px;">
            <a href="${esc(item.url)}" target="_blank" rel="noopener noreferrer" class="connect-btn-card ${esc(item.style || "connect-wa-channel")}">
              <span class="connect-icon">${esc(item.icon || "🔗")}</span>
              <div>
                <div class="connect-meta-title">${esc(item.title)}</div>
                <div class="connect-meta-sub">${esc(item.subtitle || "")}</div>
              </div>
            </a>
            ${
              editing
                ? `<div class="item-admin-actions" style="justify-content:flex-end;">
                     <button class="mini-action-btn edit" data-edit-link="${i}">✏️ Edit</button>
                     <button class="mini-action-btn del" data-del-link="${i}">🗑️ Delete</button>
                   </div>`
                : ""
            }
          </div>`
          )
          .join("")}
      </div>
    `;

    if (editing) {
      document.getElementById("btn-add-join-link")?.addEventListener("click", () => openJoinLinkEditor(null));
      tabContent.querySelectorAll("[data-edit-link]").forEach((btn) =>
        btn.addEventListener("click", () => openJoinLinkEditor(Number(btn.dataset.editLink)))
      );
      tabContent.querySelectorAll("[data-del-link]").forEach((btn) =>
        btn.addEventListener("click", () => {
          const d = window.EXJRSync.getData();
          d.joinUs.links.splice(Number(btn.dataset.delLink), 1);
          commitChange(d, "Link deleted");
        })
      );
    }
  }

  // --- TAB 3: GUILD WAR HEROES ---
  function renderHeroesTab(data, editing) {
    const sorted = [...data.heroes].sort((a, b) => Number(b.points) - Number(a.points));
    tabContent.innerHTML = `
      <div class="section-header-bar">
        <h2 class="section-title">Guild Wars Top Scorers</h2>
        ${editing ? `<button class="elder-add-btn" id="btn-add-hero">+ Add Hero Preset</button>` : ""}
      </div>
      <p class="section-subtitle">මෙම ලකුණු සටහන අලුත් Google Sheet / Elder Portal එක මගින් Auto Update වේ.</p>
      <div class="table-wrap">
        <table class="heroes-table">
          <thead>
            <tr>
              <th style="width:70px;">RANK</th>
              <th>PLAYER NAME (IGN)</th>
              <th>GUILD WAR POINTS</th>
              ${editing ? `<th style="text-align:right;">ACTIONS</th>` : ""}
            </tr>
          </thead>
          <tbody>
            ${sorted
              .map((h, idx) => {
                const rankClass = idx === 0 ? "rank-1" : idx === 1 ? "rank-2" : idx === 2 ? "rank-3" : "";
                return `
                <tr>
                  <td><span class="rank-badge ${rankClass}">#${idx + 1}</span></td>
                  <td>${esc(h.ign)}</td>
                  <td class="points-cell">${esc(h.points)}</td>
                  ${
                    editing
                      ? `<td style="text-align:right;">
                           <div class="item-admin-actions">
                             <button class="mini-action-btn edit" data-edit-hero="${esc(h.id)}">Edit</button>
                             <button class="mini-action-btn del" data-del-hero="${esc(h.id)}">Delete</button>
                           </div>
                         </td>`
                      : ""
                  }
                </tr>`;
              })
              .join("")}
          </tbody>
        </table>
      </div>
    `;

    if (editing) {
      document.getElementById("btn-add-hero")?.addEventListener("click", () => openHeroEditor(null));
      tabContent.querySelectorAll("[data-edit-hero]").forEach((btn) =>
        btn.addEventListener("click", () => openHeroEditor(btn.dataset.editHero))
      );
      tabContent.querySelectorAll("[data-del-hero]").forEach((btn) =>
        btn.addEventListener("click", () => {
          const d = window.EXJRSync.getData();
          d.heroes = d.heroes.filter((x) => x.id !== btn.dataset.delHero);
          commitChange(d, "Player removed from leaderboard");
        })
      );
    }
  }

  // --- TAB 4: MATCH SCHEDULES ---
  function renderSchedulesTab(data, editing) {
    tabContent.innerHTML = `
      <div class="section-header-bar">
        <h2 class="section-title">Upcoming Esports Matches</h2>
        ${editing ? `<button class="elder-add-btn" id="btn-add-schedule">+ Add Match Schedule Preset</button>` : ""}
      </div>
      <div class="cards-stack">
        ${
          data.schedules.length === 0
            ? `<div class="glass-card content-card">No upcoming matches scheduled yet.</div>`
            : data.schedules
                .map(
                  (s, i) => `
              <div class="glass-card schedule-card">
                <div style="display:flex;justify-content:space-between;align-items:flex-start;gap:10px;">
                  <div class="schedule-title">${esc(s.title)}</div>
                  ${
                    editing
                      ? `<div class="item-admin-actions">
                           <button class="mini-action-btn edit" data-edit-sch="${i}">Edit</button>
                           <button class="mini-action-btn del" data-del-sch="${i}">Delete</button>
                         </div>`
                      : ""
                  }
                </div>
                <div class="schedule-meta">
                  <div>📅 <strong>Date:</strong> ${esc(s.date)} &nbsp;|&nbsp; ⏰ <strong>Time:</strong> ${esc(s.time)}</div>
                  <div>📍 <strong>Type:</strong> ${esc(s.type)}</div>
                  <div>👑 <strong>JR Leader:</strong> ${esc(s.jrLeader)}</div>
                  <div>⚔️ <strong>Opponent Leader:</strong> ${esc(s.opponentLeader)}</div>
                </div>
              </div>`
                )
                .join("")
        }
      </div>
    `;

    if (editing) {
      document.getElementById("btn-add-schedule")?.addEventListener("click", () => openScheduleEditor(null));
      tabContent.querySelectorAll("[data-edit-sch]").forEach((btn) =>
        btn.addEventListener("click", () => openScheduleEditor(Number(btn.dataset.editSch)))
      );
      tabContent.querySelectorAll("[data-del-sch]").forEach((btn) =>
        btn.addEventListener("click", () => {
          const d = window.EXJRSync.getData();
          d.schedules.splice(Number(btn.dataset.delSch), 1);
          commitChange(d, "Schedule deleted");
        })
      );
    }
  }

  // --- TAB 5: MATCH RESULTS (With Photos) ---
  function renderResultsTab(data, editing) {
    tabContent.innerHTML = `
      <div class="section-header-bar">
        <h2 class="section-title">Tournament Match Results</h2>
        ${editing ? `<button class="elder-add-btn" id="btn-add-result">+ Add Match Result + Photo</button>` : ""}
      </div>
      <div class="results-list">
        ${data.results
          .map((r, i) => {
            const isOpen = Boolean(state.expandedResults[r.id]);
            return `
            <div class="glass-card result-card">
              <div style="display:flex;align-items:center;justify-content:space-between;padding-right:14px;">
                <button class="result-header" data-toggle-res="${esc(r.id)}" type="button">
                  <span class="result-header-title">📁 ${esc(r.title)}</span>
                  <span>${isOpen ? "▲" : "▼"}</span>
                </button>
                ${
                  editing
                    ? `<div class="item-admin-actions">
                         <button class="mini-action-btn edit" data-edit-res="${i}">Edit</button>
                         <button class="mini-action-btn del" data-del-res="${i}">Delete</button>
                       </div>`
                    : ""
                }
              </div>
              ${
                isOpen
                  ? `<div class="result-body">
                       <div>
                         <div class="result-status ${r.isVictory ? "" : "defeat"}">🔥 ${esc(r.status)}</div>
                         <div class="schedule-meta">
                           <div><strong>Mode:</strong> ${esc(r.mode)}</div>
                           <div><strong>MAP:</strong> ${esc(r.map)}</div>
                           <div><strong>DATE:</strong> ${esc(r.date)}</div>
                           ${r.notes ? `<div style="color:var(--text-secondary);margin-top:4px;">${esc(r.notes)}</div>` : ""}
                         </div>
                       </div>
                       ${
                         r.photo
                           ? (() => {
                               const srcUrl = window.EXJRSync.normalizePhotoUrl(r.photo);
                               const fbUrl = window.EXJRSync.getPhotoFallbackUrl(srcUrl);
                               return `<img src="${esc(srcUrl)}" referrerpolicy="no-referrer" ${fbUrl ? `onerror="if(!this.dataset.fb){this.dataset.fb='1';this.src='${esc(fbUrl)}';}"` : ""} alt="${esc(r.title)}" class="result-photo-thumb" data-lightbox-src="${esc(srcUrl)}" data-lightbox-cap="${esc(r.title)}" />`;
                             })()
                           : ""
                       }
                     </div>`
                  : ""
              }
            </div>`;
          })
          .join("")}
      </div>
    `;

    tabContent.querySelectorAll("[data-toggle-res]").forEach((btn) =>
      btn.addEventListener("click", () => {
        const id = btn.dataset.toggleRes;
        state.expandedResults[id] = !state.expandedResults[id];
        renderActiveTab();
      })
    );
    bindLightboxTriggers();

    if (editing) {
      document.getElementById("btn-add-result")?.addEventListener("click", () => openResultEditor(null));
      tabContent.querySelectorAll("[data-edit-res]").forEach((btn) =>
        btn.addEventListener("click", () => openResultEditor(Number(btn.dataset.editRes)))
      );
      tabContent.querySelectorAll("[data-del-res]").forEach((btn) =>
        btn.addEventListener("click", () => {
          const d = window.EXJRSync.getData();
          d.results.splice(Number(btn.dataset.delRes), 1);
          commitChange(d, "Match result deleted");
        })
      );
    }
  }

  // --- TAB 6: JOIN & RULES ---
  function renderRulesTab(data, editing) {
    const { requirements, guildRules } = data.rules;
    tabContent.innerHTML = `
      <div class="section-header-bar">
        <h2 class="section-title">Requirements To Join</h2>
        ${editing ? `<button class="elder-add-btn" id="btn-add-req">+ Add Requirement</button>` : ""}
      </div>
      <div class="rules-list">
        ${requirements
          .map(
            (r, i) => `
          <div class="rule-row">
            <span>🔥 ${esc(r.text)}</span>
            ${
              editing
                ? `<div class="item-admin-actions">
                     <button class="mini-action-btn edit" data-edit-req="${i}">Edit</button>
                     <button class="mini-action-btn del" data-del-req="${i}">Delete</button>
                   </div>`
                : ""
            }
          </div>`
          )
          .join("")}
      </div>

      <div class="section-header-bar">
        <h2 class="section-title">Guild Rules</h2>
        ${editing ? `<button class="elder-add-btn" id="btn-add-rule">+ Add Rule</button>` : ""}
      </div>
      <div class="rules-list">
        ${guildRules
          .map(
            (r, i) => `
          <div class="rule-row">
            <span>🔥 ${esc(r.text)}</span>
            ${
              editing
                ? `<div class="item-admin-actions">
                     <button class="mini-action-btn edit" data-edit-rule="${i}">Edit</button>
                     <button class="mini-action-btn del" data-del-rule="${i}">Delete</button>
                   </div>`
                : ""
            }
          </div>`
          )
          .join("")}
      </div>
    `;

    if (editing) {
      document.getElementById("btn-add-req")?.addEventListener("click", () => openRuleEditor("requirements", null));
      document.getElementById("btn-add-rule")?.addEventListener("click", () => openRuleEditor("guildRules", null));
      tabContent.querySelectorAll("[data-edit-req]").forEach((b) =>
        b.addEventListener("click", () => openRuleEditor("requirements", Number(b.dataset.editReq)))
      );
      tabContent.querySelectorAll("[data-del-req]").forEach((b) =>
        b.addEventListener("click", () => {
          const d = window.EXJRSync.getData();
          d.rules.requirements.splice(Number(b.dataset.delReq), 1);
          commitChange(d, "Requirement removed");
        })
      );
      tabContent.querySelectorAll("[data-edit-rule]").forEach((b) =>
        b.addEventListener("click", () => openRuleEditor("guildRules", Number(b.dataset.editRule)))
      );
      tabContent.querySelectorAll("[data-del-rule]").forEach((b) =>
        b.addEventListener("click", () => {
          const d = window.EXJRSync.getData();
          d.rules.guildRules.splice(Number(b.dataset.delRule), 1);
          commitChange(d, "Rule removed");
        })
      );
    }
  }

  // --- TAB 7: BENA TOPUP STORE (Delegated to js/bena-store.js) ---
  function renderTopupTab(data, editing) {
    if (window.BenaStore) {
      window.BenaStore.render(tabContent, data, editing);
    }
  }

  // --- TAB 8: OUR DESIGNS ---
  function renderDesignsTab(data, editing) {
    tabContent.innerHTML = `
      <div class="section-header-bar">
        <h2 class="section-title">Our Designs</h2>
        ${editing ? `<button class="elder-add-btn" id="btn-add-design">+ Add Design + Photo</button>` : ""}
      </div>
      <p class="section-subtitle">Official banners, guild logos, tournament posters &amp; esports artworks by EXECUTORS JR.</p>
      <div class="designs-grid">
        ${data.designs
          .map(
            (des, i) => `
          <article class="glass-card design-card">
            ${(() => {
              const srcUrl = window.EXJRSync.normalizePhotoUrl(des.photo || "assets/logo.jpg");
              const fbUrl = window.EXJRSync.getPhotoFallbackUrl(srcUrl);
              return `<div class="design-img-box" data-lightbox-src="${esc(srcUrl)}" data-lightbox-cap="${esc(des.title)}">
              <img src="${esc(srcUrl)}" referrerpolicy="no-referrer" ${fbUrl ? `onerror="if(!this.dataset.fb){this.dataset.fb='1';this.src='${esc(fbUrl)}';}"` : ""} alt="${esc(des.title)}" loading="lazy" />`;
            })()}
              <span class="design-cat-badge">${esc(des.category || "DESIGN")}</span>
            </div>
            <div class="design-meta">
              <div class="design-title">${esc(des.title)}</div>
              <div class="design-by">By ${esc(des.designer || "EXECUTORS JR")}</div>
              ${des.description ? `<p style="font-size:0.84rem;color:var(--text-secondary);">${esc(des.description)}</p>` : ""}
              ${
                editing
                  ? `<div class="item-admin-actions" style="margin-top:6px;">
                       <button class="mini-action-btn edit" data-edit-des="${i}">✏️ Edit</button>
                       <button class="mini-action-btn del" data-del-des="${i}">🗑️ Delete</button>
                     </div>`
                  : ""
              }
            </div>
          </article>`
          )
          .join("")}
      </div>
    `;

    bindLightboxTriggers();

    if (editing) {
      document.getElementById("btn-add-design")?.addEventListener("click", () => openDesignEditor(null));
      tabContent.querySelectorAll("[data-edit-des]").forEach((btn) =>
        btn.addEventListener("click", () => openDesignEditor(Number(btn.dataset.editDes)))
      );
      tabContent.querySelectorAll("[data-del-des]").forEach((btn) =>
        btn.addEventListener("click", () => {
          const d = window.EXJRSync.getData();
          d.designs.splice(Number(btn.dataset.delDes), 1);
          commitChange(d, "Design deleted");
        })
      );
    }
  }

  // =========================================================================
  // 6. TOP-UP CART & WHATSAPP ORDER DISPATCH (+94 72 520 7523)
  // =========================================================================
  function getAllPackagesMap() {
    const t = window.EXJRSync.getData().topup;
    const all = [...(t.diamondPacks || []), ...(t.membershipPacks || []), ...(t.levelUpPacks || [])];
    const map = {};
    all.forEach((p) => (map[p.id] = p));
    return map;
  }

  function computeCartSummary() {
    const pkgMap = getAllPackagesMap();
    let count = 0;
    let total = 0;
    const items = [];
    Object.entries(state.cart).forEach(([id, qty]) => {
      if (qty > 0 && pkgMap[id]) {
        const pkg = pkgMap[id];
        const subtotal = Number(pkg.price) * qty;
        count += qty;
        total += subtotal;
        items.push({ ...pkg, qty, subtotal });
      }
    });
    return { count, total, items };
  }

  function updateFloatingCart() {
    const { count, total } = computeCartSummary();
    const shouldShow = state.role !== null && (state.activeTab === "topup" || count > 0);
    floatingCartBtn.classList.toggle("hidden", !shouldShow);
    cartCountBadge.textContent = String(count);
    cartTotalLkr.textContent = `LKR ${total.toLocaleString()}`;
  }

  function openCartModal() {
    const { count, total, items } = computeCartSummary();
    const body = document.getElementById("cart-modal-body");

    if (count === 0) {
      showToast("කරුණාකර පළමුව Top-Up පැකේජ් එකක් තෝරාගන්න!", "error");
      return;
    }

    const vInfo = window.BenaStore ? window.BenaStore.getVerifiedInfo() : { uid: state.playerUid, nickname: "", user: null };
    if (window.BenaStore && !vInfo.user) {
      window.BenaStore.openAuthModal("signup", "Order එක සම්පූර්ණ කිරීමට පෙර Google ගිණුමෙන් Sign Up / Log In වන්න!");
      return;
    }
    const finalUid = vInfo.uid || state.playerUid;
    if (!finalUid) {
      showToast("කරුණාකර ඔබේ Free Fire Game ID / UID එක Verify කරන්න!", "error");
      return;
    }
    const finalNick = vInfo.nickname || "Free Fire Player";

    body.innerHTML = `
      <div style="font-size:0.9rem;color:var(--text-secondary);line-height:1.5;">
        Player Name: <strong style="color:var(--accent);">${esc(finalNick)}</strong><br/>
        Free Fire Player ID / UID: <strong style="color:var(--accent);font-family:var(--font-display);">${esc(finalUid)}</strong>
      </div>
      <div class="cart-summary-list">
        ${items
          .map(
            (it) => `
          <div class="cart-summary-row">
            <span>${esc(it.icon || "💎")} ${esc(it.name)} × <strong>${it.qty}</strong></span>
            <strong>Rs. ${Number(it.subtotal).toFixed(2)}</strong>
          </div>`
          )
          .join("")}
      </div>
      <div class="cart-grand-total">
        <span>TOTAL AMOUNT</span>
        <span>Rs. ${Number(total).toFixed(2)}</span>
      </div>
      <button type="button" class="btn-small whatsapp" id="btn-send-wa-order">
        💬 Send Order to WhatsApp (+94 72 520 7523)
      </button>
      <button type="button" class="btn-small danger" id="btn-clear-cart" style="width:100%;">
        Clear Selected Items
      </button>
    `;

    document.getElementById("btn-send-wa-order").addEventListener("click", async () => {
      const orderId = "BENA-" + Date.now().toString().slice(-6);
      const orderRecord = {
        id: orderId,
        date: new Date().toISOString(),
        uid: finalUid,
        nickname: finalNick,
        items: items.map((it) => ({ id: it.id, name: it.name, qty: it.qty, subtotal: it.subtotal })),
        total,
        status: "Sent via WhatsApp"
      };

      if (window.BenaStore) {
        window.BenaStore.recordOrder(orderRecord);
      }

      const lines = [
        "💎 *BENA TOPUP STORE ORDER (EXECUTORS JR)*",
        "━━━━━━━━━━━━━━━━━━━━",
        `🧾 *Order ID:* #${orderId}`,
        `👤 *Player Name:* ${finalNick}`,
        `🎮 *Player Game ID / UID:* ${finalUid}`,
        "",
        "📦 *Selected Packages:*"
      ];
      items.forEach((it) => {
        lines.push(`• ${it.name} × ${it.qty} = Rs. ${Number(it.subtotal).toFixed(2)}`);
      });
      lines.push("");
      lines.push(`💰 *Total Amount:* Rs. ${Number(total).toFixed(2)}`);
      lines.push("━━━━━━━━━━━━━━━━━━━━");
      lines.push("Sent via BENA TOPUP STORE (EXECUTORS JR) ⚡");

      const waUrl = `https://wa.me/${window.EXJR_CONFIG.TOPUP_WHATSAPP}?text=${encodeURIComponent(lines.join("\n"))}`;
      window.open(waUrl, "_blank", "noopener,noreferrer");
      state.cart = {};
      closeModal("cart-modal");
      renderActiveTab();
      showToast(`Order #${orderId} saved to History & opened in WhatsApp!`, "success");
    });

    document.getElementById("btn-clear-cart").addEventListener("click", () => {
      state.cart = {};
      closeModal("cart-modal");
      renderActiveTab();
    });

    openModal("cart-modal");
  }

  // =========================================================================
  // 7. ELDER PRESET EDITORS (Quick-Fill Forms + Photo Upload)
  // =========================================================================
  async function commitChange(newData, message) {
    const res = await window.EXJRSync.saveData(newData, state.elderName, state.elderPassword);
    renderActiveTab();
    if (res.ok && res.mode === "cloud") {
      showToast(`${message} — Synced Live to Sheet!`, "success");
    } else if (!res.ok && res.error) {
      showToast(`Cloud Sync Error: ${res.error} (Update Code.gs!)`, "error");
    } else {
      showToast(`${message} — Updated Locally!`, "success");
    }
  }

  function openPresetModal(title, fieldsHtml, onSubmit) {
    editorModalTitle.textContent = title;
    editorFieldsContainer.innerHTML = fieldsHtml;
    activeEditorHandler = onSubmit;
    openModal("editor-modal");

    // Wire up photo file upload compression if present in form
    const fileInput = editorFieldsContainer.querySelector("[data-photo-file]");
    const urlInput = editorFieldsContainer.querySelector("[data-photo-url]");
    const previewImg = editorFieldsContainer.querySelector("[data-photo-preview]");
    if (fileInput && urlInput) {
      fileInput.addEventListener("change", async (e) => {
        const file = e.target.files?.[0];
        if (!file) return;
        try {
          const dataUrl = await window.EXJRSync.compressImageToDataURL(file);
          urlInput.value = dataUrl;
          if (previewImg) {
            previewImg.src = dataUrl;
            previewImg.classList.remove("hidden");
          }
          showToast("Photo ready & optimized!", "success");
        } catch (err) {
          showToast("Could not process image file.", "error");
        }
      });
      urlInput.addEventListener("input", () => {
        if (previewImg) {
          const norm = window.EXJRSync.normalizePhotoUrl(urlInput.value.trim());
          if (norm) {
            previewImg.referrerPolicy = "no-referrer";
            previewImg.src = norm;
            previewImg.classList.remove("hidden");
          } else {
            previewImg.classList.add("hidden");
          }
        }
      });
    }
  }

  function openAboutEditor() {
    const d = window.EXJRSync.getData();
    openPresetModal(
      "✏️ Edit About JR Story",
      `
      <div class="editor-field-group">
        <label class="form-label">Achievements Section Heading</label>
        <input class="premium-input" name="achTitle" value="${esc(d.about.achievementsTitle)}" required />
      </div>
      <div class="editor-field-group">
        <label class="form-label">About Paragraphs (Separate each paragraph with a blank line)</label>
        <textarea class="premium-textarea" name="body" rows="8" required>${esc(d.about.paragraphs.join("\n\n"))}</textarea>
      </div>`,
      (fd) => {
        d.about.achievementsTitle = fd.get("achTitle").trim();
        d.about.paragraphs = fd.get("body").split(/\n\s*\n/).map((s) => s.trim()).filter(Boolean);
        commitChange(d, "About JR updated");
      }
    );
  }

  function openAchievementEditor(index) {
    const d = window.EXJRSync.getData();
    const existing = index !== null ? d.about.achievements[index] : { text: "" };
    openPresetModal(
      index !== null ? "✏️ Edit Achievement" : "+ Add Guild Achievement Preset",
      `<div class="editor-field-group">
        <label class="form-label">Achievement Title / Rank</label>
        <input class="premium-input" name="text" value="${esc(existing.text)}" placeholder="e.g. 5th Place in Sri Lanka - 2026 Season" required />
      </div>`,
      (fd) => {
        const text = fd.get("text").trim();
        if (index !== null) d.about.achievements[index].text = text;
        else d.about.achievements.push({ id: "ach-" + Date.now(), text });
        commitChange(d, "Achievements updated");
      }
    );
  }

  function openJoinLinkEditor(index) {
    const d = window.EXJRSync.getData();
    const item = index !== null ? d.joinUs.links[index] : { title: "", subtitle: "", url: "", icon: "💬", style: "connect-wa-channel" };
    openPresetModal(
      index !== null ? "✏️ Edit Contact / Social Link" : "+ Add Contact / Social Link Preset",
      `
      <div class="editor-field-group">
        <label class="form-label">Button Title</label>
        <input class="premium-input" name="title" value="${esc(item.title)}" placeholder="e.g. JOIN OUR WHATSAPP CHANNEL" required />
      </div>
      <div class="editor-field-group">
        <label class="form-label">Subtitle / Phone Number</label>
        <input class="premium-input" name="subtitle" value="${esc(item.subtitle)}" placeholder="e.g. +94 70 188 3223" />
      </div>
      <div class="editor-field-group">
        <label class="form-label">Link URL (WhatsApp / TikTok / Discord)</label>
        <input class="premium-input" name="url" type="url" value="${esc(item.url)}" placeholder="https://..." required />
      </div>
      <div class="editor-field-group">
        <label class="form-label">Icon Emoji</label>
        <input class="premium-input" name="icon" value="${esc(item.icon)}" />
      </div>`,
      (fd) => {
        const updated = {
          id: item.id || "link-" + Date.now(),
          title: fd.get("title").trim(),
          subtitle: fd.get("subtitle").trim(),
          url: fd.get("url").trim(),
          icon: fd.get("icon").trim() || "🔗",
          style: item.style || "connect-wa-channel"
        };
        if (index !== null) d.joinUs.links[index] = updated;
        else d.joinUs.links.push(updated);
        commitChange(d, "Join With Us updated");
      }
    );
  }

  function openHeroEditor(heroId) {
    const d = window.EXJRSync.getData();
    const existing = heroId ? d.heroes.find((h) => h.id === heroId) : { ign: "", points: 150 };
    openPresetModal(
      heroId ? "✏️ Edit Guild War Hero" : "+ Add Guild War Hero Preset",
      `
      <div class="editor-field-group">
        <label class="form-label">Player Name (IGN)</label>
        <input class="premium-input" name="ign" value="${esc(existing.ign)}" placeholder="e.g. EX  xKENZO  ヤ" required />
      </div>
      <div class="editor-field-group">
        <label class="form-label">Guild War Points</label>
        <input class="premium-input" name="points" type="number" min="0" value="${esc(existing.points)}" required />
      </div>`,
      (fd) => {
        const ign = fd.get("ign").trim();
        const points = Number(fd.get("points")) || 0;
        if (heroId) {
          const target = d.heroes.find((h) => h.id === heroId);
          if (target) {
            target.ign = ign;
            target.points = points;
          }
        } else {
          d.heroes.push({ id: "h-" + Date.now(), ign, points });
        }
        commitChange(d, "Guild War Heroes updated");
      }
    );
  }

  function openScheduleEditor(index) {
    const d = window.EXJRSync.getData();
    const s = index !== null
      ? d.schedules[index]
      : { title: "EXECUTORS JR vs ", date: "", time: "10:00 PM", type: "CS No Rules Custom - BO3", jrLeader: "EX xKENZO", opponentLeader: "" };
    openPresetModal(
      index !== null ? "✏️ Edit Match Schedule" : "+ Add Match Schedule Preset",
      `
      <div class="editor-field-group">
        <label class="form-label">Match Title</label>
        <input class="premium-input" name="title" value="${esc(s.title)}" required />
      </div>
      <div class="editor-field-group">
        <label class="form-label">Match Date</label>
        <input class="premium-input" name="date" value="${esc(s.date)}" placeholder="e.g. 2026 December 05" required />
      </div>
      <div class="editor-field-group">
        <label class="form-label">Match Time</label>
        <input class="premium-input" name="time" value="${esc(s.time)}" placeholder="e.g. 10:00 PM" required />
      </div>
      <div class="editor-field-group">
        <label class="form-label">Match Type / Format</label>
        <input class="premium-input" name="type" value="${esc(s.type)}" required />
      </div>
      <div class="editor-field-group">
        <label class="form-label">JR Leader</label>
        <input class="premium-input" name="jrLeader" value="${esc(s.jrLeader)}" required />
      </div>
      <div class="editor-field-group">
        <label class="form-label">Opponent Leader</label>
        <input class="premium-input" name="opponentLeader" value="${esc(s.opponentLeader)}" required />
      </div>`,
      (fd) => {
        const item = {
          id: s.id || "sch-" + Date.now(),
          title: fd.get("title").trim(),
          date: fd.get("date").trim(),
          time: fd.get("time").trim(),
          type: fd.get("type").trim(),
          jrLeader: fd.get("jrLeader").trim(),
          opponentLeader: fd.get("opponentLeader").trim()
        };
        if (index !== null) d.schedules[index] = item;
        else d.schedules.unshift(item);
        commitChange(d, "Match Schedule published");
      }
    );
  }

  function openResultEditor(index) {
    const d = window.EXJRSync.getData();
    const r = index !== null
      ? d.results[index]
      : { title: "", status: "BOOYAH! (VICTORY)", isVictory: true, mode: "Battle Royale", map: "BERMUDA", date: "", photo: "", notes: "" };
    openPresetModal(
      index !== null ? "✏️ Edit Match Result" : "+ Add Match Result + Photo Preset",
      `
      <div class="editor-field-group">
        <label class="form-label">Match Title</label>
        <input class="premium-input" name="title" value="${esc(r.title)}" placeholder="e.g. 4th Match - EXECUTORS JR vs TEAM X" required />
      </div>
      <div class="editor-field-group">
        <label class="form-label">Result Status</label>
        <select class="premium-select" name="outcome">
          <option value="win" ${r.isVictory ? "selected" : ""}>BOOYAH! (VICTORY)</option>
          <option value="loss" ${!r.isVictory ? "selected" : ""}>DEFEAT (GG)</option>
        </select>
      </div>
      <div class="editor-field-group">
        <label class="form-label">Mode</label>
        <input class="premium-input" name="mode" value="${esc(r.mode)}" placeholder="Battle Royale / Clash Squad" required />
      </div>
      <div class="editor-field-group">
        <label class="form-label">Map</label>
        <input class="premium-input" name="map" value="${esc(r.map)}" placeholder="BERMUDA / PURGATORY" required />
      </div>
      <div class="editor-field-group">
        <label class="form-label">Date</label>
        <input class="premium-input" name="date" value="${esc(r.date)}" placeholder="e.g. DECEMBER 01 2026" required />
      </div>
      <div class="editor-field-group">
        <label class="form-label">Match Screenshot Photo (Upload or Paste URL)</label>
        <div class="photo-upload-box">
          <input type="file" accept="image/*" data-photo-file />
          <input class="premium-input" name="photo" data-photo-url value="${esc(r.photo)}" placeholder="Or paste image URL (https://...)" />
          <img src="${esc(r.photo)}" class="photo-preview-img ${r.photo ? "" : "hidden"}" data-photo-preview alt="Preview" />
        </div>
      </div>
      <div class="editor-field-group">
        <label class="form-label">Short Note (Optional)</label>
        <input class="premium-input" name="notes" value="${esc(r.notes || "")}" placeholder="MVP or match highlight..." />
      </div>`,
      (fd) => {
        const isVictory = fd.get("outcome") === "win";
        const item = {
          id: r.id || "res-" + Date.now(),
          title: fd.get("title").trim(),
          status: isVictory ? "BOOYAH! (VICTORY)" : "DEFEAT (GG)",
          isVictory,
          mode: fd.get("mode").trim(),
          map: fd.get("map").trim(),
          date: fd.get("date").trim(),
          photo: window.EXJRSync.normalizePhotoUrl(fd.get("photo").trim()),
          notes: fd.get("notes").trim()
        };
        if (index !== null) d.results[index] = item;
        else {
          d.results.unshift(item);
          state.expandedResults[item.id] = true;
        }
        commitChange(d, "Match Result published");
      }
    );
  }

  function openRuleEditor(listKey, index) {
    const d = window.EXJRSync.getData();
    const existing = index !== null ? d.rules[listKey][index] : { text: "" };
    openPresetModal(
      index !== null ? "✏️ Edit Item" : "+ Add Requirement / Rule Preset",
      `<div class="editor-field-group">
        <label class="form-label">Text (Sinhala or English)</label>
        <textarea class="premium-textarea" name="text" rows="3" required>${esc(existing.text)}</textarea>
      </div>`,
      (fd) => {
        const text = fd.get("text").trim();
        if (index !== null) d.rules[listKey][index].text = text;
        else d.rules[listKey].push({ id: listKey + "-" + Date.now(), text });
        commitChange(d, "Rules updated");
      }
    );
  }

  function openPackageEditor(catKey, index) {
    const d = window.EXJRSync.getData();
    const existing = catKey && index !== null
      ? d.topup[catKey][index]
      : { name: "", diamonds: "", price: 100, icon: "💎", image: "assets/store/diamonds.png", info: "" };
    const iconOptions = (window.EXJR_STORE_ICONS || [])
      .map((ic) => `<option value="${esc(ic.path)}" ${existing.image === ic.path ? "selected" : ""}>${esc(ic.label)}</option>`)
      .join("");

    openPresetModal(
      index !== null ? "✏️ Edit Top-Up Package" : "+ Add Top-Up Package Preset",
      `
      <div class="editor-field-group">
        <label class="form-label">Category</label>
        <select class="premium-select" name="category" ${index !== null ? "disabled" : ""}>
          <option value="diamondPacks" ${catKey === "diamondPacks" ? "selected" : ""}>💎 Diamond Packs</option>
          <option value="membershipPacks" ${catKey === "membershipPacks" ? "selected" : ""}>👑 Membership Packs</option>
          <option value="levelUpPacks" ${catKey === "levelUpPacks" ? "selected" : ""}>⚡ Level Up Pass Packs</option>
        </select>
      </div>
      <div class="editor-field-group">
        <label class="form-label">Package Name</label>
        <input class="premium-input" name="name" value="${esc(existing.name)}" placeholder="e.g. 520 Diamonds" required />
      </div>
      <div class="editor-field-group">
        <label class="form-label">Diamond Count / Pack Value</label>
        <input class="premium-input" name="diamonds" value="${esc(existing.diamonds || "")}" placeholder="e.g. 520 or Weekly" />
      </div>
      <div class="editor-field-group">
        <label class="form-label">Price (LKR / Rs.)</label>
        <input class="premium-input" name="price" type="number" step="0.01" min="1" value="${esc(existing.price)}" required />
      </div>
      <div class="editor-field-group">
        <label class="form-label">Select Store Icon Preset</label>
        <select class="premium-select" id="pkg-icon-preset-select">
          <option value="">-- Custom Upload / URL below --</option>
          ${iconOptions}
        </select>
      </div>
      <div class="editor-field-group">
        <label class="form-label">Package Icon Image (Upload Custom Photo or Paste URL)</label>
        <div class="photo-upload-box">
          <input type="file" accept="image/*" data-photo-file />
          <input class="premium-input" name="image" data-photo-url value="${esc(existing.image || "assets/store/diamonds.png")}" placeholder="assets/store/diamonds.png or https://..." required />
          <img src="${esc(existing.image || "assets/store/diamonds.png")}" class="photo-preview-img" data-photo-preview alt="Icon Preview" style="max-height:90px;object-fit:contain;background:#fff;padding:6px;border-radius:10px;" />
        </div>
      </div>
      <div class="editor-field-group">
        <label class="form-label">Package Info Note (Shown on (i) button)</label>
        <input class="premium-input" name="info" value="${esc(existing.info || "")}" placeholder="e.g. Instant delivery to your Free Fire ID" />
      </div>`,
      (fd) => {
        const targetCat = catKey || fd.get("category");
        const pkg = {
          id: existing.id || "pkg-" + Date.now(),
          name: fd.get("name").trim(),
          diamonds: (fd.get("diamonds") || "").trim(),
          price: Number(fd.get("price")) || 0,
          icon: existing.icon || (targetCat === "membershipPacks" ? "👑" : targetCat === "levelUpPacks" ? "⚡" : "💎"),
          image: window.EXJRSync.normalizePhotoUrl((fd.get("image") || "").trim()) || "assets/store/diamonds.png",
          info: (fd.get("info") || "").trim()
        };
        if (index !== null && catKey) d.topup[catKey][index] = pkg;
        else d.topup[targetCat].push(pkg);
        commitChange(d, "BENA TOPUP STORE updated");
      }
    );

    // Wire up preset dropdown -> updates image URL & preview live
    const presetSel = document.getElementById("pkg-icon-preset-select");
    const urlInput = editorFieldsContainer.querySelector("[data-photo-url]");
    const prevImg = editorFieldsContainer.querySelector("[data-photo-preview]");
    presetSel?.addEventListener("change", () => {
      if (presetSel.value && urlInput) {
        urlInput.value = presetSel.value;
        if (prevImg) {
          prevImg.src = presetSel.value;
          prevImg.classList.remove("hidden");
        }
      }
    });
  }

  function openDesignEditor(index) {
    const d = window.EXJRSync.getData();
    const des = index !== null
      ? d.designs[index]
      : { title: "", category: "POSTER", designer: state.elderName.toUpperCase() || "EX DESIGN", photo: "", description: "" };
    openPresetModal(
      index !== null ? "✏️ Edit Design" : "+ Add Design Showcase + Photo Preset",
      `
      <div class="editor-field-group">
        <label class="form-label">Design Title</label>
        <input class="premium-input" name="title" value="${esc(des.title)}" placeholder="e.g. Tournament Victory Poster" required />
      </div>
      <div class="editor-field-group">
        <label class="form-label">Category</label>
        <select class="premium-select" name="category">
          <option value="OFFICIAL LOGO" ${des.category === "OFFICIAL LOGO" ? "selected" : ""}>OFFICIAL LOGO</option>
          <option value="POSTER" ${des.category === "POSTER" ? "selected" : ""}>POSTER</option>
          <option value="BANNER" ${des.category === "BANNER" ? "selected" : ""}>BANNER</option>
          <option value="THUMBNAIL" ${des.category === "THUMBNAIL" ? "selected" : ""}>THUMBNAIL</option>
          <option value="JERSEY / GFX" ${des.category === "JERSEY / GFX" ? "selected" : ""}>JERSEY / GFX</option>
        </select>
      </div>
      <div class="editor-field-group">
        <label class="form-label">Designer Name</label>
        <input class="premium-input" name="designer" value="${esc(des.designer)}" required />
      </div>
      <div class="editor-field-group">
        <label class="form-label">Artwork Photo (Upload or Paste URL)</label>
        <div class="photo-upload-box">
          <input type="file" accept="image/*" data-photo-file />
          <input class="premium-input" name="photo" data-photo-url value="${esc(des.photo)}" placeholder="Or paste image URL (https://...)" required />
          <img src="${esc(des.photo)}" class="photo-preview-img ${des.photo ? "" : "hidden"}" data-photo-preview alt="Preview" />
        </div>
      </div>
      <div class="editor-field-group">
        <label class="form-label">Short Description</label>
        <input class="premium-input" name="description" value="${esc(des.description || "")}" placeholder="Optional caption..." />
      </div>`,
      (fd) => {
        const item = {
          id: des.id || "des-" + Date.now(),
          title: fd.get("title").trim(),
          category: fd.get("category"),
          designer: fd.get("designer").trim(),
          photo: window.EXJRSync.normalizePhotoUrl(fd.get("photo").trim()),
          description: fd.get("description").trim()
        };
        if (index !== null) d.designs[index] = item;
        else d.designs.unshift(item);
        commitChange(d, "Our Designs updated");
      }
    );
  }

  // =========================================================================
  // 8. MODALS, LIGHTBOX & TOAST HELPERS
  // =========================================================================
  function openModal(id) {
    const el = document.getElementById(id);
    if (el) el.classList.remove("hidden");
  }

  function closeModal(id) {
    const el = document.getElementById(id);
    if (el) el.classList.add("hidden");
  }

  function bindLightboxTriggers() {
    tabContent.querySelectorAll("[data-lightbox-src]").forEach((el) => {
      el.addEventListener("click", () => {
        const lbImg = document.getElementById("lightbox-img"); lbImg.referrerPolicy = "no-referrer"; lbImg.src = el.dataset.lightboxSrc;
        document.getElementById("lightbox-caption").textContent = el.dataset.lightboxCap || "";
        openModal("lightbox-modal");
      });
    });
  }

  function showToast(message, type = "info") {
    const container = document.getElementById("toast-container");
    const toast = document.createElement("div");
    toast.className = `toast ${type}`;
    toast.textContent = message;
    container.appendChild(toast);
    setTimeout(() => {
      toast.style.opacity = "0";
      toast.style.transition = "opacity 0.25s ease";
      setTimeout(() => toast.remove(), 260);
    }, 3200);
  }

  // =========================================================================
  // 9. EVENT WIRING
  // =========================================================================
  function bindEvents() {
    // Member Login button (Yellow)
    document.getElementById("btn-member-login").addEventListener("click", () => {
      enterPortal("member");
    });

    // Elder Login button (Light Blue) -> Show 2-Step Auth Card
    document.getElementById("btn-elder-open").addEventListener("click", () => {
      loginGateCard.classList.add("hidden");
      elderAuthCard.classList.remove("hidden");
      elderStep1Form.classList.remove("hidden");
      elderStep2Form.classList.add("hidden");
      elderStep1Error.classList.add("hidden");
      elderNameInput.value = "";
      elderNameInput.focus();
    });

    document.getElementById("btn-elder-back-gate").addEventListener("click", () => {
      elderAuthCard.classList.add("hidden");
      loginGateCard.classList.remove("hidden");
    });

    document.getElementById("btn-change-elder").addEventListener("click", () => {
      elderStep2Form.classList.add("hidden");
      elderStep1Form.classList.remove("hidden");
      elderNameInput.focus();
    });

    // Elder Step 1: Strict Whitelist Verification
    elderStep1Form.addEventListener("submit", (e) => {
      e.preventDefault();
      const typed = elderNameInput.value.trim().toLowerCase().replace(/\s+/g, " ");
      const allowed = window.EXJR_CONFIG.AUTHORIZED_ELDERS;

      if (!allowed.includes(typed)) {
        elderStep1Error.textContent = "Access Denied — Only Authorized EXECUTORS JR Elders can proceed.";
        elderStep1Error.classList.remove("hidden");
        elderAuthCard.classList.add("shake");
        setTimeout(() => elderAuthCard.classList.remove("shake"), 450);
        return;
      }

      pendingElderName = typed;
      verifiedElderNameEl.textContent = typed.toUpperCase();
      elderStep1Error.classList.add("hidden");
      elderStep2Error.classList.add("hidden");
      elderStep1Form.classList.add("hidden");
      elderStep2Form.classList.remove("hidden");
      elderPasswordInput.value = "";
      elderPasswordInput.focus();
    });

    // Elder Step 2: Elder Password Verification
    elderStep2Form.addEventListener("submit", (e) => {
      e.preventDefault();
      const pass = elderPasswordInput.value;
      if (pass !== window.EXJR_CONFIG.ELDER_PASSWORD) {
        elderStep2Error.textContent = "Invalid Elder Password. Please try again.";
        elderStep2Error.classList.remove("hidden");
        elderAuthCard.classList.add("shake");
        setTimeout(() => elderAuthCard.classList.remove("shake"), 450);
        return;
      }
      elderStep2Error.classList.add("hidden");
      enterPortal("elder", pendingElderName, pass);
    });

    document.getElementById("toggle-pass-vis").addEventListener("click", () => {
      elderPasswordInput.type = elderPasswordInput.type === "password" ? "text" : "password";
    });

    // Logout / Exit to Login Screen
    document.getElementById("btn-logout").addEventListener("click", () => {
      state.role = null;
      state.previewAsMember = false;
      window.EXJRSync.stopPolling();
      appView.classList.add("hidden");
      floatingCartBtn.classList.add("hidden");
      elderAuthCard.classList.add("hidden");
      loginGateCard.classList.remove("hidden");
      loginView.classList.remove("hidden");
    });

    // 8 Tabs Navigation
    document.querySelectorAll("#tab-nav-list .tab-btn").forEach((btn) => {
      btn.addEventListener("click", () => {
        state.activeTab = btn.dataset.tab;
        renderActiveTab();
      });
    });

    // Elder Command Bar Actions
    document.getElementById("btn-toggle-preview").addEventListener("click", () => {
      state.previewAsMember = !state.previewAsMember;
      updateRoleUI();
      renderActiveTab();
    });

    document.getElementById("btn-sync-now").addEventListener("click", async () => {
      const res = await window.EXJRSync.pullFromCloud(false);
      renderActiveTab();
      showToast(res.ok ? "Synced latest data from Google Sheet!" : "Running in Live Local mode.", "success");
    });

    document.getElementById("btn-open-cloud-setup").addEventListener("click", () => {
      document.getElementById("cloud-endpoint-input").value = window.EXJRSync.getEndpoint();
      const cidEl = document.getElementById("google-client-id-input");
      if (cidEl && window.EXJRSync.getGoogleClientId) cidEl.value = window.EXJRSync.getGoogleClientId();
      openModal("settings-modal");
    });

    // Mode, Theme & Settings Buttons
    document.getElementById("login-mode-btn").addEventListener("click", toggleDarkLight);
    document.getElementById("app-mode-btn").addEventListener("click", toggleDarkLight);
    document.getElementById("theme-cycle-btn").addEventListener("click", cycleTheme);

    const openSettings = () => {
      document.getElementById("cloud-endpoint-input").value = window.EXJRSync.getEndpoint();
      const cidEl = document.getElementById("google-client-id-input");
      if (cidEl && window.EXJRSync.getGoogleClientId) cidEl.value = window.EXJRSync.getGoogleClientId();
      openModal("settings-modal");
    };
    document.getElementById("login-settings-btn").addEventListener("click", openSettings);
    document.getElementById("app-settings-btn").addEventListener("click", openSettings);

    document.getElementById("toggle-reduce-anim").addEventListener("change", (e) => {
      state.prefs.reduceAnimations = e.target.checked;
      applyPrefs();
      savePrefs();
      showToast(
        state.prefs.reduceAnimations ? "Budget Phone Mode ON (Animations Reduced)" : "Full Animations Enabled",
        "success"
      );
    });

    document.querySelectorAll("[data-set-mode]").forEach((btn) =>
      btn.addEventListener("click", () => {
        state.prefs.mode = btn.dataset.setMode;
        applyPrefs();
        savePrefs();
      })
    );

    document.querySelectorAll("[data-set-theme]").forEach((btn) =>
      btn.addEventListener("click", () => {
        state.prefs.theme = btn.dataset.setTheme;
        applyPrefs();
        savePrefs();
      })
    );

    document.querySelectorAll("[data-set-font]").forEach((btn) =>
      btn.addEventListener("click", () => {
        state.prefs.font = btn.dataset.setFont;
        applyPrefs();
        savePrefs();
        showToast(
          state.prefs.font === "professional" ? "Font: Professional Clean" : "Font: Esports Gaming",
          "success"
        );
      })
    );

    // PWA Install Prompt Handling
    let deferredInstallPrompt = null;
    window.addEventListener("beforeinstallprompt", (e) => {
      e.preventDefault();
      deferredInstallPrompt = e;
    });

    const installBtn = document.getElementById("btn-install-pwa");
    if (installBtn) {
      installBtn.addEventListener("click", async () => {
        if (deferredInstallPrompt) {
          deferredInstallPrompt.prompt();
          const choice = await deferredInstallPrompt.userChoice;
          if (choice.outcome === "accepted") {
            showToast("EXECUTORS JR App installing to Home Screen!", "success");
          }
          deferredInstallPrompt = null;
        } else {
          showToast("Browser Menu (⋮ / Share) → 'Add to Home Screen' ඔබලා install කරන්න.", "info");
        }
      });
    }

    // Cloud Sync Settings Buttons (Elder Only)
    document.getElementById("btn-save-endpoint").addEventListener("click", async () => {
      const url = document.getElementById("cloud-endpoint-input").value.trim();
      window.EXJRSync.setEndpoint(url);
      const cidEl = document.getElementById("google-client-id-input");
      if (cidEl && window.EXJRSync.setGoogleClientId) {
        window.EXJRSync.setGoogleClientId(cidEl.value.trim());
      }
      if (url) {
        const res = await window.EXJRSync.pullFromCloud(false);
        showToast(res.ok ? "Connected to Google Sheet / Cloud API!" : "Endpoint saved (check URL permissions).", "success");
      } else {
        showToast("Switched to Local Real-Time Sync mode.", "success");
      }
      renderActiveTab();
    });

    document.getElementById("btn-push-all").addEventListener("click", async () => {
      const d = window.EXJRSync.getData();
      const res = await window.EXJRSync.saveData(d, state.elderName, state.elderPassword);
      showToast(res.mode === "cloud" ? "All guild data pushed to Google Sheet!" : "Connect a Google Sheet URL first.", res.mode === "cloud" ? "success" : "error");
    });

    document.getElementById("btn-export-json").addEventListener("click", () => {
      const blob = new Blob([JSON.stringify(window.EXJRSync.getData(), null, 2)], { type: "application/json" });
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = "executors-jr-backup.json";
      a.click();
      URL.revokeObjectURL(url);
    });

    document.getElementById("btn-reset-defaults").addEventListener("click", async () => {
      if (!confirm("Reset all guild tabs back to original default data?")) return;
      await window.EXJRSync.resetToDefaults(state.elderName, state.elderPassword);
      renderActiveTab();
      showToast("Restored default guild data.", "success");
    });

    // Editor Modal Submit
    editorModalForm.addEventListener("submit", (e) => {
      e.preventDefault();
      if (activeEditorHandler) {
        const fd = new FormData(editorModalForm);
        activeEditorHandler(fd);
      }
      closeModal("editor-modal");
    });

    // Floating Cart Click
    floatingCartBtn.addEventListener("click", openCartModal);

    // Modal Close Triggers
    document.querySelectorAll("[data-close-modal]").forEach((btn) =>
      btn.addEventListener("click", () => closeModal(btn.dataset.closeModal))
    );
    document.querySelectorAll(".modal-overlay").forEach((overlay) =>
      overlay.addEventListener("click", (e) => {
        if (e.target === overlay) overlay.classList.add("hidden");
      })
    );

    // Subscribe to Real-Time Data Updates (only re-render when data actually changed!)
    window.EXJRSync.subscribe((_data, statusText, dataChanged) => {
      if (syncStatusText && statusText) syncStatusText.textContent = statusText;
      if (state.role !== null && dataChanged) {
        renderActiveTab();
      }
    });
  }

  // =========================================================================
  // INIT
  // =========================================================================
  if (window.BenaStore) {
    window.BenaStore.init({
      getCart: () => state.cart,
      setCartQty: (pkgId, delta) => {
        const next = (state.cart[pkgId] || 0) + delta;
        if (next > 0) state.cart[pkgId] = next;
        else delete state.cart[pkgId];
        renderActiveTab();
      },
      getPlayerUid: () => state.playerUid,
      setPlayerUid: (uid) => { state.playerUid = uid; },
      openPackageEditor: (catKey, idx) => openPackageEditor(catKey, idx),
      deletePackage: (catKey, idx) => {
        const d = window.EXJRSync.getData();
        d.topup[catKey].splice(idx, 1);
        commitChange(d, "Package removed");
      },
      showToast: (msg, type) => showToast(msg, type),
      installPwa: () => document.getElementById("btn-install-pwa")?.click()
    });
  }

  try {
    const params = new URLSearchParams(window.location.search);
    if (params.get("tab") === "topup") {
      state.activeTab = "topup";
    }
  } catch (_) {}

  loadPrefs();
  startClock();
  bindEvents();
  runSplashIntro();

  // Register PWA Service Worker
  if ("serviceWorker" in navigator && (location.protocol === "https:" || location.hostname === "localhost" || location.hostname === "127.0.0.1")) {
    window.addEventListener("load", () => {
      navigator.serviceWorker.register("./sw.js").catch((err) => {
        console.warn("SW registration skipped:", err);
      });
    });
  }
})();
