import {collect,investigate,markets,source,reference} from './agent.mjs'
import {view,bp,stamp} from './view.mjs'
const main=document.querySelector('main'),small=document.querySelector('aside'),note=document.querySelector('#note')
let sample,raw,a,k=287,busy=false
function paint(){
 main.innerHTML=view(a,k,raw!==sample)
 const p=a.points[k]
 small.innerHTML='<b>PegRelay · USDT in USDC</b><p>'+p.state+' · '+stamp(p.t+300)+' UTC<br>'+p.count+' active pools · '+(p.count>=3?bp(p.mid):'Median withheld')+'</p>'+['sample','live','odd','thin','now','method','audit'].map((key,i)=>'<button data-id="'+key+'">'+['Sample','Poll live','Outlier','Low coverage','Latest','Method','Export'][i]+'</button>').join('')+'<p>Swipe across the report to inspect all columns.<br>Data by <a href="https://www.coingecko.com/en/api">CoinGecko API</a></p>'
}
function load(d){a=investigate(d);raw=d;k=287;paint()}
async function act(id,e){
 if(busy)return
 note.textContent=''
 if(id==='live'){
  busy=true;note.textContent='Checking four pools and two USD quotes…'
  try{
   const d=await collect(),r=investigate(d)
   if(!r.points.some(x=>x.count>0)){note.textContent='Live data unavailable. Previous report retained. Use the Node monitor for a direct poll.';return}
   load(d);note.textContent='Polled at '+new Date(d.at*1000).toISOString()+'. Select Poll live to update again.'
  }finally{busy=false}
  return
 }
 if(id==='sample')return load(sample)
 if(id==='method')return document.querySelector('dialog').showModal()
 if(id==='audit'){
  const payload={selected:a.points[k],previous:a.points[k-1],threshold:a.threshold,sources:[...markets.map(m=>source(m[1])),reference],raw}
  const link=document.createElement('a')
  link.href=URL.createObjectURL(new Blob([JSON.stringify(payload,null,2)],{type:'application/json'}))
  link.download='PegRelay-'+a.points[k].t+'.json';link.click();setTimeout(()=>URL.revokeObjectURL(link.href),2000);return
 }
 if(id==='now')k=287
 if(['odd','thin'].includes(id)){
  const i=a.points.findLastIndex(x=>id==='thin'?x.count<3:x.exceptions.length&&x.state==='QUIET')
  if(i<0){note.textContent='No matching example in this dataset.';return}
  k=i
 }
 if(id==='cursor'){
  if(e.key)k=Math.max(0,Math.min(287,k+(e.key==='ArrowLeft'?-1:1)))
  else{
   const box=main.querySelector('svg').getBoundingClientRect()
   k=Math.max(0,Math.min(287,Math.round(((e.clientX-box.left)*1140/box.width-100)*287/976)))
  }
 }
 paint()
 if(e.key)main.querySelector('[data-id="'+id+'"]')?.focus()
}
function route(e){
 const el=e.target.closest('[data-id]')
 if(!el)return
 const id=el.dataset.id
 if(e.key&&!(id==='cursor'?['ArrowLeft','ArrowRight']:['Enter',' ']).includes(e.key))return
 e.preventDefault();act(id,e)
}
document.addEventListener('click',route)
main.addEventListener('keydown',route)
try{sample=await (await fetch('sample.json')).json();load(sample)}
catch{note.textContent='Could not open the sample. Serve web over HTTP as described in the README.'}
