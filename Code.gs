/**
 * =========================================================================
 * EXECUTORS JR — GOOGLE SHEETS REAL-TIME SYNC BACKEND (Google Apps Script)
 * =========================================================================
 * HOW TO DEPLOY (3 MINUTES):
 * 1. Create a new Google Sheet (e.g. "EXECUTORS JR Database").
 * 2. Click Extensions -> Apps Script.
 * 3. Delete existing code and paste this entire file.
 * 4. Click Deploy -> New deployment -> Select type: "Web app".
 *    - Execute as: Me
 *    - Who has access: Anyone
 * 5. Copy the Web App URL (https://script.google.com/macros/s/.../exec)
 * 6. Paste it into `js/default-data.js` -> `CLOUD_API_URL` (so all Members auto-sync!)
 *    OR paste it in Elder Portal -> Settings -> Google Sheet Sync.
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

function getOrCreateSheet_(name) {
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  let sheet = ss.getSheetByName(name);
  if (!sheet) {
    sheet = ss.insertSheet(name);
  }
  return sheet;
}

function doGet(e) {
  try {
    const sheet = getOrCreateSheet_("GuildData");
    const raw = sheet.getRange("A1").getValue();
    const data = raw ? JSON.parse(raw) : null;

    return ContentService
      .createTextOutput(JSON.stringify({ ok: true, data: data }))
      .setMimeType(ContentService.MimeType.JSON);
  } catch (err) {
    return ContentService
      .createTextOutput(JSON.stringify({ ok: false, error: String(err) }))
      .setMimeType(ContentService.MimeType.JSON);
  }
}

function doPost(e) {
  try {
    const body = JSON.parse(e.postData.contents || "{}");
    const elder = String(body.elder || "").trim().toLowerCase();
    const password = String(body.password || "");

    if (AUTHORIZED_ELDERS.indexOf(elder) === -1 || password !== ELDER_PASSWORD) {
      return ContentService
        .createTextOutput(JSON.stringify({ ok: false, error: "Unauthorized Elder credentials" }))
        .setMimeType(ContentService.MimeType.JSON);
    }

    const payload = body.data;
    if (!payload) {
      return ContentService
        .createTextOutput(JSON.stringify({ ok: false, error: "Missing data payload" }))
        .setMimeType(ContentService.MimeType.JSON);
    }

    // 1. Save complete JSON state in GuildData!A1
    const dataSheet = getOrCreateSheet_("GuildData");
    dataSheet.getRange("A1").setValue(JSON.stringify(payload));
    dataSheet.getRange("B1").setValue("Last Updated: " + new Date().toISOString());
    dataSheet.getRange("C1").setValue("By: " + elder.toUpperCase());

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

    return ContentService
      .createTextOutput(JSON.stringify({ ok: true, updatedAt: payload.updatedAt }))
      .setMimeType(ContentService.MimeType.JSON);
  } catch (err) {
    return ContentService
      .createTextOutput(JSON.stringify({ ok: false, error: String(err) }))
      .setMimeType(ContentService.MimeType.JSON);
  }
}
