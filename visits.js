// Counts visits with GoatCounter, without cookies.
//
// We don't use GoatCounter's own script, because it sends the whole page address.
// Just after login, the address has a one-time login code that nobody else should get.

const VISITS_URL = "https://soulhunter.goatcounter.com/count";
const REAL_SITE = "soulhunters20.github.io"; // tests on our own computer are not counted

// Gives back the address that counts this visit, or null if it should not be counted.
//   page      the address of the page, as a URL object
//   cameFrom  the address of the page before it, or ""
function makeVisitUrl(page, cameFrom) {
  // Coming back from Google is not a new visit.
  if (page.searchParams.has("code") || page.searchParams.has("error")) return null;

  // The home page has two addresses, so use the same one for both.
  let path = page.pathname.replace(/index\.html$/, "");
  const id = page.searchParams.get("id");
  if (id && /^[a-z0-9-]+$/.test(id)) path += "?id=" + id; // which question it is

  const visit = new URLSearchParams({ p: path });
  // Only the name of the other website, for example "https://www.google.com"
  if (cameFrom && new URL(cameFrom).origin !== page.origin) visit.set("r", new URL(cameFrom).origin);
  return VISITS_URL + "?" + visit;
}

function countVisit() {
  if (location.hostname !== REAL_SITE || navigator.webdriver) return; // webdriver means a robot
  if (localStorage.getItem("return0-dont-count")) return; // set by admin.js, for the admin's own visits

  const url = makeVisitUrl(new URL(location.href), document.referrer);
  if (url) navigator.sendBeacon(url); // sends it without slowing down the page
}

countVisit();
