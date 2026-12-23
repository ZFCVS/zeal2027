// One animated compositor used by the live overlay and exported video.
export const CELEBRATION_MS=6200;
const clamp=t=>Math.max(0,Math.min(1,t));
const ease=t=>1-(1-clamp(t))**3;
const colors=['#0057B7','#00ABE7','#93D5F6','#FFFFFF'];
export function drawCelebration(c,W,H,elapsed,logo,reduced=false){
 const t=clamp(elapsed/CELEBRATION_MS),fade=ease(t/.10),s=Math.min(W,H),cx=W/2;
 c.save();c.globalAlpha=fade;
 const panelY=H*.58,panelH=H-panelY;
 const g=c.createLinearGradient(0,panelY,0,H);g.addColorStop(0,'#00082800');g.addColorStop(.22,'#000828D9');g.addColorStop(1,'#000828F0');c.fillStyle=g;c.fillRect(0,panelY,W,panelH);
 // An ascending luminous Z-trail and precise, deterministic blue/white pixel burst.
 if(!reduced){for(let i=0;i<112;i++){
  const k=(i*73%113)/113,a=i*2.399963,age=clamp(t*1.8-k*.57),travel=ease(age),fadeParticle=Math.sin(Math.PI*clamp(age*1.14));
  const x=cx+Math.cos(a)*W*.46*travel,y=H*.67+Math.sin(a)*H*.30*travel-H*.185*travel;
  const size=s*(.003+(i%4)*.0017)*(1.1-travel*.35);
  c.globalAlpha=fade*fadeParticle*.85;c.fillStyle=colors[i%colors.length];c.translate(x,y);c.rotate(a+t*2);c.fillRect(-size/2,-size/2,size,size);c.rotate(-a-t*2);c.translate(-x,-y)
 }}
 c.globalAlpha=fade;const logoSize=s*.075;
 if(logo?.complete&&logo.naturalWidth)c.drawImage(logo,cx-logoSize/2,H*.615,logoSize,logoSize);
 c.textAlign='center';c.textBaseline='middle';
 const text=(value,y,size,color,from)=>{const a=ease((t-from)/.19);if(a<=0)return;c.globalAlpha=fade*a;c.font='500 '+size+'px ZFPrometo, Arial, sans-serif';c.fillStyle=color;c.fillText(value,cx,y+(1-a)*s*.05,W*.9)};
 text('Happy New Year',H*.69,s*.065,'#FFFFFF',.03);
 text('2027',H*.775,s*.16,'#93D5F6',.11);
 text('Leap forward with Zeal',H*.865,s*.068,'#FFFFFF',.29);
 c.globalAlpha=fade*ease((t-.38)/.15);c.fillStyle='#00ABE7';c.fillRect(cx-s*.15,H*.905,s*.30,Math.max(2,s*.004));
 c.restore();
}
