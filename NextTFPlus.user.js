// ==UserScript==
// @name         NextTF+
// @namespace    eeek
// @version      0.2.0
// @description  Mannco.store and SCM item links plus snapshot page memory for next.backpack.tf
// @author       eeek
// @match        https://next.backpack.tf/*
// @icon         https://www.google.com/s2/favicons?sz=64&domain=backpack.tf
// @updateURL    https://raw.githubusercontent.com/aryanbarik/backpackTFClassifiedsPlus/main/NextTFPlus.user.js
// @downloadURL  https://raw.githubusercontent.com/aryanbarik/backpackTFClassifiedsPlus/main/NextTFPlus.user.js
// @grant        unsafeWindow
// @grant        GM_xmlhttpRequest
// @connect      schema.autobot.tf
// ==/UserScript==


class EventsBus {
    constructor() {
        this.handlers = {};
    }

    emit(event, data) {
        if (this.handlers[event]) {
            this.handlers[event].forEach(callback => callback(data));
        }
    }

    on(event, callback) {
        if (!this.handlers[event]) {
            this.handlers[event] = [];
        }
        this.handlers[event].push(callback);
    }
}

class SessionStorageController {
    static setItem(itemName, pageNumber) {
        const hash = hashItemName(itemName);
        const key = `${hash}`;
        sessionStorage.setItem(key, JSON.stringify({currentPage: pageNumber}));
        return hash;
    }

    static getItem(itemName) {
        const key = `${hashItemName(itemName)}`;
        console.log(`Looking for ${key}...`);
        return JSON.parse(sessionStorage.getItem(key))?.currentPage;
    }
}


class LocationController {
    constructor(events) {
        this.events = events;
    }

    setupObserver() {
        const router = unsafeWindow.$nuxt?.$router;
        if (!router) return this;
        const originalNavigate = router.push;
        const self = this;

        router.push = function(location, ...args) {
            const result = originalNavigate.call(this, location, ...args);
            self.events.emit('url_change', location);
            return result;
        };

        return this
    }
}


class App {
    init() {
        const events = new EventsBus();
        const locationController = new LocationController(events).setupObserver();
        if (window.location.toString().match(/snapshots\/[^\/]+$/)) this.initializeSnapshots();

        events.on('url_change', (data) => {
            if (!data?.path) return;
            if (data.path.includes('snapshots')) this.initializeSnapshots(data);
            console.log(`Redirected to ${data.path}`);
        })

        window.addEventListener('popstate', (e) => {
            if (window.location.toString().match(/snapshots\/[^\/]+$/)) this.initializeSnapshots();
        })

    }
    initializeSnapshots(data = null) {
        const checkPaginator = () => {
            const paginator = document.querySelector('.p-paginator')?.__vue__;

            if (!paginator) {
                console.log('Can\'t find the paginator, waiting 500 ms');
                setTimeout(checkPaginator, 500);
                return;
            }

            const itemName = this.getItemName(data);
            console.log(`Initializing item: ${itemName}`);

            const savedData = SessionStorageController.getItem(itemName);
            console.log(savedData);
            if (savedData !== undefined && savedData !== 0) {
                console.log(`Restoring page #${savedData} for ${itemName}`);

                paginator.changePage(savedData);
                window.changePage = (page) => paginator.changePage(page);
                if (savedData !== paginator.page) {
                    setTimeout(checkPaginator, 500);
                    return;
                }

            } else {
                console.log(`No saved data for ${itemName}...`);
                const initialPage = 0;
                SessionStorageController.setItem(itemName, initialPage);
            }

            this.setupSnapshotsPageController(itemName, paginator);
        };

        checkPaginator();
    }

    setupSnapshotsPageController(itemName, paginator) {
        paginator.$on('page', (data) => {
            console.log('Viewing snapshots page #' + (+data.page + 1));
            SessionStorageController.setItem(itemName, data.page);
        })

    }

    getItemName(data = null) {
        if (!data) {
            const pathname = window.location.pathname;
            const rawItemName = pathname.replace('/classifieds/snapshots/', '');
            return decodeURIComponent(rawItemName);
        } else {
            return data.params?.id || data.path?.replace('/classifieds/snapshots/', '');
        }
    }
}



function hashItemName(str) { // saves some space
    let hash = 0;
    for (let i = 0; i < str.length; i++) {
        const char = str.charCodeAt(i);
        hash = ((hash << 5) - hash) + char;
        hash = hash & hash;
    }
    return Math.abs(hash).toString(16);
}




// Market links use public route parameters, independent of Nuxt/Vue internals.
class NextMarketLinks {
    static async schemaName(sku) {
        return new Promise((resolve, reject) => GM_xmlhttpRequest({
            method: 'GET',
            url: `https://schema.autobot.tf/getName/fromSku/${encodeURIComponent(sku)}?proper=true`,
            responseType: 'json', timeout: 10000,
            onload: response => {
                const data = response.response;
                if (response.status === 200 && data?.success && typeof data.name === 'string') resolve(data.name);
                else reject(new Error('Could not resolve the item name.'));
            },
            onerror: () => reject(new Error('Item schema request failed.')),
            ontimeout: () => reject(new Error('Item schema request timed out.')),
        }));
    }

    static readItem(href) {
        const url = new URL(href);
        if (url.pathname.replace(/\/$/, '') !== '/stats') return null;
        const params = url.searchParams;
        const item = params.get('item');
        if (!item) return null;
        return {
            item,
            quality: params.get('quality') || '6',
            texture: params.get('texture') || '',
            wear: params.get('wearTier') || '',
            effect: params.get('particle') || '',
            elevated: ['1', 'true'].includes(params.get('elevated')),
            craftable: !['0', 'false', 'Non-Craftable'].includes(params.get('craftable')),
        };
    }

    static async resolveItem(item) {
        const resolved = {...item};
        if (/^\d+$/.test(resolved.texture)) {
            const id = Number(resolved.texture);
            const paint = await this.schemaName(`${17000 + id};15;w1;pk${id}`);
            resolved.texture = paint.replace(/\s*(?:\|\s*)?War Paint \(Factory New\)$/, '').trim();
            if (resolved.texture === paint) throw new Error('Could not resolve the paint texture.');
        }
        if (/^\d+$/.test(resolved.effect)) {
            if (Number(resolved.effect) > 0) {
                const name = await this.schemaName(`378;5;u${resolved.effect}`);
                if (!name.endsWith(' Team Captain')) throw new Error('Could not resolve the unusual effect.');
                resolved.effect = name.slice(0, -' Team Captain'.length);
            } else resolved.effect = '';
        }
        return resolved;
    }

    static buildLinks(item) {
        const qualities = {'0': 'Normal', '1': 'Genuine', '3': 'Vintage', '5': 'Unusual', '6': '', '11': 'Strange', '13': 'Haunted', '14': "Collector's", '15': ''};
        const quality = qualities[item.quality] ?? (['Unique', 'Decorated Weapon'].includes(item.quality) ? '' : item.quality);
        const wears = {'1': 'Factory New', '2': 'Minimal Wear', '3': 'Field-Tested', '4': 'Well-Worn', '5': 'Battle Scarred'};
        const wear = wears[item.wear] || item.wear;
        let name = [item.texture, item.item].filter(Boolean).join(' ').replace(/\s*\|\s*/g, ' ');
        if (wear && !/\((?:Factory New|Minimal Wear|Field-Tested|Well-Worn|Battle Scarred)\)/i.test(name)) name += ` (${wear})`;
        const prefixes = [];
        if ((quality === 'Strange' || item.elevated) && !/^Strange\b/.test(name)) prefixes.push('Strange');
        if ((quality === 'Unusual' || item.effect) && !/\bUnusual\b/.test(name)) prefixes.push('Unusual');
        if (quality && !['Strange', 'Unusual'].includes(quality) && !name.startsWith(quality + ' ')) prefixes.push(quality);
        name = [...prefixes, name].join(' ');
        const scm = new URL('https://steamcommunity.com/market/listings/440/' + encodeURIComponent(name));
        if (item.effect) scm.searchParams.set('filter', item.effect);
        const manncoName = [item.effect, item.craftable ? '' : 'Uncraftable', name].filter(Boolean).join(' ');
        const slug = manncoName.normalize('NFKD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
        return {scm: scm.href, mannco: 'https://mannco.store/item/440-' + slug};
    }

    init() {
        const style = document.createElement('style');
        style.textContent = `
            #bcp-next-market-links { display:flex; gap:8px; flex-wrap:wrap; align-items:center; margin:8px 0 12px; }
            #bcp-next-market-links a, #bcp-next-market-links button { display:inline-flex; align-items:center; justify-content:center; min-height:32px; padding:5px 10px; border:1px solid #66788b; border-radius:4px; background:#25374a; color:#fff; font:600 13px/1.4 sans-serif; text-decoration:none; cursor:pointer; }
            #bcp-next-market-links a:hover, #bcp-next-market-links button:hover { background:#39516b; }
            #bcp-next-market-links [role=status] { font:13px/1.4 sans-serif; }
        `;
        document.documentElement.append(style);
        this.revision = 0;
        this.href = '';
        const schedule = () => {
            clearTimeout(this.timer);
            this.timer = setTimeout(() => this.refresh(), 100);
        };
        new MutationObserver(schedule).observe(document.body, {childList:true, subtree:true});
        window.addEventListener('popstate', schedule);
        // Router navigation can update the URL before it changes page content.
        setInterval(() => { if (this.href !== location.href) schedule(); }, 750);
        this.refresh();
    }

    refresh() {
        const href = location.href;
        if (this.href === href && this.toolbar?.isConnected) return;
        this.href = href;
        this.revision++;
        this.toolbar?.remove();
        const item = NextMarketLinks.readItem(href);
        if (!item) return;
        const heading = document.querySelector('main h1, h1, main h2');
        if (!heading) return;
        this.toolbar = document.createElement('div');
        this.toolbar.id = 'bcp-next-market-links';
        this.toolbar.setAttribute('aria-label', 'Item marketplace links');
        heading.after(this.toolbar);
        this.load(item, this.revision);
    }

    async load(item, revision) {
        const toolbar = this.toolbar;
        const status = document.createElement('span');
        status.setAttribute('role', 'status');
        status.textContent = 'Loading item links…';
        toolbar.replaceChildren(status);
        try {
            const resolved = await NextMarketLinks.resolveItem(item);
            if (revision !== this.revision || !toolbar.isConnected) return;
            const links = NextMarketLinks.buildLinks(resolved);
            const buttons = [['Mannco.store', links.mannco], ['SCM', links.scm]].map(([label, href]) => {
                const link = document.createElement('a');
                link.textContent = label;
                link.href = href;
                link.target = '_blank';
                link.rel = 'noopener noreferrer';
                return link;
            });
            toolbar.replaceChildren(...buttons);
        } catch (error) {
            if (revision !== this.revision || !toolbar.isConnected) return;
            status.textContent = error.message;
            const retry = document.createElement('button');
            retry.type = 'button';
            retry.textContent = 'Retry';
            retry.addEventListener('click', () => this.load(item, revision));
            toolbar.replaceChildren(status, retry);
        }
    }
}

new NextMarketLinks().init();
new App().init();
