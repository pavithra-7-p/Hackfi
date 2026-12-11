const crypto = require("crypto");
const admin = require("firebase-admin");

const serviceAccount = JSON.parse(process.env.FIREBASE_SERVICE_ACCOUNT);

if (!admin.apps.length) {
  admin.initializeApp({
    credential: admin.credential.cert(serviceAccount),
  });
}

const db = admin.firestore();

// Verified Hiring Hackathons, Internships & Challenges (Updated Dec 11, 2026)
const CURATED_HIRING_HACKATHONS = [
  // =========================================================================
  // 1. ANNOUNCED & RUNNING NOW
  // =========================================================================
  {
    title: "TCS CodeVita Season 14",
    organizer: "TCS",
    announcementStatus: "announced",
    overallStatus: "ongoing",
    registrationOpen: false,
    registrationStartDate: null,
    registrationEndDate: null,
    possibleDateWindow: "Round 1: 11–12 Dec 2026 | Round 2: TBA (Unconfirmed: 8–9 Jan 2027) | Finale: 4 Mar 2027",
    eligibility: "UG/PG Science & Engineering Students (2027–2030 Batches)",
    hiringOutcome: "Full-Time Hiring / Ninja, Digital & Prime Roles",
    highlights: [
      "Round 1 running on 11–12 December 2026",
      "Round 2 not officially confirmed yet (university careers page lists 8–9 Jan 2027)",
      "Grand Finale listed for 4 March 2027",
    ],
    rounds: [
      {
        stageNumber: 1,
        name: "Round 1 (Pre-Qualifier)",
        phase: "hackathon_round",
        startDate: "2026-12-11",
        endDate: "2026-12-12",
        details: "Online global competitive coding round (C, C++, Java, Python).",
        status: "ongoing",
      },
      {
        stageNumber: 2,
        name: "Round 2 (Qualifier)",
        phase: "hackathon_round",
        startDate: null,
        endDate: null,
        details: "Yet to be officially announced (unconfirmed tentative window: 8–9 Jan 2027).",
        status: "expected",
      },
      {
        stageNumber: 3,
        name: "Grand Finale",
        phase: "hackathon_round",
        startDate: "2027-03-04",
        endDate: "2027-03-04",
        details: "Listed finale date (subject to official Round 2 confirmation).",
        status: "upcoming",
      },
    ],
    tags: ["Hiring Hackathon", "India", "Ongoing", "Competitive Coding"],
    officialRegistrationUrl: "https://codevita.tcsapps.com/",
  },
  {
    title: "HCL Tech Amplified (Season 2: Cybersecurity)",
    organizer: "HCLTech",
    announcementStatus: "announced",
    overallStatus: "ongoing",
    registrationOpen: false,
    registrationStartDate: null,
    registrationEndDate: "2026-11-30",
    possibleDateWindow: "CTF: 18 Dec 2026 | Project: 26 Dec–31 Jan 2027 | Finale: 5–28 Feb 2027",
    eligibility: "Engineering & Cybersecurity Students (Season 1 AI/ML has ended)",
    hiringOutcome: "Full-Time Hiring / Cybersecurity Roles",
    highlights: [
      "Registration closed 30 Nov; Aptitude test held 4 Dec (results out 8 Dec)",
      "Upcoming CTF Assessment on 18 December 2026",
      "Project stage (26 Dec–31 Jan) followed by Final Hackathon (5–28 Feb 2027)",
    ],
    rounds: [
      {
        stageNumber: 1,
        name: "Registration",
        phase: "registration",
        startDate: null,
        endDate: "2026-11-30",
        details: "Registration closed on 30 November 2026.",
        status: "completed",
      },
      {
        stageNumber: 2,
        name: "Aptitude Test & Results",
        phase: "shortlisting",
        startDate: "2026-12-04",
        endDate: "2026-12-08",
        details: "Aptitude test conducted on 4 Dec; shortlist results released 8 Dec 2026.",
        status: "completed",
      },
      {
        stageNumber: 3,
        name: "CTF Assessment",
        phase: "hackathon_round",
        startDate: "2026-12-18",
        endDate: "2026-12-18",
        details: "Capture The Flag cybersecurity assessment.",
        status: "upcoming",
      },
      {
        stageNumber: 4,
        name: "Project Stage",
        phase: "submission",
        startDate: "2026-12-26",
        endDate: "2027-01-31",
        details: "Hands-on cybersecurity project build and submission phase.",
        status: "upcoming",
      },
      {
        stageNumber: 5,
        name: "Final Hackathon",
        phase: "hackathon_round",
        startDate: "2027-02-05",
        endDate: "2027-02-28",
        details: "Final evaluation and hackathon stage.",
        status: "upcoming",
      },
    ],
    tags: ["Hiring Hackathon", "India", "Cybersecurity", "Ongoing"],
    officialRegistrationUrl: "",
  },
  {
    title: "Google Research Intern (Student Researcher, 2027)",
    organizer: "Google",
    announcementStatus: "announced",
    overallStatus: "ongoing",
    registrationOpen: false,
    registrationStartDate: null,
    registrationEndDate: "2026-12-04",
    possibleDateWindow: "Posted deadline: 4 Dec 2026 (Applications reviewed on a rolling basis)",
    eligibility: "Students pursuing degree in CS / related research areas (Remote in India)",
    hiringOutcome: "Google Research Internship (Remote - India)",
    highlights: [
      "Role is remote in India",
      "Posted application deadline was 4 December 2026",
      "Applications are reviewed on a rolling basis",
    ],
    rounds: [
      {
        stageNumber: 1,
        name: "Application & Rolling Review",
        phase: "registration",
        startDate: null,
        endDate: "2026-12-04",
        details: "Posted deadline 4 Dec 2026; rolling review in progress.",
        status: "ongoing",
      },
    ],
    tags: ["Internship", "India", "Remote", "Research"],
    officialRegistrationUrl: "https://www.google.com/about/careers/applications/",
  },

  // =========================================================================
  // 2. ANNOUNCED, BUT CLOSED OR FINISHED (2026 CYCLE)
  // =========================================================================
  {
    title: "Google SDE Intern (Summer 2027)",
    organizer: "Google",
    announcementStatus: "announced",
    overallStatus: "completed",
    registrationOpen: false,
    registrationStartDate: null,
    registrationEndDate: "2026-06-28",
    possibleDateWindow: "Closed (Applications closed 28 June 2026)",
    eligibility: "Summer 2027 Graduating Students",
    hiringOutcome: "Software Engineering Internship (Summer 2027)",
    highlights: [
      "Application window closed on 28 June 2026",
      "Check Google Careers for next seasonal cycle",
    ],
    rounds: [
      {
        stageNumber: 1,
        name: "Application Window",
        phase: "registration",
        startDate: null,
        endDate: "2026-06-28",
        details: "Applications closed before 28 June 2026.",
        status: "completed",
      },
    ],
    tags: ["Internship", "India", "Closed"],
    officialRegistrationUrl: "https://www.google.com/about/careers/applications/",
  },
  {
    title: "Flipkart GRiD 8.0",
    organizer: "Flipkart",
    announcementStatus: "announced",
    overallStatus: "completed",
    registrationOpen: false,
    registrationStartDate: "2026-06-19",
    registrationEndDate: "2026-07-07",
    possibleDateWindow: "Closed (Registration ran 19 June – 7 July 2026)",
    eligibility: "Engineering Students across India",
    hiringOutcome: "Flipkart SDE / Tech Hiring & PPO Opportunity",
    highlights: [
      "Flipkart GRiD 8.0 registration ran 19 June – 7 July 2026 (closed)",
      "Related tracks: Gridlock Hackathon 2.0 finale was 3 July 2026; WiRED X ran 20 July – 2 Aug 2026",
    ],
    rounds: [
      {
        stageNumber: 1,
        name: "GRiD 8.0 Registration",
        phase: "registration",
        startDate: "2026-06-19",
        endDate: "2026-07-07",
        details: "Registration closed on 7 July 2026.",
        status: "completed",
      },
    ],
    tags: ["Hiring Hackathon", "India", "Closed"],
    officialRegistrationUrl: "",
  },
  {
    title: "Tata Imagination Challenge 2026",
    organizer: "Tata Group",
    announcementStatus: "announced",
    overallStatus: "completed",
    registrationOpen: false,
    registrationStartDate: null,
    registrationEndDate: "2026-09-13",
    possibleDateWindow: "Finished (Registration ended 13 Sep; Finale held 17–19 Nov 2026)",
    eligibility: "College Students in India (Tata Global Internships is for students outside India)",
    hiringOutcome: "PPI / Management & Leadership Opportunity",
    highlights: [
      "Registration closed 13 September 2026",
      "Grand Finale concluded on 17–19 November 2026",
    ],
    rounds: [
      {
        stageNumber: 1,
        name: "Registration",
        phase: "registration",
        startDate: null,
        endDate: "2026-09-13",
        details: "Registration closed on 13 September 2026.",
        status: "completed",
      },
      {
        stageNumber: 2,
        name: "Grand Finale",
        phase: "hackathon_round",
        startDate: "2026-11-17",
        endDate: "2026-11-19",
        details: "Finale concluded on 17–19 November 2026.",
        status: "completed",
      },
    ],
    tags: ["Hiring Challenge", "India", "Closed"],
    officialRegistrationUrl: "",
  },

  // =========================================================================
  // 3. OPEN JOB / INTERNSHIP POSTINGS (NOT HACKATHONS)
  // =========================================================================
  {
    title: "Microsoft Applied Sciences Intern (India)",
    organizer: "Microsoft",
    announcementStatus: "announced",
    overallStatus: "ongoing",
    registrationOpen: true,
    registrationStartDate: null,
    registrationEndDate: null,
    possibleDateWindow: "Open Role (Fully on-site across multiple India locations; deadline not listed)",
    eligibility: "Students in CS / AI / Applied Sciences (On-site India)",
    hiringOutcome: "Applied Sciences Internship (Full-Time On-Site)",
    highlights: [
      "Direct internship posting (not a hackathon)",
      "Fully on-site across multiple locations in India",
      "No fixed closing deadline listed on posting",
    ],
    rounds: [],
    location: "India (On-Site)",
    mode: "OFFLINE",
    tags: ["Internship", "India", "Direct Posting"],
    officialRegistrationUrl: "https://careers.microsoft.com/",
  },
  {
    title: "GE HealthCare Intern (2027 Batch)",
    organizer: "GE HealthCare",
    announcementStatus: "announced",
    overallStatus: "ongoing",
    registrationOpen: true,
    registrationStartDate: "2026-11-16",
    registrationEndDate: null,
    possibleDateWindow: "Open Role (Updated 16 Nov 2026; Bengaluru; no fixed deadline posted)",
    eligibility: "2027 Batch (CSE, AI/ML)",
    hiringOutcome: "Software / AI-ML Internship (Bengaluru)",
    highlights: [
      "Direct internship posting for 2027 batch (CSE, AI/ML)",
      "Location: Bengaluru (updated 16 November 2026)",
      "No closing deadline specified",
    ],
    rounds: [],
    location: "Bengaluru, India",
    mode: "OFFLINE",
    tags: ["Internship", "India", "Direct Posting"],
    officialRegistrationUrl: "",
  },
  {
    title: "Wells Fargo Technology Program Intern (2027)",
    organizer: "Wells Fargo",
    announcementStatus: "announced",
    overallStatus: "ongoing",
    registrationOpen: true,
    registrationStartDate: "2026-07-07",
    registrationEndDate: null,
    possibleDateWindow: "Direct Internship Posting (Bengaluru & Hyderabad; no Wells Fargo hackathon)",
    eligibility: "2027 Graduating Tech Students",
    hiringOutcome: "2027 Technology Program Internship (Bengaluru / Hyderabad)",
    highlights: [
      "Direct internship role posted 7 July 2026 (no Wells Fargo hackathon)",
      "Locations: Bengaluru and Hyderabad",
    ],
    rounds: [],
    location: "Bengaluru / Hyderabad, India",
    mode: "OFFLINE",
    tags: ["Internship", "India", "Direct Posting"],
    officialRegistrationUrl: "",
  },
  {
    title: "GE Vernova Digital Technology Development Program (India 2027)",
    organizer: "GE Vernova",
    announcementStatus: "announced",
    overallStatus: "ongoing",
    registrationOpen: true,
    registrationStartDate: null,
    registrationEndDate: null,
    possibleDateWindow: "Direct Graduate Program Posting (India 2027; no hackathon)",
    eligibility: "2027 Graduating Engineering Students",
    hiringOutcome: "Digital Technology Development Program (Full-Time)",
    highlights: [
      "Direct rotational graduate program posting for India 2027",
      "No separate GE Vernova hackathon active",
    ],
    rounds: [],
    tags: ["Full-Time Program", "India", "Direct Posting"],
    officialRegistrationUrl: "",
  },
  {
    title: "Google Forward Deployed Engineer (FDE - Experienced Role)",
    organizer: "Google",
    announcementStatus: "announced",
    overallStatus: "ongoing",
    registrationOpen: true,
    registrationStartDate: null,
    registrationEndDate: null,
    possibleDateWindow: "Experienced Role (Requires 8+ years experience; not a student program)",
    eligibility: "Experienced Professionals (8+ Years Experience)",
    hiringOutcome: "Full-Time FDE Role (Mumbai, Pune & other cities)",
    highlights: [
      "Requires 8 years of experience — not a student/fresher program",
      "Locations include Mumbai, Pune, and other Indian cities",
    ],
    rounds: [],
    location: "Mumbai / Pune, India",
    mode: "OFFLINE",
    tags: ["Experienced Role", "India", "Not Student"],
    officialRegistrationUrl: "https://www.google.com/about/careers/applications/",
  },

  // =========================================================================
  // 4. NO ACTIVE INDIA HIRING HACKATHON FOUND
  // =========================================================================
  {
    title: "Amazon HackOn / Winter Hack",
    organizer: "Amazon",
    announcementStatus: "not_announced",
    overallStatus: "not_announced",
    registrationOpen: false,
    possibleDateWindow: "No active India hiring hackathon (HackOn 6.0 ran in June 2026)",
    hiringOutcome: "Full-Time SDE / Internship Opportunity",
    highlights: [
      "HackOn with Amazon 6.0 already ran in June 2026",
      "AWS WinterHack (18 Dec 2026) is an in-person San Francisco event, not an India hiring hackathon",
    ],
    rounds: [],
    tags: ["Hiring Hackathon", "India", "Expected Soon"],
    officialRegistrationUrl: "",
  },
  {
    title: "Siemens Hiring Challenge",
    organizer: "Siemens",
    announcementStatus: "not_announced",
    overallStatus: "not_announced",
    registrationOpen: false,
    possibleDateWindow: "No India hiring hackathon announced (only global Immersive Design Challenge)",
    hiringOutcome: "Hiring / Tech Opportunity",
    highlights: [
      "No India hiring hackathon found right now",
      "Only Siemens' global Immersive Design Challenge is listed",
    ],
    rounds: [],
    tags: ["Hiring Hackathon", "India", "Expected Soon"],
    officialRegistrationUrl: "",
  },
  {
    title: "Renault Hiring Challenge",
    organizer: "Renault",
    announcementStatus: "not_announced",
    overallStatus: "not_announced",
    registrationOpen: false,
    possibleDateWindow: "No 2026 hackathon or challenge announced yet",
    hiringOutcome: "Hiring / Engineering Opportunity",
    rounds: [],
    tags: ["Hiring Hackathon", "India", "Expected Soon"],
    officialRegistrationUrl: "",
  },
  {
    title: "Thermax Hiring Challenge",
    organizer: "Thermax",
    announcementStatus: "not_announced",
    overallStatus: "not_announced",
    registrationOpen: false,
    possibleDateWindow: "No 2026 hackathon or challenge announced yet",
    hiringOutcome: "Hiring / Engineering Opportunity",
    rounds: [],
    tags: ["Hiring Hackathon", "India", "Expected Soon"],
    officialRegistrationUrl: "",
  },
  {
    title: "BMW TechWorks Challenge",
    organizer: "BMW TechWorks",
    announcementStatus: "not_announced",
    overallStatus: "not_announced",
    registrationOpen: false,
    possibleDateWindow: "No 2026 hackathon or challenge announced yet",
    hiringOutcome: "Tech / Hiring Opportunity",
    rounds: [],
    tags: ["Hiring Hackathon", "India", "Expected Soon"],
    officialRegistrationUrl: "",
  },
  {
    title: "Proofpoint (HRT)",
    organizer: "Proofpoint",
    announcementStatus: "not_announced",
    overallStatus: "not_announced",
    registrationOpen: false,
    possibleDateWindow: "No 2026 hackathon announced yet",
    hiringOutcome: "Hiring / Internship Opportunity",
    rounds: [],
    tags: ["Hiring Hackathon", "India", "Expected Soon"],
    officialRegistrationUrl: "",
  },
  {
    title: "IPL Competition",
    organizer: "IPL / Challenge Partner",
    announcementStatus: "not_announced",
    overallStatus: "not_announced",
    registrationOpen: false,
    possibleDateWindow: "No 2026 hackathon or challenge announced yet",
    hiringOutcome: "Competition / Challenge Opportunity",
    rounds: [],
    tags: ["Hiring Hackathon", "India", "Expected Soon"],
    officialRegistrationUrl: "",
  },
  {
    title: "GRP Case Study",
    organizer: "GRP",
    announcementStatus: "not_announced",
    overallStatus: "not_announced",
    registrationOpen: false,
    possibleDateWindow: "Dates not announced yet",
    hiringOutcome: "Case Study / Hiring Opportunity",
    rounds: [],
    tags: ["Hiring Hackathon", "India", "Expected Soon"],
    officialRegistrationUrl: "",
  },
];

function sanitizeUrl(rawUrl) {
  if (!rawUrl) return "";
  const s = String(rawUrl).trim();
  return /^https?:\/\//i.test(s) ? s : "";
}

function toTimestampOrNull(isoDateStr) {
  if (!isoDateStr || typeof isoDateStr !== "string") return null;
  const dt = new Date(isoDateStr.trim());
  return isNaN(dt.getTime()) ? null : admin.firestore.Timestamp.fromDate(dt);
}

async function syncCuratedHiringHackathons() {
  const hiringPosterUrl =
    ["https:", "", "images.unsplash.com", "photo-1517694712202-14dd9538aa97"].join("/") +
    "?auto=format&fit=crop&w=800&q=80";

  const batch = db.batch();
  const activeDocIds = new Set();

  for (const item of CURATED_HIRING_HACKATHONS) {
    const rawTitle = String(item.title || "").trim();
    const companyName = String(item.organizer || "").trim();
    if (!rawTitle) continue;

    const hashId = crypto
      .createHash("sha256")
      .update(`${rawTitle.toLowerCase()}::${companyName.toLowerCase()}`)
      .digest("hex")
      .slice(0, 16);
    const docId = `hiring-${hashId}`;
    activeDocIds.add(docId);

    const isAnnounced = item.announcementStatus === "announced";
    const rounds = Array.isArray(item.rounds) ? item.rounds : [];
    const portalUrl = sanitizeUrl(item.officialRegistrationUrl);

    const activeRound = rounds.find(
      (r) => r.status === "ongoing" || r.status === "upcoming"
    );

    const docData = {
      title: rawTitle,
      organizer: companyName || rawTitle,
      category: "Hiring Hackathon",
      isHiringHackathon: true,
      announcementStatus: isAnnounced ? "announced" : "not_announced",
      overallStatus:
        item.overallStatus || (isAnnounced ? "announced" : "not_announced"),
      registrationOpen: Boolean(item.registrationOpen) && isAnnounced,
      registrationStartDate: isAnnounced ? item.registrationStartDate || null : null,
      registrationEndDate: isAnnounced ? item.registrationEndDate || null : null,
      possibleDateWindow: item.possibleDateWindow || "Dates not announced yet",
      eligibility: item.eligibility || "",
      hiringOutcome: item.hiringOutcome || "Full-Time Hiring / Internship Opportunity",
      highlights:
        Array.isArray(item.highlights) && item.highlights.length > 0
          ? item.highlights
          : [`Organized by ${companyName || rawTitle}`],
      rounds,
      location: item.location || "India / Online",
      mode: item.mode || "ONLINE",
      prize: item.hiringOutcome || "Full-Time Hiring / Internship Opportunity",
      prizeValue: 100000,
      deadline: toTimestampOrNull(activeRound?.endDate || item.registrationEndDate),
      startDate: toTimestampOrNull(item.registrationStartDate || activeRound?.startDate),
      isInternational: false,
      isRecurring: true,
      tags: Array.isArray(item.tags)
        ? item.tags
        : [
            "Hiring Hackathon",
            "India",
            isAnnounced ? "Officially Announced" : "Expected Soon",
          ],
      siteUrl: portalUrl,
      url: portalUrl,
      registrationUrl: portalUrl,
      link: portalUrl,
      posterUrl: hiringPosterUrl,
      lastSyncedAt: admin.firestore.FieldValue.serverTimestamp(),
    };

    batch.set(db.collection("hackathons").doc(docId), docData, { merge: true });
  }

  const existingHiringSnap = await db
    .collection("hackathons")
    .where("isHiringHackathon", "==", true)
    .get();

  existingHiringSnap.forEach((doc) => {
    if (doc.id.startsWith("hiring-") && !activeDocIds.has(doc.id)) {
      batch.delete(doc.ref);
    }
  });

  await batch.commit();
  console.log(`✔ Synced ${activeDocIds.size} curated hiring hackathons to Firestore.`);
}

syncCuratedHiringHackathons().catch((err) => {
  console.error("Curated hiring sync failed:", err.message);
  process.exit(1);
});
