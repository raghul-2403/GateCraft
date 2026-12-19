(() => {
'use strict';
const $ = id => document.getElementById(id);
const types = {
  Input: [0,'M3 12h30M12 5v14'],
  LED: [1,'M2 12h8M26 12h8M10 12a8 8 0 1 0 16 0a8 8 0 1 0-16 0M13 7l10 10M13 17L23 7'],
  AND: [2,'M1 7h7M1 17h7M8 3h10a9 9 0 0 1 0 18H8ZM27 12h8'],
  OR: [2,'M1 7h9M1 17h9M7 3Q14 12 7 21Q23 21 29 12Q23 3 7 3M29 12h6'],
  NOT: [1,'M1 12h7M8 3v18l16-9ZM24 12a3 3 0 1 0 6 0a3 3 0 1 0-6 0M30 12h5'],
  XOR: [2,'M1 7h9M1 17h9M4 3Q11 12 4 21M8 3Q15 12 8 21Q23 21 29 12Q23 3 8 3M29 12h6'],
  Clock: [0,'M1 19h6V5h11v14h11V5h6'],
  NOR: [2,'M1 7h8M1 17h8M6 3Q13 12 6 21Q20 21 24 12Q20 3 6 3M24 12a3 3 0 1 0 6 0a3 3 0 1 0-6 0M30 12h5']
};
const icon = type => '<svg class="symbol" aria-hidden="true" viewBox="0 0 36 24"><path d="'+types[type][1]+'"/></svg>';
const gate = (id,type,x,y,label=type,value=0) => ({id,type,x,y,label,value});
const wire = ([from,to,pin]) => ({from,to,pin});
function preset(latch=false) {
  return {version:1, gates:[
    gate(1,'Input',80,120,latch?'Reset':'A',latch?0:1), gate(2,'Input',80,320,latch?'Set':'B'),
    gate(3,latch?'NOR':'XOR',400,120, latch?'NOR':'XOR',1), gate(4,latch?'NOR':'AND',400,320),
    gate(5,'LED',720,120,latch?'Q':'Sum',1), gate(6,'LED',720,320,latch?'Q bar':'Carry')
  ], wires:[[1,3,0],[latch?4:2,3,1],[latch?3:1,4,0],[2,4,1],[3,5,0],[4,6,0]].map(wire)};
}
function valid(data) {
  if(data?.version!==1 || !Array.isArray(data.gates) || !Array.isArray(data.wires)
    || data.gates.length>90 || data.wires.length>180) return false;
  const ids = new Map(), used = new Set();
  for(const g of data.gates) {
    if(!g || !Number.isSafeInteger(g.id) || g.id<1 || g.id>1e9 || ids.has(g.id)
      || typeof g.type!=='string' || !Object.hasOwn(types,g.type) || ![0,1].includes(g.value)
      || typeof g.label!=='string' || !/^[a-zA-Z0-9 ]{1,12}$/.test(g.label)
      || !fits(g.x,g.y,g.id,data.gates)) return false;
    ids.set(g.id,g);
  }
  return data.wires.every(({from,to,pin})=>{
    const key=to+':'+pin;
    if(!ids.has(from) || ids.get(from).type==='LED' || !ids.has(to) || used.has(key)
      || !Number.isInteger(pin) || pin<0 || pin>=types[ids.get(to).type][0]) return false;
    used.add(key);
    return true;
  });
}
function fits(x,y,id,list) {
  return Number.isInteger(x) && Number.isInteger(y) && x>=20 && x<=1060 && y>=20 && y<=620
    && x%20===0 && y%20===0 && !list.some(g=>g.id!==id && Math.abs(x-g.x)<160 && Math.abs(y-g.y)<100);
}
const key='gatecraft.v1';
let board=preset(), selected=null, pending=null, drag=null, timer=null, ticks=0;
const past=[], future=[], history=new Map();
const get=id=>board.gates.find(g=>g.id===id);
const hint=text=>$('hint').textContent=text;
try {
  const saved=JSON.parse(localStorage.getItem(key));
  if(saved && valid(saved)) board=saved;
  document.documentElement.classList.toggle('light',localStorage.getItem('gc-theme')==='light');
} catch { hint('Could not restore the board.'); }
function save() {
  try { localStorage.setItem(key,JSON.stringify(board)); $('saved').textContent='✓ Saved locally'; }
  catch { $('saved').textContent='Export to save'; }
}
function edit(change,focus=null) {
  past.push(JSON.stringify(board));
  if(past.length>60) past.shift();
  future.length=0;
  change();
  refresh(focus);
}
function refresh(focus) {
  selected=focus;
  pending=drag=null;
  history.clear();
  ticks=0;
  hint('Connect output → input. Click a wire to remove it.');
  render();
  save();
}
function restore(stack,other) {
  if(!stack.length) return;
  other.push(JSON.stringify(board));
  board=JSON.parse(stack.pop());
  refresh(null);
}
$('undo').onclick=()=>restore(past,future);
$('redo').onclick=()=>restore(future,past);
function removeGate() {
  if(!selected) return;
  edit(()=>{
    board.gates=board.gates.filter(g=>g.id!==selected);
    board.wires=board.wires.filter(w=>w.from!==selected && w.to!==selected);
  });
}
$('remove').onclick=removeGate;
function add(type) {
  const id=Math.max(0,...board.gates.map(g=>g.id))+1;
  if(id>1e9) return hint('ID limit reached.');
  for(let y=20;y<=620;y+=100) for(let x=20;x<=1060;x+=160) {
    if(!fits(x,y,id,board.gates)) continue;
    edit(()=>board.gates.push(gate(id,type,x,y)),id);
    $('g'+id).focus();
    return;
  }
  hint('No free slot. Move or delete a component.');
}
for(const type of Object.keys(types)) {
  const button=document.createElement('button');
  button.innerHTML=icon(type)+type;
  button.onclick=()=>add(type);
  $('parts').append(button);
}
$('adder').onclick=()=>edit(()=>board=preset());
$('latch').onclick=()=>edit(()=>board=preset(true));
$('blank').onclick=()=>edit(()=>board={version:1,gates:[],wires:[]});

function stepSimulation() {
  // Wire values are derived from the source gate until every next value is ready.
  const inputs=new Map(board.gates.map(g=>[g.id,[0,0]]));
  const previous=new Map(board.gates.map(g=>[g.id,g.value]));
  for(const w of board.wires) inputs.get(w.to)[w.pin]=previous.get(w.from);
  const nextStates=new Map();
  for(const g of board.gates) {
    const [a,b]=inputs.get(g.id);
    const values={Input:g.value,Clock:1-g.value,LED:a,AND:a&b,OR:a|b,XOR:a^b,NOT:1-a,NOR:1-(a|b)};
    nextStates.set(g.id,values[g.type]);
  }
  for(const g of board.gates) g.value=nextStates.get(g.id);
  ticks++;
  signals(true);
  save();
}
function run(on) {
  clearInterval(timer);
  timer=on?setInterval(stepSimulation,1000/parseInt($('speed').value,10)):null;
  $('play').textContent=on?'Ⅱ  Pause':'▶  Play';
}
$('play').onclick=()=>run(!timer);
$('step').onclick=()=>{run(false);stepSimulation();};
$('speed').onchange=()=>run(!!timer);
function signals(advance=false) {
  $('tick').textContent='Tick '+ticks;
  const traces=[];
  for(const g of board.gates) {
    const node=$('g'+g.id);
    const output=node.querySelector('.out');
    if(output) output.classList.toggle('high',!!g.value);
    node.querySelectorAll('.in').forEach(p=>p.classList.remove('high'));
    node.querySelector('.label').textContent=g.label+' · '+g.value;
    const indicator=node.querySelector('.switch,.lamp');
    if(indicator) indicator.classList.toggle('high',!!g.value);
    if(g.type==='Input') indicator.setAttribute('aria-pressed',!!g.value);
    if(['Input','LED','Clock'].includes(g.type)) {
      const samples=history.get(g.id)||[];
      if(advance || !samples.length) samples.push(g.value);
      else samples[samples.length-1]=g.value;
      if(samples.length>32) samples.shift();
      history.set(g.id,samples);
      const path=samples.map((v,i)=>(i?'V':'M'+(32-samples.length)*10+' ')+(v?5:19)+'h10').join('');
      traces.push('<div class="trace">'+g.label+' #'+g.id+'<svg viewBox="0 0 320 24" preserveAspectRatio="none"><path vector-effect="non-scaling-stroke" d="'+path+'"/></svg></div>');
    }
  }
  board.wires.forEach((w,i)=>{
    const high=!!get(w.from).value;
    $('w'+i).classList.toggle('high',high);
    $('g'+w.to).querySelectorAll('.in')[w.pin].classList.toggle('high',high);
  });
  $('waves').innerHTML=traces.join('')||'Add an input, clock or LED to trace its signal.';
}
function pinY(g,pin) { return g.y+(types[g.type][0]===2?20+40*pin:40); }
function route() {
  board.wires.forEach((w,i)=>{
    const a=get(w.from), b=get(w.to);
    const source=$('g'+a.id), target=$('g'+b.id);
    const x=source.offsetLeft+120,y=source.offsetTop+40,u=target.offsetLeft,v=target.offsetTop+pinY(b,w.pin)-b.y;
    const mid=a===b?a.y+(a.y>=40?-20:100):(y+v)/2;
    const d='M'+x+' '+y+(u>x?'C'+(x+90)+' '+y+' '+(u-90)+' '+v+' '+u+' '+v:
      'H'+(x+20)+'V'+mid+'H'+(u-20)+'V'+v+'H'+u);
    $('w'+i).querySelectorAll('path').forEach(path=>path.setAttribute('d',d));
  });
}
function select(id) {
  selected=id;
  $('remove').disabled=!id;
  for(const n of $('nodes').children) n.classList.toggle('selected',n.id==='g'+id);
}
function connect(g,index) {
  if(index===-1) {
    document.querySelector('.pending')?.classList.remove('pending');
    pending=g.id;
    $('g'+g.id).querySelector('.out').classList.add('pending');
    hint('Choose an input pin. Esc cancels.');
  } else if(pending) {
    edit(()=>{
      board.wires=board.wires.filter(w=>w.to!==g.id || w.pin!==index);
      board.wires.push({from:pending,to:g.id,pin:index});
    });
  } else hint('Select an output pin first.');
}
function render() {
  $('undo').disabled=!past.length;
  $('redo').disabled=!future.length;
  $('nodes').replaceChildren();
  $('wires').innerHTML=board.wires.map((w,i)=>'<g id="w'+i+'"><path/><path class="wire" role="button" tabindex="0" aria-label="Remove wire '+w.from+' to '+w.to+' input '+(w.pin+1)+'"/></g>').join('');
  document.querySelectorAll('.wire').forEach((path,i)=>{
    path.onclick=()=>edit(()=>board.wires.splice(i,1));
    path.onkeydown=e=>{if(['Enter',' '].includes(e.key)){e.preventDefault();path.onclick();}};
  });
  for(const g of board.gates) {
    const node=document.createElement('div');
    node.className='node';
    node.id='g'+g.id;
    node.tabIndex=0;
    node.style.left=g.x+'px';
    node.style.top=g.y+'px';
    node.innerHTML=(g.type==='Input'?'<button class="switch" aria-label="Toggle '+g.label+'"></button>':
      g.type==='LED'?'<span class="lamp"></span>':icon(g.type))+'<span class="label"></span>';
    if(g.type==='Input') node.firstChild.onclick=()=>{
      g.value^=1;
      signals();
      save();
    };
    for(let i=g.type==='LED'?0:-1;i<types[g.type][0];i++) {
      const pin=document.createElement('button');
      pin.className='pin '+(i<0?'out':'in');
      pin.style.left=(i<0?111:-9)+'px';
      pin.style.top=(i<0?31:pinY(g,i)-g.y-9)+'px';
      pin.setAttribute('aria-label',g.label+' '+g.id+(i<0?' output':' input '+(i+1)));
      pin.onclick=()=>connect(g,i);
      node.append(pin);
    }
    node.onfocus=()=>select(g.id);
    node.onpointerdown=e=>{
      if(e.button!==0 || e.target.closest('button')) return;
      select(g.id);
      node.setPointerCapture(e.pointerId);
      drag={id:e.pointerId,x:e.clientX,y:e.clientY};
    };
    node.onpointermove=e=>{
      if(drag?.id!==e.pointerId || !node.hasPointerCapture(e.pointerId)) return;
      const x=g.x+20*Math.round((e.clientX-drag.x)/20), y=g.y+20*Math.round((e.clientY-drag.y)/20);
      if(fits(x,y,g.id,board.gates)){
        node.style.left=x+'px';node.style.top=y+'px';route();
      }
    };
    node.onlostpointercapture=e=>{
      if(drag?.id!==e.pointerId) return;
      drag=null;
      const x=node.offsetLeft,y=node.offsetTop;
      if(x!==g.x || y!==g.y) edit(()=>Object.assign(g,{x,y}),g.id);
    };
    node.onkeydown=e=>{
      const delta={ArrowLeft:[-20,0],ArrowRight:[20,0],ArrowUp:[0,-20],ArrowDown:[0,20]}[e.key];
      if(!delta || e.target!==node) return;
      e.preventDefault();
      const x=g.x+delta[0],y=g.y+delta[1];
      if(fits(x,y,g.id,board.gates)){
        edit(()=>Object.assign(g,{x,y}),g.id);
        $('g'+g.id).focus();
      }
    };
    $('nodes').append(node);
  }
  select(selected);
  route();
  signals();
}
$('board').onclick=e=>{if(!e.target.closest('.node,.wire')) cancel();};
function cancel(){
  pending=null;
  document.querySelector('.pending')?.classList.remove('pending');
  select(null);
  hint('Select a component to move or delete it.');
}
document.addEventListener('keydown',e=>{
  if(e.key==='Escape') cancel();
  if(e.key==='Delete') removeGate();
  if((e.ctrlKey||e.metaKey) && ['z','y'].includes(e.key.toLowerCase())){
    e.preventDefault();
    $(e.shiftKey||e.key.toLowerCase()==='y'?'redo':'undo').click();
  }
});
$('theme').onclick=()=>{
  const light=document.documentElement.classList.toggle('light');
  $('theme').textContent=light?'☾':'☼';
  try {localStorage.setItem('gc-theme',light?'light':'dark');} catch {hint('Theme applies for this visit.');}
};
$('open').onclick=()=>$('file').click();
$('file').onchange=async e=>{
  const file=e.target.files[0];
  e.target.value='';
  if(!file) return;
  try {
    if(file.size>250000) throw Error();
    const data=JSON.parse(await file.text());
    if(!valid(data)) throw Error();
    edit(()=>board=data);
    hint('Circuit imported.');
  } catch {hint('Invalid circuit file. Choose a GateCraft JSON export.');}
};
$('save').onclick=()=>{
  const link=document.createElement('a');
  link.href=URL.createObjectURL(new Blob([JSON.stringify(board,null,2)],{type:'application/json'}));
  link.download='gatecraft.json';
  link.click();
  setTimeout(()=>URL.revokeObjectURL(link.href),10000);
};
render();
$('theme').textContent=document.documentElement.classList.contains('light')?'☾':'☼';
run(true);
})();
