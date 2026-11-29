// Simple, rule-based link checks. No AI and no network: links are never opened.
const TLDS = [
  "com","net","org","info","biz","co","io","me","ma","fr","es","de","uk","us","ly","ru","cn","in",
  "app","dev","site","online","shop","store","link","live","xyz","top","click","icu","tk","ml","ga",
  "cf","gq","work","cc","tv","ws","vip","club","buzz","rest","cam","cyou","sbs","tech","pro","ai",
  "to","gl","gd","st","im","zip","ink","page","life","today","world","support","help","email",
];
const SUSPICIOUS_TLDS = ["xyz","top","click","icu","tk","ml","ga","cf","gq","work","cyou","sbs","rest","buzz","cam","vip","zip"];
const SHORTENERS = ["bit.ly","tinyurl.com","t.co","goo.gl","ow.ly","is.gd","cutt.ly","rb.gy","shorturl.at","tiny.cc","gl.at"];
const BAIT_WORDS = ["secure","login","verify","account","update","confirm","support","billing","refund","track","parcel","delivery","prize","bonus"];
const BRANDS = ["paypal","amazon","apple","google","microsoft","netflix","dhl","fedex","ups","whatsapp","facebook","instagram","binance"];

const URL_RE = new RegExp(
  "(?<![\\w@.-])(?:https?:\\/\\/)?(?:www\\.)?((?:[a-z0-9-]+\\.)+(?:" + TLDS.join("|") + "))(?![a-z0-9-])(?::\\d+)?(?:[\\/?#][^\\s]*)?",
  "gi"
);
const IP_RE = /https?:\/\/((?:\d{1,3}\.){3}\d{1,3})(?::\d+)?(?:[\/?#][^\s]*)?/gi;

function registrable(host) {
  const parts = host.split(".");
  if (parts.length <= 2) return parts.join(".");
  const tld = parts[parts.length - 1];
  const sld = parts[parts.length - 2];
  const twoPart = tld.length === 2 && ["co", "com", "org", "net", "gov", "ac"].includes(sld);
  return parts.slice(twoPart ? -3 : -2).join(".");
}

function cleanUrl(s) {
  return s.replace(/[.,;:!?)\]"']+$/, "");
}

export function checkLinks(text) {
  const t = String(text || "");
  const seen = new Set();
  const out = [];

  for (const m of t.matchAll(IP_RE)) {
    const url = cleanUrl(m[0]);
    if (seen.has(url)) continue;
    seen.add(url);
    out.push({ url, flags: ["uses a raw IP address instead of a domain name"] });
  }

  for (const m of t.matchAll(URL_RE)) {
    const url = cleanUrl(m[0]);
    if (seen.has(url)) continue;
    seen.add(url);

    const host = m[1].toLowerCase();
    const reg = registrable(host);
    const labels = reg.split(".");
    const sld = labels[labels.length > 2 ? labels.length - 2 : 0];
    const tld = host.split(".").pop();
    const tokens = host.split(/[.-]/);
    const flags = [];

    if (SHORTENERS.includes(reg)) flags.push("shortened link: you cannot see where it really goes");
    if (/^http:\/\//i.test(url)) flags.push("uses http, not https");
    if (host.includes("xn--")) flags.push("uses look-alike characters (punycode)");
    if (SUSPICIOUS_TLDS.includes(tld)) flags.push("ends in ." + tld + ", an extension often seen in scam links");
    if ((host.match(/-/g) || []).length >= 3) flags.push("domain with many hyphens");
    if (sld.includes("-") && BAIT_WORDS.some((w) => sld.includes(w))) {
      flags.push("hyphenated domain stuffed with words like secure/verify/track, a common phishing pattern");
    }
    const brand = BRANDS.find((b) => tokens.includes(b));
    if (brand && sld !== brand) {
      flags.push("mentions " + brand + " but is not its official domain, check it yourself");
    }

    out.push({ url, flags });
  }

  return out.slice(0, 5);
}