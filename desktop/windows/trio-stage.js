// The controller supplies only bounded scene choices and an explicitly shared view.
import {landscape} from './landscape.js';
import * as T from 'three';
const {sin,cos,PI}=Math, tau=2*PI, V=T.Vector3;
const palette={Ananta:[0x17418e,0x39e2ff,0xffcf88],Luna:[0xd3a5ed,0xe596ff,0xffdeee],Infinity:[0x6da02e,0xd1e23c,0xffdd94]};
function create(role,renderer) {
 const luna=role==="Luna", ivy=role==="Infinity";
 const [skin,irid,belly]=palette[role];
 const canvas=renderer.domElement, paint=landscape(role,renderer);
 renderer.setSize(640,360,false);
 const scene=new T.Scene(), camera=new T.PerspectiveCamera(33,16/9,.1,80);
 camera.position.set(0,2.1,10);camera.lookAt(0,1.55,0);
 const sun=new T.DirectionalLight(0xffedd7,2.55);sun.position.set(-4,7,5);
 const rim=new T.DirectionalLight(irid,3.8);rim.position.set(1,3,-4);
 scene.add(sun,rim,new T.HemisphereLight(0xf0fbff,0x886ca5,1.7));
 function group(parent=scene){const g=new T.Group();parent.add(g);return g}
 const snake=group(), head=group(snake), exhibit=group(), decor=group();
 const sphere=new T.SphereGeometry(1,18,12), materials=new Map();
 function mat(color){if(!materials.has(color))materials.set(color,new T.MeshStandardMaterial({color,roughness:.31,metalness:.18}));return materials.get(color)}
 function mesh(parent,geo,color,x=0,y=0,z=0){
  const m=new T.Mesh(geo,typeof color==='number'?mat(color):color);m.position.set(x,y,z);parent.add(m);return m
 }
 function oval(parent,c,x,y,z,w,h,d){
  const m=mesh(parent,sphere,c,x,y,z);m.scale.set(w,h,d);return m
 }
 const dark=0x030f25, white=new T.MeshBasicMaterial({color:0xffffff});
 const eyes=[], jaw=oval(head,belly,0,-.252,.31,.456,.185,.326);
 oval(head,skin,0,.08,0,.755,.58,.57);
 oval(head,skin,0,-.115,.30,.509,.25,.386);
 const tongue=group(head);tongue.position.set(0,-.26,.62);
 oval(tongue,0xff557c,0,0,.22,.035,.02,.28);
 for(const side of [-1,1]){
  oval(tongue,0xff557c,side*.055,0,.56,.022,.015,.15).rotation.y=side*.39;
  const eye=group(head);eyes.push(eye);eye.position.set(side*.36,.066,.433);eye.rotation.y=side*.33;
  oval(eye,dark,0,0,0,.25,.29,.145);oval(eye,ivy?0xe59635:irid,0,-.015,.046,.221,.244,.134);
  oval(eye,0x021024,0,.015,.097,.149,.222,.111);
  oval(eye,white,-.056,.107,.194,.054,.052,.025);oval(eye,white,.049,-.08,.195,.024,.024,.015);
  if(luna){
   eye.rotation.z=side*.19;
   eye.scale.x=1.1;
   for(let j=0;j<4;j++)oval(eye,0x280f43,side*(.14+j*.034),.22-j*.04,.025,.018,.142,.017).rotation.z=-side*(.28+j*.21);
   oval(head,0xff91b7,side*.466,-.114,.446,.113,.048,.045);
  }
  oval(head,dark,side*.122,-.096,.678,.038,.023,.02);
  if(ivy)for(let k=0;k<3;k++){
   oval(head,irid,side*(.07+k*.07),.36+k*.06,.501-k*.05,.037,.103,.042).rotation.z=-side*1.04;
  }
  if(!luna&&!ivy)for(let i=0;i<5;i++){
   oval(head,belly,side*(.10+i*.092),.319+.075*sin(i*.78),.501-i*.016,.054,.028,.03);
  }
 }
 // One continuous cervical hood, tapering into the neck below the jaw.
 const hood=new T.Shape();
 hood.moveTo(0,.595);
 hood.bezierCurveTo(.59,.595,1.08,.22,1.09,-.273);
 hood.bezierCurveTo(1.09,-.76,.46,-.96,.28,-1.49);
 hood.lineTo(-.28,-1.49);
 hood.bezierCurveTo(-.46,-.96,-1.09,-.76,-1.09,-.273);
 hood.bezierCurveTo(-1.08,.22,-.59,.595,0,.595);
 const collar=group(head);
 const mantle=mesh(collar,new T.ExtrudeGeometry(hood,{depth:.085,bevelSize:.045,bevelThickness:.05,bevelSegments:4}),skin,0,-.08,-.43);
 for(const side of [-1,1]){
  const curve=new T.CatmullRomCurve3([new V(.5*side,.41,-.24),new V(.9*side,.105,-.24),new V(1.055*side,-.355,-.24),new V(.86*side,-.76,-.24),new V(.43*side,-1.23,-.24)]);
  mesh(collar,new T.TubeGeometry(curve,24,.018,6,false),belly);
  for(let k=0;k<4;k++)oval(collar,irid,side*(.83-.106*k),-.414-k*.154,-.245,.04,.055,.034);
 }
 const gem=group(head);gem.position.set(0,.448,.481);
 for(let i=0;i<4;i++){const ray=mesh(gem,new T.OctahedronGeometry(.086),belly);ray.rotation.z=i*PI/4;ray.scale.set(.55,i%2?1.52:2.55,.65)}
 oval(gem,irid,0,0,.05,.06,.065,.044);
 collar.visible=!luna&&!ivy;
 gem.visible=!ivy;
 if(luna){
  gem.scale.setScalar(.67);head.scale.set(1.27,1.24,1.12);
  mesh(head,new T.TorusGeometry(.098,.021,8,24,PI*1.5),0xffcf78,-.29,.41,.437).rotation.z=.15;
 }
 if(ivy)head.scale.set(.98,1.09,1);
 const sprout=group(snake);sprout.visible=ivy;
 for(const side of [-1,1]){
  oval(sprout,side===1?0xc2dc24:0x78b62a,side*.145,.18,0,.12,.29,.066).rotation.z=-side*.71;
  oval(sprout,0xf5ea8b,side*.12,.152,.055,.013,.21,.012).rotation.z=-side*.71;
 }
 const moons=[];
 if(luna)for(let i=0;i<15;i++){
  const star=group(snake);
  for(let j=0;j<2;j++)mesh(star,new T.OctahedronGeometry(.088),new T.MeshBasicMaterial({color:0xffdd88})).scale.set(j?.21:1.04,j?1.31:.2,.2);
  moons.push(star);
 }
 const smile=new T.CatmullRomCurve3([new V(-.365,-.198,.517),new V(-.19,-.258,.61),new V(0,-.271,.637),new V(.19,-.258,.61),new V(.365,-.198,.517)]);
 mesh(head,new T.TubeGeometry(smile,20,.014,6,false),dark);
 const plates=Array.from({length:luna?0:ivy?9:11},()=>oval(snake,belly,0,0,0,ivy?.225:.262,.124,.068));
 const rings=95,sides=18, geo=new T.BufferGeometry(), positions=new Float32Array(rings*sides*3);
 const colors=[],index=[];
 for(let i=0;i<rings;i++)for(let j=0;j<sides;j++){
  const n=i*sides+j,b=i*sides+(j+1)%sides;
  if(i)index.push(n-sides,b-sides,n,b-sides,b,n);
  const a=j*tau/sides;
  const mark=Math.abs((i%9)-4)+Math.abs(j-5)<3;
  const c=new T.Color(ivy?(mark?0xc1db41:skin):luna?(mark?0xf9d3ff:skin):sin(a)<-.45?belly:mark?irid:skin);
  c.multiplyScalar(.84+.16*cos((i+j%2)*PI));colors.push(c.r,c.g,c.b);
 }
 geo.setAttribute('position',new T.BufferAttribute(positions,3));
 geo.setAttribute('color',new T.Float32BufferAttribute(colors,3));geo.setIndex(index);
 mesh(snake,geo,new T.MeshStandardMaterial({vertexColors:true,side:T.DoubleSide,roughness:.37})).frustumCulled=false;
 const shadow=oval(snake,new T.MeshBasicMaterial({color:0x00101e,transparent:true,opacity:.6}),0,.015,0,2.3,.035,1.15);
 const grid=new T.GridHelper(40,40,0x4ea0b3,0x42738a);grid.position.y=-.09;grid.material.transparent=true;grid.material.opacity=.26;decor.add(grid);
 const halo=new T.MeshBasicMaterial({color:irid,transparent:true,opacity:.55});
 for(const r of [1.32,1.43])mesh(exhibit,new T.TorusGeometry(r,.012,6,80),halo,0,-1.47,0).rotation.x=PI/2;
 const shapes=group(exhibit), models={};
 for(const [key,g] of Object.entries({cube:new T.BoxGeometry(1.7,1.7,1.7),sphere:new T.SphereGeometry(1.16,28,16),pyramid:new T.ConeGeometry(1.4,2.2,4),torus:new T.TorusGeometry(.87,.33,24,64)})){
  const obj=models[key]=group(shapes);mesh(obj,g,0x147b9a);
  obj.add(new T.LineSegments(key==='sphere'||key==='torus'?new T.WireframeGeometry(g):new T.EdgesGeometry(g),new T.LineBasicMaterial({color:0x9dffff,transparent:true,opacity:key==='sphere'||key==='torus'?.2:1})));
 }
 const atom=models.atom=group(shapes);
 for(let i=0;i<7;i++)oval(atom,i%2?0xff8673:0xffddaa,.22*cos(i*2.4),.21*sin(i*2.4),.18*cos(i),.21,.21,.21);
 const orbits=[];
 for(let i=0;i<3;i++){
  const g=group(atom);g.rotation.set(i*.89,.45+i*.67,i*.64);orbits.push(g);
  mesh(g,new T.TorusGeometry(1.22,.014,6,88),irid);oval(g,irid,1.22,0,0,.095,.095,.095);
 }
 const dna=models.dna=group(shapes);
 for(let i=0;i<17;i++){
  const g=group(dna);g.position.y=(i-8)*.16;g.rotation.y=i*.44;
  oval(g,0xff8c82,-.65,0,0,.15,.15,.15);oval(g,irid,.65,0,0,.15,.15,.15);oval(g,belly,0,0,0,.64,.04,.04);
 }
 let state={},last=0,x=0,y=0,zoom=1,texture=null,until=0,version=0;
 function set(data){state=data}
 async function backdrop(raw){
  const ticket=++version;
  if(!raw){texture?.close();texture=null;return}
  const image=await createImageBitmap(new Blob([Uint8Array.from(atob(raw),c=>c.charCodeAt(0))],{type:'image/jpeg'}));
  if(ticket!==version||image.width!==640||image.height!==360){image.close();return}
  texture?.close();texture=image;until=performance.now()+1450;
 }
 function draw(ctx){
  const t=performance.now()/1000,dt=Math.min(.12,t-last);last=t;
  if(texture && t*1000>until)backdrop(null);
  const live=!!texture, show=!!models[state.model];
  const guest=state.slot!==0;
  if(!guest){
   if(live)ctx.drawImage(texture,0,0,640,360);
   else paint(ctx,t);
  }
  decor.visible=false;exhibit.visible=show&&!guest;
  for(const [k,obj] of Object.entries(models))obj.visible=k===state.model;
  exhibit.position.set(0,2.72,-.1);exhibit.scale.setScalar((state.zoom||1)*.84);
  shapes.rotation.set(.24+.09*sin(t),t*.42+(state.angle||0),.12);
  for(const orbit of orbits)orbit.rotation.z+=dt*1.6;
  const target=live&&state.zone&&state.zone!=='stay'?state.zone:'';
  const dest=state.together?state.slot*(3.49+ .12*sin(t*1.6)+Math.max(0,1.4-(t-state.since))*2):target?(target.endsWith('left')?-3.3:3.3):show?-3.12:(live?3.5:1.75)*sin(t*.48);
  const speed=(dest-x)*2.1;
  const stride=show||state.together?0:Math.min(.83,Math.abs(speed)*.94), direction=Math.tanh(speed*3);
  x+=speed*dt;y+=((state.together?-.76:live?(target.startsWith('top')?2.45:-.92):-.49)-y)*dt*3;
  zoom+=((state.together?.635:live?.39:show?.8:.93)-zoom)*dt*3;
  snake.position.set(x,y,.23+.5*sin(t*.71));snake.scale.setScalar(zoom);
  const sway=sin(2.5*t+state.slot)*.21, talk=state.talking;
  const lead=new V(.35*sway+.16*speed+(show?.56:0),2.71-stride*.84+.1*sin(t*2.8)+(talk?.07*sin(t*14):0),.33);
  if(luna)lead.set(.07+.14*sin(t),2.23+.062*sin(t*2.7)+(talk?.14:0),.5);
  if(ivy)lead.set(-.38+.23*sin(t*1.65),2.95+.072*sin(t*2.8),.44);
  head.position.copy(lead);head.rotation.set(.08+.07*sin(2*t),state.together?-state.slot*.31+.09*sin(t):show?.27:.115*sin(t*1.9)+Math.tanh(speed)*.17,-.1*sin(t*2.5));
  if(luna)head.rotation.z=.24+.055*sin(t);
  if(ivy)head.rotation.z=.31+.072*sin(t*1.57);
  jaw.position.y=-.256-(talk?.17*Math.abs(sin(t*11)):0);
  tongue.visible=!talk&&t%5<.4;tongue.scale.z=Math.max(.02,sin((t%5)*7.85));
  for(const e of eyes)e.scale.y=(luna?.52:ivy?.84:1)*(1-.96*Math.pow(Math.max(0,cos(t*1.57)),200));
  const points=[lead,new V(lead.x-.14,2.21-stride*.72,.25),new V(-.14+.135*sin(t*2.6-.9),1.49-stride*.51,.105),new V(-.16+.2*sin(t*2.6-1.6),.74,-.08)];
  for(let j=0;j<=30;j++){
   const u=j/30, a=u*tau*1.28+.28*sin(t*2.5-u*6),r=.44+u*1.24;
   const coil=new V(r*sin(a)-speed*.38*u+.19*sin(3*t-u*10),.41-.25*u,r*cos(a)*.67+.12*sin(2*t-7*u));
   const phase=3.1*t-u*11;
   const crawl=new V(-direction*u*3.1+.2*sin(phase),.38-.24*u+.05*sin(phase*2),.73*sin(phase));
   points.push(coil.lerp(crawl,stride));
  }
  if(luna){
   points.length=1;points.push(new V(.04,1.72,.05));
   for(let k=0;k<=66;k++){
    const u=k/66,a=u*tau*2.82,r=.69+u*.88;
    points.push(new V(r*sin(a)+.11*sin(t*2-u*6),1.61-1.35*u,.89*cos(a)));
   }
   for(let i=0;i<15;i++)points.push(new V(1.15+.56*sin(i*.36),.5+i*.095+.82*sin(i*.18),-.71));
  }
  if(ivy){
   points.length=1;points.push(new V(-.1,2.38,.54),new V(.17,1.87,.69),new V(.18,1.38,.85));
   for(let k=0;k<=58;k++){
    const a=k*tau/58;
    points.push(new V(-1.6*sin(a),.92-.655*sin(a*2)+.052*sin(t*2-a),.51*cos(a)));
   }
   points.push(new V(-.4,.74,-.76),new V(.74,.52,-.9),new V(1.57,1.43,-.65),new V(1.31,2.01,-.53),new V(1.17+.11*sin(t*2),2.37,-.35));
   sprout.position.copy(points[points.length-1]);
  }
  const path=new T.CatmullRomCurve3(points),samples=path.getSpacedPoints(rings-1);
  plates.forEach((m,k)=>{m.position.copy(samples[k+1]);m.position.z+=ivy?.268:.33});
  moons.forEach((star,k)=>{star.position.copy(samples[5+k*5]);star.position.z+=.394;star.scale.setScalar(.69+.35*sin(t*2+k))});
  head.updateWorldMatrix(true,false);
  const base=head.worldToLocal(snake.localToWorld(samples[10].clone()));
  collar.matrixAutoUpdate=false;
  collar.matrix.set(1,-base.x/1.53,0,0, 0,1,0,0, 0,-base.z/1.53,1,0, 0,0,0,1);
  collar.matrixWorldNeedsUpdate=true;
  let side=new V(1,0,0);
  for(let i=0;i<rings;i++){
   const tangent=new V().subVectors(samples[Math.min(i+1,rings-1)],samples[Math.max(0,i-1)]).normalize();
   side.addScaledVector(tangent,-side.dot(tangent)).normalize();
   const up=new V().crossVectors(tangent,side);
   const radius=luna?.415*Math.min(1,(rings-i)/11):ivy?.292*Math.min(1,(rings-i+3)/18):(.35+.057*sin(i*.054))*Math.min(1,(rings-i)/33);
   for(let j=0;j<sides;j++){
    const a=tau*j/sides,p=samples[i].clone().addScaledVector(side,radius*cos(a)).addScaledVector(up,radius*sin(a));
    p.toArray(positions,(i*sides+j)*3);
   }
  }
  shadow.position.x=-speed*.25;geo.attributes.position.needsUpdate=true;geo.computeVertexNormals();
  renderer.render(scene,camera);ctx.drawImage(canvas,0,0,640,360);
 }
 return {draw,set,backdrop};
}
function bubble(ctx,text,slot,model){
 const x=slot<0?12:slot>0?340:model?14:175;
 const lines=[];let line='';
 ctx.save();ctx.font='600 16px "DejaVu Sans",sans-serif';
 for(const word of text.split(/\s+/)){
  if(ctx.measureText(line+' '+word).width>257&&line){lines.push(line);line=''}
  line+=(line?' ':'')+word;
 }
 if(line)lines.push(line);
 const at=Math.floor(performance.now()/4200)%Math.max(1,Math.ceil(lines.length/4))*4;
 const page=lines.slice(at,at+4),bottom=34+page.length*20;
 ctx.fillStyle='#f0fff9';ctx.beginPath();ctx.roundRect(x,12,288,bottom-12,16);ctx.fill();
 const tip=x+144+slot*36+(model&&slot===0?102:0);
 ctx.beginPath();ctx.moveTo(tip-12,bottom-1);ctx.lineTo(tip+8,bottom+16);ctx.lineTo(tip+10,bottom-1);ctx.fill();
 ctx.fillStyle='#082f3d';page.forEach((l,i)=>ctx.fillText(l,x+14,38+20*i,262));ctx.restore();
}
window.createTrioStage=role=>{
 const renderer=new T.WebGLRenderer({antialias:true,alpha:true});
 const cast=[role,...Object.keys(palette).filter(r=>r!==role)];
 const actors=[create(role,renderer)];
 let scene={}, since=0;
 return {
  set(next){
   if(next.together&&!scene.together)since=performance.now()/1000;
   scene=next;
  },
  backdrop:raw=>actors[0].backdrop(raw),
  draw(ctx){
   let slot=0;
   for(let i=0;i<(scene.together?3:1);i++){
    if(i>0&&scene.guest&&scene.guest!==cast[i])continue;
    const actor=actors[i]??(actors[i]=create(cast[i],renderer));
    const speaking=scene.talking && (scene.speaker||role)===cast[i];
    const pos=[0,-1,1][i];if(speaking)slot=pos;
    actor.set({...scene,slot:pos,talking:speaking,since});
    actor.draw(ctx);
   }
   if(scene.talking&&scene.words)bubble(ctx,scene.words,slot,scene.model);
  }
 };
};
