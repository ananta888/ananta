import * as T from 'three';
// One fixed perspective per stage. Cache the static jungle, animate water in its projected coordinates.
export function landscape(role, renderer){
 const canvas=document.createElement('canvas');canvas.width=640;canvas.height=360;
 const ctx=canvas.getContext('2d'),world=new T.Scene(),camera=new T.PerspectiveCamera(36,16/9,.1,80);
 camera.position.set(0,5.25,10);camera.lookAt(0,1.3,-1);camera.updateMatrixWorld();
 world.background=new T.Color(0xc9f1e4);world.fog=new T.FogExp2(0xc2ecde,.043);
 world.add(new T.HemisphereLight(0xfffce3,0x538884,2.1));
 const light=new T.DirectionalLight(0xfff8d4,2.18);light.position.set(-4,8,2);world.add(light);
 let seed=43;
 const rand=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296);
 const pick=arr=>arr[Math.floor(rand()*arr.length)], moss=[0x21694a,0x3c8d42,0x65a743,0x167655,0x407940], stone=[0x31464b,0x576458,0x354e45,0x405453];
 const rock=new T.DodecahedronGeometry(1,0),round=new T.SphereGeometry(1,18,10),bark=new T.CylinderGeometry(.56,1,1,7);
 const mats=new Map();
 function obj(shape,color,x,y,z,w,h,d){
  if(!mats.has(color))mats.set(color,new T.MeshStandardMaterial({color,roughness:.89,flatShading:shape===rock}));
  const m=new T.Mesh(shape,mats.get(color));m.scale.set(w,h,d);m.position.set(x,y,z);world.add(m);return m
 }
 const flower=role==='Luna'?0xe495ff:role==='Infinity'?0xffdd59:0xff7563;
 function bush(x,y,z,r){
  for(let i=0;i<8;i++){
   const a=i*2.39,b=.4+rand()*.82;
   const leaf=obj(round,pick(moss),x+.42*r*Math.cos(a),y+r*.4,z+.42*r*Math.sin(a),.18*r,r*(.58+rand()*.33),.055*r);
   leaf.rotation.order='YXZ';leaf.rotation.y=Math.PI/2-a;leaf.rotation.x=b;
  }
  if(rand()>.36)for(let k=0;k<5;k++)obj(round,flower,x+.11*r*Math.cos(k*1.257),y+.94*r,z+.11*r*Math.sin(k*1.257),.09*r,.125*r,.08*r);
 }
 obj(round,0x517735,0,-.78,-1,18,.74,15);
 for(let j=0;j<85;j++){
  const x=rand()*32-16,z=-9-rand()*14,h=4+rand()*11;
  obj(bark,0x514132,x,h*.5,z,.31,h,.31).rotation.z=rand()*.2-.1;
  obj(rock,pick(moss),x,h,z,2.8,2.6,2.8);
  obj(rock,pick(moss),x,rand()*3,z,2.6,2.5,2.2);
 }
 for(let i=0;i<80;i++){
  const x=rand()*19-9.5,z=-8+rand()*2.2,h=(Math.abs(x+3.45)<2?3.5:1.04)+rand()*.6;
  obj(rock,pick(stone),x,h*.41,z,1.1,h*.61,1.06);
  obj(rock,pick(moss),x,h*.9,z,1.08,.38,1.01);
 }
 for(const side of [-1,1]){
  for(let i=0;i<24;i++){
   const x=side*(4.9+rand()*3),z=rand()*8-5.8;
   obj(rock,pick(stone),x,.18,z,.9,.76,.85);bush(x,.64,z,.6+rand()*.84);
  }
  for(let i=0;i<9;i++){
   const z=-6+rand()*8,x=side*(5.6+rand()*2.5);
   obj(bark,0x513a2b,x,3,z,.43,7,.47).rotation.z=side*.19;
   obj(rock,pick(moss),x-side,5.9,z,2.1,1.45,2.45);
   for(let j=0;j<4;j++)obj(round,pick(moss),x-side*1.75,4.7+rand(),z+rand(),.8,.24,.31).rotation.z=.76*side;
  }
 }
 const water=0x18b6b1;
 obj(round,0x489c81,0,.005,-.55,4.7,.07,3.54);
 obj(round,water,0,.062,-.55,4.42,.09,3.3);
 obj(round,0x0895a1,0,.11,-.75,3.89,.082,2.64);
 for(let j=0;j<=32;j++){
  const u=j/32,x=-3.65+u*2.6+.49*Math.sin(u*6.28),z=-5.4+u*3.48;
  obj(round,water,x,.051,z,.65,.092,.54);
  if(j%3===0)for(const d of [-1,1])obj(rock,pick(stone),x+d*.82,.08,z,.27,.25,.23);
 }
 obj(rock,0x334a42,-3.66,1.96,-6.32,1.62,2.44,1.14);
 obj(rock,0x44813e,-3.72,3.98,-6.32,1.72,.45,1.23);
 for(let i=0;i<9;i++){
  const x=-4.5+i*.214;
  obj(rock,0x3e5746,x,1.7,-5.59,.38,2.4,.29);
 }
 const drops=[];
 for(let j=0;j<18;j++){
  const x=-4.44+j*.091;
  obj(round,pick([0x9feef1,0x5ed3da,0xe5ffff]),x,1.95,-5.24,.106,2.05,.154).rotation.x=-.088;
  drops.push(x);
 }
 for(let i=0;i<45;i++){
  const a=rand()*Math.PI*2,x=4.62*Math.cos(a),z=-.5+3.59*Math.sin(a);
  if(x<-1&&z<-2.4)continue;
  const r=.18+rand()*.56;
  obj(rock,pick(stone),x,.02,z,r,r*.75,r*.81);
  obj(rock,pick(moss),x,.43*r,z,r*.9,r*.37,r*.85);
  if(i%3===0)bush(x,.32,z,.43);
 }
 for(let i=0;i<25;i++){
  const x=rand()*10-5,z=3+rand()*2;obj(rock,pick(moss),x,.01,z,1.15,.42,.94);
  if(Math.abs(x)>2.98)bush(x,.28,z,.74);
 }
 for(let i=0;i<18;i++){
  const a=rand()*Math.PI*2;obj(round,0x83c854,3.71*Math.sin(a),.18,2.54*Math.cos(a)-.74,.22,.02,.17);
 }
 for(const side of [-1,1]) for(let i=0;i<6;i++){
  const x=side*(4.08+.39*i), z=-.6+i*.21;
  for(let n=0;n<12;n++){
   const k=n*.167;
   obj(round,n%2?0x388742:0x235f30,x+.119*Math.sin(3*k+i),5.87-k-.44*Math.cos(i),z,.101,.21,.057).rotation.z=n%2?.59:-.59;
  }
 }
 renderer.setSize(640,360,false);renderer.render(world,camera);ctx.drawImage(renderer.domElement,0,0);
 world.traverse(m=>{m.geometry?.dispose();m.material?.dispose()});
 function project(x,y,z){
  const v=new T.Vector3(x,y,z).project(camera);return [(v.x+1)*320,(1-v.y)*180]
 }
 const base=project(-3.64,.17,-4.95);
 return (g,t)=>{
  g.drawImage(canvas,0,0);
  g.save();
  for(let i=0;i<54;i++){
   const f=(i*.382+t*1.27)%1;
   const [x,y]=project(drops[i%18],3.72-3.54*f*f,-5.16+.38*f);
   g.fillStyle='#edffffb5';g.fillRect(x,y,1.4,4+10*f);
  }
  for(let n=0;n<36;n++){
   const f=(t*1.6+n*.417)%1;
   g.fillStyle='rgba(236,255,255,'+(.78*(1-f))+')';g.beginPath();g.arc(base[0]+Math.sin(n*12)*34,base[1]-17*f,3+f*7,0,Math.PI*2);g.fill();
  }
  for(let i=0;i<16;i++){
   const u=(i*.13+t*.4)%1;
   const [x,y]=project(-3.65+2.6*u+.49*Math.sin(u*6.28)+.32*Math.sin(i*53),.14,-5.4+u*3.48);
   g.fillStyle='#ccffffac';g.fillRect(x,y,6,1.1);
  }
  for(let i=0;i<68;i++){
   const [x,y]=project(3.64*Math.cos(i*17)*Math.sin(i*12),.205,-.66+2.13*Math.cos(i*12));
   g.fillStyle='#a1fdfb77';g.fillRect(x+4*Math.sin(t*1.3+i),y,6+5*Math.sin(i*3+t),1);
  }
  g.restore();
 };
}
