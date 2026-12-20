import type { Floor, GameEvent, Gate, ShaftGame } from '../core/ShaftGame';

export interface ShaftRenderOptions { reducedMotion?: boolean; preview?: boolean }
export type ShaftCanvas = CanvasRenderingContext2D;
type Scene = Pick<ShaftGame, 'x'|'depth'|'floors'|'gates'|'target'|'shotTarget'|'charge'|'totalDepth'|'grounded'|'velocityX'|'fallSpeed'>;
type EventData = Pick<GameEvent,'type'|'x'|'depth'|'gateId'>;
type Point = {x:number; y:number};
type Camera = {width:number; height:number; top:number; unit:number; left:number; span:number};
type Tile = 'miner'|'rock'|'crystal'|'gold'|'seam'|'latch'|'station'|'spire';
type Particle = {x:number; depth:number; vx:number; vd:number; age:number; life:number; size:number; spin:number; angle:number; gold:boolean; smoke:boolean};
type Ring = {x:number; depth:number; age:number; kind:GameEvent['type']};
type Crop = readonly [number,number,number,number];

const TAU = 2*Math.PI;
const pad = (n:number) => String(n).padStart(2,'0');
const bound = (v:number,lo:number,hi:number) => Math.min(hi,Math.max(lo,v));
const pt = (x:number,y:number):Point => ({x,y});
const xAt = (cam:Camera,x:number) => cam.left+(x+1)*cam.span*.5;
const yAt = (cam:Camera,z:number) => (z-cam.top)*cam.unit;

// Transparent margins in the eight orthographic model renders are cropped
// before placement so the platforms meet their actual collision boundaries.
const atlasFrames:Record<Tile,Crop> = {
  miner:[76,9,104,174], rock:[264,70,240,52], crystal:[520,72,240,48], gold:[776,72,240,48],
  seam:[48,207,160,162], latch:[309,207,150,162], station:[543,207,194,162], spire:[824,207,144,162],
};
function hash(a:number,b:number) {
  let k=Math.imul(a+941,374761393)+Math.imul(b+853,668265263);
  k=Math.imul(k^(k>>>13),1274126177);
  return ((k^(k>>>16))>>>0)/4294967296;
}
function path(c:ShaftCanvas,p:Point[],close:boolean) {
  c.beginPath(); c.moveTo(p[0].x,p[0].y);
  for(let i=1;i<p.length;i++) c.lineTo(p[i].x,p[i].y);
  if(close) c.closePath();
}
function poly(c:ShaftCanvas,p:Point[],color:string) { path(c,p,true); c.fillStyle=color; c.fill() }
function stroke(c:ShaftCanvas,p:Point[],color:string,width=1) { path(c,p,false); c.strokeStyle=color; c.lineWidth=width; c.stroke() }
function glow(c:ShaftCanvas,x:number,y:number,r:number,inner:string,outer:string) {
  const g=c.createRadialGradient(x,y,0,x,y,Math.max(.2,r));g.addColorStop(0,inner);g.addColorStop(1,outer);
  c.fillStyle=g;c.fillRect(x-r,y-r,2*r,2*r);
}
function rect(c:ShaftCanvas,x:number,y:number,w:number,h:number,color:string) {c.fillStyle=color;c.fillRect(x,y,w,h)}
function lamp(c:ShaftCanvas,x:number,y:number,r:number,warm:boolean) {
  glow(c,x,y,r,warm?'rgba(255,180,82,.21)':'rgba(83,226,207,.16)',warm?'rgba(255,180,82,0)':'rgba(83,226,207,0)');
  rect(c,x-r*.17,y-1,r*.34,2,warm?'#ffdc9c':'#ace9db');
}
function draw(c:ShaftCanvas,img:CanvasImageSource|null,tile:Tile,x:number,y:number,w:number,h:number) {
  if(!img || w<=0 || h<=0) return;
  const [sx,sy,sw,sh]=atlasFrames[tile];
  c.drawImage(img,sx,sy,sw,sh,x,y,w,h);
}

function crystalBanks(c:ShaftCanvas,image:CanvasImageSource|null,cam:Camera,near:boolean) {
  if(!image) return;
  const w=cam.width,pitch=w*(near?.62:.78),scroll=cam.top*cam.unit*(near?.71:.30);
  const first=Math.floor(scroll/pitch)-1,last=Math.ceil((scroll+cam.height)/pitch);
  for(let i=first;i<=last;i++) {
    const seed=near?51:93, side=hash(i,seed)>.5?1:-1, richness=hash(i,seed+1);
    const anchor=near ? w*(.018+.04*richness) : w*(.13+.23*richness);
    const x=side===1?anchor:w-anchor,y=(i+.25+.46*hash(i,seed+2))*pitch-scroll;
    const h=w*((near?.09:.048)+richness*(near?.063:.04)), slope=side*(.42+hash(i,seed+3)*.51);
    if(y+h<0 || y-h>cam.height) continue;
    const warm=(Math.floor(i/2)%4+4)%4===2, strength=near?.58:.27;
    c.save();c.translate(x,y);
    glow(c,side*h*.16,-h*.18,h*(near?1.60:1.30),warm?'rgba(159,136,93,.13)':'rgba(51,173,169,.17)','rgba(44,119,125,0)');
    const vein=[pt(-side*h*.51,h*.48),pt(-side*h*.28,h*.33),pt(-side*h*.21,h*.17),
      pt(side*h*.15,-h*.07),pt(side*h*.22,-h*.24),pt(side*h*.56,-h*.47),pt(side*h*.73,-h*.69)];
    stroke(c,vein,warm?'rgba(150,131,97,.31)':'rgba(95,164,164,.31)',near?1.6:1.1);
    stroke(c,[vein[2],pt(-side*h*.34,h*.02),pt(-side*h*.24,-h*.13)],'rgba(110,166,158,.23)',.85);
    // Growths emerge diagonally from a seam in the wall, away from the
    // horizontal silhouettes used for all walkable and breakable surfaces.
    c.rotate(slope);c.scale(side,1);c.globalAlpha=strength;
    draw(c,image,'spire',-h*.40,-h*.91,h*.80,h*.91);
    if(richness>.43) {
      c.translate(h*.18,h*.07);c.rotate(.49);c.scale(-1,1);c.globalAlpha=strength*.78;
      draw(c,image,'spire',-h*.22,-h*.47,h*.43,h*.49);
    }
    c.restore();
  }
}

function background(c:ShaftCanvas,cam:Camera,clock:number,atlas:CanvasImageSource|null) {
  const {width:w,height:h}=cam;
  const bg=c.createLinearGradient(0,0,w,h*.3);
  bg.addColorStop(0,'#101824');bg.addColorStop(.46,'#1f3845');bg.addColorStop(.72,'#213b43');bg.addColorStop(1,'#111d28');
  c.fillStyle=bg;c.fillRect(0,0,w,h);
  // Back wall moves more slowly than the collision layer. Vertical shafts and
  // offset fault lines keep the camera orthographic and the direction legible.
  const pitch=w*.225, scroll=cam.top*cam.unit*.26;
  const vertex=(col:number,row:number) => pt((col+(hash(col+21,row)-.5)*.58)*pitch,
    (row+(hash(col,row+36)-.5)*.63)*pitch-scroll);
  for(let col=-1;col<6;col++) {
    const row0=Math.floor(scroll/pitch)-2;
    for(let row=row0;row<row0+Math.ceil(h/pitch)+5;row++) {
      const u=hash(col,row),v=hash(row,col+33);
      const a=vertex(col,row),b=vertex(col+1,row),d=vertex(col+1,row+1),e=vertex(col,row+1);
      const ridge=pt(a.x+(d.x-a.x)*(.22+.57*u),a.y+(d.y-a.y)*(.27+.45*v));
      const tint=17+Math.floor(11*u), color=(l:number) => 'rgb('+(tint+l)+','+(tint+14+l)+','+(tint+24+l)+')';
      poly(c,[a,b,d,e],color(0));poly(c,[a,b,ridge],color(-3));poly(c,[ridge,b,d],color(4));
      if(u>.38)stroke(c,[a,ridge,pt(ridge.x+(d.x-ridge.x)*.31,ridge.y+(d.y-ridge.y)*.31)],color(8),.75);
      if(v>.57) {
        const k=pt(e.x+(ridge.x-e.x)*.42,e.y+(ridge.y-e.y)*.42);
        stroke(c,[e,k,pt(k.x+pitch*.13,k.y-pitch*.06),ridge],'#344852',.8);
      }
    }
  }
  const hazeX=w*.56+Math.sin(cam.top/94)*w*.13;
  glow(c,hazeX,h*.43,Math.max(w*.65,h*.43),'rgba(62,130,132,.26)','rgba(41,98,110,0)');
  crystalBanks(c,atlas,cam,false);
  // An old hoist tower on the back wall, flanged pipework and hanging cables.
  const towerX=w*.65, towerW=w*.18, girder=Math.max(2,w*.009), cell=w*.245;
  const midScroll=cam.top*cam.unit*.43;
  for(const x of [towerX,towerX+towerW]) {
    rect(c,x,0,girder,h,'#172b35');rect(c,x+girder,0,1,h,'#395057');
  }
  for(let row=Math.floor(midScroll/cell)-1;row<=Math.ceil((midScroll+h)/cell);row++) {
    const y=row*cell-midScroll;
    stroke(c,[pt(towerX+girder,y+1),pt(towerX+towerW,y+cell-2),pt(towerX+girder,y+cell-2),pt(towerX+towerW,y+1)],'#1c323d',girder*.9);
    rect(c,towerX-3,y,towerW+girder+6,girder,'#20353e');
    stroke(c,[pt(towerX-3,y),pt(towerX+towerW+5,y)],'#415251',.9);
    if((row%4+4)%4===2) {
      const sideX=towerX+towerW+girder;
      rect(c,sideX,y+6,10,6,'#2e4549');lamp(c,sideX+4,y+10,w*.036,true);
    }
  }
  for(const frac of [.105,.12,.26,.272]) {
    const x=frac*w;stroke(c,[pt(x,0),pt(x,h)],frac<.2?'#1e3039':'#233a41',frac<.2?1.4:2.8);
  }
  const seg=w*.255;
  for(const side of [-1,1]) {
    const borderX=(inset:number) => side<0?inset:w-inset, nearScroll=cam.top*cam.unit*.72;
    const row0=Math.floor(nearScroll/seg)-1;
    for(let row=row0;row<row0+Math.ceil(h/seg)+3;row++) {
      const y=row*seg-nearScroll;
      const a=w*(.025+.053*hash(row,side)), b=w*(.025+.053*hash(row+1,side));
      const shoulder=w*(.062+.05*hash(row,side+7));
      const outer=borderX(-3), top=borderX(a), ridge=borderX(shoulder), bottom=borderX(b);
      poly(c,[pt(outer,y),pt(top,y),pt(ridge,y+seg*.39),pt(bottom,y+seg),pt(outer,y+seg+1)],'#14212b');
      poly(c,[pt(top,y),pt(ridge,y+seg*.39),pt(bottom,y+seg),pt(borderX(a*.69),y+seg*.65)],'#263740');
      stroke(c,[pt(top,y),pt(ridge,y+seg*.39),pt(bottom,y+seg)],'#3b4c51',.85);
      if(hash(row,side+20)>.63) stroke(c,[pt(borderX(a*.52),y+seg*.19),pt(borderX(shoulder*.68),y+seg*.38),pt(borderX(shoulder*.54),y+seg*.45),pt(borderX(b*.73),y+seg*.64)],'#557173',1);
    }
  }
  crystalBanks(c,atlas,cam,true);
  for(let i=0;i<24;i++) {
    const x=w*(.05+.9*hash(i,32));
    const d=(i*.121+hash(i,11))*h, speed=cam.top*cam.unit*.54 + clock*(1+hash(i,13)*3);
    const y=((d-speed)%h+h)%h, size=hash(i,5)>.78?1.45:.8;
    rect(c,x,y,size,size,'rgba(166,202,192,.45)');
  }
}

function guide(c:ShaftCanvas,cam:Camera,from:Point,to:Point,clock:number,gold:boolean) {
  const dx=to.x-from.x,dy=to.y-from.y,d=Math.hypot(dx,dy);
  if(d<15) return;
  const nx=dx/d,ny=dy/d, near=Math.min(13,d*.20), end=Math.max(near,d-8);
  const color=gold?'rgba(252,215,145,.85)':'rgba(218,249,229,.86)';
  for(let a=near;a<end;a+=8) {
    const b=Math.min(end,a+3);
    stroke(c,[pt(from.x+nx*a,from.y+ny*a),pt(from.x+nx*b,from.y+ny*b)],color,1);
  }
  const a=(clock*20)%Math.max(1,end-near)+near, pos=pt(from.x+nx*a,from.y+ny*a);
  stroke(c,[pt(pos.x-nx*4+ny*2.5,pos.y-ny*4-nx*2.5),pos,pt(pos.x-nx*4-ny*2.5,pos.y-ny*4+nx*2.5)],color,1.4);
}

function demo():{floors:Floor[];gates:Gate[]} {
  const floors:Floor[]=[],gates:Gate[]=[];
  for(let i=0;i<11;i++) {
    const x=[0,-.64,.18,.51,-.26][i%5], radius=.22, depth=4+i*21;
    const kind:Gate['kind']=i%4===3?'vein':i%4===1?'seam':'crystal';
    const left=x-radius,right=x+radius;
    gates.push({id:i+1,kind,x,y:0,depth,radius,side:kind==='seam',cleared:false,group:0,layer:0,floorId:i+1});
    const gapsRight=x<.15;
    const spans:Floor['spans']=gapsRight?
      [{left:-1,right:left,kind:'rock',gateId:0},{left,right,kind:'gate',gateId:i+1},{left:right,right:.69,kind:'rock',gateId:0},{left:.69,right:1,kind:'gap',gateId:0}]:
      [{left:-1,right:-.69,kind:'gap',gateId:0},{left:-.69,right:left,kind:'rock',gateId:0},{left,right,kind:'gate',gateId:i+1},{left:right,right:1,kind:'rock',gateId:0}];
    floors.push({id:i+1,depth,thickness:2,spans});
  }
  return {floors,gates};
}
export class ShaftRenderer {
  private atlas:CanvasImageSource|null=null;
  private sample=demo();
  private clock=0;
  private cameraDepth:number|null=null;
  private facing=1;
  private wasGrounded=false;
  private landingAge=1;
  private fragments:Particle[]=[];
  private pulses:Ring[]=[];
  private gateMap=new Map<number,Gate>();
  private previousGates:Gate[]|null=null;
  private kick=0;
  private counter=0;

  setAtlas(image:CanvasImageSource|null) { this.atlas=image }
  reset() {
    this.clock=0;this.cameraDepth=null;this.facing=1;this.wasGrounded=false;this.landingAge=1;
    this.fragments=[];this.pulses=[];this.previousGates=null;this.kick=0;this.counter=0;
  }
  effects(events:readonly EventData[]) {
    let burst=false;
    for(const e of events) {
      if(e.type==='burst') { burst=true;this.kick=.43 }
      if(e.type==='hit') this.kick=.33;
      const gate=this.gateMap.get(e.gateId);
      if(e.type==='break' || e.type==='hit') {
        this.kick=Math.max(this.kick,.19);
        const seq=++this.counter, count=e.type==='hit'?8:16;
        for(let i=0;i<count;i++) {
          const dir=i%2===0?-1:1, frac=hash(seq,i), radius=gate?.radius??.12;
          const smoke=i%5===0;
          this.fragments.push({x:e.x+dir*radius*frac,depth:e.depth+(frac-.5)*.9,vx:dir*(.18+hash(i,seq+18)*.63),
            vd:-3.5-hash(i,seq+26)*8,age:0,life:.36+hash(i+seq,15)*.5,size:.008+hash(i+seq,35)*.018,
            angle:hash(i,seq+71)*TAU,spin:(frac-.46)*13,gold:burst||gate?.kind==='vein',smoke});
        }
      }
      if(['break','shot','burst','hit','ready','net'].includes(e.type)) this.pulses.push({x:e.x,depth:e.depth,age:0,kind:e.type});
    }
    if(this.fragments.length>120) this.fragments.splice(0,this.fragments.length-120);
    if(this.pulses.length>12) this.pulses.splice(0,this.pulses.length-12);
  }

  render(c:ShaftCanvas,width:number,height:number,state:Scene|null,dt:number,options:ShaftRenderOptions={}) {
    if(width<=0||height<=0) return;
    const delta=bound(Number.isFinite(dt)?dt:0,0,.10), quiet=!!options.reducedMotion;
    this.clock+=delta; this.kick=Math.max(0,this.kick-delta*1.7);
    const z=state?.depth??(quiet?0:(this.clock*1.65)%90), px=state?.x??-.25;
    const gates=state?.gates??this.sample.gates, floors=state?.floors??this.sample.floors;
    if(this.previousGates!==gates) {this.gateMap=new Map(gates.map(g=>[g.id,g]));this.previousGates=gates}
    const ux=Math.min(height/102,width/57), desired=z-height*.305/ux;
    if(this.cameraDepth===null || Math.abs(desired-this.cameraDepth)>82 || delta===0 && Math.abs(desired-this.cameraDepth)>40) this.cameraDepth=desired;
    else this.cameraDepth+=(desired-this.cameraDepth)*(1-Math.exp(-delta*(quiet?15:8.2)));
    const edge=Math.max(5,width*.036);
    const cam:Camera={width,height,top:this.cameraDepth,unit:ux,left:edge,span:width-edge*2};
    const player=pt(xAt(cam,px),yAt(cam,z)), current=floors.find(f=>f.depth>=z-.09);
    const target=state?.target??(state?null:gates[0]), shot=state?.shotTarget??null;
    c.save();c.beginPath();c.rect(0,0,width,height);c.clip();
    c.lineJoin='round';c.lineCap='round';
    if(!quiet && this.kick>0) c.translate(Math.sin(this.clock*58)*this.kick*2,Math.cos(this.clock*53)*this.kick*2);
    background(c,cam,quiet?0:this.clock,this.atlas);
    const endDepth=state?.totalDepth??220;
    const stationY=yAt(cam,endDepth);
    if(stationY < height+90 && stationY > -height*.35) this.drawStation(c,cam,stationY);
    for(const floor of floors) {
      const y=yAt(cam,floor.depth);
      if(y < -65 || y > height+80) continue;
      this.drawFloor(c,cam,floor,y,current?.id===floor.id,target?.id??0,shot?.id??0);
    }
    if(target) {
      const dest=pt(xAt(cam,target.x),yAt(cam,target.depth)-3);
      guide(c,cam,pt(player.x,player.y+2),dest,quiet?0:this.clock,target.kind==='vein');
    }
    this.drawEffects(c,cam,player,delta,quiet);
    const vx=state?.velocityX??0, speed=state?.fallSpeed??2;
    const grounded=!!state?.grounded;
    if(grounded&&!this.wasGrounded) this.landingAge=0;
    this.wasGrounded=grounded;
    this.landingAge=Math.min(1,this.landingAge+delta);
    if(Math.abs(vx)>.04) this.facing=Math.sign(vx);
    this.drawMiner(c,cam,player,vx,speed,grounded,state?.charge===3,quiet);
    c.restore();
  }

  private drawFloor(c:ShaftCanvas,cam:Camera,f:Floor,y:number,active:boolean,targetId:number,shotId:number) {
    const w=cam.width,thick=bound(f.thickness*cam.unit+w*.017,13,30);
    const rail=active?'#b3c6ba':'#7e948e';
    // Each lit wall plate indicates the elevation of an actual walkable floor.
    const markerX=3,tagW=bound(w*.088,26,40),tagH=bound(w*.029,9,12);
    rect(c,markerX,y-tagH-4,tagW,tagH,'rgba(12,24,30,.9)');
    rect(c,markerX,y-tagH-4,2,tagH,active?'#7bdcc7':'#415958');
    c.font='bold '+Math.max(7,Math.floor(tagH*.73))+'px monospace';c.textAlign='center';c.textBaseline='middle';
    c.fillStyle=rail;c.fillText('L'+pad(f.id),markerX+tagW*.54,y-4-tagH*.50);
    for(const span of f.spans) {
      const l=xAt(cam,span.left),r=xAt(cam,span.right),width=Math.max(0,r-l);
      if(width<.5 || span.kind==='gap') continue;
      const gate=span.kind==='gate'?this.gateMap.get(span.gateId):null;
      if(gate?.cleared) continue;
      if(gate && gate.kind!=='rock') {
        this.drawGate(c,cam,gate,l,r,y,thick,targetId===gate.id,shotId===gate.id);
      } else {
        const slabMax=Math.max(85,w*.37), count=Math.max(1,Math.ceil(width/slabMax));
        const step=width/count;
        for(let i=0;i<count;i++) {
          c.save();
          c.translate(l+i*step+(i%2===0?0:step),y);
          if(i%2!==0) c.scale(-1,1);
          draw(c,this.atlas,'rock',-.18,-.5,step+.36,thick);
          c.restore();
        }
        if(width>w*.30 && (f.id+Math.round(span.left*9))%3===0) {
          const size=bound(w*.07,17,33), x=span.left<=-.99?l+w*.061:r-size*.9;
          draw(c,this.atlas,'spire',x-size*.5,y-size*.90,size,size*.95);
          glow(c,x,y-4,size*.72,'rgba(95,201,195,.11)','rgba(95,201,195,0)');
        }
      }
    }
  }

  private drawGate(c:ShaftCanvas,cam:Camera,g:Gate,l:number,r:number,y:number,thick:number,locked:boolean,shot:boolean) {
    const width=r-l,cx=(l+r)*.5, w=cam.width;
    const gold=g.kind==='vein', seam=g.kind==='seam', latch=g.kind==='latch';
    const hue=gold?'rgba(235,175,78,.19)':'rgba(102,213,209,.14)';
    glow(c,cx,y+thick*.58,Math.max(width*.62,18),hue,gold?'rgba(235,175,78,0)':'rgba(102,213,209,0)');
    if(latch || seam) {
      // Their modelled bases bridge the entire collidable slot, and the
      // upright mechanism is mounted on its far edge at deck level.
      draw(c,this.atlas,latch?'rock':'crystal',l,y,width,thick*.86);
      const artW=Math.min(width*.88,w*(latch?.135:.15)), artH=seam?artW*.84:artW*.77;
      draw(c,this.atlas,latch?'latch':'seam',cx-artW/2,y-artH+2,artW,artH);
      if(shot) {
        const ay=y-artH*.44,radius=Math.max(8,artW*.28);
        c.beginPath();c.arc(cx,ay,radius,0,TAU);c.lineWidth=1.4;c.strokeStyle='#f8d79e';c.stroke();
      }
    } else {
      draw(c,this.atlas,gold?'gold':'crystal',l,y-.6,width,thick*(gold?1.12:1));
    }
    if(locked) {
      const top=y-(latch||seam?Math.min(width*.5,w*.074):3)-2, bottom=y+thick+3;
      const len=bound(width*.14,4,11), frame=[pt(l-2,top),pt(r+2,top),pt(r+2,bottom),pt(l-2,bottom)];
      for(let i=0;i<frame.length;i++) {
        const p=frame[i],dx=i===0||i===3?1:-1,dy=i<2?1:-1;
        const points=[pt(p.x+len*dx,p.y),p,pt(p.x,p.y+dy*Math.min(6,(bottom-top)*.34))];
        stroke(c,points,'#23373b',3.2);stroke(c,points,'#e7f7df',1.6);
      }
    }
  }

  private drawStation(c:ShaftCanvas,cam:Camera,y:number) {
    const w=cam.width,x=cam.width*.5,stationW=cam.span*.48,stationH=stationW*atlasFrames.station[3]/atlasFrames.station[2];
    glow(c,x,y-stationH*.3,stationW*.69,'rgba(240,190,112,.26)','rgba(225,164,88,0)');
    draw(c,this.atlas,'station',x-stationW*.5,y-stationH,stationW,stationH);
    draw(c,this.atlas,'rock',cam.left,y,cam.span*.5,Math.max(15,w*.05));
    draw(c,this.atlas,'rock',x,y,cam.span*.50,Math.max(15,w*.05));
    lamp(c,x-stationW*.46,y-w*.055,w*.075,true);lamp(c,x+stationW*.46,y-w*.055,w*.075,true);
  }

  private drawMiner(c:ShaftCanvas,cam:Camera,p:Point,vx:number,fall:number,grounded:boolean,charged:boolean,quiet:boolean) {
    const h=bound(Math.max(cam.unit*8.18,cam.width*.140),29,67);
    const crop=atlasFrames.miner, w=h*crop[2]/crop[3];
    if(charged) glow(c,p.x,p.y-h*.43,h*.94,'rgba(255,192,99,.20)','rgba(255,192,99,0)');
    if(grounded) {
      c.save();c.translate(p.x,p.y+.7);c.scale(1,.18);
      glow(c,0,0,h*.36,'rgba(4,14,21,.65)','rgba(4,14,21,0)');c.restore();
    }
    const walk=grounded&&!quiet&&Math.abs(vx)>.08?Math.sin(this.clock*17):0;
    const phase=Math.min(1,this.landingAge/.25);
    const compression=!quiet&&grounded?.16*(phase<.25?1-(1-4*phase)**2:((1-phase)/.75)**2):0;
    c.save();c.translate(p.x,p.y);
    if(!quiet) c.rotate(bound(vx*.065,-.14,.14)+walk*.014);
    c.scale(this.facing*(1+compression*.45),1-compression-Math.abs(walk)*.027);
    draw(c,this.atlas,'miner',-w*.5,-h,w,h);
    c.restore();
    if(!grounded && !quiet && fall>8) {
      const len=bound((fall-8)*.44,1,8);
      for(const sign of [-1,1]) {
        const x=p.x+sign*w*.28;
        stroke(c,[pt(x,p.y-h*.20),pt(x-sign*1.3,p.y-h*.20-len)],'rgba(161,216,213,.42)',1);
      }
    }
  }

  private drawEffects(c:ShaftCanvas,cam:Camera,player:Point,dt:number,quiet:boolean) {
    for(const s of this.fragments) {
      s.age+=dt;s.x+=s.vx*dt;s.depth+=s.vd*dt;s.vd+=dt*32;s.angle+=s.spin*dt;
      if(s.age>=s.life || quiet&&s.age>.17)continue;
      const x=xAt(cam,s.x),y=yAt(cam,s.depth),size=cam.span*s.size;
      const opacity=1-s.age/s.life;
      if(s.smoke) {glow(c,x,y,Math.max(2,size*(1+s.age)),s.gold?'rgba(205,164,103,'+(opacity*.38)+')':'rgba(156,206,198,'+(opacity*.34)+')','rgba(131,165,160,0)');continue}
      c.save();c.translate(x,y);c.rotate(s.angle);c.globalAlpha=opacity;
      const a=pt(-size*.48,-size*.23),b=pt(size*.54,-size*.31),d=pt(-size*.23,size*.43),tip=pt(size*.28,size*.15);
      poly(c,[a,b,tip,d],s.gold?'#b98952':'#598e97');poly(c,[a,b,d],s.gold?'#efd491':'#b6ddd2');c.restore();
    }
    this.fragments=this.fragments.filter(p=>p.age<p.life);
    for(const s of this.pulses) {
      s.age+=dt;
      if(s.age>.28)continue;
      const x=xAt(cam,s.x),y=yAt(cam,s.depth),range=cam.width*(.026+s.age*(quiet?.05:.19));
      const warm=s.kind==='burst'||s.kind==='ready'||s.kind==='hit'||s.kind==='shot', alpha=1-s.age/.28;
      const color=warm?'rgba(254,207,130,'+alpha+')':'rgba(190,239,221,'+alpha+')';
      if(s.kind==='shot' && s.age<.14)stroke(c,[pt(player.x,player.y-cam.unit*3),pt(x,y-3)],color,1.8);
      c.save();c.translate(x,y);c.scale(1,.46);c.beginPath();c.arc(0,0,range,0,TAU);c.strokeStyle=color;c.lineWidth=1+alpha;c.stroke();c.restore();
    }
    this.pulses=this.pulses.filter(p=>p.age<.28);
  }
}
