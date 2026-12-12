// Catches common email domain typos ("gmailc.om", "gmail.co", "hotmial.com")
// before we send the sign-in code to an address that can't receive it.
// Returns the corrected email, or null when nothing looks wrong.
const DOMAINS = [
  "gmail.com",
  "yahoo.com",
  "hotmail.com",
  "outlook.com",
  "icloud.com",
  "aol.com",
  "live.com",
  "me.com",
  "msn.com",
  "att.net",
  "sbcglobal.net",
  "comcast.net",
  "protonmail.com",
  "proton.me",
  "yahoo.com.mx",
  "hotmail.es",
  "outlook.es",
  "smu.edu",
  "utdallas.edu",
  // Real domains that sit 1-2 letters from the big ones: never "fix" these
  "mail.com",
  "email.com",
  "ymail.com",
  "gmx.com",
  "hey.com",
  "pm.me",
  "mac.com",
  "live.com.mx",
  "rocketmail.com",
];
// Only suggest the big providers, never one of the look-alikes above
const TARGETS = DOMAINS.slice(0, DOMAINS.indexOf("mail.com"));

function distance(a: string, b: string): number {
  // Damerau-Levenshtein (adjacent swaps count as 1: "gmial" -> "gmail")
  const d: number[][] = Array.from({ length: a.length + 1 }, (_, i) => [i, ...Array(b.length).fill(0)]);
  for (let j = 1; j <= b.length; j++) d[0][j] = j;
  for (let i = 1; i <= a.length; i++) {
    for (let j = 1; j <= b.length; j++) {
      const cost = a[i - 1] === b[j - 1] ? 0 : 1;
      d[i][j] = Math.min(d[i - 1][j] + 1, d[i][j - 1] + 1, d[i - 1][j - 1] + cost);
      if (i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1]) d[i][j] = Math.min(d[i][j], d[i - 2][j - 2] + 1);
    }
  }
  return d[a.length][b.length];
}

export function suggestEmail(raw: string): string | null {
  const email = raw.trim().toLowerCase();
  const at = email.lastIndexOf("@");
  if (at < 1) return null;
  const local = email.slice(0, at);
  const domain = email.slice(at + 1);
  if (!domain || DOMAINS.includes(domain)) return null;
  // Same letters with the dot in the wrong place ("gmailc.om")
  const flat = domain.replace(/\./g, "");
  const sameLetters = TARGETS.find((d) => d.replace(/\./g, "") === flat);
  if (sameLetters) return `${local}@${sameLetters}`;
  let best: string | null = null;
  let bestD = Infinity;
  for (const d of TARGETS) {
    const k = distance(domain, d);
    if (k < bestD) {
      bestD = k;
      best = d;
    }
  }
  // 1-2 letters off a big provider; short domains need to be closer
  const limit = domain.length <= 7 ? 1 : 2;
  return best && bestD > 0 && bestD <= limit ? `${local}@${best}` : null;
}
