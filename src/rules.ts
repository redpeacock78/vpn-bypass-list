import { getDomain } from "tldts";

export type Rule = { host: string; exact: boolean };
export const under = (host: string, suffix: string) =>
  host === suffix || host.endsWith("." + suffix);

export function hostname(raw: string): string | null {
  const host = raw.trim().toLowerCase().replace(/\.$/, "");
  if (!host.includes(".") || host.length > 253 ||
      !host.split(".").every((s) => /^[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?$/.test(s)) ||
      !getDomain(host, { allowPrivateDomains: true })) return null;
  return host;
}

export function normalize(rule: Rule, preserve: string[], exclude: string[]): string | null {
  const host = hostname(rule.host);
  if (!host || exclude.some((s) => under(host, s))) return null;
  if (preserve.includes(host)) return null;
  const shared = preserve.some((s) => under(host, s));
  const result = shared || rule.exact ? host : getDomain(host, { allowPrivateDomains: true });
  if (!result || preserve.includes(result) || exclude.some((s) => under(result, s))) return null;
  // Never broaden a rule over an excluded child.
  if (exclude.some((s) => under(s, result))) return host === result ? null : host;
  return result;
}

export function parseGeo(text: string) {
  const rules: Rule[] = [];
  const includes: {name: string; attrs: string[]}[] = [];
  for (const line of text.split(/\r?\n/)) {
    const [entry, ...attrs] = line.split("#", 1)[0].trim().split(/\s+/);
    if (!entry || attrs.some((a) => /^@(ads|telemetry|tracking)$/i.test(a))) continue;
    if (entry.startsWith("include:")) {
      const name = entry.slice(8);
      if (!/^[a-zA-Z0-9_-]+$/.test(name)) throw Error("Invalid include: " + name);
      includes.push({name, attrs});
      continue;
    }
    if (/^(regexp|keyword|plain):/.test(entry)) continue;
    const raw = entry.replace(/^(domain|full):/, "");
    const host = hostname(raw);
    if (host) rules.push({host, exact: entry.startsWith("full:")});
  }
  return {rules, includes};
}

export function parseList(text: string): Rule[] {
  const rules: Rule[] = [];
  for (const line of text.split(/\r?\n/)) {
    const entry = line.split("#", 1)[0].trim();
    if (!entry) continue;
    const clash = /^(DOMAIN|DOMAIN-SUFFIX),([^,]+)(?:,.*)?$/i.exec(entry);
    const raw = clash ? clash[2] : entry.replace(/^\+\./, "");
    const host = hostname(raw);
    if (host) rules.push({host, exact: clash?.[1].toUpperCase() === "DOMAIN"});
  }
  return rules;
}

export function minimize(domains: string[]): string[] {
  const set = new Set(domains);
  return [...set].filter((d) => !d.split(".").slice(1).some(
    (_, i) => set.has(d.split(".").slice(i + 1).join(".")),
  )).sort();
}
