const charts={
 flex:{neutral:90,sign:-1,edgeRight:'前方',edgeUp:'头侧'},
 bendback:{neutral:90,sign:1,edgeRight:'前方',edgeUp:'头侧'},
 abduct:{neutral:90,sign:1,edgeRight:'内侧',edgeUp:'头侧'},
 dorsi:{neutral:0,sign:-1,edgeRight:'足尖',edgeUp:'头侧'},
 plantar:{neutral:0,sign:1,edgeRight:'足尖',edgeUp:'头侧'},
 jaw:{neutral:0,sign:1,edgeRight:'前方',edgeUp:'头侧'},
 axial:{neutral:90,sign:1,edgeRight:'人体左',edgeUp:'后方'},
};
function line(ctx,x1,y1,x2,y2,color,width=1){
 ctx.strokeStyle=color;ctx.lineWidth=width;ctx.beginPath();ctx.moveTo(x1,y1);ctx.lineTo(x2,y2);ctx.stroke();
}
function label(ctx,x,y,txt,color,align='left'){ctx.fillStyle=color;ctx.textAlign=align;ctx.fillText(window.atlasText?.(txt)??txt,x,y);}
export function drawMotion(canvas,motion,angle,side='Right'){
 const width=480,height=300,density=Math.min(2,window.devicePixelRatio||1);
 if(canvas.width!==width*density||canvas.height!==height*density){canvas.width=width*density;canvas.height=height*density}
 const c=canvas.getContext('2d');c.setTransform(density,0,0,density,0,0);
 let shade=canvas._motionShade;
 if(!shade||canvas._motionDensity!==density){
  shade=c.createRadialGradient(240,142,10,240,142,264);shade.addColorStop(0,'#1b4662');shade.addColorStop(1,'#0d263e');
  canvas._motionShade=shade;canvas._motionDensity=density;
 }
 c.fillStyle=shade;c.fillRect(0,0,width,height);c.font='16px "Segoe UI","Microsoft YaHei",sans-serif';c.lineWidth=1;
 c.strokeStyle='#a6defc17';c.beginPath();
 for(let r=40;r<=120;r+=40){c.moveTo(232+r,130);c.arc(232,130,r,0,Math.PI*2)}c.stroke();
 const ch=charts[motion.kind],rad=Math.PI/180,axial=motion.kind==='axial',jaw=motion.kind==='jaw';
 // This is a directional teaching diagram, with no inferred displacement in mm.
 const isLeft=side==='Left';const mirror=motion.kind==='abduct'&&isLeft;
 const x0=232,y0=axial?156:130;
 const neutral=ch.neutral*rad,orientation=ch.sign*(mirror?-1:1),r=80;
 const a=neutral+angle*rad*orientation;
 const u=angle/motion.limit;
 const x=jaw?x0+25*u:x0, y=jaw?y0+10*u:y0;
 c.lineCap='round';c.setLineDash([4,6]);line(c,x0,y0,x0+110*Math.cos(neutral),y0+110*Math.sin(neutral),'#91a59a',2);c.setLineDash([]);
 if(axial){c.beginPath();c.arc(x0,y0,52,0,2*Math.PI);c.lineWidth=2;c.strokeStyle='#70897b';c.stroke();}
 else if(jaw){line(c,x0-30,y0-17,x0+55,y0-17,'#9fa996',11);}
 else line(c,x0,y0-5,x0,y0-73,'#d1c6ad',13);
 const px=x+r*Math.cos(a),py=y+r*Math.sin(a);
 line(c,x,y,px,py,'#79d6ff',12);
 if(angle>0){c.beginPath();c.strokeStyle='#d8ab73';c.lineWidth=2;c.arc(x,y,36,neutral,a,orientation<0);c.stroke();}
 c.beginPath();c.arc(x,y,7,0,Math.PI*2);c.fillStyle='#f2f0dc';c.fill();
 label(c,17,27,motion.plane+' · '+(axial?'头侧观':motion.kind==='abduct'?'前面观':'侧面观'),'#c8e7fa');
 const edgeRight=motion.kind==='abduct'?(isLeft?'外侧':'内侧'):ch.edgeRight;
 label(c,width-18,height/2,edgeRight,'#c4e0f0','right');label(c,width*.617,51,ch.edgeUp,'#c4e0f0','center');
 label(c,axial?x0-82:x0-17,axial?y0:y0-60,motion.proximal,'#dddbc8','right');label(c,px,Math.min(height-34,py+30),motion.distal,'#b6e7ff','center');
 c.font='15px "Segoe UI","Microsoft YaHei",sans-serif';label(c,17,height-14,'虚线为起始方向','#c0dce9');label(c,width-17,height-14,Math.round(angle)+'°','#e0b47f','right');
}

export const cineClips=[
 {name:'腕桡偏与尺偏',frames:92,w:404,h:348,type:'wrist-1',plane:'冠状面',note:'观察近排腕骨怎样跟随手的左右摆动。选定一块骨，逐帧追踪其与桡骨远端的相对位置。'},
 {name:'前臂旋前与旋后',frames:177,w:436,h:416,type:'wrist-2',plane:'横断面',note:'把注意力放在远侧桡尺关节，比较尺骨头与桡骨尺切迹在不同帧的相对位置。'},
 {name:'从中立位到腕背伸',frames:26,w:276,h:248,type:'wrist-3',plane:'矢状面',note:'在同一切面中观察背伸过程中相邻腕骨轮廓的变化。'},
];

// Keep each decoded sheet reachable while playing; each one carries 16 exact source frames.
export function makeCine(canvas,status){
 const sheets=new Map();let generation=0;
 return async (clip,frame)=>{
  const request=++generation,index=Math.max(0,Math.min(clip.frames-1,Math.floor(frame))),sheet=Math.floor(index/16);
  const url=new URL('./cine/'+clip.type+'-'+sheet+'.webp',import.meta.url).href;
  if(!sheets.has(url)){const img=new Image();img.src=url;sheets.set(url,img.decode().then(()=>img).catch(e=>{sheets.delete(url);throw e}));}
  try{
   const image=await sheets.get(url);if(request!==generation)return;
   canvas.width=clip.w;canvas.height=clip.h;
   const context=canvas.getContext('2d'),tile=index%16;
   context.drawImage(image,(tile%4)*clip.w,Math.floor(tile/4)*clip.h,clip.w,clip.h,0,0,clip.w,clip.h);
   status.textContent=(index+1)+' / '+clip.frames;
  }catch{if(request===generation)status.textContent='影像帧读取失败';}
 };
}
