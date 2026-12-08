const {test} = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const source = fs.readFileSync(path.join(__dirname, '../NextTFPlus.user.js'), 'utf8');
const classSource = source.slice(source.indexOf('class NextMarketLinks {'), source.indexOf('\nnew NextMarketLinks().init();'));
function controller(extra = {}) {
    return vm.runInNewContext(classSource + '\nNextMarketLinks;', {URL, ...extra});
}

test('Strange unapplied war paint gets direct Mannco and SCM item links', async () => {
    const Links = controller();
    const item = Links.readItem('https://next.backpack.tf/stats?item=War+Paint&quality=11&texture=Team+Charged&wearTier=Minimal+Wear');
    const links = Links.buildLinks(await Links.resolveItem(item));
    assert.equal(links.mannco, 'https://mannco.store/item/440-strange-team-charged-war-paint-minimal-wear');
    assert.equal(decodeURIComponent(new URL(links.scm).pathname), '/market/listings/440/Strange Team Charged War Paint (Minimal Wear)');
});

test('unusual taunt retains its effect on Mannco and filters the SCM listing', async () => {
    const Links = controller();
    const item = Links.readItem("https://next.backpack.tf/stats?item=Taunt%3A+Surgeon%27s+Squeezebox&quality=5&particle=Burning+Sensation");
    const links = Links.buildLinks(await Links.resolveItem(item));
    assert.equal(links.mannco, 'https://mannco.store/item/440-burning-sensation-unusual-taunt-surgeon-s-squeezebox');
    assert.equal(decodeURIComponent(new URL(links.scm).pathname), "/market/listings/440/Unusual Taunt: Surgeon's Squeezebox");
    assert.equal(new URL(links.scm).searchParams.get('filter'), 'Burning Sensation');
});

test('applied paints retain texture, weapon, quality, and numeric wear tier', async () => {
    const Links = controller();
    const item = Links.readItem('https://next.backpack.tf/stats?item=Rocket+Launcher&quality=Decorated+Weapon&texture=Team+Charged&wearTier=2');
    const links = Links.buildLinks(await Links.resolveItem(item));
    assert.equal(links.mannco, 'https://mannco.store/item/440-team-charged-rocket-launcher-minimal-wear');
    assert.equal(decodeURIComponent(new URL(links.scm).pathname), '/market/listings/440/Team Charged Rocket Launcher (Minimal Wear)');
});

test('numeric effect and paint IDs resolve through schema names', async () => {
    const requested = [];
    const Links = controller({GM_xmlhttpRequest: options => {
        requested.push(options.url);
        const name = options.url.includes('pk428') ? 'Team Charged War Paint (Factory New)' : 'Burning Flames Team Captain';
        options.onload({status:200, response:{success:true, name}});
    }});
    const item = await Links.resolveItem(Links.readItem('https://next.backpack.tf/stats?item=Rocket+Launcher&quality=5&texture=428&wearTier=3&particle=13'));
    const links = Links.buildLinks(item);
    assert.equal(requested.length, 2);
    assert.equal(links.mannco, 'https://mannco.store/item/440-burning-flames-unusual-team-charged-rocket-launcher-field-tested');
});

test('non-item routes and incomplete stats URLs do not get links', () => {
    const Links = controller();
    assert.equal(Links.readItem('https://next.backpack.tf/classifieds/snapshots/Team%20Captain'), null);
    assert.equal(Links.readItem('https://next.backpack.tf/stats'), null);
});

test('late lookups cannot overwrite a new SPA route', async () => {
    let finish;
    const Links = controller({document:{createElement: () => ({setAttribute(){}})}});
    Links.resolveItem = () => new Promise(resolve => {finish = resolve;});
    let replacements = 0;
    const instance = new Links();
    instance.revision = 1;
    instance.toolbar = {isConnected:true, replaceChildren(){replacements++;}};
    const pending = instance.load({item:'Team Captain', quality:'5'}, 1);
    instance.revision = 2;
    finish({item:'Team Captain', quality:'5'});
    await pending;
    assert.equal(replacements, 1);
});
