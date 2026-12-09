async function callGeminiWithFallback(prompt, apiKey) {
  const candidates = [
    { version: "v1beta", model: "gemini-2.5-flash" },
    { version: "v1beta", model: "gemini-3.5-flash" },
    { version: "v1beta", model: "gemini-3.1-flash-lite" },
  ];

  let lastErr = null;

  for (const { version, model } of candidates) {
    const endpoint = `https://generativelanguage.googleapis.com/${version}/models/${model}:generateContent?key=${apiKey}`;
    try {
      const res = await axios.post(
        endpoint,
        {
          contents: [{ parts: [{ text: prompt }] }],
          tools: [{ google_search: {} }],
          generationConfig: {
            responseMimeType: "application/json",
            temperature: 0.1,
          },
        },
        { timeout: 30000 }
      );
      return res.data?.candidates?.[0]?.content?.parts?.[0]?.text || "{}";
    } catch (err) {
      const status = err.response?.status;
      const apiMsg =
        err.response?.data?.error?.message || err.message || "Unknown error";
      lastErr = new Error(`[${model} / ${status || "ERR"}] ${apiMsg}`);

      // Only try next model on 404 / model-not-found; surface auth/quota errors immediately
      if (status !== 404) {
        throw lastErr;
      }
    }
  }

  throw lastErr || new Error("No Gemini model endpoint returned a valid response.");
}

async function verifyHiringHackathonLive(xlRow, historicalRounds, todayIso) {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) {
    throw new Error("GEMINI_API_KEY secret is not configured.");
  }

  const prompt = `
Today's date is ${todayIso}.
Check the live official website and official announcements for this hiring hackathon:
Excel Row: ${JSON.stringify(xlRow)}
Historical Cycle Rounds: ${JSON.stringify(historicalRounds)}

Rules:
1. Determine if the current or upcoming edition is OFFICIALLY ANNOUNCED on the official website.
2. If OFFICIALLY ANNOUNCED:
   - Set isOfficiallyAnnounced = true.
   - Extract exact officialRegistrationUrl, registrationOpen (true/false), eligibility, hiringOutcome, and 3 to 5 key highlights.
   - Extract all rounds with exact ISO dates (YYYY-MM-DD) and a concise description.
3. If STILL NOT ANNOUNCED:
   - Set isOfficiallyAnnounced = false.
   - Estimate possibleDateWindow (e.g., "Expected: Oct – Nov 2026 (Possible)") from historical cycle dates or prior editions.
   - Include expected stage names with null dates.

Return ONLY valid JSON:
{
  "title": "string",
  "organizer": "string",
  "isOfficiallyAnnounced": true,
  "officialRegistrationUrl": "string or null",
  "registrationOpen": true,
  "possibleDateWindow": "string",
  "eligibility": "string",
  "hiringOutcome": "string",
  "highlights": ["string"],
  "rounds": [
    {
      "name": "string",
      "startDate": "YYYY-MM-DD or null",
      "endDate": "YYYY-MM-DD or null",
      "details": "string"
    }
  ]
}
`;

  const rawText = await callGeminiWithFallback(prompt, apiKey);
  const cleaned = rawText
    .replace(/^```json\s*/i, "")
    .replace(/^```\s*/i, "")
    .replace(/\s*```$/i, "")
    .trim();
  return JSON.parse(cleaned);
}

async function syncExcelHiringHackathons() {
  const excelPath =
    process.env.HACKATHONS_EXCEL_PATH ||
    path.join(__dirname, "..", "Hiring_Hackathons_Corrected.xlsx");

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

  let headerRowIdx = 0;
  for (let i = 0; i < Math.min(matrix.length, 5); i++) {
    const nonEmptyCount = matrix[i].filter((cell) => String(cell).trim() !== "").length;
    if (nonEmptyCount >= 2) {
      headerRowIdx = i;
      break;
    }
  }

  const headers = matrix[headerRowIdx].map((h) => String(h).trim());
  const dataRows = matrix.slice(headerRowIdx + 1);
  const todayIso = new Date().toISOString().slice(0, 10);

  console.log(`==> Detected headers at row ${headerRowIdx + 1}: ${JSON.stringify(headers)}`);
  console.log(`==> Processing ${dataRows.length} rows from ${path.basename(excelPath)}...`);

  const batch = db.batch();
  let syncedCount = 0;

  for (const rowArr of dataRows) {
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

      const histSnap = await db.collection("hackathon_history").doc(docId).get();
      const historicalRounds = histSnap.exists
        ? histSnap.data().rounds || []
        : [];

      const extracted = await verifyHiringHackathonLive(
        normalizedKeys,
        historicalRounds,
        todayIso
      );
      const isAnnounced = Boolean(extracted.isOfficiallyAnnounced);
      const { classified: rounds, overallStatus } = classifyRounds(
        extracted.rounds,
        isAnnounced,
        todayIso
      );

      const officialUrl =
        extracted.officialRegistrationUrl ||
        String(
          normalizedKeys["where to register"] ||
            normalizedKeys["official site"] ||
            ""
        ).trim();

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
          String(normalizedKeys.domain || "").trim() ||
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
        posterUrl:
          "[https://images.unsplash.com/photo-1517694712202-14dd9538aa97?auto=format&fit=crop&w=800&q=80](https://images.unsplash.com/photo-1517694712202-14dd9538aa97?auto=format&fit=crop&w=800&q=80)",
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
    } catch (rowErr) {
      console.warn(`Skipping row "${rawTitle}": ${rowErr.message}`);
    }
  }

  if (syncedCount > 0) {
    await batch.commit();
  }
  console.log(`✔ Synced ${syncedCount} Excel hiring hackathons to Firestore.`);
}
