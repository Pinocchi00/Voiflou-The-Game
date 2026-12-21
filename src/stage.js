import * as T from 'three';
import {C,Batch,glow,stone,random} from './volume.js';
export function lighting(scene,wide=false){
 scene.add(new T.HemisphereLight(0xfffaff,0x927ac5,1.33));
 const sun=new T.DirectionalLight(0xffe6ce,2.25);sun.position.set(-6,10,5);sun.castShadow=true;
 const radius=wide?19:6;
 if(wide)sun.position.multiplyScalar(1.48);
 Object.assign(sun.shadow.camera,{left:-radius,right:radius,top:radius,bottom:-radius,near:.1,far:38});
 sun.shadow.mapSize.set(2048,2048);sun.shadow.bias=-.00032;sun.shadow.normalBias=.018;sun.shadow.radius=2;
 scene.add(sun);
 const rim=new T.DirectionalLight(0x9beaff,2.4);rim.position.set(1,3,-6);scene.add(rim);
 const fill=new T.DirectionalLight(0xb69bff,1.35);fill.position.set(6,1,1);scene.add(fill);
}
export function studio(){
 const scene=new T.Scene(),r=random(101),floor=new Batch(),lit=new Batch();
 lighting(scene);
 const faceLight=new T.PointLight(0xbde9ff,54,10);faceLight.position.set(-3.7,3.8,3.4);scene.add(faceLight);
 const backLight=new T.PointLight(0xd8bcff,68,10);backLight.position.set(3.8,5.1,2.1);scene.add(backLight);
 const rim=new T.PointLight(0xac82ff,13,7);rim.position.set(2,2,-2.8);scene.add(rim);
 for(let i=-11;i<=11;i++)for(let j=-11;j<=11;j++){
  const a=Math.hypot(i,j);if(a>10.9)continue;
  const h=.34+r()*.37,k=a>10.1?.85:.64;
  floor.box(i*.46,-h/2-.01,j*.46,.457,h,.457,C(0x3e4560).multiplyScalar(k*(.87+.2*r())));
  if(a>10.1 && r()<.44)lit.box(i*.46,-h+.022,j*.46,.461,.024,.461,0x8582bf);
 }
 floor.add(scene,stone);lit.add(scene,glow,false);
 for(const radius of [3.99,4.04]){
  const ring=new T.Mesh(new T.RingGeometry(radius,radius+.013,128),new T.MeshBasicMaterial({color:0xb6b8eb,transparent:true,opacity:.37}));
  ring.rotation.x=-Math.PI/2;ring.position.y=.008;scene.add(ring);
 }
 for(let i=0;i<8;i++){
  const angle=i*Math.PI/4;
  const mark=new T.Mesh(new T.PlaneGeometry(.104,.104),new T.MeshBasicMaterial({color:0xe9ceac}));
  mark.rotation.set(-Math.PI/2,0,Math.PI/4);mark.position.set(Math.cos(angle)*4.02,.02,Math.sin(angle)*4.02);scene.add(mark);
 }
 const dust=new Batch();
 for(let i=0;i<150;i++){let size=.008+r()*.016;dust.box(r()*19-9, r()*9-2,-3-r()*6,size,size,size,r()>.65?0x8687ac:0x575671)}
 dust.add(scene,glow,false);return scene;
}
