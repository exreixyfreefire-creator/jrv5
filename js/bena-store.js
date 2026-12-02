/**
 * =========================================================================
 * BENA TOPUP STORE — Complete Interactive Controller
 * - Crisp White Light UI (Default White Mode, scoped to Top-Up tab only)
 * - Winter Snowfall Effect (Toggleable via Snowflake button)
 * - Google Sign-Up / Log-In with Cross-Device Duplicate Account Detection
 *   ("Account already signed in. Log in") via Google Identity Services + Google Sheets
 * - Persistent Cloud Order History & Last 3 Saved Player IDs (survives months/devices)
 * - Clipboard Auto-Paste Button + Real Free Fire Player ID -> IGN Verification
 * - Scroll-Reveal Staggered Package Animations (IntersectionObserver)
 * - Full Elder Live Edit support (Name, Price, Diamond Count, Icon, Info)
 * =========================================================================
 */

window.BenaStore = (function () {
  const SESSION_KEY = "bena_store_user_session_v1";
  const LOCAL_USERS_KEY = "bena_store_local_users_v1";
  const SNOW_PREF_KEY = "bena_store_snow_v1";

  let callbacks = {
    getCart: () => ({}),
    setCartQty: () => {},
    getPlayerUid: () => "",
    setPlayerUid: () => {},
    openPackageEditor: () => {},
    deletePackage: () => {},
    showToast: () => {},
    installPwa: () => {}
  };

  const storeState = {
    user: null,              // { email, name, picture, recentIds: [{uid, nickname, updatedAt}], orders: [...] }
    verifiedUid: "",
    verifiedNickname: "",
    verifying: false,
    snowEnabled: true,
    menuOpen: false,
    recentOpen: false,
    howItWorksOpen: false,
    activeCategory: "all",   // "all" | "diamondPacks" | "membershipPacks" | "levelUpPacks"
    snowRafId: null
  };

  function esc(str) {
    return String(str ?? "")
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;")
      .replace(/'/g, "&#39;");
  }

  function formatRs(price) {
    const n = Number(price) || 0;
    return `Rs. ${n.toFixed(2)}`;
  }

  // =========================================================================
  // 1. PERSISTENT USER SESSION & LOCAL FALLBACK DB
  // =========================================================================
  function loadSession() {
    try {
      const snowPref = localStorage.getItem(SNOW_PREF_KEY);
      if (snowPref !== null) storeState.snowEnabled = snowPref === "1";
    } catch (_) {}

    try {
      const saved = JSON.parse(localStorage.getItem(SESSION_KEY) || "null");
      if (saved && saved.email) {
        storeState.user = saved;
        // Silently refresh user's cloud history & 3 recent IDs on load
        refreshUserFromCloud_(saved.email);
      }
    } catch (_) {}
  }

  function saveSession(userObj) {
    storeState.user = userObj;
    try {
      if (userObj) {
        localStorage.setItem(SESSION_KEY, JSON.stringify(userObj));
        saveLocalUserRecord_(userObj);
      } else {
        localStorage.removeItem(SESSION_KEY);
      }
    } catch (_) {}
  }

  function getLocalUsersMap_() {
    try {
      return JSON.parse(localStorage.getItem(LOCAL_USERS_KEY) || "{}") || {};
    } catch (_) {
      return {};
    }
  }

  function saveLocalUserRecord_(userObj) {
    if (!userObj || !userObj.email) return;
    try {
      const map = getLocalUsersMap_();
      map[userObj.email.toLowerCase()] = userObj;
      localStorage.setItem(LOCAL_USERS_KEY, JSON.stringify(map));
    } catch (_) {}
  }

  async function refreshUserFromCloud_(email) {
    if (!email || !window.EXJRSync || !window.EXJRSync.getEndpoint()) return;
    const res = await window.EXJRSync.callCloudAction({
      action: "userAuth",
      mode: "login",
      email
    });
    if (res && res.ok && res.found && res.user) {
      saveSession(res.user);
    }
  }

  function getRecentIds() {
    if (storeState.user && Array.isArray(storeState.user.recentIds)) {
      return storeState.user.recentIds.slice(0, 3);
    }
    return [];
  }

  async function addRecentId(uid, nickname) {
    if (!storeState.user || !uid) return;
    let list = Array.isArray(storeState.user.recentIds) ? [...storeState.user.recentIds] : [];
    list = list.filter((it) => String(it.uid) !== String(uid));
    list.unshift({
      uid: String(uid),
      nickname: String(nickname || "Free Fire Player"),
      updatedAt: new Date().toISOString()
    });
    list = list.slice(0, 3);
    storeState.user.recentIds = list;
    saveSession(storeState.user);

    if (window.EXJRSync && window.EXJRSync.getEndpoint()) {
      await window.EXJRSync.callCloudAction({
        action: "saveUserRecentIds",
        email: storeState.user.email,
        recentIds: list
      });
    }
  }

  async function removeRecentId(uid) {
    if (!storeState.user) return;
    storeState.user.recentIds = (storeState.user.recentIds || []).filter((it) => String(it.uid) !== String(uid));
    saveSession(storeState.user);

    if (window.EXJRSync && window.EXJRSync.getEndpoint()) {
      await window.EXJRSync.callCloudAction({
        action: "saveUserRecentIds",
        email: storeState.user.email,
        recentIds: storeState.user.recentIds
      });
    }
  }

  async function recordOrder(order) {
    if (!storeState.user) return;
    const nextOrders = [order, ...(storeState.user.orders || [])].slice(0, 50);
    storeState.user.orders = nextOrders;

    if (order.uid) {
      let list = (storeState.user.recentIds || []).filter((it) => String(it.uid) !== String(order.uid));
      list.unshift({
        uid: String(order.uid),
        nickname: String(order.nickname || storeState.verifiedNickname || "Free Fire Player"),
        updatedAt: order.date || new Date().toISOString()
      });
      storeState.user.recentIds = list.slice(0, 3);
    }
    saveSession(storeState.user);

    if (window.EXJRSync && window.EXJRSync.getEndpoint()) {
      const res = await window.EXJRSync.callCloudAction({
        action: "saveUserOrder",
        email: storeState.user.email,
        order
      });
      if (res && res.ok && res.orders) {
        storeState.user.orders = res.orders;
        if (res.recentIds) storeState.user.recentIds = res.recentIds;
        saveSession(storeState.user);
      }
    }
  }

  // =========================================================================
  // 2. GOOGLE SIGN-UP / LOG-IN WITH CROSS-DEVICE DUPLICATE DETECTION
  // =========================================================================
  function decodeJwtPayload_(jwt) {
    try {
      const base64Url = jwt.split(".")[1];
      const base64 = base64Url.replace(/-/g, "+").replace(/_/g, "/");
      const jsonPayload = decodeURIComponent(
        atob(base64)
          .split("")
          .map((c) => "%" + ("00" + c.charCodeAt(0).toString(16)).slice(-2))
          .join("")
      );
      return JSON.parse(jsonPayload);
    } catch (_) {
      return null;
    }
  }

  async function processUserAuth(mode, profile) {
    const email = String(profile.email || "").trim().toLowerCase();
    const name = String(profile.name || "").trim() || email.split("@")[0];
    const picture = String(profile.picture || "").trim();
    const googleSub = String(profile.sub || "").trim();

    if (!email || !email.includes("@")) {
      return { ok: false, error: "කරුණාකර වලංගු Gmail / Email ලිපිනයක් ඇතුළත් කරන්න." };
    }

    // 1. Try Google Sheets Cloud Auth first (Cross-device Laptop <-> Phone!)
    if (window.EXJRSync && window.EXJRSync.getEndpoint()) {
      const cloudRes = await window.EXJRSync.callCloudAction({
        action: "userAuth",
        mode,
        email,
        name,
        picture,
        googleSub
      });
      if (cloudRes && cloudRes.ok) {
        if (mode === "signup" && cloudRes.alreadyExists) {
          return {
            ok: false,
            alreadyExists: true,
            message: "Account already signed in. Log in",
            existingUser: cloudRes.user
          };
        }
        if (mode === "login" && cloudRes.found === false) {
          return {
            ok: false,
            notFound: true,
            message: "මෙම Email එකෙන් කලින් Sign Up වී නැත. කරුණාකර පළමුව Sign Up වන්න."
          };
        }
        if (cloudRes.user) {
          saveSession(cloudRes.user);
          return { ok: true, user: cloudRes.user };
        }
      }
    }

    // 2. Local fallback when Cloud URL is not configured yet
    const localMap = getLocalUsersMap_();
    const existing = localMap[email];
    const nowIso = new Date().toISOString();

    if (mode === "signup") {
      if (existing) {
        return {
          ok: false,
          alreadyExists: true,
          message: "Account already signed in. Log in",
          existingUser: existing
        };
      }
      const newUser = {
        email,
        name,
        picture,
        googleSub,
        createdAt: nowIso,
        lastLogin: nowIso,
        recentIds: [],
        orders: []
      };
      saveSession(newUser);
      return { ok: true, user: newUser };
    }

    // mode === "login"
    if (!existing) {
      return {
        ok: false,
        notFound: true,
        message: "මෙම Email එකෙන් කලින් Sign Up වී නැත. කරුණාකර පළමුව Sign Up වන්න."
      };
    }
    existing.lastLogin = nowIso;
    if (name) existing.name = name;
    if (picture) existing.picture = picture;
    saveSession(existing);
    return { ok: true, user: existing };
  }

  function ensureModalRoot_() {
    let root = document.getElementById("bena-dynamic-modal");
    if (!root) {
      root = document.createElement("div");
      root.id = "bena-dynamic-modal";
      root.className = "bena-modal-overlay hidden";
      root.addEventListener("click", (e) => {
        if (e.target === root) closeBenaModal();
      });
      document.body.appendChild(root);
    }
    return root;
  }

  function closeBenaModal() {
    const root = document.getElementById("bena-dynamic-modal");
    if (root) {
      root.classList.add("hidden");
      root.innerHTML = "";
    }
  }

  function openAuthModal(initialMode = "signup", noticeText = "") {
    const root = ensureModalRoot_();
    let mode = initialMode;

    function renderAuthBox(alertHtml = "") {
      const clientId = window.EXJRSync ? window.EXJRSync.getGoogleClientId() : "";
      const hasGoogleOAuth = Boolean(clientId && window.google && window.google.accounts && window.google.accounts.id);

      root.innerHTML = `
        <div class="bena-modal-box">
          <button type="button" class="bena-modal-close" id="bena-auth-close" aria-label="Close">✕</button>
          <div style="text-align:center;">
            <img src="assets/logo.jpg" alt="BENA TOPUP STORE" style="width:48px;height:48px;border-radius:50%;object-fit:cover;border:2px solid #0f172a;margin-bottom:6px;" />
            <h3 style="margin:0;font-size:1.22rem;font-weight:800;color:#0f172a;">BENA TOPUP STORE</h3>
            <div style="font-size:0.8rem;color:#64748b;margin-top:3px;">
              ${mode === "signup" ? "Top-Up කිරීමට Google ගිණුමෙන් Sign Up වන්න" : "ඔබගේ ගිණුමට Log In වී Order History බලන්න"}
            </div>
          </div>

          <div class="bena-auth-tabs">
            <button type="button" class="bena-auth-tab ${mode === "signup" ? "active" : ""}" data-auth-tab="signup">Sign Up</button>
            <button type="button" class="bena-auth-tab ${mode === "login" ? "active" : ""}" data-auth-tab="login">Log In</button>
          </div>

          ${noticeText && !alertHtml ? `<div class="bena-auth-alert info">${esc(noticeText)}</div>` : ""}
          ${alertHtml}

          ${
            hasGoogleOAuth
              ? `<div class="bena-gsi-wrap" id="bena-gsi-btn-slot"></div>
                 <div class="bena-divider-or">OR CONTINUE WITH GMAIL</div>`
              : `<div class="bena-auth-alert info" style="font-size:0.78rem;">
                   🔐 ඔබගේ Google / Gmail ලිපිනයෙන් ${mode === "signup" ? "Sign Up" : "Log In"} වන්න — ඔබේ Order History සහ Saved Player IDs 3 Cloud එකේ ආරක්ෂිතව සුරැකේ.
                 </div>`
          }

          <form id="bena-email-auth-form">
            <label class="bena-field-label" for="bena-auth-email">Google / Gmail Address</label>
            <input type="email" id="bena-auth-email" class="bena-text-input" placeholder="yourname@gmail.com" required autocomplete="email" />
            ${
              mode === "signup"
                ? `<label class="bena-field-label" for="bena-auth-name">Your Name</label>
                   <input type="text" id="bena-auth-name" class="bena-text-input" placeholder="e.g. EX Nova" required autocomplete="name" />`
                : ""
            }
            <button type="submit" class="bena-btn-blue" style="width:100%;" id="bena-auth-submit">
              ${mode === "signup" ? "🚀 Sign Up with Google Account" : "🔓 Log In to My Account"}
            </button>
          </form>
        </div>
      `;

      root.classList.remove("hidden");

      document.getElementById("bena-auth-close")?.addEventListener("click", closeBenaModal);

      root.querySelectorAll("[data-auth-tab]").forEach((btn) => {
        btn.addEventListener("click", () => {
          mode = btn.dataset.authTab;
          noticeText = "";
          renderAuthBox("");
        });
      });

      // Render Official Google Identity Services button if Client ID is configured
      if (hasGoogleOAuth) {
        try {
          window.google.accounts.id.initialize({
            client_id: clientId,
            callback: async (response) => {
              const payload = decodeJwtPayload_(response.credential);
              if (!payload || !payload.email) {
                renderAuthBox(`<div class="bena-auth-alert error">Google login verification failed. Please try again.</div>`);
                return;
              }
              await handleAuthSubmission_(mode, {
                email: payload.email,
                name: payload.name,
                picture: payload.picture,
                sub: payload.sub
              });
            }
          });
          const slot = document.getElementById("bena-gsi-btn-slot");
          if (slot) {
            window.google.accounts.id.renderButton(slot, {
              theme: "outline",
              size: "large",
              width: 320,
              text: mode === "signup" ? "signup_with" : "signin_with",
              shape: "pill"
            });
          }
        } catch (err) {
          console.warn("GIS init skipped cleanly:", err);
        }
      }

      document.getElementById("bena-email-auth-form")?.addEventListener("submit", async (e) => {
        e.preventDefault();
        const emailVal = document.getElementById("bena-auth-email")?.value.trim() || "";
        const nameVal = document.getElementById("bena-auth-name")?.value.trim() || "";
        const submitBtn = document.getElementById("bena-auth-submit");
        if (submitBtn) {
          submitBtn.disabled = true;
          submitBtn.textContent = "Checking account...";
        }
        await handleAuthSubmission_(mode, { email: emailVal, name: nameVal });
      });
    }

    async function handleAuthSubmission_(currentMode, profile) {
      const res = await processUserAuth(currentMode, profile);
      if (res.ok && res.user) {
        closeBenaModal();
        callbacks.showToast(
          currentMode === "signup"
            ? `Welcome ${res.user.name}! Account created.`
            : `Welcome back, ${res.user.name}!`,
          "success"
        );
        triggerRerender_();
        return;
      }

      if (res.alreadyExists) {
        const alertHtml = `
          <div class="bena-auth-alert warn">
            <div>⚠️ <strong>Account already signed in. Log in</strong></div>
            <div style="font-size:0.78rem;font-weight:500;">මෙම Email ගිණුම (${esc(profile.email)}) කලින් ලියාපදිංචි වී ඇත. පහත බටන් එක ඔබා Log In වන්න.</div>
            <button type="button" class="bena-btn-blue" id="bena-quick-switch-login" style="padding:8px 12px;font-size:0.84rem;">
              🔓 Log In as ${esc(res.existingUser?.name || profile.email)}
            </button>
          </div>
        `;
        mode = "login";
        renderAuthBox(alertHtml);
        document.getElementById("bena-quick-switch-login")?.addEventListener("click", async () => {
          const loginRes = await processUserAuth("login", profile);
          if (loginRes.ok) {
            closeBenaModal();
            callbacks.showToast(`Welcome back, ${loginRes.user.name}!`, "success");
            triggerRerender_();
          }
        });
        return;
      }

      if (res.notFound) {
        const alertHtml = `
          <div class="bena-auth-alert error">
            <div>${esc(res.message)}</div>
            <button type="button" class="bena-btn-outline" id="bena-switch-signup" style="align-self:flex-start;">
              Go to Sign Up →
            </button>
          </div>
        `;
        renderAuthBox(alertHtml);
        document.getElementById("bena-switch-signup")?.addEventListener("click", () => {
          mode = "signup";
          renderAuthBox("");
        });
        return;
      }

      renderAuthBox(`<div class="bena-auth-alert error">${esc(res.error || "Sign-in failed. Please try again.")}</div>`);
    }

    renderAuthBox("");
  }

  // =========================================================================
  // 3. FREE FIRE PLAYER ID VERIFICATION + "ACCOUNT VERIFIED!" POPUP
  // =========================================================================
  async function verifyPlayerId(rawUid) {
    const cleanUid = String(rawUid || "").replace(/\D/g, "");
    if (!cleanUid || cleanUid.length < 5 || cleanUid.length > 15) {
      callbacks.showToast("කරුණාකර නිවැරදි Free Fire Player ID (අංක 5–15) ඇතුළත් කරන්න!", "error");
      return;
    }

    storeState.verifying = true;
    triggerRerender_();

    let foundNickname = "";
    const region = (window.EXJR_CONFIG && window.EXJR_CONFIG.FF_REGION) || "SG";

    // 1. Check User's Saved Recent IDs first (instant!)
    const savedMatch = getRecentIds().find((it) => String(it.uid) === cleanUid && it.nickname);
    if (savedMatch) {
      foundNickname = savedMatch.nickname;
    }

    // 2. Call Google Apps Script server-side Free Fire UID Verifier (Zero CORS!)
    if (!foundNickname && window.EXJRSync && window.EXJRSync.getEndpoint()) {
      try {
        const res = await window.EXJRSync.callCloudAction({
          action: "verifyUid",
          uid: cleanUid,
          region
        });
        if (res && res.ok && res.verified && res.nickname) {
          foundNickname = res.nickname;
        }
      } catch (_) {}
    }

    // 3. Optional custom verify API or direct public fallback
    if (!foundNickname) {
      const customApi = (window.EXJR_CONFIG && window.EXJR_CONFIG.FF_VERIFY_API_URL) || "";
      const urls = [];
      if (customApi) urls.push(customApi.replace("{uid}", encodeURIComponent(cleanUid)));
      urls.push(`https://glob-info2.vercel.app/info?uid=${encodeURIComponent(cleanUid)}`);
      urls.push(`https://free-ff-api-src-5plp.onrender.com/api/v1/account?region=${encodeURIComponent(region)}&uid=${encodeURIComponent(cleanUid)}`);

      for (const u of urls) {
        try {
          const ctrl = new AbortController();
          const timer = setTimeout(() => ctrl.abort(), 5500);
          const r = await fetch(u, { signal: ctrl.signal });
          clearTimeout(timer);
          if (r.ok) {
            const j = await r.json();
            const basic = j.basicInfo || (j.data && j.data.basicInfo) || j;
            const nick = basic && (basic.nickname || basic.name || basic.playerName);
            if (nick && String(nick).trim()) {
              foundNickname = String(nick).trim();
              break;
            }
          }
        } catch (_) {}
      }
    }

    storeState.verifying = false;

    if (foundNickname) {
      await completeVerification_(cleanUid, foundNickname);
    } else {
      // Clean fallback modal so customer is NEVER blocked if external free FF API is temporarily offline
      openManualNicknameConfirmModal_(cleanUid);
      triggerRerender_();
    }
  }

  async function completeVerification_(uid, nickname) {
    storeState.verifiedUid = uid;
    storeState.verifiedNickname = nickname;
    storeState.recentOpen = false;
    callbacks.setPlayerUid(uid);
    if (storeState.user) {
      await addRecentId(uid, nickname);
    }
    triggerRerender_();
    showAccountVerifiedPopup_(nickname, uid);
  }

  function showAccountVerifiedPopup_(nickname, uid) {
    const root = ensureModalRoot_();
    root.innerHTML = `
      <div class="bena-modal-box bena-verified-popup">
        <div class="bena-big-check-ring">✓</div>
        <h3>Account Verified!</h3>
        <div class="bena-verified-popup-ign">${esc(nickname)}</div>
        <div class="bena-verified-popup-uid">ID: ${esc(uid)}</div>
        <button type="button" class="bena-btn-blue" id="bena-verified-ok" style="min-width:140px;">OK, Continue</button>
      </div>
    `;
    root.classList.remove("hidden");
    document.getElementById("bena-verified-ok")?.addEventListener("click", closeBenaModal);
  }

  function openManualNicknameConfirmModal_(uid) {
    const root = ensureModalRoot_();
    root.innerHTML = `
      <div class="bena-modal-box">
        <button type="button" class="bena-modal-close" id="bena-man-close">✕</button>
        <h3 style="margin:0 0 6px;font-size:1.1rem;font-weight:800;">🎮 Confirm Player Name</h3>
        <p style="margin:0 0 14px;font-size:0.84rem;color:#64748b;">
          Free Fire server එකෙන් auto-lookup කිරීමට මේ මොහොතේ කාලය ගතවේ. UID <strong>${esc(uid)}</strong> සඳහා ඔබගේ In-Game Name එක ඇතුළත් කර Verify කරන්න:
        </p>
        <form id="bena-man-form">
          <label class="bena-field-label">In-Game Name (IGN)</label>
          <input type="text" id="bena-man-ign" class="bena-text-input" placeholder="e.g. EXxNOV4ヤ" required />
          <button type="submit" class="bena-btn-blue" style="width:100%;">✓ Verify Account</button>
        </form>
      </div>
    `;
    root.classList.remove("hidden");
    document.getElementById("bena-man-close")?.addEventListener("click", closeBenaModal);
    document.getElementById("bena-man-ign")?.focus();
    document.getElementById("bena-man-form")?.addEventListener("submit", async (e) => {
      e.preventDefault();
      const ign = document.getElementById("bena-man-ign")?.value.trim() || `Player ${uid}`;
      closeBenaModal();
      await completeVerification_(uid, ign);
    });
  }

  // =========================================================================
  // 4. ORDER HISTORY & SAVED IDs MODAL + PACKAGE INFO MODAL
  // =========================================================================
  function openHistoryModal() {
    if (!storeState.user) {
      openAuthModal("login", "ඔබගේ Order History බැලීමට කරුණාකර Log In වන්න.");
      return;
    }
    const root = ensureModalRoot_();
    const orders = storeState.user.orders || [];
    const recentIds = getRecentIds();

    root.innerHTML = `
      <div class="bena-modal-box" style="max-width:480px;">
        <button type="button" class="bena-modal-close" id="bena-hist-close">✕</button>
        <h3 style="margin:0 0 4px;font-size:1.15rem;font-weight:800;">📜 My Order History</h3>
        <div style="font-size:0.8rem;color:#64748b;margin-bottom:14px;">${esc(storeState.user.name)} (${esc(storeState.user.email)})</div>

        ${
          recentIds.length > 0
            ? `<div style="margin-bottom:16px;">
                 <div style="font-size:0.74rem;font-weight:800;color:#64748b;letter-spacing:0.06em;margin-bottom:8px;">RECENT SAVED PLAYER IDs (TAP TO COPY)</div>
                 <div style="display:flex;flex-direction:column;gap:6px;">
                   ${recentIds
                     .map(
                       (r) => `
                     <div style="display:flex;align-items:center;justify-content:space-between;padding:8px 11px;border-radius:12px;background:#eff6ff;border:1px solid #dbeafe;">
                       <div>
                         <div style="font-size:0.86rem;font-weight:800;color:#0f172a;">${esc(r.nickname)}</div>
                         <div style="font-size:0.76rem;color:#475569;">ID: ${esc(r.uid)}</div>
                       </div>
                       <div style="display:flex;gap:6px;">
                         <button type="button" class="bena-btn-outline" data-copy-uid="${esc(r.uid)}" style="padding:5px 9px;font-size:0.75rem;">📋 Copy</button>
                         <button type="button" class="bena-btn-blue" data-use-uid="${esc(r.uid)}" data-use-nick="${esc(r.nickname)}" style="padding:5px 10px;font-size:0.75rem;">Use</button>
                       </div>
                     </div>`
                     )
                     .join("")}
                 </div>
               </div>`
            : ""
        }

        <div style="font-size:0.74rem;font-weight:800;color:#64748b;letter-spacing:0.06em;margin-bottom:8px;">PAST TOP-UP ORDERS (${orders.length})</div>
        ${
          orders.length === 0
            ? `<div style="text-align:center;padding:24px 12px;color:#64748b;font-size:0.88rem;background:#f8fafc;border-radius:14px;">
                 තවම Top-Up Orders කිසිවක් නැත. ඔබ දමන හැම Order එකක්ම මෙතන සුරැකේ!
               </div>`
            : orders
                .map(
                  (o) => `
                <div class="bena-order-card">
                  <div class="bena-order-top">
                    <span class="bena-order-id">#${esc(o.id)}</span>
                    <span class="bena-order-date">${esc(new Date(o.date).toLocaleString())}</span>
                  </div>
                  <div class="bena-order-player">🎮 ${esc(o.nickname || "Player")} (ID: ${esc(o.uid)})</div>
                  <div class="bena-order-items">
                    ${(o.items || []).map((it) => `${esc(it.name)} × ${it.qty}`).join(", ")}
                  </div>
                  <div class="bena-order-foot">
                    <span>${formatRs(o.total)}</span>
                    <span class="bena-status-chip">${esc(o.status || "Sent via WhatsApp")}</span>
                  </div>
                </div>`
                )
                .join("")
        }
      </div>
    `;
    root.classList.remove("hidden");

    document.getElementById("bena-hist-close")?.addEventListener("click", closeBenaModal);
    root.querySelectorAll("[data-copy-uid]").forEach((btn) => {
      btn.addEventListener("click", () => {
        copyText_(btn.dataset.copyUid);
        callbacks.showToast(`Player ID ${btn.dataset.copyUid} copied!`, "success");
      });
    });
    root.querySelectorAll("[data-use-uid]").forEach((btn) => {
      btn.addEventListener("click", () => {
        storeState.verifiedUid = btn.dataset.useUid;
        storeState.verifiedNickname = btn.dataset.useNick;
        callbacks.setPlayerUid(btn.dataset.useUid);
        closeBenaModal();
        callbacks.showToast(`Selected ${btn.dataset.useNick} (${btn.dataset.useUid})`, "success");
        triggerRerender_();
      });
    });
  }

  function openPackageInfoModal(pkg) {
    const root = ensureModalRoot_();
    const imgSrc = pkg.image ? window.EXJRSync.normalizePhotoUrl(pkg.image) : "assets/store/diamonds.png";
    root.innerHTML = `
      <div class="bena-modal-box" style="text-align:center;">
        <button type="button" class="bena-modal-close" id="bena-info-close">✕</button>
        <img src="${esc(imgSrc)}" alt="${esc(pkg.name)}" style="height:78px;object-fit:contain;margin-bottom:10px;" />
        <h3 style="margin:0 0 6px;font-size:1.15rem;font-weight:800;">${esc(pkg.name)}</h3>
        <div style="font-size:1.1rem;font-weight:800;color:#2563eb;margin-bottom:10px;">${formatRs(pkg.price)}</div>
        ${pkg.diamonds ? `<div style="display:inline-block;padding:4px 10px;border-radius:999px;background:#eff6ff;color:#1d4ed8;font-size:0.78rem;font-weight:700;margin-bottom:10px;">💎 ${esc(pkg.diamonds)}</div>` : ""}
        <p style="margin:0 0 16px;font-size:0.86rem;color:#475569;line-height:1.5;">
          ${esc(pkg.info || "100% safe & instant Free Fire Top-Up directly to your Player ID via BENA TOPUP STORE.")}
        </p>
        <button type="button" class="bena-btn-blue" id="bena-info-ok" style="width:100%;">Got it</button>
      </div>
    `;
    root.classList.remove("hidden");
    document.getElementById("bena-info-close")?.addEventListener("click", closeBenaModal);
    document.getElementById("bena-info-ok")?.addEventListener("click", closeBenaModal);
  }

  function copyText_(text) {
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(text).catch(() => {});
    } else {
      const ta = document.createElement("textarea");
      ta.value = text;
      document.body.appendChild(ta);
      ta.select();
      try { document.execCommand("copy"); } catch (_) {}
      ta.remove();
    }
  }

  // =========================================================================
  // 5. WINTER SNOWFALL ENGINE (Lightweight, GPU-friendly, Toggleable)
  // =========================================================================
  function stopSnow() {
    if (storeState.snowRafId) {
      cancelAnimationFrame(storeState.snowRafId);
      storeState.snowRafId = null;
    }
  }

  function startSnow(canvas) {
    stopSnow();
    if (!canvas || !storeState.snowEnabled || document.body.classList.contains("reduce-animations")) return;

    const ctx = canvas.getContext("2d");
    const resize = () => {
      const rect = canvas.parentElement?.getBoundingClientRect();
      if (!rect) return;
      canvas.width = Math.max(300, Math.floor(rect.width));
      canvas.height = Math.max(400, Math.floor(rect.height));
    };
    resize();

    const flakes = [];
    const count = window.innerWidth < 640 ? 34 : 56;
    for (let i = 0; i < count; i++) {
      flakes.push({
        x: Math.random() * canvas.width,
        y: Math.random() * canvas.height,
        r: Math.random() * 2.8 + 1.4,
        speedY: Math.random() * 0.85 + 0.35,
        speedX: (Math.random() - 0.5) * 0.45,
        opacity: Math.random() * 0.55 + 0.25
      });
    }

    let last = 0;
    function frame(now) {
      if (!document.body.contains(canvas) || !storeState.snowEnabled) {
        stopSnow();
        return;
      }
      storeState.snowRafId = requestAnimationFrame(frame);
      if (document.hidden || now - last < 33) return; // ~30fps
      last = now;

      ctx.clearRect(0, 0, canvas.width, canvas.height);
      for (let i = 0; i < flakes.length; i++) {
        const f = flakes[i];
        f.y += f.speedY;
        f.x += f.speedX + Math.sin(now * 0.001 + i) * 0.18;
        if (f.y > canvas.height + 6) {
          f.y = -6;
          f.x = Math.random() * canvas.width;
        }
        if (f.x < -6) f.x = canvas.width + 6;
        if (f.x > canvas.width + 6) f.x = -6;

        ctx.beginPath();
        ctx.arc(f.x, f.y, f.r, 0, Math.PI * 2);
        ctx.fillStyle = `rgba(147, 197, 253, ${f.opacity})`;
        ctx.fill();
        ctx.strokeStyle = `rgba(255, 255, 255, ${Math.min(1, f.opacity + 0.25)})`;
        ctx.lineWidth = 0.7;
        ctx.stroke();
      }
    }
    storeState.snowRafId = requestAnimationFrame(frame);
  }

  // =========================================================================
  // 6. SCROLL-REVEAL ANIMATION FOR DIAMOND PACKAGES
  // =========================================================================
  function initScrollReveal(container) {
    const cards = container.querySelectorAll(".bena-pkg-card.bena-reveal");
    if (!cards.length) return;

    if (!("IntersectionObserver" in window) || document.body.classList.contains("reduce-animations")) {
      cards.forEach((c) => c.classList.add("bena-revealed"));
      return;
    }

    const observer = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          if (entry.isIntersecting) {
            const el = entry.target;
            const delay = Number(el.dataset.stagger || 0) * 55;
            setTimeout(() => el.classList.add("bena-revealed"), delay);
            observer.unobserve(el);
          }
        });
      },
      { threshold: 0.08, rootMargin: "0px 0px -20px 0px" }
    );

    cards.forEach((c) => observer.observe(c));
  }

  // =========================================================================
  // 7. MAIN RENDERER (Called by js/app.js for `case "topup":`)
  // =========================================================================
  let lastRenderContainer = null;
  let lastRenderEditing = false;

  function triggerRerender_() {
    if (lastRenderContainer && window.EXJRSync) {
      render(lastRenderContainer, window.EXJRSync.getData(), lastRenderEditing);
    }
  }

  function renderPackageCardHtml_(pkg, catKey, idx, cart, editing, isVerified, staggerIdx) {
    const qty = cart[pkg.id] || 0;
    const imgSrc = pkg.image ? window.EXJRSync.normalizePhotoUrl(pkg.image) : "assets/store/diamonds.png";
    const needsVerifyLock = catKey === "levelUpPacks" && !isVerified;

    return `
      <div class="bena-pkg-card bena-reveal ${qty > 0 ? "selected" : ""}" data-stagger="${staggerIdx % 6}">
        <button type="button" class="bena-info-btn" data-pkg-info="${catKey}:${idx}" title="Package Details" aria-label="Package Info">i</button>
        <div class="bena-pkg-img-wrap">
          <img src="${esc(imgSrc)}" alt="${esc(pkg.name)}" class="bena-pkg-img" loading="lazy" />
        </div>
        <div class="bena-pkg-name">${esc(pkg.name)}</div>
        <div class="bena-pkg-price">${formatRs(pkg.price)}</div>

        ${
          needsVerifyLock
            ? `<button type="button" class="bena-verify-first-btn" data-scroll-verify>🔒 Verify ID first</button>`
            : `<div class="bena-qty-row">
                 <button type="button" class="bena-qty-btn minus" data-bena-minus="${esc(pkg.id)}" aria-label="Decrease">−</button>
                 <span class="bena-qty-val">${qty}</span>
                 <button type="button" class="bena-qty-btn plus" data-bena-plus="${esc(pkg.id)}" aria-label="Increase">+</button>
               </div>`
        }

        ${
          editing
            ? `<div class="bena-pkg-admin-row">
                 <button type="button" class="bena-pkg-admin-btn edit" data-bena-edit="${catKey}:${idx}">✏️ Edit</button>
                 <button type="button" class="bena-pkg-admin-btn del" data-bena-del="${catKey}:${idx}">🗑️ Del</button>
               </div>`
            : ""
        }
      </div>
    `;
  }

  function render(container, data, editing) {
    lastRenderContainer = container;
    lastRenderEditing = editing;

    const topup = data.topup || { diamondPacks: [], membershipPacks: [], levelUpPacks: [] };
    const cart = callbacks.getCart();
    const uidVal = callbacks.getPlayerUid() || storeState.verifiedUid || "";
    const isVerified = Boolean(storeState.verifiedUid && storeState.verifiedUid === uidVal);
    const recentIds = getRecentIds();
    const user = storeState.user;

    const categories = [
      { key: "diamondPacks", title: "💎 DIAMOND PACKS" },
      { key: "membershipPacks", title: "👑 MEMBERSHIP PACKS" },
      { key: "levelUpPacks", title: "⚡ LEVEL UP PASS PACKS" }
    ];

    const visibleCats = storeState.activeCategory === "all"
      ? categories
      : categories.filter((c) => c.key === storeState.activeCategory);

    let staggerCounter = 0;

    container.innerHTML = `
      <div class="bena-store-root ${storeState.snowEnabled ? "" : "snow-off"}" id="bena-store-root">
        <canvas id="bena-snow-canvas" aria-hidden="true"></canvas>

        <!-- Store Top Bar (Nova-style White Header) -->
        <div class="bena-topbar">
          <div class="bena-brand">
            <img src="assets/logo.jpg" alt="BENA TOPUP STORE" class="bena-brand-logo" />
            <div class="bena-brand-text">
              <span class="bena-brand-title">BENA TOPUP</span>
              <span class="bena-brand-sub">OFFICIAL EXJR STORE</span>
            </div>
          </div>
          <div class="bena-topbar-actions">
            ${
              user
                ? `<button type="button" class="bena-user-pill-mini" id="bena-top-user-btn" title="Account & Order History">
                     ${
                       user.picture
                         ? `<img src="${esc(user.picture)}" alt="" class="bena-avatar-circle" referrerpolicy="no-referrer" />`
                         : `<span class="bena-avatar-circle">${esc((user.name || user.email || "U")[0].toUpperCase())}</span>`
                     }
                     <span>${esc(user.name.split(" ")[0])}</span>
                   </button>`
                : `<button type="button" class="bena-user-pill-mini" id="bena-top-login-btn">🔑 Sign Up / Log In</button>`
            }
            <button type="button" class="bena-snow-btn ${storeState.snowEnabled ? "active" : ""}" id="bena-snow-toggle" title="Toggle Winter Snowfall" aria-label="Toggle Snowfall">❄️</button>
            <button type="button" class="bena-menu-btn" id="bena-menu-toggle" title="Store Menu" aria-label="Open Store Menu">☰</button>
          </div>
        </div>

        <!-- Slide-Down Menu Drawer (Matching Nova IMG_5464) -->
        <div class="bena-menu-drawer ${storeState.menuOpen ? "" : "hidden"}" id="bena-menu-drawer">
          <div class="bena-drawer-links">
            <button type="button" class="bena-drawer-item" id="bena-drawer-history">
              <span class="bena-drawer-item-left">📜 My Order History</span>
              <span class="bena-drawer-badge">${user ? (user.orders || []).length : 0}</span>
            </button>
            <button type="button" class="bena-drawer-item" id="bena-drawer-saved-ids">
              <span class="bena-drawer-item-left">🎮 Saved Player IDs</span>
              <span class="bena-drawer-badge">${recentIds.length} / 3</span>
            </button>
            <button type="button" class="bena-drawer-item" id="bena-drawer-snow">
              <span class="bena-drawer-item-left">❄️ Winter Snowfall</span>
              <span class="bena-drawer-badge">${storeState.snowEnabled ? "ON" : "OFF"}</span>
            </button>
            <button type="button" class="bena-drawer-item" id="bena-drawer-pwa">
              <span class="bena-drawer-item-left">📲 Download / Install App</span>
              <span class="bena-drawer-badge">PWA</span>
            </button>
          </div>

          <div class="bena-drawer-account-box">
            ${
              user
                ? `<div class="bena-drawer-user-row">
                     ${
                       user.picture
                         ? `<img src="${esc(user.picture)}" alt="" class="bena-avatar-circle" style="width:36px;height:36px;" referrerpolicy="no-referrer" />`
                         : `<span class="bena-avatar-circle" style="width:36px;height:36px;font-size:1rem;">${esc((user.name || "U")[0].toUpperCase())}</span>`
                     }
                     <div class="bena-drawer-user-meta">
                       <span class="bena-drawer-user-name">${esc(user.name)}</span>
                       <span class="bena-drawer-user-email">${esc(user.email)}</span>
                     </div>
                   </div>
                   <button type="button" class="bena-btn-outline" id="bena-btn-logout-user" style="color:#dc2626;border-color:#fecaca;">🚪 Log Out</button>`
                : `<div style="font-size:0.84rem;color:#475569;text-align:center;">Sign Up with Google to save your Order History &amp; Player IDs across devices!</div>
                   <div class="bena-auth-btn-row">
                     <button type="button" class="bena-btn-blue" id="bena-drawer-signup" style="padding:8px 16px;font-size:0.85rem;">Sign Up with Google</button>
                     <button type="button" class="bena-btn-outline" id="bena-drawer-login">Log In</button>
                   </div>`
            }
          </div>
        </div>

        <div class="bena-inner">
          ${
            editing
              ? `<div class="bena-elder-bar">
                   <span class="bena-elder-bar-text">🛡️ Elder Live Store Editor — Changes update live for all Members!</span>
                   <button type="button" class="bena-elder-add-btn" id="bena-elder-add-pkg">+ Add Package Preset</button>
                 </div>`
              : ""
          }

          <!-- Hero Banner -->
          <section class="bena-hero">
            <div class="bena-hero-content">
              <div class="bena-instant-pill">⚡ Instant Delivery</div>
              <h2 class="bena-hero-title">Free Fire (SG/MY)<br />Top-Up</h2>
              <p class="bena-hero-sub">BENA TOPUP STORE | Official EXJR Distributor • Trusted by thousands</p>
            </div>
          </section>

          <!-- Google Account Status Strip -->
          ${
            !user
              ? `<div class="bena-account-strip">
                   <div class="bena-account-strip-left">
                     <span>🔐</span>
                     <span>Top-Up කිරීමට පෙර <strong>Google</strong> හරහා Sign Up / Log In වන්න (Order History &amp; Saved IDs 3 සුරැකේ).</span>
                   </div>
                   <div style="display:flex;gap:8px;">
                     <button type="button" class="bena-btn-blue" id="bena-strip-signup" style="padding:8px 14px;font-size:0.82rem;">Sign Up</button>
                     <button type="button" class="bena-btn-outline" id="bena-strip-login">Log In</button>
                   </div>
                 </div>`
              : ""
          }

          <!-- STEP 1: VERIFY YOUR PLAYER ID -->
          <section class="bena-step-card" id="bena-step1-section">
            <div class="bena-step-head">
              <span class="bena-step-num">1</span>
              <div class="bena-step-title-wrap">
                <h3 class="bena-step-title">Verify Your Player ID</h3>
                <span class="bena-step-underline"></span>
              </div>
            </div>

            ${
              isVerified
                ? `<div class="bena-verified-banner">
                     <div class="bena-verified-left">
                       <div class="bena-verified-check">✓</div>
                       <div>
                         <div class="bena-verified-pill">🛡️ VERIFIED</div>
                         <div class="bena-verified-ign">${esc(storeState.verifiedNickname)}</div>
                         <div class="bena-verified-id">ID: ${esc(storeState.verifiedUid)}</div>
                       </div>
                     </div>
                     <button type="button" class="bena-change-id-btn" id="bena-change-id-btn">Change ID</button>
                   </div>`
                : `<div class="bena-uid-box-shell">
                     <div class="bena-uid-input-row">
                       <input
                         type="text"
                         id="bena-uid-input"
                         class="bena-uid-input"
                         placeholder="Enter your Player ID"
                         value="${esc(uidVal)}"
                         inputmode="numeric"
                         autocomplete="off"
                       />
                       ${
                         recentIds.length > 0
                           ? `<button type="button" class="bena-recent-pill-btn" id="bena-recent-toggle" title="Saved Player IDs">
                                <span>🕒</span>
                                <span class="bena-recent-count">${recentIds.length}</span>
                                <span>${storeState.recentOpen ? "▴" : "▾"}</span>
                              </button>`
                           : ""
                       }
                       <button type="button" class="bena-paste-btn" id="bena-paste-btn" title="Auto-paste Player ID from Clipboard">
                         📋 Paste
                       </button>
                     </div>

                     <!-- Recent 3 Saved IDs Popover ("TAP TO REUSE") -->
                     <div class="bena-recent-popover ${storeState.recentOpen && recentIds.length > 0 ? "" : "hidden"}" id="bena-recent-popover">
                       <div class="bena-recent-pop-title">TAP TO REUSE (LAST 3 TOP-UP IDs)</div>
                       ${recentIds
                         .map(
                           (r) => `
                         <div class="bena-recent-item" data-pick-uid="${esc(r.uid)}" data-pick-nick="${esc(r.nickname)}">
                           <div class="bena-recent-item-left">
                             <span class="bena-recent-avatar">${esc((r.nickname || "P")[0].toUpperCase())}</span>
                             <div style="min-width:0;">
                               <div class="bena-recent-ign">${esc(r.nickname)}</div>
                               <div class="bena-recent-uid">ID: ${esc(r.uid)}</div>
                             </div>
                           </div>
                           <div class="bena-recent-actions">
                             <button type="button" class="bena-recent-copy-btn" data-pop-copy="${esc(r.uid)}" title="Copy ID">📋</button>
                             <button type="button" class="bena-recent-del-btn" data-pop-del="${esc(r.uid)}" title="Remove">✕</button>
                           </div>
                         </div>`
                         )
                         .join("")}
                     </div>
                   </div>

                   <button type="button" class="bena-btn-blue bena-verify-btn" id="bena-verify-btn" ${storeState.verifying ? "disabled" : ""}>
                     ${storeState.verifying ? "⏳ Verifying Free Fire Account..." : "✓ Verify"}
                   </button>`
            }
          </section>

          <!-- STEP 2: SELECT DIAMOND PACKAGES -->
          <section class="bena-step-card">
            <div class="bena-step-head">
              <span class="bena-step-num">2</span>
              <div class="bena-step-title-wrap">
                <h3 class="bena-step-title">Select Diamond Packages</h3>
                <span class="bena-step-underline"></span>
              </div>
            </div>
            <p class="bena-sub-hint">Tap + to add items • 100% විශ්වාසවන්ත හා වේගවත් Top-Up සේවාව</p>

            <div class="bena-cat-tabs">
              <button type="button" class="bena-cat-pill ${storeState.activeCategory === "all" ? "active" : ""}" data-bena-cat="all">✨ All Packs</button>
              <button type="button" class="bena-cat-pill ${storeState.activeCategory === "diamondPacks" ? "active" : ""}" data-bena-cat="diamondPacks">💎 Diamonds</button>
              <button type="button" class="bena-cat-pill ${storeState.activeCategory === "membershipPacks" ? "active" : ""}" data-bena-cat="membershipPacks">👑 Memberships</button>
              <button type="button" class="bena-cat-pill ${storeState.activeCategory === "levelUpPacks" ? "active" : ""}" data-bena-cat="levelUpPacks">⚡ Level Up Pass</button>
            </div>

            ${visibleCats
              .map((cat) => {
                const items = topup[cat.key] || [];
                if (!items.length && !editing) return "";
                return `
                  <div class="bena-section-divider">${cat.title}</div>
                  <div class="bena-pkg-grid">
                    ${items
                      .map((pkg, idx) => renderPackageCardHtml_(pkg, cat.key, idx, cart, editing, isVerified, staggerCounter++))
                      .join("")}
                  </div>
                `;
              })
              .join("")}
          </section>

          <!-- HOW IT WORKS ACCORDION -->
          <section class="bena-accordion-card">
            <button type="button" class="bena-accordion-btn" id="bena-how-toggle">
              <div class="bena-accordion-left">
                <span class="bena-help-icon">?</span>
                <div>
                  <div class="bena-accordion-title">How It Works</div>
                  <div class="bena-accordion-sub">Simple 5-step process</div>
                </div>
              </div>
              <span style="font-size:1.1rem;color:#64748b;">${storeState.howItWorksOpen ? "▲" : "▼"}</span>
            </button>
            <div class="bena-accordion-body ${storeState.howItWorksOpen ? "" : "hidden"}">
              <ol class="bena-steps-list">
                <li><strong>Sign Up / Log In</strong> with your Google account so your Order History &amp; Player IDs are saved safely.</li>
                <li>Enter or tap <strong>Paste</strong> to insert your Free Fire Player ID and tap <strong>Verify</strong> to confirm your real in-game name.</li>
                <li>Select your desired <strong>Diamond, Membership, or Level Up Pass</strong> packages using the <strong>+</strong> button.</li>
                <li>Tap the <strong>Order via WhatsApp</strong> cart button at the bottom-right to review your total.</li>
                <li>Send your order directly to <strong>BENA TOPUP STORE (+94 72 520 7523)</strong> for fast, trusted delivery!</li>
              </ol>
            </div>
          </section>

          <!-- 100% SECURE PAYMENTS -->
          <section class="bena-secure-card">
            <div class="bena-secure-pill">🛡️ 100% Secure Payments</div>
            <p class="bena-secure-sub">We accept a wide range of trusted Sri Lankan payment methods:</p>
            <div class="bena-pay-badges">
              <span class="bena-pay-chip">🏦 Bank Transfer</span>
              <span class="bena-pay-chip">📱 LankaQR</span>
              <span class="bena-pay-chip">💳 Visa / MasterCard</span>
              <span class="bena-pay-chip">💛 eZ Cash</span>
              <span class="bena-pay-chip">💬 WhatsApp Instant</span>
            </div>
          </section>
        </div>
      </div>
    `;

    bindStoreEvents_(container, topup, editing);
    initScrollReveal(container);
    startSnow(container.querySelector("#bena-snow-canvas"));
  }

  function bindStoreEvents_(container, topup, editing) {
    // Snow toggle
    const toggleSnow = () => {
      storeState.snowEnabled = !storeState.snowEnabled;
      try { localStorage.setItem(SNOW_PREF_KEY, storeState.snowEnabled ? "1" : "0"); } catch (_) {}
      if (!storeState.snowEnabled) stopSnow();
      triggerRerender_();
    };
    container.querySelector("#bena-snow-toggle")?.addEventListener("click", toggleSnow);
    container.querySelector("#bena-drawer-snow")?.addEventListener("click", toggleSnow);

    // Menu toggle
    container.querySelector("#bena-menu-toggle")?.addEventListener("click", () => {
      storeState.menuOpen = !storeState.menuOpen;
      triggerRerender_();
    });

    // Account buttons
    container.querySelector("#bena-top-user-btn")?.addEventListener("click", () => openHistoryModal());
    container.querySelector("#bena-top-login-btn")?.addEventListener("click", () => openAuthModal("signup"));
    container.querySelector("#bena-strip-signup")?.addEventListener("click", () => openAuthModal("signup"));
    container.querySelector("#bena-strip-login")?.addEventListener("click", () => openAuthModal("login"));
    container.querySelector("#bena-drawer-signup")?.addEventListener("click", () => { storeState.menuOpen = false; openAuthModal("signup"); });
    container.querySelector("#bena-drawer-login")?.addEventListener("click", () => { storeState.menuOpen = false; openAuthModal("login"); });
    container.querySelector("#bena-drawer-history")?.addEventListener("click", () => { storeState.menuOpen = false; openHistoryModal(); });
    container.querySelector("#bena-drawer-saved-ids")?.addEventListener("click", () => { storeState.menuOpen = false; openHistoryModal(); });
    container.querySelector("#bena-drawer-pwa")?.addEventListener("click", () => { storeState.menuOpen = false; callbacks.installPwa(); });
    container.querySelector("#bena-btn-logout-user")?.addEventListener("click", () => {
      saveSession(null);
      storeState.menuOpen = false;
      callbacks.showToast("Logged out from BENA TOPUP STORE.", "info");
      triggerRerender_();
    });

    // Step 1: Player ID input, Paste, Recent 3 dropdown, Verify
    const uidInput = container.querySelector("#bena-uid-input");
    uidInput?.addEventListener("input", (e) => {
      const cleaned = e.target.value.replace(/\D/g, "");
      if (e.target.value !== cleaned) e.target.value = cleaned;
      callbacks.setPlayerUid(cleaned);
    });
    uidInput?.addEventListener("keydown", (e) => {
      if (e.key === "Enter") {
        e.preventDefault();
        verifyPlayerId(uidInput.value);
      }
    });

    container.querySelector("#bena-paste-btn")?.addEventListener("click", async () => {
      try {
        if (navigator.clipboard && navigator.clipboard.readText) {
          const clipText = await navigator.clipboard.readText();
          const digits = String(clipText || "").replace(/\D/g, "");
          if (digits) {
            if (uidInput) uidInput.value = digits;
            callbacks.setPlayerUid(digits);
            callbacks.showToast(`Player ID pasted: ${digits}`, "success");
          } else {
            callbacks.showToast("Clipboard එකේ Player ID අංකයක් හමු නොවුණි!", "error");
          }
        } else {
          uidInput?.focus();
          callbacks.showToast("Input box එකේ long-press කරලා Paste කරන්න.", "info");
        }
      } catch (_) {
        uidInput?.focus();
        callbacks.showToast("Clipboard permission ලබා දී හෝ long-press කර Paste කරන්න.", "info");
      }
    });

    container.querySelector("#bena-recent-toggle")?.addEventListener("click", () => {
      storeState.recentOpen = !storeState.recentOpen;
      triggerRerender_();
    });

    container.querySelectorAll("[data-pick-uid]").forEach((row) => {
      row.addEventListener("click", (e) => {
        if (e.target.closest("button")) return;
        const uid = row.dataset.pickUid;
        const nick = row.dataset.pickNick;
        storeState.verifiedUid = uid;
        storeState.verifiedNickname = nick;
        storeState.recentOpen = false;
        callbacks.setPlayerUid(uid);
        callbacks.showToast(`Selected ${nick} (${uid})`, "success");
        triggerRerender_();
      });
    });

    container.querySelectorAll("[data-pop-copy]").forEach((btn) => {
      btn.addEventListener("click", (e) => {
        e.stopPropagation();
        copyText_(btn.dataset.popCopy);
        callbacks.showToast(`Copied ID: ${btn.dataset.popCopy}`, "success");
      });
    });

    container.querySelectorAll("[data-pop-del]").forEach((btn) => {
      btn.addEventListener("click", async (e) => {
        e.stopPropagation();
        await removeRecentId(btn.dataset.popDel);
        triggerRerender_();
      });
    });

    container.querySelector("#bena-verify-btn")?.addEventListener("click", () => {
      verifyPlayerId(uidInput ? uidInput.value : callbacks.getPlayerUid());
    });

    container.querySelector("#bena-change-id-btn")?.addEventListener("click", () => {
      storeState.verifiedUid = "";
      storeState.verifiedNickname = "";
      triggerRerender_();
      setTimeout(() => container.querySelector("#bena-uid-input")?.focus(), 40);
    });

    // Category Filter Tabs
    container.querySelectorAll("[data-bena-cat]").forEach((btn) => {
      btn.addEventListener("click", () => {
        storeState.activeCategory = btn.dataset.benaCat;
        triggerRerender_();
      });
    });

    // Package Info (i) modal
    container.querySelectorAll("[data-pkg-info]").forEach((btn) => {
      btn.addEventListener("click", () => {
        const [catKey, idx] = btn.dataset.pkgInfo.split(":");
        const pkg = topup[catKey] && topup[catKey][Number(idx)];
        if (pkg) openPackageInfoModal(pkg);
      });
    });

    // Verify ID first lock buttons
    container.querySelectorAll("[data-scroll-verify]").forEach((btn) => {
      btn.addEventListener("click", () => {
        container.querySelector("#bena-step1-section")?.scrollIntoView({ behavior: "smooth", block: "center" });
        setTimeout(() => container.querySelector("#bena-uid-input")?.focus(), 350);
        callbacks.showToast("කරුණාකර පළමුව ඔබේ Free Fire Player ID එක Verify කරගන්න!", "error");
      });
    });

    // Quantity + / - controls
    container.querySelectorAll("[data-bena-plus]").forEach((btn) => {
      btn.addEventListener("click", () => {
        if (!storeState.user) {
          openAuthModal("signup", "Top-Up පැකේජ් තේරීමට පෙර Google ගිණුමෙන් Sign Up / Log In වන්න!");
          return;
        }
        const currentUid = callbacks.getPlayerUid();
        if (!storeState.verifiedUid || storeState.verifiedUid !== currentUid) {
          container.querySelector("#bena-step1-section")?.scrollIntoView({ behavior: "smooth", block: "center" });
          setTimeout(() => container.querySelector("#bena-uid-input")?.focus(), 350);
          callbacks.showToast("කරුණාකර පළමුව Step 1 හිදී ඔබේ Player ID එක Verify කරන්න!", "error");
          return;
        }
        callbacks.setCartQty(btn.dataset.benaPlus, 1);
      });
    });

    container.querySelectorAll("[data-bena-minus]").forEach((btn) => {
      btn.addEventListener("click", () => {
        callbacks.setCartQty(btn.dataset.benaMinus, -1);
      });
    });

    // How It Works Accordion
    container.querySelector("#bena-how-toggle")?.addEventListener("click", () => {
      storeState.howItWorksOpen = !storeState.howItWorksOpen;
      triggerRerender_();
    });

    // Elder Admin Actions
    if (editing) {
      container.querySelector("#bena-elder-add-pkg")?.addEventListener("click", () => {
        callbacks.openPackageEditor(null, null);
      });
      container.querySelectorAll("[data-bena-edit]").forEach((btn) => {
        btn.addEventListener("click", () => {
          const [catKey, idx] = btn.dataset.benaEdit.split(":");
          callbacks.openPackageEditor(catKey, Number(idx));
        });
      });
      container.querySelectorAll("[data-bena-del]").forEach((btn) => {
        btn.addEventListener("click", () => {
          const [catKey, idx] = btn.dataset.benaDel.split(":");
          callbacks.deletePackage(catKey, Number(idx));
        });
      });
    }
  }

  function init(cbs) {
    callbacks = { ...callbacks, ...cbs };
    loadSession();
  }

  function getVerifiedInfo() {
    return {
      uid: storeState.verifiedUid,
      nickname: storeState.verifiedNickname,
      user: storeState.user
    };
  }

  return {
    init,
    render,
    stopSnow,
    openAuthModal,
    openHistoryModal,
    recordOrder,
    getVerifiedInfo
  };
})();
