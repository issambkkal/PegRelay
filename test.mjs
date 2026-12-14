import assert from 'node:assert/strict'
import test from 'node:test'
import fs from 'node:fs'
import {collect,investigate,ticket,markets,source} from './web/agent.mjs'
import {view} from './web/view.mjs'
const sample=JSON.parse(fs.readFileSync('web/sample.json'))
const run=d=>investigate(d).points.at(-1)
const change=f=>{const x=structuredClone(sample);f(x);return x}
const candle=(d,i,n=0)=>d.feeds[i].data.attributes.ohlcv_list[n]
test('saved report and raw links',()=>{
 const a=investigate(sample)
 assert.equal(a.points.length,288)
 assert.equal(a.points.at(-1).state,'CONFIRMED')
 assert.equal(a.points[274].state,'WATCH')
 assert.equal(a.points[263].state,'INSUFFICIENT')
 assert.deepEqual(a.points[256].exceptions,['Raydium'])
 assert.equal(ticket(a).evidence[1].source,source(markets[1][1]))
 assert.equal(a.points.at(-1).quotes[1].ratio,1/candle(sample,1)[4])
 assert.equal(ticket(a).medianBp.toFixed(2),'-5.91')
 assert.equal(a.benchmark.toFixed(2),'-1.64')
})
test('no lookahead, exclude partial observations',()=>{
 const d=change(d=>d.at-=300)
 assert.deepEqual(run(d),investigate(sample).points.at(-2))
})
test('zero turnover cannot vote or cause a false positive',()=>{
 const r=run(change(d=>{for(const i of [1,2])candle(d,i)[5]=0}))
 assert.equal(r.count,2);assert.equal(r.state,'INSUFFICIENT')
})
test('wrong mint, duplicate and malformed candles are quarantined',()=>{
 const r=run(change(d=>{d.feeds[0].meta.base.address='unknown';d.feeds[1].data.attributes.ohlcv_list.push(candle(d,1));candle(d,2)[4]=NaN}))
 assert.equal(r.count,1)
 assert.equal(r.quotes[0].reason,'Wrong mint')
})
test('a missing prior bucket breaks persistence',()=>{
 const r=run(change(d=>{for(const i of [1,2])candle(d,i,1)[5]=0}))
 assert.equal(r.state,'WATCH')
})
test('stale external reference is withheld and never votes',()=>{
 const a=investigate(change(d=>d.feeds[4].tether.last_updated_at-=3600))
 assert.equal(a.benchmark,null);assert.equal(a.points.at(-1).votes,4)
})
test('direction reversal starts a new watch',()=>{
 const r=run(change(d=>{for(const [i,m] of markets.entries()){const c=candle(d,i);c[2]=1.1;c[3]=.9;c[4]=m[2]?.999:1.001}}))
 assert.equal(r.state,'WATCH');assert.equal(r.side,1)
})
test('network outage yields an explicit no-call',async()=>{
 const a=investigate(await collect(async()=>{throw Error('offline')}))
 assert.equal(ticket(a).medianBp,null);assert.equal(ticket(a).state,'INSUFFICIENT')
 assert.doesNotMatch(view(a),/undefined|NaN|Infinity/)
})
test('every historical report can be rendered',()=>{
 const a=investigate(sample)
 for(let i=0;i<288;i++)assert.doesNotMatch(view(a,i),/NaN|undefined|Infinity/)
})
