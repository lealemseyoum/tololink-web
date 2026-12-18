#!/usr/bin/env node
// Writes the homepage (site/) with its plan numbers taken from the plans in the database.
//
//   node deploy/site-render.mjs <outdir> [--offline | --plans <plans.json>]
//
// The homepage stays plain static files; this runs when it is deployed (deploy/site.sh), reads the
// public plans list (GET <api>/api/v1/plans) and fills the elements marked in index.html:
//
//   data-plan="pro"  data-show="limit:links.per_month"   the element's text becomes "3,000"
//                    data-show="days:analytics.history_days"   "13 months"
//                    data-show="cap:api_keys"             "✓" or "–"
//                    data-show="price:month"              "1,500 ETB"
//                    data-show="note:month" / "note:year" "Billed monthly" / "15,000 ETB billed yearly"
//                    data-show="save:year"                "2 months free yearly"
//   data-fill="data-month=price:month data-year=price:year-per-month"
//                    sets those attributes (site.js swaps them in when the price switch is pressed)
//
// Without --plans it fetches the list itself, which needs Node to trust the API certificate. deploy/site.sh
// fetches it with curl instead (it trusts the private-mode certificate in the system store; Node does not).
// The text already in the HTML is the fallback (`--offline` ships it as is). A marked element whose
// plan or value is missing from the API fails the render, so a half-filled page is never deployed.
import { cp, mkdir, readFile, writeFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import path from 'node:path';

const num = (n) => n.toLocaleString('en', { maximumFractionDigits: 2 });
const etb = (minor) => `${num(minor / 100)} ETB`;

function months(days) {
  const m = Math.round(days / 30.4);
  return `${m} month${m === 1 ? '' : 's'}`;
}

/** The text for `what` ("limit:links.per_month") of a plan from the API. */
export function valueOf(plan, what) {
  const [kind, key] = what.split(/:(.*)/s);
  const price = (period) =>
    plan.prices.find((p) => p.currency === 'ETB' && p.billing_period === period)?.amount_minor;
  const need = (v, label) => {
    if (v === undefined) throw new Error(`plan "${plan.code}" has no ${label}`);
    return v;
  };
  switch (kind) {
    case 'limit': {
      const n = need(plan.limits[key], `limit ${key}`);
      return n === null ? 'Unlimited' : num(n);
    }
    case 'days': {
      const n = need(plan.limits[key], `limit ${key}`);
      if (n === null) return 'Unlimited';
      return n < 90 ? `${n} days` : months(n);
    }
    case 'cap':
      return need(plan.capabilities[key], `capability ${key}`) ? '✓' : '–';
    case 'price':
      if (key === 'month') return etb(need(price('month'), 'monthly ETB price'));
      if (key === 'year-per-month') return etb(need(price('year'), 'yearly ETB price') / 12);
      break;
    case 'note':
      if (key === 'month') return 'Billed monthly';
      if (key === 'year') return `${etb(need(price('year'), 'yearly ETB price'))} billed yearly`;
      break;
    case 'save': {
      const free = 12 - need(price('year'), 'yearly ETB price') / need(price('month'), 'monthly ETB price');
      const n = Math.round(free);
      if (n < 1) throw new Error(`plan "${plan.code}": yearly is not cheaper than 12 months`);
      return `${n} month${n === 1 ? '' : 's'} free yearly`;
    }
  }
  throw new Error(`unknown data-show/data-fill "${what}"`);
}

const attr = (tag, name) => new RegExp(`\\s${name}="([^"]*)"`).exec(tag)?.[1];

/** `html` with every marked element filled from `plans` (the API's list). */
export function renderHtml(html, plans) {
  const byCode = new Map(plans.map((p) => [p.code, p]));
  const planOf = (tag) => {
    const code = attr(tag, 'data-plan');
    const plan = byCode.get(code);
    if (!plan) throw new Error(`the API has no plan "${code}"`);
    return plan;
  };
  const setAttr = (tag, name, value) =>
    new RegExp(`\\s${name}="[^"]*"`).test(tag)
      ? tag.replace(new RegExp(`(\\s${name}=")[^"]*(")`), `$1${value}$2`)
      : tag.replace(/>$/, ` ${name}="${value}">`);

  // 1. attributes: data-fill="data-month=price:month data-year=..."
  html = html.replace(/<[a-z0-9]+[^>]*\sdata-fill="[^"]*"[^>]*>/g, (tag) => {
    const plan = planOf(tag);
    let out = tag;
    for (const pair of attr(tag, 'data-fill').split(/\s+/).filter(Boolean)) {
      const [name, what] = pair.split(/=(.*)/s);
      out = setAttr(out, name, valueOf(plan, what));
    }
    return out;
  });
  // 2. text: data-show="limit:..." (the element holds only text)
  return html.replace(/(<([a-z0-9]+)[^>]*\sdata-show="[^"]*"[^>]*>)[^<]*(<\/\2>)/g, (_, open, _t, close) => {
    return `${open}${valueOf(planOf(open), attr(open, 'data-show'))}${close}`;
  });
}

async function plansFrom(api) {
  const url = `${api.replace(/\/$/, '')}/api/v1/plans`;
  const res = await fetch(url, { signal: AbortSignal.timeout(15_000) }).catch((err) => {
    throw new Error(`could not reach ${url}: ${err.cause?.message ?? err.message}`);
  });
  if (!res.ok) throw new Error(`GET /api/v1/plans answered ${res.status}`);
  return res.json();
}

async function main() {
  const [out, ...flags] = process.argv.slice(2);
  if (!out) throw new Error('usage: site-render.mjs <outdir> [--offline | --plans <plans.json>]');
  const site = path.join(path.dirname(fileURLToPath(import.meta.url)), '..', 'site');
  await mkdir(out, { recursive: true });
  await cp(site, out, { recursive: true });
  if (flags.includes('--offline')) return console.log('site-render: offline, the numbers in the HTML are kept');
  const given = flags.indexOf('--plans');
  const api = process.env.TOLOLINK_API_URL ?? 'https://api.tololink.com';
  const plans =
    given >= 0 ? JSON.parse(await readFile(flags[given + 1], 'utf8')) : await plansFrom(api);
  const file = path.join(out, 'index.html');
  await writeFile(file, renderHtml(await readFile(file, 'utf8'), plans));
  console.log(`site-render: filled from ${given >= 0 ? 'the plans file' : api} (${plans.map((p) => p.code).join(', ')})`);
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  main().catch((err) => {
    console.error(`site-render: ${err.message}`);
    process.exit(1);
  });
}
