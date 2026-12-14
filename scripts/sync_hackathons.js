const admin = require('firebase-admin');
const https = require('https');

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

function formatIndianNumber(num) {
  const str = Math.round(Math.abs(num)).toString();
  if (str.length <= 3) return str;
  const lastThree = str.slice(-3);
  let remaining = str.slice(0, -3);
  const parts = [];
  while (remaining.length > 2) {
    parts.unshift(remaining.slice(-2));
    remaining = remaining.slice(0, -2);
  }
  if (remaining.length > 0) parts.unshift(remaining);
  return `${parts.join(',')},${lastThree}`;
}

function convertPrizeToRupees(rawPrize, usdToInrRate = 84) {
  const str = String(rawPrize || '').trim();
  if (!str || str === '0' || str === '$0' || str === '₹0') {
    return 'Swags / TBA';
  }
  if (str.startsWith('₹') || /^rs\.?/i.test(str)) {
    return str;
  }
  if (str.includes('$') || /\busd\b/i.test(str)) {
    const cleaned = str.replace(/[^0-9.]/g, '');
    const amount = parseFloat(cleaned);
    if (!Number.isNaN(amount) && amount > 0) {
      return `₹${formatIndianNumber(amount * usdToInrRate)}`;
    }
    return 'Swags / TBA';
  }
  return `₹${str}`;
}

function isDeadlineExpired(deadlineDate, now = new Date()) {
  if (!(deadlineDate instanceof Date) || Number.isNaN(deadlineDate.getTime())) {
    return true;
  }
  return deadlineDate.getTime() <= now.getTime();
}

function fetchJson(url) {
  return new Promise((resolve, reject) => {
    https
      .get(
        url,
        {
          headers: {
            'User-Agent': 'HackFi-SyncBot/1.0',
            Accept: 'application/json',
          },
        },
        (res) => {
          if (
            res.statusCode >= 300 &&
            res.statusCode < 400 &&
            res.headers.location
          ) {
            return resolve(fetchJson(res.headers.location));
          }
          if (res.statusCode !== 200) {
            return reject(new Error(`HTTP ${res.statusCode} for ${url}`));
          }
          let body = '';
          res.on('data', (chunk) => {
            body += chunk;
          });
          res.on('end', () => {
            try {
              resolve(JSON.parse(body));
            } catch (err) {
              reject(err);
            }
          });
        }
      )
      .on('error', reject);
  });
}

function fetchText(url) {
  return new Promise((resolve, reject) => {
    https
      .get(
        url,
        {
          headers: {
            'User-Agent': 'HackFi-SyncBot/1.0',
            Accept: 'text/html,application/xhtml+xml',
          },
        },
        (res) => {
          if (
            res.statusCode >= 300 &&
            res.statusCode < 400 &&
            res.headers.location
          ) {
            return resolve(fetchText(res.headers.location));
          }
          if (res.statusCode !== 200) {
            return reject(new Error(`HTTP ${res.statusCode} for ${url}`));
          }
          let body = '';
          res.on('data', (chunk) => {
            body += chunk;
          });
          res.on('end', () => resolve(body));
        }
      )
      .on('error', reject);
  });
}

async function resolveOfficialSiteFromDevpost(devpostUrl) {
  if (!devpostUrl) return '';
  try {
    const html = await fetchText(devpostUrl);

    const visitMatch = html.match(
      /<a[^>]+href=["'](https?:\/\/[^"']+)["'][^>]*>[\s\S]{0,120}?(?:Visit\s+website|Official\s+Website|Register\s+Here|Apply\s+Now)/i
    );
    if (visitMatch && visitMatch[1]) {
      const candidate = visitMatch[1].trim();
      if (!candidate.toLowerCase().includes('devpost.com')) {
        return candidate;
      }
    }

    const linkRegex = /<a[^>]+href=["'](https?:\/\/[^"']+)["'][^>]*>/gi;
    const blockedHosts = [
      'devpost.com',
      'twitter.com',
      'x.com',
      'facebook.com',
      'instagram.com',
      'linkedin.com',
      'youtube.com',
      'discord.gg',
      'discord.com',
      't.me',
      'github.com',
      'google.com',
      'googletagmanager.com',
    ];

    let m;
    while ((m = linkRegex.exec(html)) !== null) {
      const href = m[1].trim();
      try {
        const host = new URL(href).hostname.toLowerCase();
        if (!blockedHosts.some((b) => host === b || host.endsWith(`.${b}`))) {
          return href;
        }
      } catch (_) {}
    }
  } catch (_) {}

  return devpostUrl;
}

async function fetchOpenDevpostHackathons(maxPages = 3) {
  const results = [];
  const now = new Date();

  for (let page = 1; page <= maxPages; page++) {
    const url = `https://devpost.com/api/hackathons?open_to[]=public&status[]=open&page=${page}`;
    let data;
    try {
      data = await fetchJson(url);
    } catch (err) {
      console.warn(`Devpost fetch warning on page ${page}: ${err.message}`);
      break;
    }

    const hackathons = Array.isArray(data?.hackathons) ? data.hackathons : [];
    if (hackathons.length === 0) break;

    for (const h of hackathons) {
      const endRaw = h.submission_period_dates || '';
      const parts = endRaw.split(' - ');
      const endPart = parts.length > 1 ? parts[parts.length - 1].trim() : '';
      const parsedEnd = endPart ? new Date(`${endPart} 23:59:59 UTC`) : null;

      if (!parsedEnd || isDeadlineExpired(parsedEnd, now)) {
        continue;
      }

      const startPart = parts.length > 0 ? parts[0].trim() : '';
      const parsedStart = startPart ? new Date(`${startPart} 00:00:00 UTC`) : now;

      const id = `devpost_${h.id}`;
      const title = String(h.title || '').trim();
      if (!title) continue;

      const locObj = h.displayed_location || {};
      const locationStr = String(locObj.location || 'Online').trim();
      const mode = locationStr.toLowerCase().includes('online')
        ? 'ONLINE'
        : 'OFFLINE';

      const themes = Array.isArray(h.themes)
        ? h.themes.map((t) => String(t.name || '').trim()).filter(Boolean)
        : [];

      const devpostUrl = String(h.url || '').trim();
      const explicitExternal = String(h.external_url || '').trim();
      const officialSite =
        explicitExternal && !explicitExternal.toLowerCase().includes('devpost.com')
          ? explicitExternal
          : await resolveOfficialSiteFromDevpost(devpostUrl);

      results.push({
        id,
        title,
        organizer: String(h.organization_name || 'Devpost').trim(),
        mode,
        location: locationStr,
        prize: convertPrizeToRupees(h.prize_amount),
        startDate: admin.firestore.Timestamp.fromDate(
          Number.isNaN(parsedStart.getTime()) ? now : parsedStart
        ),
        deadline: admin.firestore.Timestamp.fromDate(parsedEnd),
        siteUrl: officialSite,
        officialRegistrationUrl: officialSite,
        devpostUrl,
        posterUrl: h.thumbnail_url
          ? (String(h.thumbnail_url).startsWith('//')
              ? `https:${h.thumbnail_url}`
              : String(h.thumbnail_url))
          : '',
        tags: themes,
        isHiringHackathon: false,
        updatedAt: admin.firestore.FieldValue.serverTimestamp(),
      });
    }
  }

  return results;
}

async function deleteExpiredHackathons(db) {
  const nowTs = admin.firestore.Timestamp.now();
  const snap = await db
    .collection('hackathons')
    .where('deadline', '<=', nowTs)
    .get();

  if (snap.empty) {
    console.log('No expired hackathons to remove.');
    return 0;
  }

  let deleted = 0;
  let batch = db.batch();
  let ops = 0;

  for (const doc of snap.docs) {
    const data = doc.data() || {};
    if (data.isHiringHackathon === true && data.autoExpire !== true) {
      continue;
    }

    batch.delete(doc.ref);
    deleted++;
    ops++;

    if (ops >= 400) {
      await batch.commit();
      batch = db.batch();
      ops = 0;
    }
  }

  if (ops > 0) {
    await batch.commit();
  }

  console.log(`Deleted ${deleted} expired hackathon document(s).`);
  return deleted;
}

async function upsertHackathons(db, items) {
  const now = new Date();
  const validItems = items.filter((item) => {
    const dt = item.deadline?.toDate ? item.deadline.toDate() : new Date(item.deadline);
    return !isDeadlineExpired(dt, now);
  });

  if (validItems.length === 0) {
    console.log('No active hackathons to upsert.');
    return 0;
  }

  let written = 0;
  let batch = db.batch();
  let ops = 0;

  for (const item of validItems) {
    const { id, ...payload } = item;
    const ref = db.collection('hackathons').doc(id);
    batch.set(ref, payload, { merge: true });
    written++;
    ops++;

    if (ops >= 400) {
      await batch.commit();
      batch = db.batch();
      ops = 0;
    }
  }

  if (ops > 0) {
    await batch.commit();
  }

  console.log(`Synced ${written} active hackathon document(s).`);
  return written;
}

async function main() {
  const app = initFirebaseAdmin();
  const db = admin.firestore(app);

  // 1. Automatically remove any hackathon whose registration deadline has passed
  await deleteExpiredHackathons(db);

  // 2. Fetch fresh open hackathons and write only active ones
  const freshItems = await fetchOpenDevpostHackathons(3);
  await upsertHackathons(db, freshItems);
}

main()
  .then(() => {
    console.log('Hack.fi sync complete.');
    process.exit(0);
  })
  .catch((err) => {
    console.error('Hack.fi sync failed:', err);
    process.exit(1);
  });
