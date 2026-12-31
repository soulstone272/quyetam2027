/* Màn hình LED: vẽ bằng Canvas 2D theo khung 1920 x 1080 */
{
/* Chữ và màu nằm trong config.js */
const X=CFG.text,K=CFG.color,TITLE=X.title,L100=X.label100,L120=X.label120,END1=X.end1,END2=X.end2;
const cv=document.getElementById('c'),g=cv.getContext('2d',{alpha:false}),W=1920,H=1080,TAU=Math.PI*2;
const B=K.c100,P=K.c120,col=(c,a)=>`rgba(${c[0]},${c[1]},${c[2]},${a})`,LB=K.light100,LP=K.light120;
const F=(s,w=700)=>`${w} ${s}px "Chakra Petch",sans-serif`;
const cl=x=>x<0?0:x>1?1:x,eo=x=>1-(1-cl(x))**3,sm=(t,a,b)=>{const x=cl((t-a)/(b-a));return x*x*(3-2*x)},R=(a=1,b=0)=>b+Math.random()*(a-b);
const glow=c=>{const o=document.createElement('canvas');o.width=o.height=128;const x=o.getContext('2d'),r=x.createRadialGradient(64,64,0,64,64,64);r.addColorStop(0,'rgba(255,255,255,1)');r.addColorStop(.14,col(c,.85));r.addColorStop(.45,col(c,.2));r.addColorStop(1,col(c,0));x.fillStyle=r;x.fillRect(0,0,128,128);return o};
const GB=glow(B),GP=glow(P),orb=(im,x,y,s,a=1)=>{if(a<=.01||s<=0)return;g.globalAlpha=Math.min(1,a);g.drawImage(im,x-s/2,y-s/2,s,s);g.globalAlpha=1};

/* ---------- dữ liệu ---------- */
let people=new Map(),qIn=[],qPick=[],side=[[],[]],wait=[],spot=null,lastPick=0,fx=[],waves=[],fin=null,url='',lost=false,first=true,T=0,cnt=[0,0],pulse=[0,0];
const mk=r=>({id:r.id,name:r.name,unit:r.unit||'',k:0,x:960,y:345,w:10,h:10,on:false,fly:null});
function sync(rows){
  const ids=new Set(rows.map(r=>r.id));
  if([...people.keys()].some(i=>!ids.has(i))){reset();first=true}
  for(const r of rows){
    let p=people.get(r.id);
    if(!p){p=mk(r);people.set(r.id,p);if(first){p.on=true;p.seen=-9;if(!r.k)wait.push(p)}else qIn.push(p)}
    if(r.k&&!p.k){p.k=r.k;if(first){side[+(r.k==120)].push(p)}else qPick.push(p)}
  }
  if(first){lastN=cs=people.size;cnt=side.map(a=>a.length);targets();for(const p of [...wait,...side[0],...side[1]]){p.x=p.tx;p.y=p.ty;p.w=p.tw;p.h=p.th}}
  first=false;
}
function reset(){people=new Map();qIn=[];qPick=[];side=[[],[]];wait=[];spot=null;fx=[];waves=[];fin=null;cnt=[0,0];cs=0;lastN=0;missK=''}

/* ---------- âm thanh ---------- */
let ac=null,mute=true;
const tone=(f,d=.3,v=.1,type='sine',at=0,f2)=>{if(mute||!ac)return;const t=ac.currentTime+at,o=ac.createOscillator(),a=ac.createGain();o.type=type;o.frequency.setValueAtTime(f,t);if(f2)o.frequency.exponentialRampToValueAtTime(f2,t+d);a.gain.setValueAtTime(0,t);a.gain.linearRampToValueAtTime(v,t+.01);a.gain.exponentialRampToValueAtTime(.0001,t+d);o.connect(a).connect(ac.destination);o.start(t);o.stop(t+d+.02)};
const sIn=()=>{tone(880,.12,.06,'triangle');tone(1320,.2,.06,'triangle',.08)},sPick=k=>{(k?[587,740,880,1175]:[523,659,784]).forEach((f,i)=>tone(f,.6,.07,'triangle',i*.06));tone(120,.5,.25,'sine',0,45)},
sEnd=()=>{tone(90,1.9,.12,'sawtooth',0,700);tone(150,2.4,.6,'sine',1.9,32);[262,330,392,523,659,784,1047].forEach((f,i)=>tone(f,4,.06,'triangle',2+i*.09))};

/* ---------- vẽ ---------- */
const box=(x,y,w,h,c=10)=>{g.beginPath();g.moveTo(x+c,y);g.lineTo(x+w,y);g.lineTo(x+w,y+h-c);g.lineTo(x+w-c,y+h);g.lineTo(x,y+h);g.lineTo(x,y+c);g.closePath()};
const fc=new Map();
function fitText(s,max,size,w=600){const k=s+'|'+Math.round(max)+'|'+Math.round(size)+w;let f=fc.get(k);if(!f){g.font=F(size,w);const m=g.measureText(s).width;f=m>max?size*max/m:size;if(fc.size>3000)fc.clear();fc.set(k,f)}return f}
function txt(s,x,y,size,c='#fff',al='center',w=700,max=0,sh=0,sc){if(max)size=fitText(s,max,size,w);g.font=F(size,w);g.textAlign=al;g.textBaseline='middle';g.fillStyle=c;if(sh){g.shadowBlur=sh;g.shadowColor=sc}g.fillText(s,x,y);g.shadowBlur=0}
function nameTxt(s,x,y,size,w,room){
  if(fitText(s,w,size,600)<16&&room>=30&&s.includes(' ')){let c=-1;for(let i=s.indexOf(' ');i>0;i=s.indexOf(' ',i+1))if(c<0||Math.abs(i-s.length/2)<Math.abs(c-s.length/2))c=i;
    const a=s.slice(0,c),b=s.slice(c+1),z=Math.min(room*.46,fitText(a,w,size,600),fitText(b,w,size,600));txt(a,x,y-z*.52,z,'#fff','left',600);txt(b,x,y+z*.52,z,'#fff','left',600)}
  else txt(s,x,y,size,'#fff','left',600,w)}
const st=Array.from({length:150},()=>[R(W),R(H),R(.8,.15),R(14,3)]);
const bgC=document.createElement('canvas');bgC.width=W;bgC.height=H;{const x=bgC.getContext('2d');x.fillStyle='#030614';x.fillRect(0,0,W,H);for(const[cx,cy,r,c]of[[960,400,900,'20,44,110'],[200,700,700,'8,40,92'],[1720,700,700,'50,16,92']]){const q=x.createRadialGradient(cx,cy,0,cx,cy,r);q.addColorStop(0,`rgba(${c},.55)`);q.addColorStop(1,`rgba(${c},0)`);x.fillStyle=q;x.fillRect(0,0,W,H)}}
function back(){
  g.drawImage(bgC,0,0);
  g.lineWidth=1;const hz=640;
  for(let i=0;i<14;i++){const q=((i+T*.35)%14)/14,y=hz+(H-hz)*q**2.4;g.strokeStyle=`rgba(80,140,255,${.2*q})`;g.beginPath();g.moveTo(0,y);g.lineTo(W,y);g.stroke()}
  g.strokeStyle='rgba(80,140,255,.075)';g.beginPath();for(let i=-16;i<=16;i++){g.moveTo(960+i*50,hz);g.lineTo(960+i*330,H)}g.stroke();
  for(const s of st){const y=(s[1]-T*s[3]+1e5*H)%H;g.fillStyle=`rgba(150,200,255,${s[2]*(.45+.4*Math.sin(T*2+s[0]))})`;g.fillRect(s[0],y,2,2)}
}
const N=1000,sp=Array.from({length:N},(_,i)=>{const y=1-2*(i+.5)/N,r=Math.sqrt(1-y*y),a=i*2.399963;return[r*Math.cos(a),y,r*Math.sin(a),R()]});
const CX=960,CY=345,SY=622;let off=-84,quiet=0;
function core(sc=1){
  const n=side[0].length+side[1].length,tot=people.size-qIn.length,ra=n?side[0].length/n:0,rad=150*sc*(1+.02*Math.sin(T*2)+.05*Math.max(pulse[0],pulse[1])),ca=Math.cos(T*.4),sa=Math.sin(T*.4);
  g.globalCompositeOperation='lighter';orb(GB,CX,CY,560*sc,.22);orb(GP,CX,CY,460*sc,.14*(n?1:.4));
  for(const s of sp){const x=s[0]*ca+s[2]*sa,z=s[2]*ca-s[0]*sa,y=s[1]*.96-z*.28,z2=z*.96+s[1]*.28,d=(z2+1)/2;g.fillStyle=!n?`rgba(120,180,255,${.12+.5*d})`:s[3]<ra?`rgba(70,180,255,${.15+.75*d})`:`rgba(195,105,255,${.15+.75*d})`;const q=1.2+2*d;g.fillRect(CX+x*rad,CY+y*rad,q,q)}
  g.lineCap='butt';
  const arc=(r,a,b,c,w)=>{g.strokeStyle=c;g.lineWidth=w;g.beginPath();g.arc(CX,CY,r*sc,a,b);g.stroke()};
  arc(178,0,TAU,'rgba(120,170,255,.16)',10);
  if(tot>0&&n){const a=-TAU/4,b=a+TAU*side[0].length/Math.max(tot,n),c=b+TAU*side[1].length/Math.max(tot,n);arc(178,a,b,col(B,.95),10);arc(178,b,c,col(P,.95),10)}
  for(let i=0;i<3;i++)arc(194,T*.5+i*TAU/3,T*.5+i*TAU/3+1.3,'rgba(150,205,255,.55)',2);
  for(let i=0;i<4;i++)arc(205,-T*.32+i*TAU/4,-T*.32+i*TAU/4+.7,i%2?col(P,.6):col(B,.6),4);
  g.strokeStyle='rgba(150,200,255,.4)';g.lineWidth=2;g.beginPath();for(let i=0;i<72;i++){const a=i*TAU/72+T*.05,q=i%6?214:208;g.moveTo(CX+q*sc*Math.cos(a),CY+q*sc*Math.sin(a));g.lineTo(CX+219*sc*Math.cos(a),CY+219*sc*Math.sin(a))}g.stroke();
  g.globalCompositeOperation='source-over';
  return{n,tot};
}
function chip(p,c,a=1){
  const{x,y,w,h}=p,l=x-w/2,t=y-h/2;g.globalAlpha=a;
  box(l,t,w,h,Math.min(10,h*.28));g.fillStyle=c?col(c,.2):'rgba(110,160,235,.13)';g.fill();g.strokeStyle=c?col(c,.9):'rgba(140,190,255,.6)';g.lineWidth=1.5;g.stroke();
  if(c){g.fillStyle=col(c,1);g.fillRect(l,t+h*.3,4,h*.4)}
  if(h>=52&&p.unit){txt(p.name,l+16,y-h*.17,Math.min(26,h*.4),'#fff','left',600,w-28);txt(p.unit,l+16,y+h*.25,Math.min(18,h*.27),c===P?LP:LB,'left',500,w-28)}
  else nameTxt(p.name,l+14,y+1,Math.min(26,h*.68),w-24,h);
  g.globalAlpha=1;
}
function panel(i){
  const c=i?P:B,x=i?1270:40,y=120,w=610,h=920,hot=pulse[i],lc=i?LP:LB;
  const q=g.createLinearGradient(0,y,0,y+h);q.addColorStop(0,col(c,.17+.2*hot));q.addColorStop(.35,col(c,.05));q.addColorStop(1,col(c,.03));box(x,y,w,h,26);g.fillStyle=q;g.fill();g.strokeStyle=col(c,.35+.6*hot);g.lineWidth=2;g.stroke();
  g.strokeStyle=col(c,1);g.lineWidth=5;g.beginPath();g.moveTo(x+w-70,y);g.lineTo(x+w,y);g.lineTo(x+w,y+56);g.moveTo(x+70,y+h);g.lineTo(x,y+h);g.lineTo(x,y+h-56);g.stroke();
  txt(i?'120%':'100%',x+30,y+82,124,'#fff','left',700,0,26+30*hot,col(c,1));
  txt(i?L120:L100,x+w-30,y+44,32,lc,'right',700);
  txt(String(Math.round(cnt[i])),x+w-30,y+104,76,'#fff','right',700,0,18,col(c,1));
  g.fillStyle=col(c,.5);g.fillRect(x+30,y+158,w-60,2);const sx=x+30+((T*.25+i*.5)%1)*(w-150);g.fillStyle=lc;g.fillRect(sx,y+157,90,4);
}
function targets(){
  for(const i of[0,1]){const a=side[i],n=a.length,cols=n<=9?1:n<=50?2:3,rows=Math.ceil(n/cols),x=(i?1270:40)+24,w=562,gap=n>30?5:8,h=Math.min(68,(734-gap*(rows-1))/rows),cw=(w-gap*(cols-1))/cols;
    a.forEach((p,j)=>{p.tx=x+(j%cols)*(cw+gap)+cw/2;p.ty=296+Math.floor(j/cols)*(h+gap)+h/2;p.tw=cw;p.th=h})}
  wait.forEach((p,j)=>{const m=wait.length-j-1;const r=Math.floor(m/3),k=Math.min(3,wait.length-r*3);p.tx=960+(m%3-(k-1)/2)*204;p.ty=718+off+r*40;p.tw=196;p.th=34;p.hid=m>=6});
}
function burst(x,y,c,n,v){for(let i=0;i<n;i++){const a=R(TAU),s=R(v,v*.15);fx.push({x,y,a:Math.cos(a)*s,b:Math.sin(a)*s,l:R(1.1,.4),t:0,c})}}
let qr=null,qrFor=null;
function drawQR(){
  const s=url||'Bản xem thử - mã thật sẽ hiện tại đây';
  if(qrFor!==s&&typeof qrcode!=='undefined'){qrFor=s;try{if(qrcode.stringToBytesFuncs)qrcode.stringToBytes=qrcode.stringToBytesFuncs['UTF-8'];qr=qrcode(0,'L');qr.addData(s);qr.make()}catch(e){qr=null}}
  qrBox(696,786,254);
  txt('QUÉT MÃ',980,822,46,'#fff','left',700,250);
  txt('1. Chọn tên của bạn',980,886,27,LB,'left',600);txt('2. Chọn quyết tâm',980,928,27,LB,'left',600);
  txt('100%',980,990,42,'#fff','left',700,0,18,col(B,1));txt('hay',1113,993,24,'#cfe0ff','center',500);txt('120%',1146,990,42,'#fff','left',700,0,18,col(P,1));
}
/* Mã QR phóng to (phím Q): tổng cần quét, đã quét, chưa quét */
let test=false,big=true,total=60,guests=[],cs=0,hit=0,lastN=0,missK='',miss=[];
const LO=K.lightLeft,OR=K.left;
function missing(seen){
  const k=seen.length+'|'+(seen.length?seen[seen.length-1].id:'')+'|'+guests.map(q=>q.name).join();
  if(k!==missK){missK=k;const m=new Map();for(const p of seen){const n=norm(p.name);m.set(n,(m.get(n)||0)+1)}miss=guests.filter(q=>{const n=norm(q.name),c=m.get(n)||0;if(c){m.set(n,c-1);return false}return true})}
  return miss;
}
function nameCol(x,title,c,lc,list,isNew){
  const y=404,w=460,h=636,R1=14,q=g.createLinearGradient(0,y,0,y+h);q.addColorStop(0,col(c,.2));q.addColorStop(1,col(c,.04));
  box(x,y,w,h,18);g.fillStyle=q;g.fill();g.strokeStyle=col(c,.6);g.lineWidth=2;g.stroke();
  txt(title,x+22,y+36,30,lc,'left',700);
  const two=list.length>R1,per=two?R1*2:R1,pages=isNew?1:Math.max(1,Math.ceil(list.length/per)),pg=Math.floor(T/5)%pages,cw=two?(w-44-14)/2:w-44;
  if(pages>1)txt(`${pg+1}/${pages}`,x+w-22,y+36,24,lc,'right',600);
  list.slice(pg*per,pg*per+per).forEach((p,i)=>{const X=x+22+(two&&i>=R1?cw+14:0),Y=y+86+(i%R1)*39.5,l=isNew&&p.seen?1-(T-p.seen)/1.6:0;
    if(l>0){g.fillStyle=col(c,.75*l);g.fillRect(X-8,Y-19,cw+12,37)}nameTxt(p.name,X,Y,26,cw,38)});
}
const logo=CFG.logo?Object.assign(new Image(),{src:CFG.logo}):null;
function drawLogo(x,y,h,w){if(logo&&logo.complete&&logo.naturalWidth){const k=Math.min(h/logo.naturalHeight,w/logo.naturalWidth);g.drawImage(logo,x,y+(h-logo.naturalHeight*k)/2,logo.naturalWidth*k,logo.naturalHeight*k)}}
function bigQR(dt){
  g.fillStyle='rgba(3,6,20,.99)';g.fillRect(0,0,W,H);
  qrBox(50,70,820);
  txt(X.under100,262,962,42,LB,'center',700);txt('hay',460,964,28,'#cfe0ff','center',500);txt(X.under120,658,962,42,LP,'center',700);
  if(lost)txt('Mất kết nối, đang thử lại',460,1030,26,'#ffb0b0','center',600);else if(test)txt('Bản xem thử, dữ liệu mẫu',460,1030,24,'#cfe0ff','center',500);
  drawLogo(50,1002,56,220);
  const seen=[...people.values()].filter(p=>p.on||(spot&&p===spot.p)),n=seen.length;
  if(n>lastN){hit=1;for(const p of seen)if(!p.seen)p.seen=T}lastN=n;hit*=Math.exp(-dt*4);cs+=(n-cs)*Math.min(1,dt*9);
  const ms=guests.length?missing(seen):null,left=ms?ms.length:Math.max(0,total-n),all=n+left,dn=Math.round(cs);
  txt(X.scan,1395,96,64,'#fff','center',700,940,24,'rgba(80,140,255,1)');
  const st=(x,l,v,lc,c,z)=>{txt(l,x,176,30,lc,'center',600);txt(String(v),x,268,z,'#fff','center',700,0,26,col(c,1))};
  st(1080,'Cần check-in',all,'#dfeaff',B,120);st(1395,'Đã check-in',dn,K.lightDone,K.done,120+34*hit);st(1710,'Chưa check-in',Math.max(0,all-dn),LO,OR,120);
  g.fillStyle='rgba(150,200,255,.16)';g.fillRect(920,350,950,20);const pw=950*(all?Math.min(1,cs/all):0),q=g.createLinearGradient(920,0,1870,0);q.addColorStop(0,'#2fa8ff');q.addColorStop(1,'#28e1b4');g.fillStyle=q;g.fillRect(920,350,pw,20);
  if(pw>4){g.globalCompositeOperation='lighter';orb(GB,920+pw,360,110+80*hit,.9);g.globalCompositeOperation='source-over'}
  nameCol(920,'Đã check-in',K.done,K.lightDone,seen.slice().reverse().slice(0,28),true);
  nameCol(1410,'Chưa check-in',OR,LO,ms||[],false);
  if(all>0&&left===0)txt('Đã đủ '+X.who+'!',1640,720,46,K.lightDone,'center',700);
  else if(!ms){const cN=left>70?12:left>28?8:5,z=(416-(cN-1)*8)/cN,k=Math.min(z,(540-8*Math.ceil(left/cN))/Math.ceil(left/cN));for(let i=0;i<left;i++){const X=1432+(i%cN)*(z+8),Y=476+Math.floor(i/cN)*(k+8);g.strokeStyle=col(OR,.55+.35*Math.sin(T*2+i*.6));g.lineWidth=2;g.strokeRect(X,Y,z,k)}}
}
function qrBox(X,Y,S){
  g.fillStyle='#fff';g.fillRect(X,Y,S,S);
  if(qr){const n=qr.getModuleCount(),m=Math.floor((S-16)/(n+2)),o=(S-m*n)/2;g.fillStyle='#030614';for(let r=0;r<n;r++)for(let c=0;c<n;c++)if(qr.isDark(r,c))g.fillRect(X+Math.round(o)+c*m,Y+Math.round(o)+r*m,m,m)}
  g.strokeStyle=LB;g.lineWidth=4;g.beginPath();for(const[a,b,dx,dy]of[[X-10,Y-10,1,1],[X+S+10,Y-10,-1,1],[X-10,Y+S+10,1,-1],[X+S+10,Y+S+10,-1,-1]]){g.moveTo(a+dx*36,b);g.lineTo(a,b);g.lineTo(a,b+dy*36)}g.stroke();
}
/* 2027 bằng hạt */
let dots=null;
function mkDots(){const o=document.createElement('canvas');o.width=1100;o.height=420;const x=o.getContext('2d');x.font=F(430);x.textAlign='center';x.textBaseline='middle';x.fillText('2027',550,220);const d=x.getImageData(0,0,1100,420).data,a=[];for(let y=0;y<420;y+=8)for(let q=0;q<1100;q+=8)if(d[(y*1100+q)*4+3]>128)a.push([q-550,y-210]);return a.map(p=>{const an=R(TAU),v=R(1200,150);return{x:p[0],y:p[1],a:Math.cos(an)*v,b:Math.sin(an)*v*.6,d:R(.6),s:R(TAU)}})}
function finale(){
  const t=T-fin.t0,all=[...side[0],...side[1]];
  if(t<1.9){
    const q=cl(t/1.8)**2.4;all.forEach((p,i)=>{const dx=p.fx-CX,dy=p.fy-CY-120*q,a=q*4,s=1-q;const o={...p,x:CX+s*(dx*Math.cos(a)-dy*Math.sin(a)),y:CY+195*q+s*(dx*Math.sin(a)+dy*Math.cos(a)),w:p.w*(1-.7*q),h:p.h*(1-.7*q)};g.globalCompositeOperation='lighter';orb(p.k==120?GP:GB,o.x,o.y,40+90*q,.7);g.globalCompositeOperation='source-over';if(q<.75)chip(o,p.k==120?P:B,1-q)});
    g.globalCompositeOperation='lighter';orb(GB,960,540,900*q,q);orb(GP,960,540,600*q,q);g.globalCompositeOperation='source-over';return;
  }
  const u=t-1.9;if(!fin.b){fin.b=1;waves.push({x:960,y:540,t:0,c:B,r:1500},{x:960,y:540,t:-.18,c:P,r:1300})}
  /* dòng tên chạy nền */
  if(all.length){g.save();g.globalAlpha=.26*sm(u,2.5,4);for(let r=0;r<9;r++){const y=60+r*120,off=((T*(26+r%3*10)*(r%2?1:-1))%3000+3000)%3000;for(let i=0;i<9;i++){const p=all[(r*7+i)%all.length],x=((i*334+off)%3000)-300;txt(p.name,x,y,26,p.k==120?LP:LB,'left',500,310)}}g.restore();
    const v=g.createRadialGradient(960,540,200,960,540,900);v.addColorStop(0,'rgba(3,6,20,.92)');v.addColorStop(.6,'rgba(3,6,20,.6)');v.addColorStop(1,'rgba(3,6,20,0)');g.fillStyle=v;g.globalAlpha=sm(u,1.5,3);g.fillRect(0,0,W,H);g.globalAlpha=1}
  g.globalCompositeOperation='lighter';const og=.3*(1-sm(u,1.5,2.8));orb(GB,700,580,1000,og);orb(GP,1220,580,1000,og);const cy=590;
  const e=eo(u/1.1),fd=1-sm(u,2.6,3.3);if(fd>0)for(const d of dots){const q=sm(u,.7+d.d,1.9+d.d),x=960+d.a*e*(1-q)+d.x*q,y=540+d.b*e*(1-q)+(cy-540+d.y)*q,m=cl((d.x+480)/960);g.fillStyle=`rgba(${70+130*m|0},${185-75*m|0},255,${fd*(.75+.25*Math.sin(T*5+d.s))})`;g.fillRect(x-3,y-3,6,6)}
  g.globalCompositeOperation='source-over';
  const s=sm(u,2.4,3.2);if(s){const q=g.createLinearGradient(480,0,1440,0);q.addColorStop(0,'#62c6ff');q.addColorStop(1,'#c77bff');g.globalAlpha=s;txt('2027',960,cy+10,430,q,'center',700,0,40,'rgba(120,120,255,.9)');g.globalAlpha=1}
  g.globalAlpha=sm(u,3,3.5);txt(END1,960,128,58,'#fff');g.globalAlpha=sm(u,3.4,3.8);txt(END2,960,292,150,'#fff','center',700,0,34,'rgba(120,110,255,1)');
  g.globalAlpha=sm(u,4.2,4.8);txt(`${side[0].length} ${X.who} cam kết 100%`,930,905,42,LB,'right',600);txt(`${side[1].length} ${X.who} bứt phá 120%`,990,905,42,LP,'left',600);g.fillStyle='#fff';g.fillRect(958,884,3,42);g.globalAlpha=1;
  if(u>2.6&&T>(fin.n||0)){fin.n=T+R(.8,.35);burst(R()<.5?R(420,120):R(1800,1500),R(420,130),R()<.5?B:P,90,420)}
  const f=Math.exp(-u*3);if(f>.01){g.fillStyle=`rgba(215,220,255,${f*.9})`;g.fillRect(0,0,W,H)}
}
let prev=0;
function frame(ms){
  requestAnimationFrame(frame);const dt=Math.min(.05,(ms-prev)/1000||0);prev=ms;T+=dt;
  back();for(const i of[0,1]){pulse[i]*=Math.exp(-dt*3.5);cnt[i]+=(side[i].filter(p=>!p.fly).length-cnt[i])*Math.min(1,dt*12)}
  if(!fin){
    /* xử lý hàng đợi */
    if(spot&&T-spot.t0>spot.d){spot.p.on=true;spot.p.x=CX;spot.p.y=SY+96;spot.p.w=240;spot.p.h=34;wait.push(spot.p);spot=null}
    if(!spot&&qIn.length){spot={p:qIn.shift(),t0:T,d:Math.max(.4,1.7-qIn.length*.16)};sIn()}
    if(T-lastPick>.28){const j=qPick.findIndex(p=>p.on);if(j>=0){const p=qPick.splice(j,1)[0];wait=wait.filter(q=>q!==p);if(p.hid){p.x=960;p.y=660;p.hid=false}p.fly={t0:T,x:p.x,y:p.y,w:p.w,h:p.h};side[+(p.k==120)].push(p);lastPick=T}}
    targets();
    g.fillStyle='rgba(150,200,255,.5)';g.fillRect(40,92,560,2);g.fillRect(1320,92,560,2);
    txt(TITLE,960,62,66,'#fff','center',700,0,26,'rgba(80,140,255,1)');
    txt(lost?'Mất kết nối, đang thử lại':test?'Bản xem thử, dữ liệu mẫu':'Trực tiếp',62,62,26,lost?'#ffb0b0':LB,'left',600);g.fillStyle=lost?'#ff5a5a':`rgba(80,255,200,${.5+.5*Math.sin(T*4)})`;g.beginPath();g.arc(48,62,6,0,TAU);g.fill();
    txt(`${people.size-qIn.length} ${X.who} đã check-in`,1880,62,30,'#fff','right',600);
    drawLogo(430,30,56,170);panel(0);panel(1);const{n,tot}=core();
    if(spot||qIn.length)quiet=T+2.5;off+=((T<quiet?0:-84)-off)*Math.min(1,dt*7);
    {txt(String(n),CX,CY-8,110,'#fff','center',700,0,24,'#050a20');txt(`trên ${tot} đã chọn`,CX,CY+62,28,'#fff','center',600,0,12,'#050a20')}
    if(wait.length)txt('Đang chọn quyết tâm'+(wait.length>6?` (và ${wait.length-6} ${X.who} nữa)`:''),960,685+off,24,LB,'center',600);
    for(const p of wait){const k=Math.min(1,dt*9);p.x+=(p.tx-p.x)*k;p.y+=(p.ty-p.y)*k;p.w+=(p.tw-p.w)*k;p.h+=(p.th-p.h)*k;if(!p.hid)chip(p,null)}
    drawQR();
    for(const i of[0,1])for(const p of side[i]){const c=i?P:B;
      if(p.fly){const q=(T-p.fly.t0)/.95,e=q<.5?2*q*q:1-2*(1-cl(q))**2;if(q>=1){p.fly=null;p.x=p.tx;p.y=p.ty;pulse[i]=1;burst(p.x,p.y,c,46,330);waves.push({x:p.x,y:p.y,t:0,c,r:260});p.lit=T;sPick(i)}else{const mx=(p.fly.x+p.tx)/2,my=Math.min(p.fly.y,p.ty)-190,a=1-e;p.x=a*a*p.fly.x+2*a*e*mx+e*e*p.tx;p.y=a*a*p.fly.y+2*a*e*my+e*e*p.ty;p.w=p.fly.w+(p.tw-p.fly.w)*e;p.h=p.fly.h+(p.th-p.fly.h)*e;for(let m=0;m<3;m++)fx.push({x:p.x+R(p.w/2,-p.w/2),y:p.y+R(12,-12),a:R(40,-40),b:R(40,-40),l:.6,t:0,c})}}
      else{const k=p.w<11?1:Math.min(1,dt*8);p.x+=(p.tx-p.x)*k;p.y+=(p.ty-p.y)*k;p.w+=(p.tw-p.w)*k;p.h+=(p.th-p.h)*k;chip(p,c);const l=p.lit?1-(T-p.lit)/.9:0;if(l>0){box(p.x-p.w/2,p.y-p.h/2,p.w,p.h,8);g.fillStyle=`rgba(255,255,255,${l*.45})`;g.fill()}}}
    for(const i of[0,1])for(const p of side[i])if(p.fly){g.globalCompositeOperation='lighter';orb(i?GP:GB,p.x,p.y,300,.8);g.globalCompositeOperation='source-over';chip(p,i?P:B)}
    if(spot){const q=(T-spot.t0)/spot.d,op=eo(q*4)*(1-.0*q),w=600*op,h=96,y=SY-h/2,p=spot.p;
      g.save();box(CX-w/2,y,w,h,20);g.fillStyle='rgba(4,14,44,.93)';g.fill();g.strokeStyle=LB;g.lineWidth=3;g.stroke();g.clip();
      const sy=y+((q*1.6)%1)*h;g.fillStyle='rgba(120,210,255,.2)';g.fillRect(CX-w/2,sy-16,w,16);g.fillStyle=LB;g.fillRect(CX-w/2,sy,w,2);
      const nm=p.name.slice(0,Math.ceil(p.name.length*cl(q*3.2)));txt('Check-in thành công',CX,y+18,20,'#7dffd8','center',600);
      const z=fitText(p.name,550,p.unit?42:48,700),j=q<.3?R(5,-5):0;txt(nm,CX+j,y+(p.unit?50:59),z,'#fff','center',700);if(p.unit)txt(p.unit,CX,y+81,20,LB,'center',500,540);g.restore()}
    if(big)bigQR(dt);
  }else{if(T-fin.t0>2&&qPick.length)absorb();finale()}
  g.globalCompositeOperation='lighter';
  if(big&&!fin){fx=[];waves=[]}
  waves=waves.filter(w=>(w.t+=dt)<1);for(const w of waves){if(w.t<0)continue;g.strokeStyle=col(w.c,(1-w.t)**2);g.lineWidth=8*(1-w.t)+1;g.beginPath();g.arc(w.x,w.y,w.r*eo(w.t),0,TAU);g.stroke()}
  if(fx.length>1500)fx.splice(0,fx.length-1500);
  fx=fx.filter(f=>(f.t+=dt)<f.l);for(const f of fx){const d=Math.exp(-dt*2.4);f.a*=d;f.b=f.b*d+60*dt;f.x+=f.a*dt;f.y+=f.b*dt;orb(f.c===P?GP:GB,f.x,f.y,20,1-f.t/f.l)}
  g.globalCompositeOperation='source-over';
}
function absorb(){qPick=qPick.filter(p=>{if(p.on||people.has(p.id)){side[+(p.k==120)].push(p);wait=wait.filter(q=>q!==p);p.on=true;return false}return true});  qIn=qIn.filter(p=>!p.k);}
function end(){
  if(fin)return;
  dots=dots||mkDots();absorb();targets();for(const a of side)for(const p of a){p.fly=null;if(p.w<11){p.x=p.tx;p.y=p.ty;p.w=p.tw;p.h=p.th}p.fx=p.x;p.fy=p.y}
  if(spot){if(!spot.p.k)wait.push(spot.p);spot.p.on=true;spot=null}
  fin={t0:T};fx=[];sEnd();
}
/* ---------- điều khiển ---------- */
const snd=()=>{mute=!mute;try{ac=ac||new(window.AudioContext||webkitAudioContext)();ac.resume()}catch(e){}sIn()};
/* ---------- nguồn dữ liệu ---------- */
const DEMO=new URLSearchParams(location.search).has('demo');
total=CFG.total;try{big=localStorage.getItem('led-big')!=='0'}catch(e){}
const api={end,stop(){if(fin){fin=null;fx=[];waves=[]}},toggleQR(){big=!big;try{localStorage.setItem('led-big',big?'1':'0')}catch(e){}},sound:snd,get big(){return big},get fin(){return !!fin},get mute(){return mute},get info(){return{people:people.size,queue:qIn.length,c100:side[0].length,c120:side[1].length,waiting:wait.length,lost,test}}};
window.LED=api;
if(DEMO){
  /* Bản chạy thử: 60 khách giả lập, không cần Firebase */
  test=true;let tm=[];
  api.demo=()=>{tm.forEach(clearTimeout);tm=[];reset();first=false;
    const h=['Nguyễn','Trần','Lê','Phạm','Hoàng','Vũ','Đặng','Bùi','Đỗ','Ngô'],d=['Minh','Thu','Quang','Ngọc','Hải','Thanh','Đức','Phương','Tuấn','Khánh'],t=['Anh','Hà','Long','Linh','Nam','Trang','Sơn','Mai','Dũng','Yến','Phúc','Lan'],un=['Hub mẫu A','Hub mẫu B','Hub mẫu C','Khối mẫu D'],rows=[];
    guests=Array.from({length:60},(_,i)=>({name:`${h[i*7%10]} ${d[(i*3+(i/10|0))%10]} ${t[i*5%12]}`,unit:un[i%4]}));
    let at=1500;guests.forEach((q,i)=>{const r={id:'d'+i,name:q.name,unit:q.unit,k:0};
      tm.push(setTimeout(()=>{rows.push(r);sync(rows)},at));tm.push(setTimeout(()=>{r.k=R()<.5?100:120;sync(rows)},at+R(7500,3200)));at+=i<4?1900:R(1150,450)})};
  api.demo();
}else{
  url=CFG.checkinUrl||new URL('./',location.href).href;
  let cached=false,badPing=0,live=false;
  const net=()=>{lost=live&&(cached||badPing>1||!navigator.onLine)};
  addEventListener('online',net);addEventListener('offline',net);
  /* Thăm dò mạng mỗi 5 giây để báo mất kết nối sớm */
  setInterval(async()=>{const c=new AbortController(),k=setTimeout(()=>c.abort(),4000);try{const r=await fetch('ping.txt?'+Date.now(),{cache:'no-store',signal:c.signal});badPing=r.ok?0:badPing+1}catch(e){badPing++}clearTimeout(k);net()},5000);
  /* LED chỉ đọc bảng hubs, không cần đăng nhập và không có quyền sửa */
  (async()=>{try{firebase.initializeApp(await firebaseConfig())}catch(e){live=cached=true;net();return}
    const db=firebase.firestore();if(LOCAL)db.useEmulator('127.0.0.1',8080);
    let off=()=>{},tmr=0;
    const listen=()=>{off();off=db.collection('hubs').onSnapshot({includeMetadataChanges:true},s=>{
        cached=s.metadata.fromCache;net();
        if(cached)return; /* chỉ vẽ dữ liệu đã được máy chủ xác nhận */
        const at=d=>d.t1&&d.t1.toMillis?d.t1.toMillis():0,all=s.docs.map(x=>({id:x.id,...x.data()})).sort((a,b)=>a.n-b.n);
        const last=u=>String(u||'').split('>').pop().trim();for(const h of all)h.unit=last(h.unit);
        guests=all.map(h=>({name:h.name,unit:h.unit}));
        const rows=all.filter(h=>h.checkin).sort((a,b)=>at(a)-at(b));
        test=rows.some(h=>String(h.by).startsWith('test'));live=true;sync(rows);
      },()=>{live=cached=true;net();clearTimeout(tmr);tmr=setTimeout(listen,3000)})};
    listen()})();
}
Promise.race([Promise.all([500,600,700].map(w=>document.fonts.load(`${w} 40px "Chakra Petch"`,'Quyết tâm ẤỨỘ 100%'))),new Promise(r=>setTimeout(r,4000))]).catch(()=>{}).then(()=>{fc.clear();requestAnimationFrame(frame)});
}
