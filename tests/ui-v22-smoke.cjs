'use strict';

const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const root = path.join(__dirname, '..');
const read = file => fs.readFileSync(path.join(root, file), 'utf8');
const server = read('server.cjs');
const css = read('public/v22.css');
const js = read('public/features-v22.js');
const html = read('public/index.html');

assert.ok(server.includes('/v22.css?v=22'), 'server injects V22 stylesheet');
assert.ok(server.includes('/features-v22.js?v=22'), 'server injects V22 feature script');
assert.ok(js.includes("body.append(backdrop,left,right)"), 'drawers are moved outside the app stacking context');
assert.ok(js.includes("e.stopImmediatePropagation();openDrawer('menu');},true"), 'mobile MENU uses one capture-phase handler');
assert.ok(js.includes("menuBtn.addEventListener('click',()=>openDrawer('menu'))"), 'desktop MENU opens the menu drawer');
assert.ok(js.includes("infoBtn.addEventListener('click',()=>openDrawer('info'))"), 'TOOLS opens the information drawer');
assert.ok(js.includes("backdrop.addEventListener('click',closeDrawers)"), 'backdrop click closes the drawer');
assert.ok(js.includes("body.classList.remove('cp-drawer-menu','cp-drawer-info')"), 'close logic clears both drawer states');
assert.ok(css.includes('.cp-drawer-backdrop{'), 'drawer backdrop styles exist');
assert.ok(css.includes('z-index:110;'), 'drawer backdrop is below the drawer');
assert.ok(css.includes('z-index:120!important;'), 'drawer panel is above backdrop');
assert.ok(css.includes('body.cp-drawer-menu .cp-drawer-panel.left-panel'), 'menu panel can be shown above backdrop');
assert.ok(css.includes('body.cp-drawer-info .cp-drawer-panel.right-panel'), 'tools panel can be shown above backdrop');
assert.ok(js.includes("scene.prepend(field)") && js.includes("scene.append(motes)"), 'animated atmosphere is injected into the background');
assert.ok(css.includes('pointer-events:none;contain:strict'), 'background effects cannot intercept game clicks');
assert.ok(css.includes('@keyframes cp-v22-nebula') && css.includes('@keyframes cp-v22-meteor'), 'nebula and shooting-star animations exist');
assert.ok(css.includes('prefers-reduced-motion:reduce'), 'reduced-motion preference is respected');
assert.ok(js.includes('GAME REVIEW') && js.includes('DOWNLOAD PGN') && js.includes('COPY FEN'), 'game review and export tools remain available');
assert.ok(html.includes('id="mobileMenuBtn"'), 'mobile menu entry point remains present');

new (require('node:vm').Script)(js, { filename: 'public/features-v22.js' });
console.log('V22 UI smoke checks passed: drawer stacking, single mobile click, close behavior, background animation and game tools.');
