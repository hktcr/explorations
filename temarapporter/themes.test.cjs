const test=require("node:test");
const assert=require("node:assert/strict");
const {collect,isUnread,nextMidnight}=require("./themes.js");
const now=Date.parse("2026-12-05T05:10:00Z");
const r=(href,published,updated="",title="Utgåva")=>({href,published,updated,title,format:"Vetenskaplig briefing"});
test("endast publika temautgåvor: exakta ämneskoder, kvitto och inga privata länkar",()=>{
 const data=collect({version:1,titles:[
 r("vetenskaplig-briefing/tema-ai-energi-2026-w49/","2026-12-04T06:00:00Z"),
 r("vetenskaplig-briefing/tema-ai-energi-2026-w50/","2026-12-12T06:00:00Z"),
 r("vetenskaplig-briefing/tema-ai-stod/",""),
 r("https://docs.google.com/document/d/hidden","2026-12-04T06:00:00Z"),
 r("vetenskaplig-briefing/tema-ai-stod/../../other/","2026-12-04T06:00:00Z"),
 r("vetenskaplig-briefing/tema-ai-stod-2026-w99/","2026-12-04T06:00:00Z")
 ]},now);
 assert.equal(data.length,6); assert.equal(data[0].id,"ai-energi");
 assert.equal(data.flatMap(x=>x.entries).length,1);
});
test("räkna tema en gång och sortera historik, även vid ändrad äldre utgåva",()=>{
 const data=collect({version:1,titles:[
 r("vetenskaplig-briefing/tema-ai-metakog-2026-w48/","2026-11-25T06:00:00Z","2026-12-04T06:30:00Z","Rättad"),
 r("vetenskaplig-briefing/tema-ai-metakog-2026-w49/","2026-12-02T06:00:00Z"),
 r("vetenskaplig-briefing/tema-ai-metakog-2026-w49/index.html","2026-12-02T06:00:00Z")
 ]},now);
 assert.equal(data[0].entries[0].title,"Rättad"); assert.equal(data[0].entries.length,2);
 assert.equal(data.filter(x=>isUnread(x,{},Date.parse("2026-12-04T07:00:00Z"))).length,1);
 assert.equal(isUnread(data[0],{"ai-metakog":Date.parse("2026-12-02T06:00:00Z")},Date.parse("2026-12-04T07:00:00Z")),true);
 assert.equal(isUnread(data[0],{"ai-metakog":data[0].date},Date.parse("2026-12-04T07:00:00Z")),false);
});
test("invalid or future revision does not displace verified publication",()=>{
 const d=collect({version:1,titles:[r("vetenskaplig-briefing/tema-ai-forbud/","2026-12-03T02:00:00Z","2027-01-01T10:00:00Z")]},now);
 assert.equal(d[0].date,Date.parse("2026-12-03T02:00:00Z"));
 assert.throws(()=>collect({titles:[]},now));
});
test("svensk midnatt nollställer markeringen men behåller historiken",()=>{
 const end=Date.parse("2026-12-04T23:00:00Z");
 const data=collect({version:1,titles:[r("vetenskaplig-briefing/tema-ai-energi-2026-w49/","2026-12-04T22:59:50Z")]},end);
 assert.equal(nextMidnight(end-1),end);
 assert.equal(isUnread(data[0],{},end-1),true);
 assert.equal(isUnread(data[0],{},end),false);
 assert.equal(data[0].entries.length,1);
});
test("svenska kalenderdygn på 23 och 25 timmar hanteras",()=>{
 assert.equal(nextMidnight(Date.parse("2026-03-28T23:00:00Z")),Date.parse("2026-03-29T22:00:00Z"));
 assert.equal(nextMidnight(Date.parse("2026-10-24T22:00:00Z")),Date.parse("2026-10-25T23:00:00Z"));
});
