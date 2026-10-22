import { mkdir, writeFile } from 'node:fs/promises';
import path from 'node:path';
import sharp from 'sharp';
import { poseFaceProfiles } from '../src/core/pose-face';

const crops: Record<string, [number, number, number, number]> = { sakura: [540,175,170,150], aoi: [580,175,170,150], yuzuki: [530,185,170,150], rin: [550,160,170,150] };
const output = path.resolve('public/assets/characters/examples/expressions-v3');
const qa = path.resolve('docs/qa/character-repair'); await mkdir(qa, { recursive: true });
const report: Record<string, unknown> = {};
function inside(x: number, y: number, polygon: {x:number;y:number}[]) {
  let hit=false;
  for(let a=0,b=polygon.length-1;a<polygon.length;b=a++) if((polygon[a].y>y)!==(polygon[b].y>y) && x<(polygon[b].x-polygon[a].x)*(y-polygon[a].y)/(polygon[b].y-polygon[a].y)+polygon[a].x) hit=!hit;
  return hit;
}
function edgeDistance(x: number,y: number, polygon:{x:number;y:number}[]) {
  let best=1e9; for(let a=0,b=polygon.length-1;a<polygon.length;b=a++) {const p=polygon[a],q=polygon[b],dx=q.x-p.x,dy=q.y-p.y,t=Math.max(0,Math.min(1,((x-p.x)*dx+(y-p.y)*dy)/(dx*dx+dy*dy)));best=Math.min(best,Math.hypot(x-p.x-t*dx,y-p.y-t*dy));}return best;
}
function sample(data: Buffer,w:number,h:number,x:number,y:number,c:number) {
  const ix=Math.max(0,Math.min(w-2,Math.floor(x))),iy=Math.max(0,Math.min(h-2,Math.floor(y))),fx=Math.max(0,Math.min(1,x-ix)),fy=Math.max(0,Math.min(1,y-iy));
  const i=(iy*w+ix)*4;return (data[i+c]*(1-fx)+data[i+4+c]*fx)*(1-fy)+(data[i+w*4+c]*(1-fx)+data[i+w*4+4+c]*fx)*fy;
}
type Registration={scale:number;angle:number;tx:number;ty:number;cost:number};
function map(x:number,y:number,r:Registration,w=170,h=150) {const a=r.angle*Math.PI/180,dx=x-w/2,dy=y-h/2;return {x:(dx*Math.cos(a)-dy*Math.sin(a))*r.scale+w/2+r.tx,y:(dx*Math.sin(a)+dy*Math.cos(a))*r.scale+h/2+r.ty};}
function register(reference:Buffer,generated:Buffer,exclude:(x:number,y:number)=>boolean):Registration {
  const points:Array<[number,number,number,number,number]>=[];
  for(let y=8;y<140;y+=4)for(let x=12;x<158;x+=4) {const i=(y*170+x)*4;if(reference[i+3]>240&&!exclude(x,y))points.push([x,y,reference[i],reference[i+1],reference[i+2]]);}
  const score=(r:Registration)=> {let total=0,n=0;for(const [x,y,red,green,blue]of points){const p=map(x,y,r);if(p.x<1||p.x>168||p.y<1||p.y>148)continue;const j=(Math.round(p.y)*170+Math.round(p.x))*4;total+=Math.abs(red-generated[j])*.25+Math.abs(green-generated[j+1])*.5+Math.abs(blue-generated[j+2])*.25;n++;}return total/Math.max(1,n);};
  let best:Registration={scale:1,angle:0,tx:0,ty:0,cost:Infinity};
  for(let scale=.7;scale<=1.6001;scale+=.05)for(let angle=-6;angle<=6;angle+=3)for(let tx=-30;tx<=30;tx+=3)for(let ty=-30;ty<=30;ty+=3){const r={scale,angle,tx,ty,cost:0};r.cost=score(r);if(r.cost<best.cost)best=r;}
  const coarse={...best};
  for(let scale=coarse.scale-.02;scale<=coarse.scale+.0201;scale+=.01)for(let angle=coarse.angle-.75;angle<=coarse.angle+.7501;angle+=.75)for(let tx=coarse.tx-1.5;tx<=coarse.tx+1.5001;tx+=.5)for(let ty=coarse.ty-1.5;ty<=coarse.ty+1.5001;ty+=.5){const r={scale,angle,tx,ty,cost:0};r.cost=score(r);if(r.cost<best.cost)best=r;}
  return best;
}

for (const [id,[cx,cy,cw,ch]] of Object.entries(crops)) {
  const sourceFile=`public/assets/characters/examples/${id}.png`,sheet=`public/assets/characters/examples/repair-source/${id}-blink.png`;
  const {data:original,info}=await sharp(sourceFile).ensureAlpha().raw().toBuffer({resolveWithObject:true});
  const reference=await sharp(sourceFile).extract({left:cx,top:cy,width:cw,height:ch}).resize(170,150).ensureAlpha().raw().toBuffer();
  const meta=await sharp(sheet).metadata(); const sw=meta.width!,sh=meta.height!;
  const destination=path.join(output,id);await mkdir(destination,{recursive:true});
  const frames:Buffer[]=[],registrations:Registration[]=[];
  const masks=Object.values(poseFaceProfiles[id].eyes).map(e=>{const x=e.mask.reduce((s,p)=>s+p.x,0)/e.mask.length*1254,y=e.mask.reduce((s,p)=>s+p.y,0)/e.mask.length*1254;return e.mask.map(p=>({x:x+(p.x*1254-x)*1.18,y:y+(p.y*1254-y)*1.18}));});
  const exclude=(x:number,y:number)=>masks.some(mask=>inside(x+cx,y+cy,mask)) || (x>45&&x<125&&y>65&&y<115);
  const cells=[];
  for(let f=0;f<4;f++){const x=Math.floor((f%2)*sw/2),y=Math.floor(Math.floor(f/2)*sh/2),width=Math.floor((f%2+1)*sw/2)-x,height=Math.floor((Math.floor(f/2)+1)*sh/2)-y;
    const cell=await sharp(sheet).extract({left:x,top:y,width,height}).resize(680,600).ensureAlpha().raw().toBuffer();cells.push(cell);
    const small=await sharp(cell,{raw:{width:680,height:600,channels:4}}).resize(170,150).raw().toBuffer(); registrations.push(register(reference,small,exclude));
  }
  for(let f=0;f<4;f++){
    const data=Buffer.from(original);
    if(f>0) for(const mask of masks) {
      const x0=Math.floor(Math.min(...mask.map(p=>p.x))),x1=Math.ceil(Math.max(...mask.map(p=>p.x))),y0=Math.floor(Math.min(...mask.map(p=>p.y))),y1=Math.ceil(Math.max(...mask.map(p=>p.y)));
      for(let y=y0;y<=y1;y++)for(let x=x0;x<=x1;x++)if(inside(x+.5,y+.5,mask)){
        const a=Math.min(1,edgeDistance(x+.5,y+.5,mask)/1.2),q=map(x-cx,y-cy,registrations[f]);const i=(y*info.width+x)*4;
        for(let c=0;c<3;c++) data[i+c]=Math.round(original[i+c]*(1-a)+sample(cells[f],680,600,q.x*4,q.y*4,c)*a);
      }
    }
    const png=await sharp(data,{raw:{width:info.width,height:info.height,channels:4}}).png().toBuffer();frames.push(png);
    if(f>0)await writeFile(path.join(destination,['open','half','narrow','closed'][f]+'.png'),png);
  }
  const overlays=[];for(let f=0;f<4;f++)overlays.push({input:await sharp(frames[f]).extract({left:cx,top:cy,width:cw,height:ch}).resize(510,450).png().toBuffer(),left:f*510,top:0});
  await sharp({create:{width:2040,height:450,channels:4,background:'#ded7dc'}}).composite(overlays).png().toFile(path.join(qa,`${id}-authored-blink.png`));
  report[id]={registrations,frames:['open (original)','half','narrow','closed'],source:sheet,method:'imagegen authored frames; register to original crop, preserve original outside each eye'};
  console.log(id,registrations.map(r=>r.cost.toFixed(2)).join(','));
}
await writeFile(path.join(qa,'blink-registration.json'),JSON.stringify(report,null,2)+'\n');
