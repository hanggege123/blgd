const g=require('./dist/engine'),assert=require('assert');
const c=(r,s=0,deck=0)=>54*deck+(r>14?52+r-15:4*(r-2)+s);
const w=c(2,1),w2=c(2,1,1);
const cases=[
 [[w],'one'],[[w,w2],'two'],[[w,52],undefined],[[w,53,107],undefined],[[w,0,4,5,6],'house'],
 [[c(4),c(5),c(6),c(7),w],'flush'], [[c(14),0,4,8,12],'flush'], [[c(13),c(14),0,5,8],undefined],
 [[8,9,10,11,w,w2],'bomb'], [[8,9,10,11,62,63,64,65,w,w2],'bomb'],
 [[c(14),c(14,1),0,2,w,w2],'plate'],[[0,2,8,9,w,w2],'pairs'],
 [[52,53,106,107],'kings'],[[52,106,9,10,w],'house'], [[8,9,10,11,12],undefined],
];
for(let [cs,k] of cases)assert(k?g.identify(cs,2).some(m=>m.k===k):!g.identify(cs,2).length,cs);
let bust=[0,0,0,0,0],odds=[0,0,0,0,0],runs=0,turns=0,counts=[0,0,0,0,0],n=Number(process.argv[2])||10;
for(let a=0;a<n;a++){
 let s=g.deal(g.newRun(),a%2===0);
 while(true){
   counts[s.stage]++;
   let current=s.stage;
   assert.equal(s.hands.flat().length,new Set(s.hands.flat()).size);
   let z=0;
   while(s.mode!=='result'){
    assert(++z<500);
    if(s.mode==='skill'){
      const type=s.picks.find(x=>['vanish','aid','blast'].includes(x))||s.picks[0];
      assert(g.activate(s,type,s.hands[0].slice(0,type==='vanish'?Math.min(2,s.hands[0].length):1)));
    }else{
      let m=g.ai(s);
      if(m){
        assert(g.identify(m.cs,s.L,s.top).some(x=>x.k===m.k&&x.v===m.v),JSON.stringify({m,L:s.L}));
      }else assert(s.top);
      g.play(s,m);turns++;
    }
   }
   if(s.winner%2===0){odds[s.stage]++;if(s.broken)bust[s.stage]++;if(s.stage===4){runs++;break}}
   if(!s.hp)break;
   assert(g.advance(s,s.picks[0]));
   if(s.mode==='shop'){if(s.relic.length===5)assert(g.trade(s,'sell',2));assert(g.trade(s,'take',s.picks[0]));for(let i=0;i<4;i++)g.trade(s,'level',i);assert(g.trade(s,'leave'));assert.equal(current+1,s.stage)}
 }
}
console.log({n,turns,counts,odds,runs,bust})
const opening=g.deal(g.newRun(),true);
const bomb=g.identify(opening.hands[0].filter(c=>g.rank(c)===9||g.wild(c,2)),2,opening.top)[0];
assert.equal(bomb.k,'bomb');
assert.equal(g.charge(opening,bomb),60);
assert.equal(g.play(opening,bomb).heat,60);
assert.equal(opening.mode,'skill');
assert.equal(opening.energy,0);
for(const k in g.skills){
  let t=structuredClone(opening);
  t.picks=[k];
  assert(g.activate(t,k,t.hands[0].slice(0,k==='vanish'?2:1)));
  assert.equal(t.mode,'play');
}
// Totals, payouts and upgrades must survive a reload without awarding anything twice.
const fresh=()=>g.deal(g.newRun(),true);
const preview=s=>g.identify(s.hands[0].filter(c=>g.rank(c)===9||g.wild(c,2)),2,s.top)[0];
let a=fresh();
let v=g.tally(a,preview(a));
assert.deepStrictEqual([v.chips,v.mul,v.total],[261,80,20880]);
assert(g.reorder(a,0,1));assert.equal(g.tally(a,preview(a)).total,10440);
assert(g.reorder(a,1,0));a.score=18000;
let q=g.play(a,preview(a));
assert.equal(a.mode,'result');assert.equal(a.broken,true);assert.equal(a.coins,12);
assert.equal(q.points,v.total);
assert(g.openStore(a));assert.equal(g.openStore(a),false);
let bought=a.picks[0];assert(g.trade(a,'take',bought));
assert.equal(a.coins,12);assert.equal(g.trade(a,'take',bought),false);
assert(g.trade(a,'level',3));assert.equal(a.coins,9);
assert(g.trade(a,'take',a.picks[1]));assert.equal(a.coins,3);
assert(g.trade(a,'roll'));assert.equal(a.coins,1);
assert.equal(g.trade(a,'roll'),false);
assert(g.trade(a,'sell',2));assert.equal(a.coins,3);
let loaded=g.upgradeSave(JSON.parse(JSON.stringify(a)));
assert.deepStrictEqual(loaded,a);
assert(g.trade(a,'leave'));assert.equal(a.levels[3],2);assert.equal(a.stage,1);
assert.equal(g.trade(a,'leave'),false);
function oldRun(){
 let old=fresh();
 for(let k of ['v2','levels','bestHand','coins','paid','pay','foils','clears','broken'])delete old[k];
 old.relic=['core'];
 return old;
}
let old=g.upgradeSave(oldRun());
assert.equal(old.paid,0);
assert.equal(g.play(old,preview(old)).points,20880);
assert.equal(old.coins,2);
let previous=oldRun();previous.mode='result';previous.winner=2;
let unlocked=g.upgradeSave(previous);
assert.equal(g.upgradeSave(unlocked).coins,4);
assert(g.openStore(unlocked));
assert(g.trade(unlocked,'leave'));
assert.equal(unlocked.coins,7);
console.log('Score, trade, save and legacy cases passed.');
