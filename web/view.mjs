import {markets,source,reference} from './agent.mjs'
const ink='#112f38',sub='#51696e',paper='#f4f5ef',white='#ffffff',teal='#00796d',orange='#bc491e',grid='#d7e1de'
export const bp=n=>n==null?'—':(n>0?'+':'')+n.toFixed(2)+' bp'
export const stamp=t=>new Date(t*1000).toISOString().slice(5,16).replace('T',' ')
const label=(x,y,v,size=15,c=ink,b=false,align='start')=>`<text x="${x}" y="${y}" fill="${c}" font-size="${size}" font-weight="${b?700:400}" text-anchor="${align}">${v}</text>`
const rect=(x,y,w,h,c,r=0)=>`<rect x="${x}" y="${y}" width="${w}" height="${h}" fill="${c}" rx="${r}"/>`
const link=(url,content)=>'<a href="'+url.replaceAll('&','&amp;')+'" target="_blank" rel="noopener">'+content+'</a>'
const button=(x,y,w,key,title,active=false)=>`<g data-id="${key}" role="button" tabindex="0" aria-label="${title}">${rect(x,y,w,36,active?ink:'#e1e9e6',9)}${label(x+w/2,y+23,title,14,active?white:ink,true,'middle')}</g>`
export function view(a,k=287,live=false,phone=false){
 const p=a.points[k],usable=p.count>=3,flag=p.state==='CONFIRMED',tone=flag?orange:teal
 let title=({INSUFFICIENT:'No call · thin coverage',WATCH:'One close · waiting',QUIET:'No shared signal',CONFIRMED:'Shared spread'})[p.state]
 if(p.state==='QUIET'&&p.exceptions.length)title='Venue exception'
 let header=rect(0,0,1140,68,ink)
 for(let i=0;i<4;i++)header+=rect(28+8*i,36-i*5,5,10+5*i,'#65e1c8',2)
 header+=label(72,43,'PegRelay',25,white,true)+label(219,41,'SOLANA    /    USDT IN USDC',13,'#a6cbc6',true)
 header+=label(871,41,(live?'LIVE POLL':'SAVED SAMPLE')+'    ·    '+new Date(a.at*1000).toISOString().slice(0,10),14,white,true,'end')+button(896,16,100,'sample','Sample')+button(1006,16,110,'live','Poll live')
 let summary=rect(0,0,1084,174,white,16)+rect(0,18,6,138,tone,3)
 summary+=label(24,34,'AGENT DECISION     /     '+stamp(p.t+300)+' UTC',13,sub,true)+label(24,81,title,34,tone,true)
 summary+=label(24,117,usable?p.votes+' of '+p.count+' active venues beyond the '+a.threshold+' bp line on the median side.':'Only '+p.count+' active venues. Three are required.',16)
 summary+=label(24,144,flag?'Two consecutive closes agree. Review the pool evidence.':p.exceptions.length?'Review '+p.exceptions.join(', ')+'. Check the adaptive bands below.':usable?'Wait for two consecutive three-venue signals.':'A missing vote stays missing. No stale price is reused.',15,sub)
 const metrics=[['Pool median',usable?bp(p.mid):'Withheld','USDT / USDC'],['USD cross',k===287?bp(a.benchmark):'—',k===287?'CoinGecko at poll':'Latest only'],['Active',p.count+' / 4','5 min buckets']]
 metrics.forEach(([t,v,h],i)=>{let x=585+169*i;summary+=rect(x-18,29,1,116,grid)+label(x,55,t,15,sub)+label(x,98,v,25,ink,true)+label(x,129,h,14,sub)})
 let graph=rect(0,0,1084,254,white,16)+label(22,33,'Distance from parity',20,ink,true)+label(22,58,'Five-minute medians in basis points   ·   gaps indicate too few trades',14,sub)
 graph+=button(636,17,118,'odd','Outlier')+button(763,17,148,'thin','Low coverage')+button(920,17,140,'now','Latest',k===287)
 const vals=a.points.filter(x=>x.count>=3).map(x=>x.mid)
 const low=Math.floor(Math.min(-a.threshold,...vals))-1,high=Math.ceil(Math.max(0,...vals))
 const X=i=>72+976*i/287,Y=v=>83+122*(high-v)/(high-low)
 for(const v of [low,-a.threshold,high])graph+=rect(72,Y(v),976,1,v===-a.threshold?'#ed9964':grid)+label(57,Y(v)+4,v,13,sub,false,'end')
 if(high>a.threshold)graph+=rect(72,Y(a.threshold),976,1,'#ed9964')
 let d='',gapped=true
 a.points.forEach((row,i)=>{
   if(row.count<3){gapped=true;graph+=rect(X(i)-1.7,83,3.5,122,'#ecf0ef');return}
   d+=(gapped?'M':'L')+X(i).toFixed(2)+' '+Y(row.mid).toFixed(2);gapped=false
   if(row.exceptions.length)graph+=rect(X(i)-1.5,210,3,5,orange)
 })
 graph+='<path d="'+d+'" fill="none" stroke="'+teal+'" stroke-width="2.4" stroke-linejoin="round"/>'+rect(X(k)-1,75,2,142,ink)
 if(usable)graph+='<circle cx="'+X(k)+'" cy="'+Y(p.mid)+'" r="6" fill="'+ink+'" stroke="white" stroke-width="2"/>'
 for(const i of [0,57,114,171,228,287])graph+=label(X(i),236,stamp(a.points[i].t+300).slice(-5),13,sub,false,'middle')
 graph+='<g role="slider" aria-label="Five minute close" aria-valuemin="0" aria-valuemax="287" aria-valuenow="'+k+'" tabindex="0" data-id="cursor">'+rect(66,75,990,143,'transparent')+'</g>'
 let table=rect(0,0,1084,268,white,16)+label(22,34,'Venue evidence',20,ink,true)+label(1060,33,'Select a venue for the Solana pool   /   Raw opens the feed',14,sub,false,'end')
 const cols=[22,230,432,600,776,998]
 ;['EXCHANGE','USDC PER USDT','VS PARITY','BAND WIDTH','FINDING','DATA'].forEach((v,i)=>table+=label(cols[i],69,v,12,sub,true))
 p.quotes.forEach((q,i)=>{
  const y=104+43*i,[name,id,inv]=markets[i]
  table+=rect(22,y-24,1038,1,grid)+link('https://www.geckoterminal.com/solana/pools/'+id,label(22,y,name,16,teal,true))
  table+=label(230,y,q.reason?'—':q.ratio.toFixed(7)+(inv?'   (1/x)':''))+label(432,y,bp(q.bp))+label(600,y,bp(q.band))
  table+=label(776,y,q.reason||(q.outlier?'Outlier':!usable?'No quorum':!q.band?'Learning':'Within band'),15,q.outlier?orange:ink,true)+link(source(id),label(998,y,'Raw',15,teal,true))
 })
 const foot=button(28,806,138,'method','How it works')+button(178,806,145,'audit','Export case')+label(349,829,'Orange ticks mark unusual venue prices. A spread alone cannot identify a depeg.',14,sub)+link('https://www.coingecko.com/en/api',label(1112,829,'Data by CoinGecko API',14,teal,true,'end'))
 const group=(x,y,v)=>'<g transform="translate('+x+' '+y+')">'+v+'</g>'
 return '<svg xmlns="http://www.w3.org/2000/svg" font-family="Arial, sans-serif" viewBox="0 0 1140 880">'+rect(0,0,1140,862,paper)+header+group(28,90,summary)+group(28,279,graph)+group(28,548,table)+group(0,20,foot)+'</svg>'
}
