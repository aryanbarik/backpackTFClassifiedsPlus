const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const source = fs.readFileSync(require('node:path').join(__dirname, '../backpackTFClassifiedsPlus.user.js'), 'utf8');
const helpers = source.slice(source.indexOf('  // War paint link helpers.'), source.indexOf('  // src/features/StatsLinks/index.js'));
const stats = source.slice(source.indexOf('  // src/features/StatsLinks/index.js'), source.indexOf('  // src/features/UI/components/DropdownMenu/index.js'));
const pathname = '/stats/Strange/Team%20Charged%20%7C%20Rocket%20Launcher%20(Minimal%20Wear)/Tradable/Craftable';
const sites = [
  {siteName: 'Marketplace.tf', baseLink: 'https://marketplace.tf/items/tf2/'},
  {siteName: 'Mannco.store', baseLink: 'https://mannco.store/item/440-', iconClass: 'fa fa-money'},
  {siteName: 'STN.tf', baseLink: 'https://stntrading.eu/item/tf2/Unusual+'},
];
function context(responder = () => {throw Error('Unexpected request');}) {
  class Element {
    constructor() {this.children = []; this.dataset = {}; this.style = {}; this.classList = {contains: () => false};}
    append(...children) {this.children.push(...children);}
    replaceChildren(...children) {this.children = children;}
    addEventListener() {}
  }
  const priceBoxes = new Element();
  const ctx = vm.createContext({
    URL, console, window: {location: {pathname, href: 'https://backpack.tf' + pathname}},
    GM_xmlhttpRequest: opts => {
      const data = responder(opts.url);
      opts.onload({status: 200, response: data});
    },
    convertCurrentDayToDateTail: () => '2026-12-07',
    document: {createElement: () => new Element(), querySelector: selector => selector === '.price-boxes' ? priceBoxes : null},
    sites, marketplaceSiteName: 'Marketplace.tf', manncoSiteName: 'Mannco.store',
    gmStorage_default: {get: () => false}, siteLinkHiddenKey: name => 'hide_site_link_' + name,
    getCustomButtons: () => [],
  });
  vm.runInContext(helpers + stats, ctx);
  ctx.priceBoxes = priceBoxes;
  return ctx;
}
const base = {defindex: '205', quality: '11', paint_kit: '428', wear_tier: '2', name: 'Rocket Launcher', quality_elevated: '0', craftable: '1'};

test('normalizes backpack.tf pipe names and builds an exact Strange paint SKU', () => {
  const ctx = context();
  const data = ctx.normalizeWarPaintData(base);
  assert.equal(ctx.warPaintSku(data), '205;11;w2;pk428');
  assert.equal(ctx.warPaintMarketName(data), 'Strange Team Charged Rocket Launcher (Minimal Wear)');
  assert.equal(ctx.buildSiteLink(sites[0], data), 'https://marketplace.tf/items/tf2/205;11;w2;pk428');
});

test('all five wear tiers and false elevated quality flags are preserved', () => {
  const ctx = context();
  const wears = ['Factory New', 'Minimal Wear', 'Field-Tested', 'Well-Worn', 'Battle Scarred'];
  for (let wear = 1; wear <= 5; wear++) {
    const data = ctx.normalizeWarPaintData({...base, quality: '15', wear_tier: '1'}, pathname.replace('(Minimal%20Wear)', '(' + encodeURIComponent(wears[wear - 1]) + ')'));
    assert.equal(ctx.warPaintSku(data), `205;15;w${wear};pk428`);
    assert.ok(!ctx.warPaintMarketName(data).startsWith('Strange'));
  }
});

test('unusual effect, Strange elevation, craftability, and weapon modifiers survive in applied links', () => {
  const ctx = context();
  const data = ctx.normalizeWarPaintData({...base, quality: '5', quality_elevated: '1', effect_id: '701', effect_name: 'Hot', craftable: '0', ks_tier: '3', festivized: '1'});
  assert.equal(ctx.warPaintSku(data), '205;5;u701;w2;pk428;uncraftable;kt-3;festive;strange');
  assert.ok(ctx.buildSiteLink(sites[2], data).includes('Unusual+Hot+'));
  assert.ok(!ctx.buildSiteLink(sites[1], data).includes('undefined'));
});

test('resolves missing texture data and cleans schema Strange(e) effect prefixes', async () => {
  const ctx = context(url => {
    if (url.includes('getItemObject/')) return {success: true, item: {defindex: 205, quality: 11, paintkit: 428, wear: 2}};
    return {success: true, name: 'Strange Team Charged | Rocket Launcher (Minimal Wear)'};
  });
  const data = await ctx.resolveWarPaintData({...base, paint_kit: ''});
  assert.equal(data.paint_kit, '428');
  assert.equal(ctx.warPaintMarketName(data), 'Strange Team Charged Rocket Launcher (Minimal Wear)');
  assert.equal(ctx.warPaintBaseName({effect_name: 'Hot'}, 'Strange(e) Hot Team Charged | Rocket Launcher (Minimal Wear)'), 'Team Charged | Rocket Launcher (Minimal Wear)');
});

test('unapplied URL keeps quality, wear, effect, and craftability, dropping weapon modifiers', async () => {
  const requests = [];
  const ctx = context(url => {
    requests.push(url);
    return {success: true, name: 'Strange(e) Hot Team Charged | War Paint (Minimal Wear)'};
  });
  const data = ctx.normalizeWarPaintData({...base, quality: '5', quality_elevated: '1', effect_id: '701', effect_name: 'Hot', craftable: '0', ks_tier: '3', festivized: '1'});
  const href = 'https://backpack.tf/stats/Unusual/Team%20Charged%20%7C%20Rocket%20Launcher%20(Minimal%20Wear)/Tradable/Non-Craftable/701';
  const url = await ctx.unappliedWarPaintUrl(data, href);
  assert.equal(decodeURIComponent(new URL(url).pathname), '/stats/Unusual/Team Charged | War Paint (Minimal Wear)/Tradable/Non-Craftable/701');
  assert.ok(requests[0].includes('17428;5;u701;w2;pk428;uncraftable;strange?'));
  assert.ok(!requests[0].includes('kt-'));
  assert.ok(!requests[0].includes('festive'));
});

test('unapplied paints do not link to themselves; legacy skins have no fake paint link', async () => {
  const ctx = context(() => ({success: false}));
  assert.equal(await ctx.unappliedWarPaintUrl({...base, skin_name: 'Team Charged | War Paint (Minimal Wear)'}), null);
  assert.equal(await ctx.unappliedWarPaintUrl({...base, paint_kit: '2', skin_name: 'Forest Fire | Flame Thrower (Minimal Wear)'}), null);
});

test('existing unusual hat links retain their format', () => {
  const ctx = context();
  const hat = {defindex: '378', effect_id: '13', effect_name: 'Burning Flames', name: 'Team Captain'};
  assert.equal(ctx.buildSiteLink(sites[0], hat), 'https://marketplace.tf/items/tf2/378;5;u13');
  assert.equal(ctx.buildSiteLink(sites[2], hat), 'https://stntrading.eu/item/tf2/Unusual+Burning+Flames+Team+Captain');
});

test('stats links render without an unusual effect and include the unapplied button', () => {
  const ctx = context();
  const links = Object.create(ctx.StatsLinks.prototype);
  links.itemData = ctx.normalizeWarPaintData(base);
  links.unappliedWarPaintHref = 'https://backpack.tf/stats/Strange/Team%20Charged%20%7C%20War%20Paint%20(Minimal%20Wear)/Tradable/Craftable';
  links._renderSiteLinks();
  assert.ok(links.$container);
  const mainLinks = links.$mainColumn.children.filter(child => child.href);
  assert.equal(mainLinks.length, 3);
  assert.ok(mainLinks.every(child => !child.href.includes('undefined')));
  assert.equal(links.$sideColumn.children[0].href, links.unappliedWarPaintHref);
});
