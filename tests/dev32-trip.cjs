const fs=require('fs'),assert=require('node:assert/strict');
const src=fs.readFileSync(process.argv[2]||'app-candidate.js','utf8').split('const W=await main();')[0];
const AF=Object.getPrototypeOf(async function(){}).constructor;
const files=new Map(),fm={documentsDirectory:()=>'/root',joinPath:(a,b)=>a+'/'+b,createDirectory(){},fileExists:k=>files.has(k),
 readString:k=>files.get(k),writeString:(k,v)=>files.set(k,v),listContents:()=>[],modificationDate:()=>new Date()};
const start=new Date('2026-12-29T23:40:00+09:00'),dates=Array.from({length:7},(_,i)=>new Date(+start+864e5*i+9*36e5).toISOString().slice(0,10));
const place={code:'IT',name:'テスト<伊東>',lat:34.97,lon:139.1};
const tideMaps=new Map(dates.map((date,i)=>[date,{key:date,code:'IT',hourly:Array(24).fill(110),events:[{type:i%2?'low':'high',minute:340+i,level:110+i}]}]));
const anchors=[],queries=[],payloads={};let skipYear=0,offline=false,view=null,alerts=0;
class Request{constructor(url){this.url=url}async loadString(){queries.push(this.url);if(offline)throw Error('offline');return JSON.stringify(payloads[this.url.includes('marine-api')?'marine':'weather']);}}
class WebView{async loadHTML(x){view=x}async present(){}}
class Alert{addAction(){}addCancelAction(){}async presentAlert(){alerts++;return -1;}}
const args={queryParameters:{}};
(async()=>{
const api=await new AF('FileManager','Request','WebView','Alert','args','lookup','URLScheme',src+`
annual=async (year,S)=>lookup(year,S);
return {forecastRequest,tide,weather,tripWeek,tripHours,tripHTML,tripSky,tripLink,saveDisplaySnapshot,readDisplaySnapshot,showTrip,tideCycle,forecastCached,validForecast};`)({local:()=>fm},Request,WebView,Alert,args,(year,S)=>{anchors.push([year,S.code]);if(year===skipYear)throw Error('annual unavailable');return new Map([...tideMaps].filter(([d])=>+d.slice(0,4)===year));},{forRunningScript:()=>'scriptable:///run?scriptName=TIDE'});
for(const kind of ['weather','marine']){
 const req=api.forecastRequest(kind,place),q=new URL(req.url).searchParams;
 assert.equal(q.get('forecast_days'),'7');assert(q.get('daily').includes(kind==='weather'?'weather_code':'wave_height_max'));
 const time=dates.flatMap(d=>Array.from({length:24},(_,i)=>d+'T'+String(i).padStart(2,'0')+':00'));
 const hourly={time},daily={time:dates},du={};
 for(const n in req.units)hourly[n]=time.map((_,i)=>n==='weather_code'?i%2?1:63:n==='precipitation_probability'?0:n==='wind_direction_10m'||n==='wave_direction'?90:(i%24)+1);
 for(const n of q.get('daily').split(',')){
  if(n==='sunrise'||n==='sunset'){du[n]='iso8601';daily[n]=dates.map(d=>d+(n==='sunrise'?'T06:48':'T16:45'));continue;}
  du[n]=n==='weather_code'?'wmo code':n.includes('probability')?'%':n==='wave_height_max'?'m':'m/s';
  daily[n]=dates.map((_,i)=>n==='weather_code'?[1,3,61,96,0,65,2][i]:i);
 }
 payloads[kind]={latitude:place.lat,longitude:place.lon,timezone:'Asia/Tokyo',utc_offset_seconds:32400,hourly,hourly_units:{...req.units},daily,daily_units:du};
 assert(api.validForecast(payloads[kind],req,start));
}
let t=await api.tide(start,place);assert.deepEqual(anchors,[[2026,'IT'],[2027,'IT']]);
let wp=await api.weather(start,place,true),week=api.tripWeek(t,wp);assert.equal(queries.length,2);
assert.deepEqual(week.map(x=>x.key),dates);assert.equal(week[3].key,'2027-01-01');assert.equal(week[3].sky,'雷雨・ひょう');
assert(week.every((x,i)=>x.cycle===api.tideCycle(new Date(dates[i]+'T00:00:00+09:00')).name));assert(new Set(week.map(x=>x.cycle)).size>1);
assert.equal(week[0].rain,0);assert.equal(week[0].wave,0);assert.equal(week[6].events[0].minute,346);
const h=api.tripHours(dates[3],wp);assert.equal(h.length,24);assert.equal(h[6].time,'06:00');assert.equal(h[6].wind,7);assert.equal(h[6].rain,0);assert.equal(h[6].period,7);
const dup=JSON.parse(JSON.stringify(wp));dup.evidence.weather.payload.daily.time[2]=dates[1];
dup.evidence.marine.payload.daily.wave_height_max[4]=null;dup.evidence.weather.payload.daily.precipitation_probability_max[4]=150;
let gaps=api.tripWeek(t,dup);assert.equal(gaps[1].sky,'天気不明');assert.equal(gaps[2].sky,'天気不明');assert.equal(gaps[4].wave,null);assert.equal(gaps[4].rain,null);
dup.evidence.weather.payload.daily_units.weather_code='wrong';assert.equal(api.tripWeek(t,dup)[5].sky,'天気不明');
const mp=dup.evidence.marine.payload,ix=mp.hourly.time.indexOf(dates[3]+'T06:00');for(const arr of Object.values(mp.hourly))arr.splice(ix,1);
assert.equal(api.tripHours(dates[3],dup)[6].wave,null);assert.equal(api.tripHours(dates[3],dup)[7].wave,8);
assert.equal(api.tripHours(dates[3],{evidence:{marine:wp.evidence.marine}})[0].sky,'天気不明');assert.equal(api.tripSky(999),'天気不明');
skipYear=2027;const partial=await api.tide(start,place);assert.equal(api.tripWeek(partial,wp)[3].events,null);assert(api.tripWeek(partial,wp)[2].events.length);
skipYear=2026;const noToday=await api.tide(start,place);assert.equal(noToday.current,null);assert(noToday.hasGaps);assert.equal(noToday.nextEvent,null);assert.equal(api.tripWeek(noToday,wp)[3].sky,'雷雨・ひょう');
const snapshot=api.saveDisplaySnapshot(t,{station:place,tideRef:{name:'基準',distanceKm:8}},wp,'large');assert(snapshot.saved);
const saved=api.readDisplaySnapshot(snapshot.id);assert(saved);const html=api.tripHTML(saved,dates[3]);assert(html.includes('&lt;伊東&gt;')&&!html.includes('テスト<伊東>'));
assert.equal((html.match(/class="day"/g)||[]).length,7);assert.equal((html.match(/<article>/g)||[]).length,168);
assert(html.includes('id="d2027-01-01" open')&&html.includes('05:43')&&html.includes('06:48')&&html.includes('16:45'));
assert(!api.tripHTML(saved,'"><b>bad</b>').includes('<b>bad</b>'));
args.queryParameters={snapshot:snapshot.id,day:dates[3]};const nc=queries.length;await api.showTrip();assert.equal(view,html);assert.equal(queries.length,nc);
args.queryParameters={snapshot:'invalid'};view=null;await api.showTrip();assert.equal(view,null);assert.equal(alerts,1);assert.equal(queries.length,nc);
offline=true;const fallback=await api.weather(start,place,true);assert.equal(fallback.weatherMeta.cacheState,'fallback');assert(api.tripHTML({...saved,wp:fallback}).includes('通信失敗時の保存予報'));
assert.equal((await api.weather(start,{...place,lat:35.01},true)).weatherMeta,null);
for(const [k,s] of files)if(k.includes('forecast_v2_')){const pack=JSON.parse(s);pack.fetchedAt=Date.now()-181*60000;files.set(k,JSON.stringify(pack));}
assert.equal((await api.weather(start,place,true)).marineMeta,null);
if(process.argv[3])fs.writeFileSync(process.argv[3],html);
console.log('PASS: seven JST dates across years, 168 hour rows, exact date and time joins, missing/duplicate records and units, zero vs unknown, partial tides, stale and location-isolated cache, saved-day offline navigation.');
})().catch(e=>{console.error(e);process.exit(1);});
