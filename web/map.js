'use strict';
// Local metric coordinates in km, driven by window.CITY so projection stays centralized.
const CITY_CFG = window.CITY;
const XY = (lng,lat) => [(lng-CITY_CFG.center.lng)*CITY_CFG.kmPerDeg.lng,(CITY_CFG.center.lat-lat)*CITY_CFG.kmPerDeg.lat];
const LL = (x,y) => ({lng:x/CITY_CFG.kmPerDeg.lng+CITY_CFG.center.lng,lat:CITY_CFG.center.lat-y/CITY_CFG.kmPerDeg.lat});
const project = p => { [p.x,p.y]=XY(p.lng,p.lat); return p };
const dist = (a,b) => Math.hypot(a.x-b.x,a.y-b.y);
const clamp = (a,l,h)=>Math.max(l,Math.min(h,a));
const colors = CITY_CFG.priceScale.colors;
const defaultMapScale = {min:CITY_CFG.priceScale.min,max:CITY_CFG.priceScale.max,colors};
function rampPosition(value,scale){
  const steps=scale.colors.length-1;
  return clamp((value-scale.min)/(scale.max-scale.min)*steps,0,steps);
}
function rgb(p,scale){
  scale??=defaultMapScale;
  const v=rampPosition(p,scale),ramp=scale.colors,i=Math.min(ramp.length-2,Math.floor(v));
  return ramp[i].map((a,j)=>Math.round(a+(ramp[i+1][j]-a)*(v-i)));
}
function plottedValue(g,density){
  return Number.isFinite(g.value)?g.value:density?g.n:g.price;
}
function feature(rings,close=false){
  let path=new Path2D(),left=Infinity,top=Infinity,right=-Infinity,bottom=-Infinity;
  for(const ring of rings){
    for(let i=0;i<ring.length;i++){
      const [x,y]=XY(...ring[i]);
      left=Math.min(x,left);top=Math.min(y,top);right=Math.max(x,right);bottom=Math.max(y,bottom);
      if(i)path.lineTo(x,y);else path.moveTo(x,y);
    }
    if(close)path.closePath();
  }
  return {path,left,top,right,bottom};
}
function isLoopLine(line){
  if(CITY_CFG.loopLines?.includes(line.id))return true;
  return line.paths.some(p=>{
    if(p.length<4)return false;
    const a=p[0],b=p[p.length-1];
    return a[0]===b[0]&&a[1]===b[1];
  });
}

class MapGrid {
  constructor(items,paths=false){
    this.items=items;
    this.size=items.length;
    if(items.length<250)return;
    this.cells=new Map();
    this.overflow=[];
    for(let i=0;i<items.length;i++){
      const p=items[i];
      const x0=Math.floor((paths?p.left:p.x)/4),y0=Math.floor((paths?p.top:p.y)/4);
      const x1=paths?Math.floor(p.right/4):x0,y1=paths?Math.floor(p.bottom/4):y0;
      if((x1-x0+1)*(y1-y0+1)>32){this.overflow.push(i);continue}
      for(let y=y0;y<=y1;y++)for(let x=x0;x<=x1;x++){
        const k=x+y*65536;
        let cell=this.cells.get(k);
        if(!cell){cell=[];this.cells.set(k,cell)}
        cell.push(i);
      }
    }
  }
  query(tl,br){
    if(!this.cells)return this.items;
    const x0=Math.floor(tl.x/4),y0=Math.floor(tl.y/4);
    const x1=Math.floor(br.x/4),y1=Math.floor(br.y/4);
    if((x1-x0+1)*(y1-y0+1)>this.cells.size)return this.items;
    const ids=this.overflow.slice();
    for(let y=y0;y<=y1;y++)for(let x=x0;x<=x1;x++){
      const cell=this.cells.get(x+y*65536);
      if(cell)for(const id of cell)ids.push(id);
    }
    if(ids.length>this.size/2)return this.items;
    ids.sort((a,b)=>a-b);
    const result=[];
    for(let i=0;i<ids.length;i++){
      if(i===0||ids[i]!==ids[i-1])result.push(this.items[ids[i]]);
    }
    return result;
  }
}

class RentMap {
  static geometry(){
    if(this.shared)return this.shared;
    const districts=BASEMAP.districts.map(d=>({...project({...d}),shapes:d.polygons.map(p=>feature(p,true))}));
    const zones=(BASEMAP.zones||[]).map(z=>({...project({...z}),isZone:true,shapes:z.polygons.map(p=>feature(p,true))}));
    const labels=BASEMAP.labels.map(p=>project({...p}));
    const stations=METRO.stations.map(s=>project({...s,platforms:s.platforms.map(p=>project({...p}))}));
    const lines=METRO.lines.map(l=>({...l,loop:isLoopLine(l),...feature(l.paths)}));
    const lineColors=Object.fromEntries(lines.map(l=>[l.id,l.color]));
    const bases={};
    for(const key of ['green','water','streams','major','secondary','minor']){
      const polygon=key==='green'||key==='water';
      bases[key]=(BASEMAP[key]||[]).map(p=>polygon?feature(p,true):feature([p]));
    }
    // Thermal mask covers all active districts (and XiXian cross-border zone polygons when present).
    const regionMask=new Path2D();
    for(const d of districts){
      if(RENT.scope.exclude.includes(d.name))continue;
      for(const b of d.shapes)regionMask.addPath(b.path);
    }
    for(const z of zones){
      if(z.inMask)for(const b of z.shapes)regionMask.addPath(b.path);
    }
    const labelGrid=new MapGrid(labels);
    const pathGrids=Object.fromEntries(Object.entries(bases).map(([k,v])=>[k,new MapGrid(v,true)]));
    return this.shared={districts,zones,labels,stations,lines,lineColors,bases,regionMask,labelGrid,pathGrids};
  }
  constructor(canvas,select=()=>{},hover=()=>{}){
    this.el=canvas;
    this.c=canvas.getContext('2d',{alpha:false});
    this.heatCanvas=document.createElement('canvas');
    this.ground=document.createElement('canvas');
    this.measureEl=canvas.id==='surface'?document.getElementById('measure'):null;
    this.select=select;
    this.hover=hover;
    this.groups=[];
    this.options={heat:true,rail:true,prices:true,zones:true,railLabels:true,opacity:.80,line:''};
    Object.assign(this,RentMap.geometry());
    this.reset();
    this.events();
    this.observer=new ResizeObserver(()=>this.resize());
    this.observer.observe(canvas);
  }
  destroy(){
    if(this.destroyed)return;
    this.destroyed=true;
    this.observer.disconnect();
    cancelAnimationFrame(this.frame);
    this.frame=0;
    this.releasePointers();
    for(const name of ['wheel','pointerdown','pointermove','pointerup','pointercancel','pointerleave','keydown']){
      this.el['on'+name]=null;
    }
    this.onViewChange=this.afterDraw=this.measureEl=this.select=this.hover=null;
    this.heatCanvas.width=this.heatCanvas.height=0;
    this.ground.width=this.ground.height=0;
    this.scratch=this.groupGrid=this.background=null;
    this.groups=[];this.hits=[];this.boxes=[];
  }
  setView({cx,cy,zoom}){
    if(this.destroyed||![cx,cy,zoom].every(Number.isFinite))return;
    this.cx=cx;this.cy=cy;this.zoom=clamp(zoom,2.2,520);
    this.redraw(false);
  }
  reset(){
    const dv=CITY_CFG.defaultView;
    this.cx=dv.cx;this.cy=dv.cy;
    this.zoom=clamp(Math.min(this.el.clientWidth/dv.zoomSpanX,this.el.clientHeight/dv.zoomSpanY),9,48);
    this.resize();
  }
  resize(){
    if(this.destroyed)return;
    this.w=this.el.clientWidth;this.h=this.el.clientHeight;
    this.dpr=clamp(window.devicePixelRatio,1,2);
    this.el.width=Math.round(this.w*this.dpr);
    this.el.height=Math.round(this.h*this.dpr);
    this.redraw();
  }
  point(x,y){return {x:(x-this.w/2)/this.zoom+this.cx,y:(y-this.h/2)/this.zoom+this.cy}}
  screen(p){return [(p.x-this.cx)*this.zoom+this.w/2,(p.y-this.cy)*this.zoom+this.h/2]}
  focus(p,z){this.cx=p.x;this.cy=p.y;this.zoom=clamp(z,2.2,520);this.redraw()}
  fit(b){
    const zoom=Math.min((this.w-68)/(b.right-b.left),(this.h-160)/(b.bottom-b.top));
    this.focus({x:(b.left+b.right)/2,y:(b.top+b.bottom)/2+18/zoom},zoom);
  }
  fitAll(){
    const ls=this.lines;
    this.fit({left:Math.min(...ls.map(l=>l.left)),right:Math.max(...ls.map(l=>l.right)),
              top:Math.min(...ls.map(l=>l.top)),bottom:Math.max(...ls.map(l=>l.bottom))});
  }
  magnify(f,x=this.w/2,y=this.h/2){
    const pre=this.point(x,y);
    this.zoom=clamp(this.zoom*f,2.2,520);
    const post=this.point(x,y);
    this.cx+=pre.x-post.x;this.cy+=pre.y-post.y;
    this.redraw();
  }
  redraw(notify=true){
    if(this.destroyed)return;
    const b=CITY_CFG.defaultView.bounds;
    this.cx=clamp(this.cx,b.minX,b.maxX);this.cy=clamp(this.cy,b.minY,b.maxY);
    if(!this.frame)this.frame=requestAnimationFrame(()=>{this.frame=0;this.draw()});
    const prev=this.lastView;
    if(!prev||this.cx!==prev.cx||this.cy!==prev.cy||this.zoom!==prev.zoom){
      this.lastView={cx:this.cx,cy:this.cy,zoom:this.zoom};
      if(notify)this.onViewChange?.(this);
    }
  }
  transform(c){
    c.setTransform(this.dpr,0,0,this.dpr,0,0);
    c.translate(this.w/2-this.cx*this.zoom,this.h/2-this.cy*this.zoom);
    c.scale(this.zoom,this.zoom);
  }
  pixels(){this.c.setTransform(this.dpr,0,0,this.dpr,0,0)}
  visible(b){return b.right>=this.tl.x&&b.bottom>=this.tl.y&&b.left<=this.br.x&&b.top<=this.br.y}
  path(set,color,width,min=0,c=this.c){
    c.fillStyle=c.strokeStyle=color;
    if(width)c.lineWidth=width/this.zoom;
    for(const b of set){
      if(!this.visible(b)||Math.max(b.right-b.left,b.bottom-b.top)*this.zoom<min)continue;
      if(width)c.stroke(b.path);else c.fill(b.path,'evenodd');
    }
  }
  at(p){
    const c=this.c;c.save();c.resetTransform();
    let d=this.districts.find(d=>d.shapes.some(b=>c.isPointInPath(b.path,p.x,p.y,'evenodd')));
    const inMaskZone=this.zones.some(z=>z.inMask&&z.shapes.some(b=>c.isPointInPath(b.path,p.x,p.y,'evenodd')));
    const zoneNames=this.zones.filter(z=>z.shapes.some(b=>c.isPointInPath(b.path,p.x,p.y,'evenodd'))).map(z=>z.name);
    c.restore();
    const excluded=(!d&&!inMaskZone)||(d&&RENT.scope.exclude.includes(d.name)&&!inMaskZone);
    return {district:d?.name||(inMaskZone?'西咸新区':undefined),zones:zoneNames,excluded};
  }
  drawGround(){
    const z=this.zoom,last=this.background;
    const pad=Math.round(this.dpr*96);
    let dx=last?Math.round((this.cx-last.cx)*z*this.dpr):0;
    let dy=last?Math.round((this.cy-last.cy)*z*this.dpr):0;
    if(!last||Math.abs(dx)>pad||Math.abs(dy)>pad||last.zoom!==z||last.w!==this.w||last.h!==this.h||last.dpr!==this.dpr){
      dx=dy=0;
      const bg=this.ground,ctx=bg.getContext('2d',{alpha:false});
      if(bg.width!==this.el.width+2*pad)bg.width=this.el.width+2*pad;
      if(bg.height!==this.el.height+2*pad)bg.height=this.el.height+2*pad;
      ctx.resetTransform();
      // Warm atlas paper base
      ctx.fillStyle='#e9e5dc';ctx.fillRect(0,0,bg.width,bg.height);
      this.transform(ctx);ctx.translate(pad/(z*this.dpr),pad/(z*this.dpr));
      ctx.lineJoin=ctx.lineCap='round';
      const visible=key=>this.pathGrids[key].query(this.tl,this.br);
      const major=visible('major'),water=visible('water');
      this.path(visible('green'),'#cbd7c2',0,3,ctx);
      if(z>=28)this.path(visible('minor'),'#f8f6f0',clamp(z/84,.6,3.2),3,ctx);
      this.path(visible('secondary'),'#fbf9f3',clamp(z/42,1.1,4.6),4,ctx);
      this.path(major,'#c2b9a8',clamp(z/26,2.4,8.2),0,ctx);
      this.path(major,'#f2e9d8',clamp(z/26-1,1.45,6.8),0,ctx);
      if(z>=15)this.path(visible('streams'),'#9ebbc8',clamp(z/82,.75,2.8),4,ctx);
      this.path(water,'#a7c2ce',0,1,ctx);
      this.background={cx:this.cx,cy:this.cy,zoom:z,w:this.w,h:this.h,dpr:this.dpr,water};
    }
    this.c.resetTransform();
    this.c.drawImage(this.ground,-pad-dx,-pad-dy);
  }
  visibleGroups(){
    if(this.groupGrid?.items!==this.groups||this.groupGrid?.size!==this.groups.length){
      this.groupGrid=new MapGrid(this.groups);
    }
    const pad=clamp(1.65*this.zoom,12,97)+3;
    return this.groupGrid.query(this.point(-pad,-pad),this.point(this.w+pad,this.h+pad));
  }
  thermal(groups=this.groups){
    const c=this.c,z=this.zoom,{density}=this.options,scale=this.options.scale??defaultMapScale,ramp=scale.colors;
    const s=3,w=Math.ceil(this.w/s),h=Math.ceil(this.h/s),radius=clamp(1.65*z,12,97)/s;
    const layer=this.heatCanvas,ctx=layer.getContext('2d');
    if(!this.scratch||layer.width!==w||layer.height!==h){
      layer.width=w;layer.height=h;
      this.scratch={totals:new Float32Array(w*h),weights:new Float32Array(w*h),
                    opacity:new Float32Array(w*h),image:ctx.createImageData(w,h)};
    }
    const {totals,weights,opacity,image}=this.scratch;
    totals.fill(0);weights.fill(0);opacity.fill(0);
    const rr=radius*radius;
    for(const group of groups){
      const count=density?group.n:group.importance??group.n;
      const value=plottedValue(group,density);
      if(!(count>0)||!Number.isFinite(value))continue;
      const total=Number.isFinite(group.value)||group.importance!=null?value*count:group.total??value*count;
      const [px,py]=this.screen(group),x=px/s,y=py/s;
      if(x<-radius||y<-radius||x>w+radius||y>h+radius)continue;
      for(let j=Math.max(0,Math.floor(y-radius));j<=Math.min(h-1,y+radius);j++){
        const dy=(j-y)**2;
        for(let i=Math.max(0,Math.floor(x-radius));i<=Math.min(w-1,x+radius);i++){
          const d=((i-x)**2+dy)/rr;
          if(d>=1)continue;
          const u=1-d,weight=u*u*u,idx=j*w+i;
          if(!density)totals[idx]+=weight*total;
          weights[idx]+=weight*count;
          opacity[idx]+=weight;
        }
      }
    }
    const data=image.data;
    data.fill(0);
    for(let k=0;k<weights.length;k++){
      if(weights[k]<=0)continue;
      const v=rampPosition(density?weights[k]:totals[k]/weights[k],scale);
      const i=Math.min(ramp.length-2,Math.floor(v));
      for(let channel=0;channel<3;channel++)data[4*k+channel]=ramp[i][channel]+(ramp[i+1][channel]-ramp[i][channel])*(v-i);
      data[4*k+3]=Math.min(1,1.2*Math.pow(opacity[k],.78))*255*this.options.opacity;
    }
    ctx.putImageData(image,0,0);
    c.save();c.clip(this.regionMask,'evenodd');
    this.pixels();c.drawImage(layer,-s/2,-s/2,w*s,h*s);
    c.restore();
  }
  draw(){
    if(this.destroyed||!this.w||!this.h)return;
    const c=this.c,z=this.zoom,opt=this.options;
    this.tl=this.point(-104,-104);this.br=this.point(this.w+104,this.h+104);
    this.drawGround();
    this.transform(c);
    c.lineJoin='round';c.lineCap='butt';
    const groups=this.visibleGroups();
    if(opt.heat&&this.groups.length)this.thermal(groups);
    this.path(this.background.water,'#a7c2ced0',0,3);
    // Administrative district hairlines
    c.setLineDash([4/z,4/z]);
    for(const d of this.districts)this.path(d.shapes,'#3f4d526e',1,2);
    c.setLineDash([]);
    // Functional zones overlay (GaoXin, QuJiang, JingKai, XiXian New Area + 5 sub-cities)
    if(opt.zones&&this.zones.length){
      c.setLineDash([8/z,4/z,2/z,4/z]);
      for(const zn of this.zones){
        if(zn.parent&&z<16)continue;
        this.path(zn.shapes,zn.color||'#1d4352',zn.parent?1.0:1.6,12);
      }
      c.setLineDash([]);
    }
    if(this.selection?.shapes){
      this.path(this.selection.shapes,this.selection.isZone?'#9f3a2c':'#1d4352',2.5);
    }
    if(opt.rail){
      const width=clamp(z/24,1.5,4.1);
      c.globalAlpha=opt.line?.4:.86;
      this.path(this.lines,'#fbfaf6',width+1.7);
      for(const l of this.lines){
        if(opt.line===l.id)continue;
        c.globalAlpha=opt.line?.2:.88;
        if(l.loop)c.setLineDash([6/z,3.5/z]);
        this.path([l],l.color,width);
        c.setLineDash([]);
      }
      c.globalAlpha=1;
      if(opt.line)this.path(this.lines.filter(l=>l.id===opt.line),this.lineColors[opt.line],width+1.4);
    }
    this.pixels();
    this.hits=[];this.boxes=[];
    const onScreen=[];
    if(opt.prices||opt.heat&&z>=44)for(const g of groups){
      const [x,y]=this.screen(g);
      if(x<-10||y<-10||x>=this.w+10||y>=this.h+10)continue;
      if(!Number.isFinite(plottedValue(g,opt.density))||(!opt.density&&g.importance===0))continue;
      if(RENT.scope.exclude.includes(g.district)&&!g.zones?.length)continue;
      onScreen.push([g,x,y]);
    }
    if(z>=44 && (opt.heat||opt.prices)){
      for(const [g,x,y] of onScreen){
        this.dot(x,y,clamp(z/34,2.4,4.8),'rgb('+rgb(plottedValue(g,opt.density),opt.scale)+')','#fbfaf6',1.2);
        this.hits.push({x,y,r:7,item:g});
      }
    }
    const stations=[];
    if(opt.rail)for(const s of this.stations){
      const emphasis=opt.line&&s.lines.includes(opt.line);
      if(opt.line&&!emphasis&&z<24)continue;
      const [x,y]=this.screen(s),transfer=s.lines.length>1;
      if(x<-30||y<-30||x>this.w+30||y>this.h+30)continue;
      const color=emphasis?this.lineColors[opt.line]:transfer?'#1a242b':this.lineColors[s.lines[0]];
      const r=clamp(z/14,1.6,4.5)+(transfer?1:0)+(emphasis?1:0);
      if(z>105&&transfer){
        for(const p of s.platforms){
          const [a,b]=this.screen(p);
          this.dot(a,b,3.8,'#fbfaf6',this.lineColors[p.line],1.8);
          this.hits.push({x:a,y:b,r:8,item:s});
        }
      }
      this.dot(x,y,r,'#fbfaf6',color,transfer||z>32?1.8:1.3);
      this.hits.push({x,y,r:Math.max(7,r+4),item:s});
      if(opt.railLabels&&(!opt.line||emphasis)&&(z>=30||transfer||emphasis))stations.push([s,x,y]);
    }
    this.drawSelected();
    if(z<46){
      for(const d of this.districts){
        const [x,y]=this.screen(d);
        this.label(d.name,x,y,z>16?14:12,'#2a353b',true,10);
      }
    }
    if(opt.zones&&z<42){
      for(const zn of this.zones){
        if(zn.parent&&z<14)continue;
        if(!zn.parent&&z<8)continue;
        const [x,y]=this.screen(zn);
        this.zoneTag(zn.name,x,y,zn.color||'#1d4352',zn.parent);
      }
    }
    if(opt.prices){
      onScreen.sort((a,b)=>b[0].n-a[0].n||a[0].x-b[0].x);
      const chosen=[];
      for(const [p,x,y] of onScreen){
        if(x<22||y<25||x>this.w-22||y>this.h-24)continue;
        if(chosen.some(q=>Math.hypot(x-q.x,(y-q.y)*1.42)<(z<46?118:84)))continue;
        if(this.badge(p,x,y-16))chosen.push({x,y});
      }
    }
    stations.sort((a,b)=>b[0].lines.length-a[0].lines.length);
    for(const [p,x,y] of stations)this.label(p.name,x,y+(z<28?11:13),z>55?12:11,'#1e2930',false,z<38?9:4);
    for(const p of this.labelGrid.query(this.tl,this.br)){
      if(z<({park:44,road:88,river:32,town:10,suburb:32,quarter:52}[p.kind]??88))continue;
      const [x,y]=this.screen(p);
      if(x<0||y<0||x>this.w||y>this.h)continue;
      this.label(p.name,x,y,11,p.kind==='park'?'#42644e':p.kind==='river'?'#436d80':'#616a6c',false,12);
    }
    const len=[.05,.1,.2,.5,1,2,5,10,20,50].filter(v=>v*z>=35).at(0)??50;
    const ruler=this.measureEl;
    if(ruler){
      ruler.style.width=len*z+'px';ruler.textContent=len>=1?len+' km':len*1000+' m';
    }
    if(this.afterDraw){
      c.save();
      try{this.afterDraw(this)}finally{c.restore()}
    }
  }
  drawSelected(){
    const p=this.selection;
    if(!p||p.shapes||p.custom)return;
    const c=this.c,[x,y]=this.screen(p);
    if(this.radius){
      c.beginPath();c.arc(x,y,this.zoom*this.radius,0,Math.PI*2);
      c.fillStyle='rgba(159,58,44,.08)';c.fill();
      c.setLineDash([6,4]);c.strokeStyle='#9f3a2c';c.lineWidth=1.8;c.stroke();c.setLineDash([]);
    }
    this.dot(x,y,7,'#9f3a2c','#fbfaf6',2.6);
  }
  dot(x,y,r,fill,stroke,w){
    const c=this.c;c.beginPath();c.arc(x,y,r,0,2*Math.PI);c.fillStyle=fill;c.fill();c.strokeStyle=stroke;c.lineWidth=w;c.stroke();
  }
  reserve(x,y,w,h,pad){
    const l=x-w/2-pad,r=x+w/2+pad,t=y-h/2-pad,b=y+h/2+pad;
    if(x<0||y<0||x>this.w||y>this.h||this.boxes.some(a=>a.l<r&&a.r>l&&a.t<b&&a.b>t))return false;
    this.boxes.push({l,r,t,b});return true;
  }
  label(text,x,y,size,color,bold,pad){
    const c=this.c;
    c.font=(bold?'700 ':'500 ')+size+'px '+(bold?'"Noto Serif SC","Songti SC","Microsoft YaHei UI",serif':'"Microsoft YaHei UI",sans-serif');
    if(!this.reserve(x,y,c.measureText(text).width,size,pad))return;
    c.textAlign='center';c.textBaseline='middle';
    c.strokeStyle='#fbfaf6f2';c.lineWidth=bold?3.6:2.8;
    c.strokeText(text,x,y);c.fillStyle=color;c.fillText(text,x,y);
  }
  zoneTag(text,x,y,color,sub){
    const c=this.c;
    c.font=(sub?'600 10px':'700 11px')+' "Microsoft YaHei UI",sans-serif';
    const w=c.measureText(text).width+10,h=sub?16:18;
    if(!this.reserve(x,y,w,h,6))return;
    c.save();
    c.fillStyle='rgba(251,250,246,.88)';
    c.fillRect(x-w/2,y-h/2,w,h);
    c.strokeStyle=color;c.lineWidth=1;
    c.strokeRect(x-w/2,y-h/2,w,h);
    c.fillStyle=color;c.textAlign='center';c.textBaseline='middle';
    c.fillText(text,x,y+.5);
    c.restore();
  }
  // Sharp rectilinear price plate — printed atlas style
  badge(p,x,y){
    const c=this.c;
    const {density,scale}=this.options,value=plottedValue(p,density);
    const text=scale?.format?scale.format(value):value.toFixed(scale?0:1);
    c.font='700 11px "Georgia","Segoe UI",sans-serif';
    const half=Math.max(20,Math.ceil(c.measureText(text).width/2+9));
    if(x<half||x>this.w-half||!this.reserve(x,y,half*2+2,19,3))return false;
    c.save();
    c.fillStyle='#fbfaf6f7';
    c.fillRect(x-half,y-9,half*2,18);
    c.strokeStyle='#1a242b88';c.lineWidth=1;
    c.strokeRect(x-half,y-9,half*2,18);
    c.fillStyle='rgb('+rgb(value,scale)+')';
    c.fillRect(x-half,y-9,4,18);
    c.fillStyle='#1a242b';c.textAlign='center';c.textBaseline='middle';
    c.fillText(text,x+2,y+.5);
    c.restore();
    this.hits.push({x,y,r:12,item:p,badge:true,half});
    return true;
  }
  hit(x,y){
    let found,score=Infinity;
    for(const hit of this.hits||[]){
      const gap=hit.badge?Math.max(Math.abs(x-hit.x)*hit.r/(hit.half+1),Math.abs(y-hit.y)*1.25):Math.hypot(x-hit.x,y-hit.y);
      if(gap<=hit.r&&gap<=score){score=gap;found=hit.item}
    }
    return found;
  }
  events(){
    const el=this.el,down=new Map();
    this.releasePointers=()=>{
      for(const id of down.keys())if(el.hasPointerCapture(id))el.releasePointerCapture(id);
      down.clear();el.classList.remove('drag');
    };
    let moved=false,prev;
    const local=e=>{const b=el.getBoundingClientRect();return [e.clientX-b.left,e.clientY-b.top]};
    const gesture=()=>{
      const [a,b]=[...down.values()];
      return b?[(a[0]+b[0])/2,(a[1]+b[1])/2,Math.max(1,Math.hypot(a[0]-b[0],a[1]-b[1]))]:a;
    };
    el.onwheel=e=>{
      e.preventDefault();this.hover();this.magnify(Math.exp(-clamp(e.deltaY*(e.deltaMode?14:1),-200,200)*.0027),...local(e));
    };
    el.onpointerdown=e=>{
      if(e.button!==0)return;
      this.hover();el.setPointerCapture(e.pointerId);down.set(e.pointerId,local(e));
      moved=down.size>1;prev=gesture();el.classList.add('drag');
    };
    el.onpointermove=e=>{
      const pos=local(e);
      if(!down.has(e.pointerId)){
        if(e.pointerType==='mouse'){
          const item=this.hit(...pos);el.style.cursor=item?'pointer':'grab';this.hover(item,...pos);
        }
        return;
      }
      down.set(e.pointerId,pos);
      const now=gesture();
      if(!moved&&Math.hypot(now[0]-prev[0],now[1]-prev[1])<4)return;
      moved=true;
      this.cx-=(now[0]-prev[0])/this.zoom;this.cy-=(now[1]-prev[1])/this.zoom;
      if(now[2]&&prev[2])this.magnify(now[2]/prev[2],now[0],now[1]);
      prev=now;this.redraw();
    };
    el.onpointerleave=()=>this.hover();
    el.onpointerup=el.onpointercancel=e=>{
      if(!down.delete(e.pointerId))return;
      if(down.size){prev=gesture();return}
      el.classList.remove('drag');
      if(!moved&&e.type==='pointerup'){
        const pos=local(e);this.select(this.hit(...pos)||this.point(...pos));
      }
    };
    el.onkeydown=e=>{
      const dirs={ArrowUp:[0,-1],ArrowLeft:[-1,0],ArrowRight:[1,0],ArrowDown:[0,1]};
      if(dirs[e.key]){const [x,y]=dirs[e.key];this.cx+=x*70/this.zoom;this.cy+=y*70/this.zoom;this.redraw()}
      else if(e.key==='+'||e.key==='=')this.magnify(1.6);
      else if(e.key==='-')this.magnify(1/1.6);
      else if(e.key==='Enter')this.select(this.point(this.w/2,this.h/2));
      else return;
      e.preventDefault();
    };
  }
}
