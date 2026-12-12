# VPN Bypass List

Community-maintained direct-routing candidates for split tunneling. Global scope, with OpenWrt PBR as the primary output. A domain's inclusion does **not** mean it universally blocks VPNs.

## Use

After the first successful workflow run, use the following raw URL in LuCI PBR's remote addresses/domains field (for versions supporting URL lists):

- All candidates: https://raw.githubusercontent.com/redpeacock78/vpn-bypass-list/master/dist/all.txt
- Official troubleshooting evidence only: https://raw.githubusercontent.com/redpeacock78/vpn-bypass-list/master/dist/official.txt
- Categories: ai.txt, games.txt, streaming.txt, banking.txt, payment.txt, telecom.txt

See https://docs.mossdef.org/pbr/ for version-specific URL and resolver configuration. Use dnsmasq-full with dnsmasq.nftset for suffix matching; configure a direct WAN policy (or your own failover routing policy). Ensure DNS flows through dnsmasq and reload PBR to fetch changes. Test with a small category before enabling all. This exposes direct traffic to the ISP and services; shared destination IPs may cause unrelated traffic to bypass the VPN. IPv6, encrypted client DNS and stale DNS caches require separate attention.

## Build

Deno 2: `deno task test`, then `deno task generate`. GitHub Actions runs daily at 03:17 JST, on relevant pushes and manually, committing only changes. Failed fetches abort before writing outputs. The first workflow run generates dist/.

Edit config/services.json to add services, sources and evidence. Sources support GeoSite, plain domain lists and Clash DOMAIN/DOMAIN-SUFFIX; only configured HTTPS raw.githubusercontent.com URLs are fetched. Add shared infrastructure suffixes to config/preserve-domains.txt. PSL (including private suffixes) normalizes ordinary domains, while shared hosting and exact-match rules keep their hostnames. Regex, keyword, tagged includes and tracking/advertising entries are skipped. Exact-match rules become suffix matches in PBR; no IP-level isolation is promised. Exclusion rules cannot override a suffix already matched via a separate IP or DNS rule.

Evidence status:
- official: provider advises disabling VPN or documents VPN-related access restrictions, not proof of universal blocking
- reported: documented community observation
- candidate: unverified, opt-in at your discretion

The domain inventory comes from selected v2fly/domain-list-community files and locally curated additions; the latter are not exhaustive. Other aggregators are intentionally not enabled until redistribution terms and data provenance are checked. No private traffic logs are collected.

## Licensing

Upstream v2fly/domain-list-community data: MIT, see THIRD_PARTY_LICENSES.md. Original project license is left for the repository owner to choose. See config/services.json and generated dist/sources.json for attribution and evidence.
