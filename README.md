# Backpack Classifieds+
**This script adds:** 
  - Site buttons on unusual, war paint, and painted weapon stats pages
  - Links from painted weapons to the matching unapplied war paint
  - Marketplace crosslist listings toggler
  - Strange (unusual) buyorders toggler
  - Spell buyorders toggler
  - Listing message truncator
  - Autoscroll to listings
  - Keyboard page navigation
  - Page navigating as sidebars


## Installation

1. [Install Tampermonkey](https://www.tampermonkey.net/).
2. [Install Backpack Classifieds+](https://raw.githubusercontent.com/aryanbarik/backpackTFClassifiedsPlus/main/backpackTFClassifiedsPlus.user.js).
3. Click **Install** in Tampermonkey, then refresh backpack.tf.

If the script opens as plain text, open Tampermonkey's dashboard, select **Utilities**, and paste the script link into **Install from URL**. Updates come from this fork.

## next.backpack.tf

[Install NextTF+](https://raw.githubusercontent.com/aryanbarik/backpackTFClassifiedsPlus/main/NextTFPlus.user.js) for **Mannco.store** and **SCM** buttons below the heading on next.backpack.tf item stats pages. This companion script runs on next.backpack.tf; the main script above runs on classic backpack.tf. You can install both.

The links include quality, war paint texture, wear, and unusual effects. SCM opens the exact listing with an effect filter when applicable. Links refresh during site navigation. Numeric texture and effect IDs are resolved through schema.autobot.tf; allow access if Tampermonkey asks. Failed lookups offer a **Retry** button.

This is focused link support for the new site. The companion retains its existing snapshot page memory; the classic classifieds controls and trading tools remain in the main script.

## War paints

Open a war paint or painted weapon stats page on backpack.tf. Site buttons use the item's quality, wear, paint kit, and unusual effect rather than assuming every item is an unusual hat.

On applied war paints, **Unapplied War Paint** opens the corresponding backpack.tf stats page with the same quality, wear, craftability, and effect. Weapon killstreak and Festivized modifiers are omitted from the unapplied paint. Legacy skins with no unapplied war paint do not get this button; unapplied paints do not link to themselves.

The script uses schema.autobot.tf to resolve skin names and verify that the unapplied paint exists. Allow that domain if Tampermonkey asks. Existing links remain available if the lookup fails. These additions cover stats page navigation and site links; the fork does not add war paint buy-order creation.

## Usage

### Filters & Listing controls
- Open the classifieds page. Button with settings will appear on the buyorders header: 
![buyorder-header-screenshot](https://github.com/user-attachments/assets/b96ce687-8075-40d5-b03f-8da686aceee8)
<br></br>
- Choose your desired options and update the page. Filters will be applied automatically:
<br></br>
![filter-options-screenshot](https://github.com/user-attachments/assets/0ece87f7-22d3-4346-8743-127c902e2da8)
<br></br>
- If filtered type of listing appeared on the page, it will be hidden if selected in filters. If you want to toggle it, press on the toggle button, that will appear in listings header: 
![page-screenshot](https://github.com/user-attachments/assets/cc3ee0a2-6471-49dc-9fd0-1026ef89f893)
<br></br>
- If you want to see the __full listing message__ and it was truncated, __doubleclick on the listing (anywhere)__, the message will restore it's full lenght
  
### Navigation
- Press __Control + Left Arrow__ to go on the *previous page* and __Control + Right Arrow__ to go on the *next page*
- There are sidebars for better navigating with mouse. Press on the left sidebar to go on the previous page and right sidebar to go on the next page
  
>[!WARNING]
>If you're on the page 1, you can't go back and if you're on the last page, you can't go forward

## Contact me
__on discord__: `@ee3k`




## Development

Run `node --check backpackTFClassifiedsPlus.user.js`, `node --check NextTFPlus.user.js`, and `node --test tests/*.test.cjs`. The repository distributes standalone userscripts; there is no build step.

## Credits

Forked from [yaboieeek/backpackTFClassifiedsPlus](https://github.com/yaboieeek/backpackTFClassifiedsPlus).
