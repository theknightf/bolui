import * as THREE from 'three';
import {mergeGeometries} from './vendor/BufferGeometryUtils.js';
import {fleet} from './car-shapes.js';

// Batch each finish once per model. Instances share the resulting buffers.
function O() {
  return { displayPlate:true, batches:{}, add(name,g,x=0,y=0,z=0,{rx=0,ry=0,rz=0}={}) {
    g.deleteAttribute('uv');
    g.applyMatrix4(new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(rx,ry,rz,'ZYX')));
    g.translate(x,y,z);
    (this.batches[name] ||= []).push(g);
    return this;
  }};
}
const cyl=(a,b,h,n)=>new THREE.CylinderGeometry(b,a,h,n);
const lathe=(pts,n)=>new THREE.LatheGeometry(pts.map(([x,y])=>new THREE.Vector2(x,y)),n);
function rbox(w,h,d,r) {
  const g=new THREE.BoxGeometry(w,h,d,5,5,5);
  const p=g.attributes.position, n=g.attributes.normal;
  const point=new THREE.Vector3(),core=new THREE.Vector3(),normal=new THREE.Vector3();
  const max=new THREE.Vector3(w/2-r,h/2-r,d/2-r), min=max.clone().negate();
  for(let i=0;i<p.count;i++){
    point.fromBufferAttribute(p,i);
    for(const k of ['x','y','z']) if(Math.abs(point[k])<max[k]+r*.99)
      point[k]=Math.sign(point[k])*(max[k]+(Math.abs(point[k])/(max[k]+r)>.4?r*.62:0));
    core.copy(point).clamp(min,max);
    normal.subVectors(point,core).normalize();
    point.copy(core).addScaledVector(normal,r);
    p.setXYZ(i,point.x,point.y,point.z);
    n.setXYZ(i,normal.x,normal.y,normal.z);
  }
  return g;
}
const {car,CARS}=fleet({THREE,O,cyl,lathe,rbox,subdivide:()=>rbox(.15,.16,.25,.06)});
let plate;
function plateMaterial(){
  if (plate) return plate;
  const canvas=document.createElement('canvas');
  canvas.width=512; canvas.height=112;
  const ctx=canvas.getContext('2d');
  ctx.fillStyle='#101416';ctx.fillRect(0,0,512,112);
  ctx.strokeStyle='#cdb783';ctx.lineWidth=3;ctx.strokeRect(5,5,502,102);
  ctx.fillStyle='#fcf2d8';ctx.font='52px Marcellus,serif';ctx.textAlign='center';
  ctx.fillText('B O U L E V A R D',256,75,465);
  const map=new THREE.CanvasTexture(canvas);
  map.colorSpace=THREE.SRGBColorSpace; map.anisotropy=4;
  plate=new THREE.MeshStandardMaterial({name:'displayPlate',map,roughness:.34,metalness:.18});
  return plate;
}
export function showroom(kind,materials,patch){
  const {batches}=car(kind.slice(4),0);
  return Object.entries(batches).map(([name,geos])=>{
    const geometry=mergeGeometries(geos);
    if(!geometry) throw Error('Invalid car geometry: '+name);
    if(name==='cSign'){
      const pos=geometry.attributes.position,uv=[];
      const model=CARS[kind.slice(4)];
      for(let i=0;i<pos.count;i++){
        const front=pos.getX(i)<0;
        const y=front?(model.face==='sport'?.30:model.g+.20):(model.flat?.70:model.g+(model.arch?.62:.42));
        uv.push(.5+pos.getZ(i)*(front?1:-1)/.48,(pos.getY(i)-y)/.105);
      }
      geometry.setAttribute('uv',new THREE.Float32BufferAttribute(uv,2));
      return {geometry,material:patch(plateMaterial(),0)};
    }
    return {geometry,material:patch(materials[name],0)};
  });
}
export {CARS};
