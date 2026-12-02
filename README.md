# EXECUTORS JR — Official Guild Website & BENA TOPUP STORE (Master PWA)

Premium Esports Website + **BENA TOPUP STORE** for **EXECUTORS JR** (Sri Lanka) with:
- Nova-inspired Crisp White **BENA TOPUP STORE** UI (other 7 guild tabs untouched!)
- Matching Diamond, Membership & Level Up Pass Icons (no bonus packs)
- Toggleable **Winter Snowfall** (`❄️`) & Scroll-Reveal Package Animations
- **Clipboard Auto-Paste** (`📋 Paste`) + **Free Fire Player ID Verification** (`Account Verified!` popup)
- **Google Sign-Up / Log-In** with Cross-Device Duplicate Detection (`Account already signed in. Log in`), Persistent Cloud **Order History**, and **Last 3 Saved Player IDs** (even months later across laptop & phone!)
- **Elder Live Editor** for Name, Price, Diamond Count, Icon (Preset or Custom Upload) & Info Note — syncs live to Members!
- **PWABuilder Fullscreen TWA Ready** (`manifest.json` + `.well-known/assetlinks.json` + `sw.js` v3)

---

## 1. Authorized Elders & Default Password

- **Authorized Elder Names (Step 1):** `ex kenzo`, `ex bena`, `ex manika`, `ex nova`, `ex t4t`, `ex reborn`
- **Default Elder Password (Step 2):** `EXJR2026` *(Change in `js/default-data.js` and `google-apps-script/Code.gs`)*

---

## 2. Google Sheets Real-Time Sync + User History + Free Fire Verify (`Code.gs` v3)

1. ඔබගේ **Google Sheet** එක විවෘත කර **Extensions → Apps Script** යන්න.
2. `google-apps-script/Code.gs` ගොනුවේ ඇති සම්පූර්ණ code එක copy කර paste කර **Save (Ctrl+S)** කරන්න.
3. **Deploy → New deployment** (හෝ කලින් deploy කර ඇත්නම් **Manage deployments → Pencil Icon → Version: New version**) → **Web app**:
   - **Execute as:** `Me`
   - **Who has access:** `Anyone`
4. ලැබෙන **Web App URL** (`https://script.google.com/macros/s/.../exec`) එක copy කර `js/default-data.js` ගොනුවේ `CLOUD_API_URL: "ඔබේ_URL_එක"` ලෙස දමා GitHub එකේ Save කරන්න.
5. මෙමගින්:
   - Elder කරන හැම Top-Up Price / Package / Icon වෙනසක්ම Members ලට එවෙලේම live update වේ.
   - `StoreUsers` tab එකේ සෑම customer කෙනෙක්ගෙම **Email, Order History, සහ Saved Player IDs 3** සුරැකේ (ලැප් එකෙන් Sign Up වෙලා මාසෙකින් ෆෝන් එකෙන් ආවත් හරියටම හඳුනාගනී!).
   - `StoreOrders` tab එකේ සියලුම Top-Up Orders Elders ලට බලාගත හැක.
   - `VerifiedUIDs` tab එකේ Free Fire Player IDs verify වී cache වේ.

---

## 3. Google Sign-Up / Log-In API සකසන විදිය (Zero-Error Setup)

1. [Google Cloud Console](https://console.cloud.google.com/apis/credentials) වෙත යන්න → අලුත් Project එකක් තෝරන්න.
2. **APIs & Services → OAuth consent screen** → External → App Name: `BENA TOPUP STORE` ලෙස Save කරන්න.
3. **Credentials → + Create Credentials → OAuth client ID → Web application** තෝරන්න.
4. **Authorized JavaScript origins** යටතේ ඔබගේ GitHub Pages domain එක දාන්න (උදා: `https://yourusername.github.io`). *(අගට `/` දාන්න එපා!)*
5. ලැබෙන **Client ID** (`xxxx.apps.googleusercontent.com`) එක copy කර `js/default-data.js` හි `GOOGLE_CLIENT_ID: "ඔබේ_CLIENT_ID"` ලෙස දමා Save කරන්න.
   *(Client ID එක දැමීමට පෙරත් error කිසිවක් නොමැතිව Gmail/Email Sign-Up & Log-In ක්‍රමය සාමාන්‍ය පරිදි වැඩ කරයි.)*

---

## 4. PWABuilder මගින් 100% Fullscreen Android App එක හදන විදිය (Browser URL Bar නොපෙන්වන්න!)

PWABuilder වලින් Android APK/AAB හැදුවම browser address bar එක සහ loading link එක සම්පූර්ණයෙන්ම ඉවත් වී **100% Fullscreen App** එකක් විදියට open වෙන්න පහත පියවර අනුගමනය කරන්න:

1. ඔබේ වෙබ්සයිට් එක GitHub Pages වල live කරන්න (`.well-known/assetlinks.json` folder එකත් repo root එකට upload වී තිබිය යුතුයි — GitHub Pages වල `.well-known` folder එක serve වීමට repo root එකේ හිස් `.nojekyll` file එකක් තබා ඇත!).
2. [pwabuilder.com](https://www.pwabuilder.com/) වෙත ගොස් ඔබේ live GitHub Pages URL එක දී **Start → Package for Stores → Android (TWA)** තෝරන්න.
3. Android Package Options වල **Display mode: `fullscreen`** (හෝ `standalone`) ලෙස තෝරා **Download Package** කරන්න.
4. Download වූ PWABuilder ZIP එක ඇතුළේ ඇති **`assetlinks.json`** file එක open කර එහි ඇති `package_name` සහ `sha256_cert_fingerprints` copy කර, ඔබේ GitHub repo එකේ `.well-known/assetlinks.json` file එකට paste කර Commit කරන්න.
5. විනාඩි 1කින් `https://ඔබේ-ඩොමේන්/.well-known/assetlinks.json` browser එකේ open වෙනවාද බලන්න.
6. දැන් PWABuilder APK එක phone එකේ install කර open කළාම — **කිසිම browser URL එකක්, link එකක් හෝ Chrome bar එකක් නොපෙන්වා 100% Fullscreen Native App එකක් වගේම open වෙනවා!**
