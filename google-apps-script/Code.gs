/**
 * =========================================================================
 * EXECUTORS JR — GOOGLE SHEETS REAL-TIME SYNC & BENA TOPUP STORE BACKEND
 * v3:
 *  - Multi-Row Chunked Storage (Fixes 50,000-char cell limit for photos)
 *  - StoreUsers Sheet (Cross-Device Google Sign-Up / Log-In + Duplicate Detection)
 *  - Persistent User Order History & Last 3 Saved Player IDs (survives months/devices!)
 *  - StoreOrders Sheet (Readable Order Log for Elders)
 *  - Server-Side Free Fire Player ID Verification (Zero CORS issues + Sheet Cache)
 * =========================================================================
 * HOW TO UPDATE EXISTING DEPLOYMENT:
 * 1. Open your Google Sheet -> Extensions -> Apps Script.
 * 2. Replace ALL code with this file and Save (Ctrl+S).
 * 3. Click Deploy -> Manage deployments -> Click Pencil (Edit) icon
 *    -> Version: "New version" -> Click Deploy!
 *    (Your Web App URL stays the exact same!)
 */

const ELDER_PASSWORD = "EXJR2026"; // Must match js/default-data.js
const AUTHORIZED_ELDERS = [
  "ex kenzo",
  "ex bena",
  "ex manika",
  "ex nova",
  "ex t4t",
  "ex reborn"
];

const CHUNK_SIZE = 45000; // Safe margin below Google Sheets' 50,000-char per cell limit

function jsonOut_(obj) {
  return ContentService
    .createTextOutput(JSON.stringify(obj))
    .setMimeType(ContentService.MimeType.JSON);
}

function getOrCreateSheet_(name, headers) {
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  let sheet = ss.getSheetByName(name);
  if (!sheet) {
    sheet = ss.insertSheet(name);
    if (headers && headers.length) {
      sheet.appendRow(headers);
    }
  } else if (headers && headers.length && sheet.getLastRow() === 0) {
    sheet.appendRow(headers);
  }
  return sheet;
}

function readChunkedJson_(sheet) {
  const lastRow = sheet.getLastRow();
  if (lastRow < 1) return null;
  const values = sheet.getRange(1, 1, lastRow, 1).getValues();
  let combined = "";
  for (let i = 0; i < values.length; i++) {
    const cell = values[i][0];
    if (cell !== "" && cell !== null && cell !== undefined) {
      combined += String(cell);
    }
  }
  return combined ? JSON.parse(combined) : null;
}

function writeChunkedJson_(sheet, jsonStr, elder) {
  sheet.clearContents();
  const rows = [];
  for (let i = 0; i < jsonStr.length; i += CHUNK_SIZE) {
    rows.push([jsonStr.slice(i, i + CHUNK_SIZE)]);
  }
  if (rows.length > 0) {
    sheet.getRange(1, 1, rows.length, 1).setValues(rows);
  }
  sheet.getRange("B1").setValue("Last Updated: " + new Date().toISOString());
  sheet.getRange("C1").setValue("By: " + elder.toUpperCase());
  sheet.getRange("D1").setValue("Chunks: " + rows.length);
}

// =========================================================================
// STORE USERS & HISTORY HELPERS (Cross-Device Persistence)
// =========================================================================
function getUsersSheet_() {
  return getOrCreateSheet_("StoreUsers", [
    "EMAIL", "NAME", "PICTURE", "GOOGLE_SUB", "CREATED_AT", "LAST_LOGIN", "RECENT_IDS_JSON", "ORDERS_JSON"
  ]);
}

function findUserRow_(sheet, email) {
  const target = String(email || "").trim().toLowerCase();
  if (!target) return null;
  const lastRow = sheet.getLastRow();
  if (lastRow < 2) return null;
  const values = sheet.getRange(2, 1, lastRow - 1, 8).getValues();
  for (let i = 0; i < values.length; i++) {
    if (String(values[i][0] || "").trim().toLowerCase() === target) {
      let recentIds = [];
      let orders = [];
      try { recentIds = JSON.parse(values[i][6] || "[]"); } catch (_) {}
      try { orders = JSON.parse(values[i][7] || "[]"); } catch (_) {}
      return {
        rowIndex: i + 2,
        user: {
          email: String(values[i][0]).trim().toLowerCase(),
          name: String(values[i][1] || ""),
          picture: String(values[i][2] || ""),
          googleSub: String(values[i][3] || ""),
          createdAt: String(values[i][4] || ""),
          lastLogin: String(values[i][5] || ""),
          recentIds: Array.isArray(recentIds) ? recentIds.slice(0, 3) : [],
          orders: Array.isArray(orders) ? orders : []
        }
      };
    }
  }
  return null;
}

function handleUserAuth_(body) {
  const mode = String(body.mode || "login").toLowerCase(); // "signup" | "login"
  const email = String(body.email || "").trim().toLowerCase();
  const name = String(body.name || "").trim() || email.split("@")[0];
  const picture = String(body.picture || "").trim();
  const googleSub = String(body.googleSub || "").trim();

  if (!email || email.indexOf("@") === -1) {
    return { ok: false, error: "Valid email is required." };
  }

  const sheet = getUsersSheet_();
  const existing = findUserRow_(sheet, email);
  const nowIso = new Date().toISOString();

  if (mode === "signup") {
    if (existing) {
      // Same user (same email) trying to sign up again from any device!
      return {
        ok: true,
        alreadyExists: true,
        message: "Account already signed in. Log in",
        user: existing.user
      };
    }
    const newUser = {
      email: email,
      name: name,
      picture: picture,
      googleSub: googleSub,
      createdAt: nowIso,
      lastLogin: nowIso,
      recentIds: [],
      orders: []
    };
    sheet.appendRow([
      newUser.email,
      newUser.name,
      newUser.picture,
      newUser.googleSub,
      newUser.createdAt,
      newUser.lastLogin,
      "[]",
      "[]"
    ]);
    return { ok: true, alreadyExists: false, isNew: true, user: newUser };
  }

  // mode === "login"
  if (!existing) {
    return {
      ok: true,
      found: false,
      message: "No account found for this email. Please Sign Up first."
    };
  }

  // Update last login & refresh name/picture if provided
  const updatedName = name || existing.user.name;
  const updatedPic = picture || existing.user.picture;
  sheet.getRange(existing.rowIndex, 2).setValue(updatedName);
  sheet.getRange(existing.rowIndex, 3).setValue(updatedPic);
  if (googleSub) sheet.getRange(existing.rowIndex, 4).setValue(googleSub);
  sheet.getRange(existing.rowIndex, 6).setValue(nowIso);

  existing.user.name = updatedName;
  existing.user.picture = updatedPic;
  existing.user.lastLogin = nowIso;

  return { ok: true, found: true, user: existing.user };
}

function handleSaveUserRecentIds_(body) {
  const email = String(body.email || "").trim().toLowerCase();
  const recentIds = Array.isArray(body.recentIds) ? body.recentIds.slice(0, 3) : [];
  if (!email) return { ok: false, error: "Missing email" };

  const sheet = getUsersSheet_();
  const existing = findUserRow_(sheet, email);
  if (!existing) return { ok: false, error: "User not found" };

  sheet.getRange(existing.rowIndex, 7).setValue(JSON.stringify(recentIds));
  return { ok: true, recentIds: recentIds };
}

function handleSaveUserOrder_(body) {
  const email = String(body.email || "").trim().toLowerCase();
  const order = body.order;
  if (!email || !order) return { ok: false, error: "Missing email or order" };

  const sheet = getUsersSheet_();
  const existing = findUserRow_(sheet, email);
  if (!existing) return { ok: false, error: "User not found" };

  // Prepend order & keep latest 50 orders in user profile
  const orders = [order].concat(existing.user.orders || []).slice(0, 50);

  // Also update user's recent 3 Player IDs automatically
  let recentIds = existing.user.recentIds || [];
  if (order.uid) {
    recentIds = recentIds.filter(function (item) {
      return String(item.uid) !== String(order.uid);
    });
    recentIds.unshift({
      uid: String(order.uid),
      nickname: String(order.nickname || "Free Fire Player"),
      updatedAt: order.date || new Date().toISOString()
    });
    recentIds = recentIds.slice(0, 3);
  }

  sheet.getRange(existing.rowIndex, 7).setValue(JSON.stringify(recentIds));
  sheet.getRange(existing.rowIndex, 8).setValue(JSON.stringify(orders));

  // Mirror into readable StoreOrders tab for Elders
  const ordersSheet = getOrCreateSheet_("StoreOrders", [
    "ORDER ID", "DATE", "USER EMAIL", "USER NAME", "PLAYER UID", "PLAYER IGN", "ITEMS", "TOTAL (LKR)", "STATUS"
  ]);
  const itemsText = Array.isArray(order.items)
    ? order.items.map(function (it) { return it.name + " x" + it.qty; }).join(", ")
    : "";
  ordersSheet.appendRow([
    order.id || "",
    order.date || new Date().toISOString(),
    email,
    existing.user.name || "",
    order.uid || "",
    order.nickname || "",
    itemsText,
    Number(order.total || 0),
    order.status || "Sent to WhatsApp"
  ]);

  return { ok: true, orders: orders, recentIds: recentIds };
}

// =========================================================================
// FREE FIRE PLAYER ID VERIFICATION (Server-Side — Zero CORS!)
// =========================================================================
function verifyFreeFireUid_(uid, preferredRegion) {
  const cleanUid = String(uid || "").replace(/\D/g, "");
  if (!cleanUid || cleanUid.length < 5 || cleanUid.length > 15) {
    return { ok: false, error: "Invalid Free Fire Player ID format." };
  }

  // 1. Check VerifiedUIDs Sheet Cache first (instant!)
  const cacheSheet = getOrCreateSheet_("VerifiedUIDs", ["UID", "NICKNAME", "REGION", "LEVEL", "UPDATED_AT"]);
  const lastRow = cacheSheet.getLastRow();
  if (lastRow >= 2) {
    const rows = cacheSheet.getRange(2, 1, lastRow - 1, 5).getValues();
    for (let i = 0; i < rows.length; i++) {
      if (String(rows[i][0]).trim() === cleanUid && rows[i][1]) {
        return {
          ok: true,
          verified: true,
          cached: true,
          uid: cleanUid,
          nickname: String(rows[i][1]),
          region: String(rows[i][2] || "SG"),
          level: rows[i][3] || ""
        };
      }
    }
  }

  // 2. Query public Free Fire UID Info APIs (server-side via UrlFetchApp)
  const regions = [preferredRegion || "SG", "IND", "BD"];
  const uniqueRegions = regions.filter(function (v, idx, arr) { return v && arr.indexOf(v) === idx; });

  const endpoints = [
    "https://glob-info2.vercel.app/info?uid=" + encodeURIComponent(cleanUid)
  ];
  uniqueRegions.forEach(function (reg) {
    endpoints.push("https://free-ff-api-src-5plp.onrender.com/api/v1/account?region=" + encodeURIComponent(reg) + "&uid=" + encodeURIComponent(cleanUid));
  });

  for (let i = 0; i < endpoints.length; i++) {
    try {
      const resp = UrlFetchApp.fetch(endpoints[i], {
        muteHttpExceptions: true,
        followRedirects: true,
        headers: { "Accept": "application/json" }
      });
      if (resp.getResponseCode() === 200) {
        const parsed = JSON.parse(resp.getContentText() || "{}");
        const basic = parsed.basicInfo || parsed.data?.basicInfo || parsed;
        const nickname = basic && (basic.nickname || basic.name || basic.playerName);
        if (nickname && String(nickname).trim()) {
          const region = String(basic.region || preferredRegion || "SG");
          const level = basic.level || "";
          cacheSheet.appendRow([cleanUid, String(nickname).trim(), region, level, new Date().toISOString()]);
          return {
            ok: true,
            verified: true,
            uid: cleanUid,
            nickname: String(nickname).trim(),
            region: region,
            level: level
          };
        }
      }
    } catch (_) {
      // Try next endpoint
    }
  }

  return {
    ok: false,
    verified: false,
    uid: cleanUid,
    error: "Player nickname could not be fetched automatically right now."
  };
}

// =========================================================================
// HTTP HANDLERS
// =========================================================================
function doGet(e) {
  try {
    const action = (e && e.parameter && e.parameter.action) ? String(e.parameter.action) : "getAll";

    if (action === "verifyUid") {
      const uid = e.parameter.uid || "";
      const region = e.parameter.region || "SG";
      return jsonOut_(verifyFreeFireUid_(uid, region));
    }

    const sheet = getOrCreateSheet_("GuildData");
    const data = readChunkedJson_(sheet);
    return jsonOut_({ ok: true, data: data });
  } catch (err) {
    return jsonOut_({ ok: false, error: String(err) });
  }
}

function doPost(e) {
  try {
    const body = JSON.parse((e && e.postData && e.postData.contents) ? e.postData.contents : "{}");
    const action = String(body.action || "saveAll");

    // Store Customer Actions (No Elder password required)
    if (action === "userAuth") {
      return jsonOut_(handleUserAuth_(body));
    }
    if (action === "saveUserRecentIds") {
      return jsonOut_(handleSaveUserRecentIds_(body));
    }
    if (action === "saveUserOrder") {
      return jsonOut_(handleSaveUserOrder_(body));
    }
    if (action === "verifyUid") {
      return jsonOut_(verifyFreeFireUid_(body.uid, body.region));
    }

    // Elder Admin Action: Save Guild Data
    const elder = String(body.elder || "").trim().toLowerCase();
    const password = String(body.password || "");

    if (AUTHORIZED_ELDERS.indexOf(elder) === -1 || password !== ELDER_PASSWORD) {
      return jsonOut_({ ok: false, error: "Unauthorized Elder credentials" });
    }

    const payload = body.data;
    if (!payload) {
      return jsonOut_({ ok: false, error: "Missing data payload" });
    }

    // 1. Save complete JSON split safely across rows (supports many uploaded photos!)
    const dataSheet = getOrCreateSheet_("GuildData");
    writeChunkedJson_(dataSheet, JSON.stringify(payload), elder);

    // 2. Also mirror Guild War Heroes into a clean readable sheet tab
    if (Array.isArray(payload.heroes)) {
      const heroSheet = getOrCreateSheet_("GuildWarHeroes");
      heroSheet.clear();
      heroSheet.appendRow(["RANK", "PLAYER NAME (IGN)", "GUILD WAR POINTS"]);
      const sorted = payload.heroes.slice().sort(function (a, b) {
        return Number(b.points) - Number(a.points);
      });
      sorted.forEach(function (h, idx) {
        heroSheet.appendRow([idx + 1, h.ign, Number(h.points)]);
      });
    }

    return jsonOut_({ ok: true, updatedAt: payload.updatedAt });
  } catch (err) {
    return jsonOut_({ ok: false, error: String(err) });
  }
}
