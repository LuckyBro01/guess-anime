const express=require('express'),http=require('http'),path=require('path');
const app=express(),srv=http.createServer(app),io=new (require('socket.io').Server)(srv);
app.use(express.static(path.join(__dirname,'public')));
const Q=require('./questions.json');
const players=new Map();let host=null,game=null,timer=null;
let S={win:'points',time:30,rounds:8,lives:5,diff:['easy','medium'],modes:['desc'],choice:true,bot:false};
const norm=s=>String(s).toLowerCase().replace(/[^a-zа-я0-9]/g,'');
const shuffle=a=>{a=[...a];for(let i=a.length-1;i>0;i--){const j=Math.random()*(i+1)|0;[a[i],a[j]]=[a[j],a[i]]}return a};
const list=()=>[...players].map(([id,p])=>({id,name:p.name,score:p.score,lives:p.lives,done:p.ans!==null}));
const state=()=>io.emit('state',{host,S,players:list(),playing:!!game,have:[...new Set(Q.map(q=>q.mode))]});
function start(){
  const pool=shuffle(Q.filter(q=>S.modes.includes(q.mode)&&S.diff.includes(q.diff)));
  if(!pool.length)return io.to(host).emit('msg','Нет вопросов для этих режимов и сложностей');
  players.delete('bot');
  if(S.bot)players.set('bot',{name:'🤖 ИИ'});
  for(const p of players.values())Object.assign(p,{score:0,lives:S.lives,ans:null});
  game={pool,n:0,open:false};next();
}
function next(){
  const q=game.pool[game.n%game.pool.length];game.n++;game.q=q;game.open=true;
  for(const p of players.values())p.ans=null;
  const others=shuffle([...new Set(Q.map(x=>x.answer))].filter(a=>a!==q.answer)).slice(0,3);
  game.pub={n:game.n,total:S.win==='points'?Math.min(S.rounds,game.pool.length):null,mode:q.mode,diff:q.diff,text:q.text||'',img:q.img||'',
    options:S.choice?shuffle([q.answer,...others]):null,end:S.time*1000};
  game.until=Date.now()+S.time*1000;
  io.emit('question',game.pub);state();
  timer=setTimeout(reveal,S.time*1000);
  const bot=players.get('bot');
  if(bot&&(S.win==='points'||bot.lives>0)){const g=game.n;setTimeout(()=>{if(game&&game.n===g)answer('bot',Math.random()<.6?q.answer:'?')},S.time*1000*(.3+Math.random()*.4))}
}
function answer(id,text){
  const p=players.get(id);
  if(!game||!game.open||!p||p.ans!==null||(S.win==='lives'&&p.lives<=0))return;
  const q=game.q;
  p.ans=[q.answer,...(q.alt||[])].some(a=>norm(a)===norm(text));
  if(p.ans)p.score+=100+Math.max(0,Math.round((game.until-Date.now())/(S.time*10)));
  state();
  if([...players.values()].every(x=>x.ans!==null||(S.win==='lives'&&x.lives<=0)))reveal();
}
function reveal(){
  if(!game||!game.open)return;game.open=false;clearTimeout(timer);
  if(S.win==='lives')for(const p of players.values())if(!p.ans&&p.lives>0)p.lives--;
  io.emit('reveal',{answer:game.q.answer});state();
  const alive=list().filter(p=>p.lives>0).length;
  const over=S.win==='points'?game.n>=game.pub.total:alive<=(players.size>1?1:0);
  timer=setTimeout(over?finish:next,3500);
}
function finish(){
  const rank=list().sort((a,b)=>S.win==='lives'?b.lives-a.lives||b.score-a.score:b.score-a.score);
  game=null;io.emit('over',rank);players.delete('bot');state();
}
io.on('connection',s=>{
  s.on('join',name=>{
    if(players.has(s.id))return;
    players.set(s.id,{name:String(name).trim().slice(0,16)||'Игрок',score:0,lives:game?0:S.lives,ans:null});
    host=host||s.id;state();
    if(game&&game.open)s.emit('question',{...game.pub,end:game.until-Date.now()});
  });
  s.on('settings',n=>{
    if(s.id!==host||game||!n)return;
    const num=(v,a,b,d)=>Math.min(b,Math.max(a,parseInt(v)||d));
    const some=(v,d)=>Array.isArray(v)&&v.length?v.map(String):d;
    S={win:n.win==='lives'?'lives':'points',time:num(n.time,5,120,30),rounds:num(n.rounds,1,50,8),lives:num(n.lives,1,30,5),
      diff:some(n.diff,S.diff),modes:some(n.modes,S.modes),choice:!!n.choice,bot:!!n.bot};state();
  });
  s.on('play',()=>{if(s.id===host&&!game)start()});
  s.on('answer',t=>answer(s.id,t));
  s.on('disconnect',()=>{
    players.delete(s.id);
    if(host===s.id)host=[...players.keys()].find(k=>k!=='bot')||null;
    if(!host){clearTimeout(timer);game=null;players.clear()}
    state();
  });
});
require('./moments')(Q).then(()=>state());
srv.listen(process.env.PORT||3000,()=>console.log('http://localhost:'+(process.env.PORT||3000)));
