const admin = require("firebase-admin");
const axios = require("axios");

// Initialize Firebase Admin using the GitHub secret
const serviceAccount = JSON.parse(process.env.FIREBASE_SERVICE_ACCOUNT);

admin.initializeApp({
  credential: admin.credential.cert(serviceAccount),
});

const db = admin.firestore();

// Helper to strip all HTML tags from Devpost's prize strings
function cleanHtml(text) {
  if (!text) return "";
  return text.replace(/<[^>]*>/g, "").replace(/\s+/g, " ").trim();
}

// Extract city / state / venue for offline events across India & global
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

  // Clean prize text from HTML
  let cleanPrize = cleanHtml(raw.prize_amount || raw.prize);
  if (!cleanPrize) {
    cleanPrize = "Cash Prizes & Merit Certificates";
  }

  // Ensure absolute HTTPS URL
  let targetUrl = raw.url || raw.siteUrl || "https://devpost.com/hackathons";
  if (targetUrl && !targetUrl.startsWith("http")) {
    targetUrl = `https://${targetUrl}`;
  }

  // Parse deadline safely
  let deadlineDate = raw.submission_period_dates || raw.deadline;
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

  // Append place to organizer on offline events so both Student & Mentor UIs show it automatically
  const organizerWithPlace =
    mode === "OFFLINE" &&
    locationLabel &&
    !baseOrganizer.toLowerCase().includes(locationLabel.split(",")[0].toLowerCase())
      ? `${baseOrganizer} (${locationLabel})`
      : baseOrganizer;

  return {
    docId,
    data: {
      title: title,
      organizer: organizerWithPlace,
      location: locationLabel,
      mode: mode,
      prize: cleanPrize,
      prizeValue: parseInt(cleanPrize.replace(/[^0-9]/g, "")) || 50000,
      deadline: admin.firestore.Timestamp.fromDate(parsedDeadline),
      startDate: admin.firestore.Timestamp.fromDate(new Date()),
      isInternational: Boolean(raw.is_international ?? true),
      isRecurring: false,
      tags:
        raw.themes?.map((t) => t.name) ||
        raw.tags || ["Coding", "AI/ML", "Innovation"],
      // Populate all common field variations so Flutter finds the link regardless of field name
      siteUrl: targetUrl,
      url: targetUrl,
      registrationUrl: targetUrl,
      link: targetUrl,
      posterUrl:
        raw.thumbnail_url ||
        raw.posterUrl ||
        "https://images.unsplash.com/photo-1504384308090-c894fdcc538d?auto=format&fit=crop&w=800&q=80",
      lastSyncedAt: admin.firestore.FieldValue.serverTimestamp(),
    },
  };
}

// Additive Tamil Nadu & India sync — leaves existing global records untouched
async function syncTamilNaduAndIndiaAdditive() {
  const queries = ["india", "tamil nadu", "chennai", "coimbatore"];
  const seen = new Set();
  const batch = db.batch();
  let added = 0;

  for (const q of queries) {
    try {
      const response = await axios.get(
        `https://devpost.com/api/hackathons?search=${encodeURIComponent(q)}&status[]=upcoming&status[]=open`,
        { headers: { "User-Agent": "Mozilla/5.0" } }
      );
      const list = response.data?.hackathons || [];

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
    const response = await axios.get(
      "https://devpost.com/api/hackathons?challenge_type[]=online&status[]=upcoming&status[]=open",
      { headers: { "User-Agent": "Mozilla/5.0" } }
    );

    const hackathonsList = response.data?.hackathons || [];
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
    } else {
      console.log("No new global hackathons found in today's scrape.");
    }

    await syncTamilNaduAndIndiaAdditive();
    console.log("✔ All sync tasks complete. Firestore is fully updated!");
  } catch (err) {
    console.error("Sync error:", err.message);
    process.exit(1);
  }
}

runAutoSync();
