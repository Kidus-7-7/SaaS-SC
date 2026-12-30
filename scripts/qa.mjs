#!/usr/bin/env node
/**
 * QA bot for the Addis Balebet site.
 *
 * It opens the running site and checks the main pages, login, the private
 * pages and the main API rules. It writes qa-report.md and exits 1 when a
 * check fails.
 *
 * Use:
 *   npm run qa                          # test http://localhost:3000
 *   QA_BASE_URL=https://site npm run qa # test the public site
 *   npm run qa -- --full                # also run the TypeScript check
 *   npm run qa -- --write               # also create and delete one test listing
 */

import { writeFileSync } from 'node:fs';
import { execSync } from 'node:child_process';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const BASE = (process.env.QA_BASE_URL || process.env.NEXT_PUBLIC_APP_URL || 'http://localhost:3000').replace(/\/$/, '');
const FULL = process.argv.includes('--full');
const WRITE = process.argv.includes('--write');

const USERS = {
  buyer: { email: 'buyer@addisbalebet.com', password: 'buyer123' },
  agent: { email: 'sara@addisbalebet.com', password: 'agent123' },
  admin: { email: 'admin@addisbalebet.com', password: 'admin123' },
};

const results = [];
let group = 'General';

function setGroup(name) {
  group = name;
}

async function check(name, fn) {
  const started = Date.now();
  try {
    const detail = await fn();
    results.push({ group, name, ok: true, detail: detail || '', ms: Date.now() - started });
  } catch (error) {
    results.push({ group, name, ok: false, detail: error?.message || String(error), ms: Date.now() - started });
  }
}

function expect(condition, message) {
  if (!condition) throw new Error(message);
}

/** Small fetch wrapper that keeps the cookies of one visitor. */
async function visit(url, options = {}) {
  const { jar, ...rest } = options;
  const headers = { ...(rest.headers || {}) };
  if (jar && jar.cookie) headers.cookie = jar.cookie;

  const response = await fetch(url.startsWith('http') ? url : BASE + url, {
    redirect: 'manual',
    ...rest,
    headers,
  });

  if (jar) {
    const set = typeof response.headers.getSetCookie === 'function'
      ? response.headers.getSetCookie()
      : [response.headers.get('set-cookie')].filter(Boolean);
    for (const raw of set) {
      const pair = raw.split(';')[0];
      const [key, value] = pair.split('=');
      if (key === 'ab_session' && value) jar.cookie = `ab_session=${value}`;
    }
  }

  const text = await response.text();
  let json = null;
  try {
    json = JSON.parse(text);
  } catch {
    /* not JSON */
  }
  return { status: response.status, location: response.headers.get('location') || '', text, json };
}

function jsonPost(payload, jar) {
  return { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(payload), jar };
}

function pageIsHealthy(result, label) {
  expect(result.status === 200, `${label} returned ${result.status}`);
  expect(!/Application error|Internal Server Error|Unhandled Runtime Error/i.test(result.text), `${label} shows an error page`);
}

async function login(who) {
  const jar = {};
  const res = await visit('/api/auth/login', jsonPost(USERS[who], jar));
  expect(res.status === 200, `login for ${who} returned ${res.status}`);
  expect(jar.cookie, `login for ${who} set no session cookie`);
  return jar;
}

async function main() {
  console.log(`QA bot: checking ${BASE}\n`);

  // --- Pages that need no login -------------------------------------------
  setGroup('Public pages');
  const publicPages = [
    '/', '/properties/list/buy', '/properties/list/rent', '/agents', '/market',
    '/community', '/about', '/contact', '/advertise', '/partners', '/pricing',
    '/login', '/signup',
  ];
  for (const page of publicPages) {
    await check(`Page ${page}`, async () => {
      pageIsHealthy(await visit(page), page);
      return 'loaded';
    });
  }

  await check('Market page shows area prices', async () => {
    const res = await visit('/market');
    pageIsHealthy(res, '/market');
    expect(/Market trends/.test(res.text), 'no market heading');
    expect(/Prices by area/.test(res.text), 'no area table');
    expect(/Average price per m²/.test(res.text), 'no price per square metre');
    return 'market numbers are on the page';
  });

  await check('Sign up refuses a wrong phone number', async () => {
    const res = await visit('/api/auth/signup', jsonPost({
      email: 'phone-check@example.com', password: 'phone12345', full_name: 'Phone Check', phone: '12345',
    }));
    expect(res.status === 400, `returned ${res.status}`);
    expect(/mobile number/i.test(res.text), 'the message does not mention the phone number');
    return '400 with a clear message';
  });

  await check('Sign up needs a phone number', async () => {
    const res = await visit('/api/auth/signup', jsonPost({
      email: 'phone-check@example.com', password: 'phone12345', full_name: 'Phone Check',
    }));
    expect(res.status === 400, `returned ${res.status}`);
    expect(/mobile number/i.test(res.text), 'the message does not mention the phone number');
    return '400 as expected';
  });

  await check('A phone number cannot make a second account', async () => {
    const res = await visit('/api/auth/signup', jsonPost({
      email: 'phone-check-second@example.com', password: 'phone12345', full_name: 'Phone Check', phone: '+251922345678',
    }));
    expect(res.status === 409, `returned ${res.status}`);
    expect(/already used/i.test(res.text), 'the message does not say the number is taken');
    return '409 as expected';
  });

  await check('A phone code does not open an unknown number', async () => {
    const res = await visit('/api/auth/verify-phone', jsonPost({ phone: '+251900000000', code: '123456' }));
    expect(res.status === 404, `returned ${res.status}`);
    expect(/No account uses this number/.test(res.text), 'the message is not clear');
    return '404 as expected';
  });

  await check('RS sign up needs the eligibility certificate', async () => {
    const form = new FormData();
    form.set('email', 'rs-check@example.com');
    form.set('password', 'phone12345');
    form.set('full_name', 'RS Check');
    form.set('phone', '0911777888');
    form.set('role', 'rs');
    form.set('agency', 'RS Check PLC');
    form.set('website', 'https://www.rscheck.example.com');
    form.set('bio', 'We sell apartments in Addis Ababa for the QA bot.');
    form.set('license_number', 'LIC-QA');
    form.set('certificate_no', 'CERT-QA');
    form.set('certificate_issuer', 'QA office');
    form.set('total_sites', '3');
    form.set('active_sites', '1');
    form.set('completed_sales', '5');
    form.set('developing_sites', '1');
    const res = await visit('/api/auth/signup', { method: 'POST', body: form });
    expect(res.status === 400, `returned ${res.status}`);
    expect(/certificate/i.test(res.text), 'the message does not mention the certificate');
    return '400 with a clear message';
  });

  await check('RS sign up refuses a wrong website address', async () => {
    const form = new FormData();
    form.set('email', 'rs-site-check@example.com');
    form.set('password', 'phone12345');
    form.set('full_name', 'RS Site Check');
    form.set('phone', '0911777889');
    form.set('role', 'rs');
    form.set('agency', 'RS Site Check PLC');
    form.set('website', 'not a website');
    form.set('bio', 'We sell apartments in Addis Ababa for the QA bot.');
    form.set('license_number', 'LIC-QA');
    form.set('certificate_no', 'CERT-QA');
    form.set('certificate_issuer', 'QA office');
    form.set('total_sites', '3');
    form.set('active_sites', '1');
    form.set('completed_sales', '5');
    form.set('developing_sites', '1');
    const res = await visit('/api/auth/signup', { method: 'POST', body: form });
    expect(res.status === 400, `returned ${res.status}`);
    expect(/website/i.test(res.text), 'the message does not mention the website');
    return '400 with a clear message';
  });

  await check('Old link /buy goes to the buy list', async () => {
    const res = await visit('/buy');
    expect([301, 302, 307, 308].includes(res.status), `returned ${res.status}`);
    expect(res.location.includes('/properties/list/buy'), `went to ${res.location}`);
    return res.location;
  });

  // --- Real data on the pages ---------------------------------------------
  setGroup('Listings and detail pages');
  let firstProperty = null;
  await check('Listing API returns listings', async () => {
    const res = await visit('/api/properties');
    expect(res.status === 200, `returned ${res.status}`);
    expect(Array.isArray(res.json?.properties), 'no properties array');
    expect(res.json.properties.length > 0, 'the list is empty');
    firstProperty = res.json.properties[0];
    expect(firstProperty.id, 'a listing has no id');
    expect(firstProperty.title, 'a listing has no title');
    return `${res.json.properties.length} listings`;
  });

  await check('Listing detail page opens', async () => {
    expect(firstProperty, 'no listing to open');
    const res = await visit(`/properties/${firstProperty.id}`);
    pageIsHealthy(res, 'listing detail');
    return firstProperty.title;
  });

  await check('Property page shows the area guide for its sub city', async () => {
    const list = await visit('/api/properties?sub_city=Bole');
    const inBole = list.json?.properties ?? [];
    expect(inBole.length > 0, 'no Bole listing');
    const page = await visit(`/properties/${inBole[0].id}`);
    pageIsHealthy(page, 'Bole listing');
    expect(/Living in\s*(?:<!-- -->)?Bole/.test(page.text), 'no area heading for Bole');
    expect(/Numbers from our listings/.test(page.text), 'no numbers from our listings');
    expect(/average per m²/.test(page.text), 'no price per square metre');
    expect(/About \d+ km from Bole International Airport/.test(page.text), 'no airport distance');
    // The count in the guide must match the live list for that area.
    const shown = Number((page.text.match(/come from (\d+) listing/) || [])[1]);
    expect(shown === inBole.length, `guide says ${shown} listings but the area has ${inBole.length}`);
    return `${inBole[0].title}, guide count ${shown}`;
  });

  await check('Area guide works for a second area', async () => {
    const list = await visit('/api/properties?sub_city=Nifas%20Silk-Lafto');
    const inArea = list.json?.properties ?? [];
    expect(inArea.length > 0, 'no Nifas Silk-Lafto listing');
    const page = await visit(`/properties/${inArea[0].id}`);
    pageIsHealthy(page, 'Nifas Silk-Lafto listing');
    expect(/Living in\s*(?:<!-- -->)?Nifas Silk-Lafto/.test(page.text), 'the area heading is wrong');
    expect(/Good for:/.test(page.text), 'no "good for" line');
    return inArea[0].title;
  });

  await check('Video tour loads only after a press', async () => {
    const all = await visit('/api/properties');
    const withTour = (all.json?.properties ?? []).find((p) => p.tour_url);
    expect(withTour, 'no listing with a video tour');
    const page = await visit(`/properties/${withTour.id}`);
    pageIsHealthy(page, 'listing with a tour');
    expect(/Play the video tour/.test(page.text), 'no play button on the page');
    expect(!/<iframe/i.test(page.text), 'the video player is already in the page');
    return `${withTour.title}: button shown, no player yet`;
  });

  await check('Search filter works', async () => {
    const res = await visit('/api/properties?q=zzzz-no-such-listing');
    expect(res.status === 200, `returned ${res.status}`);
    expect(Array.isArray(res.json?.properties), 'no properties array');
    expect(res.json.properties.length === 0, 'a search with no match still returned listings');
    return 'no false matches';
  });

  await check('Map search page opens', async () => {
    const res = await visit('/properties/map');
    pageIsHealthy(res, '/properties/map');
    expect(/Search this area/.test(res.text), 'the map page has no area search');
    return 'map and area search are on the page';
  });

  await check('Map area filter returns only listings inside the box', async () => {
    const inside = await visit('/api/properties?min_lat=9.00&max_lat=9.01&min_lng=38.77&max_lng=38.79');
    expect(inside.status === 200, `returned ${inside.status}`);
    const listings = inside.json?.properties ?? [];
    expect(listings.length > 0, 'no listing in the Bole test box');
    const outside = listings.filter((p) => !(p.latitude >= 9.0 && p.latitude <= 9.01 && p.longitude >= 38.77 && p.longitude <= 38.79));
    expect(outside.length === 0, `${outside.length} listings are outside the box`);
    return `${listings.length} listings in the box`;
  });

  await check('Radius search returns only listings inside the circle', async () => {
    const near = { lat: 9.0105, lng: 38.7925 };
    const km = 3;
    const res = await visit(`/api/properties?near_lat=${near.lat}&near_lng=${near.lng}&radius_km=${km}`);
    expect(res.status === 200, `returned ${res.status}`);
    const listings = res.json?.properties ?? [];
    expect(listings.length > 0, 'no listing near the Bole test point');
    const toRad = (deg) => (deg * Math.PI) / 180;
    const away = (p) => {
      const dLat = toRad(p.latitude - near.lat);
      const dLng = toRad(p.longitude - near.lng);
      const h = Math.sin(dLat / 2) ** 2
        + Math.cos(toRad(near.lat)) * Math.cos(toRad(p.latitude)) * Math.sin(dLng / 2) ** 2;
      return 2 * 6371 * Math.asin(Math.sqrt(Math.min(1, h)));
    };
    const outside = listings.filter((p) => away(p) > km + 0.001);
    expect(outside.length === 0, `${outside.length} listings are outside the ${km} km circle`);
    const missing = listings.filter((p) => typeof p.distance_km !== 'number');
    expect(missing.length === 0, 'a listing has no distance');
    const sorted = listings.every((p, i) => i === 0 || listings[i - 1].distance_km <= p.distance_km);
    expect(sorted, 'the nearest listing is not first');
    return `${listings.length} listings within ${km} km`;
  });

  await check('A wider radius finds at least as many homes', async () => {
    const small = await visit('/api/properties?near_lat=9.0105&near_lng=38.7925&radius_km=2');
    const big = await visit('/api/properties?near_lat=9.0105&near_lng=38.7925&radius_km=20');
    const smallCount = (small.json?.properties ?? []).length;
    const bigCount = (big.json?.properties ?? []).length;
    expect(bigCount >= smallCount, `${bigCount} homes at 20 km but ${smallCount} at 2 km`);
    return `${smallCount} at 2 km, ${bigCount} at 20 km`;
  });

  await check('A radius far from the city finds no home', async () => {
    const res = await visit('/api/properties?near_lat=0&near_lng=0&radius_km=5');
    expect(res.status === 200, `returned ${res.status}`);
    const listings = res.json?.properties ?? [];
    expect(listings.length === 0, `${listings.length} listings came back at point 0,0`);
    return 'no false matches';
  });

  await check('Map page has the distance search', async () => {
    const res = await visit('/properties/map?near_lat=9.0105&near_lng=38.7925&radius_km=3');
    pageIsHealthy(res, '/properties/map distance search');
    expect(/Search this radius/.test(res.text), 'the map page has no distance search');
    expect(/within 3 km of the point/.test(res.text), 'the result count does not name the distance');
    return 'distance search is on the page';
  });

  await check('Agent profile page opens', async () => {
    const res = await visit('/agents');
    pageIsHealthy(res, '/agents');
    const match = res.text.match(/href="\/agents\/([0-9a-f-]{36})"/i);
    expect(match, 'no agent link on the agents page');
    pageIsHealthy(await visit(`/agents/${match[1]}`), 'agent profile');
    return `/agents/${match[1]}`;
  });

  await check('Community topic page opens', async () => {
    const res = await visit('/community');
    pageIsHealthy(res, '/community');
    const match = res.text.match(/href="\/community\/([0-9a-f-]{36})"/i);
    expect(match, 'no topic link on the community page');
    pageIsHealthy(await visit(`/community/${match[1]}`), 'community topic');
    return `/community/${match[1]}`;
  });

  // --- Login rules ---------------------------------------------------------
  setGroup('Login');
  await check('Wrong password is refused', async () => {
    const res = await visit('/api/auth/login', jsonPost({ email: USERS.buyer.email, password: 'wrong-password' }));
    expect(res.status === 401, `returned ${res.status}`);
    return '401 as expected';
  });

  const jars = {};
  for (const who of Object.keys(USERS)) {
    await check(`Log in as ${who}`, async () => {
      jars[who] = await login(who);
      return USERS[who].email;
    });
  }

  // --- Agent reviews -------------------------------------------------------
  setGroup('Agent reviews');
  let reviewAgentId = '';
  let firstReviewBody = '';
  await check('An agent profile can be reviewed', async () => {
    const agents = await visit('/agents');
    const match = agents.text.match(/href="\/agents\/([0-9a-f-]{36})"/i);
    expect(match, 'no agent link on the agents page');
    reviewAgentId = match[1];
    const body = `qa review ${Date.now()}`;
    firstReviewBody = body;
    const res = await visit('/api/agent-reviews', jsonPost({ agent_id: reviewAgentId, rating: 5, body }, jars.buyer));
    expect(res.status === 201, `returned ${res.status}`);
    expect(res.json?.review?.rating === 5, 'the review did not keep the rating');
    const page = await visit(`/agents/${reviewAgentId}`);
    pageIsHealthy(page, 'agent profile');
    expect(page.text.includes(body), 'the review is not on the profile');
    expect(/Reviews \(/.test(page.text), 'no review count on the profile');
    return body;
  });

  await check('A second review replaces the first', async () => {
    const res = await visit('/api/agent-reviews', jsonPost({ agent_id: reviewAgentId, rating: 3, body: 'qa review second' }, jars.buyer));
    expect(res.status === 201, `returned ${res.status}`);
    const page = await visit(`/agents/${reviewAgentId}`);
    const count = (page.text.match(/qa review second/g) || []).length;
    // The page holds the words twice: once as markup and once in the page data.
    expect(count > 0 && count <= 2, `the profile shows the review ${count} times`);
    expect(!page.text.includes(firstReviewBody), 'the first review is still on the profile');
    return 'one review for one person';
  });

  await check('A review needs a login', async () => {
    const res = await visit('/api/agent-reviews', jsonPost({ agent_id: reviewAgentId, rating: 4, body: 'no login' }));
    expect(res.status === 401, `returned ${res.status}`);
    return '401 as expected';
  });

  // --- Pages that need a login --------------------------------------------
  setGroup('Private pages');
  await check('/sell needs a login', async () => {
    const res = await visit('/sell');
    expect([302, 303, 307, 308].includes(res.status), `returned ${res.status} with no login`);
    expect(res.location.includes('/login'), `went to ${res.location}`);
    return `sent to ${res.location}`;
  });

  await check('An agent cannot open the ad form', async () => {
    expect(jars.agent, 'agent did not log in');
    const res = await visit('/sell', { jar: jars.agent });
    pageIsHealthy(res, '/sell for an agent');
    expect(/Real Estate \(RS\) accounts only/.test(res.text), 'the RS-only message is missing');
    expect(!/Submit for review/.test(res.text), 'the ad form is open to an agent');
    return 'RS-only message shown';
  });

  for (const page of ['/dashboard', '/messages', '/analytics']) {
    await check(`${page} needs a login`, async () => {
      const res = await visit(page);
      expect([302, 303, 307, 308].includes(res.status), `returned ${res.status} with no login`);
      expect(res.location.includes('/login'), `went to ${res.location}`);
      return `sent to ${res.location}`;
    });
    await check(`${page} opens with a login`, async () => {
      expect(jars.buyer, 'buyer did not log in');
      pageIsHealthy(await visit(page, { jar: jars.buyer }), page);
      return 'loaded';
    });
  }

  await check('/admin needs an admin account', async () => {
    const res = await visit('/api/admin', { jar: jars.buyer });
    expect(res.status === 403, `buyer got ${res.status}`);
    return '403 for buyer';
  });

  await check('/api/admin opens for the admin', async () => {
    const res = await visit('/api/admin', { jar: jars.admin });
    expect(res.status === 200, `admin got ${res.status}`);
    expect(Array.isArray(res.json?.rsAccounts), 'the admin list of RS accounts is missing');
    return '200 for admin, RS accounts list present';
  });

  await check('Admin page has collapsible sections and a logs box', async () => {
    const res = await visit('/admin', { jar: jars.admin });
    pageIsHealthy(res, '/admin');
    for (const title of ['Real Estate (RS) accounts', 'Listings waiting for review', 'Ad requests', 'Users', 'All ad campaigns', 'Server logs', 'System logs']) {
      expect(res.text.includes(title), `missing the "${title}" section`);
    }
    expect(/aria-expanded=/.test(res.text), 'the sections have no expand/collapse controls');
    return 'sections, logs box and both logs present';
  });

  await check('Deleting an approved RS account needs a reason and a second confirmation', async () => {
    const data = await visit('/api/admin', { jar: jars.admin });
    const approved = (data.json?.rsAccounts || []).find((r) => r.rs_status === 'approved');
    if (!approved) return 'skipped: no approved RS account';
    const first = await visit('/api/admin', jsonPost({ action: 'delete_rs', id: approved.id }, jars.admin));
    expect(first.status === 400, `delete without a reason returned ${first.status}`);
    expect(/reason/i.test(first.text), 'the error does not ask for a reason');
    const second = await visit('/api/admin', jsonPost({ action: 'delete_rs', id: approved.id, reason: 'QA check reason' }, jars.admin));
    expect(second.status === 400, `delete without the second confirmation returned ${second.status}`);
    expect(/confirmation/i.test(second.text), 'the error does not ask for a second confirmation');
    return '400 without a reason, 400 without the second confirmation';
  });

  await check('Rejecting an RS account needs a reason', async () => {
    const data = await visit('/api/admin', { jar: jars.admin });
    const rs = (data.json?.rsAccounts || [])[0];
    if (!rs) return 'skipped: no RS account';
    const res = await visit('/api/admin', jsonPost({ action: 'reject_rs', id: rs.id }, jars.admin));
    expect(res.status === 400, `reject without a reason returned ${res.status}`);
    expect(/reason/i.test(res.text), 'the error does not ask for a reason');
    return '400 without a reason';
  });

  await check('RS follow-up email needs an admin and a real message', async () => {
    const data = await visit('/api/admin', { jar: jars.admin });
    const anyRs = (data.json?.rsAccounts || [])[0];
    if (!anyRs) return 'skipped: no RS account';
    const buyer = await visit('/api/admin', jsonPost({ action: 'email_rs', id: anyRs.id, message: 'Please send your license paper again.' }, jars.buyer));
    expect(buyer.status === 403, `buyer got ${buyer.status}`);
    const short = await visit('/api/admin', jsonPost({ action: 'email_rs', id: anyRs.id, message: 'hi' }, jars.admin));
    expect(short.status === 400, `a short message got ${short.status}`);
    return '403 for non-admin, 400 for an empty message';
  });

  // --- API rules -----------------------------------------------------------
  setGroup('API rules');
  await check('Saving a search needs a login', async () => {
    const res = await visit('/api/saved-searches', jsonPost({ filters: { sub_city: 'Bole' } }));
    expect(res.status === 401, `returned ${res.status}`);
    return '401 as expected';
  });

  await check('A saved search is kept and can be deleted', async () => {
    expect(jars.buyer, 'the buyer has no login');
    const created = await visit('/api/saved-searches', jsonPost({ filters: { sub_city: 'Bole', listing_type: 'buy' } }, jars.buyer));
    expect(created.status === 201, `save returned ${created.status}`);
    const id = created.json?.search?.id;
    expect(id, 'the saved search has no id');
    expect(created.json.search.alerts_on === true, 'email alerts are not on by default');

    const list = await visit('/api/saved-searches', { jar: jars.buyer });
    expect(list.status === 200, `list returned ${list.status}`);
    expect((list.json?.searches ?? []).some((search) => search.id === id), 'the saved search is not in the list');

    const removed = await visit(`/api/saved-searches?id=${id}`, { method: 'DELETE', jar: jars.buyer });
    expect(removed.status === 200, `delete returned ${removed.status}`);
    const after = await visit('/api/saved-searches', { jar: jars.buyer });
    expect(!(after.json?.searches ?? []).some((search) => search.id === id), 'the saved search is still in the list');
    return 'saved, listed and deleted';
  });

  await check('The alert run needs the secret or an admin', async () => {
    const res = await visit('/api/cron/alerts');
    expect(res.status === 403, `returned ${res.status}`);
    const admin = await visit('/api/cron/alerts', { jar: jars.admin });
    expect(admin.status === 200, `admin run returned ${admin.status}`);
    expect(typeof admin.json?.matched === 'number', 'the run gives no match count');
    return `admin run checked ${admin.json.checked} listings`;
  });

  await check('Listing notices need a login', async () => {
    const res = await visit('/api/notifications');
    expect(res.status === 401, `returned ${res.status}`);
    return '401 as expected';
  });

  await check('An inquiry creates a notice', async () => {
    expect(jars.buyer, 'the buyer has no login');
    // Find a listing to ask about.
    const list = await visit('/api/properties');
    const property = (list.json?.properties ?? [])[0];
    expect(property?.id, 'no listing to inquire about');
    const res = await visit('/api/inquiries', jsonPost({ property_id: property.id, message: 'QA notice test', kind: 'contact' }, jars.buyer));
    expect(res.status === 200, `inquiry returned ${res.status}`);
    const notices = await visit('/api/notifications', { jar: jars.buyer });
    expect(notices.status === 200, `notices returned ${notices.status}`);
    expect((notices.json ?? []).some((n) => n.kind === 'inquiry'), 'no inquiry notice was recorded');
    return 'notice recorded';
  });

  await check('Publishing a listing needs a login', async () => {
    const form = new FormData();
    form.set('title', 'QA test');
    const res = await visit('/api/properties', { method: 'POST', body: form });
    expect(res.status === 401, `returned ${res.status}`);
    return '401 as expected';
  });

  await check('Paying for an ad needs a login', async () => {
    const book = await visit('/api/rs/ads', jsonPost({ ad_type: 'text', slot: 'sidebar', title: 'QA ad' }));
    expect(book.status === 401, `booking returned ${book.status}`);
    const pay = await visit('/api/rs/ads/pay', jsonPost({ ad_id: 'QA-TEST' }));
    expect(pay.status === 401, `paying returned ${pay.status}`);
    return '401 for booking and paying';
  });

  await check('Paying for an ad is for approved RS accounts only', async () => {
    const book = await visit('/api/rs/ads', jsonPost({ ad_type: 'text', slot: 'sidebar', title: 'QA ad' }, jars.agent));
    expect(book.status === 403, `agent booking returned ${book.status}`);
    const pay = await visit('/api/rs/ads/pay', jsonPost({ ad_id: 'QA-TEST' }, jars.buyer));
    expect(pay.status === 403, `buyer paying returned ${pay.status}`);
    return '403 for agent and buyer';
  });

  await check('Logo and cover upload is for RS accounts only', async () => {
    const anon = await visit('/api/rs/media', { method: 'POST', body: new FormData() });
    expect(anon.status === 401, `anonymous upload returned ${anon.status}`);
    const agent = await visit('/api/rs/media', { method: 'POST', body: new FormData(), jar: jars.agent });
    expect(agent.status === 403, `agent upload returned ${agent.status}`);
    const buyer = await visit('/api/rs/media', { method: 'POST', body: new FormData(), jar: jars.buyer });
    expect(buyer.status === 403, `buyer upload returned ${buyer.status}`);
    return '401 for a visitor, 403 for agent and buyer';
  });

  await check('Changing plan needs a login', async () => {
    const res = await visit('/api/subscriptions', jsonPost({ plan_code: 'basic' }));
    expect(res.status === 401, `returned ${res.status}`);
    return '401 as expected';
  });

  await check('Bad plan code is refused', async () => {
    const res = await visit('/api/subscriptions', jsonPost({ plan_code: 'no-such-plan' }, jars.buyer));
    expect(res.status === 400, `returned ${res.status}`);
    return '400 as expected';
  });

  await check('Forum needs a login', async () => {
    const res = await visit('/api/forum/topics', jsonPost({ title: 'QA test topic', body: 'QA test topic body' }));
    expect(res.status === 401, `returned ${res.status}`);
    return '401 as expected';
  });

  // --- Payments ------------------------------------------------------------
  setGroup('Payments');
  await check('Plan change is switched off for now', async () => {
    const res = await visit('/api/subscriptions', jsonPost({ plan_code: 'premium' }, jars.buyer));
    expect(res.status === 503, `returned ${res.status}`);
    expect(String(res.json?.error || '').includes('Plans are off'), 'the message does not say plans are off');
    return '503 with a clear message';
  });

  await check('Chapa webhook rejects a bad signature', async () => {
    const res = await visit('/api/payments/chapa/webhook', {
      method: 'POST',
      headers: { 'content-type': 'application/json', 'chapa-signature': 'not-the-secret' },
      body: JSON.stringify({ tx_ref: 'QA-TEST' }),
    });
    expect([401, 404].includes(res.status), `returned ${res.status}`);
    if (res.status === 404) return 'skipped: webhook secret is not set';
    return '401 for a bad signature';
  });

  await check('Chapa return link needs a login', async () => {
    const res = await visit('/api/payments/chapa/verify?tx_ref=QA-TEST');
    expect([302, 307].includes(res.status), `returned ${res.status}`);
    expect(res.location.includes('/login'), `went to ${res.location}`);
    return 'sent to the login page';
  });

  // --- Optional write test -------------------------------------------------
  if (WRITE) {
    setGroup('Write test (--write)');
    let createdId = null;
    await check('An agent cannot publish a listing', async () => {
      const form = new FormData();
      form.set('title', `QA agent listing ${Date.now()}`);
      form.set('description', 'This listing must not be created.');
      form.set('property_type', 'apartment');
      form.set('listing_type', 'rent');
      form.set('price', '12345');
      form.set('sub_city', 'Bole');
      const res = await visit('/api/properties', { method: 'POST', body: form, jar: jars.agent });
      expect(res.status === 403, `returned ${res.status}`);
      expect(!res.json?.property, 'the listing was created');
      return '403 as expected';
    });

    await check('Admin can publish a test listing', async () => {
      const form = new FormData();
      form.set('title', `QA test listing ${Date.now()}`);
      form.set('description', 'This listing is made and removed by the QA bot.');
      form.set('property_type', 'apartment');
      form.set('listing_type', 'rent');
      form.set('price', '12345');
      form.set('sub_city', 'Bole');
      const res = await visit('/api/properties', { method: 'POST', body: form, jar: jars.admin });
      expect(res.status === 200, `returned ${res.status}`);
      createdId = res.json?.property?.id;
      expect(createdId, 'no listing id came back');
      const detail = await visit(`/properties/${createdId}`, { jar: jars.admin });
      pageIsHealthy(detail, 'new listing detail for the admin');
      return `new listing ${createdId}`;
    });

    await check('A pending listing is hidden from visitors', async () => {
      expect(createdId, 'the listing was not created');
      const page = await visit(`/properties/${createdId}`);
      expect(page.status === 404, `the pending listing page returned ${page.status}`);
      const api = await visit(`/api/properties/${createdId}`);
      expect(api.status === 404, `the pending listing API returned ${api.status}`);
      const del = await visit('/api/inquiries', jsonPost({ property_id: createdId, name: 'QA', email: 'qa@example.com', message: 'Should not pass' }));
      expect(del.status === 404, `a message about the pending listing returned ${del.status}`);
      return '404 for page, API and messages';
    });

    await check('Rejecting a listing needs a reason', async () => {
      expect(createdId, 'the listing was not created');
      const res = await visit('/api/admin', jsonPost({ action: 'reject_listing', id: createdId }, jars.admin));
      expect(res.status === 400, `reject without a reason returned ${res.status}`);
      expect(/reason/i.test(res.text), 'the error does not ask for a reason');
      return '400 without a reason';
    });

    await check('The System log records the new listing', async () => {
      expect(createdId, 'the listing was not created');
      const res = await visit('/api/admin/logs?kind=system', { jar: jars.admin });
      expect(res.status === 200, `logs API returned ${res.status}`);
      const logs = res.json?.logs || [];
      expect(
        logs.some((l) => l.entity === 'property' && l.entity_id === createdId && l.action === 'create'),
        'no create entry for the new listing in the System log',
      );
      return 'create entry found in the System log';
    });

    await check('Server logs and System logs are kept separate', async () => {
      const server = await visit('/api/admin/logs?kind=server', { jar: jars.admin });
      const system = await visit('/api/admin/logs?kind=system', { jar: jars.admin });
      expect(server.status === 200 && system.status === 200, 'the logs API failed');
      expect((server.json?.logs || []).every((l) => l.kind === 'server'), 'the server log has other entries');
      expect((system.json?.logs || []).every((l) => l.kind === 'system'), 'the system log has other entries');
      const buyer = await visit('/api/admin/logs?kind=system', { jar: jars.buyer });
      expect(buyer.status === 403, `a buyer can read the logs (${buyer.status})`);
      return 'two separate logs, admin only';
    });

    await check('Admin can delete the test listing', async () => {
      expect(createdId, 'the listing was not created');
      const res = await visit('/api/admin', jsonPost({ action: 'delete_listing', id: createdId }, jars.admin));
      expect(res.status === 200, `returned ${res.status}`);
      const gone = await visit(`/properties/${createdId}`);
      expect(gone.status === 404, `the listing still opens (${gone.status})`);
      return 'created, opened, deleted';
    });
  }

  // --- TypeScript, only when asked ----------------------------------------
  if (FULL) {
    setGroup('Code check (--full)');
    await check('TypeScript has no errors', async () => {
      execSync('npx tsc --noEmit', { cwd: root, stdio: 'pipe' });
      return 'clean';
    });
  }

  report();
}

function report() {
  const passed = results.filter((r) => r.ok).length;
  const failed = results.length - passed;
  const skipped = results.filter((r) => r.ok && r.detail.startsWith('skipped')).length;
  const lines = [
    '# QA report',
    '',
    `- Site: ${BASE}`,
    `- Time: ${new Date().toISOString()}`,
    `- Passed: ${passed}`,
    `- Failed: ${failed}`,
    `- Skipped: ${skipped}`,
    '',
    '| Group | Check | Result | Detail |',
    '| --- | --- | --- | --- |',
  ];

  for (const r of results) {
    const state = r.ok ? (r.detail.startsWith('skipped') ? 'skip' : 'pass') : 'FAIL';
    lines.push(`| ${r.group} | ${r.name} | ${state} | ${r.detail.replace(/\|/g, '/')} |`);
  }

  const failures = results.filter((r) => !r.ok);
  if (failures.length) {
    lines.push('', '## What broke', '');
    for (const f of failures) lines.push(`- **${f.name}**: ${f.detail}`);
  }

  writeFileSync(path.join(root, 'qa-report.md'), lines.join('\n') + '\n');

  for (const r of results) {
    const state = r.ok ? (r.detail.startsWith('skipped') ? 'SKIP' : 'ok  ') : 'FAIL';
    console.log(`${state}  ${r.name}${r.detail ? ` - ${r.detail}` : ''}`);
  }

  console.log(`\n${passed} passed, ${failed} failed, ${skipped} skipped. Report: qa-report.md`);
  if (failed) process.exit(1);
}

main().catch((error) => {
  console.error('The QA bot stopped:', error?.message || error);
  process.exit(2);
});
