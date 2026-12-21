import {castTime,hurtTime,fallTime,wrap} from './logic.js';
const {sin,cos,PI,max,min,abs}=Math;
const clamp=(v,m)=>max(-m,min(m,v));
// Damped spring: `w` sets how fast it answers, `z` how much it overshoots (1 = not at all).
function spring(w,z){
 return {x:0,v:0,to(goal,dt){
  for(let left=dt;left>1e-6;left-=1/240){
   const h=min(left,1/240);
   this.v+=((goal-this.x)*w*w-2*z*w*this.v)*h;this.x+=this.v*h;
  }
  return this.x;
 }};
}
const rest=[-.31,-.11,-.06,-.015,.09,.14,.2,.17,.14,.075,.05,.05];
// Every part follows the simulation through a spring. The head answers first, then the body,
// the wings and finally the tail: that delay is what gives the dragon its weight.
export function motion({body,head,jaw,eyes,legs,tail,wings,shade,flash,webs},index){
 const dive=spring(38,.7),air=spring(21,.62),lean=spring(19,.5),gaze=spring(36,.72),brake=spring(17,.45),recoil=spring(31,.4),
  squash=spring(27,.32),roll=spring(20,.28),open=spring(48,.75),beat=spring(26,.5);
 const chain=tail.map(()=>({a:NaN,v:0}));
 let pace=0,seen={attack:0,hurt:0,dash:0,ready:false};
 return function pose(t,m={},dt=0){
  const {speed=0,phase=0,look=0,spin=0,dash=0,attack=0,charge=0,hold=0,hurt=0,out=0,heading=0}=m;
  dt=min(dt,.05);
  // Impulses, once each.
  if(attack>seen.attack+.05&&!hold){recoil.v+=[9,3,7,13][index];squash.v-=4;beat.v-=9}
  if(hurt>seen.hurt+.05){squash.v-=11;roll.v+=(index%2?1:-1)*15;recoil.v+=6;beat.v+=12}
  if(dash>seen.dash+.05){squash.v+=7;beat.v-=6}
  // The dash ends on an air brake: wings thrown open, chest up.
  if(seen.dash&&!dash)air.v+=39;
  Object.assign(seen,{attack,hurt,dash});
  const change=dt?(speed-pace)/dt:0;pace=speed;
  const d=dive.to(dash?1:0,dt),tuck=max(0,d),flare=max(0,air.to(0,dt))*(1-min(1,tuck));
  const l=lean.to(clamp(spin*.055,.62),dt),g=gaze.to(clamp(look,1.2),dt);
  const b=brake.to(clamp(change*.035,.3)*(dash?0:1),dt),r=recoil.to(0,dt),q=squash.to(0,dt),w=roll.to(0,dt);
  const o=open.to(hold?.62:charge?.16+.08*sin(t*90):attack>castTime*.55?.5:0,dt),f=beat.to(0,dt);
  // Bounding gait: both front paws reach together, then both hind paws push.
  const run=speed*(1-tuck),s=sin(phase),c=cos(phase),hop=max(0,s)*run;
  const breath=sin(t*2.35+index),calm=1-min(1,speed*1.6+tuck);
  const wind=charge?1:0,shake=hold?sin(t*74)*.035:charge?sin(t*110)*.03:0;
  const stretch=.3*tuck-.2*flare+q*.22+.085*run*c+.018*breath*calm-.07*wind;
  const lift=.62*tuck+.5*hop+.045*breath*calm+max(0,q)*.12;
  body.scale.set(1+stretch,1-.62*stretch,1-.4*stretch);
  body.position.set(r*.55+.16*wind,lift-.05*speed,shake);
  // Positive z rotation lowers the snout. The dragon noses down to leave, rears up to stop.
  body.rotation.set(-l+w*.5+shake,.12*g,.15*run*c+b+.13*tuck-.34*flare-.16*wind-.12*r+.03*breath*calm,'YXZ');
  head.position.set(-1.47-.2*tuck+.34*wind+.5*r,1.98-.1*tuck+.05*breath*calm-.1*hop,0);
  head.rotation.set(l*.55,g*.92+.16*calm*sin(t*.83+index*2)*sin(t*.31),-.1*run*c-.09*tuck+.22*flare+.24*wind-.3*r-.04*breath*calm+(hold?.12:0));
  jaw.rotation.z=o+.014*(1+breath);
  const blink=out?.12:1-.97*max(0,1-abs(((t+index*.47)%4.13)-2.85)/.089);
  for(const eye of eyes)eye.scale.y=eye.isSprite?1.02*blink:blink;
  for(const {hip,knee,foot,front,s:side,x} of legs){
   // Two-link inverse kinematics. During stance the paw moves back with the ground.
   const a=phase+(front?0:PI*.86)+(side===1?0:.55);
   const swing=max(0,sin(a)),drive=run;
   const reach=.74*cos(a)*drive+(front?-.62:.86)*tuck+(front?-.34:.1)*flare;
   const height=.187+.44*swing*drive+.62*tuck;
   const target=(height-body.position.y-body.rotation.z*x-body.rotation.x*(-side*.64))/body.scale.y;
   const drop=clamp(1.29-target,1.17),long=max(.06,Math.hypot(reach,drop)),k=min(1,1.17/long);
   const u=reach*k,v=drop*k;
   const bend=(front?1:-1)*Math.acos(clamp((u*u+v*v-.62**2-.56**2)/(2*.62*.56),1));
   hip.rotation.z=Math.atan2(u,v)+Math.atan2(.56*sin(bend),.62+.56*cos(bend));
   knee.rotation.z=-bend;
   foot.rotation.z=bend-hip.rotation.z-body.rotation.z+.4*swing*drive-.5*tuck;
  }
  for(const {node,fan,s:side} of wings){
   // Folded along the body to walk, tucked to dash, thrown open to brake.
   const sweep=.42+.3*tuck-.75*flare-.12*run*s+.05*breath*calm-f*.1;
   const raise=.16+.44*run*s*(1-min(1,flare))-.5*tuck-.62*flare+.09*breath*calm+f*.32+.3*wind;
   node.rotation.set(-side*raise-l*.25,side*sweep,-.22*tuck+.12*flare+.06*run*c);
   fan.rotation.set(-side*(.34*run*sin(phase-.9)-.3*flare),side*(.34*(1-flare)-.06*tuck-.16*run*s),.12*run*c);
  }
  // The tail hangs from the body like a rope: each link chases the one before it.
  let before=heading+body.rotation.y;
  chain.forEach((p,i)=>{
   // First pose or new round. During the pause of an impact the curve stays as it is.
   if(!(abs(p.a-before)<=2.6))p.a=before,p.v=0;
   const sway=(-.11+.045*i)*calm*(1-.3*min(1,abs(l)*3))+.05*sin(t*2.4-i*.44)*calm+.09*run*sin(phase*.5-i*.5);
   const stiff=(31-i*1.35)**2,goal=before+sway*(1-tuck);
   for(let left=dt;left>1e-6;left-=1/240){
    const h=min(left,1/240);p.v+=((goal-p.a)*stiff-.72*(31-i*1.35)*p.v)*h;p.a+=p.v*h;
   }
   const bend=clamp(wrap(p.a-before),.46-.012*i);
   p.a=before+bend;tail[i].rotation.y=bend;before=p.a;
   tail[i].rotation.z=rest[i]*(1-.8*tuck-.35*run)+.033*cos(t*2.4-i*.38)*calm+.07*run*sin(phase-i*.5)-.12*flare*(i<5?1:-.4)-b*.12;
  });
  if(out){
   const k=out/fallTime;
   body.position.y+=max(0,5.2*k*(1.25-k));body.rotation.x+=k*7.5*(index%2?1:-1);body.rotation.z+=k*2.2;
   body.scale.multiplyScalar(k<.82?1+.12*k:max(.01,(1-k)/.18));
  }
  const fresh=hurt>hurtTime-.075||out&&out<.075,guard=hurt&&!out&&!fresh?.24*Number(sin(hurt*62)>.1):0;
  flash.value=fresh?.92:guard;
  for(const web of webs)web.emissive.setScalar(flash.value*.8);
  shade.material.opacity=(.86-.3*tuck-.22*hop)*(out?max(0,1-out*3):1);
 };
}
