const assert = require('node:assert/strict');
const test = require('node:test');
const loadPlugin = require('./load-plugin.cjs');

class Node {
  constructor(tag) { this.tag = tag; this.children = []; this.attrs = {}; this.listeners = {}; }
  append(...children) { this.children.push(...children); }
  setAttribute(name, value) { this.attrs[name] = value; }
  addEventListener(name, callback) { this.listeners[name] = callback; }
}
class TFile { constructor(path) { this.path = path; } }
const context = {
  document: { createElement: tag => new Node(tag) },
  require(name) {
    assert.equal(name, 'obsidian');
    return { Plugin: class {}, ItemView: class {}, Modal: class {}, MarkdownView: class {}, TFile, setIcon: (node, icon) => { node.icon = icon; } };
  }
};
const { appendLogo, LOGO_SVG, iconButton } = loadPlugin(context).__test;

test('the standalone logo works without any vault asset or network request', () => {
  const parent = new Node('div');
  const vault = { getAbstractFileByPath: () => null, getResourcePath() { throw new Error('No local file should be resolved'); } };
  const image = appendLogo(parent, vault);
  assert.equal(parent.children[0], image);
  assert.match(image.src, /^data:image\/svg\+xml;charset=utf-8,/);
  assert.equal(decodeURIComponent(image.src.split(',').slice(1).join(',')), LOGO_SVG);
  assert.ok(image.alt.length > 0);
  assert.match(LOGO_SVG, /<title[^>]*>Mneme<\/title>/);
  assert.equal((LOGO_SVG.match(/fill="#cf2c22"/g) || []).length, 1);
  assert.ok((LOGO_SVG.match(/<circle\b/g) || []).length >= 30);
  assert.equal(/<script|<image|<foreignObject|onload=/i.test(LOGO_SVG), false);
});

test('a vault logo is preferred and a failed local image falls back to the embedded asset', () => {
  const file = new TFile('Adjuntos/mneme.svg');
  const vault = { getAbstractFileByPath: path => path === file.path ? file : null, getResourcePath: candidate => { assert.equal(candidate, file); return 'app://local-logo'; } };
  const image = appendLogo(new Node('div'), vault, 'mneme-test-logo', true);
  assert.equal(image.src, 'app://local-logo'); assert.equal(image.alt, ''); assert.equal(image.attrs['aria-hidden'], 'true');
  image.listeners.error(); assert.match(image.src, /^data:image\/svg\+xml/);
  assert.equal(decodeURIComponent(image.src.split(',').slice(1).join(',')), LOGO_SVG);
});

test('icon controls keep their accessible labels without native title tooltips', () => {
  let clicked = 0;
  const button = iconButton(new Node('div'), 'book-open', 'Leer nota', () => { clicked++; });
  assert.equal(button.attrs['aria-label'], 'Leer nota'); assert.equal(button.attrs.title, undefined); assert.equal(button.title, undefined);
  assert.equal(button.icon, 'book-open'); button.listeners.click({}); assert.equal(clicked, 1);
});
