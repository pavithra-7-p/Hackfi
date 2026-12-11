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
    } else if (
      classified.length > 0 &&
      classified.every((r) => r.status === "completed")
    ) {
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

async function fetchLiveContext(rawTitle, companyName, existingUrl = "") {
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

  const urlsToTry = new Set();
  if (existingUrl) urlsToTry.add(existingUrl);
  const urlMatch = sections.join("\n").match(/URL:\s*(https?:\/\/[^\s]+)/i);
  if (urlMatch?.[1]) urlsToTry.add(urlMatch[1]);

  for (const u of Array.from(urlsToTry).slice(0, 2)) {
    const pageText = await fetchPageText(u);
    if (pageText) sections.push(pageText);
  }

  return sections.join("\n\n---\n\n").slice(0, 9000);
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

async function callClaude(prompt, apiKey) {
  const model = process.env.ANTHROPIC_MODEL || "claude-sonnet-4-20250514";
  const res = await axios.post(
    "[https://api.anthropic.com/v1/messages](https://api.anthropic.com/v1/messages)",
    {
      model,
      max_tokens: 1500,
      temperature: 0.1,
      messages: [{ role: "user", content: prompt }],
    },
    {
      timeout: 30000,
      headers: {
        "x-api-key": String(apiKey).trim(),
        "anthropic-version": "2023-06-01",
        "content-type": "application/json",
      },
    }
  );

  const blocks = Array.isArray(res.data?.content) ? res.data.content : [];
  return blocks
    .filter((b) => b && b.type === "text")
    .map((b) => b.text)
    .join("\n");
}

async function callGemini(prompt, apiKey) {
  const cleanKey = String(apiKey || "").trim();
  const candidates = [
    "gemini-3.8-flash",
    "gemini-3.6-flash",
    "gemini-3.5-flash-lite",
    "gemini-2.5-flash",
  ];
  const apiHost = ["https:", "", "generativelanguage.googleapis.com"].join("/");
  let lastErr = null;

  for (const model of candidates) {
    const endpoint = `${apiHost}/v1beta/models/${model}:generateContent?key=${encodeURIComponent(
      cleanKey
    )}`;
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
      const msg = err.response?.data?.error?.message || err.message;
      lastErr = new Error(`[${model} / ${status || "ERR"}] ${msg}`);
      if (status === 404 || status === 429 || status === 503) continue;
      throw lastErr;
    }
  }
  throw lastErr || new Error("Gemini model fallback exhausted");
}

function buildUnconfirmedFallback(rawTitle, companyName, webContext, existingUrl = "") {
  const urlMatch = String(webContext || "").match(
    /(?:URL|Source URL):\s*(https?:\/\/[^\s]+)/i
  );
  const discoveredUrl = sanitizeUrl(urlMatch?.[1]) || sanitizeUrl(existingUrl);

  return {
    title: rawTitle,
    organizer: companyName || rawTitle,
    isOfficiallyAnnounced: false,
    officialRegistrationUrl: discoveredUrl,
    registrationStartDate: null,
    registrationEndDate: null,
    registrationOpen: false,
    possibleDateWindow: "Dates not announced yet",
    eligibility: "",
    hiringOutcome: "",
    highlights: [
      `Organized by ${companyName || rawTitle}`,
      discoveredUrl
        ? `Official portal: ${discoveredUrl}`
        : "Check official portal for schedule updates",
    ],
    rounds: [],
  };
}

async function analyzeHiringHackathon(
  rawTitle,
  companyName,
  historicalRounds,
  todayIso,
  existingUrl = ""
) {
  const webContext = await fetchLiveContext(rawTitle, companyName, existingUrl);
  const claudeKey = process.env.ANTHROPIC_API_KEY;
  const geminiKey = process.env.GEMINI_API_KEY;

  if (!claudeKey && !geminiKey) {
    return buildUnconfirmedFallback(rawTitle, companyName, webContext, existingUrl);
  }

  const prompt = [
    `Today's exact date is ${todayIso}.`,
    `Analyze the latest 2026–2027 edition of the hiring hackathon "${rawTitle}" organized by "${companyName || "Unknown Organizer"}".`,
    `Fetched Live Web & Portal Data:\n${webContext || "(No external search/page text fetched for this row.)"}`,
    `Stored Round History: ${JSON.stringify(historicalRounds)}`,
    "Strict Rules:",
    "1. Only mark isOfficiallyAnnounced = true when concrete dates or official schedule facts appear in the fetched live data or stored round history.",
    "2. Never fabricate or invent dates, deadlines, or +30 day fallbacks. Leave unknown dates as null.",
    "3. When dates or rounds are known, include each round/stage with name, phase (registration|submission|shortlisting|hackathon_round), startDate (YYYY-MM-DD or null), endDate (YYYY-MM-DD or null), and clear student-friendly details explaining what happens in that round.",
    '4. Output ONLY raw JSON: {"title":"string","organizer":"string","isOfficiallyAnnounced":false,"officialRegistrationUrl":"string or null","registrationStartDate":"YYYY-MM-DD or null","registrationEndDate":"YYYY-MM-DD or null","registrationOpen":false,"possibleDateWindow":"string","eligibility":"string","hiringOutcome":"string","highlights":["string"],"rounds":[{"name":"string","phase":"registration|submission|shortlisting|hackathon_round","startDate":"YYYY-MM-DD or null","endDate":"YYYY-MM-DD or null","details":"string"}]}',
  ].join("\n");

  try {
    const rawText = claudeKey
      ? await callClaude(prompt, claudeKey)
      : await callGemini(prompt, geminiKey);
    return extractJsonObject(rawText);
  } catch (err) {
    console.warn(`LLM fallback for "${rawTitle}": ${err.message}`);
    return buildUnconfirmedFallback(rawTitle, companyName, webContext, existingUrl);
  }
}

function resolveHiringExcelPath() {
  if (
    process.env.HACKATHONS_EXCEL_PATH &&
    fs.existsSync(process.env.HACKATHONS_EXCEL_PATH)
  ) {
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

async function runHiringOnlySync() {
  const excelPath = resolveHiringExcelPath();
  if (!fs.existsSync(excelPath)) {
    throw new Error(`Excel file not found at ${excelPath}`);
  }

  const workbook = XLSX.readFile(excelPath);
  const firstSheet = workbook.Sheets[workbook.SheetNames[0]];
  const matrix = XLSX.utils.sheet_to_json(firstSheet, { header: 1, defval: "" });
  if (!matrix.length) {
    throw new Error("Excel sheet is empty.");
  }

  const eventKeywords = [
    "event",
    "hackathon",
    "challenge",
    "competition",
    "name",
    "title",
  ];
  const orgKeywords = [
    "organizer",
    "organisation",
    "organization",
    "company",
    "firm",
    "host",
    "domain",
  ];

  let headerRowIdx = -1;
  for (let i = 0; i < Math.min(matrix.length, 5); i++) {
    const cells = matrix[i]
      .map((c) => String(c).trim().toLowerCase())
      .filter(Boolean);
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
  const rowDelayMs = Number(process.env.ROW_DELAY_MS || 1500);
  const hiringPosterUrl =
    ["https:", "", "images.unsplash.com", "photo-1517694712202-14dd9538aa97"].join(
      "/"
    ) + "?auto=format&fit=crop&w=800&q=80";

  console.log(
    `==> Standalone Hiring Sync starting (${path.basename(excelPath)}, ${dataRows.length} rows)...`
  );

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

    const existingSnap = await db.collection("hackathons").doc(docId).get();
    const existingData = existingSnap.exists ? existingSnap.data() : null;
    const existingUrl = sanitizeUrl(
      existingData?.officialRegistrationUrl ||
        existingData?.registrationUrl ||
        existingData?.siteUrl ||
        ""
    );

    const histSnap = await db.collection("hackathon_history").doc(docId).get();
    const historicalRounds = histSnap.exists ? histSnap.data().rounds || [] : [];

    const extracted = await analyzeHiringHackathon(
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

    const officialUrl =
      sanitizeUrl(extracted.officialRegistrationUrl) || existingUrl;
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
        (isAnnounced ? "Officially announced" : "Dates not announced yet"),
      eligibility: extracted.eligibility || "",
      hiringOutcome: extracted.hiringOutcome || "",
      highlights: Array.isArray(extracted.highlights) ? extracted.highlights : [],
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

    syncedCount++;
    if (i < dataRows.length - 1 && rowDelayMs > 0) {
      await sleep(rowDelayMs);
    }
  }

  if (activeDocIds.size > 0) {
    const existingHiringSnap = await db
      .collection("hackathons")
      .where("isHiringHackathon", "==", true)
      .get();
    existingHiringSnap.forEach((doc) => {
      if (doc.id.startsWith("hiring-") && !activeDocIds.has(doc.id)) {
        batch.delete(doc.ref);
      }
    });
  }

  if (syncedCount > 0) {
    await batch.commit();
  }
  console.log(`✔ Standalone Hiring Sync finished: ${syncedCount} items updated.`);
}

runHiringOnlySync().catch((err) => {
  console.error("Hiring sync failed:", err.message);
  process.exit(1);
});
