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
  return /^https?:\/\//i.test(s) ? s : "";
}

function cleanHtml(text) {
  if (!text) return "";
  return String(text)
    .replace(/<script[\s\S]*?<\/script>/gi, " ")
    .replace(/<style[\s\S]*?<\/style>/gi, " ")
    .replace(/<[^>]*>/g, " ")
    .replace(/&amp;/g, "&")
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/\s+/g, " ")
    .trim();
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

function classifyStage(startDate, endDate, isAnnounced, todayIso) {
  const safeStart = startDate || null;
  const safeEnd = endDate || safeStart;
  let status = isAnnounced ? "upcoming" : "expected";

  if (isAnnounced && safeStart) {
    if (safeEnd && todayIso > safeEnd) {
      status = "completed";
    } else if (safeStart <= todayIso && (!safeEnd || todayIso <= safeEnd)) {
      status = "ongoing";
    } else {
      status = "upcoming";
    }
  } else if (!isAnnounced && safeStart) {
    status = "expected";
  }

  return {
    startDate: safeStart,
    endDate: safeEnd,
    status,
  };
}

function classifyRounds(rounds, isAnnounced, todayIso) {
  const list = Array.isArray(rounds) ? rounds : [];
  const classified = list.map((r, idx) => {
    const timing = classifyStage(r.startDate, r.endDate, isAnnounced, todayIso);
    return {
      stageNumber: idx + 1,
      name: r.name || `Stage ${idx + 1}`,
      phase: r.phase || "hackathon_round",
      startDate: timing.startDate,
      endDate: timing.endDate,
      details: r.details || r.process || "",
      status: timing.status,
    };
  });

  let overallStatus = "not_announced";
  if (isAnnounced) {
    if (classified.some((r) => r.status === "ongoing")) {
      overallStatus = "ongoing";
    } else if (classified.some((r) => r.status === "upcoming")) {
      overallStatus = "upcoming";
    } else if (classified.length > 0 && classified.every((r) => r.status === "completed")) {
      overallStatus = "completed";
    } else {
      overallStatus = "announced";
    }
  }

  return { classified, overallStatus };
}

async function fetchPageText(targetUrl) {
  const cleanUrl = sanitizeUrl(targetUrl);
  if (!cleanUrl) return "";

  try {
    const res = await axios.get(cleanUrl, {
      timeout: 12000,
      maxRedirects: 4,
      headers: {
        "User-Agent":
          "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0.0.0 Safari/537.36",
        Accept: "text/html,application/xhtml+xml,application/json;q=0.9,*/*;q=0.8",
        "Accept-Language": "en-US,en;q=0.9",
      },
    });

    const bodyText =
      typeof res.data === "string"
        ? cleanHtml(res.data)
        : cleanHtml(JSON.stringify(res.data || ""));

    if (!bodyText) return "";
    return `Source URL: ${cleanUrl}\nContent: ${bodyText.slice(0, 3500)}`;
  } catch (_) {
    return "";
  }
}

async function fetchWebContext(rawTitle, companyName, existingUrl = "") {
  const query = `${rawTitle} ${companyName || ""} 2026 2027 registration dates rounds`.trim();
  const sections = [];

  if (process.env.SERPER_API_KEY) {
    try {
      const res = await axios.post(
        "https://google.serper.dev/search",
        { q: query, num: 6 },
        {
          timeout: 15000,
          headers: {
            "X-API-KEY": String(process.env.SERPER_API_KEY).trim(),
            "Content-Type": "application/json",
          },
        }
      );
      const organic = Array.isArray(res.data?.organic) ? res.data.organic : [];
      const snippets = organic
        .slice(0, 6)
        .map((item, idx) => {
          const title = cleanHtml(item.title || "");
          const url = sanitizeUrl(item.link || "");
          const snippet = cleanHtml(item.snippet || "");
          return `[${idx + 1}] Title: ${title}\nURL: ${url}\nSnippet: ${snippet}`;
        })
        .join("\n\n");
      if (snippets) sections.push(snippets);
    } catch (err) {
      console.warn(`Serper search warning for "${rawTitle}": ${err.message}`);
    }
  }

  if (sections.length === 0 && process.env.TAVILY_API_KEY) {
    try {
      const res = await axios.post(
        "https://api.tavily.com/search",
        {
          api_key: String(process.env.TAVILY_API_KEY).trim(),
          query,
          max_results: 6,
        },
        { timeout: 15000 }
      );
      const list = Array.isArray(res.data?.results) ? res.data.results : [];
      const snippets = list
        .slice(0, 6)
        .map((item, idx) => {
          const title = cleanHtml(item.title || "");
          const url = sanitizeUrl(item.url || "");
          const snippet = cleanHtml(item.content || "");
          return `[${idx + 1}] Title: ${title}\nURL: ${url}\nSnippet: ${snippet}`;
        })
        .join("\n\n");
      if (snippets) sections.push(snippets);
    } catch (err) {
      console.warn(`Tavily search warning for "${rawTitle}": ${err.message}`);
    }
  }

  // Automatic free fallback: query Devpost public JSON API + existing known URL directly
  const urlsToTry = new Set();
  if (existingUrl) urlsToTry.add(existingUrl);
  urlsToTry.add(
    `https://devpost.com/api/hackathons?search=${encodeURIComponent(
      `${rawTitle}${companyName || ""}`.trim()
    )}`
  );

  const urlMatch = sections.join("\n").match(/URL:\s*(https?:\/\/[^\s]+)/i);
  if (urlMatch?.[1]) {
    urlsToTry.add(urlMatch[1]);
  }

  for (const u of Array.from(urlsToTry).slice(0, 2)) {
    const pageText = await fetchPageText(u);
    if (pageText) {
      sections.push(pageText);
    }
  }

  return sections.join("\n\n---\n\n").slice(0, 9000);
}

async function callGeminiStandard(prompt, apiKey) {
  const cleanKey = String(apiKey || "").trim();
  const candidates = [
    { version: "v1beta", model: "gemini-3.8-flash" },
    { version: "v1beta", model: "gemini-3.6-flash" },
    { version: "v1beta", model: "gemini-3.5-flash-lite" },
    { version: "v1beta", model: "gemini-2.5-flash" },
  ];

  const apiHost = ["https:", "", "generativelanguage.googleapis.com"].join("/");
  let lastErr = null;

  for (const { version, model } of candidates) {
    const endpoint = `${apiHost}/${version}/models/${model}:generateContent?key=${encodeURIComponent(cleanKey)}`;

    try {
      const res = await axios.post(
        endpoint,
        {
          contents: [{ parts: [{ text: prompt }] }],
          generationConfig: {
            temperature: 0.1,
            responseMimeType: "application/json",
          },
        },
        { timeout: 25000 }
      );
      return res.data?.candidates?.[0]?.content?.parts?.[0]?.text || "{}";
    } catch (err) {
      const status = err.response?.status;
      const apiMsg =
        err.response?.data?.error?.message || err.message || "Unknown error";
      lastErr = new Error(`[${model} / ${status || "ERR"}] ${apiMsg}`);

      if (status === 404 || status === 429 || status === 503) {
        continue;
      }

      throw lastErr;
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

function buildFallbackFromRow(rawTitle, companyName, webContext) {
  const organizer = companyName || rawTitle;
  const urlMatch = String(webContext || "").match(
    /(?:URL|Source URL):\s*(https?:\/\/[^\s]+)/i
  );
  const discoveredUrl = urlMatch ? sanitizeUrl(urlMatch[1]) : "";

  return {
    title: rawTitle,
    organizer,
    isOfficiallyAnnounced: false,
    officialRegistrationUrl: discoveredUrl,
    registrationStartDate: null,
    registrationEndDate: null,
    registrationOpen: false,
    possibleDateWindow: "Dates not announced yet",
    eligibility: "",
    hiringOutcome: "",
    highlights: [
      `Organized by ${organizer}`,
      discoveredUrl
        ? `Official portal: ${discoveredUrl}`
        : "Check official portal for schedule updates",
    ],
    rounds: [],
  };
}

async function verifyHiringHackathonLive(
  rawTitle,
  companyName,
  historicalRounds,
  todayIso,
  existingUrl = ""
) {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) {
    throw new Error("GEMINI_API_KEY secret is not configured.");
  }

  const webContext = await fetchWebContext(rawTitle, companyName, existingUrl);

  const prompt = [
    `Today's exact date is ${todayIso}.`,
    `Analyze the latest 2026–2027 edition of the hiring hackathon "${rawTitle}" organized by "${companyName || "Unknown Organizer"}".`,
    `Fetched Live Web & Portal Data:\n${webContext || "(No live web text fetched for this row; do NOT invent exact dates or fake deadlines.)"}`,
    `Previously Stored Cycle Rounds: ${JSON.stringify(historicalRounds)}`,
    "Strict Rules:",
    "1. Only mark isOfficiallyAnnounced = true when concrete dates or verified event details appear in the fetched live data or verified cycle data.",
    "2. If OFFICIALLY ANNOUNCED: set isOfficiallyAnnounced = true, extract exact officialRegistrationUrl, registrationStartDate (YYYY-MM-DD or null), registrationEndDate (YYYY-MM-DD or null), registrationOpen (true/false), eligibility, hiringOutcome, 2 to 4 crisp highlights, and ALL process phases/rounds in chronological order (registration, submission, shortlisting, and hackathon rounds) with ISO dates (YYYY-MM-DD) and clear student-friendly process details.",
    "3. If NOT OFFICIALLY ANNOUNCED or unverified: set isOfficiallyAnnounced = false, registrationStartDate = null, registrationEndDate = null, registrationOpen = false, keep unknown dates null, and only include stages/windows if supported by the fetched data or history.",
    '4. Output ONLY raw JSON matching: {"title":"string","organizer":"string","isOfficiallyAnnounced":true,"officialRegistrationUrl":"string or null","registrationStartDate":"YYYY-MM-DD or null","registrationEndDate":"YYYY-MM-DD or null","registrationOpen":true,"possibleDateWindow":"string","eligibility":"string","hiringOutcome":"string","highlights":["string"],"rounds":[{"name":"string","phase":"registration|submission|shortlisting|hackathon_round","startDate":"YYYY-MM-DD or null","endDate":"YYYY-MM-DD or null","details":"string"}]}',
  ].join("\n");

  try {
    const rawText = await callGeminiStandard(prompt, apiKey);
    return extractJsonObject(rawText);
  } catch (apiErr) {
    if (/404|429|503|quota|high demand|timeout/i.test(apiErr.message)) {
      console.warn(
        `Fallback used for "${rawTitle}" (${companyName || "n/a"}): ${apiErr.message}`
      );
      return buildFallbackFromRow(rawTitle, companyName, webContext);
    }
    throw apiErr;
  }
}

function resolveHiringExcelPath() {
  if (process.env.HACKATHONS_EXCEL_PATH && fs.existsSync(process.env.HACKATHONS_EXCEL_PATH)) {
    return process.env.HACKATHONS_EXCEL_PATH;
  }
  const candidates = [
    path.join(__dirname, "..", "itsnew.xlsx"),
    path.join(__dirname, "itsnew.xlsx"),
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

  const eventKeywords = ["event", "hackathon", "challenge", "competition", "name", "title"];
  const orgKeywords = ["organizer", "organisation", "organization", "company", "firm", "host", "domain"];
  let headerRowIdx = -1;
  for (let i = 0; i < Math.min(matrix.length, 5); i++) {
    const cells = matrix[i].map((c) => String(c).trim().toLowerCase()).filter(Boolean);
    if (
      cells.some((c) =>
        [...eventKeywords, ...orgKeywords].some((kw) => c === kw || c.includes(kw))
      )
    ) {
      headerRowIdx = i;
      break;
    }
  }

  const hasExplicitHeader = headerRowIdx !== -1;
  const headers = hasExplicitHeader
    ? matrix[headerRowIdx].map((h) => String(h).trim().toLowerCase())
    : ["event", "organizer"];
  const dataRows = hasExplicitHeader ? matrix.slice(headerRowIdx + 1) : matrix;

  const eventColIdx = headers.findIndex((h) =>
    eventKeywords.some((kw) => h === kw || h.includes(kw))
  );
  const orgColIdx = headers.findIndex((h) =>
    orgKeywords.some((kw) => h === kw || h.includes(kw))
  );

  const resolvedEventIdx = eventColIdx !== -1 ? eventColIdx : 0;
  const resolvedOrgIdx =
    orgColIdx !== -1 && orgColIdx !== resolvedEventIdx ? orgColIdx : 1;

  const todayIso = new Date().toISOString().slice(0, 10);
  const rowDelayMs = Number(process.env.GEMINI_ROW_DELAY_MS || 2000);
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
    const rawTitle = String(rowArr[resolvedEventIdx] ?? "").trim();
    const companyName = String(rowArr[resolvedOrgIdx] ?? "").trim();

    if (!rawTitle) continue;

    const hashId = crypto
      .createHash("sha256")
      .update(`${rawTitle.toLowerCase()}::${companyName.toLowerCase()}`)
      .digest("hex")
      .slice(0, 16);
    const docId = `hiring-${hashId}`;
    activeDocIds.add(docId);

    try {
      const existingSnap = await db.collection("hackathons").doc(docId).get();
      const existingData = existingSnap.exists ? existingSnap.data() : null;
      const existingUrl = sanitizeUrl(
        existingData?.officialRegistrationUrl ||
          existingData?.registrationUrl ||
          existingData?.siteUrl ||
          ""
      );

      if (!forceResync && existingSnap.exists) {
        const lastSynced = existingData?.lastSyncedAt?.toDate?.();
        if (lastSynced && lastSynced.toISOString().slice(0, 10) === todayIso) {
          console.log(`• Already synced today: ${rawTitle}`);
          continue;
        }
      }

      const histSnap = await db.collection("hackathon_history").doc(docId).get();
      const historicalRounds = histSnap.exists
        ? histSnap.data().rounds || []
        : [];

      console.log(`🔍 Fetching live status for: ${rawTitle} (${companyName || "Organizer"})...`);
      const extracted = await verifyHiringHackathonLive(
        rawTitle,
        companyName,
        historicalRounds,
        todayIso,
        existingUrl
      );
      const isAnnounced = Boolean(extracted.isOfficiallyAnnounced);
      const { classified: rounds, overallStatus } = classifyRounds(
        extracted.rounds,
        isAnnounced,
        todayIso
      );

      const officialUrl = sanitizeUrl(extracted.officialRegistrationUrl) || existingUrl;
      const regStart =
        isAnnounced && extracted.registrationStartDate
          ? String(extracted.registrationStartDate)
          : null;
      const regEnd =
        isAnnounced && extracted.registrationEndDate
          ? String(extracted.registrationEndDate)
          : null;

      const activeRound = rounds.find(
        (r) => r.status === "ongoing" || r.status === "upcoming"
      );
      const parsedEnd =
        isAnnounced && (activeRound?.endDate || regEnd)
          ? new Date(activeRound?.endDate || regEnd)
          : null;
      const parsedStart =
        isAnnounced && (regStart || activeRound?.startDate)
          ? new Date(regStart || activeRound?.startDate)
          : null;

      const docData = {
        title: extracted.title || rawTitle,
        organizer: extracted.organizer || companyName || rawTitle,
        category: "Hiring Hackathon",
        isHiringHackathon: true,
        announcementStatus: isAnnounced ? "announced" : "not_announced",
        overallStatus,
        registrationOpen: Boolean(extracted.registrationOpen) && isAnnounced,
        registrationStartDate: regStart,
        registrationEndDate: regEnd,
        possibleDateWindow:
          extracted.possibleDateWindow ||
          (isAnnounced ? "Officially announced" : "Expected dates not yet announced"),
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
        deadline:
          parsedEnd && !isNaN(parsedEnd.getTime())
            ? admin.firestore.Timestamp.fromDate(parsedEnd)
            : null,
        startDate:
          parsedStart && !isNaN(parsedStart.getTime())
            ? admin.firestore.Timestamp.fromDate(parsedStart)
            : null,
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
        `✔ Prepared ${docData.title} [${docData.announcementStatus}] (${rounds.length} stages)`
      );
      syncedCount++;
    } catch (rowErr) {
      console.warn(`Fallback used for "${rawTitle}": ${rowErr.message}`);
      const fallback = buildFallbackFromRow(rawTitle, companyName, "");

      batch.set(
        db.collection("hackathons").doc(docId),
        {
          title: fallback.title,
          organizer: fallback.organizer,
          category: "Hiring Hackathon",
          isHiringHackathon: true,
          announcementStatus: "not_announced",
          overallStatus: "not_announced",
          registrationOpen: false,
          registrationStartDate: null,
          registrationEndDate: null,
          possibleDateWindow: fallback.possibleDateWindow,
          eligibility: "",
          hiringOutcome: "",
          highlights: fallback.highlights,
          rounds: [],
          location: "India / Online",
          mode: "ONLINE",
          prize: "Full-Time Hiring / PPO Opportunity",
          prizeValue: 100000,
          deadline: null,
          startDate: null,
          isInternational: false,
          isRecurring: true,
          tags: ["Hiring Hackathon", "India", "Expected Soon"],
          siteUrl: fallback.officialRegistrationUrl,
          url: fallback.officialRegistrationUrl,
          registrationUrl: fallback.officialRegistrationUrl,
          link: fallback.officialRegistrationUrl,
          posterUrl: hiringPosterUrl,
          lastSyncedAt: admin.firestore.FieldValue.serverTimestamp(),
        },
        { merge: true }
      );
      syncedCount++;
    }

    if (i < dataRows.length - 1 && rowDelayMs > 0) {
      await sleep(rowDelayMs);
    }
  }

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
