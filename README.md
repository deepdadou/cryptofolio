# cryptofolio

> CLI tool to track cryptocurrency portfolio holdings and P&L via CoinGecko API.

## Install

```bash
npm install -g @mazhu/cryptofolio
```

## Commands

```bash
# Add / update a position
cryptofolio add BTC 0.5 40000

# Remove a position
cryptofolio remove ETH

# List all positions with live prices and P&L
cryptofolio list

# Show total portfolio value
cryptofolio value

# Show P&L breakdown
cryptofolio pnl

# Import from JSON or CSV
cryptofolio import ./positions.json
```

## Supported Import Formats

**JSON:**
```json
[
  { "symbol": "BTC", "amount": 1.5, "costPerCoin": 40000 },
  { "symbol": "ETH", "amount": 10, "costPerCoin": 3000 }
]
```

**CSV (symbol, amount, costPerCoin):**
```csv
BTC,1.5,40000
ETH,10,3000
```

## Data Storage

Portfolio data is stored at `~/.cryptofolio.json`.

## License

MIT
