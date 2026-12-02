/**
 * EXECUTORS JR — Real-Time Sync Engine
 * Supports:
 * 1) Google Sheets (via Google Apps Script Web App URL)
 * 2) Python Flask Backend (when deployed on Render)
 * 3) Instant cross-tab live sync via BroadcastChannel + localStorage
 */

window.EXJRSync = (function () {
  const STORAGE_KEY = "exjr_guild_data_v2";
  const ENDPOINT_KEY = "exjr_cloud_endpoint_v2";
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
          currentData = event.data.payload;
          notifyListeners("SYNCED LIVE");
        }
      };
    }
  } catch (_) {}

  window.addEventListener("storage", (e) => {
    if (e.key === STORAGE_KEY && e.newValue) {
      try {
        currentData = JSON.parse(e.newValue);
        notifyListeners("SYNCED LIVE");
      } catch (_) {}
    }
  });

  function cloneDefault() {
    return JSON.parse(JSON.stringify(window.EXJR_DEFAULT_DATA));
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

  function loadInitial() {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (parsed && parsed.about && parsed.topup) {
          currentData = parsed;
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
    currentData = data;
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(data));
    } catch (err) {
      console.warn("LocalStorage quota warning:", err);
    }
    if (broadcast && channel) {
      try {
        channel.postMessage({ type: "DATA_UPDATED", payload: data });
      } catch (_) {}
    }
  }

  function subscribe(fn) {
    listeners.push(fn);
    return () => {
      listeners = listeners.filter((l) => l !== fn);
    };
  }

  function notifyListeners(statusText) {
    listeners.forEach((fn) => {
      try {
        fn(currentData, statusText);
      } catch (err) {
        console.error(err);
      }
    });
  }

  async function pullFromCloud(silent = true) {
    const endpoint = getEndpoint();
    if (!endpoint) {
      notifyListeners("LIVE LOCAL");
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
        const localTs = new Date(currentData?.updatedAt || 0).getTime();
        const remoteTs = new Date(remoteData.updatedAt || 0).getTime();
        if (!silent || remoteTs >= localTs) {
          persistLocal(remoteData, true);
          notifyListeners("SHEET LIVE");
        }
        return { ok: true, mode: "cloud" };
      }
      notifyListeners("SHEET LIVE");
      return { ok: true, mode: "cloud" };
    } catch (err) {
      if (!silent) console.warn("Cloud pull failed:", err);
      notifyListeners("OFFLINE / LOCAL");
      return { ok: false, error: err.message };
    }
  }

  async function saveData(newData, elderName, elderPassword) {
    newData.updatedAt = new Date().toISOString();
    newData.updatedBy = elderName || "ELDER";
    persistLocal(newData, true);
    notifyListeners("SAVING...");

    const endpoint = getEndpoint();
    if (!endpoint) {
      notifyListeners("LIVE LOCAL");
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
      notifyListeners("SHEET LIVE");
      return { ok: true, mode: "cloud" };
    } catch (err) {
      console.warn("Cloud push failed, saved locally:", err);
      notifyListeners("LOCAL SAVED");
      return { ok: false, mode: "local", error: err.message };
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
      notifyListeners("LIVE LOCAL");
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

  /**
   * Compresses an uploaded image file cleanly into a lightweight JPEG Data URL
   * so it loads super fast on budget phones and fits easily inside Google Sheets cells.
   */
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

  loadInitial();


  /**
   * Converts Google Drive share links (e.g. drive.google.com/file/d/ID/view)
   * into direct embeddable image URLs so they display properly in <img> tags.
   */
  function normalizePhotoUrl(rawUrl) {
    const u = String(rawUrl || "").trim();
    if (!u || u.startsWith("data:") || u.startsWith("assets/")) return u;

    // Match /file/d/<ID>/ or ?id=<ID> or &id=<ID>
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

  return {
    getData,
    saveData,
    pullFromCloud,
    getEndpoint,
    setEndpoint,
    resetToDefaults,
    subscribe,
    startPolling,
    stopPolling,
    compressImageToDataURL,
    normalizePhotoUrl,
    getPhotoFallbackUrl
  };
})();
