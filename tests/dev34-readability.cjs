const fs=require("fs"),assert=require("assert");
const src=fs.readFileSync(process.argv[2]||"app-candidate.js","utf8");
const AsyncFunction=Object.getPrototypeOf(async function(){}).constructor;
class Color {constructor(hex,alpha=1){assert(/^#[0-9a-f]{6}$/i.test(hex));this.hex=hex;this.alpha=alpha;}}
class Point {constructor(x,y){assert(Number.isFinite(x)&&Number.isFinite(y));this.x=x;this.y=y;}}
class Rect {constructor(x,y,w,h){[x,y,w,h].forEach(v=>assert(Number.isFinite(v)));assert(w>=0&&h>=0);Object.assign(this,{x,y,w,h});}}
class Size {constructor(w,h){this.width=w;this.height=h;}}
class Path {constructor(){this.points=[];}move(p){this.points.push(["M",p.x,p.y]);}addLine(p){this.points.push(["L",p.x,p.y]);}closeSubpath(){this.points.push(["Z"]);}}
class DrawContext {
  constructor(){this.ops=[];}
  addPath(p){this.path=p;}setStrokeColor(c){this.stroke=c;}setFillColor(c){this.fill=c;}setLineWidth(w){this.lineWidth=w;}
  strokePath(){this.ops.push({kind:"stroke",path:this.path.points,color:this.stroke,width:this.lineWidth});}
  fillPath(){this.ops.push({kind:"fillPath",path:this.path.points,color:this.fill});}
  fillRect(r){this.ops.push({kind:"rect",rect:r,color:this.fill});}
  fillEllipse(r){this.ops.push({kind:"ellipse",rect:r,color:this.fill});}
  setTextAlignedCenter(){this.alignment="center";}setTextAlignedLeft(){this.alignment="left";}
  setFont(f){this.font=f;}setTextColor(c){this.textColor=c;}
  drawTextInRect(text,r){this.ops.push({kind:"text",alignment:this.alignment||"left",text,rect:r,font:this.font,color:this.textColor});}
  drawImageAtPoint(ops,p){this.ops.push({kind:"chart",ops,p});}
  getImage(){return this.ops;}
}
const fm={documentsDirectory:()=>"/mock",joinPath:(a,b)=>a+"/"+b,fileExists:()=>true};
const Font={systemFont:n=>({size:n}),boldSystemFont:n=>({size:n,bold:true})};
class Node{
 constructor(kind="root"){this.kind=kind;this.children=[];this.axis="column";}
 addStack(){const x=new Node("stack");x.axis="row";this.children.push(x);return x;}
 addText(value){const x={kind:"text",value};this.children.push(x);return x;}
 addImage(ops){const x={kind:"image",ops,applyFittingContentMode(){},centerAlignImage(){}};this.children.push(x);return x;}
 addSpacer(n){this.children.push({kind:"gap",n});}
 centerAlignContent(){} layoutHorizontally(){this.axis="row";} layoutVertically(){this.axis="column";} setPadding(...p){this.padding=p;}
}
(async()=>{
 const config={widgetFamily:"large"},files=new Map();
 const mem={...fm,fileExists:k=>files.has(k),createDirectory(){},writeString:(k,v)=>files.set(k,v),readString:k=>files.get(k),listContents:()=>[]};
 const ctx={FileManager:{local:()=>mem},Color,Point,Rect,Size,Path,DrawContext,Font,ListWidget:Node,config,LinearGradient:class{},URLScheme:{forRunningScript:()=>"scriptable:///run?scriptName=TIDE"},Device:{screenSize:()=>({width:430})}};
 const args={queryParameters:{}};let shown=null,alertShown=false;ctx.args=args;ctx.QuickLook={present:async im=>{shown=im;}};ctx.Alert=class{addAction(){}async presentAlert(){alertShown=true;}};
 const {widget,showFieldChart,interpolateHourly}=await new AsyncFunction(...Object.keys(ctx),src.slice(0,src.indexOf("const W=await main();"))+"\nreturn {widget,showFieldChart,interpolateHourly}")(...Object.values(ctx));
 const t={referenceAt:Date.parse("2026-12-08T07:38:00+09:00"),referenceDate:"2026-12-08",nowMin:458,graphStart:330,graphEnd:1770,hasGaps:false};
 const levels=[145,142,138,131,119,111,105,109,125,143,151,154,151,137,111,82,56,34,17,14,23,49,86,124,145,153];
 t.hourly=levels.map((level,i)=>({minute:(i+5)*60,level}));t.current=interpolateHourly(t.hourly,t.nowMin);
 t.graphSeries=Array.from({length:97},(_,i)=>{const minute=330+i*15;return{minute,level:interpolateHourly(t.hourly,minute)}});
 t.events=t.graphEvents=[{type:"low",absoluteMinute:607},{type:"high",absoluteMinute:916}];t.nextEvent=t.events[0];
 const S={name:"伊東周辺",area:"静岡・東伊豆",lat:34.9,lon:139.1,code:"IT"},ref={name:"伊東",distanceKm:8};
 const wp={current:{validTime:"2026-12-08T07:00",wind:1.4,windDir:90,windGust:8.7,wave:1.1,waveDir:135,wavePeriod:7.7,sst:18.2,sunrise:"2026-12-08T06:38",sunset:"2026-12-08T16:31"},issues:[],jmaSafety:{state:"stale",areaMatched:true,items:[]}};
 const dates=Array.from({length:7},(_,i)=>"2026-12-"+String(8+i).padStart(2,"0"));
 wp.evidence={weather:{payload:{daily:{time:dates,weather_code:[1,63,63,63,0,63,96],wind_speed_10m_max:[0,4.0,7.1,3.2,8,0,5],precipitation_probability_max:[0,100,85,83,50,0,10]},daily_units:{weather_code:"wmo code",wind_speed_10m_max:"m/s",precipitation_probability_max:"%"}}}};
 wp.evidence.marine={payload:{daily:{time:dates,wave_height_max:[0,1.0,1.6,0.8,2,0,1]},daily_units:{wave_height_max:"m"}}};
 t.planTides={};
 const flatten=n=>[n,...(n.children||[]).flatMap(flatten)];
 function render(tide=t,pack=wp,loc="current"){return widget(tide,pack,S,"","",null,0,loc,ref);}
 const alltext=n=>flatten(n).map(v=>v.value).filter(Boolean), first=t=>flatten(t).find(n=>n.url?.includes('action=chart'));
 async function openChart(tree){
   const uri=first(tree).url;args.queryParameters.snapshot=new URL(uri).searchParams.get('snapshot');shown=null;await showFieldChart();return shown;
 }
 for(const width of [320,375,390,430]){
   ctx.Device.screenSize=()=>({width});const root=render(),rows=flatten(root).filter(n=>n.url?.includes('&day='));
   assert.equal(rows.length,3);assert.equal(new Set(rows.map(r=>flatten(root).find(n=>n.children?.includes(r)))).size,1);
   assert.equal(flatten(root).find(n=>n.children?.includes(rows[0])).axis,'column');
   assert.deepEqual(rows.map(r=>new URL(r.url).searchParams.get('day')),dates.slice(1,4));
   const firstRow=rows[0],items=alltext(firstRow);
   assert.deepEqual(items,['12/9 水','大潮','雨','降水','100%','風','4.0 m/s','波','1.0 m']);
   const groups=firstRow.children.filter(x=>x.kind==='stack');
   assert.equal(groups[0].axis,'column');assert.deepEqual(alltext(groups[0]),['12/9 水','大潮']);
   assert.deepEqual(alltext(groups[1]),['雨','降水','100%']);assert.deepEqual(alltext(groups[2]),['風','4.0 m/s','波','1.0 m']);
   assert.equal(groups[1].axis,'column');assert.equal(groups[2].axis,'column');
   assert(!flatten(root).some(n=>n.ops));assert(first(root));assert(alltext(root).includes('降水確率・風速・波高は日内最大'));
   assert.equal(root.children.at(-1).kind,'gap');assert(!('n' in JSON.parse(JSON.stringify(root.children.at(-1)))));
   const ts=alltext(root);assert(ts.indexOf('釣行予報')<ts.indexOf('次の干潮'));
   assert(ts.includes('雷・波浪　発表状況不明')&&ts.indexOf('情報が古い ›')>ts.indexOf('7日間 ›'));
   const a=flatten(root).filter(n=>n.value==='8.7'||n.value==='1.4');assert.equal(a[0].font.size,a[1].font.size);
   if(process.argv[3])fs.writeFileSync(process.argv[3]+'-'+width+'.json',JSON.stringify(root));
 }
 const warned=render(t,{...wp,jmaSafety:{state:'network',areaMatched:true,items:[{code:'07',severity:3},{code:'14',severity:1}]}});
 const ws=alltext(warned);assert(ws.indexOf('!  波浪警報・雷注意報')>=0&&ws.indexOf('!  波浪警報・雷注意報')<ws.indexOf('釣行予報'));
 const turn={...t,nowMin:1339,events:[{type:'low',absoluteMinute:1351}],nextEvent:{type:'low',absoluteMinute:1351}};
 const tt=alltext(render(turn));assert(tt.includes('次の干潮')&&tt.includes('22:31')&&!tt.some(v=>v.includes('干潮の時間帯')));
 const unknown=alltext(render({...t,nextEvent:null}));assert(unknown.includes('データ不足'));
 assert(flatten(warned).some(n=>n.url==='https://www.jma.go.jp/bosai/warning/'));
 const partial=structuredClone(wp);partial.evidence.weather.payload.daily.precipitation_probability_max=[0,0,null,100,0,0,0];
 partial.evidence.weather.payload.daily.weather_code[2]=99;partial.weatherMeta={cacheState:'fallback',fetchedAt:t.referenceAt,gridLat:35,gridLon:139,gridKm:2};
 partial.evidence.marine.payload.daily.wave_height_max[1]=null;partial.evidence.weather.payload.daily.wind_speed_10m_max[2]=0;
 const partialRoot=render(t,partial),ps=alltext(partialRoot);assert(ps.includes("0.0 m/s")&&!alltext(flatten(partialRoot).find(r=>r.url?.includes("day=2026-12-09"))).includes("1.0 m"));assert(['0%','—','100%','保存予報','強い雷雨・ひょう'].every(v=>ps.includes(v)));
 const no=alltext(render(t,{...wp,evidence:{},jmaSafety:{state:'network',areaMatched:true,items:[]}}));
 assert.equal(no.filter(v=>v==='天気不明').length,3);assert(!no.some(v=>v.includes('発表状況')));
 const img=await openChart(render());assert(img.some(o=>o.text?.includes('伊東'))&&img.some(o=>o.text?.includes('予測潮位'))&&img[0].kind==='rect');
 const chart=img.find(o=>o.kind==='chart').ops;assert(['07:38','干潮 10:07','12/9 00:00'].every(v=>chart.some(o=>o.text===v)));
 const gt={...t,hasGaps:true,graphSeries:t.graphSeries.map((p,i)=>i===22?{...p,level:null}:p)};
 assert.equal((await openChart(render(gt))).find(o=>o.kind==='chart').ops.filter(o=>o.kind==='stroke'&&o.width===4.5).length,2);
 args.queryParameters.snapshot='invalid';shown=null;await showFieldChart();assert(alertShown&&shown===null);
 assert(!flatten(render(null,null,'far')).some(n=>n.url?.includes('action=trip')||n.url?.includes('action=chart')));
 for(const family of ['small','medium']){config.widgetFamily=family;assert(flatten(render()).some(n=>n.ops));}
 if(process.argv[3]){
   // Screenshot-like fixture: the three days all have rain and the same cycle.
   const night={...t,referenceAt:Date.parse("2026-12-08T22:19:00+09:00"),nowMin:1339,nextEvent:{type:"low",absoluteMinute:1351}};
   const nightPack={...wp,current:{...wp.current,validTime:"2026-12-08T22:00",wind:3.9,windGust:3.9,wave:.9},jmaSafety:{state:"network",areaMatched:true,items:[]}};
   config.widgetFamily="large";
   for(const width of [320,375,390,430]){
     ctx.Device.screenSize=()=>({width});
     for(const [label,pack] of [["night",nightPack],["stress",{...partial,jmaSafety:{state:"network",areaMatched:true,items:[{code:"07",severity:3},{code:"14",severity:1}]},issues:["潮位に欠測"]}]]){
       fs.writeFileSync(process.argv[3]+"-"+label+"-"+width+".json",JSON.stringify(render(night,pack)));
     }
   }
 }
 console.log('PASS: prominent chronological rows and fonts at four widths, rain including 0/unknown, actions, bulletin priority/freshness, archived chart with gaps, no wrong-site substitution, compact families.');
})().catch(e=>{console.error(e);process.exit(1)});
