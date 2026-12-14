# PegRelay

**When one Solana pool drifts, should the treasury team get an alert?** PegRelay monitors USDT in USDC across four independent venues. It separates local anomalies from persistent agreement and withholds a decision when too few pools trade.

[Explore a captured day](https://pegrelay-solana.speckledcart2.chatgpt.site) · [Watch the walkthrough](https://www.youtube.com/watch?v=ib2sjy5RDJ4) · [Download the raw observations](web/sample.json)

![Shared spread in the December 14 capture](images/shared.png)

## Run the agent

Node 22 or later. No packages, wallet or credentials. The included .env.example documents the keyless configuration.

```sh
node monitor.mjs --sample       # reproducible offline decision
node --test test.mjs           # fixture, outage, timing and rendering tests
node monitor.mjs               # poll live once
node monitor.mjs --watch       # poll every five minutes until Ctrl+C
node monitor.mjs --watch --bp=8 # optional 8 bp threshold
```

Use one monitor process per working directory. The first live decision and subsequent changes in state, direction, policy or exception venues go to stdout and reports/changes.ndjson. The monitor writes each poll's latest inputs and decision to reports/latest.json, even when state is unchanged. State persists across restarts. A one-off live run exits with code 2 when no venue can vote. Watch mode retries on the next cycle. The project starts no background service by itself.

For the dashboard, serve the web folder with `python3 -m http.server 8080 --directory web` and visit http://localhost:8080. It opens on the saved sample. Poll live requests a fresh report, subject to browser policy and API availability. The CLI runs independently of the page and works without browser CORS access.

## Verify the agent in one minute

1. **Latest** shows the captured 05:45 UTC close on 14 December 2026. The median is −5.91 bp, against a near-time USD cross of −1.64 bp. The evidence establishes relative pricing only. Neither asset can be singled out as the cause.
2. **Outlier** jumps to the most recent isolated exception. Raydium is unusual relative to its own recent behavior, yet only two pools vote beyond the common threshold.
3. **Low coverage** finds a bucket with just two active venues. The agent withholds the median and breaks the confirmation streak.
4. **Export case** saves the selected decision, preceding bucket, policy threshold, source URLs and actual feed responses. Raw links are rolling and may change. Select any close on the chart or use the left and right arrow keys.

![A local Raydium exception](images/local.png)
![Withholding a signal when coverage is low](images/thin.png)

## How CoinGecko API is used

Data by [CoinGecko API](https://www.coingecko.com/en/api). Four [GeckoTerminal pool OHLCV](https://docs.coingecko.com/demo/reference/pool-ohlcv-contract-address) feeds supply five-minute candles in quote-token units. The agent requests 289 intervals and evaluates 288 closed buckets, excluding unfinished bars. Each active venue gets one vote. Empty buckets cannot vote even when the feed carries a close forward.

The [CoinGecko USD reference](https://api.coingecko.com/api/v3/simple/price?ids=usd-coin%2Ctether&vs_currencies=usd&include_last_updated_at=true&precision=full) is the USDT/USD price divided by USDC/USD. Both timestamps must be at most 300 seconds old and no later than the poll. This cross is context only. It is never projected onto earlier buckets.

## How Solana is used

Four named Solana pool addresses in web/agent.mjs anchor the analysis. Each feed must return both exact mint addresses in the expected order.

| Pool | Source quote | Conversion |
|---|---|---|
| [Byreal](https://www.geckoterminal.com/solana/pools/23XoPQqGw9WMsLoqTu8HMzJLD6RnXsufbKyWPLJywsCT) | USDT / USDC | close |
| [Raydium](https://www.geckoterminal.com/solana/pools/BZtgQEyS6eXUXicYPHecYQ7PybqodXQMvkjUbP4R8mUU) | USDC / USDT | 1 / close |
| [ZeroFi](https://www.geckoterminal.com/solana/pools/FpPP9PDMPSTEwpX1ykS5QEkA5MSrEuWzV55hoWG3pKoN) | USDT / USDC | close |
| [Meteora](https://www.geckoterminal.com/solana/pools/32D4zRxNc1EssbJieVHfPhZM3rH6CzfUPrWUuWxD9prG) | USDC / USDT | 1 / close |

## Decision logic

The monitor uses an online statistical model and explicit voting rules. It does not call a language model or transact. Basis points equal 10,000 × (USDC per USDT − 1). A watch requires three venues at least five basis points from parity in the same direction. Two consecutive watches on that side confirm the spread. Missing evidence or a reversal breaks the streak.

For a local anomaly, the agent subtracts the median from each venue's reading. It learns that venue's usual residual from the previous 36 buckets with at least 12 usable observations. The alert radius is the larger of 1.5 basis points and four times 1.4826 times the median absolute deviation. Only earlier data informs this baseline. It can flag a venue even during a shared spread.

**Limits.** Closes may be asynchronous within one bucket. Positive turnover does not imply depth. All four feeds share a data provider and can suffer correlated failures. Thresholds illustrate monitoring policy. No claim is made about redemption, insolvency or trade execution.
