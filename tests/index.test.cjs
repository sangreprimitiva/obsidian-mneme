const test = require('node:test');
const assert = require('node:assert/strict');
const loadPlugin = require('./load-plugin.cjs');

class TFile { constructor(path) { this.path = path; } }
const Mneme = loadPlugin({
  require: () => ({ Plugin: class {}, ItemView: class {}, Modal: class {}, MarkdownView: class {}, TFile })
});

test('startup indexes timestamp notes in the root without traversing unrelated folders', async () => {
  const thought = new TFile('2026-12-05-18-10-00.md');
  const unrelated = new TFile('README.md');
  const invalidDate = new TFile('2026-02-30-10-00-00.md');
  const folder = { path: 'attachments', get children() { throw new Error('Unrelated folder must not be traversed'); } };
  const dateNamedFolder = { path: '2026-12-04-18-10-00.md' };
  const indexed = []; let refreshed = 0;
  const plugin = new Mneme();
  plugin.app = { vault: { getRoot: () => ({ children: [thought, unrelated, invalidDate, folder, dateNamedFolder] }) } };
  plugin.indexFile = async (file, refresh) => { indexed.push([file, refresh]); };
  plugin.scheduleRefresh = () => { refreshed++; };
  await plugin.indexAll();
  assert.deepEqual(indexed, [[thought, false]]); assert.equal(refreshed, 1);
});
