// Marker-calibrated planar visual odometry. Tracks overlapping desk features, not the model.
export function project(H,x,y){const d=H[6]*x+H[7]*y+1;return Math.abs(d)>1e-6?[(H[0]*x+H[1]*y+H[2])/d,(H[3]*x+H[4]*y+H[5])/d]:null}
export function multiply(a,b){const A=[...a,1],B=[...b,1],C=Array(9).fill(0);for(let i=0;i<3;i++)for(let j=0;j<3;j++)for(let k=0;k<3;k++)C[3*i+j]+=A[3*i+k]*B[3*k+j];return Math.abs(C[8])<1e-9?null:C.slice(0,8).map(x=>x/C[8])}
function solve(M){const n=M.length;for(let i=0;i<n;i++){let p=i;for(let j=i+1;j<n;j++)if(Math.abs(M[j][i])>Math.abs(M[p][i]))p=j;[M[i],M[p]]=[M[p],M[i]];const v=M[i][i];if(Math.abs(v)<1e-10)return null;for(let k=i;k<=n;k++)M[i][k]/=v;for(let j=0;j<n;j++)if(j!==i){const f=M[j][i];for(let k=i;k<=n;k++)M[j][k]-=f*M[i][k]}}return M.map(r=>r[n])}
export function fitHomography(pairs){if(pairs.length<4)return null;const M=Array.from({length:8},()=>Array(9).fill(0));for(const [x,y,u,v] of pairs){for(const r of [[x,y,1,0,0,0,-u*x,-u*y,u],[0,0,0,x,y,1,-v*x,-v*y,v]])for(let i=0;i<8;i++)for(let j=0;j<9;j++)M[i][j]+=r[i]*r[j]}return solve(M)}
export function robustHomography(pairs,w,h,seed=847){if(pairs.length<9)return null;const d=Math.max(w,h),P=pairs.map(p=>p.map(v=>v/d));let best=[],bestH=null;const rand=()=>{seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296};
 for(let k=0;k<80;k++){const ids=new Set();while(ids.size<4)ids.add(Math.floor(rand()*P.length));const H=fitHomography([...ids].map(i=>P[i]));if(!H)continue;const inliers=P.filter(([x,y,u,v])=>{const q=project(H,x,y);return q&&Math.hypot(q[0]-u,q[1]-v)<2.7/d});if(inliers.length>best.length){best=inliers;bestH=H;if(best.length>=P.length*.94)break}}
 if(best.length<9||best.length<P.length*.56)return null;const xs=best.map(p=>p[0]),ys=best.map(p=>p[1]);if((Math.max(...xs)-Math.min(...xs))*d<w*.22||(Math.max(...ys)-Math.min(...ys))*d<h*.22)return null;
 const H=fitHomography(best)||bestH;if(!H)return null;const pix=[H[0],H[1],H[2]*d,H[3],H[4],H[5]*d,H[6]/d,H[7]/d];const c=project(pix,w/2,h/2),a=project(pix,w*.25,h*.25),b=project(pix,w*.75,h*.75);if(!a||!b||!c||Math.hypot(c[0]-w/2,c[1]-h/2)>d*.28)return null;const ratio=Math.hypot(b[0]-a[0],b[1]-a[1])/Math.hypot(w*.5,h*.5);if(ratio<.65||ratio>1.55)return null;return {H:pix,inliers:best.length,quality:best.length/P.length}
}
function pyramid(gray,w,h){const levels=[{gray,w,h}];for(let n=0;n<2;n++){const p=levels.at(-1),nw=p.w>>1,nh=p.h>>1,g=new Uint8Array(nw*nh);for(let y=0;y<nh;y++)for(let x=0;x<nw;x++){const i=2*y*p.w+2*x;g[y*nw+x]=(p.gray[i]+p.gray[i+1]+p.gray[i+p.w]+p.gray[i+p.w+1]+2)>>2}levels.push({gray:g,w:nw,h:nh})}return levels}
export function features(gray,w,h){const out=[],step=Math.max(12,Math.round(Math.min(w,h)/10));for(let by=18;by<h-18;by+=step)for(let bx=18;bx<w-18;bx+=step){let best=0,p=null;for(let y=by;y<Math.min(by+step,h-15);y+=3)for(let x=bx;x<Math.min(bx+step,w-15);x+=3){let xx=0,yy=0,xy=0;for(let dy=-2;dy<=2;dy+=2)for(let dx=-2;dx<=2;dx+=2){const i=(y+dy)*w+x+dx,gx=gray[i+1]-gray[i-1],gy=gray[i+w]-gray[i-w];xx+=gx*gx;yy+=gy*gy;xy+=gx*gy}const score=(xx+yy-Math.sqrt((xx-yy)**2+4*xy*xy))*.5;if(score>best){best=score;p=[x,y]}}if(p&&best>340)out.push({p,score:best})}return out.sort((a,b)=>b.score-a.score).slice(0,92).map(x=>x.p)}
function cost(a,b,x,y,u,v,r){if(x<r||y<r||u<r||v<r||x>=a.w-r||y>=a.h-r||u>=b.w-r||v>=b.h-r)return Infinity;let sum=0,sq=0,n=0;for(let j=-r;j<=r;j++)for(let i=-r;i<=r;i++){const d=a.gray[(y+j)*a.w+x+i]-b.gray[(v+j)*b.w+u+i];sum+=d;sq+=d*d;n++}return sq/n-(sum/n)**2}
function match(A,B,p){let dx=0,dy=0;for(let l=2;l>=0;l--){const a=A[l],b=B[l],f=1<<l,x=Math.round(p[0]/f),y=Math.round(p[1]/f);if(l<2){dx*=2;dy*=2}let best=Infinity,bdx=dx,bdy=dy,second=Infinity;const range=l===2?5:2,r=l===0?3:2;for(let j=-range;j<=range;j++)for(let i=-range;i<=range;i++){const c=cost(a,b,x,y,x+dx+i,y+dy+j,r);if(c<best){second=best;best=c;bdx=dx+i;bdy=dy+j}else if(c<second)second=c}if(!Number.isFinite(best)||best>(l===0?650:1000))return null;dx=bdx;dy=bdy}return [p[0]+dx,p[1]+dy]}
export function trackFrame(prev,curr,w,h){const A=pyramid(prev,w,h),B=pyramid(curr,w,h),pts=features(prev,w,h),pairs=[];for(const p of pts){const q=match(A,B,p);if(!q)continue;const back=match(B,A,q);if(back&&Math.hypot(back[0]-p[0],back[1]-p[1])<=2.2)pairs.push([...p,...q])}return robustHomography(pairs,w,h)}
export function seedTable(w,h,x=w/2,y=h*.58){const s=Math.min(w,h)*.27;return fitHomography([[0,0,x-s*.43,y-s*.31],[1,0,x+s*.43,y-s*.31],[1,1,x+s*.64,y+s*.36],[0,1,x-s*.64,y+s*.36]])}
// Native classic marker detector and camera pose decomposition stay unchanged.
export class PersistentDesk extends window.DeskSurface{
 constructor(){super();this.reset();this.active=false}
 reset(){super.reset();this.prev=null;this.keyframes=[];this.frameAt=0;this.markerAt=-Infinity;this.lastFrameTime=-1;this.method='none';this.quality=0;this.estimated=false;this.requestedSeed=null}
 seed(x=.5,y=.58){this.requestedSeed=[x,y]}
 ready(now){return !!this.H&&now-this.seenAt<500}
 addKey(gray,now){if(!this.H)return;this.keyframes.push({gray:gray.slice(),H:this.H.slice(),at:now});if(this.keyframes.length>7)this.keyframes.shift()}
 scan(video,now){if(!this.active||video.readyState<2||now-this.frameAt<65||video.currentTime===this.lastFrameTime)return;this.frameAt=now;this.lastFrameTime=video.currentTime;
  const ratio=Math.min(1,384/Math.max(video.videoWidth,video.videoHeight)),w=Math.round(video.videoWidth*ratio),h=Math.round(video.videoHeight*ratio);if(!w||!h)return;
  if(this.canvas.width!==w||this.canvas.height!==h){this.canvas.width=w;this.canvas.height=h;this.prev=null;this.H=null;this.keyframes=[]}this.w=w;this.h=h;let gray;
  try{this.ctx.drawImage(video,0,0,w,h);const rgba=this.ctx.getImageData(0,0,w,h).data;gray=new Uint8Array(w*h);for(let i=0;i<gray.length;i++)gray[i]=(rgba[4*i]*77+rgba[4*i+1]*150+rgba[4*i+2]*29)>>8}catch{return}
  let marker=null;if(now-this.markerAt>160){this.markerAt=now;marker=window.deskDetect(gray,w,h)}
  if(marker&&!this.estimated){this.requestedSeed=null;this.H=marker.H;this.corners=marker.corners;this.seenAt=now;this.method='marker';this.quality=1;this.estimated=false;if(!this.keyframes.length||now-this.keyframes.at(-1).at>1800)this.addKey(gray,now)}
  else if(this.requestedSeed){const [x,y]=this.requestedSeed;this.requestedSeed=null;this.H=seedTable(w,h,x*w,y*h);this.seenAt=now;this.method='visual';this.estimated=true;this.keyframes=[];this.addKey(gray,now)}
  else if(this.H){
   let r=null;if(this.prev&&now-this.seenAt<500)r=trackFrame(this.prev,gray,w,h);
   if(r){const next=multiply(r.H,this.H);if(next?.every(Number.isFinite)){this.H=next;this.seenAt=now;this.method='visual';this.quality=r.quality;if(r.quality>.75&&(!this.keyframes.length||now-this.keyframes.at(-1).at>1400))this.addKey(gray,now)}}
   else if(now-this.seenAt>=300&&now-this.last>180){this.last=now; // Relocalize against overlapping keyframes; never invent a pose.
    for(const key of [...this.keyframes].reverse()){const found=trackFrame(key.gray,gray,w,h);if(found?.quality>.72&&found.inliers>=13){const H=multiply(found.H,key.H);if(H){this.H=H;this.seenAt=now;this.method='visual';this.quality=found.quality;break}}}
   }
  }
  if(!this.H||this.seenAt===now)this.prev=gray;
 }
}
