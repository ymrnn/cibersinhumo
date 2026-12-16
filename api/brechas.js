// Only configured deployments accept email queries. Never log the body.
let nextRequest = 0;
module.exports = async function handler(req, res) {
  res.setHeader("Cache-Control", "private, no-store");
  const key = process.env.HIBP_API_KEY;
  if (req.method === "GET") return res.json({enabled: Boolean(key)});
  const fail = status => res.status(status).json({unavailable: true});
  if (req.method !== "POST") return fail(405);
  if (!key) return fail(503);
  if (req.headers.origin !== "https://" + req.headers.host ||
      !/^application\/json\b/i.test(req.headers["content-type"] || "")) return fail(403);
  const email = req.body?.email;
  if (typeof email !== "string" || email.length > 254 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return fail(400);
  if (Date.now() < nextRequest) return fail(429);
  nextRequest = Date.now() + 6500;
  try {
    const response = await fetch("https://haveibeenpwned.com/api/v3/breachedaccount/" + encodeURIComponent(email) + "?truncateResponse=true",{
      headers: {"hibp-api-key":key,"user-agent":"CiberSinHumo-BreachCheck"},signal:AbortSignal.timeout(9000),redirect:"error"
    });
    if (response.status === 404) return res.json({count:0});
    if (response.status !== 200) return fail(response.status === 429 ? 429 : 502);
    const matches = await response.json();
    if (!Array.isArray(matches)) return fail(502);
    return res.json({count:matches.length});
  } catch { return fail(502); }
};
