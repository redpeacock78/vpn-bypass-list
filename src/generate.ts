import { hostname, normalize, parseGeo, parseList, minimize, type Rule } from "./rules.ts";
type Source = {format: "geosite" | "plain" | "clash"; url: string; license: string; skipIncludes?: string[]};
type Service = {id: string; category: string; status: "official" | "reported" | "candidate"; domains: string[]; evidence: string | null; sources: Source[]};

const services: Service[] = JSON.parse(await Deno.readTextFile("config/services.json"));
async function configList(name: string) {
  return parseList(await Deno.readTextFile("config/" + name + ".txt")).map((r) => r.host);
}
const preserve = await configList("preserve-domains");
const exclude = await configList("exclude");
const extra = await configList("include");
const cache = new Map<string, Promise<string>>();
function read(url: string) {
  if (!cache.has(url)) cache.set(url, (async () => {
    const target = new URL(url);
    if (target.protocol !== "https:" || target.hostname !== "raw.githubusercontent.com") throw Error("Unapproved source: " + url);
    const response = await fetch(url, {redirect: "error", signal: AbortSignal.timeout(30000)});
    if (!response.ok) throw Error(url + ": HTTP " + response.status);
    const body = await response.text();
    if (!body.trim() || body.length > 2_000_000 || /^\s*</.test(body)) throw Error("Invalid source: " + url);
    return body;
  })());
  return cache.get(url)!;
}
async function collect(source: Source, url = source.url, stack: string[] = []): Promise<Rule[]> {
  if (stack.includes(url)) throw Error("Include cycle: " + url);
  const body = await read(url);
  if (source.format !== "geosite") {
    const rules = parseList(body);
    if (!rules.length) throw Error("No usable rules: " + url);
    return rules;
  }
  const {rules, includes} = parseGeo(body);
  for (const entry of includes) {
    // Attribute-filtered inclusions cannot safely be widened; skip explicitly.
    if (entry.attrs.length || source.skipIncludes?.includes(entry.name)) continue;
    rules.push(...await collect(source, new URL(entry.name, url).href, [...stack, url]));
  }
  if (!rules.length) throw Error("No usable rules: " + url);
  return rules;
}
const groups = new Map<string, string[]>([["all", []], ["official", []], ["reported", []], ["candidate", []]]);
const metadata = [];
for (const s of services) {
  if (!/^[a-z0-9-]+$/.test(s.id) || !/^[a-z0-9-]+$/.test(s.category) ||
      !["official","reported","candidate"].includes(s.status)) throw Error("Invalid service: " + s.id);
  if (s.status !== "candidate" && !s.evidence) throw Error("Missing evidence: " + s.id);
  const rules: Rule[] = s.domains.map((host) => ({host, exact: false}));
  for (const source of s.sources) rules.push(...await collect(source));
  const domains = minimize(rules.flatMap((r) => normalize(r,preserve,exclude) ?? []));
  if (!domains.length) throw Error("Empty service: " + s.id);
  for (const group of ["all", s.category, s.status]) groups.set(group, [...(groups.get(group) ?? []), ...domains]);
  metadata.push({id:s.id, category:s.category,status:s.status,evidence:s.evidence, sources:s.sources,count:domains.length});
}
groups.get("all")!.push(...extra.flatMap((host) => normalize({host,exact:false},preserve,exclude) ?? []));
const output = new Map<string,string>();
for (const [name, domains] of groups) {
  const result = minimize(domains);
  if (result.some((d) => !hostname(d))) throw Error("Invalid output: " + name);
  output.set(name + ".txt", result.length ? result.join("\n") + "\n" : "");
}
if (minimize(groups.get("all")!).length < 20) throw Error("Unexpectedly small list");
output.set("sources.json", JSON.stringify(metadata, null, 2) + "\n");
await Deno.mkdir("dist", {recursive:true});
// No output is changed until every remote source has been fetched and validated.
for (const [name, body] of output) await Deno.writeTextFile("dist/" + name, body);
for await (const item of Deno.readDir("dist")) {
  if (item.isFile && /\.txt$/.test(item.name) && !output.has(item.name)) await Deno.remove("dist/" + item.name);
}
console.log("Generated " + output.size + " files");
