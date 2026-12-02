/**
 * EXECUTORS JR — Default Guild Data & Configuration
 * Pre-populated directly from the official EXECUTORS JR guild records.
 */

window.EXJR_CONFIG = {
  // Strictly authorized Elders only (matched case-insensitively)
  AUTHORIZED_ELDERS: [
    "ex kenzo",
    "ex bena",
    "ex manika",
    "ex nova",
    "ex t4t",
    "ex reborn"
  ],

  // Default Elder Password (Change this here AND in google-apps-script/Code.gs)
  ELDER_PASSWORD: "EXJR2026",

  // Official Links & Contacts
  TIKTOK_URL: "https://www.tiktok.com/@exjrofficial?_r=1&_t=ZS-9BpwrkbUMzA",
  WHATSAPP_CHANNEL_URL: "https://whatsapp.com/channel/0029Vb8lmCE3AzNR9UfNvo42",
  LEADER_WHATSAPP: "94701883223",        // +94 70 188 3223
  ACTING_LEADER_WHATSAPP: "94762901453", // 0762901453
  TOPUP_WHATSAPP: "94725207523",         // +94 72 520 7523

  // Optional: Hardcode your Google Apps Script Web App URL or Python Render API URL here
  // once deployed so every visitor connects automatically!
  CLOUD_API_URL: "",

  // Real-time polling interval in milliseconds (5 seconds)
  POLL_INTERVAL_MS: 5000
};

window.EXJR_DEFAULT_DATA = {
  updatedAt: "2026-11-30T12:00:00Z",
  updatedBy: "EX xREBORN",

  about: {
    paragraphs: [
      "You are likely familiar with the name EXECUTORS.",
      "We currently operate two primary guilds: EXECUTORS SR and EXECUTORS JR. EX SR is led by the widely recognized EX JANIYA, while EX JR is led by EX KENZO.",
      "We successfully reunited our guild in June 2026. Today, we proudly stand as one of the most renowned and top-tier guilds in Sri Lanka. This milestone is a direct testament to the exceptional skills, talent, and dedication of our members. Notably, EXECUTORS JR currently holds the impressive rank of 12th in all of Sri Lanka for Guild Wars.",
      "If you are passionate about gaming and eager to become a part of our growing legacy, please get in touch with us at your earliest convenience to join our ranks."
    ],
    achievementsTitle: "🏆 2026 GUILD WARS HONORS",
    achievements: [
      { id: "ach-1", text: "15th Place in Sri Lanka - (Duration) 2026.09" },
      { id: "ach-2", text: "12th Place in Sri Lanka - (Duration) Current Season" }
    ]
  },

  joinUs: {
    subtitle: "අපගේ නිල සමාජ ජාලා සහ නායකයන් සමග සම්බන්ධ වීමට පහත ලින්ක් භාවිතා කරන්න:",
    links: [
      {
        id: "link-wa-ch",
        title: "JOIN OUR WHATSAPP CHANNEL",
        subtitle: "Follow ＥＸＥＣＵＴＯＲＳᴶᴿ 🇱🇰 Official Channel",
        url: "https://whatsapp.com/channel/0029Vb8lmCE3AzNR9UfNvo42",
        style: "connect-wa-channel",
        icon: "📢"
      },
      {
        id: "link-tiktok",
        title: "VISIT OUR TIKTOK PAGE",
        subtitle: "@exjrofficial — Highlights & Tournaments",
        url: "https://www.tiktok.com/@exjrofficial?_r=1&_t=ZS-9BpwrkbUMzA",
        style: "connect-tiktok",
        icon: "🎵"
      },
      {
        id: "link-leader",
        title: "CONTACT LEADER VIA WHATSAPP",
        subtitle: "+94 70 188 3223 (EX KENZO)",
        url: "https://wa.me/94701883223",
        style: "connect-leader",
        icon: "💬"
      },
      {
        id: "link-acting",
        title: "CONTACT ACTING LEADER VIA WHATSAPP",
        subtitle: "0762901453 (Acting Leader)",
        url: "https://wa.me/94762901453",
        style: "connect-acting",
        icon: "💬"
      }
    ]
  },

  heroes: [
    { id: "h-1", ign: "EX  xNOV4  ヤ", points: 210 },
    { id: "h-2", ign: "EX  xTOMIYA  ヤ", points: 196 },
    { id: "h-3", ign: "SULO 15K", points: 184 },
    { id: "h-4", ign: "EX  xZUSE  ヤ", points: 171 },
    { id: "h-5", ign: "EX  xKENZO  ヤ", points: 168 },
    { id: "h-6", ign: "EX  xFLE3Y  ヤ", points: 163 },
    { id: "h-7", ign: "NS.ALVIN", points: 151 }
  ],

  schedules: [
    {
      id: "sch-1",
      title: "EXECUTORS JR vs EXECUTORS GL",
      date: "2026 November 03",
      time: "10:00 PM",
      type: "CS No Rules Custom - BO3",
      jrLeader: "EX xKENZO",
      opponentLeader: "EX xTHINU"
    }
  ],

  results: [
    {
      id: "res-1",
      title: "1st Match - Guild Tournament",
      status: "BOOYAH! (VICTORY)",
      isVictory: true,
      mode: "Battle Royale",
      map: "BERMUDA",
      date: "AUGUST 25 2026",
      photo: "assets/logo.jpg",
      notes: "Dominant #1/6 Guild Tournament Victory!"
    },
    {
      id: "res-2",
      title: "2nd Match - EXECUTORS JR vs SRI LANKA",
      status: "BOOYAH! (VICTORY)",
      isVictory: true,
      mode: "Clash Squad",
      map: "BERMUDA",
      date: "SEPTEMBER 2026",
      photo: "",
      notes: "Strong squad synergy and tactical victory."
    },
    {
      id: "res-3",
      title: "3rd Match - EXECUTORS JR vs EXECUTORS GL",
      status: "BOOYAH! (VICTORY)",
      isVictory: true,
      mode: "CS No Rules Custom - BO3",
      map: "PURGATORY",
      date: "NOVEMBER 03 2026",
      photo: "",
      notes: "Clean BO3 Guild Friendly Clash."
    }
  ],

  rules: {
    requirements: [
      { id: "req-1", text: "Level - 65 ට වඩා වැඩි විය යුතුය." },
      { id: "req-2", text: "Clash Squad Rank & BR Rank අවම Grandmaster හෝ Master විය යුතුය." },
      { id: "req-3", text: "BR K/D Ratio 4.0 / CS K/D Ratio 2.5 ට වඩා වැඩි විය යුතුය." }
    ],
    guildRules: [
      { id: "rul-1", text: "You must change your name within 14 days after joining with us (Name Change Required)." },
      { id: "rul-2", text: "Guild War Points 150+ and Guild Glory Points 3500+ Required [Guild Wars Date & Time - Wednesday/ Friday/ Saturday 4.30 P.M. to 8.30 P.M.]" },
      { id: "rul-3", text: "Never mess with other guild's members" },
      { id: "rul-4", text: "Respect Guildmates & All other players." }
    ]
  },

  topup: {
    diamondPacks: [
      { id: "d-25", name: "25 Diamonds", price: 90, icon: "💎" },
      { id: "d-100", name: "100 Diamonds", price: 330, icon: "💎" },
      { id: "d-310", name: "310 Diamonds", price: 980, icon: "💎" },
      { id: "d-520", name: "520 Diamonds", price: 1670, icon: "💎" },
      { id: "d-1060", name: "1060 Diamonds", price: 3120, icon: "💎" },
      { id: "d-2180", name: "2180 Diamonds", price: 6220, icon: "💎" },
      { id: "d-5600", name: "5600 Diamonds", price: 15720, icon: "💎" }
    ],
    membershipPacks: [
      { id: "m-wlite", name: "Weekly Lite", price: 130, icon: "👑" },
      { id: "m-weekly", name: "Weekly", price: 550, icon: "👑" },
      { id: "m-wmax", name: "Weekly Max", price: 670, icon: "👑" },
      { id: "m-monthly", name: "Monthly", price: 2680, icon: "👑" },
      { id: "m-vipmax", name: "VIP Max", price: 3320, icon: "👑" }
    ],
    levelUpPacks: [
      { id: "l-6", name: "Level Up L6", price: 120, icon: "⚡" },
      { id: "l-10", name: "Level Up L10", price: 220, icon: "⚡" },
      { id: "l-15", name: "Level Up L15", price: 220, icon: "⚡" },
      { id: "l-20", name: "Level Up L20", price: 220, icon: "⚡" },
      { id: "l-25", name: "Level Up L25", price: 220, icon: "⚡" },
      { id: "l-30", name: "Level Up L30", price: 320, icon: "⚡" }
    ]
  },

  designs: [
    {
      id: "des-1",
      title: "EXECUTORS JR Official Guild Emblem",
      category: "OFFICIAL LOGO",
      designer: "EXECUTORS JR Design Team",
      photo: "assets/logo.jpg",
      description: "The iconic crimson-steel winged emblem of EXECUTORS JR — The Only Undefeated Fam In The Universe."
    }
  ]
};
