{
const $=s=>document.querySelector(s);
const svg=$('#map');
const clamp=v=>Math.max(0,Math.min(1,v));
const dist=(a,b)=>Math.hypot(a[0]-b[0],a[1]-b[1]);
const dSeg=(p,a,b)=>{const dx=b[0]-a[0],dy=b[1]-a[1],l=dx*dx+dy*dy;let t=l?((p[0]-a[0])*dx+(p[1]-a[1])*dy)/l:0;t=Math.max(0,Math.min(1,t));return Math.hypot(p[0]-a[0]-t*dx,p[1]-a[1]-t*dy)};
const dLine=(p,pts)=>{let m=1e9;for(let i=1;i<pts.length;i++)m=Math.min(m,dSeg(p,pts[i-1],pts[i]));return m};
const dLines=(p,ls)=>{let m=1e9;for(const l of ls)m=Math.min(m,dLine(p,l));return m};
const len=pts=>{let s=0;for(let i=1;i<pts.length;i++)s+=dist(pts[i-1],pts[i]);return s};
const polyArea=pts=>{let a=0;for(let i=0;i<pts.length-1;i++)a+=pts[i][0]*pts[i+1][1]-pts[i+1][0]*pts[i][1];return Math.abs(a/2)};
const cent=pts=>{let a=0,x=0,y=0;for(let i=0;i<pts.length-1;i++){const f=pts[i][0]*pts[i+1][1]-pts[i+1][0]*pts[i][1];a+=f;x+=(pts[i][0]+pts[i+1][0])*f;y+=(pts[i][1]+pts[i+1][1])*f}return a?[x/(3*a),y/(3*a)]:pts[0]};
let seed=11;const rnd=()=>{seed=(seed*16807)%2147483647;return (seed-1)/2147483646};
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const P=pts=>pts.map((p,i)=>(i?'L':'M')+p[0]+' '+p[1]).join('');

const KC={'교통 관제용':'#1e3a5f','차량방범용':'#7c3aed','불법주정차용':'#0f766e'};
let D,BL,NET,CCT,TR,TRL='';
const fmtT=t=>t?`${+t.slice(4,6)}.${+t.slice(6,8)} ${t.slice(8,10)}:${t.slice(10,12)}`:'';
let BW,BH,B=[],SH=[],CC=[],UG=[],riverL=[],trainSt,subSt=[];
const useF={상가:.20,주거:.12,숙박:.22,업무:.08,교육:.06,의료:.10,공공:.06,종교:.08,산업:.20,미상:.12};
const crowdU={상가:.12,주거:0,숙박:.05,업무:.05,교육:.04,의료:.05,공공:.05,종교:.04,산업:0,미상:0};
const stF=t=>/목구조/.test(t)?.25:/벽돌|블록|조적|석구조/.test(t)?.15:/경량철골/.test(t)?.15:/철골구조/.test(t)?.10:/콘크리트/.test(t)?.03:.12;
function classify(u){
  if(!u)return '미상';
  if(/주택/.test(u))return '주거';
  if(/근린|판매|위락/.test(u))return '상가';
  if(/숙박/.test(u))return '숙박';
  if(/업무|방송/.test(u))return '업무';
  if(/교육|수련/.test(u))return '교육';
  if(/의료/.test(u))return '의료';
  if(/종교/.test(u))return '종교';
  if(/창고|공장|자동차|위험물/.test(u))return '산업';
  return '공공';
}
function build(){
  BW=D.bw;BH=D.bh;
  riverL=D.river.filter(r=>/대전천|대동천/.test(r.n)).map(r=>r.p);
  trainSt=D.stations.find(s=>!s.sub)||D.stations[0];
  subSt=D.stations.filter(s=>s.sub);
  const jo=subSt.find(s=>s.n==='중앙로'),dj=subSt.find(s=>s.n==='대전역');
  const jr=D.roads.filter(r=>r.n==='중앙로'&&r.c<=1);
  const seg=(c,rad)=>jr.flatMap(r=>{const o=[];let cur=[];for(const p of r.p){if(dist(p,c)<rad)cur.push(p);else{if(cur.length>1)o.push(cur);cur=[]}}if(cur.length>1)o.push(cur);return o}).sort((a,b)=>len(b)-len(a))[0];
  UG=[];
  if(jo){const s=seg(jo.p,330);if(s)UG.push({n:'중앙로지하상가',p:s})}
  if(dj){const s=seg(dj.p,170);if(s)UG.push({n:'대전역 지하상가',p:s})}
  // 가상 대피소: 격자 위 임의 위치
  const gx=[.15,.5,.85],gy=[.2,.75];let i=0;
  for(const y of gy)for(const x of gx){i++;SH.push({id:'S'+i,p:[Math.round(BW*x+(rnd()-.5)*120),Math.round(BH*y+(rnd()-.5)*120)],cap:[800,1200,1500,2000,2600][Math.floor(rnd()*5)]})}
  CC=CCT.items.map((c,j)=>({id:'C'+String(j+1).padStart(3,'0'),...c}));
  const mains=D.roads.filter(r=>r.c<=1);
  const parks=D.parks.map(q=>({n:q.n,p:q.p,c:cent(q.p)}));D.parksC=parks;
  B=BL.map((b,j)=>{
    const use=classify(b.use),reg=!!b.use;
    const fl=b.fl>0?b.fl:1,gfa=b.gfa>0?b.gfa:(b.ba>0?b.ba*fl:polyArea(b.p)*fl);
    return {id:'B'+j,ix:j,c:cent(b.p),poly:b.p,raw:b,use,reg,floors:fl,flEst:!(b.fl>0),bsmt:b.bf>0,gfa,year:b.yr,
      name:b.nm?(b.nm+(b.dong&&b.dong!==b.nm?' '+b.dong:'')):(b.adr||'주소 없음')};
  });
  // 격자 색인으로 이웃 계산
  const G={},gk=(x,y)=>Math.floor(x/60)+','+Math.floor(y/60);
  B.forEach(b=>{const k=gk(...b.c);(G[k]||(G[k]=[])).push(b)});
  const near=(c,r)=>{const o=[],gx=Math.floor(c[0]/60),gy=Math.floor(c[1]/60),n=Math.ceil(r/60);for(let i=-n;i<=n;i++)for(let j=-n;j<=n;j++){const a=G[(gx+i)+','+(gy+j)];if(a)for(const b of a)if(dist(b.c,c)<r)o.push(b)}return o};
  const lg=Math.log10(Math.max(...B.map(b=>b.gfa))+10);
  B.forEach(b=>{
    b.dR=dLines(b.c,riverL);
    b.ug=UG.some(u=>dLine(b.c,u.p)<60);
    b.dense=Math.min(1,(near(b.c,30).length-1)/10);
    let best=null,bd=1e9;SH.forEach(s=>{const d=dist(b.c,s.p);if(d<bd){bd=d;best=s}});
    b.shel=best;b.dShel=bd;
    b.dSub=Math.min(...D.stations.map(s=>dist(b.c,s.p)));
    b.dPark=parks.length?Math.min(...parks.map(q=>dist(b.c,q.c))):9999;
    b.nC=CC.filter(c=>dist(c.p,b.c)<200).length;
    b.dRoad=dLines(b.c,mains.map(r=>r.p));
    b.Sp={shelter:clamp(1-b.dShel/600),transit:clamp(1-b.dSub/900),park:clamp(1-b.dPark/500),monitor:Math.min(1,b.nC/2)};setTT(b);
    b.E=clamp(Math.log10(b.gfa+10)/lg);
    b.low=clamp(1-b.dR/320);
    const age=b.year?clamp((2026-b.year)/50):.5;
    b.Hfire=clamp(.32*age+stF(b.raw.st)+useF[b.use]*.8+.08*clamp(b.floors/12)+.2*b.dense);
    b.Hcrowd=clamp(.8*Math.exp(-dist(b.c,trainSt.p)/380)+(b.ug?.24:0)+crowdU[b.use]*clamp(b.gfa/3000));
  });
}
function setTT(b){const r=st.tt==='rush';b.tf=r?TR.tr[b.ix]:b.raw.tf;b.fs=NET.fire[r?TR.fs2[b.ix]:b.raw.fs];const s=b.Sp;s.road=clamp(1-(b.tf-2)/5);b.S=.30*s.shelter+.20*s.transit+.15*s.park+.20*s.monitor+.15*s.road}
const reach=rain=>20+rain*2.4;
function evalAll(rain){
  B.forEach(b=>{
    const base=clamp(1-b.dR/(reach(rain)+60));
    b.Hflood=clamp(base*.7+b.low*.12*clamp(rain/50)+(b.bsmt?.16:0)*clamp(rain/60)+(b.ug?.28:0)*clamp((rain-30)/50));
    const k=b.E*(1-.6*b.S);
    b.R={flood:b.Hflood*k,fire:b.Hfire*k,crowd:b.Hcrowd*k};
    b.R.all=Math.max(b.R.flood,b.R.fire,b.R.crowd);
    b.main=b.R.flood>=b.R.fire&&b.R.flood>=b.R.crowd?'flood':b.R.fire>=b.R.crowd?'fire':'crowd';
  });
}
const TH=[.15,.25,.35];
const gradeOf=r=>r>=TH[2]?3:r>=TH[1]?2:r>=TH[0]?1:0;
window.__model={build,evalAll,gradeOf,get B(){return B}};

const GN=['낮음','보통','높음','매우 높음'],GC=['#9fb08f','#e6b64a','#df6b30','#a51f24'];
const SC=['#b8433a','#d99a4a','#8fb79a','#2a7f6f'];
const HN={flood:'침수',fire:'화재',crowd:'인파 밀집',all:'종합',T:'종합'};
const st={mode:'all',rain:40,sel:null,selx:null,lay:{bg:1,floodz:1,ug:1,shel:1,reach:0,cctv:1,park:1,net:0},tt:'free'};
const TC=['#2a7f6f','#8fb79a','#e6b64a','#a51f24'];const tfG=t=>t<3?0:t<5?1:t<7?2:3;
const colB=b=>st.mode==='S'?SC[b.S>=.65?3:b.S>=.5?2:b.S>=.35?1:0]:st.mode==='T'?TC[tfG(b.tf)]:GC[gradeOf(b.R[st.mode])];
const RK={'101':'고속국도','102':'도시고속도로','103':'일반국도','104':'특별·광역시도','105':'국가지원지방도','106':'지방도','107':'시·군도'};
const stage=r=>r>=70?['심각','#8f1b1f']:r>=50?['경계','#d1452a']:r>=30?['주의','#d9962b']:['관심','#3f7fb0'];
const RW=[22,16,11,7,4,2.2];
function labelAt(pts,txt,size){
  let best=0,bi=1;for(let i=1;i<pts.length;i++){const l=dist(pts[i-1],pts[i]);if(l>best){best=l;bi=i}}
  const a=pts[bi-1],b=pts[bi];if(best<size*txt.length*.9)return '';
  let ang=Math.atan2(b[1]-a[1],b[0]-a[0])*180/Math.PI;if(ang>90)ang-=180;if(ang<-90)ang+=180;
  const x=(a[0]+b[0])/2,y=(a[1]+b[1])/2;
  return `<text class="lbl" style="font-size:${size}px" transform="translate(${x.toFixed(0)} ${y.toFixed(0)}) rotate(${ang.toFixed(1)})" text-anchor="middle" dy="${size*.35}">${esc(txt)}</text>`;
}
function makeBase(){
  let h='';
  h+=D.water.map(p=>`<path d="${P(p)}Z" fill="var(--water)" fill-opacity=".55" data-k="river"/>`).join('');
  const rs=[...D.roads].sort((a,b)=>b.c-a.c);
  h+=rs.filter(r=>r.c>=4).map(r=>`<path d="${P(r.p)}" stroke="var(--road)" stroke-width="${RW[r.c]}" fill="none" stroke-linecap="round" opacity="${r.c===5?.7:1}" ${r.c===5?'stroke-dasharray="6 4"':''}/>`).join('');
  h+=rs.filter(r=>r.c<4).map(r=>`<path d="${P(r.p)}" stroke="var(--line)" stroke-width="${RW[r.c]+2.5}" fill="none" stroke-linecap="round"/>`).join('');
  h+=rs.filter(r=>r.c<4).map(r=>`<path d="${P(r.p)}" stroke="var(--road)" stroke-width="${RW[r.c]}" fill="none" stroke-linecap="round" stroke-linejoin="round"/>`).join('');
  h+=D.river.map(r=>`<path d="${P(r.p)}" stroke="var(--water)" stroke-width="${r.k==='river'?6:4}" fill="none" stroke-linecap="round" data-k="river" data-id="${esc(r.n)}"/>`).join('');
  h+=D.rail.map(l=>`<path d="${P(l)}" stroke="var(--mute)" stroke-width="2.4" fill="none"/>`).join('');
  return h;
}
function labels(){
  let h='';
  const seen=new Set(),want=['대전로','중앙로','대종로','대흥로','우암로','중교로','보문로','계족로','동서대로'];
  const byName={};D.roads.forEach(r=>{if(r.c<=1&&want.includes(r.n)){if(!byName[r.n]||len(r.p)>len(byName[r.n]))byName[r.n]=r.p}});
  for(const n in byName)h+=labelAt(byName[n],n,22);
  const rv={};D.river.forEach(r=>{if(r.n&&(!rv[r.n]||len(r.p)>len(rv[r.n])))rv[r.n]=r.p});
  for(const n in rv)if(/대전천|대동천/.test(n))h+=labelAt(rv[n],n,24);
  D.parksC.forEach(q=>{if(q.n)h+=`<text class="lbl" style="font-size:18px" x="${q.c[0].toFixed(0)}" y="${q.c[1].toFixed(0)}" text-anchor="middle">${esc(q.n)}</text>`});
  D.stations.forEach(s=>{h+=`<text class="lbl big" style="font-size:${s.sub?22:30}px" x="${s.p[0]}" y="${s.p[1]-(s.sub?22:34)}" text-anchor="middle">${esc(s.sub?s.n+'역':s.n+'역 (철도)')}</text>`});
  return h;
}
let blG=null;
function draw(){
  const L=st.lay;
  let o1='';
  if(L.floodz)o1+=riverL.map(l=>`<path d="${P(l)}" stroke="var(--water)" stroke-opacity=".2" stroke-width="${(reach(st.rain)*2).toFixed(0)}" fill="none" stroke-linecap="round" stroke-linejoin="round" data-k="floodz"/>`).join('');
  if(L.park)o1+=D.parksC.map((q,i)=>`<path d="${P(q.p)}Z" fill="#7fb37a" fill-opacity=".5" data-k="park" data-id="${i}"/>`).join('');
  if(L.ug)o1+=UG.map((u,i)=>`<path d="${P(u.p)}" stroke="${st.rain>=50?'#2f6db3':'#8a6fb0'}" stroke-width="16" stroke-opacity=".7" fill="none" stroke-linecap="round" stroke-dasharray="${st.rain>=30?'none':'14 8'}" data-k="ug" data-id="${i}"/>`).join('');
  if(L.reach)o1+=SH.map(s=>`<circle cx="${s.p[0]}" cy="${s.p[1]}" r="500" fill="var(--good)" fill-opacity=".05" stroke="var(--good)" stroke-opacity=".5" stroke-width="2" stroke-dasharray="8 6" pointer-events="none"/>`).join('');
  if(L.net)o1+=NET.links.map((l,i)=>`<path d="${P(l.p)}" stroke="${l.v==null?'#94a3b8':l.v>=30?'#2a9d5c':l.v>=15?'#e0a030':'#c62f2a'}" stroke-width="${Math.max(2,Math.min(l.ln,6)*1.6)}" stroke-opacity=".75" fill="none" stroke-linecap="round" data-k="link" data-id="${i}" class="${st.sel==='link'&&+st.selx===i?'sel':''}"/>`).join('');
  $('#ov1').innerHTML=o1;
  if(!blG){blG=$('#bl');blG.innerHTML=B.map(b=>`<path class="bd" data-k="b" data-id="${b.id}" d="${P(b.poly)}Z"/>`).join('')}
  const els=blG.children;
  for(let i=0;i<B.length;i++){const e=els[i],b=B[i];e.setAttribute('fill',colB(b));e.classList.toggle('sel',st.sel===b.id);e.classList.toggle('nr',!b.reg)}
  let h='';
  const sb=st.sel&&st.sel[0]==='B'?B.find(b=>b.id===st.sel):null;
  if(sb)h+=`<path d="M${sb.c}L${sb.shel.p}" stroke="var(--acc)" stroke-width="4" stroke-dasharray="10 8" fill="none" pointer-events="none"/>`;
  h+=D.exits.map(p=>`<rect x="${p[0]-4}" y="${p[1]-4}" width="8" height="8" fill="#2f6db3" pointer-events="none"/>`).join('');
  if(L.cctv)h+=CC.map(c=>`<g data-k="cctv" data-id="${c.id}" transform="translate(${c.p[0]} ${c.p[1]})"><circle r="200" fill="#2f6db3" fill-opacity=".05" stroke="#2f6db3" stroke-opacity=".35" stroke-width="2" stroke-dasharray="6 6" pointer-events="none"/><rect x="-16" y="-11" width="24" height="22" rx="4" fill="${KC[c.kind]||'#1e3a5f'}" stroke="#fff" stroke-width="2.5" class="${st.sel===c.id?'sel':''}"/><path d="M8 -6 L18 -11 L18 11 L8 6Z" fill="${KC[c.kind]||'#1e3a5f'}" stroke="#fff" stroke-width="2.5"/></g>`).join('');
  if(L.shel)h+=SH.map(s=>`<g data-k="shel" data-id="${s.id}" transform="translate(${s.p[0]} ${s.p[1]})"><path d="M0 -22 L20 14 L-20 14Z" fill="var(--good)" stroke="#fff" stroke-width="3" class="${st.sel===s.id?'sel':''}"/><text y="9" text-anchor="middle" font-size="16" fill="#fff" font-weight="700" pointer-events="none">${s.id.slice(1)}</text></g>`).join('');
  h+=D.stations.map((s,i)=>s.sub?`<g data-k="sub" data-id="${i}"><circle cx="${s.p[0]}" cy="${s.p[1]}" r="15" fill="#2f6db3" stroke="#fff" stroke-width="4"/></g>`:`<g data-k="station" data-id="${i}"><rect x="${s.p[0]-34}" y="${s.p[1]-22}" width="68" height="44" rx="6" fill="var(--ink)"/></g>`).join('');
  h+=NET.fire.filter(f=>f.p[0]>-30&&f.p[0]<BW+30&&f.p[1]>-30&&f.p[1]<BH+30).map(f=>{const i=NET.fire.indexOf(f);return `<g data-k="fs" data-id="${i}" transform="translate(${f.p[0]} ${f.p[1]})"><rect x="-18" y="-18" width="36" height="36" rx="6" fill="#c2410c" stroke="#fff" stroke-width="3"/><text y="7" text-anchor="middle" font-size="18" font-weight="700" fill="#fff" pointer-events="none">119</text></g>`}).join('');
  h+=lbls;
  $('#ov2').innerHTML=h;
}
let lbls='';
function kpis(){
  const m=st.mode==='S'||st.mode==='T'?'all':st.mode;
  const hi=B.filter(b=>gradeOf(b.R[m])>=2).length,far=B.filter(b=>b.tf>5).length;
  const avgS=B.reduce((a,b)=>a+b.S,0)/B.length,[sn,scol]=stage(st.rain);
  const k=[['n',B.length.toLocaleString(),'분석 건물 (GIS건물통합)'],['hi',hi.toLocaleString(),`${HN[m]} 위험 높음 이상`],['far',Math.round(far/B.length*100)+'%','소방 도달 5분 초과'],['s',(avgS*100).toFixed(1),'평균 안전점수 S'],['st',`<span class="stage" style="background:${scol}">${sn}</span>`,'강우 경보 단계 (가정)']];
  $('#kpis').innerHTML=k.map(x=>`<button class="kpi" data-kpi="${x[0]}"><b>${x[1]}</b><span>${x[2]}</span></button>`).join('');
}
function legend(){
  if(st.mode==='T'){$('#legend').innerHTML=TC.map(c=>`<i style="background:${c}"></i>`).join('');$('#lgname').textContent='소방 도달시간';$('#lglo').textContent='3분 미만';$('#lghi').textContent='7분 이상';return}
  const S=st.mode==='S';
  $('#legend').innerHTML=(S?SC:GC).map(c=>`<i style="background:${c}"></i>`).join('');
  $('#lgname').textContent=S?'안전점수 S':HN[st.mode]+' 위험지수';$('#lglo').textContent=S?'35 미만':'낮음';$('#lghi').textContent=S?'65 이상':'매우 높음';
}
function table(){
  const m=st.mode==='S'||st.mode==='T'?'all':st.mode,rows=[...B].sort((a,b)=>b.R[m]-a.R[m]).slice(0,12);
  $('#tsub').textContent=`${HN[m]} 위험지수가 높은 상위 12개 건물. 행을 누르면 지도에서 해당 건물을 선택한다`;
  $('#tbody').innerHTML=rows.map(b=>`<tr data-id="${b.id}"><td><span class="dot" style="background:${GC[gradeOf(b.R[m])]}"></span>${esc(b.name)}</td><td>${b.use}</td><td>${HN[b.main]}</td><td class="n">${(b.R[m]*100).toFixed(1)}</td><td class="n">${(b.S*100).toFixed(1)}</td><td class="n">${b.shel.id} · ${Math.round(b.dShel)}m</td></tr>`).join('');
}
const bar=(lab,v,c)=>`<div class="row"><span>${lab}</span><div class="bar"><i style="width:${(v*100).toFixed(1)}%;background:${c}"></i></div><em>${(v*100).toFixed(0)}</em></div>`;
const hc=v=>GC[v>=.75?3:v>=.5?2:v>=.25?1:0];
function detail(){
  const d=$('#detail'),id=st.sel;let h='';
  if(!id){
    h=`<h2>상세 정보</h2><h3>지도에서 대상을 선택</h3><p class="sub">건물, 대피소, CCTV, 하천, 지하상가, 역, 공원을 누르면 이 자리에 상세 정보가 나온다. 상단 지표 카드도 누를 수 있다.</p>
    <dl class="facts"><dt>범위</dt><dd>약 2.2 × 1.9km</dd><dt>도로</dt><dd>${D.roads.length}개 구간 (OSM)</dd><dt>건물</dt><dd>${B.length.toLocaleString()}동 (GIS건물통합정보)</dd><dt>대장 미연계</dt><dd>${B.filter(b=>!b.reg).length.toLocaleString()}동</dd><dt>대피소</dt><dd>${SH.length}개소 (가상)</dd><dt>CCTV</dt><dd>${Object.keys(KC).map(k=>k+' '+CC.filter(c=>c.kind===k).length+'대').join(' · ')}</dd></dl>
    <p class="formula">건물 외곽선과 속성은 국가공간정보포털 GIS건물통합정보(2026.12.09), 도로·하천·역은 OSM이다. 빗금처럼 흐린 건물은 건축물대장 속성이 연계되지 않은 건물이다. 마우스 휠이나 우측 상단 버튼으로 확대하고, 끌어서 지도를 옮긴다.</p>`;
  }else if(id[0]==='B'){
    const b=B.find(x=>x.id===id),m=st.mode==='S'||st.mode==='T'?'all':st.mode,g=gradeOf(b.R[m]);
    const r=b.raw;
    h=`<h2>건물</h2><h3>${esc(b.name)}</h3><div class="sub">${esc(r.adr)}</div><div class="sub">${b.reg?esc(r.use)+' · '+esc(r.st):'건축물대장 속성 없음'} · 지상 ${b.floors}층${b.flEst?' (값 없음, 1층 가정)':''} · 지하 ${r.bf}층</div>
    <span class="grade" style="background:${GC[g]}">${HN[m]} 위험 ${GN[g]} · ${(b.R[m]*100).toFixed(1)}</span>
    <div class="rows"><h2>재해위험 H (0~100)</h2>${bar('침수',b.Hflood,hc(b.Hflood))}${bar('화재',b.Hfire,hc(b.Hfire))}${bar('인파 밀집',b.Hcrowd,hc(b.Hcrowd))}${bar('노출 E',b.E,'#7b8794')}</div>
    <div class="rows"><h2>안전점수 S = ${(b.S*100).toFixed(1)}</h2>${bar('대피소 ×0.30',b.Sp.shelter,'var(--good)')}${bar('대중교통 ×0.20',b.Sp.transit,'var(--good)')}${bar('공원 ×0.15',b.Sp.park,'var(--good)')}${bar('CCTV ×0.20',b.Sp.monitor,'var(--good)')}${bar('소방 도달 ×0.15',b.Sp.road,'var(--good)')}</div>
    <dl class="facts"><dt>소방 도달</dt><dd>약 ${b.tf.toFixed(1)}분 (${st.tt==='rush'?TRL+' 소통':'제한속도'}) · ${esc(b.fs.name)}</dd><dt>도달시간 비교</dt><dd>제한속도 ${b.raw.tf.toFixed(1)}분 / ${TRL} 소통 ${TR.tr[b.ix].toFixed(1)}분</dd><dt>사용승인</dt><dd>${b.year?b.year+'년 (경과 '+(2026-b.year)+'년)':'정보 없음'}</dd><dt>건축면적</dt><dd>${r.ba?r.ba.toLocaleString()+'㎡':'−'}</dd><dt>연면적</dt><dd>${r.gfa?r.gfa.toLocaleString()+'㎡':'− (추정 '+Math.round(b.gfa).toLocaleString()+'㎡)'}</dd><dt>최근접 대피소</dt><dd>${b.shel.id} · 약 ${Math.round(b.dShel)}m (직선)</dd><dt>하천 거리</dt><dd>약 ${Math.round(b.dR)}m</dd><dt>최근접 역</dt><dd>약 ${Math.round(b.dSub)}m</dd><dt>CCTV (100m)</dt><dd>${b.nC}대</dd><dt>지하상가 인접</dt><dd>${b.ug?'예':'아니오'}</dd></dl>
    <p class="formula">건물 속성은 GIS건물통합정보 값이다. 화재 H는 경과연수·구조·용도·층수·밀집도, 침수 H는 하천 거리·지하층·강우(${st.rain}mm/h)로 계산한다. R = H × E × (1 − 0.6 × S).</p>`;
  }else if(id[0]==='S'&&SH.find(s=>s.id===id)){
    const s=SH.find(x=>x.id===id),as=B.filter(b=>b.shel===s),pop=as.reduce((a,b)=>a+b.gfa/(b.use==='주거'?30:15),0);
    h=`<h2>대피소 (가상)</h2><h3>대피소 ${s.id}</h3><div class="sub">위치와 수용 인원은 임의로 둔 값이다</div>
    <dl class="facts"><dt>수용 인원</dt><dd>${s.cap.toLocaleString()}명 (가정)</dd><dt>배정 건물</dt><dd>${as.length}동</dd><dt>추정 대피 수요</dt><dd>약 ${Math.round(pop).toLocaleString()}명</dd><dt>수용률</dt><dd>${Math.round(pop/s.cap*100)}%</dd><dt>평균 거리</dt><dd>${as.length?Math.round(as.reduce((a,b)=>a+b.dShel,0)/as.length):0}m</dd></dl>
    <p class="formula">배정 건물은 직선거리로 가장 가까운 대피소 기준이다. 대피 수요는 연면적을 1인당 면적(주거 30㎡, 기타 15㎡)으로 나눈 근사값이며 검증 대상이다.</p>`;
  }else if(id[0]==='C'&&id.length>2){
    const c=CC.find(x=>x.id===id),nm=c.kind==='교통 관제용'?c.no.replace(/^[\d.]+\s*/,''):c.kind==='불법주정차용'?((c.no.match(/\[([^\]]+)\]/)||[])[1]||c.no):c.no;
    h=`<h2>CCTV (${esc(c.kind)})</h2><h3>${esc(nm)}</h3><div class="sub">${esc(c.adr)}</div><dl class="facts"><dt>관리기관</dt><dd>${esc(c.org)}</dd><dt>관리번호</dt><dd>${esc(c.no)}</dd>${c.police?`<dt>관할</dt><dd>${esc(c.police)}</dd>`:''}<dt>반경 200m 건물</dt><dd>${B.filter(b=>dist(b.c,c.p)<200).length.toLocaleString()}동</dd></dl><p class="formula">대전광역시 ${esc(c.kind)} CCTV(공공데이터포털, 2026.12.10 조회) 위치다. 안전점수 S_monitor는 건물 반경 200m 안의 교통 관제용·차량방범용·불법주정차용 CCTV를 합쳐 1대면 0.5, 2대 이상이면 1로 둔다. 골목 단위 생활방범 CCTV는 아직 들어 있지 않다.${c.kind==='불법주정차용'?' 불법주정차 단속 지점은 소방차 진입이 막힐 수 있는 곳으로도 볼 수 있다.':''}</p>`;
  }else if(id.startsWith('k:')){
    const kp={n:['분석 건물','GIS건물통합정보',`국가공간정보포털 GIS건물통합정보(대전, 2026.12.09 기준)에서 지도 범위에 걸치는 건물을 잘라 썼다. 이 중 ${B.filter(b=>!b.reg).length.toLocaleString()}동은 건축물대장 속성이 연계되지 않아 용도·층수를 알 수 없다.`],hi:['위험 높음 이상','등급 기준',`위험지수 ${TH[1]*100} 이상을 높음, ${TH[2]*100} 이상을 매우 높음으로 둔다. 경계값은 테스트용이다.`],far:['소방 도달시간','5분 기준','표준노드링크 도로망에서 OSM에 등록된 소방서로부터 제한속도로 달린다고 가정해 계산한 도달시간이 5분을 넘는 건물 비율이다. 출동 준비시간, 신호, 실제 소통 상황은 반영하지 않았고, 중부소방서와 119안전센터 상당수가 OSM에 없어 실제보다 길게 나온다.'],s:['평균 안전점수','S 공식','0.30·대피소 + 0.20·교통 + 0.15·공원 + 0.20·CCTV + 0.15·도로'],st:['강우 경보 단계','가정 기준','30mm/h 미만 관심, 30 이상 주의, 50 이상 경계, 70 이상 심각으로 임의 설정했다. 기상청 특보 기준과 다르다.']}[id.slice(2)];
    if(kp)h=`<h2>${kp[0]}</h2><h3>${kp[1]}</h3><p class="sub">${kp[2]}</p>`;
  }else{
    const x=st.selx;
    const info={
      river:['하천',x||'하천',`OSM 하천 중심선 기준으로 침수 예상 폭을 하천 중심에서 약 ${Math.round(reach(st.rain))}m로 잡았다(강우 ${st.rain}mm/h). 실제 범위는 홍수위험지도로 교체해야 한다.`],
      floodz:['침수 예상 범위','하천 중심선 버퍼',`대전천·대동천 중심선에서 강우량에 비례해 넓어지는 단순 버퍼다(현재 약 ${Math.round(reach(st.rain))}m). 지형(DEM)과 배수 용량은 반영하지 않았다.`],
      station:['철도역',(D.stations[+x]?.n||'')+'역','KTX·일반철도역이다(OSM). 인파 밀집 재해위험은 이 지점에서 멀어질수록 줄어들도록 설정했다.'],
      sub:['도시철도역',(D.stations[+x]?.n||'')+'역 (1호선)','위치는 OSM 데이터다. S_transit은 가장 가까운 역까지 900m를 0점 기준으로 정규화한다. 파란 작은 사각형은 OSM 출입구다.'],
      ug:['지하공간',UG[+x]?.n||'',`중앙로 도로선을 따라 역 주변 구간으로 그린 개략 위치다. 강우 30mm/h 이상이면 인접 건물 침수 위험에 가산되고, 50mm/h 이상에서 침수 우려 구간으로 표시된다. 현재 ${st.rain>=50?'침수 우려':st.rain>=30?'주의':'평상'} 상태다.`],
      link:['표준링크',NET.links[+x]?(NET.links[+x].nm||'이름 없는 도로')+' · '+NET.links[+x].id:'',(()=>{const l=NET.links[+x];return l?`${RK[l.rk]||l.rk} · ${l.ln}차로 · 제한속도 ${l.spd}km/h · 링크 길이 ${Math.round(l.len)}m · 시점 ${l.f} → 종점 ${l.t}. ${l.v==null?'이 링크는 국가교통정보센터 소통정보가 없다.':'통행속도 '+l.v+'km/h (${TR.t.slice(0,4)}.${TRL} 국가교통정보센터 소통정보, '+(l.v>=30?'원활':l.v>=15?'서행':'정체')+').'} 도로 속성은 국토교통부 표준노드링크(2026.12.01) 값이다.`:''})()],
      fs:['소방서 (OSM)',NET.fire[+x]?.name||'','OSM에 등록된 소방서 위치다. 이 소방서에서 표준노드링크를 따라 각 건물까지 걸리는 시간을 계산해 안전점수의 소방 도달 항목에 쓴다.'],
      park:['공원·녹지',D.parksC[+x]?.n||'이름 없는 녹지 (OSM)','일시 대피 공간으로 보고 S_park에 반영한다. 500m를 0점 기준으로 정규화한다.']}[id];
    if(info)h=`<h2>${info[0]}</h2><h3>${esc(info[1])}</h3><p class="sub">${info[2]}</p>`;
  }
  d.innerHTML=h;
}
const W0=127.4165,N0=36.3395,KX=Math.cos((36.3225+36.3395)/2*Math.PI/180)*111320,KY=110574;
const lx=lon=>(lon-W0)*KX,ly=lat=>(N0-lat)*KY;
const t2lon=(x,z)=>x/2**z*360-180,t2lat=(y,z)=>{const n=Math.PI-2*Math.PI*y/2**z;return 180/Math.PI*Math.atan(.5*(Math.exp(n)-Math.exp(-n)))};
function drawBg(){
  const g=$('#bg');if(!st.lay.bg){g.innerHTML='';$('#basev').style.opacity=1;return}
  const z=17,lon2x=lon=>Math.floor((lon+180)/360*2**z),lat2y=lat=>{const r=lat*Math.PI/180;return Math.floor((1-Math.log(Math.tan(r)+1/Math.cos(r))/Math.PI)/2*2**z)};
  const x0=lon2x(127.4165),x1=lon2x(127.4415),y0=lat2y(36.3395),y1=lat2y(36.3225);let h='';
  for(let x=x0;x<=x1;x++)for(let y=y0;y<=y1;y++){const a=lx(t2lon(x,z)),b=ly(t2lat(y,z)),c=lx(t2lon(x+1,z)),d=ly(t2lat(y+1,z));
    h+=`<image href="https://tile.openstreetmap.org/${z}/${x}/${y}.png" x="${a.toFixed(1)}" y="${b.toFixed(1)}" width="${(c-a+.6).toFixed(1)}" height="${(d-b+.6).toFixed(1)}" preserveAspectRatio="none"/>`}
  g.innerHTML=`<g style="filter:grayscale(.85) contrast(.9)" opacity=".75">${h}</g>`;$('#basev').style.opacity=.25;
}
function all(){evalAll(st.rain);draw();kpis();legend();table();detail()}

let moved=false;
svg.addEventListener('click',e=>{
  if(moved||!D)return;
  const t=e.target.closest('[data-k]');
  if(!t){st.sel=null;st.selx=null;draw();detail();return}
  const k=t.dataset.k,i=t.dataset.id;
  if(k==='b'||k==='shel'||k==='cctv'){st.sel=i;st.selx=null}else{st.sel=k;st.selx=i}
  draw();detail();
});
$('#tbody').addEventListener('click',e=>{const r=e.target.closest('tr');if(!r)return;st.sel=r.dataset.id;draw();detail();svg.scrollIntoView({block:'nearest',behavior:'smooth'})});
$('#kpis').addEventListener('click',e=>{const k=e.target.closest('[data-kpi]');if(!k)return;st.sel='k:'+k.dataset.kpi;detail()});
$('#modes').addEventListener('click',e=>{const b=e.target.closest('button');if(!b||!D)return;st.mode=b.dataset.m;document.querySelectorAll('#modes button').forEach(x=>x.setAttribute('aria-pressed',x===b));draw();kpis();legend();table();detail()});
document.querySelectorAll('[data-tt]').forEach(x=>x.addEventListener('click',()=>{st.tt=x.dataset.tt;document.querySelectorAll('[data-tt]').forEach(y=>y.setAttribute('aria-pressed',y===x));if(D){B.forEach(setTT);all()}}));
$('#rain').addEventListener('input',e=>{st.rain=+e.target.value;$('#rainv').textContent=st.rain;if(D)all()});
document.querySelectorAll('[data-l]').forEach(c=>c.addEventListener('change',()=>{st.lay[c.dataset.l]=c.checked?1:0;if(D){if(c.dataset.l==='bg')drawBg();draw()}}));

let V0,V;
const setV=()=>svg.setAttribute('viewBox',`${V.x} ${V.y} ${V.w} ${V.h}`);
const zoom=(f,cx,cy)=>{const nw=Math.min(V0.w,Math.max(300,V.w*f)),r=nw/V.w;cx??=V.x+V.w/2;cy??=V.y+V.h/2;V={x:cx-(cx-V.x)*r,y:cy-(cy-V.y)*r,w:nw,h:nw*V0.h/V0.w};setV()};
const toSvg=e=>{const r=svg.getBoundingClientRect(),s=Math.max(V.w/r.width,V.h/r.height),ox=(r.width-V.w/s)/2,oy=(r.height-V.h/s)/2;return [V.x+(e.clientX-r.left-ox)*s,V.y+(e.clientY-r.top-oy)*s,s]};
svg.addEventListener('wheel',e=>{if(!V)return;e.preventDefault();const [x,y]=toSvg(e);zoom(e.deltaY>0?1.15:1/1.15,x,y)},{passive:false});
let drag=null;
svg.addEventListener('pointerdown',e=>{if(!V)return;drag={x:e.clientX,y:e.clientY,v:{...V},s:toSvg(e)[2]};moved=false});
window.addEventListener('pointermove',e=>{if(!drag)return;const dx=e.clientX-drag.x,dy=e.clientY-drag.y;if(Math.abs(dx)+Math.abs(dy)>4){moved=true;svg.classList.add('drag')}if(moved){V.x=drag.v.x-dx*drag.s;V.y=drag.v.y-dy*drag.s;setV()}});
window.addEventListener('pointerup',()=>{drag=null;svg.classList.remove('drag');setTimeout(()=>moved=false,0)});
$('#zin').onclick=()=>V&&zoom(1/1.3);$('#zout').onclick=()=>V&&zoom(1.3);$('#zre').onclick=()=>{if(V0){V={...V0};setV()}};

$('#detail').innerHTML='<h2>불러오는 중</h2><p class="sub">OSM 데이터를 읽고 있다</p>';
Promise.all(['data','bld','net','cctv','traffic'].map(n=>fetch(`data/${n}.json`,{cache:'no-cache'}).then(r=>r.json()))).then(j=>{
  D=j[0];BL=j[1];NET=j[2];CCT=j[3];TR=j[4];TRL=fmtT(TR.t);NET.links.forEach(l=>{const v=TR.v[l.id];l.v=v==null?null:v});document.querySelectorAll('.trl').forEach(e=>e.textContent=TRL);build();V0={x:0,y:0,w:BW,h:BH};V={...V0};setV();svg.innerHTML=`<g id="bg"></g><g id="basev">${makeBase()}</g><g id="ov1"></g><g id="bl" stroke="rgba(0,0,0,.3)" stroke-width=".7"></g><g id="ov2"></g>`;lbls=labels();drawBg();all();
}).catch(err=>{$('#detail').innerHTML='<h2>오류</h2><p class="sub">지도 데이터를 불러오지 못했다.</p>';console.error(err)});
}
