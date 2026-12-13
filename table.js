'use strict';
const $=id=>document.getElementById(id);
const faces=[[5],[1,9],[1,5,9],[1,3,7,9],[1,3,5,7,9],[1,3,4,6,7,9]];
const rotations=[[0,0],[-90,0],[0,90],[0,-90],[90,0],[0,180]];
const rotate=(x,y)=>'rotateX('+x+'deg) rotateY('+y+'deg)';
let dice=[],rolling=false,played=false,round=0;

function randomFace() {
  if (!globalThis.crypto?.getRandomValues) return Math.floor(Math.random()*6)+1;
  const bytes=new Uint8Array(1);
  do { crypto.getRandomValues(bytes); } while (bytes[0]>=252);
  return bytes[0]%6+1;
}
function createDie(i) {
  const button=document.createElement('button'), cube=document.createElement('span');
  button.className='die';
  cube.className='cube';
  faces.forEach((pips,j)=>{
    const face=document.createElement('span');
    face.className='face';
    face.style.transform=rotate(...rotations[j])+' translateZ(calc(var(--d) / 2))';
    for (const p of pips) {
      const dot=document.createElement('i');
      dot.style.gridRow=Math.ceil(p/3);
      dot.style.gridColumn=(p-1)%3+1;
      face.append(dot);
    }
    cube.append(face);
  });
  const die={button,cube,held:false,value:i%6+1};
  cube.style.transform=rotate(...rotations[die.value-1].map(a=>-a));
  button.append(cube);
  button.onclick=()=>{
    if (!played || rolling) return;
    die.held=!die.held;
    controls();
  };
  $('diceBoard').append(button);
  return die;
}
function setup(count) {
  if (rolling) return;
  const n=Math.max(1,Math.min(12,Math.trunc(count)||1));
  $('diceCount').value=n;
  if (dice.length===n) return;
  $('diceBoard').replaceChildren();
  $('diceBoard').classList.toggle('many',n>6);
  dice=Array.from({length:n},(_,i)=>createDie(i));
  played=false;
  $('results').textContent=n+'個のサイコロ';
  controls();
}
function controls() {
  const free=dice.filter(d=>!d.held).length;
  $('less').disabled=rolling || dice.length===1;
  $('more').disabled=rolling || dice.length===12;
  $('diceCount').disabled=rolling;
  $('release').disabled=rolling || free===dice.length;
  $('rollBtn').disabled=rolling || !free;
  $('rollBtn').textContent=rolling?'振っています…':!free?'すべて固定中':free===dice.length?'サイコロを振る':free+'個を振り直す';
  dice.forEach(({button,value,held},i)=>{
    button.disabled=rolling || !played;
    button.setAttribute('aria-label',(i+1)+'個目、'+value+'の目');
    button.setAttribute('aria-pressed',held);
  });
}
async function spin(die,i,quick) {
  const {cube}=die;
  die.value=randomFace();
  const [x,y]=rotations[die.value-1];
  const start=cube.style.transform;
  cube.style.transform=rotate(-x,-y);
  if (quick || !cube.animate) return;
  // The final transform is already set, including if the animation is cancelled.
  const animation=cube.animate([{transform:start},{transform:rotate(720-x,720-y)}],
    {duration:620+35*i,easing:'cubic-bezier(.18,.62,.28,1)'});
  try { await animation.finished; } catch { /* cancelled */ }
}
function record() {
  const total=dice.reduce((s,d)=>s+d.value,0);
  const line=document.createElement('li'), number=document.createElement('small');
  const values=document.createElement('span'), sum=document.createElement('strong');
  number.textContent='#'+(++round);
  for (const die of dice) {
    const item=document.createElement(die.held?'u':'i');
    item.textContent=die.value;
    values.append(item);
  }
  sum.textContent=total;
  line.append(number,values,sum);
  const history=$('history');
  history.prepend(line);
  if (history.children.length>20) history.lastChild.remove();
  history.scrollTop=0;
  $('empty').hidden=true;
  $('clear').disabled=false;
  $('results').replaceChildren('合計 ',sum.cloneNode(true));
  $('results').setAttribute('aria-label','出目 '+dice.map(d=>d.value).join('、')+'。合計 '+total);
}
async function roll() {
  if (rolling || dice.every(d=>d.held)) return;
  rolling=true;
  controls();
  $('results').removeAttribute('aria-label');
  $('results').textContent='…';
  try {
    await Promise.all(dice.map((d,i)=>d.held?null:spin(d,i,$('quick').checked)));
    played=true;
    record();
  } finally {
    rolling=false;
    controls();
  }
}
$('quick').checked=matchMedia('(prefers-reduced-motion: reduce)').matches;
$('less').onclick=()=>setup(dice.length-1);
$('more').onclick=()=>setup(dice.length+1);
$('diceCount').onchange=e=>setup(e.target.valueAsNumber);
$('release').onclick=()=>{ dice.forEach(d=>d.held=false); controls(); };
$('clear').onclick=()=>{
  $('history').replaceChildren();
  $('empty').hidden=false;
  $('clear').disabled=true;
  round=0;
};
$('rollBtn').onclick=roll;
document.addEventListener('keydown',e=>{
  if (e.code!=='Space' || e.isComposing || e.target.closest('input,button,a,select,textarea')) return;
  e.preventDefault();
  if (!e.repeat) roll();
});
$('clear').disabled=true;
setup(3);
