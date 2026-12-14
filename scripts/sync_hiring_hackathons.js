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
    id: 'hiring_tcs_codevita_season_14',
    title: 'TCS CodeVita Season 14',
    organizer: 'TCS',
    mode: 'ONLINE',
    location: 'Global / India (Online)',
    prize: 'Global Cash Prizes + Ninja, Digital & Prime Roles',
    hiringOutcome: 'Full-Time Hiring / Ninja, Digital & Prime Roles',
    startDate: admin.firestore.Timestamp.fromDate(new Date('2026-12-11T00:00:00Z')),
    deadline: admin.firestore.Timestamp.fromDate(new Date('2027-03-04T23:59:59Z')),
    siteUrl: 'https://codevita.tcsapps.com/',
    officialRegistrationUrl: 'https://codevita.tcsapps.com/',
    tags: ['Hiring Hackathon', 'Competitive Coding', 'C++', 'Java', 'Python', 'India'],
    isHiringHackathon: true,
    isInternational: false,
    announcementStatus: 'announced',
    isAnnounced: true,
    registrationOpen: true,
    possibleDateWindow: 'Season 14 Active • Grand Finale Mar 2027',
    notes: 'Global competitive coding contest leading to TCS Ninja, Digital, and Prime offers.',
    rounds: [
      {
        name: 'Round 1 (Pre-Qualifier)',
        status: 'completed',
        startDate: '2026-12-11',
        endDate: '2026-12-12',
        details: 'Online global competitive coding round (C, C++, Java, Python).',
      },
      {
        name: 'Round 2 (Qualifier)',
        status: 'expected',
        startDate: '08.01.2027',
        endDate: '09.01.2027',
        details: 'Tentative qualifier window ahead of the Grand Finale.',
      },
      {
        name: 'Grand Finale',
        status: 'upcoming',
        startDate: '2027-03-04',
        endDate: '2027-03-04',
        details: 'Listed finale date (subject to official Round 2 confirmation).',
      },
    ],
  },
  {
    id: 'hiring_hcl_tech_amplified_s2',
    title: 'HCL Tech Amplified (Season 2: Cybersecurity)',
    organizer: 'HCLTech',
    mode: 'ONLINE',
    location: 'India (Online)',
    prize: 'Full-Time Cybersecurity Roles + Cash Awards',
    hiringOutcome: 'Full-Time Hiring / Cybersecurity Roles',
    startDate: admin.firestore.Timestamp.fromDate(new Date('2026-12-18T00:00:00Z')),
    deadline: admin.firestore.Timestamp.fromDate(new Date('2027-02-28T23:59:59Z')),
    siteUrl: 'https://www.hcltech.com/careers',
    officialRegistrationUrl: 'https://www.hcltech.com/careers',
    tags: ['Hiring Hackathon', 'Cybersecurity', 'CTF', 'India'],
    isHiringHackathon: true,
    isInternational: false,
    announcementStatus: 'announced',
    isAnnounced: true,
    registrationOpen: false,
    possibleDateWindow: 'CTF & Hackathon Rounds Dec 2026 – Feb 2027',
    notes: 'Cybersecurity hiring challenge with CTF assessment, project build stage, and final hackathon.',
    rounds: [
      {
        name: 'Registration',
        status: 'completed',
        startDate: '2026-11-01',
        endDate: '2026-11-30',
        details: 'Registration closed on 30 November 2026.',
      },
      {
        name: 'Aptitude Test & Results',
        status: 'completed',
        startDate: '2026-12-04',
        endDate: '2026-12-08',
        details: 'Aptitude test conducted on 4 Dec; shortlist results released 8 Dec 2026.',
      },
      {
        name: 'CTF Assessment',
        status: 'upcoming',
        startDate: '2026-12-18',
        endDate: '2026-12-18',
        details: 'Capture The Flag cybersecurity assessment.',
      },
      {
        name: 'Project Stage',
        status: 'upcoming',
        startDate: '2026-12-26',
        endDate: '2027-01-31',
        details: 'Hands-on cybersecurity project build and submission phase.',
      },
      {
        name: 'Final Hackathon',
        status: 'upcoming',
        startDate: '2027-02-05',
        endDate: '2027-02-28',
        details: 'Final evaluation and hackathon stage.',
      },
    ],
  },
  {
    id: 'hiring_google_research_intern_2027',
    title: 'Google Research Intern (Student Researcher, 2027)',
    organizer: 'Google',
    mode: 'ONLINE',
    location: 'Remote / Bengaluru / Hyderabad (India)',
    prize: 'Paid Research Internship',
    hiringOutcome: 'Google Research Internship (India)',
    startDate: admin.firestore.Timestamp.fromDate(new Date('2027-05-01T00:00:00Z')),
    deadline: admin.firestore.Timestamp.fromDate(new Date('2026-12-04T23:59:59Z')),
    siteUrl: 'https://www.google.com/about/careers/applications/',
    officialRegistrationUrl: 'https://www.google.com/about/careers/applications/',
    tags: ['Hiring Hackathon', 'Research', 'AI/ML', 'India'],
    isHiringHackathon: true,
    isInternational: false,
    announcementStatus: 'announced',
    isAnnounced: true,
    registrationOpen: false,
    possibleDateWindow: 'Rolling Review in Progress',
    notes: 'Posted deadline 4 Dec 2026; rolling application review in progress.',
    rounds: [
      {
        name: 'Application & Rolling Review',
        status: 'completed',
        startDate: '2026-10-15',
        endDate: '2026-12-04',
        details: 'Posted deadline 4 Dec 2026; rolling review in progress.',
      },
    ],
  },
  {
    id: 'hiring_google_fde_experienced_india',
    title: 'Google Forward Deployed Engineer (FDE - Experienced Role)',
    organizer: 'Google',
    mode: 'OFFLINE',
    location: 'Mumbai, Pune & other cities (India)',
    prize: 'Full-Time Compensation',
    hiringOutcome: 'Full-Time FDE Role (Mumbai, Pune & other cities)',
    startDate: admin.firestore.Timestamp.fromDate(new Date('2027-02-01T00:00:00Z')),
    deadline: admin.firestore.Timestamp.fromDate(new Date('2027-03-31T23:59:59Z')),
    siteUrl: 'https://www.google.com/about/careers/applications/',
    officialRegistrationUrl: 'https://www.google.com/about/careers/applications/',
    tags: ['Hiring Hackathon', 'Full-Time', 'Cloud/AI', 'India'],
    isHiringHackathon: true,
    isInternational: false,
    announcementStatus: 'announced',
    isAnnounced: true,
    registrationOpen: true,
    possibleDateWindow: 'Rolling Applications Open',
    notes: 'Full-time Forward Deployed Engineer openings across Mumbai, Pune, and other Indian hubs.',
    rounds: [
      {
        name: 'Rolling Application & Interviews',
        status: 'open',
        startDate: 'Open Now',
        endDate: 'Rolling',
        details: 'Apply via Google Careers portal.',
      },
    ],
  },
  {
    id: 'hiring_google_sde_intern_summer_2027',
    title: 'Google SDE Intern (Summer 2027)',
    organizer: 'Google',
    mode: 'ONLINE',
    location: 'Bengaluru / Hyderabad (India)',
    prize: 'Paid Summer Internship + PPO Track',
    hiringOutcome: 'Software Engineering Internship (Summer 2027)',
    startDate: admin.firestore.Timestamp.fromDate(new Date('2027-05-10T00:00:00Z')),
    deadline: admin.firestore.Timestamp.fromDate(new Date('2026-06-28T23:59:59Z')),
    siteUrl: 'https://www.google.com/about/careers/applications/',
    officialRegistrationUrl: 'https://www.google.com/about/careers/applications/',
    tags: ['Hiring Hackathon', 'SDE', 'Algorithms', 'India'],
    isHiringHackathon: true,
    isInternational: false,
    announcementStatus: 'announced',
    isAnnounced: true,
    registrationOpen: false,
    possibleDateWindow: 'Cohort Closed (June 2026)',
    notes: 'Summer 2027 India SWE internship window closed on 28 June 2026.',
    rounds: [
      {
        name: 'Application Window',
        status: 'completed',
        startDate: '2026-05-15',
        endDate: '2026-06-28',
        details: 'Applications closed before 28 June 2026.',
      },
    ],
  },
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
    id: 'hiring_ge_vernova_dtdp_india_2027',
    title: 'GE Vernova Digital Technology Development Program (India 2027)',
    organizer: 'GE Vernova',
    mode: 'ONLINE',
    location: 'Bengaluru / Hyderabad (India)',
    prize: 'Full-Time Rotational Tech Program',
    hiringOutcome: 'Digital Technology Development Program (Full-Time)',
    startDate: admin.firestore.Timestamp.fromDate(new Date('2027-07-01T00:00:00Z')),
    deadline: admin.firestore.Timestamp.fromDate(new Date('2027-02-28T23:59:59Z')),
    siteUrl: 'https://careers.gevernova.com/',
    officialRegistrationUrl: 'https://careers.gevernova.com/',
    tags: ['Hiring Hackathon', 'Clean Energy Tech', 'Graduate Program', 'India'],
    isHiringHackathon: true,
    isInternational: false,
    announcementStatus: 'announced',
    isAnnounced: true,
    registrationOpen: true,
    possibleDateWindow: '2027 Graduate Cohort Applications Open',
    notes: 'Rotational full-time digital technology leadership program for 2027 engineering graduates.',
    rounds: [
      {
        name: 'Portal Application & Technical Screen',
        status: 'open',
        startDate: 'Open Now',
        endDate: 'Rolling',
        details: 'Apply on GE Vernova Careers for 2027 DTDP India.',
      },
    ],
  },
  {
    id: 'hiring_wells_fargo_tech_intern_2027',
    title: 'Wells Fargo Technology Program Intern (2027)',
    organizer: 'Wells Fargo',
    mode: 'OFFLINE',
    location: 'Bengaluru / Hyderabad (India)',
    prize: 'Paid Summer Internship + PPO Track',
    hiringOutcome: '2027 Technology Program Internship (Bengaluru / Hyderabad)',
    startDate: admin.firestore.Timestamp.fromDate(new Date('2027-05-15T00:00:00Z')),
    deadline: admin.firestore.Timestamp.fromDate(new Date('2027-01-31T23:59:59Z')),
    siteUrl: 'https://www.wellsfargojobs.com/',
    officialRegistrationUrl: 'https://www.wellsfargojobs.com/',
    tags: ['Hiring Hackathon', 'FinTech', 'Software Engineering', 'India'],
    isHiringHackathon: true,
    isInternational: false,
    announcementStatus: 'announced',
    isAnnounced: true,
    registrationOpen: true,
    possibleDateWindow: 'Campus & Rolling Hiring (Bengaluru / Hyderabad)',
    notes: 'Summer 2027 Technology Program Internship across Bengaluru and Hyderabad hubs.',
    rounds: [
      {
        name: 'Online Assessment & Technical Interviews',
        status: 'open',
        startDate: '2026-07-07',
        endDate: 'Rolling',
        details: 'Coding, data structures, and behavioral interviews.',
      },
    ],
  },
  {
    id: 'hiring_flipkart_grid_8',
    title: 'Flipkart GRiD 8.0',
    organizer: 'Flipkart',
    mode: 'ONLINE',
    location: 'India (Unstop)',
    prize: '₹3,00,000+ Prizes + SDE Intern / Full-Time PPOs',
    hiringOutcome: 'Flipkart SDE / Tech Hiring & PPO Opportunity',
    startDate: admin.firestore.Timestamp.fromDate(new Date('2026-06-19T00:00:00Z')),
    deadline: admin.firestore.Timestamp.fromDate(new Date('2026-07-07T23:59:59Z')),
    siteUrl: 'https://unstop.com/',
    officialRegistrationUrl: 'https://unstop.com/',
    tags: ['Hiring Hackathon', 'E-Commerce Tech', 'SDE', 'Unstop', 'India'],
    isHiringHackathon: true,
    isInternational: false,
    announcementStatus: 'announced',
    isAnnounced: true,
    registrationOpen: false,
    possibleDateWindow: '2026 Edition Completed',
    notes: 'Flagship engineering campus challenge by Flipkart; 2026 registration closed on 7 July 2026.',
    rounds: [
      {
        name: 'GRiD 8.0 Registration',
        status: 'completed',
        startDate: '2026-06-19',
        endDate: '2026-07-07',
        details: 'Registration closed on 7 July 2026.',
      },
    ],
  },
  {
    id: 'hiring_tata_imagination_challenge_2026',
    title: 'Tata Imagination Challenge 2026',
    organizer: 'Tata Group',
    mode: 'ONLINE',
    location: 'India',
    prize: '₹2,00,000 Cash + TAS PPIs',
    hiringOutcome: 'PPI / Management & Leadership Opportunity',
    startDate: admin.firestore.Timestamp.fromDate(new Date('2026-09-13T00:00:00Z')),
    deadline: admin.firestore.Timestamp.fromDate(new Date('2026-09-13T23:59:59Z')),
    siteUrl: 'https://www.tata.com/',
    officialRegistrationUrl: 'https://www.tata.com/',
    tags: ['Hiring Hackathon', 'Innovation', 'Leadership', 'India'],
    isHiringHackathon: true,
    isInternational: false,
    announcementStatus: 'announced',
    isAnnounced: true,
    registrationOpen: false,
    possibleDateWindow: '2026 Edition Concluded (Nov 2026)',
    notes: 'Annual pan-India idea competition by Tata Group; 2026 finale concluded in November 2026.',
    rounds: [
      {
        name: 'Registration',
        status: 'completed',
        startDate: '2026-08-01',
        endDate: '2026-09-13',
        details: 'Registration closed on 13 September 2026.',
      },
      {
        name: 'Grand Finale',
        status: 'completed',
        startDate: '2026-11-17',
        endDate: '2026-11-19',
        details: 'Finale concluded on 17–19 November 2026.',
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
    id: 'hiring_amazon_hackon_winter_hack',
    title: 'Amazon HackOn / Winter Hack',
    organizer: 'Amazon',
    mode: 'ONLINE',
    location: 'India (Online)',
    prize: 'Cash Prizes + SDE Internship / Full-Time Interviews',
    hiringOutcome: 'Full-Time SDE / Internship Opportunity',
    startDate: admin.firestore.Timestamp.fromDate(new Date('2027-05-01T00:00:00Z')),
    deadline: admin.firestore.Timestamp.fromDate(new Date('2027-04-30T23:59:59Z')),
    siteUrl: 'https://www.amazon.jobs/',
    officialRegistrationUrl: 'https://www.amazon.jobs/',
    tags: ['Hiring Hackathon', 'SDE', 'DSA', 'Cloud', 'India'],
    isHiringHackathon: true,
    isInternational: false,
    announcementStatus: 'expected',
    isAnnounced: false,
    registrationOpen: false,
    possibleDateWindow: 'No active India hiring hackathon (HackOn 6.0 ran in June 2026)',
    notes: 'Expected next cycle in Summer 2027; typical flow includes coding assessment, prototype build, and interviews.',
    rounds: [],
  },
  {
    id: 'hiring_bmw_techworks_challenge',
    title: 'BMW TechWorks Challenge',
    organizer: 'BMW TechWorks',
    mode: 'ONLINE',
    location: 'India (Online)',
    prize: 'Tech Hiring & Internship Opportunities',
    hiringOutcome: 'Tech / Hiring Opportunity',
    startDate: admin.firestore.Timestamp.fromDate(new Date('2027-03-15T00:00:00Z')),
    deadline: admin.firestore.Timestamp.fromDate(new Date('2027-03-01T23:59:59Z')),
    siteUrl: 'https://www.bmwgroup.jobs/',
    officialRegistrationUrl: 'https://www.bmwgroup.jobs/',
    tags: ['Hiring Hackathon', 'Automotive Tech', 'Software', 'India'],
    isHiringHackathon: true,
    isInternational: false,
    announcementStatus: 'expected',
    isAnnounced: false,
    registrationOpen: false,
    possibleDateWindow: 'No 2026 hackathon or challenge announced yet',
    notes: 'Watch for upcoming 2027 automotive software engineering challenges.',
    rounds: [],
  },
  {
    id: 'hiring_grp_case_study',
    title: 'GRP Case Study',
    organizer: 'GRP',
    mode: 'ONLINE',
    location: 'India (Online)',
    prize: 'Cash Awards + PPIs',
    hiringOutcome: 'Case Study / Hiring Opportunity',
    startDate: admin.firestore.Timestamp.fromDate(new Date('2027-02-15T00:00:00Z')),
    deadline: admin.firestore.Timestamp.fromDate(new Date('2027-02-01T23:59:59Z')),
    siteUrl: 'https://unstop.com/competitions',
    officialRegistrationUrl: 'https://unstop.com/competitions',
    tags: ['Hiring Hackathon', 'Case Study', 'Analytics', 'India'],
    isHiringHackathon: true,
    isInternational: false,
    announcementStatus: 'expected',
    isAnnounced: false,
    registrationOpen: false,
    possibleDateWindow: 'Dates not announced yet',
    notes: 'Expected case study challenge with deck submission and shortlist interviews.',
    rounds: [],
  },
  {
    id: 'hiring_ipl_competition',
    title: 'IPL Competition',
    organizer: 'IPL / Challenge Partner',
    mode: 'ONLINE',
    location: 'India (Online)',
    prize: 'Challenge Awards + Hiring Opportunities',
    hiringOutcome: 'Competition / Challenge Opportunity',
    startDate: admin.firestore.Timestamp.fromDate(new Date('2027-03-20T00:00:00Z')),
    deadline: admin.firestore.Timestamp.fromDate(new Date('2027-03-10T23:59:59Z')),
    siteUrl: 'https://unstop.com/competitions',
    officialRegistrationUrl: 'https://unstop.com/competitions',
    tags: ['Hiring Hackathon', 'Data Science', 'Analytics', 'India'],
    isHiringHackathon: true,
    isInternational: false,
    announcementStatus: 'expected',
    isAnnounced: false,
    registrationOpen: false,
    possibleDateWindow: 'No 2026 hackathon or challenge announced yet',
    notes: 'Expected sports analytics / product challenge ahead of the 2027 season.',
    rounds: [],
  },
  {
    id: 'hiring_renault_hiring_challenge',
    title: 'Renault Hiring Challenge',
    organizer: 'Renault',
    mode: 'ONLINE',
    location: 'India (Online)',
    prize: 'Full-Time Engineering Roles',
    hiringOutcome: 'Hiring / Engineering Opportunity',
    startDate: admin.firestore.Timestamp.fromDate(new Date('2027-03-01T00:00:00Z')),
    deadline: admin.firestore.Timestamp.fromDate(new Date('2027-02-20T23:59:59Z')),
    siteUrl: 'https://www.renaultgroup.com/en/careers/',
    officialRegistrationUrl: 'https://www.renaultgroup.com/en/careers/',
    tags: ['Hiring Hackathon', 'Engineering', 'Mobility', 'India'],
    isHiringHackathon: true,
    isInternational: false,
    announcementStatus: 'expected',
    isAnnounced: false,
    registrationOpen: false,
    possibleDateWindow: 'No 2026 hackathon announced yet',
    notes: 'Engineering recruitment challenge for mobility and embedded/software roles.',
    rounds: [],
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

  // 1. Remove any stale/duplicate docs not in the 19-item list
  const activeIds = new Set(CURATED_HIRING_ITEMS.map((item) => item.id));
  await pruneStaleHiringDocs(db, activeIds);

  // 2. Upsert all 19 verified hiring records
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
