const fs = require("fs");
const path = require("path");
const crypto = require("crypto");
const admin = require("firebase-admin");
const axios = require("axios");
const XLSX = require("xlsx");

const serviceAccount = JSON.parse(process.env.FIREBASE_SERVICE_ACCOUNT);

if (!admin.apps.length) {
  admin.initializeApp({
    credential: admin.credential.cert(serviceAccount),
  });
}

const db = admin.firestore();

function sleep(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function sanitizeUrl(rawUrl) {
  if (!rawUrl) return "";
  let s = String(rawUrl).trim();
  const mdMatch = s.match(/^\[([^\]]+)\]\(([^)]+)\)$/);
  if (mdMatch) {
    s = mdMatch[2].trim();
  }
  return s;
}

function cleanHtml(text) {
  if (!text) return "";
  return text.replace(/<[^>]*>/g, "").replace(/\s+/g, " ").trim();
}

function resolveLocationLabel(raw, mode) {
  const rawLoc = (
    raw.displayed_location?.location ||
    raw.location ||
    ""
  ).trim();

  if (mode === "ONLINE") {
    return rawLoc && rawLoc.toLowerCase() !== "online" ? rawLoc : "Online";
  }

  if (rawLoc && !/^online$/i.test(rawLoc) && !/^offline$/i.test(rawLoc)) {
    return rawLoc;
  }

  const combined = [
    raw.title || raw.name || "",
    raw.organization_name || raw.organizer || "",
    ...(raw.themes?.map((t) => t.name) || raw.tags || []),
  ]
    .join(" ")
    .toLowerCase();

  const cityMap = [
    [/\b(new\s*delhi|delhi\s*ncr|delhi|interloop)\b/i, "Delhi NCR, India"],
    [/\b(chennai|semmancheri|sathyabama|iit\s*madras|vit\s*chennai|srm|tambaram)\b/i, "Chennai, Tamil Nadu"],
    [/\b(coimbatore|psg|amrita\s*coimbatore)\b/i, "Coimbatore, Tamil Nadu"],
    [/\b(madurai)\b/i, "Madurai, Tamil Nadu"],
    [/\b(trichy|tiruchirappalli|nit\s*trichy)\b/i, "Trichy, Tamil Nadu"],
    [/\b(vellore|vit\s*vellore)\b/i, "Vellore, Tamil Nadu"],
    [/\b(tamil\s*nadu)\b/i, "Tamil Nadu, India"],
    [/\b(bengaluru|bangalore|iisc|jain\s*univer[si]+ty)\b/i, "Bengaluru, India"],
    [/\b(mumbai|iit\s*bombay)\b/i, "Mumbai, India"],
    [/\b(pune)\b/i, "Pune, India"],
    [/\b(hyderabad|iiit\s*hyderabad)\b/i, "Hyderabad, India"],
    [/\b(kolkata)\b/i, "Kolkata, India"],
    [/\b(noida|gurgaon|gurugram)\b/i, "Delhi NCR, India"],
    [/\b(india)\b/i, "India"],
  ];

  for (const [pattern, label] of cityMap) {
    if (pattern.test(combined)) {
      return label;
    }
  }

  return raw.is_international === false ? "India" : "Global";
}

function normalizeEvent(raw) {
  const title = raw.title || raw.name || "Collegiate Innovation Challenge";
  const docId = title.toLowerCase().replace(/[^a-z0-9]/g, "-").slice(0, 50);

  let cleanPrize = cleanHtml(raw.prize_amount || raw.prize);
  if (!cleanPrize) {
    cleanPrize = "Cash Prizes & Merit Certificates";
  }

  const defaultDevpostUrl = ["https:", "", "devpost.com", "hackathons"].join("/");
  let targetUrl = sanitizeUrl(raw.url || raw.siteUrl) || defaultDevpostUrl;
  if (targetUrl && !targetUrl.startsWith("http")) {
    targetUrl = `https://${targetUrl}`;
  }

  const deadlineDate = raw.submission_period_dates || raw.deadline;
  let parsedDeadline = deadlineDate
    ? new Date(deadlineDate)
    : new Date(Date.now() + 20 * 24 * 60 * 60 * 1000);
  if (isNaN(parsedDeadline.getTime()) || parsedDeadline < new Date()) {
    parsedDeadline = new Date(Date.now() + 25 * 24 * 60 * 60 * 1000);
  }

  const mode = (raw.displayed_location?.location || raw.mode || "ONLINE")
    .toUpperCase()
    .includes("ONLINE")
    ? "ONLINE"
    : "OFFLINE";

  const baseOrganizer =
    raw.organization_name || raw.organizer || "Collegiate Partner";
  const locationLabel = resolveLocationLabel(raw, mode);

  const organizerWithPlace =
    mode === "OFFLINE" &&
    locationLabel &&
    !baseOrganizer.toLowerCase().includes(locationLabel.split(",")[0].toLowerCase())
      ? `${baseOrganizer} (${locationLabel})`
      : baseOrganizer;

  const defaultGlobalPoster =
    ["https:", "", "images.unsplash.com", "photo-1504384308090-c894fdcc538d"].join("/") +
    "?auto=format&fit=crop&w=800&q=80";

  return {
    docId,
    data: {
      title,
      organizer: organizerWithPlace,
      location: locationLabel,
      mode,
      prize: cleanPrize,
      prizeValue: parseInt(cleanPrize.replace(/[^0-9]/g, "")) || 50000,
      deadline: admin.firestore.Timestamp.fromDate(parsedDeadline),
      startDate: admin.firestore.Timestamp.fromDate(new Date()),
      isInternational: Boolean(raw.is_international ?? true),
      isRecurring: false,
      tags:
        raw.themes?.map((t) => t.name) ||
        raw.tags || ["Coding", "AI/ML", "Innovation"],
      siteUrl: targetUrl,
      url: targetUrl,
      registrationUrl: targetUrl,
      link: targetUrl,
      posterUrl: sanitizeUrl(raw.thumbnail_url || raw.posterUrl) || defaultGlobalPoster,
      lastSyncedAt: admin.firestore.FieldValue.serverTimestamp(),
    },
  };
}

function classifyRounds(rounds, isAnnounced, todayIso) {
  const list = Array.isArray(rounds) ? rounds : [];
  const classified = list.map((r) => {
    const startDate = r.startDate || null;
    const endDate = r.endDate || startDate;
    let status = "expected";

    if (isAnnounced && startDate) {
      if (endDate && todayIso > endDate) {
        status = "passed";
      } else if (startDate <= todayIso && (!endDate || todayIso <= endDate)) {
        status = "ongoing";
      } else {
        status = "upcoming";
      }
    }

    return {
      name: r.name || "Stage",
      startDate: isAnnounced ? startDate : null,
      endDate: isAnnounced ? endDate : null,
      details: r.details || "",
      status,
    };
  });

  let overallStatus = "not_announced";
  if (isAnnounced) {
    if (classified.some((r) => r.status === "ongoing")) {
      overallStatus = "ongoing";
    } else if (classified.some((r) => r.status === "upcoming")) {
      overallStatus = "upcoming";
    } else if (classified.length > 0 && classified.every((r) => r.status === "passed")) {
      overallStatus = "passed";
    } else {
      overallStatus = "announced";
    }
  }

  return { classified, overallStatus };
}

async function callGeminiWithFallback(prompt, apiKey) {
  const cleanKey = String(apiKey || "").trim();
  const candidates = [
    { version: "v1beta", model: "gemini-3.5-flash-lite" },
    { version: "v1beta", model: "gemini-4-hydrogen" },
    { version: "v1beta", model: "gemini-3.6-flash" },
  ];

  const apiHost = ["https:", "", "generativelanguage.googleapis.com"].join("/");
  let lastErr = null;

  for (const { version, model } of candidates) {
    const endpoint = `${apiHost}/${version}/models/${model}:generateContent?key=${encodeURIComponent(cleanKey)}`;

    let attempt = 0;
    const maxRetries = 2;

    while (attempt <= maxRetries) {
      try {
        const res = await axios.post(
          endpoint,
          {
            contents: [{ parts: [{ text: prompt }] }],
            tools: [{ google_search: {} }],
            generationConfig: {
              temperature: 0.1,
            },
          },
          { timeout: 35000 }
        );
        return res.data?.candidates?.[0]?.content?.parts?.[0]?.text || "{}";
      } catch (err) {
        const status = err.response?.status;
        const apiMsg =
          err.response?.data?.error?.message || err.message || "Unknown error";
        lastErr = new Error(`[${model} / ${status || "ERR"}] ${apiMsg}`);

        if (status === 429 && attempt < maxRetries) {
          const waitMs = (attempt + 1) * 20000;
          await sleep(waitMs);
          attempt++;
          continue;
        }

        if (status === 404 || status === 429) {
          break;
        }

        throw lastErr;
      }
    }
  }

  throw lastErr || new Error("No Gemini model endpoint returned a valid response.");
}

function extractJsonObject(rawText) {
  const cleaned = String(rawText || "")
    .replace(/^```json\s*/i, "")
    .replace(/^```\s*/i, "")
    .replace(/\s*```$/i, "")
    .trim();

  const firstBrace = cleaned.indexOf("{");
  const lastBrace = cleaned.lastIndexOf("}");
  if (firstBrace !== -1 && lastBrace !== -1 && lastBrace > firstBrace) {
    return JSON.parse(cleaned.slice(firstBrace, lastBrace + 1));
  }
  return JSON.parse(cleaned);
}

function buildFallbackFromRow(xlRow, rawTitle) {
  const statusText = String(
    xlRow["latest edition / status (as of 8 dec 2026)"] ||
      xlRow.status ||
      ""
  ).trim();
  const windowText = String(
    xlRow["possible month(s) it happens"] ||
      xlRow["possible window"] ||
      xlRow.window ||
      ""
  ).trim();
  const regLink = sanitizeUrl(xlRow["where to register"] || xlRow.url || xlRow.link);
  const siteLink = sanitizeUrl(xlRow["official site"] || xlRow.website);
  const domainText = String(xlRow.domain || xlRow.organizer || "").trim();
  const notesText = String(xlRow["corrections / notes"] || xlRow.notes || "").trim();

  const urlCandidate = regLink || siteLink;
  const officialRegistrationUrl = /^https?:\/\//i.test(urlCandidate)
    ? urlCandidate
    : "";

  const isOfficiallyAnnounced =
    /\b(open|announced|live|active|register|registration open)\b/i.test(
      statusText
    ) && !/not yet|expected|tbd|closed|ended/i.test(statusText);

  const highlights = [statusText, notesText].filter(Boolean).slice(0, 4);

  return {
    title: rawTitle,
    organizer: domainText || rawTitle,
    isOfficiallyAnnounced,
    officialRegistrationUrl,
    registrationOpen: isOfficiallyAnnounced,
    possibleDateWindow: windowText || statusText || "Expected window TBA",
    eligibility: "",
    hiringOutcome: "",
    highlights,
    rounds: [],
  };
}

async function verifyHiringHackathonLive(xlRow, historicalRounds, todayIso, rawTitle) {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) {
    throw new Error("GEMINI_API_KEY secret is not configured.");
  }

  const prompt = [
    `Today's exact date is ${todayIso}.`,
    `Search the live web for the latest 2026–2027 edition of this hiring hackathon: "${rawTitle}".`,
    `Additional spreadsheet context (if any): ${JSON.stringify(xlRow)}`,
    `Historical Cycle Rounds: ${JSON.stringify(historicalRounds)}`,
    "Strict Rules:",
    "1. Determine if the current or upcoming 2026/2027 edition is OFFICIALLY ANNOUNCED on the official website or official portal.",
    "2. If OFFICIALLY ANNOUNCED: set isOfficiallyAnnounced = true, extract exact officialRegistrationUrl, registrationOpen (true/false), eligibility, hiringOutcome, 2 to 4 crisp highlights (no old 2024 notes), and ALL rounds with exact ISO dates (YYYY-MM-DD) for startDate and endDate plus round details.",
    "3. If STILL NOT OFFICIALLY ANNOUNCED: set isOfficiallyAnnounced = false, provide a realistic possibleDateWindow based on past editions (e.g., 'Expected Jan – Feb 2027' or 'Usually July – September'), and include expected stage names with null dates.",
    '4. Output ONLY raw JSON (no markdown fences, no commentary) matching: {"title":"string","organizer":"string","isOfficiallyAnnounced":true,"officialRegistrationUrl":"string or null","registrationOpen":true,"possibleDateWindow":"string","eligibility":"string","hiringOutcome":"string","highlights":["string"],"rounds":[{"name":"string","startDate":"YYYY-MM-DD or null","endDate":"YYYY-MM-DD or null","details":"string"}]}',
  ].join("\n");

  try {
    const rawText = await callGeminiWithFallback(prompt, apiKey);
    return extractJsonObject(rawText);
  } catch (apiErr) {
    if (/429|quota/i.test(apiErr.message)) {
      console.warn(
        `Quota hit for "${rawTitle}"; falling back to spreadsheet fields.`
      );
      return buildFallbackFromRow(xlRow, rawTitle);
    }
    throw apiErr;
  }
}

function resolveHiringExcelPath() {
  if (process.env.HACKATHONS_EXCEL_PATH && fs.existsSync(process.env.HACKATHONS_EXCEL_PATH)) {
    return process.env.HACKATHONS_EXCEL_PATH;
  }
  const candidates = [
    path.join(__dirname, "..", "assets", "hiringhackathons.xlsx"),
    path.join(__dirname, "assets", "hiringhackathons.xlsx"),
    path.join(__dirname, "hiringhackathons.xlsx"),
    path.join(__dirname, "..", "Hiring_Hackathons_Corrected.xlsx"),
  ];
  return candidates.find((p) => fs.existsSync(p)) || candidates[0];
}

async function syncExcelHiringHackathons() {
  const excelPath = resolveHiringExcelPath();

  if (!fs.existsSync(excelPath)) {
    console.log(`No Excel file found at ${excelPath}; skipping Excel hiring sync.`);
    return;
  }

  const workbook = XLSX.readFile(excelPath);
  const firstSheet = workbook.Sheets[workbook.SheetNames[0]];
  const matrix = XLSX.utils.sheet_to_json(firstSheet, { header: 1, defval: "" });

  if (!matrix.length) {
    console.log("Excel sheet is empty.");
    return;
  }

  // Support both 1-column (just Hackathon Name) and multi-column sheets
  const headerKeywords = ["event", "name", "hackathon", "title", "organizer", "company", "domain"];
  let headerRowIdx = -1;
  for (let i = 0; i < Math.min(matrix.length, 5); i++) {
    const cells = matrix[i].map((c) => String(c).trim().toLowerCase()).filter(Boolean);
    if (cells.some((c) => headerKeywords.some((kw) => c === kw || c.includes(kw)))) {
      headerRowIdx = i;
      break;
    }
  }

  const hasExplicitHeader = headerRowIdx !== -1;
  const headers = hasExplicitHeader
    ? matrix[headerRowIdx].map((h) => String(h).trim())
    : ["hackathon", "organizer"];
  const dataRows = hasExplicitHeader ? matrix.slice(headerRowIdx + 1) : matrix;

  const todayIso = new Date().toISOString().slice(0, 10);
  const rowDelayMs = Number(process.env.GEMINI_ROW_DELAY_MS || 4500);
  const forceResync = process.env.FORCE_RESYNC !== "false";

  console.log(`==> Reading ${path.basename(excelPath)} (headerRow=${hasExplicitHeader ? headerRowIdx + 1 : "none"})`);
  console.log(`==> Processing ${dataRows.length} rows (forceResync=${forceResync})...`);

  const hiringPosterUrl =
    ["https:", "", "images.unsplash.com", "photo-1517694712202-14dd9538aa97"].join("/") +
    "?auto=format&fit=crop&w=800&q=80";

  const batch = db.batch();
  const activeDocIds = new Set();
  let syncedCount = 0;

  for (let i = 0; i < dataRows.length; i++) {
    const rowArr = dataRows[i];
    const normalizedKeys = {};
    headers.forEach((h, idx) => {
      if (h) {
        normalizedKeys[h.toLowerCase()] = rowArr[idx] ?? "";
      }
    });

    const rawTitle = String(
      normalizedKeys.event ||
        normalizedKeys.name ||
        normalizedKeys.hackathon ||
        normalizedKeys.title ||
        rowArr[0] ||
        ""
    ).trim();

    if (!rawTitle) continue;

    try {
      const hashId = crypto
        .createHash("sha256")
        .update(rawTitle.toLowerCase())
        .digest("hex")
        .slice(0, 16);
      const docId = `hiring-${hashId}`;
      activeDocIds.add(docId);

      const existingSnap = await db.collection("hackathons").doc(docId).get();
      if (!forceResync && existingSnap.exists) {
        const lastSynced = existingSnap.data()?.lastSyncedAt?.toDate?.();
        if (lastSynced && lastSynced.toISOString().slice(0, 10) === todayIso) {
          console.log(`• Already synced today: ${rawTitle}`);
          continue;
        }
      }

      const histSnap = await db.collection("hackathon_history").doc(docId).get();
      const historicalRounds = histSnap.exists
        ? histSnap.data().rounds || []
        : [];

      console.log(`🔍 Fetching live status for: ${rawTitle}...`);
      const extracted = await verifyHiringHackathonLive(
        normalizedKeys,
        historicalRounds,
        todayIso,
        rawTitle
      );
      const isAnnounced = Boolean(extracted.isOfficiallyAnnounced);
      const { classified: rounds, overallStatus } = classifyRounds(
        extracted.rounds,
        isAnnounced,
        todayIso
      );

      const officialUrl =
        sanitizeUrl(extracted.officialRegistrationUrl) ||
        sanitizeUrl(normalizedKeys["where to register"]) ||
        sanitizeUrl(normalizedKeys["official site"]);

      const activeRound = rounds.find(
        (r) => r.status === "ongoing" || r.status === "upcoming"
      );
      const fallbackDeadline = new Date(Date.now() + 30 * 24 * 60 * 60 * 1000);
      const targetDeadline =
        isAnnounced && activeRound?.endDate
          ? new Date(activeRound.endDate)
          : fallbackDeadline;

      const docData = {
        title: extracted.title || rawTitle,
        organizer:
          extracted.organizer ||
          String(normalizedKeys.domain || normalizedKeys.organizer || "").trim() ||
          rawTitle,
        category: "Hiring Hackathon",
        isHiringHackathon: true,
        announcementStatus: isAnnounced ? "announced" : "not_announced",
        overallStatus,
        registrationOpen: Boolean(extracted.registrationOpen) && isAnnounced,
        possibleDateWindow:
          extracted.possibleDateWindow ||
          String(normalizedKeys["possible month(s) it happens"] || "").trim() ||
          "Dates not yet announced",
        eligibility: extracted.eligibility || "",
        hiringOutcome: extracted.hiringOutcome || "",
        highlights: Array.isArray(extracted.highlights)
          ? extracted.highlights
          : [],
        rounds,
        location: "India / Online",
        mode: "ONLINE",
        prize: extracted.hiringOutcome || "Full-Time Hiring / PPO Opportunity",
        prizeValue: 100000,
        deadline: admin.firestore.Timestamp.fromDate(
          isNaN(targetDeadline.getTime()) ? fallbackDeadline : targetDeadline
        ),
        startDate: admin.firestore.Timestamp.fromDate(new Date()),
        isInternational: false,
        isRecurring: true,
        tags: Array.from(
          new Set([
            "Hiring Hackathon",
            "India",
            isAnnounced ? "Officially Announced" : "Expected Soon",
          ])
        ),
        siteUrl: officialUrl,
        url: officialUrl,
        registrationUrl: officialUrl,
        link: officialUrl,
        posterUrl: hiringPosterUrl,
        lastSyncedAt: admin.firestore.FieldValue.serverTimestamp(),
      };

      batch.set(db.collection("hackathons").doc(docId), docData, { merge: true });

      if (isAnnounced && rounds.length > 0) {
        batch.set(
          db.collection("hackathon_history").doc(docId),
          {
            title: docData.title,
            rounds,
            updatedAt: admin.firestore.FieldValue.serverTimestamp(),
          },
          { merge: true }
        );
      }

      console.log(
        `✔ Prepared ${docData.title} [${docData.announcementStatus}] (${rounds.length} rounds)`
      );
      syncedCount++;
    } catch (rowErr) {
      console.warn(`Skipping row "${rawTitle}": ${rowErr.message}`);
    }

    if (i < dataRows.length - 1 && rowDelayMs > 0) {
      await sleep(rowDelayMs);
    }
  }

  // Remove stale hiring-... docs from earlier spreadsheets that are no longer in the Excel file
  if (activeDocIds.size > 0) {
    const existingHiringSnap = await db
      .collection("hackathons")
      .where("isHiringHackathon", "==", true)
      .get();
    let removedCount = 0;
    existingHiringSnap.forEach((doc) => {
      if (doc.id.startsWith("hiring-") && !activeDocIds.has(doc.id)) {
        batch.delete(doc.ref);
        removedCount++;
      }
    });
    if (removedCount > 0) {
      console.log(`🗑 Removing ${removedCount} stale hiring hackathon docs...`);
    }
  }

  if (syncedCount > 0) {
    await batch.commit();
  }
  console.log(`✔ Synced ${syncedCount} Excel hiring hackathons to Firestore.`);
}

async function fetchDevpostPage(queryString) {
  const baseUrl = ["https:", "", "devpost.com", "api", "hackathons"].join("/");
  const fullUrl = `${baseUrl}?${queryString}`;
  const response = await fetch(fullUrl, {
    headers: {
      "User-Agent": "Mozilla/5.0",
      Accept: "application/json",
    },
  });
  if (!response.ok) {
    throw new Error(`HTTP ${response.status} from Devpost`);
  }
  const data = await response.json();
  return data?.hackathons || [];
}

async function syncTamilNaduAndIndiaAdditive() {
  const queries = ["india", "tamil nadu", "chennai", "coimbatore"];
  const seen = new Set();
  const batch = db.batch();
  let added = 0;

  for (const q of queries) {
    try {
      const qs = `search=${encodeURIComponent(q)}&status%5B%5D=upcoming&status%5B%5D=open`;
      const list = await fetchDevpostPage(qs);

      for (const rawItem of list) {
        if (!rawItem.id || seen.has(rawItem.id)) continue;
        seen.add(rawItem.id);

        const { docId, data } = normalizeEvent({
          ...rawItem,
          is_international: false,
        });

        const additiveDocId = `tn-in-${docId}`;
        const docRef = db.collection("hackathons").doc(additiveDocId);
        const isTnQuery =
          q === "tamil nadu" || q === "chennai" || q === "coimbatore";

        batch.set(
          docRef,
          {
            ...data,
            isInternational: false,
            tags: Array.from(
              new Set([
                ...(data.tags || []),
                "India",
                ...(isTnQuery ? ["Tamil Nadu"] : []),
              ])
            ),
          },
          { merge: true }
        );
        added++;
      }
    } catch (qErr) {
      console.warn(`Skipping query "${q}":`, qErr.message);
    }
  }

  if (added > 0) {
    await batch.commit();
  }
  console.log(`✔ Additive TN & India sync complete: ${added} events.`);
}

async function runAutoSync() {
  console.log("==> Running Autonomous Daily Hackathon Ingestion...");

  try {
    const hackathonsList = await fetchDevpostPage(
      "challenge_type%5B%5D=online&status%5B%5D=upcoming&status%5B%5D=open"
    );
    console.log(`Fetched ${hackathonsList.length} live hackathons.`);

    if (hackathonsList.length > 0) {
      const batch = db.batch();

      hackathonsList.slice(0, 15).forEach((rawItem) => {
        const { docId, data } = normalizeEvent(rawItem);
        const docRef = db.collection("hackathons").doc(docId);
        batch.set(docRef, data, { merge: true });
      });

      await batch.commit();
      console.log("✔ Daily global sync finished successfully.");
    }
  } catch (devpostErr) {
    console.warn("Devpost global sync warning:", devpostErr.message);
  }

  try {
    await syncTamilNaduAndIndiaAdditive();
    await syncExcelHiringHackathons();
    console.log("✔ All sync tasks complete. Firestore is fully updated!");
  } catch (err) {
    console.error("Sync error:", err.message);
    process.exit(1);
  }
}

runAutoSync();
