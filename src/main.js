import './style.css';
import { Chess } from 'chess.js';
const game=new Chess();
const board=document.querySelector('#board');
const fen=document.querySelector('#fen');
const status=document.querySelector('#status');
const best=document.querySelector('#best');
const evalBox=document.querySelector('#eval');
const glyph={wk:'♔',wq:'♕',wr:'♖',wb:'♗',wn:'♘',wp:'♙',bk:'♚',bq:'♛',br:'♜',bb:'♝',bn:'♞',bp:'♟'};
let selected=null,flipped=false,worker=null,engineReady=false;
function say(s){status.textContent=s}
function render(){
 board.innerHTML='';
 const files=flipped?'hgfedcba':'abcdefgh';
 const ranks=flipped?'12345678':'87654321';
 const legal=selected?game.moves({square:selected,verbose:true}):[];
 for(let ri=0;ri<8;ri++)for(let fi=0;fi<8;fi++){
  const sq=files[fi]+ranks[ri],piece=game.get(sq),el=document.createElement('button');
  el.className='sq '+((ri+fi)%2?'dark':'light');
  if(sq===selected)el.classList.add('selected');
  if(legal.some(m=>m.to===sq))el.classList.add(piece?'capture':'legal');
  el.setAttribute('aria-label',sq);
  el.textContent=piece?glyph[piece.color+piece.type]:'';
  el.addEventListener('click',()=>tap(sq));
  board.appendChild(el);
 }
 fen.value=game.fen();
}
function tap(sq){
 const p=game.get(sq);
 if(selected){
  try{const move=game.move({from:selected,to:sq,promotion:'q'});if(move){selected=null;render();say('Ход: '+move.san);return}}catch{}
 }
 if(p){selected=sq;render();say('Выбрана '+sq+'. Теперь выбери клетку назначения.')}
 else{selected=null;render()}
}
function initEngine(){
 if(worker)return;
 try{
  worker=new Worker('/engine/stockfish-19-lite-single.js');
  worker.onmessage=e=>{
   const line=String(e.data||'');
   if(line==='uciok'){engineReady=true;worker.postMessage('isready')}
   if(line==='readyok'){say('Stockfish 19 Lite готов к анализу.')}
   const bm=line.match(/bestmove\s+(\S+)/);
   if(bm){best.textContent=bm[1];say('Анализ завершён. Лучший ход: '+bm[1]);}
   const score=line.match(/score cp (-?\d+)/);
   const mate=line.match(/score mate (-?\d+)/);
   if(score)evalBox.textContent='Оценка: '+(Number(score[1])/100).toFixed(2)+' пешки';
   if(mate)evalBox.textContent='Мат через '+mate[1]+' ход(а/ов)';
  };
  worker.onerror=()=>say('Не удалось загрузить Stockfish. Проверьте файлы движка в сборке.');
  worker.postMessage('uci');
 }catch(e){say('Ошибка запуска движка: '+e.message)}
}
document.querySelector('#analyze').addEventListener('click',()=>{
 initEngine();best.textContent='Считаю…';evalBox.textContent='Stockfish анализирует позицию';
 const wait=()=>{if(!worker){say('Движок не запущен');return}worker.postMessage('position fen '+game.fen());worker.postMessage('go depth 12')};
 if(engineReady)wait();else{const poll=setInterval(()=>{if(engineReady){clearInterval(poll);wait()}},150);setTimeout(()=>clearInterval(poll),15000)}
});
document.querySelector('#new').addEventListener('click',()=>{game.reset();selected=null;best.textContent='—';evalBox.textContent='Новая партия';render();say('Начальная позиция загружена.')});
document.querySelector('#flip').addEventListener('click',()=>{flipped=!flipped;render()});
document.querySelector('#undo').addEventListener('click',()=>{game.undo();selected=null;render();say('Последний ход отменён.')});
document.querySelector('#load').addEventListener('click',()=>{try{game.load(fen.value.trim());selected=null;render();say('Позиция FEN загружена.')}catch{say('Ошибка FEN: проверь запись позиции.')}});
render();