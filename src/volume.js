import * as T from 'three';
export const V=(...a)=>new T.Vector3(...a);
export const C=c=>new T.Color(c);
export const group=(parent,x=0,y=0,z=0)=>{const a=new T.Group();a.position.set(x,y,z);parent.add(a);return a};
export function random(seed){
 return ()=>{seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296};
}
export const shimmer={value:1};
// `flash` whitens a whole dragon for the instant it is hit.
export function hide(flash={value:0}){
 const skin=new T.MeshPhongMaterial({vertexColors:true,shininess:26,specular:0x151524});
 skin.onBeforeCompile=s=>{
 s.uniforms.sheenPower=shimmer;s.uniforms.flash=flash;
 s.fragmentShader='uniform float sheenPower,flash;\n'+s.fragmentShader.replace('#include <opaque_fragment>',`
 float edge=pow(1.-clamp(dot(normal,normalize(vViewPosition)),0.,1.),2.);
 vec3 nacre=0.5+0.5*cos(vec3(0.,2.1,4.2)+normal.x*3.+normal.y*2.+vViewPosition.x*0.75+vViewPosition.y*0.48);
 outgoingLight+=sheenPower*edge*(0.01+0.12*nacre*vec3(0.65,0.65,1.3));
 outgoingLight+=vec3(.012,.012,.024)*max(0.,normal.z);
 outgoingLight=mix(outgoingLight,vec3(1.),flash);
 #include <opaque_fragment>`);
 };
 return skin;
}
export const skin=hide();
export const stone=new T.MeshPhongMaterial({vertexColors:true,shininess:9,specular:0x0b0c14});
const corners=[[1,1,1],[1,1,-1],[1,-1,-1],[1,-1,1],[-1,1,1],[-1,1,-1],[-1,-1,-1],[-1,-1,1]];
const faces=[[0,3,2,1],[4,5,6,7],[0,1,5,4],[3,7,6,2],[0,4,7,3],[1,2,6,5]];
const normals=[[1,0,0],[-1,0,0],[0,1,0],[0,-1,0],[0,0,1],[0,0,-1]];
// Build one indexed mesh per rigid body, omitting hidden faces of voxel volumes.
export class Batch {
 p=[]; n=[]; c=[]; ids=[];
 box(x,y,z,w,h,d,color,rx=0,ry=0,rz=0,mask=63){
  let col=C(color), rot=(rx||ry||rz)?new T.Matrix4().makeRotationFromEuler(new T.Euler(rx,ry,rz)):null;
  const point=V();
  for(let f=0;f<6;f++){
   if(!(mask&(1<<f)))continue;
   const start=this.p.length/3, normal=V(...normals[f]);if(rot)normal.applyMatrix4(rot);
   const k=1+0.095*normal.y;
   for(const i of faces[f]){
    const a=corners[i];point.set(a[0]*w/2,a[1]*h/2,a[2]*d/2);if(rot)point.applyMatrix4(rot);
    this.p.push(point.x+x,point.y+y,point.z+z);
    this.n.push(normal.x,normal.y,normal.z);this.c.push(col.r*k,col.g*k,col.b*k);
   }
   this.ids.push(start,start+1,start+2,start,start+2,start+3);
  }
  return this;
 }
 ball(x,y,z,w,h,d,color,step=.115,power=2.6,seed=5){
  const rand=random(seed),a=Math.max(2,Math.round(w/step)),b=Math.max(2,Math.round(h/step)),c=Math.max(2,Math.round(d/step));
  const inside=(i,j,k)=>Math.abs(i/a*2)**power+Math.abs(j/b*2)**power+Math.abs(k/c*2)**power<=1;
  for(let i=(1-a)/2;i<a/2;i++)for(let j=(1-b)/2;j<b/2;j++)for(let k=(1-c)/2;k<c/2;k++){
   if(!inside(i,j,k))continue;
   let mask=0;for(let r=0;r<6;r++){const [l,m,n]=normals[r];if(!inside(i+l,j+m,k+n))mask|=1<<r}
   if(mask){
    const first=this.n.length;
    this.box(x+i*w/a,y+j*h/b,z+k*d/c,w/a,h/b,d/c,C(color).multiplyScalar((.81+rand()*.36)*(1+.68*j/b)),0,0,0,mask);
    // Keep the square silhouette but light each step partly like the curved shell underneath.
    const v=V(i/a,j/b,k/c).normalize();
    for(let n=first;n<this.n.length;n+=3){
     const normal=V(this.n[n],this.n[n+1],this.n[n+2]).lerp(v,.4).normalize();
     this.n[n]=normal.x;this.n[n+1]=normal.y;this.n[n+2]=normal.z;
    }
   }
  }
  return this;
 }
 link(a,b,w,d,color){
  const m=V(...a),v=V(...b).sub(m),len=v.length(),e=new T.Euler().setFromQuaternion(new T.Quaternion().setFromUnitVectors(V(0,1,0),v.normalize()));
  m.addScaledVector(v,len*.5);return this.box(m.x,m.y,m.z,w,len+.025,d,color,e.x,e.y,e.z);
 }
 spike(a,b,w,color,tip=color,n=5){
  const s=V(...a),v=V(...b).sub(s);
  for(let j=0;j<n;j++){
   const k=w*(1-.83*j/n),u=s.clone().addScaledVector(v,j/n),t=s.clone().addScaledVector(v,(j+1)/n);
   this.link(u.toArray(),t.toArray(),k,k,C(color).lerp(C(tip),j/(n-1)));
  }
  return this;
 }
 add(parent,mat=skin,cast=true){
  let g=new T.BufferGeometry();
  for(const [name,data] of [['position',this.p],['normal',this.n],['color',this.c]])g.setAttribute(name,new T.Float32BufferAttribute(data,3));
  g.setIndex(this.ids);
  const mesh=new T.Mesh(g,mat);mesh.castShadow=cast;mesh.receiveShadow=mat!==glow;parent.add(mesh);return mesh;
 }
}
export const glow=new T.MeshBasicMaterial({vertexColors:true});
function radial(){
 const canvas=document.createElement('canvas');canvas.width=canvas.height=128;
 const ctx=canvas.getContext('2d'),g=ctx.createRadialGradient(64,64,0,64,64,64);
 for(const [stop,alpha] of [[0,1],[.14,.72],[.4,.28],[.75,.055],[1,0]])g.addColorStop(stop,'rgba(255,255,255,'+alpha+')');
 ctx.fillStyle=g;ctx.fillRect(0,0,128,128);return new T.CanvasTexture(canvas);
}
const haze=radial(),quad=new T.PlaneGeometry(1,1);
export function light(parent,x,y,z,color,size,o=.45,flat=false){
 const options={color,map:haze,depthWrite:false,transparent:true,blending:color===0?T.NormalBlending:T.AdditiveBlending,opacity:o};
 const m=flat?new T.Mesh(quad,new T.MeshBasicMaterial(options)):new T.Sprite(new T.SpriteMaterial(options));
 if(flat)m.rotation.x=-Math.PI/2;
 m.position.set(x,y,z);m.scale.setScalar(size);parent.add(m);return m;
}
