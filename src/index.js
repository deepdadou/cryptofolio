#!/usr/bin/env node

const fs = require('fs');
const path = require('path');
const { parseArgs } = require('util');

// ── Config ──────────────────────────────────────────────────────────────────
const DATA_FILE = path.join(process.env.HOME, '.cryptofolio.json');

// ── Helpers ──────────────────────────────────────────────────────────────────
function readPortfolio() {
  if (!fs.existsSync(DATA_FILE)) return [];
  try {
    return JSON.parse(fs.readFileSync(DATA_FILE, 'utf8'));
  } catch {
    return [];
  }
}

function savePortfolio(positions) {
  fs.writeFileSync(DATA_FILE, JSON.stringify(positions, null, 2), 'utf8');
}

function normalizeSymbol(symbol) {
  return symbol.toUpperCase().trim();
}

// CoinGecko ID map for common symbols
const SYMBOL_TO_ID = {
  BTC: 'bitcoin',
  ETH: 'ethereum',
  USDT: 'tether',
  BNB: 'binancecoin',
  SOL: 'solana',
  XRP: 'ripple',
  ADA: 'cardano',
  DOGE: 'dogecoin',
  DOT: 'polkadot',
  MATIC: 'matic-network',
  AVAX: 'avalanche-2',
  LINK: 'chainlink',
  UNI: 'uniswap',
  ATOM: 'cosmos',
  LTC: 'litecoin',
  SHIB: 'shiba-inu',
  XLM: 'stellar',
  ALGO: 'algorand',
  VET: 'vechain',
  FIL: 'filecoin',
  TRX: 'tron',
  ETC: 'ethereum-classic',
  NEAR: 'near',
  FTX: 'ftx-token',
  AAVE: 'aave',
  MKR: 'maker',
  COMP: 'compound-governance-token',
  GRT: 'the-graph',
  SAND: 'the-sandbox',
  MANA: 'decentraland',
  AXS: 'axie-infinity',
  FTM: 'fantom',
  CRO: 'crypto-com-coin',
  CAKE: 'pancakeswap-token',
  WAVES: 'waves',
  EGLD: 'elrond-erd-2',
  XMR: 'monero',
  ZEC: 'zcash',
  DASH: 'dash',
  NEO: 'neo',
  EOS: 'eos',
  IOTA: 'iota',
  THETA: 'theta-token',
  APE: 'apecoin',
  STEP: 'step-network',
  PEPE: 'pepe',
  ARB: 'arbitrum',
  OP: 'optimism',
  INJ: 'injective-protocol',
  SUI: 'sui',
  SEI: 'sei-network',
  TIA: 'celestia',
  WLD: 'worldcoin-wld',
  RENDER: 'render-token',
  FIL: 'filecoin',
  IMX: 'immutable-x',
  RLB: 'rollbit-coin',
  BONK: 'bonk',
  JUP: 'jupiter-exchange-solana',
  PYTH: 'pyth-network',
  JTO: 'jito',
  WIF: 'dogwifcoin',
};

async function fetchPrices(symbols) {
  if (symbols.length === 0) return {};

  // Build coinGecko IDs
  const ids = symbols.map(s => SYMBOL_TO_ID[s.toUpperCase()] || s.toLowerCase());
  const uniqueIds = [...new Set(ids)];

  const url = `https://api.coingecko.com/api/v3/simple/price?ids=${uniqueIds.join(',')}&vs_currencies=usd`;
  const res = await fetch(url);
  if (!res.ok) throw new Error(`CoinGecko API error: ${res.status}`);
  return res.json();
}

function fmt(n, decimals = 2) {
  return n.toLocaleString('en-US', { minimumFractionDigits: decimals, maximumFractionDigits: decimals });
}

// ── Commands ──────────────────────────────────────────────────────────────────
async function cmdAdd(args) {
  const [symbol, amountStr, costStr] = args;
  if (!symbol || !amountStr || !costStr) {
    console.error('Usage: cryptofolio add <SYMBOL> <AMOUNT> <COST_PER_COIN_USD>');
    process.exit(1);
  }

  const amount = parseFloat(amountStr);
  const costPerCoin = parseFloat(costStr);
  if (isNaN(amount) || isNaN(costPerCoin)) {
    console.error('ERROR: Amount and cost must be numbers.');
    process.exit(1);
  }

  const sym = normalizeSymbol(symbol);
  const positions = readPortfolio();
  const existing = positions.find(p => p.symbol === sym);

  if (existing) {
    const totalCost = existing.amount * existing.costPerCoin + amount * costPerCoin;
    existing.amount += amount;
    existing.costPerCoin = totalCost / existing.amount;
    console.log(`Updated ${sym}: +${amount} @ $${costPerCoin} | New amount: ${existing.amount}`);
  } else {
    positions.push({ symbol: sym, amount, costPerCoin });
    console.log(`Added ${sym}: ${amount} @ $${costPerCoin}`);
  }

  savePortfolio(positions);
}

async function cmdList() {
  const positions = readPortfolio();
  if (positions.length === 0) {
    console.log('📭 No positions yet. Run: cryptofolio add <SYMBOL> <AMOUNT> <COST>');
    return;
  }

  const symbols = positions.map(p => p.symbol);
  const prices = await fetchPrices(symbols);

  console.log('\n📊 Portfolio Holdings\n');
  console.log('  SYMBOL   | AMOUNT       | COST/COIN   | CURRENT PRICE | VALUE (USD)   | P&L');
  console.log('  ---------|--------------|-------------|---------------|---------------|----------------');

  for (const p of positions) {
    const id = SYMBOL_TO_ID[p.symbol] || p.symbol.toLowerCase();
    const price = prices[id]?.usd ?? 0;
    const value = p.amount * price;
    const costBasis = p.amount * p.costPerCoin;
    const pnl = value - costBasis;
    const pnlPct = costBasis > 0 ? ((pnl / costBasis) * 100) : 0;
    const pnlStr = `${pnl >= 0 ? '+' : ''}$${fmt(pnl)} (${pnlPct >= 0 ? '+' : ''}${fmt(pnlPct)}%)`;
    console.log(
      `  ${p.symbol.padEnd(8)} | ${fmt(p.amount, 8)} | $${fmt(p.costPerCoin).padStart(10)} | $${fmt(price).padStart(11)} | $${fmt(value).padStart(11)} | ${pnlStr}`
    );
  }

  // Summary
  const totalValue = positions.reduce((sum, p) => {
    const id = SYMBOL_TO_ID[p.symbol] || p.symbol.toLowerCase();
    return sum + p.amount * (prices[id]?.usd ?? 0);
  }, 0);
  const totalCost = positions.reduce((sum, p) => sum + p.amount * p.costPerCoin, 0);
  const totalPnl = totalValue - totalCost;
  const totalPnlPct = totalCost > 0 ? (totalPnl / totalCost) * 100 : 0;

  console.log('\n  📈 Total Value:  $' + fmt(totalValue));
  console.log('  💰 Total Cost:   $' + fmt(totalCost));
  console.log('  📉 Total P&L:    ' + `${totalPnl >= 0 ? '+' : ''}$${fmt(totalPnl)} (${totalPnlPct >= 0 ? '+' : ''}${fmt(totalPnlPct)}%)`);
  console.log('');
}

async function cmdValue() {
  const positions = readPortfolio();
  if (positions.length === 0) {
    console.log('$0.00 — no positions');
    return;
  }

  const symbols = positions.map(p => p.symbol);
  const prices = await fetchPrices(symbols);

  let total = 0;
  for (const p of positions) {
    const id = SYMBOL_TO_ID[p.symbol] || p.symbol.toLowerCase();
    const price = prices[id]?.usd ?? 0;
    total += p.amount * price;
  }

  console.log('💰 Total Portfolio Value: $' + fmt(total));
}

async function cmdPnl() {
  const positions = readPortfolio();
  if (positions.length === 0) {
    console.log('No positions — nothing to calculate.');
    return;
  }

  const symbols = positions.map(p => p.symbol);
  const prices = await fetchPrices(symbols);

  let totalValue = 0;
  let totalCost = 0;

  console.log('\n📈 P&L Breakdown\n');

  for (const p of positions) {
    const id = SYMBOL_TO_ID[p.symbol] || p.symbol.toLowerCase();
    const price = prices[id]?.usd ?? 0;
    const value = p.amount * price;
    const costBasis = p.amount * p.costPerCoin;
    const pnl = value - costBasis;
    const pnlPct = costBasis > 0 ? (pnl / costBasis) * 100 : 0;

    totalValue += value;
    totalCost += costBasis;

    const emoji = pnl >= 0 ? '🟢' : '🔴';
    console.log(`  ${emoji} ${p.symbol}: $${fmt(pnl)} (${pnlPct >= 0 ? '+' : ''}${fmt(pnlPct)}%)`);
  }

  const totalPnl = totalValue - totalCost;
  const totalPnlPct = totalCost > 0 ? (totalPnl / totalCost) * 100 : 0;

  console.log('\n  ─────────────────────────');
  console.log('  💰 Total Cost Basis:  $' + fmt(totalCost));
  console.log('  📊 Current Value:     $' + fmt(totalValue));
  console.log('  📈📉 Total P&L:       ' + `${totalPnl >= 0 ? '+' : ''}$${fmt(totalPnl)} (${totalPnlPct >= 0 ? '+' : ''}${totalPnlPct.toFixed(2)}%)`);
  console.log('');
}

async function cmdImport(filePath) {
  if (!filePath) {
    console.error('Usage: cryptofolio import <file>');
    process.exit(1);
  }

  const absPath = path.isAbsolute(filePath) ? filePath : path.join(process.cwd(), filePath);

  if (!fs.existsSync(absPath)) {
    console.error(`File not found: ${absPath}`);
    process.exit(1);
  }

  const raw = fs.readFileSync(absPath, 'utf8');
  let imported;

  try {
    imported = JSON.parse(raw);
  } catch {
    // Try CSV format: symbol,amount,costPerCoin
    const lines = raw.trim().split('\n');
    imported = lines.map(line => {
      const [symbol, amount, costPerCoin] = line.split(',').map(s => s.trim());
      if (!symbol || !amount || !costPerCoin) return null;
      return { symbol: normalizeSymbol(symbol), amount: parseFloat(amount), costPerCoin: parseFloat(costPerCoin) };
    }).filter(Boolean);
    if (imported.length === 0) {
      console.error('Failed to parse file. Supported formats: JSON array or CSV (symbol,amount,costPerCoin)');
      process.exit(1);
    }
  }

  // Normalize
  const normalized = imported.map(p => ({
    symbol: normalizeSymbol(p.symbol || p.SYMBOL || p.ticker || ''),
    amount: parseFloat(p.amount || p.AMOUNT || p.quantity || 0),
    costPerCoin: parseFloat(p.costPerCoin || p.cost_per_coin || p.avgCost || p.cost || 0),
  })).filter(p => p.symbol && !isNaN(p.amount) && p.amount > 0);

  if (normalized.length === 0) {
    console.error('No valid positions found in file.');
    process.exit(1);
  }

  // Merge with existing
  const existing = readPortfolio();
  const merged = [...existing];

  for (const p of normalized) {
    const idx = merged.findIndex(m => m.symbol === p.symbol);
    if (idx >= 0) {
      const totalCost = merged[idx].amount * merged[idx].costPerCoin + p.amount * p.costPerCoin;
      merged[idx].amount += p.amount;
      merged[idx].costPerCoin = totalCost / merged[idx].amount;
    } else {
      merged.push(p);
    }
  }

  savePortfolio(merged);
  console.log(`✅ Imported ${normalized.length} position(s). Total: ${merged.length} positions.`);
}

async function cmdRemove(args) {
  const [symbol] = args;
  if (!symbol) {
    console.error('Usage: cryptofolio remove <SYMBOL>');
    process.exit(1);
  }
  const sym = normalizeSymbol(symbol);
  const positions = readPortfolio();
  const idx = positions.findIndex(p => p.symbol === sym);
  if (idx < 0) {
    console.log(`No position found for ${sym}.`);
    return;
  }
  const removed = positions.splice(idx, 1)[0];
  savePortfolio(positions);
  console.log(`Removed ${sym}: ${removed.amount} @ $${removed.costPerCoin}`);
}

async function cmdHelp() {
  console.log(`
  cryptofolio — Crypto Portfolio Tracker

  Usage:
    cryptofolio add <SYMBOL> <AMOUNT> <COST_USD>    Add or update a position
    cryptofolio remove <SYMBOL>                      Remove a position
    cryptofolio list                                 List all positions with live prices
    cryptofolio value                                Show total portfolio value
    cryptofolio pnl                                  Show P&L breakdown
    cryptofolio import <file>                        Import from JSON or CSV file
    cryptofolio help                                 Show this help

  Examples:
    cryptofolio add BTC 0.5 40000
    cryptofolio add ETH 2.0 3000
    cryptofolio list
    cryptofolio pnl
    cryptofolio import ./positions.json

  Data stored at: ~/.cryptofolio.json
`);
}

// ── Main ─────────────────────────────────────────────────────────────────────
async function main() {
  const [cmd, ...args] = process.argv.slice(2);

  if (!cmd || cmd === 'help' || cmd === '--help' || cmd === '-h') {
    return cmdHelp();
  }

  try {
    switch (cmd) {
      case 'add':      await cmdAdd(args); break;
      case 'remove':   await cmdRemove(args); break;
      case 'list':     await cmdList(); break;
      case 'value':    await cmdValue(); break;
      case 'pnl':      await cmdPnl(); break;
      case 'import':   await cmdImport(...args); break;
      default:
        console.error(`Unknown command: "${cmd}". Run "cryptofolio help" for usage.`);
        process.exit(1);
    }
  } catch (err) {
    console.error('❌ Error:', err.message);
    process.exit(1);
  }
}

main();
