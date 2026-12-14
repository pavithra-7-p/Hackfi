const admin = require('firebase-admin');

function initFirebaseAdmin() {
  if (admin.apps.length > 0) return admin.app();

  if (process.env.FIREBASE_SERVICE_ACCOUNT) {
    const serviceAccount = JSON.parse(process.env.FIREBASE_SERVICE_ACCOUNT);
    return admin.initializeApp({
      credential: admin.credential.cert(serviceAccount),
    });
  }

  return admin.initializeApp({
    credential: admin.credential.applicationDefault(),
  });
}

const CURATED_HIRING_ITEMS = [
  {
    id: 'hiring_microsoft_applied_sciences_india_2027',
    title: 'Microsoft – Applied Sciences Intern (Job ID: 200041777)',
    organizer: 'Microsoft India',
    mode: 'OFFLINE',
    location: 'Bengaluru, Hyderabad, Noida, Pune (India)',
    prize: 'Paid Research Stipend + PPO Track',
    hiringOutcome: 'Applied Sciences Internship + Pre-Placement Offer (PPO)',
    startDate: admin.firestore.Timestamp.fromDate(new Date('2027-05-01T00:00:00Z')),
    deadline: admin.firestore.Timestamp.fromDate(new Date('2027-02-28T23:59:59Z')),
    siteUrl: 'https://jobs.careers.microsoft.com/global/en/job/200041777',
    officialRegistrationUrl: 'https://jobs.careers.microsoft.com/global/en/job/200041777',
    tags: ['Hiring Hackathon', 'Machine Learning/AI', 'NLP', 'Deep Learning', 'India'],
    isHiringHackathon: true,
    isInternational: false,
    announcementStatus: 'announced',
    isAnnounced: true,
    registrationOpen: true,
    possibleDateWindow: 'Actively Open (Job ID 200041777)',
    notes:
      'Actively open (Job ID 200041777) across Bengaluru, Hyderabad, Noida, and Pune for students with strong machine learning, NLP, or deep learning research backgrounds and at least one semester remaining.',
    rounds: [
      {
        name: 'Online Application (Job ID 200041777)',
        status: 'open',
        startDate: '23.11.2026',
        endDate: 'Rolling until filled',
        details: 'Apply on Microsoft Careers with updated resume & transcript.',
      },
      {
        name: 'Technical & ML Research Interviews',
        status: 'expected',
        startDate: 'Rolling',
        endDate: 'Rolling',
        details: 'Covers ML algorithms, statistics, NLP/deep learning projects, and coding.',
      },
    ],
  },
  {
    id: 'hiring_ge_healthcare_edison_india_2027',
    title: 'GE HealthCare – Internships & Edison Engineering',
    organizer: 'GE HealthCare',
    mode: 'OFFLINE',
    location: 'Bengaluru, India',
    prize: 'Paid Internship + EEDP Pipeline',
    hiringOutcome: 'Engineering / IT Internship + Graduate Program Track',
    startDate: admin.firestore.Timestamp.fromDate(new Date('2027-05-15T00:00:00Z')),
    deadline: admin.firestore.Timestamp.fromDate(new Date('2027-03-31T23:59:59Z')),
    siteUrl: 'https://careers.gehealthcare.com/global/en/internship',
    officialRegistrationUrl: 'https://careers.gehealthcare.com/global/en/internship',
    tags: ['Hiring Hackathon', 'Healthcare Tech', 'Software Engineering', 'India'],
    isHiringHackathon: true,
    isInternational: false,
    announcementStatus: 'announced',
    isAnnounced: true,
    registrationOpen: true,
    possibleDateWindow: 'Rolling Specialized Openings (Bengaluru)',
    notes:
      'Most Edison Engineering and IT internship roles filled during the July–September waves, while select specialized openings in Bengaluru remain active on a rolling basis.',
    rounds: [
      {
        name: 'Rolling Specialized Application',
        status: 'open',
        startDate: 'Ongoing',
        endDate: 'Rolling',
        details: 'Apply to active Bengaluru internship requisitions on GE HealthCare Careers.',
      },
    ],
  },
  {
    id: 'hiring_crp_case_study_competition_2027',
    title: 'CRP – Case Study Competition',
    organizer: 'College CRP Cells / Unstop',
    mode: 'HYBRID',
    location: 'India (Unstop)',
    prize: 'Cash Prizes + Placement / PPIs',
    hiringOutcome: 'Pre-Placement Interviews (PPIs) & Cash Awards',
    startDate: admin.firestore.Timestamp.fromDate(new Date('2027-01-25T00:00:00Z')),
    deadline: admin.firestore.Timestamp.fromDate(new Date('2027-01-18T23:59:59Z')),
    siteUrl: 'https://unstop.com/competitions',
    officialRegistrationUrl: 'https://unstop.com/competitions',
    tags: ['Hiring Hackathon', 'Case Study', 'Strategy', 'Unstop', 'India'],
    isHiringHackathon: true,
    isInternational: false,
    announcementStatus: 'expected',
    isAnnounced: false,
    registrationOpen: false,
    possibleDateWindow: 'Mid-January – February 2027',
    notes:
      'Typically hosted by college Corporate Relations & Placement (CRP) cells or B-school fests on Unstop; expect registration deadlines in mid-January and final rounds in January–February 2027.',
    rounds: [
      {
        name: 'Registration & Case Deck Submission',
        status: 'expected',
        startDate: 'Jan 2027',
        endDate: 'Mid-Jan 2027',
        details: 'Hosted via Unstop by participating college CRP cells.',
      },
      {
        name: 'Final Jury Presentation',
        status: 'expected',
        startDate: 'Jan 2027',
        endDate: 'Feb 2027',
        details: 'Final round evaluation in January–February 2027.',
      },
    ],
  },
  {
    id: 'hiring_proofpoint_summer_2027',
    title: 'Proofpoint – Summer 2027 Internships',
    organizer: 'Proofpoint',
    mode: 'OFFLINE',
    location: 'US & EMEA (Sunnyvale, London, Toronto)',
    prize: 'Paid 12-Week Global Internship',
    hiringOutcome: 'Summer 2027 Cybersecurity / AI Engineering Internship',
    startDate: admin.firestore.Timestamp.fromDate(new Date('2027-06-01T00:00:00Z')),
    deadline: admin.firestore.Timestamp.fromDate(new Date('2027-02-15T23:59:59Z')),
    siteUrl: 'https://www.proofpoint.com/us/careers/internships',
    officialRegistrationUrl: 'https://www.proofpoint.com/us/careers/internships',
    tags: ['Hiring Hackathon', 'Cybersecurity', 'AI Engineering', 'Global'],
    isHiringHackathon: true,
    isInternational: true,
    announcementStatus: 'announced',
    isAnnounced: true,
    registrationOpen: true,
    possibleDateWindow: 'Opened Dec 2026 • Summer 2027 Cohort',
    notes:
      'Separate enterprise cybersecurity company (unrelated to HRT); most Summer 2027 student internships are based in the US and EMEA (Sunnyvale, London, Toronto), so verify location eligibility before applying.',
    rounds: [
      {
        name: 'Online Application',
        status: 'open',
        startDate: 'Dec 2026',
        endDate: 'Rolling',
        details: '12-week full-time Summer 2027 roles in US and EMEA.',
      },
    ],
  },
  {
    id: 'hiring_hudson_river_trading_summer_2027',
    title: 'Hudson River Trading (HRT) – Summer 2027 SWE & Algo Dev',
    organizer: 'Hudson River Trading',
    mode: 'OFFLINE',
    location: 'NYC, Chicago, Austin, London, Singapore (No India Office)',
    prize: 'Global Quant Stipend + Housing',
    hiringOutcome: 'Summer 2027 SWE / Algorithm Developer Internship (2028 Grads)',
    startDate: admin.firestore.Timestamp.fromDate(new Date('2027-06-01T00:00:00Z')),
    deadline: admin.firestore.Timestamp.fromDate(new Date('2027-02-28T23:59:59Z')),
    siteUrl: 'https://www.hudsonrivertrading.com/careers/',
    officialRegistrationUrl: 'https://www.hudsonrivertrading.com/careers/',
    tags: ['Hiring Hackathon', 'Quant', 'C++', 'Python', 'Algorithms', 'Global'],
    isHiringHackathon: true,
    isInternational: true,
    announcementStatus: 'announced',
    isAnnounced: true,
    registrationOpen: true,
    possibleDateWindow: 'Summer 2027 (Target: 2028 Graduates)',
    notes:
      'Quantitative trading firm separate from Proofpoint; Summer 2027 SWE and Algo Developer internships target 2028 graduates with intense C++/Python coding and probability/math assessments (no India office; roles are in NYC, Chicago, Austin, London, and Singapore).',
    rounds: [
      {
        name: 'Timed C++/Python & Probability OA',
        status: 'open',
        startDate: 'Open Now',
        endDate: 'Rolling',
        details: 'Algorithmic coding and probability/math assessment.',
      },
      {
        name: 'Technical & Final Interviews',
        status: 'expected',
        startDate: 'Rolling',
        endDate: 'Rolling',
        details: 'Systems/C++ and quantitative problem-solving interviews.',
      },
    ],
  },
];

async function pruneStaleHiringDocs(db, activeIds) {
  const snap = await db
    .collection('hackathons')
    .where('isHiringHackathon', '==', true)
    .get();

  let deleted = 0;
  let batch = db.batch();
  let ops = 0;

  for (const doc of snap.docs) {
    if (!activeIds.has(doc.id)) {
      batch.delete(doc.ref);
      deleted++;
      ops++;
      if (ops >= 400) {
        await batch.commit();
        batch = db.batch();
        ops = 0;
      }
    }
  }

  if (ops > 0) {
    await batch.commit();
  }

  console.log(`Pruned ${deleted} stale/duplicate hiring hackathon document(s).`);
}

async function seedHiringHackathons() {
  const app = initFirebaseAdmin();
  const db = admin.firestore(app);

  // 1. Remove all old/duplicate/closed hiring documents not in CURATED_HIRING_ITEMS
  const activeIds = new Set(CURATED_HIRING_ITEMS.map((item) => item.id));
  await pruneStaleHiringDocs(db, activeIds);

  // 2. Upsert the verified hiring records
  const batch = db.batch();
  for (const item of CURATED_HIRING_ITEMS) {
    const { id, ...payload } = item;
    const ref = db.collection('hackathons').doc(id);
    batch.set(
      ref,
      {
        ...payload,
        updatedAt: admin.firestore.FieldValue.serverTimestamp(),
      },
      { merge: true }
    );
  }

  await batch.commit();
  console.log(`Seeded ${CURATED_HIRING_ITEMS.length} verified hiring/internship records into Firestore.`);
}

seedHiringHackathons()
  .then(() => process.exit(0))
  .catch((err) => {
    console.error('Error seeding hiring hackathons:', err);
    process.exit(1);
  });
