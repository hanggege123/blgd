'use strict';
const $=id=>document.getElementById(id);
const icon=key=>`<svg class="icon" aria-hidden="true"><use href="#i-${key}"/></svg>`;
const {tags,rank,suit,wild,kinds,relics,skills,label,identify,choices}=GD;
const names=['你','夜影','白霜','赤虎'],colors=['#ffdf55','#ff95cf','#71eeff','#ff9382'];
const pipnames=['黑桃','红桃','梅花','方块'],pips=['♠','♥','♣','♦'];
const pipPaths=['M12 0C10 4 1 8 1 13.5C1 20 8 21.5 11 17L8 24H16L13 17C16 21.5 23 20 23 13.5C23 8 14 4 12 0Z','M12 5C8 -1 0 1 0 8C0 14 7 18 12 23C17 18 24 14 24 8C24 1 16 -1 12 5Z','M8.3 10C5 6.8 6 0 12 0C18 0 19 6.8 15.7 10C21 7.4 25 12 23.4 16.3C22 21 16 21.5 13 17L16 24H8L11 17C8 21.5 2 21 .6 16.3C-1 12 3 7.4 8.3 10Z','M12 0L22 12L12 24L2 12Z'];
function pip(i){return `<svg class="suit" viewBox="0 0 24 24" aria-hidden="true"><path d="${pipPaths[i]}"/></svg>`}
const key='boomGD4';
const read=k=>{try{return JSON.parse(localStorage.getItem(key+k))}catch{return null}};
const store=(k,v)=>{try{localStorage.setItem(key+k,JSON.stringify(v))}catch{}};
let prefs={speed:1,audio:true,music:false,fx:!matchMedia('(prefers-reduced-motion:reduce)').matches,best:0,...read('prefs')};
let s=read('run');
let fresh=!s;
if(!s)s=GD.deal(GD.newRun(),true);else GD.upgradeSave(s);
let picked=[],poss=[],choice=0,sortBy=0,automatic=false,modal='',target='',botTimer=0,hints=[],hintIdx=0,gesture=null,msgTimer=0,clock=0,lastCardKey='',phaseTimer=0;
function save(){
  prefs.best=Math.max(s.score,prefs.best);
  store('prefs',prefs);store('run',s);
}
const phone=()=>matchMedia('((max-width:760px) or (max-aspect-ratio:.94/1)) and (orientation:portrait)').matches || (innerWidth<=760&&innerHeight>600);
const myTurn=()=>!rolling&&s.mode==='play'&&s.turn===0&&!automatic&&!modal;
let ctx,loop=0;
function wake(){
  try{
    if(!ctx)ctx=new (window.AudioContext||window.webkitAudioContext)();
    if(ctx.state==='suspended')ctx.resume().catch(()=>{});
  }catch{}
}
function tone(f,t=.07,type='square',l=.026,delay=0,end=null){
  if(!ctx)return;
  let a=ctx.currentTime+delay,v=ctx.createOscillator(),g=ctx.createGain();
  v.frequency.setValueAtTime(f,a);v.type=type;
  if(end)v.frequency.exponentialRampToValueAtTime(end,a+t);
  g.gain.setValueAtTime(.0001,a);g.gain.exponentialRampToValueAtTime(l,a+.008);
  g.gain.exponentialRampToValueAtTime(.0001,a+t);
  v.connect(g).connect(ctx.destination);v.start(a);v.stop(a+t+.02);
}
function sound(id,n=0){
  if(!prefs.audio||!ctx)return;
  if(id==='touch')tone(480+Math.min(10,n)*55,.055,'square',.02,0,800+n*20);
  if(id==='pick')tone(340,.09,'square',.026,0,650);
  if(id==='skip')tone(280,.12,'triangle',.09,0,110);
  if(id==='bot')tone(375,.1,'triangle',.06,0,190);
  if(id==='turn'){tone(660,.12,'sine',.055);tone(880,.14,'sine',.046,.06)}
  if(id==='play'){
    tone(162,.18,'sine',.18,0,65);
    [1,1.26,1.5].slice(0,Math.min(n+1,3)).forEach((k,i)=>tone((325+36*Math.min(n,7))*k,.15,'square',.036,.056*i));
  }
  if(id==='boom'){
    tone(185,.65,'sine',.36,0,29);tone(86,.35,'sawtooth',.13,.04,26);
    const size=ctx.sampleRate*.39|0,buf=ctx.createBuffer(1,size,ctx.sampleRate),a=buf.getChannelData(0);
    for(let i=0;i<size;i++)a[i]=(Math.random()*2-1)*Math.pow(1-i/size,3)*.36;
    const src=ctx.createBufferSource(),filter=ctx.createBiquadFilter();src.buffer=buf;filter.frequency.value=1600;src.connect(filter).connect(ctx.destination);src.start();
    [330,494,659,988].forEach((f,i)=>tone(f,.15,'square',.04,.12+i*.05));
  }
  let notes={skill:[392,523,659,784,1047],win:[523,659,784,1047,784,1047,1319],lose:[392,370,294,247,196],deal:[262,330,392,523]}[id];
  if(notes)notes.forEach((f,i)=>tone(f,.24,'square',.044,i*.087));
}
function bgm(){
  if(!ctx||!prefs.music||document.hidden)return;
  const i=clock++%64,root=[110,87.31,130.81,98][Math.floor(i/16)];
  if(i%4===0)tone(root/2,.38,'triangle',.065);
  if(i%2===0)tone(root*[2,3,4,3,2,3,5,6][(i%16)/2],.20,'sine',.023);
  if(i%8===4)tone(152,.11,'triangle',.026,0,76);
}
setInterval(bgm,156);
document.addEventListener('pointerdown',wake,{passive:true});
document.addEventListener('keydown',wake,{passive:true});
function toast(msg,time=1450){
  clearTimeout(msgTimer);
  $('toast').textContent=msg;$('toast').className='show';
  msgTimer=setTimeout(()=>$('toast').className='',time);
}
function pop(text,x,y,big=false){
  const b=document.createElement('div');b.className='burst'+(big?' hit':'');
  b.textContent=text;b.style.cssText=`left:${x}%;top:${y}%`;
  $('effects').append(b);setTimeout(()=>b.remove(),1100);
}
function particle(x,y,toX,toY,color,size,t,delay){
  const p=document.createElement('i');p.className='particle';
  p.style.cssText=`left:${x}px;top:${y}px;background:${color};width:${size}px;height:${size}px;box-shadow:0 0 7px ${color}`;
  $('effects').append(p);
  const ani=p.animate([{transform:'translate(0,0)',opacity:1},{transform:`translate(${toX}px,${toY}px) rotate(310deg) scale(.3)`,opacity:.15}],{duration:t,delay,easing:'cubic-bezier(.12,.64,.34,1)',fill:'both'});
  ani.onfinish=()=>p.remove();
}
function spark(big=false,win=false){
  if(!prefs.fx)return;
  const palette=big?['#ff5029','#ff9c25','#fff279','#ffe100','#fff']:['#e882ff','#58ecff','#ffdc68','#fff'];
  const count=win?136:big?78:22;
  for(let i=0;i<count;i++){
    const angle=Math.random()*Math.PI*2,dist=(.1+Math.random()*.28)*Math.min(innerWidth,innerHeight)*(big?1.8:1);
    particle(innerWidth*.5,innerHeight*.39,dist*Math.cos(angle),dist*Math.sin(angle),palette[i%palette.length],3+Math.random()*8,480+Math.random()*550,Math.random()*100);
  }
  if(big){
    const wave=document.createElement('div');wave.className='wave';$('effects').appendChild(wave);
    setTimeout(()=>wave.remove(),690);
    $('app').classList.remove('shake');void $('app').offsetWidth;$('app').classList.add('shake');
    $('effects').animate([{background:'#ffe7714d'},{background:'transparent'}],{duration:290});
  }
}
function animateScore(v){
  let before=Number($('points')?.textContent||0);
  if(!Number.isFinite(before))return;
  const time=performance.now();
  cancelAnimationFrame(loop);
  function tick(){
    const t=Math.min(1,(performance.now()-time)/390);
    if($('points'))$('points').textContent=String(Math.round(before+(v-before)*(1-(1-t)**3))).padStart(6,'0');
    if(t<1)loop=requestAnimationFrame(tick);
  }tick();
}
function card(c,i,table=false,as=null){
  const r=rank(c),j=r>=15,u=suit(c),w=wild(c,s.L),red=j?r===16:u%2;
  const face=`<b class="${r===10?'ten':''}">${j?'JOKER':tags[r]}</b>`;
  let inside=j?icon('hat')+face:face+pip(u);
  const foil=s.foils[c];
  const special=foil?'<i class="shineTag">'+({gold:'+80',prism:'×2',repeat:'↻'})[foil]+'</i>':'';
  let mark=w&&as&&as!==r?tags[as]:w?'配':r===s.L?'级':'';
  return `<div class="card${foil?" f-"+foil:""}${red?' red':''}${j?' joker':''}${w?' wild':''}" data-c="${c}" style="--i:${i}" ${table?'':`role="button" tabindex="0" aria-pressed="false"`} aria-label="${(j?'':pipnames[u])+tags[r]+(w?' 逢人配':'')}">
    <span class="pip">${inside}</span>${j?icon('hat'):pip(u)}${j?'':`<span class="pip reverse">${inside}</span>`}
    ${special}${mark?`<span class="mark ${w?'':'alt'}">${mark}</span>`:''}</div>`;
}
function renderHand(dealing=false){
  const hand=s.hands[0].slice(),qty={};
  hand.forEach(c=>qty[rank(c)]=(qty[rank(c)]||0)+1);
  hand.sort((a,b)=>(sortBy?qty[rank(b)]-qty[rank(a)]:0)||GD.compare(a,b,s.L));
  const n=hand.length,split=phone()&&n>14;
  let cut=Math.ceil(n/2);
  if(split){
    const cuts=GD.range(15).filter(k=>k>=n-14&&rank(hand[k-1])!==rank(hand[k]));
    if(cuts.length)cut=cuts.sort((a,b)=>Math.abs(a-n/2)-Math.abs(b-n/2))[0];
  }
  const rows=split?[hand.slice(0,cut),hand.slice(cut)]:[hand];
  const section=$('hand');
  section.className=dealing?'deal':'';
  section.innerHTML=rows.map((row,j)=>`<div class="row" style="--step:min(calc((100% - var(--cw)) / ${Math.max(1,row.length-1)}),calc(1.045 * var(--cw)))">${row.map((c,i)=>card(c,i+j*rows[0].length)).join('')}</div>`).join('');
  if(dealing)setTimeout(()=>section.classList.remove('deal'),950);
  markSelection();
}
function markSelection(){
  for(const el of $('hand').querySelectorAll('.card')){
    let on=picked.includes(+el.dataset.c);
    el.classList.toggle('selected',on);el.setAttribute('aria-pressed',String(on));
  }
  poss=target?[]:identify(picked,s.L,s.top);
  if(choice>=poss.length)choice=0;
}
const fmt=n=>Number(n).toLocaleString('en-US');
const medal=()=>'<i class="coin" aria-hidden="true"></i>';
const sprite=k=>{
  const i=Object.keys(relics).indexOf(k);
  return `<i class="collect" style="--x:${i%4*100/3}%;--y:${Math.floor(i/4)*100/3}%"></i>`;
};
let currentRec=null,recMemo='',rolling=false,rollTimer,orderSlot=-1;
function goalHUD(){
  const quota=GD.targetScore(s),points=s.score-s.start-(s.mode==='result'||s.mode==='shop'?s.winBonus:0);
  $('goal').innerHTML=`<span class="quest"><b>爆分目标</b><strong>${medal()}${s.coins}</strong></span>
    <span class="gnum"><b>${fmt(points)}</b> / ${fmt(quota)}</span>
    <span class="gbar"><i style="width:${Math.min(100,100*points/quota)}%"></i></span>`;
  $('inventory').innerHTML=`<span class="rack">${GD.range(5).map(i=>{
    const k=s.relic[i];
    return k?`<span class="token" title="${relics[k][0]} · ${relics[k][1]}">${sprite(k)}</span>`:'<span class="token empty">+</span>';
  }).join('')}</span>`;
}
function bestPlay(){
  const id=JSON.stringify([s.round,s.log.length,s.top?.cs,s.hands[0],s.relic,s.coins,s.mult,s.combo]);
  if(id===recMemo)return currentRec;
  recMemo=id;currentRec=null;
  for(const m of choices(s.hands[0],s.L,s.top)){
    // Prefer a marked copy if there are two identical cards in the same suit.
    let cs=m.cs.slice();
    for(let i=0;i<cs.length;i++){
      let old=cs[i];
      if(s.foils[old])continue;
      let better=s.hands[0].find(c=>s.foils[c]&&!cs.includes(c)&&rank(c)===rank(old)&&!wild(c,s.L)&&!wild(old,s.L)&&(m.k!=='flush'||suit(c)===suit(old)));
      if(better!==undefined){
        let copy=cs.slice();copy[i]=better;
        if(identify(copy,s.L,s.top).some(t=>t.k===m.k&&t.v===m.v))cs=copy;
      }
    }
    const plan={...m,cs},score=GD.tally(s,plan);
    if(!currentRec||score.total>currentRec.score.total)currentRec={plan,score};
  }
  return currentRec;
}
function numbers(chips,mul){
  return `<b class="baseNum">${fmt(chips)}</b><i>×</i><b class="multNum">${fmt(mul)}</b>`;
}
function previewHand(){
  if(rolling)return;
  const valid=myTurn()&&poss[choice],a=$('advice');
  let r=valid?GD.tally(s,valid):null;
  const suggest=myTurn()&&!picked.length?bestPlay():null;
  if(suggest)r=suggest.score;
  const hint=suggest?'高分推荐':r?'本手预估':s.lastTally?'上手得分':'计分规则';
  a.classList.toggle('recommend',!!suggest);
  const name=hint==='高分推荐'?icon('bolt'):'';
  if(!r)r=s.lastTally;
  a.classList.toggle('long',r?.total>=1000000);
  a.innerHTML=`<span class="alabel">${name}${hint}</span><span class="nums">${numbers(r?.chips||0,r?.mul||0)}</span><span class="quickTotal">${fmt(r?.total||0)}</span>`;
  a.title=suggest?'点击选中高分牌型':'查看本手计分过程';
  $('inventory').querySelectorAll('.token').forEach((e,j)=>e.classList.toggle('fires',!!valid&&r.steps.some(p=>p.slot===j)));
  $('goal').classList.toggle('near',!!valid&&r.total+s.score-s.start>=GD.targetScore(s));
}
function scoreSheet(r){
  if(!r)return scoreHelp();
  const parts=r.steps.map(p=>`<div class="calcRow"><span>${p.name}</span><strong>${p.message}</strong><span>${p.chips} × ${fmt(p.mul)}</span></div>`).join('');
  return `<div class="bigCalc">${numbers(r.chips,r.mul)}<strong> = ${fmt(r.total)}</strong></div>${parts}<div class="buttons">${button('score','计分规则','blue')}${button('close','知道了','gold')}</div>`;
}
function scoreHelp(){
  return `<h3>头游或爆分，满足一项就能赢</h3><p>你和白霜先出完牌，或你在本关打出 <strong>${fmt(GD.targetScore(s))}</strong> 分，立即过关。每到目标的 1/3、2/3、满额各赚 2 金币。过关再赚 4 金币，爆分额外赚 2 金币。</p>
  <h3>底分 × 倍率</h3><p>按牌型等级起算，再逐张计入牌面。级牌 15 分，王 20 分，A 11 分，花牌 10 分，其他按点数计。炸弹超过 4 张，每多 1 张加 60 底分和 2 倍率。</p>
  <p>每多一次连击加 2 倍率，最多加 20。遗物从左到右触发。点右上角的遗物调整顺序，把加法放到乘法前，尽量让麦克风复制最大的乘数。</p>
  ${Object.entries(GD.editions).map(([key,[name,desc]])=>row(name,desc,'',`<i class="sample f-${key}">${{prism:'×2',repeat:'↻',gold:'+'}[key]}</i>`)).join('')}
  <h3>本次挑战牌型</h3>${GD.families.map((f,i)=>row(f+' · Lv.'+s.levels[i],Object.keys(GD.base).filter(k=>GD.base[k][2]===i).map(k=>{let [x,y]=GD.handBase(s,k);return kinds[k]+' '+x+' × '+y}).join('　'))).join('')}`;
}
function inspect(){
  if(rolling)return;
  if(myTurn()&&!picked.length&&bestPlay()){
    const m=currentRec.plan;select(m.cs.slice(),true,m);sound('pick');return;
  }
  openPanel('sheet');
}
function scoreSequence(event){
  const data=event.tally,steps=data.steps;
  const stage=$('counting'),display=$('math'),detail=$('detail'),final=$('finalPoints');
  stage.hidden=false;stage.className='';$('skipChain').hidden=false;final.textContent='';
  $('app').classList.add('rolling');
  const tokens=[...$('inventory').querySelectorAll('.token')];
  const cards=[...$('trick').querySelectorAll('.card')];
  let stepIndex=0;
  function later(fn,ms){rollTimer=setTimeout(fn,ms/(automatic?Math.max(1.8,prefs.speed):Math.sqrt(prefs.speed)))}
  function tick(){
    if(!rolling)return;
    if(stepIndex>=steps.length){cashOut();return}
    const p=steps[stepIndex++],loud=p.times>1||p.slot>=0||p.name==='回响'||p.name.includes('金箔');
    const item=p.slot>=0?tokens[p.slot]:p.card>=0?cards[p.card]:null;
    display.innerHTML=numbers(p.chips,p.mul);
    $('advice').classList.toggle('long',p.chips*p.mul>=1000000);
    $('advice').innerHTML=`<span class="alabel">计分中</span><span class="nums">${numbers(p.chips,p.mul)}</span><span class="quickTotal">${fmt(p.chips*p.mul)}</span>`;
    detail.innerHTML=`${p.slot>=0?sprite(s.relic[p.slot]):''}<span>${p.name}</span><b class="${p.times>1?'double':''}">${p.message}</b>`;
    if(prefs.fx){
      const el=display.querySelector(p.times>1||p.add?'.multNum':'.baseNum');
      el.animate([{scale:loud?1.36:1.12,filter:'brightness(1.8)'},{scale:1}],{duration:loud?260:115});
      if(item){
        item.animate([{translate:'0 0'},{translate:p.slot>=0?'0 8px':'0 -14px',scale:p.slot>=0?1.22:1.08,filter:'brightness(1.65) drop-shadow(0 0 9px #fff991)'},{translate:'0 0'}],{duration:loud?320:190});
        const pos=item.getBoundingClientRect();
        for(let i=0;i<(loud?15:4);i++)particle(pos.x+pos.width*.5,pos.y+pos.height*.4,(Math.random()-.5)*138,(Math.random()-.62)*148,loud?'#ffe966':'#63e7ff',2+Math.random()*5,250+Math.random()*260,0);
      }
    }
    if(prefs.audio){
      const freq=246.94*Math.pow(2,Math.min(30,stepIndex*1.55)/12);
      tone(freq,.14,loud?'square':'triangle',loud ? .028 : .075);
      if(loud){tone(freq*1.5,.2,'triangle',.085,.042);tone(190,.16,'sine',.105,0,68)}
    }
    later(tick,stepIndex===1?295:loud?310:108);
  }
  function cashOut(){
    if(!rolling)return;
    stage.className='cash';
    const big=data.total>=10000||s.broken;
    const caption=s.broken?'爆分通关！':s.mode==='skill'?'爆气觉醒！':big?'火力全开！':data.hand;
    final.innerHTML=`<small>${caption}</small><b>+${fmt(data.total)}</b>`;
    const gains=[event.payout||data.gold?'金币 +'+(event.payout+data.gold):'',event.extra?'消除 '+event.extra+' 张':'',event.assist?'队友消除 '+event.assist+' 张':''].filter(Boolean);
    detail.textContent=gains.join(' · ')||(s.combo>1?s.combo+' 连击':'');
    animateScore(s.score);goalHUD();
    if(prefs.fx)spark(big,s.broken);
    sound(big?'boom':'play',s.combo);
    if(prefs.audio&&big)[659,880,1319].forEach((x,i)=>tone(x,.31,'triangle',.095,.11+i*.07));
    later(stopSequence,big?900:580);
  }
  tick();
}
function stopSequence(){
  if(!rolling)return;
  clearTimeout(rollTimer);rolling=false;
  $('counting').hidden=true;$('skipChain').hidden=true;
  $('app').classList.remove('rolling');
  renderHUD();controls();schedule(true);
}
function arrangement(){
  return `<p>从左向右依次计分。先点一件遗物，再点另一件交换位置。麦克风只复制左边一件遗物的计分效果。</p>
    <div class="orderLine">${s.relic.map((k,i)=>`<button class="orderKey ${orderSlot===i?'armed':''}" data-order="${i}">${sprite(k)}<span>${i+1}</span></button>`).join('')}</div>
    ${poss[choice]?`<p>选中手牌按此顺序可得 <strong>${fmt(GD.tally(s,poss[choice]).total)}</strong> 分</p>`:''}
    ${s.relic.map((k,i)=>row((i+1)+' · '+relics[k][0],relics[k][1],'',sprite(k))).join('')}
    <div class="buttons">${button('close','完成','gold')}</div>`;
}
function marketplace(){
  const slots=s.relic.length,full=slots>=5;
  const shop=s.picks.map((k,i)=>{
    if(!k)return '<div class="offer sold">已装备</div>';
    const [name,desc]=relics[k];
    return `<button data-buy="${k}" class="offer" ${full||!s.free&&s.coins<6?'disabled':''}>${sprite(k)}<b>${name}</b><span>${desc}</span><em>${full?'请先卖出遗物':s.free?'免费领取':medal()+' 6　购买'}</em></button>`;
  }).join('');
  const ups=GD.families.map((name,i)=>{
    const cost=s.levels[i]+2;
    return `<button class="training" data-level="${i}" ${s.coins<cost?'disabled':''}><b>${name} Lv.${s.levels[i]}</b><span>${medal()}${cost} 升级</span></button>`;
  }).join('');
  return `<div class="shopHead"><span>${s.free?'免费选 1 件，之后每件 6 金币':'可继续购买或升级牌型'}</span><strong>${medal()} ${s.coins}</strong></div>
    <div class="offerList">${shop}</div>
    <div class="shelf"><b>已装备 ${slots}/5</b><span>卖出返还 2 金币</span></div>
    <div class="stock">${s.relic.map((k,i)=>`<button data-sell="${i}" ${slots<2?'disabled':''}>${sprite(k)}<span>${relics[k][0]}</span><b>卖出</b></button>`).join('')}</div>
    <div class="shelf"><b>强化牌型</b><span>每级 +40 底分、+3 倍率</span></div>
    <div class="upList">${ups}</div>
    <div class="shopEnd"><button class="small" data-roll="1" ${s.coins<2?'disabled':''}>刷新 ${medal()}2</button>
    <button class="press gold" data-leave="1">${s.free?'折现 +3 并出发':'进入第 '+(s.stage+2)+' 关'}</button></div>`;
}
function storeAction(b){
  const d=b.dataset;
  if(d.order!==undefined){
    let i=+d.order;
    if(orderSlot<0)orderSlot=i;
    else{GD.reorder(s,orderSlot,i);orderSlot=-1;save();renderHUD()}
    openPanel('inventory');return true;
  }
  for(const [name,action] of Object.entries({buy:'take',sell:'sell',level:'level',roll:'roll',leave:'leave'})){
    if(d[name]===undefined)continue;
    const pos=$('panel').scrollTop;
    if(GD.trade(s,action,name==='buy'?d[name]:+d[name])){
      if(action==='leave'){beginRound();return true}
      sound(action==='sell'?'pick':'skill');save();renderHUD();openPanel('shop');$('panel').scrollTop=pos;
    }
    return true;
  }
  return false;
}


function renderHUD(){
  $('app').classList.toggle('noFX',!prefs.fx);
  const hearts=[0,1,2].map(i=>i<s.hp?icon('hp'):icon('hp').replace('class="icon"','class="icon empty"')).join('');
  $('hearts').innerHTML=hearts;$('hearts').setAttribute('aria-label',s.hp+' 颗心');
  $('route').innerHTML=`<span class="flag">${icon('flag')}第 <strong>${s.stage+1}</strong> 关</span><span class="nodes">${GD.range(5).map(i=>(i?`<i class="${s.stage>=i?'on':''}"></i>`:'')+(i===4?icon('skull').replace('class="icon"','class="icon '+(s.stage===4?'on':'')+'"'):`<b class="node ${i<=s.stage?'on':''}"></b>`)).join('')}</span><span class="mobilehp">${hearts}</span>`;
  if(!$('points'))$('score').innerHTML=icon('cup')+`<span id="points">${String(s.score).padStart(6,'0')}</span>`;
  if(!rolling&&+$('points').textContent!==s.score)animateScore(s.score);
  $('points').classList.toggle('long',s.score>9999999);
  $('level').innerHTML=`<span class="mini">${tags[s.L]}${pip(1)}</span><span>本局级牌</span>`;
  if(!rolling)goalHUD();
  if(!$('fill'))$('power').innerHTML=icon('flame')+'<div class="gauge"><span><b id="powLabel"></b><strong id="heat"></strong></span><div class="track"><div id="fill"></div><div id="preview"></div></div></div>';
  $('app').classList.toggle('hot',s.energy>=75||s.combo>=4);
  $('heat').innerHTML=Math.min(100,s.energy)+'<small> / 100</small>';
  $('fill').style.width=Math.min(100,s.energy)+'%';
  $('speed').innerHTML=icon('fast')+prefs.speed+'x';
  $('audio').innerHTML=icon(prefs.audio?'audio':'mute');
  $('audio').title=prefs.audio?'关闭音效':'开启音效';
  $('audio').setAttribute('aria-pressed',String(prefs.audio));
  $('sky').style.filter=`hue-rotate(${[0,36,-42,63,-84][s.stage]}deg)`;
}
function seat(i){
  const n=s.hands[i].length;
  return `<div class="seat p${i} ${s.turn===i&&s.mode==='play'?'active':''}"><div class="portrait"></div><div class="info"><div class="name">${i===0?'我':names[i]}${i===2?'<em>队友</em>':''}</div><div class="count ${n<=5?'low':''}"><i class="back"></i>${n}</div></div><div class="action">${s.actions[i]}</div></div>`;
}
function renderTable(){
  $('seats').innerHTML=[1,2,3].map(seat).join('');$('self').innerHTML=seat(0);
  const streak=$('streak');
  if(s.combo>=2&&s.mode==='play'){
    if(streak.dataset.n!==String(s.combo)){
      streak.dataset.n=s.combo;streak.innerHTML=icon('flame')+'<b>'+s.combo+'</b> 连击';
      if(prefs.fx)streak.animate([{scale:1.4},{scale:1}],{duration:200});
    }
  }else{streak.innerHTML='';streak.dataset.n=''}
  $('myCount').textContent='手牌 '+s.hands[0].length;
  const el=$('trick'),m=s.top;
  const sign=JSON.stringify([s.owner,m?.cs,m?.k,m?.v,s.round]);
  if(lastCardKey===sign)return;
  lastCardKey=sign;
  if(!m){el.innerHTML=`<div class="free"><div>♠ ♥ ♣ ♦</div>${s.turn===0?'自由出牌':names[s.turn]+'领出'}</div>`;return}
  let n=m.cs.length;
  let cs=m.cs.map((c,i)=>{
    const d=i-(n-1)/2,dy=Math.pow(d,2)*.011;
    return card(c,i,true,m.as[i]).replace('--i:',`--dy:calc(var(--cw) * ${dy});--rot:${d*(n>=7?1.35:2.5)}deg;--i:`);
  }).join('');
  el.style.cssText=`--fromX:${[0,25,0,-25][s.owner]}vw;--fromY:${[22,-3,-13,-3][s.owner]}vh`;
  el.innerHTML=`<div class="caption"><b style="color:${colors[s.owner]}">${names[s.owner]}</b><i></i>${label(m)}</div><div class="trickCards ${n>=6?'many':''}">${cs}</div>`;
  el.classList.remove('arrive');void el.offsetWidth;el.classList.add('arrive');
}
function controls(){
  const a=myTurn(),v=$('status'),m=poss[choice],aim=!!target;
  const user=s.turn===0&&!automatic,busy=!a&&!aim;
  const extra=m&&!busy?GD.charge(s,m):0;
  const full=extra>0&&s.energy+extra>=100&&m.cs.length<s.hands[0].length;
  $('powLabel').textContent=extra?(full?'爆气！':'爆气 +'+extra):s.bonus?'连锁 ×'+s.bonus:s.combo>1?'爆气 ×'+s.combo:'爆气';
  $('preview').style.left=Math.min(100,s.energy)+'%';
  $('preview').style.width=Math.max(0,Math.min(100-s.energy,extra))+'%';
  $('power').classList.toggle('ready',full);
  $('pass').disabled=!aim&&(!s.top||busy);$('hint').disabled=busy;
  $('play').disabled=busy;
  $('play').classList.toggle('glow',aim?!!picked.length:!!m);
  $('pass').textContent=aim?'返回':'不出';
  $('hint').innerHTML=icon('tip')+(aim?'选小牌':'提示');
  $('play').innerHTML=icon('cards')+(aim?'确认':'出牌');
  $('auto').innerHTML=icon('bot')+(automatic?'取消':'托管');$('auto').classList.toggle('on',automatic);
  $('auto').disabled=aim;
  $('sort').classList.toggle('on',!!sortBy);
  v.className='';
  let content='';
  if(aim)content=skills[target][0]+' · '+(target==='wild'?'选 1 张牌变为逢人配':'选 1～2 张牌消除');
  else if(s.mode==='result')content='本局结束';
  else if(s.mode==='skill')content='爆气就绪！';
  else if(automatic)content='自动托管中';
  else if(!user){content=names[s.turn]+' 出牌中…';v.className='cool'}
  else if(picked.length){
    if(m)content=label(m)+(poss.length>1?' · '+m.as.map(n=>tags[n]).join(' '):'');
    else{
      v.className='bad';content=identify(picked,s.L).length?'需要压过上家的牌':'牌型不成立';
    }
    if(m&&poss.length<2&&GD.tally(s,m).total+s.score-s.start>=GD.targetScore(s))content+='<span class="trigger">爆分通关</span>';
    else if(m&&poss.length<2&&full)content+='<span class="trigger">爆气 +'+extra+'</span>';
    if(poss.length>1)content+='<button id="switchType">切换</button>';
    content+='<button id="resetPick">清空</button>';
  }else content=`<span class="turntext"><i></i>${s.top?'你的回合':'你先出牌'}<i></i></span>`;
  v.innerHTML=content;
  previewHand();
  if($('resetPick'))$('resetPick').onclick=()=>select([]);
  if($('switchType'))$('switchType').onclick=()=>{choice=(choice+1)%poss.length;controls()};
}
function render(dealing=false){
  save();renderHUD();renderTable();renderHand(dealing);controls();
}
function select(cards,resetHint=true,match=null){
  picked=cards;choice=0;
  if(resetHint)hintIdx=0;
  markSelection();
  if(match)choice=Math.max(0,poss.findIndex(m=>m.k===match.k&&m.v===match.v));
  controls();
}
function toggleCard(c){
  if(!myTurn()&&!target)return;
  let next=[...picked],i=next.indexOf(c);
  if(i>=0)next.splice(i,1);
  else{if(target&&next.length>=(target==='wild'?1:2))next.shift();next.push(c)}
  select(next);sound('touch',picked.length);
}
$('hand').addEventListener('pointerdown',ev=>{
  if(!myTurn()&&!target||ev.button!==0)return;
  ev.preventDefault();
  const el=ev.target.closest('.card');
  if(!el){select([]);return}
  const c=+el.dataset.c;
  gesture={id:ev.pointerId,row:[...el.parentElement.children],index:[...el.parentElement.children].indexOf(el),before:[...picked],adding:!picked.includes(c)};
  $('hand').setPointerCapture(ev.pointerId);toggleCard(c);
});
$('hand').addEventListener('pointermove',e=>{
  if(!gesture||gesture.id!==e.pointerId||target==='wild')return;
  const {row,index,before,adding}=gesture;
  const to=row.findLastIndex(el=>el.getBoundingClientRect().left<=e.clientX);
  if(to<0||to===gesture.last)return;
  gesture.last=to;
  const cs=row.slice(Math.min(to,index),Math.max(to,index)+1).map(el=>+el.dataset.c);
  let a=before.filter(c=>!cs.includes(c));
  if(adding)a.push(...cs);
  if(target)a=a.slice(0,2);
  select(a);sound('touch',a.length);
});
for(const e of ['pointerup','pointercancel','lostpointercapture'])$('hand').addEventListener(e,()=>gesture=null);
$('hand').addEventListener('contextmenu',e=>{e.preventDefault();if(myTurn()||target)select([])});
$('hand').addEventListener('keydown',e=>{
  if(e.key===' '||e.key==='Enter'){e.preventDefault();e.stopPropagation();toggleCard(+e.target.closest('.card').dataset.c)}
});
window.addEventListener('resize',()=>{gesture=null;renderHand()});

function schedule(afterRoll=false){
  clearTimeout(botTimer);clearTimeout(phaseTimer);
  if(rolling||modal||target||document.hidden)return;
  if(s.mode==='shop'){openPanel('shop');return}
  if(s.mode==='result'||s.mode==='skill'){
    const result=s.mode==='result',wait=afterRoll?180:result?930:780;
    phaseTimer=setTimeout(()=>{
      if(modal||target)return;
      if(result){
        if(s.winner%2===0){sound('win');spark(true,true)}else sound('lose');
        openPanel('result');
      }else{
        sound('skill');openPanel('skill');
      }
    },wait);
    return;
  }
  if(!s.turn&&!automatic)return;
  botTimer=setTimeout(()=>{
    if(modal||target||!s.turn&&!automatic||s.mode!=='play')return;
    move(GD.ai(s));
  },(afterRoll?340:s.top?.b?1480:s.top?.cs.length>3?1030:850)/prefs.speed);
}
function clearInput(){
  hints=[];picked=[];hintIdx=0;choice=0;poss=[];gesture=null;target='';
}
function move(m){
  const who=s.turn;
  const event=GD.play(s,m);
  rolling=!!event.tally;
  clearInput();render();
  if(rolling){
    if(s.mode==='skill'){$('fill').style.width='100%';$('heat').textContent='100 / 100'}
    scoreSequence(event);return;
  }
  if(m){
    if(m.b){
      spark(true);sound('boom');pop(label(m)+'！',50,38,true);
    }else sound('bot');
    if(who%2===1&&s.hands[who].length>0&&s.hands[who].length<=3&&s.hands[who].length+m.cs.length>3){
      toast(names[who]+'只剩 '+s.hands[who].length+' 张牌！');
      if(prefs.audio){tone(740,.22,'triangle',.10);tone(600,.22,'triangle',.10,.14)}
    }
    if(event.extra||event.assist)toast([event.extra?'额外消除 '+event.extra+' 张':'',event.assist?'队友消除 '+event.assist+' 张':''].filter(Boolean).join(' · '));
  }else{
    sound('skip');
    if(event.extra)toast('疾风之羽 · 消掉 1 张牌');
  }
  if(!s.turn&&!automatic&&s.mode==='play'){
    setTimeout(()=>sound('turn'),180);
  }
  schedule();
}
function hint(){
  if(target){
    let low=[...s.hands[0]].sort((a,b)=>GD.value(a,s.L)-GD.value(b,s.L));
    select(low.slice(0,target==='wild'?1:2));return;
  }
  if(!myTurn())return;
  if(!hints.length)hints=choices(s.hands[0],s.L,s.top);
  if(!hints.length){toast('没有能压住的牌，点「不出」跳过');sound('skip');return}
  const next=hints[hintIdx++%hints.length];
  select(next.cs.slice(),false,next);
  sound('pick');
}
function confirm(){
  if(target){
    if(!picked.length)return toast('先选择要使用技能的牌');
    useSkill(target,picked);return;
  }
  if(!myTurn())return;
  if(!picked.length){hint();if(picked.length)toast('已帮你选牌，再点「出牌」确认',1180);return}
  if(!poss.length){sound('skip');toast('这手牌不能出，试试「提示」');return}
  move(poss[choice]);
}
function pass(){
  if(target){clearInput();render();openPanel('skill');return}
  if(!myTurn()||!s.top)return;
  move(null);
}
function useSkill(k,cs=[]){
  if(!GD.activate(s,k,cs))return;
  hidePanel();clearInput();
  sound('skill');spark();pop(skills[k][0],50,32);
  render();schedule();
}
function choose(k){
  if(s.mode!=='skill')return;
  if(k==='vanish'||k==='wild'){
    hidePanel();clearInput();target=k;render();return;
  }
  useSkill(k);
}
function beginRound(){
  automatic=false;hidePanel();clearInput();sortBy=0;
  render(true);sound('deal');schedule();
  toast('第 '+(s.stage+1)+' 关 · '+GD.zones[s.stage]+' · 打 '+tags[s.L],1650);
}
function restart(){s=GD.deal(GD.newRun());beginRound()}
function button(id,t,c='purple'){return `<button data-act="${id}" class="press ${c}">${t}</button>`}
function miniButton(id,t,active=false){return `<button data-act="${id}" class="small ${active?'on':''}">${t}</button>`}
function row(title,desc,button='',symbol=''){
  return `<div class="item">${symbol}<span>${title}${desc?`<p>${desc}</p>`:''}</span>${button}</div>`;
}
const help=()=>`<p>你和上方的<strong>白霜</strong>一队。任意一位队员先出完牌，或你打到本关的<strong>爆分目标</strong>，就赢下本关。输一局扣 1 颗心，保留遗物重试。打通第 5 关即获胜。</p>
<h3>选牌和压牌</h3>
<p>点击或横向滑动选牌。领出可以自由出牌，跟牌要出相同牌型、点数更大的牌，也可用炸弹。连续三家不出，最后出牌的人重新领出。点「提示」可轮换选牌。</p>
<h3>本局打 ${tags[s.L]}</h3>
<p>大王 ＞ 小王 ＞ 级牌 ＞ A 至 2。红桃 ${tags[s.L]} 是逢人配，能替代除王以外的任何牌，单出按级牌算。可组成多种牌型时点「切换」。顺子、三连对和钢板按自然顺序，A 可放在 2 前面。</p>
<h3>常用牌型</h3>
${[['单张 / 对子 / 三张','8 / 88 / 888'],['三带二','777 + 99，比三张'],['顺子','五张连续，如 45678'],['三连对','三组连对，如 445566'],['钢板','两组连三张，如 444555'],['同花顺','五张同花色顺子']].map(([a,b])=>row(a,'',`<strong>${b}</strong>`)).join('')}
<h3>炸弹从大到小</h3>
<p>四张王 ＞ 6 张及以上同点炸弹 ＞ 同花顺 ＞ 5 张炸弹 ＞ 4 张炸弹 ＞ 普通牌型。同张数炸弹比点数。</p>
<h3>爆气与遗物</h3>
<p>每出 1 张牌积攒 6 点爆气。连续出牌增加爆气和得分，不出会中断连击。满 100 点，从三种技能里选一种即时使用。过关后在霓虹商店领取遗物、强化牌型。点击遗物栏可调整触发顺序。</p>
<p>本作采用双副牌闯关规则，每局你至少有一张逢人配。头游即结束，不进贡。关卡详情可点顶部旗帜查看。</p>
<h3>高分推荐</h3><p>点击底部「高分推荐」自动选牌，再点「本手预估」查看每张特效牌与遗物的分数。点击画面可跳过计分动画。推荐只比较当前可选组合的分数，不考虑为后续回合留牌。</p><div class="buttons">${button('score','计分详情','blue')}</div><h3>快捷操作</h3><p>空格提示，回车出牌，P 不出，右键或 Esc 清空选择。理牌可切换按点数或按张数排列。托管会自动出牌，爆气和过关仍由你选择。</p><div class="buttons">${button('log','看牌谱')}${button('close','继续游戏','gold')}</div>`;
function stats(){
  return `<div class="stat"><span>本次得分<b>${fmt(s.score)}</b></span><span>最高连击<b>×${s.peak}</b></span><span>累计炸弹<b>${s.totalBombs}</b></span></div>`;
}
function pickCards(table){
  return `<div class="pickrow">${s.picks.map(k=>`<button class="pick" data-choice="${k}">${icon(table[k][2])}<b>${table[k][0]}</b><span>${table[k][1]}</span></button>`).join('')}</div>`;
}
function showPanel(title,body,lock=false,wide=false,sub=''){
  const panel=$('panel');
  panel.className=wide?'wide':'';
  panel.innerHTML=(lock?'':`<button class="square close" data-act="close" aria-label="关闭">×</button>`)+(sub?`<div class="ribbon">${sub}</div>`:'')+`<h2 id="title">${title}</h2>`+body;
  $('overlay').hidden=false;
  panel.scrollTop=0;
  panel.querySelector('button')?.focus({preventScroll:true});
}
function openPanel(id){
  if(rolling)return;
  if(modal!=='inventory'||id!=='inventory')orderSlot=-1;
  clearTimeout(botTimer);clearTimeout(phaseTimer);gesture=null;modal=id;
  const sw=(k)=>miniButton(k,prefs[k]?'开启':'关闭',prefs[k]);
  switch(id){
    case 'settings':
      showPanel('游戏设置',row('出牌音效','',sw('audio'))+row('街机配乐','',sw('music'))+row('震屏和粒子','',sw('fx'))+row('对手出牌速度','',miniButton('speed',prefs.speed+'x'))+row('操作指南','',miniButton('guide','查看玩法'))+row('出牌记录','',miniButton('log','查看牌谱'))+`<p>进度自动保存在当前浏览器，关闭后可继续。</p><div class="buttons">${button('reset','重新挑战')}${button('close','继续游戏','gold')}</div>`);
      break;
    case 'reset':showPanel('重新挑战？',`<p>本次挑战已到第 ${s.stage+1} 关。重开将清空这局的手牌和遗物，保留最高分。</p><div class="buttons">${button('settings','返回')}${button('new','确认重开','gold')}</div>`);break;
    case 'score':
      showPanel('计分与战绩',stats()+row('最高单手','',fmt(s.bestHand),icon('cup'))+row('爆分通关','',s.clears+' 次')+row('本地最高分','',fmt(prefs.best))+scoreHelp());
      break;
    case 'sheet':showPanel('计分明细',scoreSheet(poss[choice]?GD.tally(s,poss[choice]):s.lastTally));break;
    case 'shop':showPanel('霓虹商店',marketplace(),true,true,'第 '+(s.stage+1)+' 关已通过　·　下一站 '+GD.zones[s.stage+1]);$('panel').classList.add('market');break;
    case 'route':
      showPanel('闯关路线',`<p>你和白霜中有一人最先出完牌，或你达到本关爆分目标，即可过关。剩余 ${s.hp} 颗心。</p>`+GD.zones.map((z,i)=>row((i+1)+' · '+z,'打 '+tags[GD.levels[i]]+' · 目标 '+fmt(GD.goals[i])+'　'+(i?'敌方各提前消掉 '+[0,1,2,3,5][i]+' 张小牌':'标准手牌')+(i===4?'，对手必有逢人配':''),i<s.stage?'已过关':i===s.stage?'<strong>当前</strong>':'',icon(i===4?'skull':'flag'))).join('')+`<div class="buttons">${button('close','继续游戏','gold')}</div>`);break;
    case 'inventory':showPanel('遗物顺序',arrangement());break;
    case 'power':showPanel('爆气技能',`<p>当前爆气 <strong>${s.energy} / 100</strong>。每打出 1 张牌积攒 6 点，连击再加 3～12 点。炸弹和同花顺另加 30 点。蓄满后随机出现 3 个技能，选 1 个使用。</p>`+Object.values(skills).map(v=>row(v[0],v[1],'',icon(v[2]))).join(''));break;
    case 'log':showPanel('出牌记录',s.log.length?' <p>最近的出牌在最上方，最多保留 60 条。</p>'+s.log.map(({i,m,skill,points})=>row(`<b style="color:${colors[i]}">${names[i]}</b>　${skill?skills[skill][0]:m?label(m):'不出'}${points?'　+'+fmt(points):''}`,m?`<span class="history">${m.cs.map((c,j)=>{let u=suit(c),r=rank(c),v=(pips[u]||'')+tags[r]+(wild(c,s.L)&&m.as[j]!==r?'('+tags[m.as[j]]+')':'');return u%2||r===16?'<em>'+v+'</em>':v}).join(' ')}</span>`:'')).join(''):'<p>新一局还没有人出牌。</p>');break;
    case 'guide':showPanel('掼蛋玩法',help());break;
    case 'skill':
      showPanel('爆气觉醒！',`<p>选 1 个技能立即发动，剩余爆气 ${s.energy} 点。</p>`+pickCards(skills),true,true,'✦　能量已满　✦');break;
    case 'result':{
      let won=s.winner%2===0,done=won?s.stage===4:s.hp===0;
      const who=s.broken?'本关爆分目标达成':names[s.winner]+'率先出完手牌';
      const head=won?(done?'登顶霓虹之巅！':s.broken?'爆分通关！':'第 '+(s.stage+1)+' 关胜利！'):(done?'本次挑战结束':'惜败一局');
      let message=who+(won?' · 过关奖励 +'+s.winBonus:' · 失去 1 颗心');
      let extra=done?stats()+`<p>本地最高分　${prefs.best}</p><div class="buttons">${button('new','再来一局','gold')}</div>`:won?stats()+`<p>本关得分 <strong>${fmt(s.score-s.start-s.winBonus)}</strong>　·　通关奖励 <strong>${s.pay} 金币</strong></p><div class="buttons">${button('shopStart','进入霓虹商店','gold')}</div>`:stats()+`<p>剩余 ${s.hp} 颗心，保留遗物与得分。</p><div class="buttons">${button('retry','再战本关','gold')}</div>`;
      showPanel(head,extra,true,true,message);
      break;
    }
  }
}
function hidePanel(){
  modal='';$('overlay').hidden=true;$('panel').innerHTML='';
}
function closePanel(){
  if(modal==='skill'||modal==='result'||modal==='shop')return;
  hidePanel();controls();schedule();
}
function toggle(k){
  prefs[k]=!prefs[k];
  if(prefs[k])sound('pick');
  save();renderHUD();
}
function speed(){
  prefs.speed=prefs.speed===1?2:prefs.speed===2?3:1;
  save();renderHUD();if(!modal)schedule();
}
$('overlay').onclick=e=>{
  if(e.target===$('overlay')){closePanel();return}
  const b=e.target.closest('button');if(!b||b.disabled)return;
  sound('pick');
  if(storeAction(b))return;
  let {act,choice}=b.dataset;
  if(act==='shopStart'&&GD.openStore(s)){save();openPanel('shop');return}
  if(choice){choose(choice);return}
  if(act==='close')closePanel();
  else if(act==='retry'){GD.advance(s);beginRound()}
  else if(act==='new')restart();
  else if(['audio','fx','music','speed'].includes(act)){
    if(act==='speed')speed();else toggle(act);
    openPanel('settings');
  }else openPanel(act);
};
for(let id of ['score','inventory','power','route','guide','log','gear','level']){
  $(id).onclick=()=>{sound('pick');openPanel(({gear:'settings',level:'guide'})[id]||id)};
}
$('advice').onclick=inspect;
$('goal').onclick=()=>openPanel('score');
$('skipChain').onclick=stopSequence;
$('pass').onclick=pass;$('play').onclick=confirm;$('hint').onclick=hint;
$('speed').onclick=()=>{sound('pick');speed();toast('出牌速度 ×'+prefs.speed,850)};
$('audio').onclick=()=>{toggle('audio');toast(prefs.audio?'音效已开启':'音效已关闭',850)};
$('sort').onclick=()=>{sortBy=1-sortBy;renderHand();controls();sound('pick');toast(sortBy?'已按相同点数的张数排列':'已按牌面大小排列',900)};
$('auto').onclick=()=>{
  automatic=!automatic;clearInput();render();schedule();sound('pick');toast(automatic?'已托管 · 点击取消可接管':'已取消托管',1050);
};
document.addEventListener('keydown',e=>{
  if(e.repeat||e.metaKey||e.ctrlKey||e.altKey)return;
  if(rolling){e.preventDefault();if(['Enter','Space','Escape'].includes(e.code))stopSequence();return}
  if(modal){
    if(e.key==='Escape')closePanel();
    if(e.key==='Tab'){
      const bs=[...$('panel').querySelectorAll('button')],i=bs.indexOf(document.activeElement);
      bs[(i+(e.shiftKey?-1:1)+bs.length)%bs.length]?.focus();e.preventDefault();
    }
    return;
  }
  if(e.key==='Escape'){select([]);return}
  if(e.code==='Space'){e.preventDefault();hint()}
  if(e.key==='Enter'){e.preventDefault();confirm()}
  if(e.code==='KeyP')pass();
});
document.addEventListener('visibilitychange',()=>{
  if(document.hidden){if(rolling)stopSequence();clearTimeout(botTimer);clearTimeout(phaseTimer)}
  else schedule();
});
$('sparkles').innerHTML=GD.range(38).map(()=>`<i style="top:${5+Math.random()*55}%;left:${Math.random()*100}%;animation-delay:-${Math.random()*4}s"></i>`).join('');
render(fresh);schedule();

