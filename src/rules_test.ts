import { hostname, normalize, parseGeo, parseList, minimize } from "./rules.ts";
const eq = (a: unknown,b: unknown) => {if(JSON.stringify(a)!==JSON.stringify(b)) throw Error(JSON.stringify({a,b}));};
Deno.test("PSL and shared infrastructure",()=>{
  const n=(host:string,exact=false)=>normalize({host,exact},["akamaized.net","cloudfront.net"],[]);
  eq(n("API.DMM.CO.JP."),"dmm.co.jp");
  eq(n("umamusume.akamaized.net"),"umamusume.akamaized.net");
  eq(n("d123.cloudfront.net"),"d123.cloudfront.net");
  eq(n("cloudfront.net"),null);
  eq(n("host.other.com",true),"host.other.com");
  eq(hostname("co.jp"),null);
  eq(hostname("192.0.2.1"),null);
});
Deno.test("deduplication uses label boundaries",()=>{
  eq(minimize(["dmm.com","api.dmm.com","dmm.com","notdmm.com"]),["dmm.com","notdmm.com"]);
});
Deno.test("GeoSite and Clash parsing",()=>{
  eq(parseGeo("domain:example.com\nfull:api.example.net # comment\nregexp:foo\nads.com @ads\ninclude:other @jp").rules,[{host:"example.com",exact:false},{host:"api.example.net",exact:true}]);
  eq(parseGeo("include:other @jp").includes,[{name:"other",attrs:["@jp"]}]);
  eq(parseList("DOMAIN-SUFFIX,example.com\nDOMAIN,api.example.net\n+ .invalid\n+.example.org\nIP-CIDR,192.0.2.0/24"),[{host:"example.com",exact:false},{host:"api.example.net",exact:true},{host:"example.org",exact:false}]);
});
Deno.test("excluded children prevent overbroad promotion",()=>{
  eq(normalize({host:"api.example.com",exact:false},[],["ads.example.com"]),"api.example.com");
  eq(normalize({host:"example.com",exact:false},[],["ads.example.com"]),null);
});
