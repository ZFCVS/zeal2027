// New Year animation displayed on the game screen.
export const CELEBRATION_MS=6200;
const clamp=t=>Math.max(0,Math.min(1,t));
const ease=t=>1-(1-clamp(t))**3;
const colors=['#0057B7','#00ABE7','#93D5F6','#FFFFFF'];
export function drawCelebration(c,W,H,elapsed,logo,reduced=false){
 const t=clamp(elapsed/CELEBRATION_MS),fade=ease(t/.10),s=Math.min(W,H),cx=W/2;
 c.save();c.globalAlpha=fade;
 const g=c.createLinearGradient(0,0,0,H);g.addColorStop(0,'#000828ad');g.addColorStop(.5,'#000828e8');g.addColorStop(1,'#000828f2');c.fillStyle=g;c.fillRect(0,0,W,H);
 // An ascending luminous Z-trail and precise, deterministic blue/white pixel burst.
 if(!reduced){for(let i=0;i<112;i++){
  const k=(i*73%113)/113,a=i*2.399963,age=clamp(t*1.8-k*.57),travel=ease(age),fadeParticle=Math.sin(Math.PI*clamp(age*1.14));
  const x=cx+Math.cos(a)*W*.46*travel,y=H*.67+Math.sin(a)*H*.30*travel-H*.185*travel;
  const size=s*(.003+(i%4)*.0017)*(1.1-travel*.35);
  c.globalAlpha=fade*fadeParticle*.85;c.fillStyle=colors[i%colors.length];c.translate(x,y);c.rotate(a+t*2);c.fillRect(-size/2,-size/2,size,size);c.rotate(-a-t*2);c.translate(-x,-y)
 }}
 // Reserve individual rows for logo and each text line, scaled for short and tall screens.
 const gap=Math.min(W*.025,H*.035,14);
 const logoSize=Math.min(W*.11,H*.14,64);
 const titleSize=Math.min(W*.075,H*.105,48);
 const yearSize=Math.min(W*.23,H*.25,112);
 const themeSize=Math.min(W*.062,H*.09,42);
 const titleRow=titleSize*1.2, yearRow=yearSize*1.14, themeRow=themeSize*1.2;
 const total=logoSize+titleRow+yearRow+themeRow+gap*4+4;
 let y=Math.max(8,(H-total)/2);
 c.globalAlpha=fade;
 if(logo?.complete&&logo.naturalWidth)c.drawImage(logo,cx-logoSize/2,y,logoSize,logoSize);
 y+=logoSize+gap;
 c.textAlign='center';c.textBaseline='middle';
 const text=(value,centerY,size,color,from)=>{const a=ease((t-from)/.19);if(a<=0)return;c.globalAlpha=fade*a;c.font='500 '+size+'px ZFPrometo, Arial, sans-serif';c.fillStyle=color;c.fillText(value,cx,centerY+(1-a)*gap*.4,W*.9)};
 text('Happy New Year',y+titleRow/2,titleSize,'#FFFFFF',.03);y+=titleRow+gap;
 text('2027',y+yearRow/2,yearSize,'#93D5F6',.11);y+=yearRow+gap;
 text('Leap forward with Zeal',y+themeRow/2,themeSize,'#FFFFFF',.29);y+=themeRow+gap;
 c.globalAlpha=fade*ease((t-.38)/.15);c.fillStyle='#00ABE7';c.fillRect(cx-Math.min(W*.15,90),y,Math.min(W*.30,180),Math.max(2,Math.min(H*.007,4)));
 c.restore();
}
