"use strict";
const GD = (() => {
  const kinds={one:'单张',two:'对子',three:'三张',house:'三带二',run:'顺子',pairs:'三连对',plate:'钢板',bomb:'炸弹',flush:'同花顺',kings:'天王炸'};
  const tags=['','','2','3','4','5','6','7','8','9','10','J','Q','K','A','小王','大王'];
  const levels=[2,5,8,11,14], zones=['霓虹街口','电玩巷','不夜码头','云端天台','终焉之塔'];
  const range=n=>Array.from({length:n},(_,i)=>i);
  const rand=a=>a[Math.floor(Math.random()*a.length)];
  const shuffle=a=>{for(let i=a.length-1;i>0;i--){const j=Math.floor(Math.random()*(i+1));[a[i],a[j]]=[a[j],a[i]]}return a};
  const rank=c=>c%54<52?2+Math.floor((c%54)/4):15+c%54-52;
  const suit=c=>c%54<52?(c%54)%4:4;
  const power=(r,L)=>r>14?r+1:r===L?15:r;
  const wild=(c,L)=>rank(c)===L&&suit(c)===1;
  const value=(c,L)=>power(rank(c),L);
  const compare=(a,b,L)=>value(b,L)-value(a,L)||Number(wild(b,L))-Number(wild(a,L))||suit(a)-suit(b)||a-b;
  const beats=(m,t)=>!t||m.b>t.b||m.b===t.b&&m.k===t.k&&m.v>t.v;
  const label=m=>m.k==='bomb'?m.cs.length+' 张炸弹':kinds[m.k];
  const same=(a,b)=>a.length===b.length&&a.every(x=>b.includes(x));
  // A card's identity survives sorting and selecting, even with two identical decks.
  function options(hand,L,top=null,exact=false){
    const ws=[],pools=range(17).map(()=>[]), n=hand.length, out=[];
    for(const c of hand)(wild(c,L)?ws:pools[rank(c)]).push(c);
    const want=(k,size)=> n>=size&&(!exact||n===size)&&(!top||top.k===k);
    function add(k,cs,v,b=0,as=[]){
      const m={k,cs,v,b,as};
      if(beats(m,top))out.push(m);
    }
    function pattern(k,needs,v,b=0,s=-1){
      let spent=0,cs=[],as=[];
      for(const [r,count] of needs){
        let group=pools[r];
        if(s!==-1)group=group.filter(c=>suit(c)===s);
        let short=Math.max(0,count-group.length);
        if(short&&(r>14||spent+short>ws.length))return;
        for(let i=0;i<Math.min(group.length,count);i++){
          cs.push(group[i]);as.push(r);
        }
        while(short--){cs.push(ws[spent++]);as.push(r)}
      }
      if(k==='run'){
        const non=cs.filter(c=>!wild(c,L));
        if(non.every(c=>suit(c)===suit(non[0]))){
          let idx=cs.findIndex((c,i)=>!wild(c,L)&&pools[as[i]].some(x=>suit(x)!==suit(c)));
          if(idx<0)return;
          cs[idx]=pools[as[idx]].find(x=>suit(x)!==suit(cs[idx]));
        }
      }
      add(k,cs,v,b,as);
    }
    const one=want('one',1),two=want('two',2),three=want('three',3),house=want('house',5);
    for(let r=2;r<=16;r++){
      const v=power(r,L),qty=pools[r].length;
      if(one&&(qty||r===L&&ws.length))add('one',[pools[r][0]??ws[0]],v,0,[r]);
      if(two&&(qty||r===L))pattern('two',[[r,2]],v);
      if(r>14||(!qty&&r!==L))continue;
      if(three)pattern('three',[[r,3]],v);
      if(house&&qty+ws.length>=3)for(let a=2;a<=16;a++)if(r!==a&&(pools[a].length||a===L))pattern('house',[[r,3],[a,2]],v);
      for(let z=exact?n:4;z>=4&&z<=Math.min(qty+ws.length,10);z++){
        if(!exact||z===n)pattern('bomb',[[r,z]],v,z*2);
        if(exact)break;
      }
    }
    for(const [k,len,mult] of [['run',5,1],['pairs',3,2],['plate',2,3]]){
      const usual=want(k,len*mult),flush=k==='run'&&n>=5&&(!exact||n===5);
      if(!usual&&!flush)continue;
      for(let end=len;end<=14;end++){
        let needs=range(len).map(i=>[end-len+1+i===1?14:end-len+1+i,mult]);
        if(usual)pattern(k,needs,end);
        if(flush)for(let s=0;s<4;s++)pattern('flush',needs,end,11,s);
      }
    }
    if((!exact||n===4)&&pools[15].length+pools[16].length===4)add('kings',pools[15].concat(pools[16]),18,99);
    return out;
  }
  function identify(cs,L,top){
    if(!cs.length)return [];
    return options(cs,L,top,true).filter(m=>same(m.cs,cs)).sort((a,b)=>b.b-a.b||b.v-a.v);
  }
  // Prefer shedding groups without splitting a bomb. Preserve wild cards for the endgame.
  function choices(hand,L,top,urgent=false){
    let list=options(hand,L,top), tally=range(17).map(()=>0);
    for(const c of hand)if(!wild(c,L))tally[rank(c)]++;
    for(const m of list){
      let cost=m.v+(m.b?50+m.b:0)-(!top?m.cs.length*5:0);
      if(m.cs.length===hand.length)cost-=500;
      const used={};
      for(const c of m.cs){
        if(wild(c,L))cost+=m.b?6:10;
        else used[rank(c)]=(used[rank(c)]||0)+1;
      }
      for(const r in used){
        if(used[r]<tally[r])cost+=tally[r]>=4?32:tally[r]===3?4:1.5;
        if(+r>14&&!m.b)cost+=3;
        if(m.k==='house'&&used[r]===2)cost+=power(Number(r),L)*.4;
      }
      if(urgent&&!m.b&&top)cost-=m.v*1.6;
      m.cost=cost;
    }
    return list.sort((a,b)=>a.cost-b.cost);
  }
  function ai(s){
    const {turn:i,hands:h,top:t,owner:o,L}=s, hand=h[i], mate=(i+2)%4;
    const threat=Math.min(h[(i+1)%4].length,h[(i+3)%4].length);
    const list=choices(hand,L,t,threat<=3);
    if(!list.length)return null;
    const a=list[0];
    if(a.cs.length===hand.length)return a;
    if(t&&o===mate){
      if(h[mate].length<6||t.b||t.v>=11||a.b||hand.length>6||threat<4)return null;
      if(a.v>=14||Math.random()<.8)return null;
    }
    if(t&&a.b&&threat>5&&hand.length>8){
      const hold=i===2||s.stage>=2 ? .5 : .68;
      if(Math.random()<hold&&hand.length-a.cs.length>4)return null;
    }
    if(t&&!a.b&&a.cost>=32&&threat>4&&hand.length>6){
      return list.find(m=>m.b&&m.cs.length>=4&&hand.length-m.cs.length<=6)||null;
    }
    if(!t){
      if(h[mate].length<=2){
        const feed=list.find(m=>!m.b&&m.cs.length===h[mate].length&&m.v<12);
        if(feed)return feed;
      }
      if(threat<=2){
        const safe=list.find(m=>m.cs.length>threat&&!m.b);
        if(safe)return safe;
      }
    }
    return a;
  }
  const relics={
    core:['爆裂核心','4 张及以上的牌型，倍率 ×2。非炸弹的 5～6 张牌额外获得 12 爆气。','bolt'],
    ruby:['红心魔术','有逢人配时倍率 ×3。每局多变 1 张逢人配。','ruby'],
    fuse:['连环爆破','炸弹或同花顺倍率 ×4，并消掉 2 张小牌。','bomb'],
    feather:['疾风之羽','单张、对子、三张的底分 +120。夺回牌权时消掉 1 张小牌。','wing'],
    drink:['能量汽水','本手将攒满爆气时倍率 ×3。获得时回 1 心，每局初始爆气 +30。','drink'],
    radio:['默契耳机','每成功出牌 3 次，该手倍率 ×5，队友消掉 2 张小牌。','ear'],
    crown:['黄金王冠','每手倍率 ×2。对子或三张额外获得 12 爆气。','crown'],
    star:['不灭星火','连击每多 1 次倍率 +3。不出保留连击，每手多得 5 爆气。','star'],
    cherry:['双生樱桃','每凑齐两张同点数的牌，倍率 +6。四张相同可触发两次。','cherry'],
    echo:['返场麦克风','紧邻左侧遗物的计分效果再触发一次。可在牌桌调整顺序。','echo'],
    prism:['虹光棱镜','每张特效牌让倍率 ×2。每局多 2 张特效牌。','prism'],
    skull:['绝地反击','出完这手后剩 8 张以内，倍率 ×4。','skull'],
    cat:['招财猫','每持有 1 金币，底分 +12，最多 +240。每局多得 2 金币。','cat'],
    magnet:['磁力引擎','每张黑桃或梅花，倍率 +4。','magnet'],
    disco:['霓虹舞池','顺子、同花顺、三连对、钢板的倍率 ×4。','disco'],
    sun:['烈日当空','每张红桃或方块，底分 +45 且倍率 +2。','sun']
  };
  const families=['短牌','组合','顺子','炸弹'];
  const base={one:[10,1,0],two:[25,2,0],three:[45,3,0],house:[80,5,1],pairs:[100,6,1],plate:[125,7,1],run:[85,5,2],flush:[300,16,2],bomb:[150,8,3],kings:[500,30,3]};
  const editions={gold:['金箔','底分 +80，赚 1 金币'],repeat:['回响','再计一次牌面分，倍率 +4'],prism:['棱彩','倍率 ×2']};
  const goals=[36000,90000,175000,310000,520000];
  function upgradeSave(s){
    // Fields added after the original five-stage campaign. This may run more than once.
    s.paid??=0;s.pay??=0;s.broken??=false;
    if(!Number.isFinite(s.coins))s.coins=s.paid*2+s.pay;
    s.levels??=[1,1,1,1];s.bestHand??=0;s.foils??={};s.clears??=0;
    if(!s.v2){
      if(s.relic.length<5&&!s.relic.includes('echo'))s.relic.push('echo');
      s.v2=true;
      if(s.mode==='result'&&s.winner%2===0){
        s.picks=[];s.pay=4;s.coins+=s.pay;
      }else if(s.hands?.[0]?.length){
        const intro=s.round===1&&s.plays===0&&s.hands[0].length===27&&[9,14,7,3].every(r=>s.hands[0].some(c=>rank(c)===r));
        newFoils(s,intro);
      }
    }
    return s;
  }
  function targetScore(s){return goals[s.stage]}
  function handBase(s,k){
    const [chip,mul,group]=base[k],lv=s.levels[group]-1;
    return [chip+lv*40,mul+lv*3,group];
  }
  function drawOffers(s){
    return shuffle(Object.keys(relics).filter(k=>!s.relic.includes(k))).slice(0,3);
  }
  function newFoils(s,intro){
    const pool=shuffle([...s.hands[0]]);
    const take=f=>pool.splice(pool.findIndex(f),1)[0];
    const marked=intro?[take(c=>rank(c)===9),take(c=>rank(c)===14),take(c=>rank(c)===7),take(c=>rank(c)===3)]:pool.slice(0,s.relic.includes('prism')?6:4);
    s.foils=Object.fromEntries(marked.map((c,i)=>[c,['prism','gold','repeat','gold','repeat','prism'][i]]));
  }
  // Generate the exact same ordered events for preview, the animation, and saved hand history.
  function tally(s,m){
    let [chips,mul,group]=handBase(s,m.k);
    const steps=[],last=s.hands[0].length-m.cs.length;
    let gold=0;
    const step=(name,plus=0,add=0,times=1,card=-1,slot=-1)=>{
      chips+=plus;mul=(mul+add)*times;
      const message=[plus?'+'+plus+' 分':'',add?'+'+add+' 倍':'',times>1?'×'+times:''].filter(Boolean).join('  ');
      steps.push({name,plus,add,times,card,slot,chips,mul,message});
    };
    step(label(m)+' Lv.'+s.levels[group]);
    if(m.k==='bomb'&&m.cs.length>4)step('加长炸弹',(m.cs.length-4)*60,(m.cs.length-4)*2);
    let foils=0,anyWild=false;
    for(let i=0;i<m.cs.length;i++){
      const c=m.cs[i],r=rank(c),foil=s.foils[c];
      if(foil)foils++;
      if(wild(c,s.L))anyWild=true;
      const val=r>=15?20:r===s.L?15:r===14?11:Math.min(10,r);
      step(wild(c,s.L)?'逢人配':tags[r],val,0,1,i);
      if(foil==='gold'){step('金箔 · 金币 +1',80,0,1,i);gold++}
      if(foil==='prism')step('棱彩',0,0,2,i);
      if(foil==='repeat')step('回响',val,4,1,i);
    }
    if(s.combo)step((s.combo+1)+' 连击',0,Math.min(s.combo,10)*2);
    const count={};for(let i=0;i<m.cs.length;i++){
      const r=m.as[i]??rank(m.cs[i]);count[r]=(count[r]||0)+1;
    }
    const pairs=Object.values(count).reduce((a,b)=>a+Math.floor(b/2),0);
    const black=m.cs.filter(c=>suit(c)===0||suit(c)===2).length;
    const red=m.cs.filter(c=>suit(c)===1||suit(c)===3).length;
    for(const [idx,key] of s.relic.entries()){
      let eff=key==='echo'?s.relic[idx-1]:key;
      const hit=(plus,add,x)=>step(relics[key][0],plus,add,x,-1,idx);
      switch(eff){
        case 'core':if(m.cs.length>=4)hit(0,0,2);break;
        case 'ruby':if(anyWild)hit(0,0,3);break;
        case 'fuse':if(m.b)hit(0,0,4);break;
        case 'feather':if(!group)hit(120,0,1);break;
        case 'drink':if(s.energy+charge(s,m)>=100)hit(0,0,3);break;
        case 'radio':if((s.plays+1)%3===0)hit(0,0,5);break;
        case 'crown':hit(0,0,2);break;
        case 'star':if(s.combo)hit(0,3*s.combo,1);break;
        case 'cherry':for(let j=0;j<pairs;j++)hit(0,6,1);break;
        case 'prism':for(let j=0;j<foils;j++)hit(0,0,2);break;
        case 'skull':if(last<=8)hit(0,0,4);break;
        case 'cat':if(s.coins)hit(12*Math.min(20,s.coins),0,1);break;
        case 'magnet':if(black)hit(0,4*black,1);break;
        case 'disco':if(['run','flush','pairs','plate'].includes(m.k))hit(0,0,4);break;
        case 'sun':if(red)hit(red*45,red*2,1);break;
      }
    }
    if(s.mult>1)step('幸运超载',0,0,s.mult);
    return {chips,mul,total:chips*mul,steps,gold,group,hand:label(m),level:s.levels[group]};
  }
  function openStore(s){
    if(s.mode!=='result'||s.winner%2||s.stage===4)return false;
    s.mode='shop';s.free=true;s.picks=drawOffers(s);return true;
  }
  function trade(s,act,item=-1){
    if(s.mode!=='shop')return false;
    if(act==='roll'&&s.coins>=2){
      s.coins-=2;
      s.picks=shuffle(Object.keys(relics).filter(k=>!s.relic.includes(k)&&!s.picks.includes(k))).slice(0,3);
    }else if(act==='sell'&&s.relic[item]&&s.relic.length>1){
      s.relic.splice(item,1);s.coins+=2;
    }else if(act==='take'&&item&&s.picks.includes(item)&&!s.relic.includes(item)&&s.relic.length<5&&(s.free||s.coins>=6)){
      if(!s.free)s.coins-=6;
      s.free=false;s.relic.push(item);s.picks[s.picks.indexOf(item)]=null;
      if(item==='drink')s.hp=Math.min(3,s.hp+1);
    }else if(act==='level'&&s.levels[item]&&s.coins>=s.levels[item]+2){
      s.coins-=s.levels[item]+2;s.levels[item]++;
    }else if(act==='leave'){
      if(s.free)s.coins+=3;
      s.free=false;s.stage++;deal(s);
    }else return false;
    return true;
  }
  function reorder(s,a,b){
    if(!s.relic[a]||!s.relic[b]||a===b)return false;
    [s.relic[a],s.relic[b]]=[s.relic[b],s.relic[a]];return true;
  }
  const skills={
    vanish:['袖中王牌','立即选 1～2 张手牌消除，留住你的强牌。','wing'],
    burn:['绝对压制','对手无法再接这手牌，立即由你领出新牌。','bolt'],
    wild:['红心变奏','将你指定的 1 张牌变成逢人配。','ruby'],
    aid:['双人突袭','队友立即消掉 3 张小牌，你再消掉 1 张。','ear'],
    blast:['爆破连锁','接下来的 2 次出牌，每次额外消掉 1 张小牌。','bomb'],
    lucky:['幸运超载','本局得分倍率再加 1，立即消掉 1 张小牌并回复 35 点爆气。','star']
  };
  const newRun=()=>({stage:0,hp:3,score:0,v2:true,relic:['core','echo'],levels:[1,1,1,1],coins:0,clears:0,bestHand:0,foils:{},tries:0,totalBombs:0,peak:0,round:0});
  function trim(hand,L,n){
    const taken=[];
    while(hand.length&&n-->0){
      const qty={};for(const c of hand)qty[rank(c)]=(qty[rank(c)]||0)+1;
      const price=c=>value(c,L)+2*qty[rank(c)]+(qty[rank(c)]>=4?30:0)+(wild(c,L)?60:0);
      let small=hand.reduce((a,b)=>price(a)<price(b)?a:b);
      taken.push(small);hand.splice(hand.indexOf(small),1);
    }
    return taken;
  }
  function deal(s,intro=false){
    upgradeSave(s);
    s.broken=false;s.lastTally=null;s.paid=0;s.pay=0;
    if(s.relic.includes('cat'))s.coins+=2;
    const L=levels[s.stage], deck=shuffle(range(108)),h=[[],[],[],[]];
    Object.assign(s,{L,hands:h,turn:0,owner:-1,top:null,pass:0,combo:0,energy:40+(s.relic.includes('drink')?30:0),mult:1,bonus:0,plays:0,round:s.round+1,mode:'play',picks:[],start:s.score,actions:['','','',''],log:[],virtual:2});
    let opener;
    function take(i,r,su){
      const k=deck.findIndex(c=>rank(c)===r&&(su===undefined||suit(c)===su));
      if(k<0)throw Error('Invalid deal');
      let c=deck.splice(k,1)[0];h[i].push(c);return c;
    }
    if(intro){
      opener=[take(3,4,2),take(3,5,1),take(3,6,0),take(3,7,3),take(3,8,2)];
      for(let r of [16,15,2,2,14,14,13,13,12,11,11,10,10,9,9,9,9,8,8,7,7,6,5,4,4,3,3]){
        if(r===2)take(0,2,h[0].length===2?1:0);
        else if(r===9)take(0,9,h[0].filter(x=>rank(x)===9).length);
        else take(0,r);
      }
    }else{
      take(0,L,1);
      if(s.stage===4)take(rand([1,3]),L,1);
    }
    for(const hand of h)while(hand.length<27)hand.push(deck.pop());
    if(s.relic.includes('ruby')){trim(h[0],L,1);h[0].push(s.virtual++*54+4*(L-2)+1)}
    for(const i of [1,3])trim(h[i],L,[0,1,2,3,5][s.stage]);
    newFoils(s,intro);
    if(intro){s.turn=3;play(s,identify(opener,L)[0]);}
    return s;
  }
  function charge(s,m){
    const has=k=>s.relic.includes(k);
    const bonus=m.b?30:m.cs.length>=5&&has('core')?12:0;
    return 6*m.cs.length+bonus+Math.min(4,s.combo)*3+(has('star')?5:0)+(has('crown')&&['two','three'].includes(m.k)?12:0);
  }
  function play(s,m){
    const i=s.turn, h=s.hands[i],event={i,m,points:0,heat:0,extra:0,assist:0};
    if(!m){
      if(!s.top)throw Error('Cannot pass on lead');
      s.pass++;
      if(!i&&!s.relic.includes('star'))s.combo=0;
      s.actions[i]='不出';
    }else{
      if(!beats(m,s.top)||!m.cs.every(c=>h.includes(c)))throw Error('Invalid play');
      if(i===0)event.tally=tally(s,m);
      for(const c of m.cs)h.splice(h.indexOf(c),1);
      s.pass=0;s.top=m;s.owner=i;s.actions=['','','',''];
      if(!i){
        const has=k=>s.relic.includes(k);
        event.heat=charge(s,m);
        ++s.plays;
        s.combo++;s.peak=Math.max(s.combo,s.peak);
        if(m.b)s.totalBombs++;
        event.points=event.tally.total;s.lastTally=event.tally;
        s.bestHand=Math.max(s.bestHand,event.points);s.coins+=event.tally.gold;
        s.energy+=event.heat;s.score+=event.points;
        const check=Math.min(3,Math.floor((s.score-s.start)*3/targetScore(s)));
        event.payout=(check-s.paid)*2;s.coins+=event.payout;s.paid=check;
        if(s.score-s.start>=targetScore(s)){s.broken=true;s.clears++}
        let n=(m.b&&has('fuse')?2:0)+(s.bonus?1:0);
        if(s.bonus)s.bonus--;
        event.extra=trim(h,s.L,n).length;
        if(has('radio')&&s.plays%3===0)event.assist=trim(s.hands[2],s.L,2).length;
      }
    }
    s.log.unshift({i,m,points:event.points});s.log.length=Math.min(60,s.log.length);
    if(s.pass===3){
      s.turn=s.owner;s.owner=-1;s.top=null;s.pass=0;s.actions=['','','',''];
      if(s.turn===0&&s.relic.includes('feather'))event.extra+=trim(s.hands[0],s.L,1).length;
    }else s.turn=(i+1)%4;
    finish(s);
    if(s.mode==='play'&&s.energy>=100){
      s.energy-=100;
      s.mode='skill';s.picks=shuffle(Object.keys(skills)).slice(0,3);
    }
    return event;
  }
  function finish(s){
    const winner=s.broken?0:s.hands.findIndex(h=>!h.length);
    if(winner===-1)return;
    s.winner=winner;s.mode='result';
    if(winner%2===0){
      s.winBonus=(s.stage+1)*1000;s.score+=s.winBonus;
      s.pay=4+(s.broken?2:0);s.coins+=s.pay;
      s.picks=[];
    }else{s.hp--;s.tries++;s.winBonus=0}
  }
  function activate(s,key,cs=[]){
    if(s.mode!=='skill'||!s.picks.includes(key))return false;
    const me=s.hands[0];
    if(['vanish','wild'].includes(key)&&(!cs.length||cs.length>(key==='wild'?1:2)||!cs.every(c=>me.includes(c))))return false;
    if(key==='vanish'||key==='wild'){
      for(let c of cs)me.splice(me.indexOf(c),1);
      if(key==='wild'){
        const next=s.virtual++*54+4*(s.L-2)+1;
        me.push(next);if(s.foils[cs[0]])s.foils[next]=s.foils[cs[0]];
      }
    }else if(key==='burn'){
      s.turn=0;s.owner=-1;s.top=null;s.pass=0;s.actions=['','','',''];
      if(s.relic.includes('feather'))trim(me,s.L,1);
    }else if(key==='aid'){
      trim(s.hands[2],s.L,3);trim(me,s.L,1);
    }else if(key==='blast'){s.bonus+=2}
    else if(key==='lucky'){s.mult++;s.energy+=35;trim(me,s.L,1)}
    s.log.unshift({i:0,skill:key});s.mode='play';s.picks=[];finish(s);
    if(s.mode==='play'&&s.energy>=100){s.energy-=100;s.mode='skill';s.picks=shuffle(Object.keys(skills)).slice(0,3)}
    return true;
  }
  function advance(s){
    if(s.mode!=='result'||!s.hp||s.winner%2===0&&s.stage===4)return false;
    if(s.winner%2===0)return openStore(s);
    deal(s);return true;
  }
  return {upgradeSave,openStore,trade,reorder,goals,targetScore,base,families,handBase,editions,tally,kinds,tags,levels,zones,range,rank,suit,wild,compare,label,same,identify,choices,ai,relics,skills,newRun,deal,charge,play,activate,advance,beats,value};
})();
if(typeof module!=='undefined')module.exports=GD;
