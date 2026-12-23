// Proxy First-Party Cloudflare Pages -> Worker Central (Tracking v3)
const UPSTREAM_BASE = 'https://affiliation-tracker.toditwp.workers.dev';
const PROXY_KEY = 'sfp_9f4c2e8a71b0d3e6f2a9c4b8d1e7a3f5';
const PROXY_VERSION = '3';

const GIF_1X1 = new Uint8Array([
  71, 73, 70, 56, 57, 97, 1, 0, 1, 0, 128, 0, 0, 0, 0, 0, 255, 255, 255, 33,
  249, 4, 1, 0, 0, 0, 0, 44, 0, 0, 0, 0, 1, 0, 1, 0, 0, 2, 2, 68, 1, 0, 59,
]);

const DEV_HOST_RE =
  /(?:^|\.)(?:pages\.dev|workers\.dev|vercel\.app|netlify\.app|github\.io|gitlab\.io|herokuapp\.com|onrender\.com|trycloudflare\.com|ngrok\.io|ngrok-free\.app|local|localhost|test|invalid|example|internal|lan|home)$/i;

function isProdHost(host) {
  if (!host || host === 'localhost' || host === '127.0.0.1' || host === '::1') return false;
  if (/^\d{1,3}(?:\.\d{1,3}){3}$/.test(host) || host.includes(':')) return false;
  if (!host.includes('.') || DEV_HOST_RE.test(host)) return false;
  return /\.[a-z]{2,24}$/i.test(host);
}

function buildForwardHeaders(request) {
  const h = new Headers();
  h.set('Content-Type', 'text/plain;charset=UTF-8');
  h.set('User-Agent', request.headers.get('User-Agent') || '');
  const clientIp = request.headers.get('CF-Connecting-IP') || '';
  h.set('X-SF-Client-IP', clientIp);
  h.set('X-Real-IP', clientIp);
  h.set('X-Real-Country', request.cf?.country || request.headers.get('CF-IPCountry') || 'XX');
  h.set('X-Real-ASN', String(request.cf?.asn || ''));
  h.set('X-Real-ASOrg', String(request.cf?.asOrganization || '').slice(0, 120));
  h.set('X-Real-Host', new URL(request.url).hostname.replace(/^www\./, '').toLowerCase());
  h.set('X-Real-Lang', (request.headers.get('Accept-Language') || '').slice(0, 64));
  h.set('X-Sec-Fetch-Site', (request.headers.get('Sec-Fetch-Site') || '').slice(0, 32));
  h.set('X-HTTP-Proto', String(request.cf?.httpProtocol || '').slice(0, 16));
  h.set('X-Tracker-Proxy-Ver', PROXY_VERSION);
  h.set('X-First-Party', '1');
  if (PROXY_KEY) h.set('X-Proxy-Secret', PROXY_KEY);
  const purpose =
    request.headers.get('Sec-Purpose') ||
    request.headers.get('Purpose') ||
    request.headers.get('X-Moz') ||
    '';
  if (purpose) h.set('Sec-Purpose', purpose);
  return h;
}

export async function onRequestPost(context) {
  const { request, waitUntil } = context;
  try {
    const reqHost = new URL(request.url).hostname.replace(/^www\./, '').toLowerCase();
    if (!isProdHost(reqHost)) {
      return new Response(null, {
        status: 204,
        headers: { 'Cache-Control': 'no-store, max-age=0' },
      });
    }
    const body = await request.text();
    if (body && body.length <= 8192) {
      waitUntil(
        fetch(`${UPSTREAM_BASE}/e`, {
          method: 'POST',
          headers: buildForwardHeaders(request),
          body,
        }).catch(() => {})
      );
    }
  } catch {
    // ignore
  }
  return new Response(null, {
    status: 204,
    headers: { 'Cache-Control': 'no-store, max-age=0' },
  });
}

export async function onRequestGet(context) {
  const { request, waitUntil } = context;
  try {
    const url = new URL(request.url);
    const reqHost = url.hostname.replace(/^www\./, '').toLowerCase();
    if (!isProdHost(reqHost)) {
      return new Response(GIF_1X1, {
        status: 200,
        headers: {
          'Content-Type': 'image/gif',
          'Cache-Control': 'no-store, no-cache, must-revalidate, max-age=0',
        },
      });
    }
    const d = url.searchParams.get('d');
    if (d && d.length <= 4096) {
      waitUntil(
        fetch(`${UPSTREAM_BASE}/p?d=${encodeURIComponent(d)}`, {
          method: 'GET',
          headers: buildForwardHeaders(request),
        }).catch(() => {})
      );
    }
  } catch {
    // ignore
  }
  return new Response(GIF_1X1, {
    status: 200,
    headers: {
      'Content-Type': 'image/gif',
      'Cache-Control': 'no-store, no-cache, must-revalidate, max-age=0',
    },
  });
}
