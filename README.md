# EXECUTORS JR — Official Guild Website

Premium Esports Website for **EXECUTORS JR** (Sri Lanka) with Intro Logo Animation, Member & 2-Step Elder Login, 8 Interactive Tabs, Preset-based Elder Live Editor, Photo Upload, Google Sheets Real-Time Sync, Bena x Chala Top-Up Store with WhatsApp Cart, Dark/Light Mode, Accent Theme Switcher, and Budget-Phone Performance Mode.

---

## 1. Authorized Elders & Default Password

- **Authorized Elder Names (Step 1):**
  `ex kenzo`, `ex bena`, `ex manika`, `ex nova`, `ex t4t`, `ex reborn`
- **Default Elder Password (Step 2):** `EXJR2026`
  *(You can change this anytime in `js/default-data.js` -> `ELDER_PASSWORD`, and in `google-apps-script/Code.gs` -> `ELDER_PASSWORD`.)*

---

## 2. GitHub Pages වලට Upload කරන විදිය (1 Minute Setup)

1. ZIP file එක Extract කරන්න.
2. GitHub එකේ අලුත් Repository එකක් හදන්න (උදා: `executors-jr-official`).
3. Extract කරපු folder එක ඇතුලේ තියෙන සේරම files (`index.html`, `css/`, `js/`, `assets/`, `google-apps-script/`, `backend/`, `README.md`) upload කරන්න.
4. Repository **Settings → Pages → Source: Deploy from a branch → `main` / `/ (root)` → Save**.
5. විනාඩි 1කින් ඔයාගේ live GitHub Pages link එක ready!

---

## 3. Google Sheets Real-Time Sync සම්බන්ධ කරන විදිය (Elder -> Member Live Update)

Elder කෙනෙක් වෙනස් කරන හැම දෙයක්ම (Guild War Heroes, Match Schedules, Match Results + Photos, Top-Up Prices, Our Designs) ලෝකේ කොහේ ඉන්න Member කෙනෙක්ටත් **Real-Time** පේන්න:

1. අලුත් **Google Sheet** එකක් හදන්න (උදා: `EXECUTORS JR Live DB`).
2. උඩ menu එකෙන් **Extensions → Apps Script** යන්න.
3. මේ project එකේ `google-apps-script/Code.gs` file එකේ තියෙන code එක සම්පූර්ණයෙන් Copy කරලා එතන Paste කරන්න.
4. **Deploy → New deployment → Type: Web app** තෝරන්න:
   - **Execute as:** `Me`
   - **Who has access:** `Anyone`
5. **Deploy** click කරලා ලැබෙන **Web App URL** (`https://script.google.com/macros/s/.../exec`) එක copy කරගන්න.
6. ඒ URL එක `js/default-data.js` file එකේ `CLOUD_API_URL: "YOUR_URL_HERE"` කියන තැනට දාලා GitHub එකේ Save කරන්න.
7. දැන් Elder Login වෙලා **☁️ Google Sheet Sync → Push Local Data to Sheet** click කරන්න — එතනින් පස්සේ Elder කරන හැම edit එකක්ම හැම Member කෙනෙක්ටම තත්පර 5න් live update වෙනවා!

---

## 4. Optional: Python Server එකක් විදියට Render වල Deploy කිරීම

ඔයාට Google Sheets වෙනුවට Python Backend එකක් විදියට **Render** වල host කරන්න ඕන නම්:
1. මේ repository එක Render.com එකට connect කරන්න (**New → Blueprint** හෝ **Web Service**).
2. `render.yaml` එක automatically detect වෙලා Python Flask server එක run වෙනවා.
3. `js/default-data.js` හි `CLOUD_API_URL` එක `"/api/data"` ලෙස සකසන්න.
