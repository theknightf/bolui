import * as THREE from 'three';

const files=['sofa','ottoman','l2','modern_arm_chair_01','dining_chair_02','brass_vase_02','ceramic_vase_03'];
export function loadInteriors(loader) {
  return Promise.all(files.map(async id=>{
    try { return [id,(await loader.loadAsync('model/home-'+id+'.glb')).scene]; }
    catch(error){ console.warn('Furniture fallback',id,error);return [id,null]; }
  })).then(Object.fromEntries);
}

// Transfer directional daylight and lamp colours to the apartment's vertex-light channels.
function shade(g,room,fixture){
  const {position:p,normal:n}=g.attributes;
  const day=new THREE.BufferAttribute(new Float32Array(p.count*4),4);
  const lamps=day.clone();
  const windowX=room==='Living'?12:room==='Master'?1.2:room==='Bedroom2'?4.6:8;
  const v=new THREE.Vector3(),normal=new THREE.Vector3();
  for(let i=0;i<p.count;i++){
    v.fromBufferAttribute(p,i);normal.fromBufferAttribute(n,i);
    const y=v.y,up=normal.y,dx=windowX-v.x,dz=(room==='Master'?3.2:0)-v.z;
    const facing=Math.max(0,(dx*normal.x+dz*normal.z+(1.7-y)*up)/Math.hypot(dx,dz,1.7-y));
    const occlusion=.47+.53*THREE.MathUtils.smoothstep(y,0,.42);
    const sun=occlusion*(.22+.11*up+(.36+1.1/(1+dz*dz*.32))*facing)*(room==='Living'&&v.z>4?.73:1);
    const glow=occlusion*(fixture?.85:.43+.26*up);
    const a=Math.cbrt(sun/6),b=Math.cbrt(glow/6);
    day.setXYZW(i,a,a*.985,a*.958,1);lamps.setXYZW(i,b,b*.902,b*.793,1);
  }
  g.setAttribute('_light',day);g.setAttribute('_lamp',lamps);
}

export function furnish(root,assets,T){
  const half=Math.PI/2;
  function place(room,id,old,x,y,z,width,height,depth,angle=0){
    const parent=root.getObjectByName('Room_'+room),asset=assets[id];
    if(!parent||!asset)return;
    const original=old&&parent.children.find(n=>n.name===old||n.name.startsWith(old+'_'));
    if(old&&!original)return;
    const box=new THREE.Box3().setFromObject(asset,true),mid=box.getCenter(new THREE.Vector3()),size=box.getSize(new THREE.Vector3());
    const transform=new THREE.Matrix4().makeTranslation(x,y,z)
      .multiply(new THREE.Matrix4().makeRotationY(angle))
      .multiply(new THREE.Matrix4().makeScale(width/size.x,height/size.y,depth/size.z))
      .multiply(new THREE.Matrix4().makeTranslation(-mid.x,-box.min.y,-mid.z));
    const group=new THREE.Group();group.name='Interior_'+id;
    asset.traverse(o=>{
      if(!o.isMesh)return;
      const g=o.geometry.clone();
      for(const key of ['position','normal','tangent']){
        const a=g.attributes[key];if(!a)continue;
        const f=new THREE.BufferAttribute(new Float32Array(a.count*a.itemSize),a.itemSize);
        for(let i=0;i<a.count;i++)for(let j=0;j<a.itemSize;j++)f.setComponent(i,j,a.getComponent(i,j));
        g.setAttribute(key,f);
      }
      g.deleteAttribute('uv1');
      g.applyMatrix4(transform.clone().multiply(o.matrixWorld));
      shade(g,room,id==='l2');
      const m=o.material.clone(),name=m.name;
      m.name='decor_'+id+'_'+name;
      if(id==='sofa'){
        m.name='boucle_'+name;
        m.color.set(name==='1004'?0xc8a882:name==='1001'?0x483528:0xfff1db);
        m.metalness=0;m.roughness=.89;
      }
      if(id==='ottoman')m.color.set(0xe6b68b);
      if(id==='l2'){
        if(name==='Material_42'){m.color.set(0xe0bc80);m.roughness=.28;m.metalness=.89}
        if(name==='Material_43'){m.transmission=0;m.opacity=.15;m.depthWrite=false}
        if(name==='Material_45'){m.name='opal';m.emissive.set(0xffd59b);m.emissiveIntensity=5}
      }
      group.add(new THREE.Mesh(g,m));
    });
    if(!group.children.length)return;
    if(original)parent.remove(original);
    parent.add(group);
    if(id==='l2')T.glows=T.glows.filter(([a,b,c])=>Math.abs(x-a)>.08||Math.abs(z-c)>.52||b>2.6);
  }
  const living='Living';
  if(assets.sofa&&assets.ottoman){
    place(living,'sofa','Sofa_L_Shaped',13.80,.01,2,2.87,.91,1.01,-half);
    place(living,'ottoman',null,12.96,.014,1.06,.73,.40,.82);
  }
  place(living,'modern_arm_chair_01','Lounge_Chair_Leather',11.55,.015,4,.75,.92,.82,2.55);
  for(let i=0;i<3;i++)for(const s of [-1,1]){
    place(living,'dining_chair_02','Dining_Chair_'+(s<0?'L':'R')+(i+1),12.05+s*.68,0,4.83+i*.62,.46,.94,.55,-s*half);
  }
  place(living,'l2','Dining_Pendants',12.05,1.59,5.45,1.16,1.25,1.16,.34);
  place('Master','l2','Ceiling_Pendant',2.3,2.08,5.02,.78,.76,.78,-.3);
  place('Bedroom2','dining_chair_02','Desk_Chair',4.72,0,.93,.45,.90,.53,Math.PI+.25);
  place('Bedroom3','dining_chair_02','Desk_Chair',7.82,0,.92,.45,.90,.53,Math.PI-.2);
  place(living,'brass_vase_02',null,10.19,.762,5.13,.126,.325,.126,.4);
  place(living,'ceramic_vase_03',null,14.16,.825,5.57,.082,.30,.082,.24);
  place('Master','brass_vase_02',null,3.93,.598,5.96,.106,.265,.106);
  place('Dressing','ceramic_vase_03',null,1.26,.811,8.52,.085,.286,.085);
}

