(() => {
'use strict';

const cache = new Map();
const TEAM_COLORS = {
  MEX:'#0f8c5b', RSA:'#d9b02e', KOR:'#d8424d', CZE:'#315fa4', CAN:'#cf3342', BIH:'#2756a4', QAT:'#7c2344', SUI:'#e03b43',
  BRA:'#e5ca38', MAR:'#bd3140', HAI:'#3156aa', SCO:'#244a8d', USA:'#274a8b', PAR:'#d43d47', AUS:'#d1b832', TUR:'#d9303e',
  GER:'#eef1f4', CUW:'#2f65bd', CIV:'#e77a31', ECU:'#e2c33d', NED:'#e87732', JPN:'#3158a1', SWE:'#e5c83b', TUN:'#d63442',
  BEL:'#d74047', EGY:'#d84443', IRN:'#f2f3f4', NZL:'#202a35', ESP:'#d83a42', CPV:'#2e5eb2', KSA:'#12805b', URU:'#77bfe3',
  FRA:'#244f9a', SEN:'#1f8b52', IRQ:'#207d55', NOR:'#d73945', ARG:'#72bce4', ALG:'#e6e8e8', AUT:'#e3494d', JOR:'#b6313e',
  POR:'#b72d3b', COD:'#2a6ac1', UZB:'#4d9bcf', COL:'#e4c33b', ENG:'#f2f3f4', CRO:'#d33c45', GHA:'#d5b135', PAN:'#d73c47'
};

function clamp(v,min,max){ return Math.max(min,Math.min(max,v)); }
function seeded(n){ const x=Math.sin(n*12.9898+78.233)*43758.5453; return x-Math.floor(x); }
function parseColor(color){
  const value=String(color||'#2aa36b').replace('#','');
  const hex=value.length===3?value.split('').map(c=>c+c).join(''):value.padEnd(6,'0').slice(0,6);
  return {r:parseInt(hex.slice(0,2),16)||0,g:parseInt(hex.slice(2,4),16)||0,b:parseInt(hex.slice(4,6),16)||0};
}
function rgb({r,g,b},a=1){ return `rgba(${Math.round(r)},${Math.round(g)},${Math.round(b)},${a})`; }
function shade(color,amount){
  const c=parseColor(color); return rgb({r:clamp(c.r+amount,0,255),g:clamp(c.g+amount,0,255),b:clamp(c.b+amount,0,255)});
}
function mix(a,b,t){
  const ca=parseColor(a),cb=parseColor(b); return rgb({r:ca.r+(cb.r-ca.r)*t,g:ca.g+(cb.g-ca.g)*t,b:ca.b+(cb.b-ca.b)*t});
}
function roundRectPath(ctx,x,y,w,h,r){
  const rr=Math.min(r,Math.abs(w)/2,Math.abs(h)/2);
  ctx.beginPath(); ctx.moveTo(x+rr,y); ctx.arcTo(x+w,y,x+w,y+h,rr); ctx.arcTo(x+w,y+h,x,y+h,rr); ctx.arcTo(x,y+h,x,y,rr); ctx.arcTo(x,y,x+w,y,rr); ctx.closePath();
}
function capsule(ctx,x1,y1,x2,y2,width,color,edge='rgba(0,0,0,.16)'){
  ctx.save(); ctx.lineCap='round'; ctx.lineJoin='round';
  ctx.strokeStyle=edge; ctx.lineWidth=width+3; ctx.beginPath(); ctx.moveTo(x1,y1); ctx.lineTo(x2,y2); ctx.stroke();
  const grad=ctx.createLinearGradient(x1,y1,x2,y2); grad.addColorStop(0,shade(color,24)); grad.addColorStop(.55,color); grad.addColorStop(1,shade(color,-24));
  ctx.strokeStyle=grad; ctx.lineWidth=width; ctx.beginPath(); ctx.moveTo(x1,y1); ctx.lineTo(x2,y2); ctx.stroke(); ctx.restore();
}
function polygon(ctx,pts,fill,stroke=null,lineWidth=1){
  ctx.beginPath(); pts.forEach((p,i)=>i?ctx.lineTo(p.x,p.y):ctx.moveTo(p.x,p.y)); ctx.closePath();
  if(fill){ctx.fillStyle=fill;ctx.fill()} if(stroke){ctx.strokeStyle=stroke;ctx.lineWidth=lineWidth;ctx.stroke()}
}
function glow(ctx,x,y,r,color,alpha=.42){
  const g=ctx.createRadialGradient(x,y,0,x,y,r); g.addColorStop(0,rgb(parseColor(color),alpha)); g.addColorStop(.3,rgb(parseColor(color),alpha*.42)); g.addColorStop(1,'rgba(0,0,0,0)'); ctx.fillStyle=g; ctx.fillRect(x-r,y-r,r*2,r*2);
}

function buildStadium(w,h,view){
  const c=document.createElement('canvas'); c.width=Math.max(1,Math.round(w)); c.height=Math.max(1,Math.round(h));
  const x=c.getContext('2d');
  const horizon=view==='defense'?h*.34:h*.37;

  const sky=x.createLinearGradient(0,0,0,horizon*1.3); sky.addColorStop(0,'#020912'); sky.addColorStop(.38,'#071c31'); sky.addColorStop(.76,'#123750'); sky.addColorStop(1,'#315c69'); x.fillStyle=sky; x.fillRect(0,0,w,horizon*1.5);
  glow(x,w*.16,h*.075,w*.21,'#dff5ff',.34); glow(x,w*.84,h*.075,w*.21,'#dff5ff',.34);

  const standTop=h*.055, standBottom=horizon*.98;
  const bowl=x.createLinearGradient(0,standTop,0,standBottom); bowl.addColorStop(0,'#111923'); bowl.addColorStop(.5,'#1a2733'); bowl.addColorStop(1,'#081018');
  polygon(x,[{x:0,y:standTop},{x:w,y:standTop},{x:w,y:standBottom},{x:0,y:standBottom}],bowl);
  x.fillStyle='rgba(255,255,255,.06)'; x.fillRect(0,standTop+h*.042,w,h*.008); x.fillRect(0,standTop+h*.145,w,h*.008);

  for(let row=0;row<12;row++){
    const y=standTop+h*.027+row*(standBottom-standTop-h*.04)/12;
    const depth=1-row/14;
    for(let col=0;col<86;col++){
      const n=row*97+col;
      const px=(col+.2+seeded(n)*.6)/86*w;
      const sw=Math.max(1.2,w*.0022*depth), sh=Math.max(1.2,h*.0045*depth);
      const palette=['#e7eef3','#d84e55','#e0bd43','#4b83bd','#55a86f','#f0a15d'];
      const color=palette[Math.floor(seeded(n+300)*palette.length)];
      x.globalAlpha=.22+seeded(n+100)*.55; x.fillStyle=color; x.fillRect(px,y+seeded(n+12)*h*.006,sw,sh);
    }
  }
  x.globalAlpha=1;

  const boardY=horizon-h*.017, boardH=h*.035;
  const ads=['NATIONS CUP','PLAY FAIR','GLOBAL FOOTBALL','THE PENALTY ARENA','ONE GAME'];
  for(let i=0;i<ads.length;i++){
    const bx=i*w/ads.length,bw=w/ads.length+1;
    x.fillStyle=i%2?'#0b4b86':'#121920';x.fillRect(bx,boardY,bw,boardH);
    x.fillStyle='rgba(255,255,255,.84)';x.font=`700 ${Math.max(7,h*.017)}px system-ui`;x.textAlign='center';x.textBaseline='middle';x.fillText(ads[i],bx+bw/2,boardY+boardH/2);
  }

  const pitch=x.createLinearGradient(0,horizon,0,h); pitch.addColorStop(0,'#1b6c3d'); pitch.addColorStop(.46,'#1f8246'); pitch.addColorStop(1,'#126534'); x.fillStyle=pitch; x.fillRect(0,horizon,w,h-horizon);
  const bands=10;
  for(let i=0;i<bands;i++){
    const t0=i/bands,t1=(i+1)/bands; const y0=horizon+(h-horizon)*t0,y1=horizon+(h-horizon)*t1;
    const inset0=(1-t0)*w*.31,inset1=(1-t1)*w*.31;
    polygon(x,[{x:inset0,y:y0},{x:w-inset0,y:y0},{x:w-inset1,y:y1},{x:inset1,y:y1}],i%2?'rgba(255,255,255,.055)':'rgba(0,0,0,.055)');
  }

  for(let i=0;i<170;i++){
    const yy=horizon+seeded(i+800)*(h-horizon), perspective=(yy-horizon)/(h-horizon); const xx=w*.5+(seeded(i+1200)-.5)*w*(.35+.65*perspective);
    x.strokeStyle=`rgba(190,235,188,${.02+.08*perspective})`; x.lineWidth=.5+perspective*1.1; x.beginPath();x.moveTo(xx,yy);x.lineTo(xx+(seeded(i+30)-.5)*2,yy-2-perspective*3);x.stroke();
  }

  x.strokeStyle='rgba(255,255,255,.82)'; x.lineWidth=Math.max(1.2,w*.0018); x.lineJoin='round';
  if(view==='attack'){
    x.beginPath();x.moveTo(w*.075,h);x.lineTo(w*.31,horizon);x.lineTo(w*.69,horizon);x.lineTo(w*.925,h);x.stroke();
    x.beginPath();x.moveTo(w*.28,horizon);x.lineTo(w*.22,h*.67);x.lineTo(w*.78,h*.67);x.lineTo(w*.72,horizon);x.stroke();
    x.beginPath();x.ellipse(w*.5,h*.73,w*.115,h*.028,0,0,Math.PI*2);x.stroke();
    x.fillStyle='rgba(255,255,255,.95)';x.beginPath();x.arc(w*.5,h*.82,Math.max(2,w*.0032),0,Math.PI*2);x.fill();
  } else {
    x.beginPath();x.moveTo(w*.04,h);x.lineTo(w*.445,horizon);x.moveTo(w*.96,h);x.lineTo(w*.555,horizon);x.stroke();
    x.beginPath();x.ellipse(w*.5,horizon+h*.07,w*.11,h*.026,0,0,Math.PI*2);x.stroke();
    x.fillStyle='rgba(255,255,255,.9)';x.beginPath();x.arc(w*.5,h*.415,Math.max(2,w*.003),0,Math.PI*2);x.fill();
  }

  const vignette=x.createRadialGradient(w/2,h*.48,Math.min(w,h)*.22,w/2,h*.48,Math.max(w,h)*.72); vignette.addColorStop(.55,'rgba(0,0,0,0)'); vignette.addColorStop(1,'rgba(0,0,0,.47)'); x.fillStyle=vignette; x.fillRect(0,0,w,h);
  return c;
}
function drawStadium(ctx,w,h,view='attack'){
  const key=`${view}:${Math.round(w)}x${Math.round(h)}`; let c=cache.get(key); if(!c){c=buildStadium(w,h,view);cache.set(key,c)} ctx.drawImage(c,0,0,w,h);
}
function clearCache(){cache.clear()}

function drawGoal(ctx,goal,options={}){
  const view=options.view||'attack';
  if(view==='defense') return drawFirstPersonGoal(ctx,options.frame||goal);
  const depth=Math.max(10,goal.w*.055), backX=goal.x+depth*.45, backY=goal.y+depth*.23;
  ctx.save();
  ctx.fillStyle='rgba(6,18,24,.15)';ctx.fillRect(goal.x,goal.y,goal.w,goal.h);
  ctx.strokeStyle='rgba(230,244,250,.24)';ctx.lineWidth=Math.max(1,goal.w*.0017);
  for(let i=0;i<=12;i++){
    const t=i/12;const xf=goal.x+goal.w*t,xb=backX+(goal.w-depth*.9)*t;
    ctx.beginPath();ctx.moveTo(xf,goal.y);ctx.lineTo(xb,backY+goal.h-depth*.15);ctx.stroke();
  }
  for(let i=0;i<=8;i++){
    const t=i/8;const yf=goal.y+goal.h*t,yb=backY+(goal.h-depth*.15)*t;
    ctx.beginPath();ctx.moveTo(goal.x,yf);ctx.lineTo(goal.x+goal.w,yf);ctx.stroke();
    ctx.beginPath();ctx.moveTo(backX,yb);ctx.lineTo(backX+goal.w-depth*.9,yb);ctx.stroke();
  }
  const post=Math.max(5,goal.w*.009);
  function postGradient(x1,y1,x2,y2){const g=ctx.createLinearGradient(x1,y1,x2,y2);g.addColorStop(0,'#c8d2d7');g.addColorStop(.35,'#ffffff');g.addColorStop(.68,'#eef3f5');g.addColorStop(1,'#8e9ba2');return g}
  ctx.lineCap='round';ctx.lineJoin='round';ctx.shadowColor='rgba(0,0,0,.42)';ctx.shadowBlur=8;ctx.shadowOffsetY=4;
  ctx.strokeStyle=postGradient(goal.x,0,goal.x+post,0);ctx.lineWidth=post;
  ctx.beginPath();ctx.moveTo(goal.x,goal.y+goal.h);ctx.lineTo(goal.x,goal.y);ctx.lineTo(goal.x+goal.w,goal.y);ctx.lineTo(goal.x+goal.w,goal.y+goal.h);ctx.stroke();
  ctx.shadowColor='transparent';ctx.strokeStyle='rgba(255,255,255,.72)';ctx.lineWidth=Math.max(1.2,post*.18);ctx.beginPath();ctx.moveTo(goal.x+post*.16,goal.y+goal.h);ctx.lineTo(goal.x+post*.16,goal.y+post*.16);ctx.lineTo(goal.x+goal.w-post*.16,goal.y+post*.16);ctx.stroke();
  ctx.restore();
}
function drawFirstPersonGoal(ctx,frame){
  const l=frame.left??frame.l, r=frame.right??frame.r, t=frame.top??frame.t, b=frame.bottom??frame.b;
  ctx.save();
  ctx.strokeStyle='rgba(224,239,245,.18)';ctx.lineWidth=1;
  for(let i=1;i<12;i++){const x=l+(r-l)*i/12;ctx.beginPath();ctx.moveTo(x,t);ctx.lineTo((l+r)/2+(x-(l+r)/2)*.82,b);ctx.stroke()}
  for(let i=1;i<9;i++){const y=t+(b-t)*i/9;ctx.beginPath();ctx.moveTo(l,y);ctx.lineTo(r,y);ctx.stroke()}
  const post=Math.max(6,(r-l)*.01),g=ctx.createLinearGradient(l,0,l+post,0);g.addColorStop(0,'#a7b3b9');g.addColorStop(.35,'#fff');g.addColorStop(.72,'#e6edf0');g.addColorStop(1,'#7f8b91');
  ctx.strokeStyle=g;ctx.lineWidth=post;ctx.lineCap='round';ctx.lineJoin='round';ctx.shadowColor='rgba(0,0,0,.38)';ctx.shadowBlur=9;
  ctx.beginPath();ctx.moveTo(l,b);ctx.lineTo(l,t);ctx.lineTo(r,t);ctx.lineTo(r,b);ctx.stroke();ctx.restore();
}

function drawHead(ctx,x,y,s,skin='#d5a06e',hair='#1b1715',facing=0){
  ctx.save();ctx.translate(x,y);
  const skinGrad=ctx.createRadialGradient(-s*.18,-s*.25,s*.05,0,0,s);skinGrad.addColorStop(0,shade(skin,30));skinGrad.addColorStop(.6,skin);skinGrad.addColorStop(1,shade(skin,-38));
  ctx.fillStyle=skinGrad;ctx.strokeStyle='rgba(44,27,22,.24)';ctx.lineWidth=Math.max(1,s*.06);ctx.beginPath();ctx.ellipse(0,0,s*.72,s,0,0,Math.PI*2);ctx.fill();ctx.stroke();
  ctx.fillStyle=hair;ctx.beginPath();ctx.ellipse(-facing*s*.08,-s*.45,s*.72,s*.56,-facing*.08,Math.PI,Math.PI*2);ctx.fill();
  ctx.fillStyle='rgba(30,20,18,.74)';ctx.beginPath();ctx.arc(-s*.23+facing*s*.07,-s*.05,s*.055,0,Math.PI*2);ctx.arc(s*.23+facing*s*.07,-s*.05,s*.055,0,Math.PI*2);ctx.fill();
  ctx.strokeStyle='rgba(90,42,35,.42)';ctx.lineWidth=Math.max(1,s*.045);ctx.beginPath();ctx.moveTo(-s*.18,s*.34);ctx.quadraticCurveTo(0,s*.43,s*.2,s*.31);ctx.stroke();ctx.restore();
}
function drawBoot(ctx,x,y,s,angle=0,color='#13181d'){
  ctx.save();ctx.translate(x,y);ctx.rotate(angle);const g=ctx.createLinearGradient(0,-s*.2,0,s*.5);g.addColorStop(0,shade(color,22));g.addColorStop(1,shade(color,-12));ctx.fillStyle=g;ctx.strokeStyle='rgba(0,0,0,.45)';ctx.lineWidth=Math.max(1,s*.07);roundRectPath(ctx,-s*.45,-s*.24,s*1.1,s*.48,s*.18);ctx.fill();ctx.stroke();ctx.fillStyle='rgba(255,255,255,.25)';ctx.fillRect(-s*.25,-s*.16,s*.65,s*.06);ctx.restore();
}
function drawGloveSmall(ctx,x,y,s,angle=0,color='#f3f6f8'){
  ctx.save();ctx.translate(x,y);ctx.rotate(angle);const g=ctx.createLinearGradient(-s,0,s,0);g.addColorStop(0,shade(color,-24));g.addColorStop(.5,color);g.addColorStop(1,shade(color,-40));ctx.fillStyle=g;ctx.strokeStyle='#223648';ctx.lineWidth=Math.max(1,s*.12);roundRectPath(ctx,-s*.55,-s*.42,s*1.1,s*.84,s*.28);ctx.fill();ctx.stroke();ctx.fillStyle='#45bce8';roundRectPath(ctx,-s*.4,-s*.22,s*.8,s*.28,s*.12);ctx.fill();ctx.restore();
}
function drawKeeper(ctx,x,y,scale,color,options={}){
  const dive=clamp(options.dive||0,-1,1), sc=scale, skin=options.skin||'#d5a06e', jersey=color||'#2aa36b', shorts=options.shorts||shade(jersey,-64);
  const lean=dive*.55, stretch=Math.abs(dive), phase=options.phase||0;
  ctx.save();ctx.translate(x,y);ctx.rotate(lean*.35);
  ctx.fillStyle='rgba(0,0,0,.3)';ctx.beginPath();ctx.ellipse(dive*20*sc,38*sc,(46+stretch*18)*sc,(9+stretch*3)*sc,0,0,Math.PI*2);ctx.fill();

  const hipY=22*sc, shoulderY=-23*sc;
  const leftKnee={x:(-13-dive*8)*sc,y:(46-stretch*3)*sc}, rightKnee={x:(15-dive*2)*sc,y:(46+stretch*3)*sc};
  const leftFoot={x:(-29-dive*24)*sc,y:(69-stretch*2)*sc}, rightFoot={x:(31-dive*10)*sc,y:(69+stretch*2)*sc};
  capsule(ctx,-8*sc,hipY,leftKnee.x,leftKnee.y,13*sc,'#e7edf1'); capsule(ctx,leftKnee.x,leftKnee.y,leftFoot.x,leftFoot.y,11*sc,'#d5dce0');
  capsule(ctx,8*sc,hipY,rightKnee.x,rightKnee.y,13*sc,'#e7edf1'); capsule(ctx,rightKnee.x,rightKnee.y,rightFoot.x,rightFoot.y,11*sc,'#d5dce0');
  drawBoot(ctx,leftFoot.x,leftFoot.y,12*sc,-.1-dive*.12);drawBoot(ctx,rightFoot.x,rightFoot.y,12*sc,.08-dive*.1);

  const torsoGrad=ctx.createLinearGradient(-30*sc,-35*sc,30*sc,35*sc);torsoGrad.addColorStop(0,shade(jersey,30));torsoGrad.addColorStop(.52,jersey);torsoGrad.addColorStop(1,shade(jersey,-42));
  polygon(ctx,[{x:-25*sc,y:-30*sc},{x:25*sc,y:-30*sc},{x:30*sc,y:22*sc},{x:17*sc,y:34*sc},{x:-17*sc,y:34*sc},{x:-30*sc,y:22*sc}],torsoGrad,'rgba(9,29,37,.35)',1.2*sc);
  ctx.fillStyle='rgba(255,255,255,.16)';ctx.fillRect(-3*sc,-29*sc,6*sc,61*sc);
  ctx.fillStyle=shorts;roundRectPath(ctx,-22*sc,23*sc,44*sc,21*sc,6*sc);ctx.fill();
  ctx.fillStyle='rgba(255,255,255,.86)';ctx.font=`700 ${13*sc}px system-ui`;ctx.textAlign='center';ctx.textBaseline='middle';ctx.fillText('1',0,0);

  const armReach=(50+stretch*22)*sc;
  const leftElbow={x:(-39-dive*13)*sc,y:(-18-dive*15)*sc}, rightElbow={x:(39-dive*13)*sc,y:(-18+dive*15)*sc};
  const leftHand={x:-armReach+dive*12*sc,y:(-27-dive*33)*sc}; const rightHand={x:armReach+dive*12*sc,y:(-27+dive*33)*sc};
  capsule(ctx,-20*sc,shoulderY,leftElbow.x,leftElbow.y,14*sc,jersey);capsule(ctx,leftElbow.x,leftElbow.y,leftHand.x,leftHand.y,11*sc,skin);
  capsule(ctx,20*sc,shoulderY,rightElbow.x,rightElbow.y,14*sc,jersey);capsule(ctx,rightElbow.x,rightElbow.y,rightHand.x,rightHand.y,11*sc,skin);
  drawGloveSmall(ctx,leftHand.x,leftHand.y,11*sc,-.25-dive*.2);drawGloveSmall(ctx,rightHand.x,rightHand.y,11*sc,.25-dive*.2);

  capsule(ctx,0,-30*sc,0,-41*sc,11*sc,skin);drawHead(ctx,dive*2*sc,-55*sc,14*sc,skin,'#1d1714',dive*.4);
  ctx.restore();
}
function drawKicker(ctx,x,y,scale,color,options={}){
  const run=options.run||0, kick=options.kick||0, sc=scale, jersey=color||'#d63e49', skin=options.skin||'#d5a06e', dark=shade(jersey,-72);
  const cycle=Math.sin(run*Math.PI*2), opposite=Math.sin(run*Math.PI*2+Math.PI), lean=.09+kick*.16;
  ctx.save();ctx.translate(x,y);ctx.rotate(lean);
  ctx.fillStyle='rgba(0,0,0,.28)';ctx.beginPath();ctx.ellipse(0,37*sc,31*sc,8*sc,0,0,Math.PI*2);ctx.fill();
  const hipY=17*sc, leftKnee={x:(-10+cycle*9)*sc,y:(42-Math.abs(cycle)*5)*sc}, rightKnee={x:(10+opposite*9+kick*12)*sc,y:(42-Math.abs(opposite)*5-kick*12)*sc};
  const leftFoot={x:(-16+cycle*17)*sc,y:(65-Math.max(0,-cycle)*12)*sc}, rightFoot={x:(16+opposite*17+kick*26)*sc,y:(65-Math.max(0,-opposite)*12-kick*23)*sc};
  capsule(ctx,-8*sc,hipY,leftKnee.x,leftKnee.y,10*sc,skin);capsule(ctx,leftKnee.x,leftKnee.y,leftFoot.x,leftFoot.y,9*sc,'#f0f2f3');
  capsule(ctx,8*sc,hipY,rightKnee.x,rightKnee.y,10*sc,skin);capsule(ctx,rightKnee.x,rightKnee.y,rightFoot.x,rightFoot.y,9*sc,'#f0f2f3');
  drawBoot(ctx,leftFoot.x,leftFoot.y,10*sc,-.05);drawBoot(ctx,rightFoot.x,rightFoot.y,10*sc,-.15-kick*.25);
  const torso=ctx.createLinearGradient(-22*sc,-34*sc,22*sc,27*sc);torso.addColorStop(0,shade(jersey,30));torso.addColorStop(.5,jersey);torso.addColorStop(1,shade(jersey,-42));
  polygon(ctx,[{x:-19*sc,y:-31*sc},{x:19*sc,y:-31*sc},{x:23*sc,y:20*sc},{x:13*sc,y:29*sc},{x:-13*sc,y:29*sc},{x:-23*sc,y:20*sc}],torso,'rgba(9,25,32,.32)',1.1*sc);
  ctx.fillStyle=dark;roundRectPath(ctx,-17*sc,20*sc,34*sc,18*sc,5*sc);ctx.fill();
  const armSwing=cycle*13;
  capsule(ctx,-17*sc,-24*sc,(-31-armSwing)*sc,-4*sc,10*sc,jersey);capsule(ctx,(-31-armSwing)*sc,-4*sc,(-38-armSwing)*sc,18*sc,8*sc,skin);
  capsule(ctx,17*sc,-24*sc,(31+armSwing)*sc,-6*sc,10*sc,jersey);capsule(ctx,(31+armSwing)*sc,-6*sc,(38+armSwing)*sc,16*sc,8*sc,skin);
  ctx.fillStyle='rgba(255,255,255,.88)';ctx.font=`700 ${11*sc}px system-ui`;ctx.textAlign='center';ctx.textBaseline='middle';ctx.fillText('9',0,-2*sc);
  capsule(ctx,0,-31*sc,0,-40*sc,9*sc,skin);drawHead(ctx,0,-51*sc,11.5*sc,skin,'#241a16',.1);
  ctx.restore();
}

function drawKickerBack(ctx,x,y,scale,color,options={}){
  const sc=scale, jersey=color||'#d63e49', skin=options.skin||'#d5a06e', dark=shade(jersey,-72), stance=options.stance||0;
  ctx.save();ctx.translate(x,y);ctx.rotate(-.035);
  ctx.fillStyle='rgba(0,0,0,.3)';ctx.beginPath();ctx.ellipse(12*sc,72*sc,43*sc,11*sc,-.06,0,Math.PI*2);ctx.fill();
  const leftHip={x:-10*sc,y:23*sc},rightHip={x:10*sc,y:23*sc};
  const leftKnee={x:(-20-stance*4)*sc,y:53*sc},rightKnee={x:(18+stance*10)*sc,y:(50-stance*9)*sc};
  const leftFoot={x:(-28-stance*6)*sc,y:78*sc},rightFoot={x:(37+stance*21)*sc,y:(72-stance*15)*sc};
  capsule(ctx,leftHip.x,leftHip.y,leftKnee.x,leftKnee.y,13*sc,skin);capsule(ctx,leftKnee.x,leftKnee.y,leftFoot.x,leftFoot.y,11*sc,'#f0f2f3');
  capsule(ctx,rightHip.x,rightHip.y,rightKnee.x,rightKnee.y,13*sc,skin);capsule(ctx,rightKnee.x,rightKnee.y,rightFoot.x,rightFoot.y,11*sc,'#f0f2f3');
  drawBoot(ctx,leftFoot.x,leftFoot.y,12*sc,-.06);drawBoot(ctx,rightFoot.x,rightFoot.y,12*sc,-.18-stance*.12);
  ctx.fillStyle=dark;roundRectPath(ctx,-22*sc,17*sc,44*sc,24*sc,6*sc);ctx.fill();
  const torso=ctx.createLinearGradient(-31*sc,-47*sc,31*sc,30*sc);torso.addColorStop(0,shade(jersey,28));torso.addColorStop(.48,jersey);torso.addColorStop(1,shade(jersey,-45));
  polygon(ctx,[{x:-27*sc,y:-43*sc},{x:27*sc,y:-43*sc},{x:31*sc,y:18*sc},{x:19*sc,y:30*sc},{x:-19*sc,y:30*sc},{x:-31*sc,y:18*sc}],torso,'rgba(8,22,30,.38)',1.4*sc);
  ctx.fillStyle='rgba(255,255,255,.9)';ctx.font=`800 ${21*sc}px system-ui`;ctx.textAlign='center';ctx.textBaseline='middle';ctx.fillText('9',0,-4*sc);
  capsule(ctx,-24*sc,-34*sc,-46*sc,-5*sc,13*sc,jersey);capsule(ctx,-46*sc,-5*sc,-38*sc,24*sc,9*sc,skin);
  capsule(ctx,24*sc,-34*sc,44*sc,-8*sc,13*sc,jersey);capsule(ctx,44*sc,-8*sc,39*sc,22*sc,9*sc,skin);
  capsule(ctx,0,-43*sc,0,-55*sc,11*sc,skin);
  ctx.fillStyle=skin;ctx.beginPath();ctx.ellipse(0,-69*sc,11*sc,15*sc,0,0,Math.PI*2);ctx.fill();ctx.fillStyle='#241a16';ctx.beginPath();ctx.ellipse(0,-75*sc,11*sc,9*sc,0,Math.PI,Math.PI*2);ctx.fill();
  ctx.restore();
}

function drawFirstPersonGloves(ctx,centers,scale,options={}){
  const sc=scale, sleeve=options.sleeve||'#173a58', width=options.width||ctx.canvas.width, height=options.height||ctx.canvas.height;
  ctx.save();ctx.lineCap='round';
  centers.forEach((g,i)=>{
    const startX=i===0?width*.22:width*.78, startY=height*1.04;
    capsule(ctx,startX,startY,g.x+(i===0?-4:4)*sc,g.y+30*sc,24*sc,sleeve,'rgba(0,0,0,.3)');
    ctx.save();ctx.translate(g.x,g.y);ctx.rotate(i===0?-.12:.12);
    const glove=ctx.createLinearGradient(-30*sc,-25*sc,30*sc,30*sc);glove.addColorStop(0,'#cfd7dc');glove.addColorStop(.42,'#ffffff');glove.addColorStop(1,'#9eabb3');
    ctx.fillStyle=glove;ctx.strokeStyle='#17334b';ctx.lineWidth=Math.max(2,3*sc);roundRectPath(ctx,-27*sc,-31*sc,54*sc,64*sc,16*sc);ctx.fill();ctx.stroke();
    ctx.fillStyle='#45bce8';roundRectPath(ctx,-21*sc,-19*sc,42*sc,25*sc,8*sc);ctx.fill();
    ctx.strokeStyle='rgba(19,48,68,.72)';ctx.lineWidth=Math.max(1,2*sc);[-14,-7,0,7,14].forEach(px=>{ctx.beginPath();ctx.moveTo(px*sc,-28*sc);ctx.lineTo(px*sc,-8*sc);ctx.stroke()});
    ctx.restore();
  });ctx.restore();
}
function drawBall(ctx,x,y,r,options={}){
  const rotation=options.rotation||0;
  ctx.save();ctx.translate(x,y);
  ctx.fillStyle='rgba(0,0,0,.32)';ctx.beginPath();ctx.ellipse(r*.18,r*.93,r*1.1,r*.34,0,0,Math.PI*2);ctx.fill();
  ctx.rotate(rotation);
  const sphere=ctx.createRadialGradient(-r*.36,-r*.42,r*.08,0,0,r*1.05);sphere.addColorStop(0,'#ffffff');sphere.addColorStop(.36,'#f4f6f7');sphere.addColorStop(.72,'#d7dde0');sphere.addColorStop(1,'#87939b');ctx.fillStyle=sphere;ctx.strokeStyle='rgba(18,31,40,.42)';ctx.lineWidth=Math.max(1,r*.07);ctx.beginPath();ctx.arc(0,0,r,0,Math.PI*2);ctx.fill();ctx.stroke();
  ctx.save();ctx.beginPath();ctx.arc(0,0,r*.96,0,Math.PI*2);ctx.clip();
  ctx.fillStyle='#1e2730';
  for(let i=0;i<5;i++){
    const a=-Math.PI/2+i*Math.PI*2/5,px=Math.cos(a)*r*.48,py=Math.sin(a)*r*.48;
    ctx.save();ctx.translate(px,py);ctx.rotate(a+.34);ctx.beginPath();for(let k=0;k<5;k++){const aa=-Math.PI/2+k*Math.PI*2/5,xx=Math.cos(aa)*r*.22,yy=Math.sin(aa)*r*.22;k?ctx.lineTo(xx,yy):ctx.moveTo(xx,yy)}ctx.closePath();ctx.fill();ctx.restore();
  }
  ctx.strokeStyle='rgba(35,45,52,.68)';ctx.lineWidth=Math.max(.8,r*.045);
  for(let i=0;i<5;i++){const a=i*Math.PI*2/5;ctx.beginPath();ctx.arc(Math.cos(a)*r*.22,Math.sin(a)*r*.22,r*.62,a+.22,a+1.03);ctx.stroke()}
  ctx.restore();
  ctx.fillStyle='rgba(255,255,255,.58)';ctx.beginPath();ctx.ellipse(-r*.33,-r*.4,r*.18,r*.1,-.5,0,Math.PI*2);ctx.fill();ctx.restore();
}
function drawFrameFinish(ctx,w,h){
  const v=ctx.createRadialGradient(w/2,h*.48,Math.min(w,h)*.24,w/2,h*.48,Math.max(w,h)*.74);v.addColorStop(.62,'rgba(0,0,0,0)');v.addColorStop(1,'rgba(0,0,0,.3)');ctx.fillStyle=v;ctx.fillRect(0,0,w,h);
}
function teamColor(teamId,fallback='#d63e49'){return TEAM_COLORS[teamId]||fallback}

window.PWCRealistic={clamp,teamColor,drawStadium,drawGoal,drawFirstPersonGoal,drawKeeper,drawKicker,drawKickerBack,drawFirstPersonGloves,drawBall,drawFrameFinish,clearCache};
})();
