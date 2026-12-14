export const markets=[
 ['Byreal','23XoPQqGw9WMsLoqTu8HMzJLD6RnXsufbKyWPLJywsCT',false],
 ['Raydium','BZtgQEyS6eXUXicYPHecYQ7PybqodXQMvkjUbP4R8mUU',true],
 ['ZeroFi','FpPP9PDMPSTEwpX1ykS5QEkA5MSrEuWzV55hoWG3pKoN',false],
 ['Meteora','32D4zRxNc1EssbJieVHfPhZM3rH6CzfUPrWUuWxD9prG',true]
]
export const usdt='Es9vMFrzaCERmJfrF4H2FYD4KCoNkY11McCe8BenwNYB',usdc='EPjFWdd5AufqSSqeM2qN1xzybapC8G4wEGGkZwyTDt1v'
export const source=id=>'https://api.geckoterminal.com/api/v2/networks/solana/pools/'+id+'/ohlcv/minute?aggregate=5&limit=289&currency=token&include_empty_intervals=true'
export const reference='https://api.coingecko.com/api/v3/simple/price?ids=usd-coin%2Ctether&vs_currencies=usd&include_last_updated_at=true&precision=full'
export async function collect(get=async url=>{
 const r=await fetch(url,{signal:AbortSignal.timeout(12000)})
 if(!r.ok)throw Error('HTTP '+r.status)
 return r.json()
}){
 const calls=await Promise.allSettled([...markets.map(m=>source(m[1])),reference].map(url=>get(url)))
 return {at:Math.floor(Date.now()/1000),feeds:calls.map(r=>r.status==='fulfilled'?r.value:null)}
}
const median=a=>{
 if(!a.length)return null
 const b=a.slice().sort((x,y)=>x-y)
 return (b[Math.floor(b.length/2)]+b[Math.floor((b.length-1)/2)])/2
}
function read(feed,reverse){
 if(!feed)return 'Unavailable'
 if(feed.meta?.base?.address!==(reverse?usdc:usdt)||feed.meta?.quote?.address!==(reverse?usdt:usdc))return 'Wrong mint'
 const rows=feed.data?.attributes?.ohlcv_list
 if(!Array.isArray(rows))return 'Invalid feed'
 const quotes=new Map()
 for(const r of rows){
  if(!Array.isArray(r)||r.length<6)return 'Invalid candle'
  const [t,o,h,l,c,v]=r
  if(![t,o,h,l,c,v].every(Number.isFinite)||t%300||l<=0||c<l||c>h||v<0||quotes.has(t))return 'Invalid candle'
  quotes.set(t,v>0?{ratio:reverse?1/c:c,close:c,volume:v,bp:((reverse?1/c:c)-1)*10000}:null)
 }
 return quotes
}
export function investigate(data,threshold=5){
 if(!Number.isFinite(threshold)||threshold<1||threshold>100)throw Error('Expected 1–100 basis points')
 const maps=markets.map((m,i)=>read(data.feeds[i],m[2]))
 const last=Math.floor(data.at/300)*300-300
 const points=[],events=[]
 for(let t=last-287*300;t<=last;t+=300){
  const quotes=maps.map(m=>typeof m==='string'?{reason:m}:!m.has(t)?{reason:'Missing'}:m.get(t)??{reason:'No trades'})
  const values=quotes.filter(q=>!q.reason).map(q=>q.bp)
  const mid=median(values),prior=points.at(-1)
  const votes=values.filter(x=>Math.abs(x)>=threshold&&Math.sign(x)===Math.sign(mid)).length
  const side=votes>=3?Math.sign(mid):0
  // Learn venue-specific residuals using only earlier quorate observations.
  quotes.forEach((q,i)=>{
   if(q.reason||values.length<3)return
   q.residual=q.bp-mid
   const history=points.slice(-36).map(p=>p.quotes[i].residual).filter(Number.isFinite)
   if(history.length<12)return
   const center=median(history),mad=median(history.map(x=>Math.abs(x-center)))
   q.band=Math.max(1.5,4*1.4826*mad)
   q.outlier=Math.abs(q.residual-center)>q.band
   q.center=center
  })
  const state=values.length<3?'INSUFFICIENT':side!==0?(prior?.side===side?'CONFIRMED':'WATCH'):'QUIET'
  const row={t,quotes,mid,count:values.length,state,side,votes,exceptions:quotes.flatMap((q,i)=>q.outlier?[markets[i][0]]:[])}
  if(prior&&(prior.state!==state||prior.side!==side||prior.exceptions.join()!=row.exceptions.join()))events.push(row)
  points.push(row)
 }
 const usd=data.feeds[4],pair=[usd?.tether,usd?.['usd-coin']]
 const valid=pair.every(p=>Number.isFinite(p?.usd)&&p.usd>0&&Number.isFinite(p.last_updated_at)&&data.at>=p.last_updated_at&&data.at-p.last_updated_at<=300)
 const benchmark=valid?(pair[0].usd/pair[1].usd-1)*10000:null
 return {points,events,threshold,benchmark,at:data.at}
}
export function ticket(report){
 const x=report.points.at(-1)
 const action={CONFIRMED:'Review shared spread',WATCH:'Wait for another close',INSUFFICIENT:'Check data coverage',QUIET:'Continue monitoring'}[x.state]
 return {closedAt:new Date((x.t+300)*1000).toISOString(),state:x.state,action,investigateVenues:x.exceptions,
  medianBp:x.count>=3?x.mid:null,usdCrossBp:report.benchmark,votes:x.votes,threshold:report.threshold,
  evidence:x.quotes.map((q,i)=>({venue:markets[i][0],source:source(markets[i][1]),...q})),reference}
}
