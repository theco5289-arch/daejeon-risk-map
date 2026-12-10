{
const $=s=>document.querySelector(s);
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const cl=v=>Math.max(0,Math.min(1,v));
const GN=['낮음','보통','높음','매우 높음'],GC=['#9fb08f','#e6b64a','#df6b30','#a51f24'];
const SC=['#b8433a','#d99a4a','#8fb79a','#2a7f6f'],TC=['#2a7f6f','#8fb79a','#e6b64a','#a51f24'];
const TH=[.15,.25,.35],HN={flood:'침수',fire:'화재',crowd:'인파 밀집',all:'종합'};
const KC={'생활방범':'#b45309','어린이보호':'#db2777','시설물관리':'#64748b','쓰레기단속':'#65a30d','교통단속':'#0891b2','재난재해':'#dc2626','불법주정차용':'#0f766e','교통 관제용':'#1e3a5f','차량방범용':'#7c3aed','차량방범':'#7c3aed','교통정보수집':'#1e3a5f'};
const RK={'101':'고속국도','102':'도시고속도로','103':'일반국도','104':'특별·광역시도','105':'국가지원지방도','106':'지방도','107':'시·군도'};
const MPP=126128; // 위도 36.3도에서 줌 0 기준 m/px
const st={mode:'all',rain:40,tt:'free',gu:'',sel:null};
let A,G,T,LY,LK,N,map,TRL='';
const D=k=>A._dict[k];
const gradeOf=r=>r>=TH[2]?3:r>=TH[1]?2:r>=TH[0]?1:0;
const tfG=t=>t<3?0:t<5?1:t<7?2:3;
const sG=s=>s>=.65?3:s>=.5?2:s>=.35?1:0;
const fmtT=t=>t?`${+t.slice(4,6)}.${+t.slice(6,8)} ${t.slice(8,10)}:${t.slice(10,12)}`:'';
const stage=r=>r>=70?['심각','#8f1b1f']:r>=50?['경계','#d1452a']:r>=30?['주의','#d9962b']:['관심','#3f7fb0'];
const reach=r=>20+r*2.4;

/* 계산: 지도 식과 표·지표가 같은 값을 쓰도록 한 곳에서 정의 */
function calc(i){
  const r=st.rain,t=st.tt==='rush'?T.tr[i]:A.tf[i],road=cl(1-(t-2)/5),S=A.Sb[i]+.15*road,k=A.E[i]*(1-.6*S);
  const Hfl=cl(cl(1-A.dR[i]/(reach(r)+60))*.7+A.low[i]*.12*cl(r/50)+(A.bf[i]>0?.16:0)*cl(r/60)+A.ug[i]*.28*cl((r-30)/50));
  const R={flood:Hfl*k,fire:A.Hf[i]*k,crowd:A.Hc[i]*k};R.all=Math.max(R.flood,R.fire,R.crowd);
  return {t,road,S,Hfl,R,main:R.flood>=R.fire&&R.flood>=R.crowd?'flood':R.fire>=R.crowd?'fire':'crowd'};
}
const C=x=>['max',0,['min',1,x]];
function colorExpr(){
  const r=st.rain,Tm=['get',st.tt==='rush'?'tr':'tf'];
  if(st.mode==='T')return ['step',Tm,TC[0],3,TC[1],5,TC[2],7,TC[3]];
  const S=['+',['get','Sb'],['*',.15,C(['-',1,['/',['-',Tm,2],5]])]];
  if(st.mode==='S')return ['step',S,SC[0],.35,SC[1],.5,SC[2],.65,SC[3]];
  const k=['*',['get','E'],['-',1,['*',.6,S]]];
  const Hfl=C(['+',['*',.7,C(['-',1,['/',['get','dR'],reach(r)+60]])],['*',['get','low'],.12*cl(r/50)],['*',['get','bs'],.16*cl(r/60)],['*',['get','ug'],.28*cl((r-30)/50)]]);
  const R={flood:['*',Hfl,k],fire:['*',['get','Hf'],k],crowd:['*',['get','Hc'],k]};
  const e=st.mode==='all'?['max',R.flood,R.fire,R.crowd]:R[st.mode];
  return ['step',e,GC[0],TH[0],GC[1],TH[1],GC[2],TH[2],GC[3]];
}
const meters=(m,prop)=>['interpolate',['exponential',2],['zoom'],8,prop?['*',['get',prop],m*256/MPP]:m*256/MPP,20,prop?['*',['get',prop],m*1048576/MPP]:m*1048576/MPP];

function decode(){
  const feats=new Array(N);
  for(let i=0;i<N;i++){
    const f=G[i];let x=f[0]+12700000,y=f[1]+3600000;const ring=[[x/1e5,y/1e5]];
    for(let j=2;j<f.length;j+=2){x+=f[j];y+=f[j+1];ring.push([x/1e5,y/1e5])}
    ring.push(ring[0]);
    feats[i]={type:'Feature',properties:{i,g:A.gu[i],dR:A.dR[i],low:A.low[i],bs:A.bf[i]>0?1:0,ug:A.ug[i],E:A.E[i],Hf:A.Hf[i],Hc:A.Hc[i],Sb:A.Sb[i],tf:A.tf[i],tr:T.tr[i],rg:D('use')[A.use[i]]?1:0},geometry:{type:'Polygon',coordinates:[ring]}};
  }
  return {type:'FeatureCollection',features:feats};
}
const fc=(arr,f)=>({type:'FeatureCollection',features:arr.map(f)});
const pt=(p,props)=>({type:'Feature',properties:props,geometry:{type:'Point',coordinates:p}});

function buildMap(){
  const gu0=LY.gu.flatMap(g=>g.rings[0]);
  const bb=gu0.reduce((b,p)=>[Math.min(b[0],p[0]),Math.min(b[1],p[1]),Math.max(b[2],p[0]),Math.max(b[3],p[1])],[999,999,0,0]);
  map=new maplibregl.Map({container:'map',bounds:bb,fitBoundsOptions:{padding:20},maxZoom:19,minZoom:9,
    customAttribution:'건물: GIS건물통합정보 · 도로망: 국토교통부 표준노드링크 · 소통: 국가교통정보센터 · CCTV: 대전광역시',
    style:{version:8,sources:{osm:{type:'raster',tiles:['https://tile.openstreetmap.org/{z}/{x}/{y}.png'],tileSize:256,maxzoom:19,attribution:'© OpenStreetMap 기여자'}},
      layers:[{id:'bg',type:'background',paint:{'background-color':'#ecebe5'}},{id:'osm',type:'raster',source:'osm',paint:{'raster-saturation':-.85,'raster-opacity':.8}}]}});
  map.addControl(new maplibregl.NavigationControl({showCompass:false}),'top-right');
  map.addControl(new maplibregl.ScaleControl({unit:'metric'}),'bottom-left');
  map.on('load',()=>{
    map.addSource('bld',{type:'geojson',data:decode(),promoteId:'i'});
    map.addSource('gu',{type:'geojson',data:fc(LY.gu,(g,i)=>({type:'Feature',properties:{n:g.n},geometry:{type:'Polygon',coordinates:g.rings}}))});
    map.addSource('riv',{type:'geojson',data:fc(LY.rivers,r=>({type:'Feature',properties:{n:r.n,f:r.f},geometry:{type:'LineString',coordinates:r.c}}))});
    map.addSource('park',{type:'geojson',data:fc(LY.parks,(q,i)=>({type:'Feature',properties:{i,n:q.n},geometry:{type:'Polygon',coordinates:[q.c]}}))});
    map.addSource('ug',{type:'geojson',data:fc(LY.ug,(u,i)=>({type:'Feature',properties:{i,n:u.n},geometry:{type:'LineString',coordinates:u.c}}))});
    map.addSource('links',{type:'geojson',data:fc(LK,(l,i)=>({type:'Feature',properties:{i,v:T.v[l.id]??-1},geometry:{type:'LineString',coordinates:l.c}}))});
    map.addSource('cctv',{type:'geojson',data:fc(LY.cctv,(c,i)=>pt(c.p,{i,c:KC[c.kind]||'#1e3a5f'}))});
    map.addSource('fire',{type:'geojson',data:fc(LY.fire,(f,i)=>pt(f.p,{i}))});
    map.addSource('sta',{type:'geojson',data:fc(LY.stations,(s,i)=>pt(s.p,{i,sub:s.sub?1:0}))});
    map.addSource('shel',{type:'geojson',data:fc(LY.shelters,(s,i)=>pt(s.p,{i}))});
    map.addSource('aux',{type:'geojson',data:fc([],x=>x)});
    const L=(o,before)=>map.addLayer(o,before);
    L({id:'park',type:'fill',source:'park',paint:{'fill-color':'#7fb37a','fill-opacity':.35}});
    L({id:'floodz',type:'line',source:'riv',layout:{'line-cap':'round','line-join':'round'},paint:{'line-color':'#3b7db6','line-opacity':.18,'line-width':meters(2*reach(st.rain),'f')}});
    L({id:'riv',type:'line',source:'riv',paint:{'line-color':'#3b7db6','line-width':['interpolate',['linear'],['zoom'],10,1,16,4]}});
    L({id:'links',type:'line',source:'links',minzoom:11,layout:{visibility:'none','line-cap':'round'},paint:{'line-width':['interpolate',['linear'],['zoom'],11,1.5,17,6],'line-color':['case',['<',['get','v'],0],'#94a3b8',['>=',['get','v'],30],'#2a9d5c',['>=',['get','v'],15],'#e0a030','#c62f2a'],'line-opacity':.85}});
    L({id:'bld',type:'fill',source:'bld',paint:{'fill-color':colorExpr(),'fill-opacity':fillOp(),'fill-outline-color':'rgba(0,0,0,.25)'}});
    L({id:'bld-sel',type:'line',source:'bld',filter:['==',['get','i'],-1],paint:{'line-color':'#d4482c','line-width':3}});
    L({id:'gu',type:'line',source:'gu',paint:{'line-color':'#15202b','line-width':2,'line-dasharray':[3,2],'line-opacity':.7}});
    L({id:'ug',type:'line',source:'ug',paint:{'line-color':ugColor(),'line-width':['interpolate',['linear'],['zoom'],12,3,17,12],'line-opacity':.75}});
    L({id:'aux',type:'line',source:'aux',paint:{'line-color':'#d4482c','line-width':2.5,'line-dasharray':[2,2]}});
    L({id:'shel-r',type:'circle',source:'shel',layout:{visibility:'none'},paint:{'circle-radius':meters(500),'circle-color':'#2a8a63','circle-opacity':.06,'circle-stroke-color':'#2a8a63','circle-stroke-width':1,'circle-stroke-opacity':.5}});
    L({id:'shel',type:'circle',source:'shel',layout:{visibility:'none'},paint:{'circle-radius':6,'circle-color':'#2a8a63','circle-stroke-color':'#fff','circle-stroke-width':2}});
    L({id:'sta',type:'circle',source:'sta',paint:{'circle-radius':['case',['==',['get','sub'],1],6,8],'circle-color':['case',['==',['get','sub'],1],'#2f6db3','#15202b'],'circle-stroke-color':'#fff','circle-stroke-width':2}});
    L({id:'fire',type:'circle',source:'fire',paint:{'circle-radius':8,'circle-color':'#c2410c','circle-stroke-color':'#fff','circle-stroke-width':2.5}});
    L({id:'cctv',type:'circle',source:'cctv',minzoom:11,paint:{'circle-radius':['interpolate',['linear'],['zoom'],11,2.5,16,6],'circle-color':['get','c'],'circle-stroke-color':'#fff','circle-stroke-width':1.2}});
    const CLICK=['cctv','fire','sta','shel','ug','links','bld','park'];
    map.on('click',e=>{
      const f=map.queryRenderedFeatures(e.point,{layers:CLICK.filter(l=>map.getLayer(l)&&map.getLayoutProperty(l,'visibility')!=='none')});
      if(!f.length){select(null);return}
      f.sort((a,b)=>CLICK.indexOf(a.layer.id)-CLICK.indexOf(b.layer.id));
      const x=f[0];select(x.layer.id==='bld'?{k:'b',i:x.properties.i}:{k:x.layer.id,i:x.properties.i});
    });
    map.on('mousemove',e=>{map.getCanvas().style.cursor=map.queryRenderedFeatures(e.point,{layers:CLICK.filter(l=>map.getLayoutProperty(l,'visibility')!=='none')}).length?'pointer':''});
    $('#loading').remove();refresh();
  });
}
const fillOp=()=>st.gu?['case',['==',['get','g'],D('gu').indexOf(st.gu)],['case',['==',['get','rg'],1],.88,.45],.12]:['case',['==',['get','rg'],1],.88,.45];
const ugColor=()=>st.rain>=50?'#2f6db3':st.rain>=30?'#8a6fb0':'#b9a7d6';

function refresh(full=true){
  if(map&&map.getLayer('bld')){
    map.setPaintProperty('bld','fill-color',colorExpr());
    map.setPaintProperty('bld','fill-opacity',fillOp());
    map.setPaintProperty('floodz','line-width',meters(2*reach(st.rain),'f'));
    map.setPaintProperty('ug','line-color',ugColor());
  }
  legend();if(full){kpis();table()}detail();
}
function stats(){
  const gi=st.gu?D('gu').indexOf(st.gu):-1,m=st.mode==='S'||st.mode==='T'?'all':st.mode;
  let n=0,hi=0,over=0,sumS=0;const top=[];
  for(let i=0;i<N;i++){
    if(gi>=0&&A.gu[i]!==gi)continue;
    const c=calc(i),r=c.R[m];n++;sumS+=c.S;if(r>=TH[1])hi++;if(c.t>5)over++;
    if(top.length<12||r>top[top.length-1][1]){top.push([i,r,c]);top.sort((a,b)=>b[1]-a[1]);if(top.length>12)top.pop()}
  }
  return {n,hi,over,avgS:sumS/Math.max(n,1),top,m};
}
let S0=null;
function kpis(){
  S0=stats();const [sn,scol]=stage(st.rain),s=S0;
  const k=[['n',s.n.toLocaleString(),(st.gu||'3개 구')+' 건물'],['hi',s.hi.toLocaleString(),`${HN[s.m]} 위험 높음 이상`],['far',Math.round(s.over/Math.max(s.n,1)*100)+'%','소방 도달 5분 초과'],['s',(s.avgS*100).toFixed(1),'평균 안전점수 S'],['st',`<span class="stage" style="background:${scol}">${sn}</span>`,'강우 경보 단계 (가정)']];
  $('#kpis').innerHTML=k.map(x=>`<button class="kpi" data-kpi="${x[0]}"><b>${x[1]}</b><span>${x[2]}</span></button>`).join('');
}
function table(){
  const s=S0;
  $('#tsub').textContent=`${st.gu||'동·중·서구'} ${HN[s.m]} 위험지수 상위 12개 건물. 행을 누르면 지도에서 해당 건물로 이동한다`;
  $('#tbody').innerHTML=s.top.map(([i,r,c])=>`<tr data-i="${i}"><td><span class="dot" style="background:${GC[gradeOf(r)]}"></span>${esc(bname(i))}</td><td>${D('gu')[A.gu[i]]}</td><td>${esc(D('cls')[A.cls[i]])}</td><td>${HN[c.main]}</td><td class="n">${(r*100).toFixed(1)}</td><td class="n">${(c.S*100).toFixed(1)}</td><td class="n">${c.t.toFixed(1)}분</td></tr>`).join('');
}
function legend(){
  const S=st.mode==='S',Tm=st.mode==='T';
  $('#legend').innerHTML=(S?SC:Tm?TC:GC).map(c=>`<i style="background:${c}"></i>`).join('');
  $('#lgname').textContent=S?'안전점수 S':Tm?'소방 도달시간':HN[st.mode]+' 위험지수';
  $('#lglo').textContent=S?'35 미만':Tm?'3분 미만':'낮음';$('#lghi').textContent=S?'65 이상':Tm?'7분 이상':'매우 높음';
}
const bname=i=>A.nm[i]||(D('dong')[A.dong[i]].replace('대전광역시 ','')+' '+A.jb[i]).trim();
const bar=(lab,v,c)=>`<div class="row"><span>${lab}</span><div class="bar"><i style="width:${(cl(v)*100).toFixed(1)}%;background:${c}"></i></div><em>${(v*100).toFixed(0)}</em></div>`;
const hc=v=>GC[v>=.75?3:v>=.5?2:v>=.25?1:0];

function select(s){
  st.sel=s;
  map.setFilter('bld-sel',['==',['get','i'],s&&s.k==='b'?s.i:-1]);
  const aux=[];
  if(s&&s.k==='b'){const c=centroid(s.i),sh=LY.shelters[A.shi[s.i]];aux.push({type:'Feature',properties:{},geometry:{type:'LineString',coordinates:[c,sh.p]}})}
  map.getSource('aux').setData({type:'FeatureCollection',features:aux});
  detail();
}
function centroid(i){const f=G[i];let x=f[0]+12700000,y=f[1]+3600000,sx=x,sy=y,n=1;for(let j=2;j<f.length;j+=2){x+=f[j];y+=f[j+1];sx+=x;sy+=y;n++}return [sx/n/1e5,sy/n/1e5]}

function detail(){
  const d=$('#detail'),s=st.sel;let h='';
  if(!s){
    h=`<h2>상세 정보</h2><h3>지도에서 대상을 선택</h3><p class="sub">건물, CCTV, 소방서, 역, 대피소, 지하상가, 공원, 도로 링크를 누르면 이 자리에 상세 정보가 나온다. 상단 지표 카드도 누를 수 있다.</p>
    <dl class="facts"><dt>범위</dt><dd>대전 동구·중구·서구</dd><dt>건물</dt><dd>${N.toLocaleString()}동 (GIS건물통합정보)</dd><dt>대장 미연계</dt><dd>${A.use.filter(u=>!D('use')[u]).length.toLocaleString()}동</dd><dt>CCTV</dt><dd>${LY.cctv.length.toLocaleString()}곳 · 카메라 ${LY.cctv.reduce((a,c)=>a+(c.cam||1),0).toLocaleString()}대</dd><dt>설치목적</dt><dd>${Object.keys(KC).map(k=>[k,LY.cctv.filter(c=>c.kind===k).length]).filter(x=>x[1]).map(([k,n])=>`<span class="dot" style="background:${KC[k]}"></span>${k} ${n.toLocaleString()}`).join('<br>')}</dd><dt>소방서</dt><dd>${LY.fire.length}곳 (OSM 등록분)</dd><dt>대피소</dt><dd>${LY.shelters.length}곳 (가상)</dd><dt>소통정보</dt><dd>${TRL} 수집 · 링크 ${Object.keys(T.v).length.toLocaleString()}개</dd></dl>
    <p class="formula">흐리게 보이는 건물은 건축물대장 속성이 연계되지 않은 건물이다. 마우스 휠로 확대하고 끌어서 옮긴다.</p>`;
  }else if(s.k==='b'){
    const i=s.i,c=calc(i),m=st.mode==='S'||st.mode==='T'?'all':st.mode,g=gradeOf(c.R[m]),fsI=st.tt==='rush'?T.fs2[i]:A.fs[i],reg=!!D('use')[A.use[i]];
    h=`<h2>건물 · ${D('gu')[A.gu[i]]}</h2><h3>${esc(bname(i))}</h3><div class="sub">${esc(D('dong')[A.dong[i]])} ${esc(A.jb[i])}</div><div class="sub">${reg?esc(D('use')[A.use[i]])+' · '+esc(D('st')[A.st[i]]):'건축물대장 속성 없음'} · 지상 ${A.fl[i]||'−'}층 · 지하 ${A.bf[i]}층</div>
    <span class="grade" style="background:${GC[g]}">${HN[m]} 위험 ${GN[g]} · ${(c.R[m]*100).toFixed(1)}</span>
    <div class="rows"><h2>재해위험 H (0~100)</h2>${bar('침수',c.Hfl,hc(c.Hfl))}${bar('화재',A.Hf[i],hc(A.Hf[i]))}${bar('인파 밀집',A.Hc[i],hc(A.Hc[i]))}${bar('노출 E',A.E[i],'#7b8794')}</div>
    <div class="rows"><h2>안전점수 S = ${(c.S*100).toFixed(1)}</h2>${bar('대피소 ×0.30',A.sh[i],'var(--good)')}${bar('대중교통 ×0.20',A.trn[i],'var(--good)')}${bar('공원 ×0.15',A.pk[i],'var(--good)')}${bar('CCTV ×0.20',A.mon[i],'var(--good)')}${bar('소방 도달 ×0.15',c.road,'var(--good)')}</div>
    <dl class="facts"><dt>소방 도달</dt><dd>약 ${c.t.toFixed(1)}분 (${st.tt==='rush'?TRL+' 소통':'제한속도'}) · ${esc(LY.fire[fsI]?.name)}</dd><dt>도달시간 비교</dt><dd>제한속도 ${A.tf[i].toFixed(1)}분 / ${TRL} 소통 ${T.tr[i].toFixed(1)}분</dd><dt>사용승인</dt><dd>${A.yr[i]?A.yr[i]+'년 (경과 '+(2026-A.yr[i])+'년)':'정보 없음'}</dd><dt>연면적</dt><dd>${A.gfa[i].toLocaleString()}㎡${A.gfaReal[i]?'':' (추정)'}</dd><dt>가까운 하천</dt><dd>${esc(D('riv')[A.riv[i]])} · 유효거리 ${A.dR[i].toLocaleString()}m</dd><dt>가까운 역</dt><dd>약 ${A.dSub[i].toLocaleString()}m</dd><dt>CCTV 카메라 (200m)</dt><dd>${A.nC[i].toLocaleString()}대</dd><dt>가상 대피소</dt><dd>${LY.shelters[A.shi[i]].id} · 약 ${A.dS[i].toLocaleString()}m</dd><dt>지하상가 인접</dt><dd>${A.ug[i]?'예':'아니오'}</dd></dl>
    <p class="formula">하천 유효거리는 실제 거리를 하천 규모 계수로 나눈 값이다. R = H × E × (1 − 0.6 × S), 침수 H는 강우 ${st.rain}mm/h 기준이다.</p>`;
  }else if(s.k==='cctv'){
    const c=LY.cctv[s.i],api=c.src==='api';
    const nm=c.kind==='교통 관제용'?c.no.replace(/^[\d.]+\s*/,''):c.kind==='불법주정차용'?((c.no.match(/\[([^\]]+)\]/)||[])[1]||c.no):api?c.no:(c.adr||c.no);
    h=`<h2>CCTV · <span class="dot" style="background:${KC[c.kind]||'#555'}"></span>${esc(c.kind)}</h2><h3>${esc(nm)}</h3><div class="sub">${esc(c.adr)}</div><dl class="facts"><dt>관리기관</dt><dd>${esc(c.org)}</dd><dt>관리번호</dt><dd>${esc(c.no)}</dd>${c.cam?`<dt>카메라</dt><dd>${c.cam}대</dd>`:''}${c.px?`<dt>화소</dt><dd>${esc(c.px)}</dd>`:''}${c.dir?`<dt>촬영방면</dt><dd>${esc(c.dir)}</dd>`:''}${c.ym?`<dt>설치연월</dt><dd>${esc(c.ym)}</dd>`:''}${c.police?`<dt>관할</dt><dd>${esc(c.police)}</dd>`:''}${c.dt?`<dt>기준일</dt><dd>${esc(c.dt)}</dd>`:''}</dl><p class="formula">${api?'대전광역시 '+esc(c.kind)+' CCTV API(공공데이터포털, 2026.12.10 조회)':'행정안전부 전국CCTV표준데이터(대전광역시)'} 위치다. 안전점수 CCTV 항목은 건물 반경 200m 안의 카메라 대수를 합쳐 4대 이상이면 만점으로 둔다.</p>`;
  }else if(s.k==='fire'){
    const f=LY.fire[s.i],cnt=(st.tt==='rush'?T.fs2:A.fs).filter(x=>x===s.i).length;
    h=`<h2>소방서 · 안전센터 (OSM)</h2><h3>${esc(f.name)}</h3><dl class="facts"><dt>담당 건물</dt><dd>${cnt.toLocaleString()}동 (${st.tt==='rush'?'소통':'제한속도'} 기준 최단 출동)</dd></dl><p class="formula">OSM에 등록된 위치다. 각 건물까지 표준노드링크를 따라 가장 빨리 도착하는 곳을 담당으로 계산했다. 실제 관할 구역과는 다를 수 있다.</p>`;
  }else if(s.k==='sta'){
    const x=LY.stations[s.i];h=`<h2>${x.sub?'도시철도역 (1호선)':'철도역'}</h2><h3>${esc(x.n)}역</h3><p class="sub">OSM 위치다. 대중교통 항목은 가장 가까운 역까지 900m를 0점으로 정규화하고, 인파 밀집 위험은 대전역·서대전역과 지하철역에 가까울수록 커지게 했다.</p>`;
  }else if(s.k==='shel'){
    const x=LY.shelters[s.i],n=A.shi.filter(v=>v===s.i).length;h=`<h2>대피소 (가상)</h2><h3>대피소 ${x.id}</h3><dl class="facts"><dt>수용 인원</dt><dd>${x.cap.toLocaleString()}명 (가정)</dd><dt>배정 건물</dt><dd>${n.toLocaleString()}동</dd></dl><p class="formula">1.5km 격자 위에 임의로 둔 위치다. 행정안전부 대피소 목록으로 교체해야 한다.</p>`;
  }else if(s.k==='ug'){
    h=`<h2>지하공간 (개략)</h2><h3>${esc(LY.ug[s.i].n)}</h3><p class="sub">중앙로 도로선을 따라 역 주변 구간으로 그린 개략 위치다. 강우 30mm/h 이상이면 인접 건물 침수 위험에 가산되고, 50mm/h 이상에서 침수 우려로 표시된다. 현재 ${st.rain>=50?'침수 우려':st.rain>=30?'주의':'평상'} 상태다.</p>`;
  }else if(s.k==='links'){
    const l=LK[s.i],v=T.v[l.id];h=`<h2>표준링크</h2><h3>${esc(l.nm||'이름 없는 도로')} · ${l.id}</h3><p class="sub">${RK[l.rk]||l.rk} · ${l.ln}차로 · 제한속도 ${l.spd}km/h · 길이 ${Math.round(l.len)}m</p><dl class="facts"><dt>통행속도</dt><dd>${v==null?'소통정보 없음':v+'km/h ('+(v>=30?'원활':v>=15?'서행':'정체')+')'}</dd><dt>기준 시각</dt><dd>${TRL}</dd></dl>`;
  }else if(s.k==='park'){
    h=`<h2>공원 (OSM)</h2><h3>${esc(LY.parks[s.i].n||'이름 없는 공원')}</h3><p class="sub">면적 2,000㎡ 이상 공원을 일시 대피 공간으로 보고, 중심까지 500m를 0점으로 하는 안전점수 공원 항목에 반영한다.</p>`;
  }else if(s.k==='kpi'){
    const kp={n:['건물 수','GIS건물통합정보','국가공간정보포털 GIS건물통합정보(2026.12.09)에서 대전 동구·중구·서구 건물을 모두 넣었다. 건축물대장과 연계되지 않은 건물은 용도·층수가 비어 있어 흐리게 표시했다.'],hi:['위험 높음 이상','등급 기준',`위험지수 ${TH[1]*100} 이상을 높음, ${TH[2]*100} 이상을 매우 높음으로 둔다. 경계값은 테스트용이다.`],far:['소방 도달시간','5분 기준','OSM에 등록된 소방서·119안전센터에서 표준노드링크를 따라 도달하는 시간이 5분을 넘는 건물 비율이다. 출동 준비시간과 긴급차량 우선 통행은 반영하지 않았다.'],s:['평균 안전점수','S 공식','0.30·대피소 + 0.20·교통 + 0.15·공원 + 0.20·CCTV + 0.15·소방 도달'],st:['강우 경보 단계','가정 기준','30mm/h 미만 관심, 30 이상 주의, 50 이상 경계, 70 이상 심각으로 임의 설정했다. 기상청 특보 기준과 다르다.']}[s.i];
    if(kp)h=`<h2>${kp[0]}</h2><h3>${kp[1]}</h3><p class="sub">${kp[2]}</p>`;
  }
  d.innerHTML=h;
}

/* 조작 */
const press=(sel,x)=>document.querySelectorAll(sel).forEach(y=>y.setAttribute('aria-pressed',y===x));
$('#modes').addEventListener('click',e=>{const b=e.target.closest('button');if(!b||!A)return;st.mode=b.dataset.m;press('#modes button',b);refresh()});
document.querySelectorAll('[data-tt]').forEach(x=>x.addEventListener('click',()=>{if(!A)return;st.tt=x.dataset.tt;press('[data-tt]',x);refresh()}));
$('#gus').addEventListener('click',e=>{const b=e.target.closest('button');if(!b||!A)return;st.gu=b.dataset.g;press('#gus button',b);refresh();
  const ring=st.gu?LY.gu.find(g=>g.n===st.gu).rings[0]:LY.gu.flatMap(g=>g.rings[0]);
  const bb=ring.reduce((b,p)=>[Math.min(b[0],p[0]),Math.min(b[1],p[1]),Math.max(b[2],p[0]),Math.max(b[3],p[1])],[999,999,0,0]);map.fitBounds(bb,{padding:20})});
let rt=null;
$('#rain').addEventListener('input',e=>{st.rain=+e.target.value;$('#rainv').textContent=st.rain;if(!A)return;refresh(false);clearTimeout(rt);rt=setTimeout(()=>{kpis();table()},250)});
const LAYERS={floodz:['floodz'],gu:['gu'],links:['links'],cctv:['cctv'],fire:['fire'],shel:['shel','shel-r'],sta:['sta'],park:['park'],ug:['ug']};
document.querySelectorAll('[data-l]').forEach(c=>c.addEventListener('change',()=>{if(!map)return;(LAYERS[c.dataset.l]||[]).forEach(id=>map.setLayoutProperty(id,'visibility',c.checked?'visible':'none'))}));
$('#tbody').addEventListener('click',e=>{const r=e.target.closest('tr');if(!r)return;const i=+r.dataset.i;select({k:'b',i});map.flyTo({center:centroid(i),zoom:17});$('#map').scrollIntoView({block:'nearest',behavior:'smooth'})});
$('#kpis').addEventListener('click',e=>{const k=e.target.closest('[data-kpi]');if(!k)return;st.sel={k:'kpi',i:k.dataset.kpi};detail()});

/* 불러오기 */
const files=['attr','geo','traffic','layers','links'];let done=0;
Promise.all(files.map(n=>fetch(`data/${n}.json`,{cache:'no-cache'}).then(r=>{if(!r.ok)throw new Error(n);return r.json()}).then(j=>{done++;$('#loading')&&($('#loading').textContent=`지도 데이터를 불러오는 중이다 (${done}/${files.length})`);return j})))
.then(([a,g,t,l,k])=>{A=a;G=g;T=t;LY=l;LK=k;N=G.length;TRL=fmtT(T.t);document.querySelectorAll('.trl').forEach(e=>e.textContent=TRL);buildMap()})
.catch(err=>{$('#loading').textContent='지도 데이터를 불러오지 못했다. 새로고침해 보세요.';console.error(err)});
}
