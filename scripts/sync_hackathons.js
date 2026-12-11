const admin = require("firebase-admin");

const serviceAccount = JSON.parse(process.env.FIREBASE_SERVICE_ACCOUNT);

if (!admin.apps.length) {
  admin.initializeApp({
    credential: admin.credential.cert(serviceAccount),
  });
}

const db = admin.firestore();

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
    console.log("✔ All global & TN/India sync tasks complete!");
  } catch (err) {
    console.error("Sync error:", err.message);
    process.exit(1);
  }
}

runAutoSync();
