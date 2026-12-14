import {collect,investigate,ticket} from './web/agent.mjs'
import {readFileSync,writeFileSync,appendFileSync,mkdirSync,renameSync} from 'node:fs'
import {setTimeout as sleep} from 'node:timers/promises'
const args=process.argv.slice(2),demo=args.includes('--sample'),loop=args.includes('--watch')
const bp=Number(args.find(a=>a.startsWith('--bp='))?.slice(5)??5)
if(demo&&loop)throw Error('Use --watch only with live data')
let prior=''
do{
 const data=demo?JSON.parse(readFileSync(new URL('./web/sample.json',import.meta.url))):await collect()
 const report=investigate(data,bp),item=ticket(report)
 if(demo)console.log(JSON.stringify(item,null,2))
 else{
  mkdirSync('reports',{recursive:true})
  const key=[bp,item.state,report.points.at(-1).side,...item.investigateVenues].join('|')
  if(!prior){try{prior=readFileSync('reports/state.txt','utf8')}catch(e){if(e.code!=='ENOENT')throw e}}
  writeFileSync('reports/next.json',JSON.stringify({data,item}))
  renameSync('reports/next.json','reports/latest.json')
  if(key!==prior){
   appendFileSync('reports/changes.ndjson',JSON.stringify(item)+'\n')
   writeFileSync('reports/state.txt',key)
   console.log(JSON.stringify(item))
   prior=key
  }
  if(!report.points.at(-1).count&&!loop)process.exitCode=2
 }
 if(loop)await sleep(300000-Date.now()%300000+45000)
}while(loop)
