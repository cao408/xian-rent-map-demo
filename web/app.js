'use strict';
const $=id=>document.getElementById(id);
const icons={
 grid:'<rect x="3" y="3" width="7" height="7"/><rect x="14" y="3" width="7" height="7"/><rect x="3" y="14" width="7" height="7"/><rect x="14" y="14" width="7" height="7"/>',
 draw:'<path d="m5 6 12-3 4 13-13 5z"/><rect x="3.5" y="4.5" width="3" height="3" fill="currentColor"/><rect x="19.5" y="14.5" width="3" height="3" fill="currentColor"/>',
 dual:'<rect x="2" y="4" width="20" height="16"/><path d="M12 4v16M5 12h4m6 0h4"/>',
 route:'<rect x="3" y="3" width="4" height="4"/><rect x="17" y="17" width="4" height="4"/><path d="M7 5h10v7H7v7h10"/>',
 plot:'<path d="M3 3v18h18M7 14l5-6 4 3 5-6"/>',
 cost:'<rect x="4" y="2" width="16" height="20"/><path d="M8 6h8m-8 5h1m3 0h1m3 0h.1M8 16h1m3 0h1m3 0h.1"/>',
 review:'<path d="M12 2 4 5v6l8 11 8-11V5zM8 12l3 3 5-6"/>',
 search:'<circle cx="10" cy="10" r="6.5"/><path d="m15 15 6 6"/>',
 filter:'<path d="M3 6h6m4 0h8M3 18h11m4 0h3"/><rect x="9" y="4" width="4" height="4"/><rect x="14" y="16" width="4" height="4"/>',
 info:'<rect x="3" y="3" width="18" height="18"/><path d="M12 11v5m0-9v.5"/>',
 rail:'<rect x="5" y="3" width="14" height="16"/><path d="M5 12h14M9 15.5h.1m5.9 0h.1M9 19l-2 2m8-2 2 2M12 3v9"/>',
 layers:'<path d="M12 3 2 8l10 5L22 8 12 3ZM2 12l10 5 10-5M2 16l10 5 10-5"/>',
 home:'<rect x="5" y="5" width="14" height="14"/><path d="M12 2v3m0 14v3M2 12h3m14 0h3"/><rect x="10.5" y="10.5" width="3" height="3" fill="currentColor"/>',
 all:'<path d="M4 9V4h5m6 0h5v5M4 15v5h5m6 0h5v-5"/>',
 play:'<path fill="currentColor" stroke="none" d="M7 4v16l13-8z"/>',
 pause:'<path d="M8 5v14m8-14v14" stroke-width="4"/>',
 pin:'<path d="M12 2 20 10l-8 12L4 10z"/><rect x="10.5" y="8.5" width="3" height="3" fill="currentColor"/>',
 table:'<rect x="3" y="4" width="18" height="16"/><path d="M3 10h18M3 15h18M10 10v10"/>',
 chevron:'<path d="m9 6 6 6-6 6"/>'
};
const icon=(key,size=16)=>'<svg width="'+size+'" height="'+size+'" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-linecap="square" stroke-linejoin="miter" stroke-width="1.7" aria-hidden="true">'+icons[key]+'</svg>';
for(const el of document.querySelectorAll('[data-icon]'))el.innerHTML=icon(el.dataset.icon);
const esc=v=>String(v).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;').replaceAll("'","&#39;");
const opt=(value,label)=>'<option value="'+esc(value)+'">'+esc(label)+'</option>';
const unique=xs=>[...new Set(xs)];
const amount=n=>n.toLocaleString('zh-CN');
const price=n=>n==null?'—':n.toFixed(1);
const scope=RENT.scope,rows=RENT.rows.map(project);
let mode='all',hallWeight=scope.hallWeight;
let weighting={mode:'sample',weights:Object.create(null)};
const eligible=r=>QualityTools.enabled(r)&&(weighting.mode!=='custom'||weighting.weights[r.source]!==0);
window.decisionRows=()=>rows.filter(eligible);
QualityTools.init(rows);
const dateRange=scope.start.replaceAll('-','.')+' – '+scope.end.replaceAll('-','.');
const months=[];
for(let d=new Date(scope.start.slice(0,7)+'-01T00:00:00Z');d.toISOString().slice(0,7)<=scope.end.slice(0,7);d.setUTCMonth(d.getUTCMonth()+1)){
  months.push(d.toISOString().slice(0,7));
}
function dateLabel(m){
  if(!m)return dateRange;
  const first=m===months[0]?Number(scope.start.slice(8)):1;
  const max=new Date(Date.UTC(+m.slice(0,4),+m.slice(5),0)).getUTCDate();
  const last=m===months.at(-1)?Number(scope.end.slice(8)):max;
  return m.slice(0,4)+' 年 '+Number(m.slice(5))+' 月'+(first!==1||last!==max?' '+first+'–'+last+' 日':'');
}
const typeGroups=[['全部类型',null],['市场成交',['市场成交']],['市场挂牌',['市场挂牌']],['公租房与保租房',['公租房','保障性租赁住房']]];
for(const type of unique(rows.map(r=>r.kind)))if(!typeGroups.some(([,g])=>g?.includes(type)))typeGroups.push([type,[type]]);
const palette=['#1d4352','#9f3a2c','#3a6b5c','#8a5d22','#5d4e66','#4b6b7c','#b25e3f','#5c6568','#2c6272'];
const sources=unique(rows.map(r=>r.source)).sort((a,b)=>rows.filter(r=>r.source===b).length-rows.filter(r=>r.source===a).length);
let month='',type=0,source='',selected=null,radius=0,clock=0,filtered=[],scopeRows=[],periodRows=[];
function avg(rs,statistic='mean'){
  return RentStats.summarize(rs,statistic,weighting);
}
const pointKey=r=>r.lng+','+r.lat;
function group(rs,statistic='mean'){
  const dict=new Map();
  for(const r of rs){
    const k=pointKey(r);
    if(!dict.has(k))dict.set(k,[]);
    dict.get(k).push(r);
  }
  return Array.from(dict,([key,list])=>{
    const r=list[0];
    return {key,lng:r.lng,lat:r.lat,x:r.x,y:r.y,district:r.district,
      name:r.station?r.station+'站附近':r.name,list,...avg(list,statistic)};
  });
}
const mapView=new RentMap($('surface'),pick,hover);
mapView.afterDraw=view=>{window.AreaTools?.draw(view);window.TransitTools?.draw?.(view)};
window.selectCustomArea=area=>pick(area);
window.refreshQuality=()=>{stop();hover();setSourceOptions();refresh()};
const points=group(rows);
const exNames=new Set(scope.exclude);

const places=[...mapView.stations,...mapView.districts,...mapView.zones];
for(const p of points){
  for(const n of unique(p.list.map(r=>r.name)))places.push({...p,name:n});
}
const modeNames={all:'全部方式',whole:'只看整租',room:'只看合租',known:'不含未注明',direct:'不含估算与未注明',unspecified:'只看未注明'};
const estimated=r=>r.areaBasis==='户型估算';
function inMode(r,chosenMode=mode){
  switch(chosenMode){
    case 'whole':return r.leaseMode==='整租';
    case 'room':return r.leaseMode==='合租';
    case 'known':return r.leaseMode!=='未注明';
    case 'direct':return r.leaseMode!=='未注明'&&!estimated(r);
    case 'unspecified':return r.leaseMode==='未注明';
    default:return true;
  }
}
const inType=r=>eligible(r)&&inMode(r)&&(!typeGroups[type][1]||typeGroups[type][1].includes(r.kind));
const measureArea=(r,w)=>r.totalArea/(r.bedrooms+r.halls*w);
function areaOptions(){
  const observed=periodRows.find(estimated)||rows.find(estimated);
  modal('合租面积估算','<p>有房间面积时直接使用。只有整套面积和户型时，把每间卧室视为 1 份，每个厅按下方系数折算。厨房、卫浴、走道等面积随权重一同分摊，结果仅代表折算面积。</p>'+
    '<div class="estimator"><label for="hall-weight">每个厅相当于 <b id="hall-label"></b> 间卧室</label>'+
    '<input id="hall-weight" type="range" min="1" max="2" step="0.05" value="'+hallWeight+'">'+
    '<div class="row"><small>1 倍</small><small>2 倍</small></div><div id="estimate-example" aria-live="polite"></div></div>'+
    '<p>调整只影响标注「户型估算」的合租记录，地图、趋势、样本和导出同步重算。刷新页面恢复默认值。未注明出租方式的成交使用平台原面积，可在筛选中排除。</p>'+
    '<div class="row"><button id="reset-weight" class="link">恢复默认 '+scope.hallWeight+' 倍</button><button id="apply-weight" class="action">应用到地图</button></div>');
  const slider=$('hall-weight');
  function preview(){
    const w=Number(slider.value);
    $('hall-label').textContent=w;
    if(!observed)return;
    const a=measureArea(observed,w);
    $('estimate-example').innerHTML='<b>'+esc(observed.name)+' · '+esc(observed.date||observed.month)+'</b><br>'+
      observed.totalArea+' ㎡ ÷（'+observed.bedrooms+' 室 + '+observed.halls+' 厅 × '+w+'）≈ '+a.toFixed(2)+' ㎡<br>'+
      amount(observed.rent)+' 元/月 ÷ '+a.toFixed(2)+' ㎡ ≈ <b>'+price(observed.rent/a)+' 元/㎡/月</b>';
  }
  slider.oninput=preview;preview();
  $('reset-weight').onclick=()=>{slider.value=scope.hallWeight;preview()};
  $('apply-weight').onclick=()=>{
    hallWeight=Number(slider.value);
    for(const r of rows.filter(estimated)){
      r.hallWeight=hallWeight;
      r.area=measureArea(r,hallWeight);
      r.price=Number((r.rent/r.area).toFixed(4));
    }
    $('modal').close();QualityTools.recheck();hover();refresh();
  };
}

const inMonth=r=>!month||r.month===month;
const inSource=r=>!source||r.source===source;
function inArea(r){
  if(!selected)return true;
  if(selected.excluded)return false;
  if(selected.custom)return AreaTools.contains(selected,r);
  if(selected.isZone)return !!r.zones?.includes(selected.name);
  if(selected.shapes)return r.district===selected.name;
  return radius?dist(selected,r)<=radius:pointKey(r)===selected.key;
}
function pick(p,center=false){
  stop();
  selected=p?{...p}:null;
  hover();
  if(!p||p.custom)radius=0;
  else if(p.shapes){
    selected.excluded=!p.isZone&&exNames.has(p.name);
    radius=0;
    if(center){
      const [largest]=p.shapes.slice().sort((a,b)=>(b.right-b.left)*(b.bottom-b.top)-(a.right-a.left)*(a.bottom-a.top));
      mapView.fit(largest);
    }
  }else{
    Object.assign(selected,mapView.at(p));
    if(!p.name){
      Object.assign(selected,LL(p.x,p.y));
      selected.name=selected.district?selected.district+' · 选点':'市界外选点';
    }
    radius=p.key?0:1.5;
    if(center)mapView.focus(p,p.key?108:82);
  }
  mapView.selection=selected;
  $('area').value=selected?.shapes?selected.name:'';
  $('search').value='';$('clearSearch').hidden=true;$('matches').hidden=true;
  refresh();
  $('panel').scrollTop=0;
}
function hover(p,x,y){
  const tip=$('tip');
  if(!p){tip.hidden=true;return}
  const stats=p.lines?avg(filtered.filter(r=>dist(r,p)<=1.5),Explore.statistic()):p;
  const outside=p.lines&&mapView.at(p).excluded;
  const sub=p.lines?p.lines.map(id=>mapView.lines.find(l=>l.id===id).name).join(' · ')+'<br>周边 1.5 km':p.district+(p.zones?.length?' · '+p.zones[0]:'')+' · 本点';
  tip.innerHTML='<b>'+esc(p.name)+(p.lines?'站':'')+'</b><small>'+sub+' · '+(outside?'不计入租金':stats.n?price(stats.price)+' 元/㎡/月 · '+stats.n+' 份' : '暂无样本')+Explore.tooltip(p)+'</small>';
  tip.hidden=false;
  tip.style.left=clamp(x+15,5,mapView.w-tip.offsetWidth-7)+'px';
  tip.style.top=(y>tip.offsetHeight+22?y-tip.offsetHeight-12:y+18)+'px';
}
function setSourceOptions(){
  const available=sources.filter(s=>rows.some(r=>r.source===s&&inType(r)));
  if(!available.includes(source))source='';
  $('source').innerHTML=opt('','全部来源')+available.map(s=>opt(s,s)).join('');
  $('source').value=source;
}
function setMonth(m,auto=false){
  if(!auto)stop();
  month=m;refresh();
  centerMonth();
}
function centerMonth(){
  const el=$('months').querySelector('.active');
  if(el){const c=$('months');c.scrollLeft=el.offsetLeft-(c.clientWidth-el.clientWidth)/2}
}
function stop(){clearInterval(clock);clock=0;$('play').innerHTML=icon('play');$('play').setAttribute('aria-label','逐月播放');$('play').title='逐月播放'}
function selectSource(value, trigger){
  stop();
  hover();
  const top=trigger?.getBoundingClientRect().top;
  const index=trigger?.dataset.source;
  source=value;
  if(source){
    $('heat').checked=true;
    $('legend').hidden=false;
    mapView.options.heat=true;
  }
  refresh();
  // A sparse source can have all its locations outside the current viewport.
  // Preserve an explicit map selection, and only recenter an empty overview.
  if(source&&!selected&&mapView.groups.length){
    const visible=mapView.groups.some(p=>{
      const [x,y]=mapView.screen(p);
      return x>=20&&x<mapView.w-30&&y>=100&&y<mapView.h-95;
    });
    if(!visible){
      const xs=mapView.groups.map(p=>p.x),ys=mapView.groups.map(p=>p.y);
      mapView.fit({left:Math.min(...xs)-1.6,right:Math.max(...xs)+1.6,
                   top:Math.min(...ys)-1.6,bottom:Math.max(...ys)+1.6});
    }
  }
  if(trigger){
    const next=$('stats').querySelector('[data-source="'+index+'"]');
    if(next){
      next.focus({preventScroll:true});
      $('panel').scrollTop+=next.getBoundingClientRect().top-top;
    }
    if(matchMedia('(max-width:880px)').matches)document.querySelector('main').scrollTop=0;
  }
}
function refresh(){
  $('source').value=source;
  $('source').title=source||'全部来源';
  $('source-chip').hidden=!source;
  $('source-chip').querySelector('span').textContent=source;
  $('source-chip').title='清除来源筛选，恢复全部来源';

  const typed=rows.filter(r=>inType(r)&&inSource(r));
  filtered=typed.filter(inMonth);
  scopeRows=typed.filter(inArea);
  periodRows=scopeRows.filter(inMonth);
  Explore.calculate(typed);
  mapView.radius=radius;
  mapView.redraw();
  for(const b of $('kinds').children){
    b.classList.toggle('active',+b.dataset.index===type);b.setAttribute('aria-pressed',+b.dataset.index===type);
  }
  for(const b of [$('year'),...$('months').children]){
    const active=(b.dataset.month||'')===month;
    b.classList.toggle('active',active);b.setAttribute('aria-pressed',active);
  }
  renderPanel();
}
function trend(series){
  const nums=series.filter(a=>a.n).map(a=>a.price);
  if(!nums.length)return '<div class="blank">所选范围在这段时间内没有样本。</div>';
  const lo=Math.max(0,Math.floor((Math.min(...nums)-3)/10)*10);
  const hi=Math.ceil((Math.max(...nums)+3)/10)*10;
  const dx=274/Math.max(series.length-1,1),cx=i=>34+dx*i,cy=v=>11+(hi-v)/(hi-lo)*92;
  let svg='<svg viewBox="0 0 320 135" role="img" aria-label="逐月均价折线图" class="chart">';
  for(const v of [lo,(lo+hi)/2,hi]){
    const y=cy(v);
    svg+='<line x1="30" y1="'+y+'" x2="314" y2="'+y+'"/><text x="23" y="'+(y+3)+'" text-anchor="end">'+v+'</text>';
  }
  let path='',start=0;
  for(let i=0;i<series.length;i++){
    if(!series[i].n)continue;
    if(!path)start=cx(i);
    path+=(path?'L':'M')+cx(i)+' '+cy(series[i].price);
    if(!series[i+1]?.n){
      svg+='<path d="'+path+'L'+cx(i)+' 103H'+start+'Z" fill="rgba(29,67,82,.09)"/><path d="'+path+'" fill="none" stroke="#1d4352" stroke-width="2" stroke-linejoin="miter"/>';
      path='';
    }
  }
  series.forEach((a,i)=>{
    const m=months[i],x=cx(i),y=a.n?cy(a.price):103;
    const active=month===m;
    const title=dateLabel(m)+' · '+(a.n?price(a.price)+' 元/㎡/月 · '+a.n+' 份':'无样本');
    const show=i%Math.max(1,Math.ceil(months.length/7))===0;
    svg+='<g data-m="'+m+'" data-title="'+esc(title)+'"><title>'+title+'</title>';
    if(active)svg+='<rect x="'+(x-6)+'" y="4" width="12" height="106" fill="rgba(159,58,44,.12)"/>';
    if(a.n)svg+='<circle cx="'+x+'" cy="'+y+'" r="'+(active?4.2:2.8)+'" stroke="'+(active?'#9f3a2c':'#1d4352')+'" stroke-width="1.6" fill="'+(active?'#9f3a2c':'#fbfaf6')+'"/>';
    if(show)svg+='<text x="'+x+'" y="124" text-anchor="middle">'+Number(m.slice(5))+'月</text>';
    svg+='<rect fill="transparent" x="'+(x-dx/2)+'" width="'+dx+'" height="134"/></g>';
  });
  return svg+'</svg>';
}
function placeTitle(){
  if(!selected)return '统计范围总览';
  return selected.name+(selected.lines?'站':'');
}
function renderPanel(){
  const stats=avg(periodRows,Explore.statistic()), count=unique(periodRows.map(pointKey)).length;
  const series=months.map(m=>avg(scopeRows.filter(r=>r.month===m),Explore.statistic()));
  // Compare like with like even after the map is filtered to one source.
  const comparison=source?rows.filter(r=>inType(r)&&inMonth(r)&&inArea(r)):periodRows;
  const bySource=sources.map((s,i)=>{
    const list=comparison.filter(r=>r.source===s);
    return {s,i,list,...avg(list)};
  }).filter(x=>x.n).sort((a,b)=>b.n-a.n);
  const maxi=Math.max(...bySource.map(a=>a.price));
  const loc=placeTitle();
  const outside=selected?.excluded;
  const areas=mapView.districts.length-scope.exclude.length;
  let html='<div class="head"><h2><i>'+icon('pin',21)+'</i><span title="'+esc(loc)+'">'+esc(loc)+'</span></h2>';
  if(selected)html+='<button id="back">返回总览</button>';else html+='<button id="coverage" class="link" title="按区查看逐月样本数">'+areas+' 区覆盖 '+icon('table',14)+'</button>';
  html+='</div>';
  if(selected?.lines)html+='<div class="line-group">'+selected.lines.map(id=>{
    const l=mapView.lines.find(l=>l.id===id);
    return '<span style="--c:'+l.color+'">'+l.name+'</span>';
  }).join('')+'</div>';
  if(selected?.isZone)html+='<div class="zone-tags"><span>近似功能区边界 · 非法定界址</span>'+(selected.parent?'<span>所属：'+esc(selected.parent)+'</span>':'')+'</div>';
  if(selected&&!selected.custom&&!selected.shapes&&!outside){
    html+='<div class="radius">'+(selected.key?[0,.5,1.5,3,5]:[.5,1.5,3,5]).map(r=>'<button data-r="'+r+'" class="'+(r===radius?'active':'')+'">'+(r?r+' km':'仅本点')+'</button>').join('')+'</div>';
  }
  html+='<p class="muted">'+dateLabel(month)+'</p>';
  if(outside)html+='<div class="blank">此处在租金统计范围外，轨交线路与站点照常显示。</div>';
  html+='<div class="summary"><div class="row">'+Explore.title()+'<span class="bubble">'+esc(typeGroups[type][0])+'</span></div><div class="metrics"><strong>'+price(stats.price)+'</strong><span class="unit">元 / ㎡ / 月</span></div>';
  html+='<div class="facts"><span><b>'+amount(stats.n)+'</b> 份样本</span><span><b>'+amount(count)+'</b> 个点位</span><span><b>'+(source?Number(stats.n>0):bySource.length)+'</b> 个来源</span></div>'+Explore.insights(periodRows)+'</div>';
  const roomCount=avg(periodRows.filter(r=>r.leaseMode==='合租')).n;
  const estimatedCount=avg(periodRows.filter(estimated)).n;
  const unknownCount=avg(periodRows.filter(r=>r.leaseMode==='未注明')).n;
  html+='<div class="row area-tools"><select id="mode" aria-label="租赁方式与面积口径">'+
    Object.entries(modeNames).map(([k,v])=>opt(k,v)).join('')+'</select>'+
    '<button id="estimate" class="link">合租估算 · 厅 × '+hallWeight+' '+icon('filter',14)+'</button></div>';
  const breakdown=[];
  if(roomCount)breakdown.push('合租 '+amount(roomCount)+' 份'+(estimatedCount?'（估算 '+estimatedCount+' 份）':''));
  if(unknownCount)breakdown.push('方式未注明 '+amount(unknownCount)+' 份');
  if(breakdown.length)html+='<p class="area-note">'+breakdown.join(' · ')+'</p>';
  if(!stats.n&&!outside)html+='<p class="footnote">当前筛选没有样本。可切换月份、方式、来源或扩大范围。</p>';
  html+='<div class="block"><div class="row"><h3>月租走势</h3><button class="link" id="compare">逐月对比 '+icon('chevron',13)+'</button></div>'+trend(series)+'<div id="chart-label">有数据的月份 '+series.filter(r=>r.n).length+' / '+months.length+'　·　点击折线图切换月份</div></div>';
  if(source)html+='<p class="context">当前仅显示 <strong>'+esc(source)+'</strong></p>';
  else if(!type&&bySource.length>1)html+='<p class="context">含成交、挂牌或公示价，月间样本构成有变化。</p>';
  if(type===1&&stats.n&&unique(periodRows.map(r=>r.source)).length===1)html+='<p class="context">当前成交数据只有一个来源，不能代表全部交易。</p>';
  html+='<div class="block source-block"><div class="row"><h3>分来源均价</h3><small>元 / ㎡ / 月</small></div>';
  html+='<div class="row source-help"><small>点击来源切换热力图</small><button class="link" id="clear-source" '+(source?'':'disabled')+'>全部来源</button></div>';
  if(!bySource.length)html+='<p class="blank">暂无来源记录</p>';
  for(const {s,i,price:p,n,list} of bySource){
    const active=s===source;
    const title=active?'恢复全部来源':'只显示'+esc(s)+'的热力图';
    html+='<div class="source-item'+(active?' is-current':'')+'" style="--c:'+palette[i%palette.length]+'">'+
      '<button class="source-row" title="'+title+'" data-source="'+i+'" aria-pressed="'+active+'">'+
      '<span class="row"><span class="source-name"><b></b><span>'+esc(s)+'</span></span><strong>'+price(p)+'</strong></span>'+
      '<span class="source-meta"><small>'+amount(n)+' 份'+(month?'':' · '+unique(list.map(r=>r.month)).length+' 个月')+'</small><span class="track"><span style="width:'+100*p/maxi+'%"></span></span></span></button>'+
      '<button class="source-details" data-details="'+i+'" aria-label="'+esc(s)+'的样本明细">样本明细</button></div>';
  }
  html+='</div>';
  if(stats.n)html+='<button id="open-rows">'+icon('table')+'查看样本与原始来源</button>';
  const notes=[];
  if(!type)notes.push('综合价格采用'+Explore.weightName()+'，可按顶部类型分开查看。');
  if(unknownCount)notes.push('方式未注明的成交采用平台所列面积，可能包含合租。选择“不含未注明”可排除。');
  if(estimatedCount)notes.push('合租折算面积包含分摊的公共空间，详见样本明细。');
  const snapshots=periodRows.filter(r=>r.observedWithin);
  if(snapshots.length)notes.push(amount(snapshots.length)+' 条挂牌只能确认可见时段，未推算发布日期。');
  if(!source&&periodRows.some(r=>r.jointQuote))notes.push('跨平台相同报价在综合统计中合并，分来源统计各自保留。');
  if(stats.n&&stats.n<10)notes.push('样本不足 10 份，仅供参考。');
  if(!outside)notes.push('空白月份没有可用观测。');
  html+='<p class="footnote">'+notes.join('')+'</p>';
  $('stats').innerHTML=html;
  if($('back'))$('back').onclick=()=>pick(null);
  if($('coverage'))$('coverage').onclick=coverage;
  if($('open-rows'))$('open-rows').onclick=()=>details(periodRows);
  $('mode').value=mode;
  $('mode').onchange=e=>{
    stop();hover();mode=e.target.value;setSourceOptions();refresh();
    $('mode').focus({preventScroll:true});
  };
  if($('pair-all'))$('pair-all').onclick=()=>{mode='all';setSourceOptions();refresh()};
  $('estimate').onclick=areaOptions;
  $('weights').onclick=Explore.weights;
  $('distribution').onclick=Explore.openDistribution;
  $('compare').onclick=compare;
  const chartLabel=$('chart-label'),hint=chartLabel.innerText;
  for(const b of $('stats').querySelectorAll('[data-m]')){
    b.onmouseenter=()=>chartLabel.textContent=b.dataset.title;
    b.onmouseleave=()=>chartLabel.textContent=hint;
    b.onclick=()=>setMonth(b.dataset.m);
  }
  for(const b of $('stats').querySelectorAll('[data-r]'))b.onclick=()=>{radius=+b.dataset.r;refresh()};
  $('clear-source').onclick=()=>selectSource('');
  for(const b of $('stats').querySelectorAll('[data-source]'))b.onclick=()=>{
    const name=sources[+b.dataset.source];
    selectSource(source===name?'':name,b);
  };
  for(const b of $('stats').querySelectorAll('[data-details]'))b.onclick=()=>{
    const item=bySource.find(x=>x.i===+b.dataset.details);
    details(item.list,item.s);
  };
}

function modal(title,html){
  stop();$('modal-title').querySelector('h2').textContent=title;
  $('modal-inner').innerHTML=html;$('modal').showModal();$('modal').scrollTop=0;
}
function coverage(){
  const districts=mapView.districts.filter(d=>!exNames.has(d.name));
  const sheet=[['行政区',...months,'合计']];
  const available=rows.filter(r=>inType(r)&&inSource(r));
  const table=districts.map(d=>{
    const subset=available.filter(r=>r.district===d.name);
    const values=months.map(m=>avg(subset.filter(r=>r.month===m)).n);
    sheet.push([d.name,...values,avg(subset).n]);
    return values;
  });
  const max=Math.max(1,...table.flat());
  let html='<div class="row"><p>'+esc(typeGroups[type][0])+' · '+esc(source||'全部来源')+'，每格为样本数。点击数字可定位到对应行政区和月份。</p><button id="csv" class="action">导出 CSV</button></div>';
  html+='<div class="scroll compare coverage"><table><thead><tr><th>行政区</th>'+months.map(m=>'<th title="'+dateLabel(m)+'">'+m.slice(0,4)+'<br>'+Number(m.slice(5))+'月</th>').join('')+'<th>合计</th></tr></thead><tbody>';
  table.forEach((values,i)=>{
    html+='<tr><td>'+districts[i].name+'</td>'+values.map((n,j)=>'<td><button data-area="'+i+'" data-time="'+j+'" style="background:rgba(29,67,82,'+(n ? .06+.40*Math.sqrt(n/max) : 0)+')" title="'+districts[i].name+' · '+dateLabel(months[j])+'">'+(n||'—')+'</button></td>').join('')+'<td>'+sheet[i+1].at(-1)+'</td></tr>';
  });
  modal('逐月样本覆盖',html+'</tbody></table></div><p class="footnote">首尾月份按统计起止日截取。横线表示无样本。少量房源或单一项目均价难以代表整个行政区。</p>');
  $('csv').onclick=()=>download(sheet,'样本覆盖');
  for(const el of $('modal').querySelectorAll('[data-area]'))el.onclick=()=>{
    $('modal').close();month=months[+el.dataset.time];pick(districts[+el.dataset.area],true);centerMonth();
  };
}
function compare(){
  const areaRows=source?rows.filter(r=>inType(r)&&inArea(r)):scopeRows;
  const names=sources.filter(s=>s!==source&&areaRows.some(r=>r.source===s));
  if(source)names.unshift(source);
  const cols=['综合',...names],sheet=[['月份',...cols.flatMap(s=>[s+'均价',s+'样本数'])]];
  let html='<div class="row"><p>各来源均价（元/㎡/月）及样本数。横线表示无样本。'+(names.length>4?'左右滚动查看更多来源。':'')+'</p><button id="csv" class="action">导出 CSV</button></div><div class="scroll compare by-month'+(source?' focused':'')+'"><table><thead><tr><th>月份</th>'+cols.map(s=>'<th>'+esc(s)+'</th>').join('')+'</tr></thead><tbody>';
  for(const m of months){
    const rs=areaRows.filter(r=>r.month===m);
    const values=[avg(rs),...names.map(s=>avg(rs.filter(r=>r.source===s)))];
    sheet.push([dateLabel(m),...values.flatMap(a=>[a.n?price(a.price):'',a.n])]);
    html+='<tr class="'+(m===month?'current':'')+'"><td><button class="link" data-month="'+m+'">'+dateLabel(m)+'</button></td>'+values.map(a=>'<td>'+price(a.price)+(a.n?'<small>'+a.n+' 份</small>':'')+'</td>').join('')+'</tr>';
  }
  modal(placeTitle()+' · 逐月对比',html+'</tbody></table></div>');
  $('csv').onclick=()=>download(sheet,'逐月分来源');
  for(const b of $('modal-inner').querySelectorAll('[data-month]'))b.onclick=()=>{$('modal').close();setMonth(b.dataset.month)};
}
function csvText(sheet){
  return sheet.map(line=>line.map(v=>{
    let t=String(v??'');
    if(typeof v==='string'&&/^(?:\s*[=+@-]|[\r\n\t])/.test(t))t="'"+t;
    return '"'+t.replaceAll('"','""')+'"';
  }).join(',')).join('\r\n');
}
function download(sheet,title){
  function save(csv){
    const a=document.createElement('a');
    a.href=URL.createObjectURL(new Blob(['\ufeff',csv],{type:'text/csv;charset=utf-8'}));
    a.download=(RENT.demo?'模拟数据_':'')+'西安租金_'+title+'.csv';
    a.click();setTimeout(()=>URL.revokeObjectURL(a.href),5000);
  }
  // A Blob worker also works for offline file:// pages. Fall back for restricted browsers.
  if(sheet.length<=1000||!window.Worker)return save(csvText(sheet));
  let worker,url,timer,done=false;
  function finish(csv){
    if(done)return;
    done=true;
    clearTimeout(timer);
    worker?.terminate();
    if(url)URL.revokeObjectURL(url);
    save(csv??csvText(sheet));
  }
  try{
    const script='self.onmessage=e=>self.postMessage(('+csvText.toString()+')(e.data))';
    url=URL.createObjectURL(new Blob([script],{type:'text/javascript'}));
    worker=new Worker(url);
    worker.onmessage=e=>finish(e.data);
    worker.onerror=e=>{e.preventDefault();finish()};
    timer=setTimeout(()=>finish(),30000);
    worker.postMessage(sheet);
  }catch{finish()}
}
const link=(u,t)=>'<a target="_blank" rel="noopener noreferrer" href="'+esc(u)+'">'+esc(t)+' ↗</a>';
function calculation(r){
  let prefix='<span class="basis'+(estimated(r)?' estimated':'')+'">'+esc(r.leaseMode)+' · '+esc(r.areaBasis)+'</span>';
  if(estimated(r)){
    prefix+='<div class="formula">'+r.totalArea+' ㎡ ÷（'+r.bedrooms+' 室 + '+r.halls+' 厅 × '+r.hallWeight+'）≈ '+r.area.toFixed(2)+' ㎡</div>';
  }
  if(r.rent)prefix+=amount(r.rent)+' 元/月 ÷ '+(estimated(r)?r.area.toFixed(2):r.area)+' ㎡。';
  return prefix+esc(r.evidence)+' '+esc(r.note);
}
function details(rs,channel=source){
  const list=rs.slice().reverse();
  modal(placeTitle()+(channel?' · '+channel:'')+' · 样本明细','<div class="row"><p>'+dateLabel(month)+' · '+list.length+' 条记录</p><button class="action" id="csv">导出 CSV</button></div><div class="scroll"><table><thead><tr><th>项目与位置</th><th>来源与时间</th><th>元/㎡/月</th><th class="calculation-heading">计算和口径</th></tr></thead><tbody id="records"></tbody></table></div><button id="more" class="link">显示更多</button>');
  let page=0;
  function more(){
    $('records').insertAdjacentHTML('beforeend',list.slice(page,page+40).map((r,i)=>
      '<tr><td>'+esc(r.name)+'<small>'+esc(r.district)+' · '+esc(r.precision)+(r.station?' · '+esc(r.station)+'站':'')+'</small>'+(r.locationUrl?link(r.locationUrl,'定位依据'):'')+'<button class="link edit-observation" data-row="'+(page+i)+'">'+(QualityTools.changed(r)?'查看修订':'纠错')+'</button></td><td>'+link(r.url,r.source)+'<small>'+esc(r.observedWithin?'可见于 '+r.observedWithin.join(' 至 '):r.date||r.month)+' · '+esc(r.kind)+'</small>'+(r.contractUrl?link(r.contractUrl,'成交详情'):'')+(r.termsUrl?link(r.termsUrl,'租赁条件'):'')+(r.listUrl?link(r.listUrl,'挂牌列表'):'')+(r.evidenceUrl?link(r.evidenceUrl,'户型依据'):'')+'</td><td><b>'+price(r.price)+'</b><small>'+r.count+' 份</small></td><td class="wrap">'+calculation(r)+'</td></tr>').join(''));
    page+=40;$('more').hidden=page>=list.length;
  }
  $('records').onclick=e=>{
    const b=e.target.closest('.edit-observation');
    if(b)QualityTools.edit(list[+b.dataset.row]);
  };
  $('more').onclick=more;more();
  $('csv').onclick=()=>download([['月份','日期','区','地点','定位精度','关联站','经度','纬度','来源','类型','月租','计价面积','元/㎡/月','样本数','说明','来源链接','定位依据','成交页','租赁条件','挂牌列表','跨平台同报价组','租赁方式','面积口径','原始总面积','房间标注面积','室','厅','厅权重','计价依据','依据链接','可见时段起','可见时段止'],...list.map(r=>[r.month,r.date,r.district,r.name,r.precision,r.station,r.lng,r.lat,r.source,r.kind,r.rent,r.area,r.price,r.count,r.note,r.url,r.locationUrl,r.contractUrl,r.termsUrl,r.listUrl,r.jointQuote,r.leaseMode,r.areaBasis,r.totalArea??(r.leaseMode==='整租'?r.area:''),r.roomArea,r.bedrooms,r.halls,r.hallWeight,r.evidence,r.evidenceUrl,r.observedWithin?.[0],r.observedWithin?.[1]])],'样本');
}
function guide(){
  if(RENT.demo){
    modal('模拟数据与统计说明','<p>本页面加载的租金、项目、来源、成交日期与走势均为程序生成的<strong>模拟数据</strong>，按西安主城六区、长安核心及西咸新区五大新城的地理格局构造，仅供演示与测试，不代表真实市场行情。</p><p>'+dateRange+'。覆盖范围包含新城区、碑林区、莲湖区、雁塔区、未央区、灞桥区、长安区核心片区（已排除南部秦岭山区），以及西咸新区全域（沣东、沣西、空港、秦汉、泾河五大新城）。</p><p>高新区、曲江新区、经开区及西咸新区等功能区边界为依据公开规划绘制的近似范围，非严格法定界址。轨道交通图层独立展示。</p><p>底图及轨交 '+link('https://www.openstreetmap.org/copyright','© OpenStreetMap contributors')+' · ODbL 1.0。</p>');
    return;
  }
}
function results(){
  const q=$('search').value.trim();
  $('clearSearch').hidden=!q;
  const matches=places.filter(p=>p.name.includes(q)||(p.lines&&(p.name+'站').includes(q))).sort((a,b)=>Number(b.name===q)-Number(a.name===q)).slice(0,14);
  $('matches').hidden=!q;
  $('matches').innerHTML=matches.length?matches.map((p,i)=>'<button data-id="'+i+'"><span>'+esc(p.name)+(p.lines?'站':'')+'</span><small>'+(p.lines?'轨交站':p.isZone?'功能区(近似)':p.shapes?'行政区':esc(p.district))+'</small></button>').join(''):'<div class="blank">无匹配的小区、地铁站或区名</div>';
  for(const b of $('matches').querySelectorAll('button'))b.onclick=()=>pick(matches[b.dataset.id],true);
}
$('search').oninput=results;
$('search').onfocus=results;
$('search').onkeydown=e=>{
  if(e.key==='Enter'&&!e.isComposing)$('matches').querySelector('button')?.click();
  if(e.key==='Escape')$('matches').hidden=true;
};
$('clearSearch').onclick=()=>{$('search').value='';results();$('search').focus()};
const areaShapes=[...mapView.districts,...mapView.zones];
$('area').innerHTML=opt('','全部范围')+
  '<optgroup label="行政区">'+mapView.districts.map(d=>opt(d.name,d.name)).join('')+'</optgroup>'+
  (mapView.zones.length?'<optgroup label="功能区（近似）">'+mapView.zones.map(z=>opt(z.name,(z.parent?'　':'')+z.name)).join('')+'</optgroup>':'');
$('area').onchange=e=>{pick(areaShapes.find(d=>d.name===e.target.value),true);if(!e.target.value)mapView.reset()};
$('kinds').innerHTML=typeGroups.map(([name],i)=>'<button data-index="'+i+'">'+esc(name)+'</button>').join('');
for(const b of $('kinds').children)b.onclick=()=>{type=+b.dataset.index;source='';setSourceOptions();refresh()};
setSourceOptions();
$('source').onchange=e=>selectSource(e.target.value);
$('source-chip').onclick=()=>selectSource('');
$('months').innerHTML=months.map((m,i)=>'<button data-month="'+m+'" title="'+dateLabel(m)+'" aria-label="'+dateLabel(m)+'">'+(i===0||m.endsWith('-01')||i===months.length-1?'<small>'+m.slice(0,4)+'</small>':'')+Number(m.slice(5))+'月</button>').join('');
for(const b of $('months').children)b.onclick=()=>setMonth(b.dataset.month);
$('year').onclick=()=>setMonth('');
$('play').onclick=()=>{
  if(clock){stop();return}
  const tick=()=>setMonth(months[(months.indexOf(month)+1)%months.length],true);
  tick();clock=setInterval(tick,1800);$('play').innerHTML=icon('pause');$('play').setAttribute('aria-label','暂停播放');$('play').title='暂停播放';
};
$('close').onclick=()=>$('modal').close();
$('guide').onclick=guide;
$('home').onclick=()=>{pick(null);mapView.reset()};
$('all').onclick=()=>{pick(null);$('line').value='';mapView.options.line='';setRail(true);mapView.fitAll()};
$('plus').onclick=()=>mapView.magnify(1.6);
$('minus').onclick=()=>mapView.magnify(1/1.6);
function setRail(on){
  mapView.options.rail=on;$('rail').setAttribute('aria-pressed',on);mapView.redraw();
}
$('rail').onclick=()=>setRail(!mapView.options.rail);
function layerMenu(open){$('layer-menu').hidden=!open;$('layers').setAttribute('aria-expanded',open)}
$('layers').onclick=()=>layerMenu($('layer-menu').hidden);
for(const id of ['heat','prices','zoneLayer','railLabels'])$(id).onchange=e=>{
  const k=id==='zoneLayer'?'zones':id;
  mapView.options[k]=e.target.checked;if(id==='heat')$('legend').hidden=!e.target.checked;mapView.redraw();
};
$('opacity').oninput=e=>{mapView.options.opacity=+e.target.value/100;mapView.redraw()};
$('line').innerHTML=opt('','全部轨交线路')+mapView.lines.map(l=>opt(l.id,l.name)).join('');
$('line').onchange=e=>{
  setRail(true);mapView.options.line=e.target.value;
  const l=mapView.lines.find(l=>l.id===e.target.value);
  if(l)mapView.fit(l);else mapView.fitAll();
  layerMenu(false);
};
document.addEventListener('pointerdown',e=>{
  if(!$('layerbox').contains(e.target))layerMenu(false);
  if(!$('search-wrap').contains(e.target))$('matches').hidden=true;
});
document.addEventListener('keydown',e=>{if(e.key==='Escape'){layerMenu(false);$('matches').hidden=true}});
Explore.init();
refresh();
