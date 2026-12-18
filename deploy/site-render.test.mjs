// node --test deploy/   (CI runs it in the app job)
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import { renderHtml, valueOf } from './site-render.mjs';

const here = (p) => new URL(p, import.meta.url);
const html = readFileSync(here('../site/index.html'), 'utf8');
const seed = JSON.parse(readFileSync(here('./fixtures/plans.seed.json'), 'utf8'));
const clone = () => structuredClone(seed);
const proOf = (plans) => plans.find((p) => p.code === 'pro');

test('the numbers written in the HTML are the seeded plans (so --offline ships the truth)', () => {
  assert.equal(renderHtml(html, seed), html);
});

test('a changed plan changes the page: prices, limits, ticks and the yearly switch', () => {
  const plans = clone();
  const pro = proOf(plans);
  pro.prices.find((p) => p.billing_period === 'month' && p.currency === 'ETB').amount_minor = 200000;
  pro.prices.find((p) => p.billing_period === 'year' && p.currency === 'ETB').amount_minor = 2000000;
  pro.limits['links.per_month'] = 10000;
  pro.limits['analytics.history_days'] = 730;
  pro.capabilities.api_keys = false;
  plans.find((p) => p.code === 'free').limits['qr.dynamic.max'] = 10;
  const out = renderHtml(html, plans);

  assert.match(out, /<strong data-plan="pro" data-show="price:month">2,000 ETB<\/strong>/);
  assert.match(out, /id="pro-price"[^>]*data-month="2,000 ETB" data-year="1,666.67 ETB"/);
  assert.match(out, /id="pro-note"[^>]*data-year="20,000 ETB billed yearly"/);
  assert.match(out, /data-show="save:year">2 months free yearly</);
  assert.match(out, /data-plan="pro" data-show="limit:links.per_month">10,000</);
  assert.match(out, /data-plan="pro" data-show="days:analytics.history_days">24 months</);
  assert.match(out, /data-plan="pro" data-show="cap:api_keys">–</);
  assert.match(out, /data-plan="free" data-show="limit:qr.dynamic.max">10</);
  // The hero's list and the FAQ sentence follow too.
  assert.match(out, /<li><span data-plan="free" data-show="limit:qr.dynamic.max">10<\/span> dynamic QR codes<\/li>/);
  assert.match(out, /gives you <span data-plan="free" data-show="limit:links.per_month">50<\/span>/);
});

test('a missing plan, limit or price fails the render instead of shipping a half-filled page', () => {
  assert.throws(() => renderHtml(html, seed.filter((p) => p.code !== 'pro')), /no plan "pro"/);
  const noLimit = clone();
  delete proOf(noLimit).limits['pages.max'];
  assert.throws(() => renderHtml(html, noLimit), /no limit pages\.max/);
  const noYear = clone();
  proOf(noYear).prices = proOf(noYear).prices.filter((p) => p.billing_period !== 'year');
  assert.throws(() => renderHtml(html, noYear), /no yearly ETB price/);
  assert.throws(() => valueOf(proOf(clone()), 'nonsense:x'), /unknown data-show/);
});

test('no limit means "Unlimited"; a yearly price that saves nothing is refused', () => {
  const plans = clone();
  proOf(plans).limits['members.max'] = null;
  assert.match(renderHtml(html, plans), /data-show="limit:members.max">Unlimited</);
  const flat = clone();
  proOf(flat).prices.find((p) => p.billing_period === 'year' && p.currency === 'ETB').amount_minor = 1800000;
  assert.throws(() => renderHtml(html, flat), /not cheaper/);
});

test('every plan-marked element says what to show', () => {
  const tags = html.match(/<[a-z0-9]+[^>]*\sdata-plan="[^"]*"[^>]*>/g) ?? [];
  assert.ok(tags.length > 20);
  for (const t of tags) assert.match(t, /data-show="|data-fill="/, t);
});
