// Reads the visit numbers from GoatCounter, for the analytics page.
// GoatCounter only answers with the secret key, which is saved in our database for the admin.

const GOATCOUNTER = "https://soulhunter.goatcounter.com/api/v0/stats/";

// Gives back the key, or "" if it has not been saved yet.
async function loadGoatKey() {
  const { data, error } = await db.from("admin_settings").select("value").eq("name", "goatcounter_key").maybeSingle();
  if (error) throw error;
  return data ? data.value : "";
}

// Gives back true if it was saved.
async function saveGoatKey(key) {
  const { error } = await db.from("admin_settings").upsert({ name: "goatcounter_key", value: key });
  return !error;
}

// Asks GoatCounter for one kind of number, for example "total" or "browsers".
// If it doesn't work, the error message says why, in words for the page.
async function askGoatCounter(key, what, range) {
  let answer;
  for (let attempt = 0; attempt < 5; attempt++) {
    try {
      answer = await fetch(GOATCOUNTER + what + "?" + new URLSearchParams(range), {
        headers: { Authorization: "Bearer " + key, "Content-Type": "application/json" },
        signal: AbortSignal.timeout(10000), // give up after 10 seconds
      });
    } catch (error) {
      if (error.name === "TimeoutError") throw new Error("GoatCounter took too long to answer. Refresh the page to try again.");
      throw new Error("Your browser could not reach GoatCounter. An ad blocker usually causes this. Turn it off for this site, then refresh.");
    }
    if (answer.ok) return answer.json();
    if (answer.status !== 429) break;
    // 429 means we asked too fast. It allows 4 questions a second, so wait a little.
    await new Promise((resolve) => setTimeout(resolve, 1000));
  }
  if (answer.status === 401 || answer.status === 403) {
    throw new Error("GoatCounter did not accept the key. Save a new one at the bottom of this page.");
  }
  throw new Error("GoatCounter answered with error " + answer.status + ' for "' + what + '". Refresh the page to try again.');
}

// Gets everything the page shows, one after the other. firstDay is like "2026-12-24".
async function loadVisits(key, firstDay) {
  const nextHour = new Date(Math.ceil(Date.now() / 3600000) * 3600000);
  const range = { start: firstDay + "T00:00:00Z", end: nextHour.toISOString() };

  const total = await askGoatCounter(key, "total", range);
  const pages = await askGoatCounter(key, "hits", { ...range, limit: 100 });
  const websites = await askGoatCounter(key, "toprefs", { ...range, limit: 10 });
  const countries = await askGoatCounter(key, "locations", { ...range, limit: 10 });
  const browsers = await askGoatCounter(key, "browsers", { ...range, limit: 10 });
  const systems = await askGoatCounter(key, "systems", { ...range, limit: 10 });

  const days = {}; // visits on each day, like { "2026-12-30": 5 }
  for (const day of total.stats || []) days[day.day] = day.daily;

  return {
    total: total.total,
    days: days,
    pages: pages.hits || [],
    websites: (websites.stats || []).filter((website) => website.name), // no name means not known
    countries: countries.stats || [],
    browsers: browsers.stats || [],
    systems: systems.stats || [],
  };
}
