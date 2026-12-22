// 실행: node uno/test.js
const fs=require('fs'),path=require('path'),assert=require('assert');
const src=fs.readFileSync(path.join(__dirname,'index.html'),'utf8').match(/<script id="engine">([\s\S]*?)<\/script>/)[1];
const E=new Function(src+';return {CARDS,newGame,newPlayer,startRound,act,botMove,playable,viewFor,points}')();
const {CARDS}=E,id=(c,v,n=0)=>CARDS.map((k,i)=>[k,i]).filter(([k])=>k.c===c&&k.v===v)[n][1];
assert.equal(CARDS.length,108);

// 고정된 상황 만들기
function setup(hands,top,color){
  const s=E.newGame();hands.forEach((h,i)=>{const p=E.newPlayer('p'+i,'P'+i);p.hand=h;s.players.push(p)});
  const used=new Set([...hands.flat(),top]);
  s.deck=CARDS.map((_,i)=>i).filter(i=>!used.has(i));s.discard=[top];s.color=color||CARDS[top].c;s.phase='play';return s;
}
const go=(s,p,a)=>E.act(s,'p'+p,{tn:s.tn,...a});
const pad=[id('b','1'),id('b','2'),id('b','3')],pad2=[id('g','1'),id('g','2'),id('g','3')],pad3=[id('y','1'),id('y','2'),id('y','3')];
const R5=id('r','5');
let s;
// 못 내는 카드, 남의 차례
s=setup([[...pad],[...pad2],[...pad3]],R5);
assert(go(s,0,{k:'play',i:pad[0]}));assert(go(s,1,{k:'draw'}));assert.equal(s.players[0].hand.length,3);
// 건너뛰기
s=setup([[id('r','S'),...pad],[...pad2],[...pad3]],R5);assert.equal(go(s,0,{k:'play',i:id('r','S')}),null);assert.equal(s.turn,2);
// 방향 바꾸기: 3명 / 2명
s=setup([[id('r','R'),...pad],[...pad2],[...pad3]],R5);go(s,0,{k:'play',i:id('r','R')});assert.equal(s.turn,2);
s=setup([[id('r','R'),...pad],[...pad2]],R5);go(s,0,{k:'play',i:id('r','R')});assert.equal(s.turn,0);
// +2
s=setup([[id('r','D'),...pad],[...pad2],[...pad3]],R5);go(s,0,{k:'play',i:id('r','D')});assert.equal(s.players[1].hand.length,5);assert.equal(s.turn,2);
// +4: 받기, 도전 성공, 도전 실패
const F=id('w','F');
s=setup([[F,...pad],[...pad2],[...pad3]],R5);assert(go(s,0,{k:'play',i:F}));go(s,0,{k:'play',i:F,c:'g'});assert(go(s,1,{k:'draw'}));go(s,1,{k:'accept'});assert.equal(s.players[1].hand.length,7);assert.equal(s.turn,2);assert.equal(s.color,'g');
s=setup([[F,id('r','7'),...pad],[...pad2],[...pad3]],R5);go(s,0,{k:'play',i:F,c:'g'});go(s,1,{k:'challenge'});assert.equal(s.players[0].hand.length,8);assert.equal(s.turn,1);
s=setup([[F,...pad],[...pad2],[...pad3]],R5);go(s,0,{k:'play',i:F,c:'g'});go(s,1,{k:'challenge'});assert.equal(s.players[1].hand.length,9);assert.equal(s.turn,2);
// 뽑기: 낼 수 있으면 선택, 아니면 넘어감
s=setup([[...pad],[...pad2]],R5);s.deck.push(s.deck.splice(s.deck.indexOf(id('r','9')),1)[0]);go(s,0,{k:'draw'});assert.equal(s.turn,0);assert(go(s,0,{k:'draw'}));go(s,0,{k:'pass'});assert.equal(s.turn,1);
s=setup([[...pad],[...pad2]],R5);s.deck.push(s.deck.splice(s.deck.indexOf(id('b','9')),1)[0]);go(s,0,{k:'draw'});assert.equal(s.turn,1);
// 우노: 안 외치면 잡힘 / 외치면 안전 / 다음 사람이 두면 늦음
const two=()=>setup([[id('r','1'),pad[0]],[id('r','2'),...pad2],[...pad3]],R5);
s=two();go(s,0,{k:'play',i:id('r','1')});assert.equal(go(s,2,{k:'catch'}),null);assert.equal(s.players[0].hand.length,3);
s=two();go(s,0,{k:'uno'});go(s,0,{k:'play',i:id('r','1')});assert(go(s,2,{k:'catch'}));
s=two();go(s,0,{k:'play',i:id('r','1')});go(s,0,{k:'uno'});assert(go(s,2,{k:'catch'}));
s=two();go(s,0,{k:'play',i:id('r','1')});go(s,1,{k:'play',i:id('r','2')});assert(go(s,2,{k:'catch'}));
// 마지막 카드가 +2면 다음 사람이 먹고 점수에 포함
s=setup([[id('r','D')],[id('g','5')],[id('w','W')]],R5);s.deck.push(id('y','9'),id('y','9',1));s.deck=[...new Set(s.deck.reverse())].reverse();
go(s,0,{k:'play',i:id('r','D')});assert.equal(s.phase,'round');assert.equal(s.players[0].score,5+18+50);
// 남의 패는 안 보임
assert(!JSON.stringify(E.viewFor(s,'p0',()=>true).players).includes('hand'));

// 봇끼리 2~10명, 카드가 늘거나 사라지지 않고 끝까지 가는지
let games=0,maxT=0;
for(let n=2;n<=10;n++)for(let g=0;g<150;g++){
  const s=E.newGame();for(let i=0;i<n;i++)s.players.push(E.newPlayer('p'+i,'P'+i,true));
  let rounds=0;
  while(s.phase!=='over'){
    E.startRound(s);let t=0;
    while(s.phase==='play'){
      const p=s.players[s.turn],a=E.botMove(s);
      if(p.hand.length===2&&a.k==='play'&&Math.random()<.5)E.act(s,p.pid,{k:'uno'});
      assert.equal(E.act(s,p.pid,a),null);
      if(s.vul!==null&&Math.random()<.5)E.act(s,s.players[(s.vul+1)%n].pid,{k:'catch'});
      const all=[...s.deck,...s.discard,...s.players.flatMap(p=>p.hand)];
      assert.equal(all.length,108);assert.equal(new Set(all).size,108);
      assert(++t<20000,'안 끝남');
    }
    maxT=Math.max(maxT,t);assert(++rounds<500);
  }
  games++;
}
console.log('통과: 규칙 시험 +',games,'게임 완주, 한 판 최장',maxT,'턴');
