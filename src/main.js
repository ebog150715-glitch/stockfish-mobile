import './style.css';
import { Chess } from 'chess.js';

const game = new Chess();
const board = document.querySelector('#board');
const fen = document.querySelector('#fen');
const status = document.querySelector('#status');
const best = document.querySelector('#best');
const evalBox = document.querySelector('#eval');
const arrow = document.querySelector('#bestArrow');
const glyph = {wk:'♔',wq:'♕',wr:'♖',wb:'♗',wn:'♘',wp:'♙',bk:'♚',bq:'♛',br:'♜',bb:'♝',bn:'♞',bp:'♟'};
const pieceName = {p:'пешка',n:'конь',b:'слон',r:'ладья',q:'ферзь',k:'король'};
let selected = null, flipped = false, worker = null, engineReady = false, lines = [], lastMove = null;

function say(text){ status.textContent = text; }
function clearHint(){ arrow?.setAttribute('d',''); best.textContent='—'; evalBox.textContent='Нажми «Найти лучший ход» для анализа.'; document.querySelector('#explanation').textContent='После анализа здесь появится объяснение идеи хода и возможного продолжения.'; document.querySelector('#variations').innerHTML=''; }
function render(){
 board.innerHTML='';
 const files=flipped?'hgfedcba':'abcdefgh', ranks=flipped?'12345678':'87654321';
 const legal=selected?game.moves({square:selected,verbose:true}):[];
 for(let ri=0;ri<8;ri++) for(let fi=0;fi<8;fi++){
  const sq=files[fi]+ranks[ri], piece=game.get(sq), el=document.createElement('button');
  el.className='sq '+((ri+fi)%2?'dark':'light');
  if(sq===selected)el.classList.add('selected');
  if(lastMove&&(sq===lastMove.from||sq===lastMove.to))el.classList.add('last');
  if(legal.some(m=>m.to===sq))el.classList.add(piece?'capture':'legal');
  el.setAttribute('aria-label',sq);if(piece) el.classList.add(piece.color==='w'?'piece-white':'piece-black');
  el.textContent=piece?glyph[piece.color+piece.type]:'';
  if(fi===0)el.insertAdjacentHTML('beforeend',`<span class="coord rank">${ranks[ri]}</span>`);
  if(ri===7)el.insertAdjacentHTML('beforeend',`<span class="coord file">${files[fi]}</span>`);
  el.addEventListener('click',()=>tap(sq));board.appendChild(el);
 }
 fen.value=game.fen();
 document.querySelector('#turn').textContent=game.turn()==='w'?'Ход белых':'Ход чёрных';
 document.querySelector('#moveNo').textContent='Ход '+game.moveNumber();
 document.querySelector('#history').textContent=game.history().join('  ')||'Пока ходов нет.';
}
function tap(sq){
 const p=game.get(sq);
 if(selected){
  try{const move=game.move({from:selected,to:sq,promotion:'q'});if(move){lastMove={from:move.from,to:move.to};selected=null;clearHint();render();say('Ход '+move.san+' сделан. Нажми «Анализ», чтобы разобрать позицию.');return}}catch{}
 }
 if(p&&p.color===game.turn()){selected=sq;render();say('Выбрана клетка '+sq+'. Выбери клетку назначения.')}
 else{selected=null;render()}
}
function initEngine(){
 if(worker)return;
 try{
  worker=new Worker('./engine/stockfish-19-lite-single.js');
  worker.onmessage=e=>handleEngine(String(e.data||''));
  worker.onerror=()=>say('Не удалось загрузить Stockfish. Проверьте сборку и файлы движка.');
  worker.postMessage('uci');
 }catch(e){say('Ошибка запуска Stockfish: '+e.message)}
}
function handleEngine(line){
 if(line==='uciok'){worker.postMessage('setoption name MultiPV value 3');worker.postMessage('isready');return}
 if(line==='readyok'){engineReady=true;document.querySelector('#engineState').textContent='Stockfish 19 готов';say('Stockfish готов к анализу.');return}
 if(line.startsWith('info')&&line.includes(' pv ')){
  const idx=Number((line.match(/multipv (\d+)/)||[])[1]||1)-1;
  const score=line.match(/score (cp|mate) (-?\d+)/), pv=line.match(/ pv (.+)$/);
  if(pv)lines[idx]={uci:pv[1].trim().split(/\s+/),score:score?(score[1]==='cp'?(Number(score[2])/100).toFixed(2):'мат '+score[2]):'—'};
 }
 if(line.startsWith('bestmove'))showAnalysis();
}
function point(sq){let f='abcdefgh'.indexOf(sq[0]),r=8-Number(sq[1]);if(flipped){f=7-f;r=7-r}return{x:f*100+50,y:r*100+50}}
function drawArrow(from,to){const a=point(from),b=point(to),dx=b.x-a.x,dy=b.y-a.y,len=Math.hypot(dx,dy);arrow.setAttribute('d',`M ${a.x+dx/len*22} ${a.y+dy/len*22} L ${b.x-dx/len*35} ${b.y-dy/len*35}`)}
function explain(move,score){
 const p=game.get(move.from),target=game.get(move.to),reasons=[];
 if(target)reasons.push('забирает '+pieceName[target.type]+' соперника');
 if(['d4','e4','d5','e5','c4','f4','c5','f5'].includes(move.to))reasons.push('усиливает контроль над центром');
 if(['n','b'].includes(p.type))reasons.push('развивает лёгкую фигуру и помогает подключить остальные силы');
 if(['r','q'].includes(p.type))reasons.push('активизирует тяжёлую фигуру и усиливает давление');
 if(p.type==='p')reasons.push('меняет пешечную структуру и может открыть линии для фигур');
 if(!reasons.length)reasons.push('улучшает расположение фигуры и создаёт новые возможности');
 const future=target?'После взятия сопернику нужно будет решать, как компенсировать потерю материала.':'Сопернику придётся учитывать новую угрозу и искать точный ответ.';
 return 'Идея: '+pieceName[p.type]+' с '+move.from+' на '+move.to+' '+reasons.join('; ')+'. К чему может привести: '+future+' Движок оценивает позицию: '+score+'. Это прогноз при точной игре, а не гарантия результата.';
}
function showAnalysis(){
 if(!lines[0]?.uci?.[0])return;
 const u=lines[0].uci[0],from=u.slice(0,2),to=u.slice(2,4);
 const move=game.moves({square:from,verbose:true}).find(m=>m.to===to);
 if(!move)return;
 drawArrow(from,to);best.textContent=move.san;evalBox.textContent='Оценка Stockfish: '+lines[0].score;
 document.querySelector('#explanation').textContent=explain(move,lines[0].score);
 const box=document.querySelector('#variations');box.innerHTML='';
 lines.slice(0,3).forEach((v,i)=>{if(!v?.uci?.[0])return;const u=v.uci[0],f=u.slice(0,2),t=u.slice(2,4),m=game.moves({square:f,verbose:true}).find(x=>x.to===t);if(!m)return;const b=document.createElement('button');b.className='variation';b.innerHTML=`<b>${i+1}. ${m.san}</b> · ${v.score}<div class="muted">${i===0?'Основной вариант':i===1?'Альтернативный план':'Ещё один возможный план'}</div>`;b.onclick=()=>{drawArrow(f,t);document.querySelector('#explanation').textContent=explain(m,v.score)};box.appendChild(b)});
 say('Анализ завершён. Стрелка показывает рекомендуемый ход.');
}
function analyze(){
 initEngine();if(!engineReady){say('Stockfish загружается. Подожди несколько секунд и нажми анализ ещё раз.');return}
 lines=[];best.textContent='Считаю…';evalBox.textContent='Stockfish анализирует позицию…';worker.postMessage('stop');worker.postMessage('position fen '+game.fen());worker.postMessage('go depth 14');
}
document.querySelector('#analyze').addEventListener('click',analyze);
document.querySelector('#new').addEventListener('click',()=>{game.reset();selected=null;lastMove=null;clearHint();render();say('Новая партия.')});
document.querySelector('#flip').addEventListener('click',()=>{flipped=!flipped;render();if(lines[0]?.uci?.[0])drawArrow(lines[0].uci[0].slice(0,2),lines[0].uci[0].slice(2,4))});
document.querySelector('#undo').addEventListener('click',()=>{if(game.undo()){selected=null;lastMove=null;clearHint();render();say('Последний ход отменён.')}});
document.querySelector('#load').addEventListener('click',()=>{try{game.load(fen.value.trim());selected=null;lastMove=null;clearHint();render();say('Позиция FEN загружена.')}catch{say('Ошибка FEN: проверь запись позиции.')}});
render();initEngine();
