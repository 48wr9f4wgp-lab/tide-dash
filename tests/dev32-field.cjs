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
 const {widget,guideSummary,interpolateHourly}=await new AsyncFunction(...Object.keys(ctx),src.slice(0,src.indexOf("const W=await main();"))+"\nreturn {widget,guideSummary,interpolateHourly}")(...Object.values(ctx));
 const t={referenceAt:Date.parse("2026-12-08T07:38:00+09:00"),referenceDate:"2026-12-08",nowMin:458,graphStart:330,graphEnd:1770,hasGaps:false};
 const levels=[145,142,138,131,119,111,105,109,125,143,151,154,151,137,111,82,56,34,17,14,23,49,86,124,145,153];
 t.hourly=levels.map((level,i)=>({minute:(i+5)*60,level}));t.current=interpolateHourly(t.hourly,t.nowMin);
 t.graphSeries=Array.from({length:97},(_,i)=>{const minute=330+i*15;return{minute,level:interpolateHourly(t.hourly,minute)}});
 t.events=t.graphEvents=[{type:"low",absoluteMinute:607},{type:"high",absoluteMinute:916}];t.nextEvent=t.events[0];
 const S={name:"伊東周辺",area:"静岡・東伊豆",lat:34.9,lon:139.1,code:"IT"},ref={name:"伊東",distanceKm:8};
 const wp={current:{validTime:"2026-12-08T07:00",wind:1.4,windDir:90,windGust:8.7,wave:1.1,waveDir:135,wavePeriod:7.7,sst:18.2,sunrise:"2026-12-08T06:38",sunset:"2026-12-08T16:31"},issues:[],jmaSafety:{state:"stale",areaMatched:true,items:[]}};
 const dates=Array.from({length:7},(_,i)=>"2026-12-"+String(8+i).padStart(2,"0"));
 wp.evidence={weather:{payload:{daily:{time:dates,weather_code:[1,65,2,3,0,63,96]},daily_units:{weather_code:"wmo code"}}}};
 t.planTides={};
 const flatten=n=>[n,...(n.children||[]).flatMap(flatten)];
 function render(tide=t,pack=wp,loc="current"){return widget(tide,pack,S,"","",null,0,loc,ref);}
 for(const width of [320,375,390,430]){
 ctx.Device.screenSize=()=>({width});const tree=render(),image=flatten(tree).find(n=>n.ops);
 assert(image.imageSize.width<=({320:264,375:292,390:310,430:336})[width]);
 }
 const w=render(),all=flatten(w),str=all.map(n=>n.value||"").join("|");
 assert(str.includes("発表状況不明")&&str.indexOf("情報が古い")<str.indexOf("予測潮位"));
 const current=all.filter(n=>n.value),v=a=>current.find(n=>n.value===a);
 assert(v("8.7")&&v("7.7")&&v("8.7").font.size===v("1.4").font.size&&!str.includes("あと")&&v("釣行カレンダー"));
 assert.equal(all.filter(n=>n.url?.includes("action=trip")&&n.url.includes("&day=")).length,3);
 assert(all.some(n=>n.url?.includes("day=2026-12-09"))&&v("強い雨"));
 assert(all.some(n=>n.url==="https://www.jma.go.jp/bosai/warning/")); assert(all.some(n=>n.url?.includes("snapshot=")));
 assert(!str.includes("dev.32"));const summary=guideSummary({t,wp,r:{station:S,tideRef:ref},version:"0.20.0-dev.32"});assert(summary.includes("dev.32")&&summary.includes("06:38")&&summary.includes("確認できません"));
 const graph=all.find(n=>n.ops).ops;assert(graph.some(o=>o.text==="干潮 10:07"));assert(graph.some(o=>o.text==="12/9 00:00"));assert(graph.some(o=>o.text==="07:38"));assert(graph.filter(o=>o.kind==="text").every(o=>o.rect.y>=0&&o.rect.y+o.rect.h<=216));
 const gap={...t,hasGaps:true,graphSeries:t.graphSeries.map((p,i)=>i===24?{...p,level:null}:p)};assert(flatten(render(gap)).find(n=>n.ops).ops.filter(o=>o.kind==="stroke"&&o.width===4.5).length===2);
 for(const [state,areaMatched,items,expected] of [["network",true,[],null],["cached",false,[],"取得できず"],["network",true,[{code:"07",severity:3},{code:"14",severity:1}],"波浪警報・雷注意報"],["fallback",true,[{code:"16"}],"保存：波浪注意報"],["unsupported",false,[],"区域未対応"]]){
 const ns=flatten(render(t,{...wp,jmaSafety:{state,areaMatched,items}}));assert(expected?ns.some(n=>n.value?.includes(expected)):!ns.some(n=>n.url?.includes("jma.go.jp")));}
 const missing=flatten(render(t,{current:{},issues:["天気取得不可"],jmaSafety:null}));assert(missing.some(o=>o.value==="—")&&!missing.some(o=>o.value?.includes("null")));
 const blocked=flatten(render(null,null,"far"));assert(!blocked.some(n=>n.ops)&&blocked.some(n=>n.value==="釣り地点を選ぶ"));
 for(const f of ["small","medium"]){config.widgetFamily=f;assert(flatten(render()).some(n=>n.ops));}
 if(process.argv[3])fs.writeFileSync(process.argv[3],JSON.stringify(w));
 console.log("PASS: large field hierarchy, trip strip and snapshot timestamp, saved detail, official warning link, multiple/unknown warnings, gaps, missing weather, location block, compact rendering");
})().catch(e=>{console.error(e);process.exit(1)});
