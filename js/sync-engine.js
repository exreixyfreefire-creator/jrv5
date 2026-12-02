/**
 * EXECUTORS JR — Real-Time Sync Engine (v3)
 * Supports:
 * 1) Google Sheets (via Google Apps Script Web App URL)
 * 2) Python Flask Backend (when deployed on Render)
 * 3) Instant cross-tab live sync via BroadcastChannel + localStorage
 * 4) Bena Topup Store Cloud User Auth, Order History, 3 Saved IDs & Free Fire UID Verify
 */

window.EXJRSync = (function () {
  const STORAGE_KEY = "exjr_guild_data_v3";
  const LEGACY_STORAGE_KEY = "exjr_guild_data_v2";
  const ENDPOINT_KEY = "exjr_cloud_endpoint_v2";
  const GOOGLE_CID_KEY = "exjr_google_client_id_v1";
  const CHANNEL_NAME = "exjr_live_sync_channel";

  let currentData = null;
  let listeners = [];
  let pollTimer = null;
  let channel = null;

  try {
    if ("BroadcastChannel" in window) {
      channel = new BroadcastChannel(CHANNEL_NAME);
      channel.onmessage = (event) => {
        if (event.data && event.data.type === "DATA_UPDATED" && event.data.payload) {
          currentData = mergeStoreImages_(event.data.payload);
          notifyListeners("SYNCED LIVE", true);
        }
      };
    }
  } catch (_) {}

  window.addEventListener("storage", (e) => {
    if (e.key === STORAGE_KEY && e.newValue) {
      try {
        currentData = mergeStoreImages_(JSON.parse(e.newValue));
        notifyListeners("SYNCED LIVE", true);
      } catch (_) {}
    }
  });

  function cloneDefault() {
    return JSON.parse(JSON.stringify(window.EXJR_DEFAULT_DATA));
  }

  // Ensure legacy Sheet data without `image` property gets default Bena Store icons automatically
  function mergeStoreImages_(data) {
    if (!data || !data.topup || !window.EXJR_DEFAULT_DATA || !window.EXJR_DEFAULT_DATA.topup) {
      return data;
    }
    const defTopup = window.EXJR_DEFAULT_DATA.topup;
    const defMap = {};
    ["diamondPacks", "membershipPacks", "levelUpPacks"].forEach((k) => {
      (defTopup[k] || []).forEach((p) => { defMap[p.id] = p; });
    });

    const fallbackImg = {
      diamondPacks: "assets/store/diamonds.png",
      membershipPacks: "assets/store/weekly.png",
      levelUpPacks: "assets/store/levelup-6.png"
    };

    ["diamondPacks", "membershipPacks", "levelUpPacks"].forEach((k) => {
      if (Array.isArray(data.topup[k])) {
        data.topup[k].forEach((pkg) => {
          if (!pkg.image) {
            pkg.image = (defMap[pkg.id] && defMap[pkg.id].image) || fallbackImg[k];
          }
          if (!pkg.info && defMap[pkg.id] && defMap[pkg.id].info) {
            pkg.info = defMap[pkg.id].info;
          }
          if (!pkg.diamonds && defMap[pkg.id] && defMap[pkg.id].diamonds) {
            pkg.diamonds = defMap[pkg.id].diamonds;
          }
        });
      }
    });
    return data;
  }

  function getEndpoint() {
    const saved = localStorage.getItem(ENDPOINT_KEY);
    if (saved && saved.trim()) return saved.trim();
    if (window.EXJR_CONFIG && window.EXJR_CONFIG.CLOUD_API_URL) {
      return window.EXJR_CONFIG.CLOUD_API_URL.trim();
    }
    return "";
  }

  function setEndpoint(url) {
    const clean = (url || "").trim();
    if (clean) {
      localStorage.setItem(ENDPOINT_KEY, clean);
    } else {
      localStorage.removeItem(ENDPOINT_KEY);
    }
    restartPolling();
  }

  function getGoogleClientId() {
    const saved = localStorage.getItem(GOOGLE_CID_KEY);
    if (saved && saved.trim()) return saved.trim();
    if (window.EXJR_CONFIG && window.EXJR_CONFIG.GOOGLE_CLIENT_ID) {
      return window.EXJR_CONFIG.GOOGLE_CLIENT_ID.trim();
    }
    return "";
  }

  function setGoogleClientId(cid) {
    const clean = (cid || "").trim();
    if (clean) localStorage.setItem(GOOGLE_CID_KEY, clean);
    else localStorage.removeItem(GOOGLE_CID_KEY);
  }

  function loadInitial() {
    try {
      const raw = localStorage.getItem(STORAGE_KEY) || localStorage.getItem(LEGACY_STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (parsed && parsed.about && parsed.topup) {
          currentData = mergeStoreImages_(parsed);
          return currentData;
        }
      }
    } catch (_) {}
    currentData = cloneDefault();
    persistLocal(currentData, false);
    return currentData;
  }

  function getData() {
    if (!currentData) loadInitial();
    return currentData;
  }

  function persistLocal(data, broadcast = true) {
    currentData = mergeStoreImages_(data);
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(currentData));
    } catch (err) {
      console.warn("LocalStorage quota warning:", err);
    }
    if (broadcast && channel) {
      try {
        channel.postMessage({ type: "DATA_UPDATED", payload: currentData });
      } catch (_) {}
    }
  }

  function subscribe(fn) {
    listeners.push(fn);
    return () => {
      listeners = listeners.filter((l) => l !== fn);
    };
  }

  function notifyListeners(statusText, dataChanged = false) {
    listeners.forEach((fn) => {
      try {
        fn(currentData, statusText, dataChanged);
      } catch (err) {
        console.error(err);
      }
    });
  }

  async function pullFromCloud(silent = true) {
    const endpoint = getEndpoint();
    if (!endpoint) {
      notifyListeners("LIVE LOCAL", false);
      return { ok: false, mode: "local" };
    }

    try {
      const sep = endpoint.includes("?") ? "&" : "?";
      const res = await fetch(`${endpoint}${sep}action=getAll&t=${Date.now()}`, {
        method: "GET",
        cache: "no-store"
      });
      if (!res.ok) throw new Error("HTTP " + res.status);
      const json = await res.json();
      const remoteData = json.data || json;
      if (remoteData && remoteData.about && remoteData.topup) {
        const prevUpdatedAt = String(currentData?.updatedAt || "");
        const nextUpdatedAt = String(remoteData.updatedAt || "");
        const localTs = new Date(prevUpdatedAt || 0).getTime();
        const remoteTs = new Date(nextUpdatedAt || 0).getTime();
        const actuallyChanged = nextUpdatedAt !== prevUpdatedAt;
        if (!silent || remoteTs > localTs || (remoteTs >= localTs && actuallyChanged)) {
          persistLocal(remoteData, true);
          notifyListeners("SHEET LIVE", actuallyChanged || !silent);
        } else {
          notifyListeners("SHEET LIVE", false);
        }
        return { ok: true, mode: "cloud", changed: actuallyChanged };
      }
      notifyListeners("SHEET LIVE", false);
      return { ok: true, mode: "cloud", changed: false };
    } catch (err) {
      if (!silent) console.warn("Cloud pull failed:", err);
      notifyListeners("OFFLINE / LOCAL", false);
      return { ok: false, error: err.message };
    }
  }

  async function saveData(newData, elderName, elderPassword) {
    newData.updatedAt = new Date().toISOString();
    newData.updatedBy = elderName || "ELDER";
    persistLocal(newData, true);
    notifyListeners("SAVING...", true);

    const endpoint = getEndpoint();
    if (!endpoint) {
      notifyListeners("LIVE LOCAL", true);
      return { ok: true, mode: "local" };
    }

    try {
      const res = await fetch(endpoint, {
        method: "POST",
        headers: { "Content-Type": "text/plain;charset=utf-8" },
        body: JSON.stringify({
          action: "saveAll",
          elder: elderName,
          password: elderPassword || window.EXJR_CONFIG.ELDER_PASSWORD,
          data: newData
        })
      });
      if (!res.ok) throw new Error("HTTP " + res.status);
      const json = await res.json().catch(() => ({ ok: true }));
      if (json && json.ok === false) {
        throw new Error(json.error || "Cloud save rejected");
      }
      notifyListeners("SHEET LIVE", true);
      return { ok: true, mode: "cloud" };
    } catch (err) {
      console.warn("Cloud push failed, saved locally:", err);
      notifyListeners("LOCAL SAVED", true);
      return { ok: false, mode: "local", error: err.message };
    }
  }

  /**
   * Generic Cloud Action helper for Bena Topup Store (userAuth, saveUserOrder, saveUserRecentIds, verifyUid)
   */
  async function callCloudAction(payload) {
    const endpoint = getEndpoint();
    if (!endpoint) {
      return { ok: false, mode: "local", error: "No cloud endpoint configured" };
    }
    try {
      const res = await fetch(endpoint, {
        method: "POST",
        headers: { "Content-Type": "text/plain;charset=utf-8" },
        body: JSON.stringify(payload)
      });
      if (!res.ok) throw new Error("HTTP " + res.status);
      const json = await res.json();
      return { ...json, mode: "cloud" };
    } catch (err) {
      return { ok: false, mode: "error", error: err.message };
    }
  }

  function resetToDefaults(elderName, elderPassword) {
    const fresh = cloneDefault();
    return saveData(fresh, elderName, elderPassword);
  }

  function startPolling() {
    stopPolling();
    const endpoint = getEndpoint();
    if (!endpoint) {
      notifyListeners("LIVE LOCAL", false);
      return;
    }
    pullFromCloud(true);
    const interval = (window.EXJR_CONFIG && window.EXJR_CONFIG.POLL_INTERVAL_MS) || 5000;
    pollTimer = setInterval(() => {
      if (!document.hidden) {
        pullFromCloud(true);
      }
    }, interval);
  }

  function stopPolling() {
    if (pollTimer) {
      clearInterval(pollTimer);
      pollTimer = null;
    }
  }

  function restartPolling() {
    startPolling();
  }

  function compressImageToDataURL(file, maxWidth = 640, quality = 0.65) {
    return new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onerror = () => reject(new Error("Failed to read file"));
      reader.onload = (e) => {
        const img = new Image();
        img.onerror = () => reject(new Error("Invalid image file"));
        img.onload = () => {
          let w = img.width;
          let h = img.height;
          if (w > maxWidth) {
            h = Math.round((h * maxWidth) / w);
            w = maxWidth;
          }
          const canvas = document.createElement("canvas");
          canvas.width = w;
          canvas.height = h;
          const ctx = canvas.getContext("2d");
          ctx.drawImage(img, 0, 0, w, h);
          resolve(canvas.toDataURL("image/jpeg", quality));
        };
        img.src = e.target.result;
      };
      reader.readAsDataURL(file);
    });
  }

  function normalizePhotoUrl(rawUrl) {
    const u = String(rawUrl || "").trim();
    if (!u || u.startsWith("data:") || u.startsWith("assets/")) return u;

    let match = u.match(/drive\.google\.com\/file\/d\/([a-zA-Z0-9_-]+)/);
    if (!match) match = u.match(/drive\.google\.com\/(?:open|uc|thumbnail)\?.*?id=([a-zA-Z0-9_-]+)/);
    if (match && match[1]) {
      return `https://lh3.googleusercontent.com/d/${match[1]}=w1200`;
    }
    return u;
  }

  function getPhotoFallbackUrl(rawUrl) {
    const u = String(rawUrl || "").trim();
    const match = u.match(/lh3\.googleusercontent\.com\/d\/([a-zA-Z0-9_-]+)/)
      || u.match(/drive\.google\.com\/file\/d\/([a-zA-Z0-9_-]+)/);
    if (match && match[1]) {
      return `https://drive.google.com/thumbnail?id=${match[1]}&sz=w1200`;
    }
    return "";
  }

  loadInitial();

  return {
    getData,
    saveData,
    pullFromCloud,
    callCloudAction,
    getEndpoint,
    setEndpoint,
    getGoogleClientId,
    setGoogleClientId,
    resetToDefaults,
    subscribe,
    startPolling,
    stopPolling,
    compressImageToDataURL,
    normalizePhotoUrl,
    getPhotoFallbackUrl
  };
})();
