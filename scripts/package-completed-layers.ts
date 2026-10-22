/** Register authored hidden-surface artwork behind the original visible surfaces.
 * Source partitions remain immutable; completed layers intentionally overlap. */
import sharp from 'sharp';
import {mkdir,writeFile} from 'node:fs/promises';
import {examplePosePartDefinitions as definitions} from '../src/core/pose-parts';
const rows:Record<string,number[][]>={sakura:[[0,352],[374,706],[737,1090]],aoi:[[0,375],[399,718],[742,1095]],yuzuki:[[0,349],[371,722],[744,1108]],rin:[[0,369],[395,725],[746,1098]]};
// Complete object bounds, individually registered in the source illustration.
const bounds:Record<string,Record<string,number[]>>={
sakura:{'leg-back':[568,518,790,1108],'leg-front':[477,518,704,1140],skirt:[431,477,945,784],torso:[490,286,720,500],'hair-back':[493,98,792,336],'arm-left':[446,291,550,415],'sleeve-right':[648,298,749,421],'arm-right':[687,394,803,523],'hand-left':[518,207,576,310],'hand-right':[788,501,887,557],head:[498,98,750,310]},
aoi:{'hair-back':[385,95,643,552],'leg-left':[535,495,654,1120],'leg-right':[646,507,819,1131],skirt:[471,478,837,754],torso:[568,258,744,514],cape:[482,272,770,431],'arm-left':[485,344,583,501],'hand-left':[567,445,659,498],'arm-right':[718,378,792,568],'hand-right':[770,550,810,651],head:[569,130,719,300]},
yuzuki:{seat:[431,717,654,1088],'leg-left':[673,685,833,1123],'leg-right':[701,675,950,1077],skirt:[495,567,906,975],torso:[458,306,795,722],'hair-left':[405,105,625,564],'hair-right':[616,105,833,552],'arm-left':[472,323,578,603],'arm-right':[714,344,794,584],'book-hands':[559,496,802,588],head:[505,105,717,320]},
rin:{'leg-raised':[372,563,599,723],'leg-standing':[591,745,720,1150],'trousers-raised':[536,416,694,754],'trousers-standing':[622,416,785,810],torso:[449,263,775,561],'hair-back':[526,107,745,281],'arm-left':[382,212,576,380],'arm-right':[740,324,922,562],'hand-left':[455,166,579,240],'hand-right':[901,527,1002,583],head:[536,107,706,290]}};
const report:Record<string,unknown>={};
for(const [id,defs]of Object.entries(definitions)){
 const raw=[];for(const d of defs)raw.push(await sharp(`public/assets/characters/examples/parts/${id}/${d.id}.png`).ensureAlpha().raw().toBuffer());
 const sheet=`public/assets/characters/examples/repair-source/${id}-layers.png`,meta=await sharp(sheet).metadata();
 const order=defs.map((d,i)=>({d,i})).sort((a,b)=>{const rank=(role:string)=>role==='hair'?0:role==='seat'?1:role.startsWith('leg')?2:role==='head'?3:role==='torso'?4:role==='skirt'?5:role.startsWith('arm')?6:7;return rank(a.d.role)-rank(b.d.role)||a.i-b.i;});
 await mkdir(`public/assets/characters/examples/parts-v3/${id}`,{recursive:true});const previews=[];const details=[];
 for(let n=0;n<order.length;n++){
 const {d,i}=order[n],r=rows[id][Math.floor(i/4)],left=Math.floor(i%4*meta.width!/4),right=Math.floor((i%4+1)*meta.width!/4);
 const {data:cell,info}=await sharp(sheet).extract({left,top:r[0],width:right-left,height:r[1]-r[0]}).ensureAlpha().raw().toBuffer({resolveWithObject:true});
 // Suppress transparent speckles and retain the central authored object.
 const seen=new Uint8Array(info.width*info.height);let largest:number[]=[];
 for(let p=0;p<seen.length;p++){if(seen[p]||cell[p*4+3]<32)continue;const component=[p];seen[p]=1;for(let q=0;q<component.length;q++){const a=component[q],x=a%info.width;for(const b of [x>0?a-1:-1,x<info.width-1?a+1:-1,a-info.width,a+info.width])if(b>=0&&b<seen.length&&!seen[b]&&cell[b*4+3]>=32){seen[b]=1;component.push(b);}}if(component.length>largest.length)largest=component;}
 const keep=new Uint8Array(seen.length);for(const p of largest)keep[p]=1;let x0=info.width,y0=info.height,x1=0,y1=0;for(const p of largest){x0=Math.min(x0,p%info.width);y0=Math.min(y0,Math.floor(p/info.width));x1=Math.max(x1,p%info.width);y1=Math.max(y1,Math.floor(p/info.width));}for(let p=0;p<keep.length;p++)if(!keep[p])cell[p*4+3]=0;
 const [bx,by,ex,ey]=bounds[id][d.id];const patch=await sharp(cell,{raw:info}).extract({left:x0,top:y0,width:x1-x0+1,height:y1-y0+1}).resize(ex-bx,ey-by).raw().toBuffer();
 const completed=Buffer.from(raw[i]);let added=0;
 for(let y=by;y<ey;y++)for(let x=bx;x<ex;x++){const p=y*1254+x,k=p*4,j=((y-by)*(ex-bx)+x-bx)*4;if(completed[k+3]>0||patch[j+3]<32)continue;
 // Hidden art must remain behind a real foreground object at neutral pose.
 if(!order.slice(n+1).some(({i:front})=>raw[front][k+3]>240))continue;
 patch.copy(completed,k,j,j+4);added++;}
 const file=`public/assets/characters/examples/parts-v3/${id}/${d.id}.png`;await sharp(completed,{raw:{width:1254,height:1254,channels:4}}).png().toFile(file);
 const tile=await sharp(completed,{raw:{width:1254,height:1254,channels:4}}).trim().resize(236,236,{fit:'contain',background:'#e9e4dd'}).png().toBuffer();const pos=defs.findIndex(v=>v.id===d.id);previews.push({input:tile,left:pos%4*256+10,top:Math.floor(pos/4)*278+8});previews.push({input:Buffer.from(`<svg width="256" height="30"><text x="128" y="20" text-anchor="middle" font-family="sans-serif" font-size="15">${d.id}</text></svg>`),left:pos%4*256,top:Math.floor(pos/4)*278+246});details.push({id:d.id,addedPixels:added});
 }
 await sharp({create:{width:1024,height:834,channels:4,background:'#e9e4dd'}}).composite(previews).png().toFile(`docs/qa/character-repair/${id}-completed-parts.png`);report[id]={order:order.map(v=>v.d.id),parts:details};console.log(id,details);
}
await writeFile('docs/qa/character-repair/completed-layers.json',JSON.stringify(report,null,2)+'\n');
