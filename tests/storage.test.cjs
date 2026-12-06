const test = require('node:test');
const assert = require('node:assert/strict');
const loadPlugin = require('./load-plugin.cjs');

class TFile { constructor(path) { this.path = path; } }
class TFolder { constructor(path,children=[]) { this.path=path;this.children=children; } }
class MarkdownView { constructor(file, text, mode='source') { this.file=file; this.editor={getValue:()=>text}; this.getMode=()=>mode; } }
const notices=[];
const fixed = new Date(2026,11,31,23,59,59);
class FixedDate extends Date { constructor(...args) { super(...(args.length ? args : [fixed.getTime()])); } }
const Mneme = loadPlugin({ Date:FixedDate, console:{...console,error(){}}, window:{innerWidth:1000}, require:()=>({Plugin:class{},ItemView:class{},Modal:class{},TFile,TFolder,MarkdownView,Notice:class{constructor(text){notices.push(text);}}}) });
const { organizedPath,notePath,thoughtFilename,parseNote } = Mneme.__test;

function setup() {
  notices.length=0;
  const root=new TFolder(''), files=new Map([['',root]]), disk=new Map(), leaves=[], calls={folders:[],renames:[],opened:[],persisted:0};
  const parent=path=>path.slice(0,Math.max(0,path.lastIndexOf('/')));
  const attach = file => {files.set(file.path,file); files.get(parent(file.path)).children.push(file); return file;};
  const mkdir = path => attach(new TFolder(path));
  const add = (path,text='# Thought') => {const file=attach(new TFile(path));disk.set(path,text);return file;};
  const vault={getRoot:()=>root,getAbstractFileByPath:path=>files.get(path)||null,
    adapter:{exists:async path=>files.has(path),stat:async path=>files.has(path)?{type:files.get(path) instanceof TFile?'file':'folder'}:null},
    read:async file=>disk.get(file.path),cachedRead:async file=>disk.get(file.path),
    createFolder:async path=>{calls.folders.push(path);if(files.has(path))throw Error('Already exists');return mkdir(path);},
    create:async(path,text)=>{if(files.has(path))throw Error('Already exists');return add(path,text);},
  };
  const workspace={iterateAllLeaves:callback=>leaves.forEach(callback),getActiveViewOfType:()=>null};
  const plugin=new Mneme();plugin.app={vault,workspace,metadataCache:{getFileCache:()=>null},fileManager:{
    renameFile:async(file,target)=>{
      if(files.has(target))throw Error('Destination exists');
      const old=file.path;calls.renames.push([old,target]);
      files.get(parent(old)).children=files.get(parent(old)).children.filter(child=>child!==file);
      files.delete(old);file.path=target;files.set(target,file);files.get(parent(target)).children.push(file);
      disk.set(target,disk.get(old));disk.delete(old);
    }
  }};
  plugin.scheduleRefresh=()=>{};plugin.decorateEditors=()=>{};
  plugin.persistState=async()=>{calls.persisted++;};
  plugin.openNote=async(...args)=>{calls.opened.push(args);};
  return {plugin,vault,files,disk,leaves,calls,mkdir,add};
}

test('canonical storage preserves the timestamp basename and its year/month',()=>{
  assert.equal(organizedPath('2024-02-29-23-59-59.md'),'Pensamientos/2024/02/2024-02-29-23-59-59.md');
  assert.equal(organizedPath('Pensamientos/misplaced/2024-02-29-23-59-59.md'),'Pensamientos/2024/02/2024-02-29-23-59-59.md');
  assert.equal(organizedPath('Other/2024-02-29-23-59-59.md'),null);
  assert.equal(notePath(fixed),'Pensamientos/2026/12/2026-12-31-23-59-59.md');
  assert.equal(thoughtFilename('Pensamientos/2026/12/2026-12-31-23-59-59.md'),'2026-12-31-23-59-59.md');
});

test('creation builds missing folders and keeps the native heading/editing contract',async()=>{
  const s=setup();await s.plugin.newNote();
  const path='Pensamientos/2026/12/2026-12-31-23-59-59.md';
  assert.deepEqual(s.calls.folders,['Pensamientos','Pensamientos/2026','Pensamientos/2026/12']);
  assert.equal(s.disk.get(path),'# ');assert.deepEqual(s.calls.opened,[[path,true,'source']]);assert.equal(s.plugin.creating,false);
});

test('a timestamp collision recalculates the directory when crossing the year boundary',async()=>{
  const s=setup();s.add('2026-12-31-23-59-59.md','# Legacy timestamp already exists');
  await s.plugin.newNote();
  const path='Pensamientos/2027/01/2027-01-01-00-00-00.md';
  assert.equal(s.disk.get(path),'# ');assert.equal(s.disk.get('2026-12-31-23-59-59.md'),'# Legacy timestamp already exists');
  assert.deepEqual(s.calls.folders,['Pensamientos','Pensamientos/2027','Pensamientos/2027/01']);
});

test('a file blocking a folder is preserved and does not create a root fallback note',async()=>{
  const s=setup();const blocker=s.add('Pensamientos','User content');
  await s.plugin.newNote();assert.equal(s.files.get('Pensamientos'),blocker);assert.equal(s.disk.get('Pensamientos'),'User content');assert.equal(s.calls.opened.length,0);assert.equal(s.disk.size,1);assert.equal(s.plugin.creating,false);
});

test('legacy migration delegates to native rename once, preserves bytes and remaps the selected path',async()=>{
  const s=setup();const file=s.add('2026-11-01-18-10-00.md','# Original\n\nOriginal bytes.\n');
  s.plugin.lastPath=file.path;s.plugin.activePath=file.path;
  await Promise.all([s.plugin.storage.migrateLegacy(),s.plugin.storage.migrateLegacy()]);
  const target='Pensamientos/2026/11/2026-11-01-18-10-00.md';
  assert.deepEqual(s.calls.renames,[['2026-11-01-18-10-00.md',target]]);
  assert.equal(s.disk.get(target),'# Original\n\nOriginal bytes.\n');assert.equal(s.files.get(target),file);
  assert.equal(s.plugin.lastPath,target);assert.equal(s.plugin.activePath,target);assert.equal(s.calls.persisted,1);
  await s.plugin.storage.migrateLegacy();assert.equal(s.calls.renames.length,1);
});

test('a destination collision preserves both files, and both remain independently searchable',async()=>{
  const s=setup();s.mkdir('Pensamientos');s.mkdir('Pensamientos/2026');s.mkdir('Pensamientos/2026/11');
  const legacy=s.add('2026-11-01-18-10-00.md','# Legacy #first');const target=s.add('Pensamientos/2026/11/2026-11-01-18-10-00.md','# Organized #second');
  await s.plugin.storage.migrateLegacy();await s.plugin.indexAll();
  assert.equal(s.calls.renames.length,0);assert.equal(s.plugin.notes.size,2);assert.equal(s.files.get(legacy.path),legacy);assert.equal(s.files.get(target.path),target);assert.equal(notices.length,1);
  assert.deepEqual(Array.from(s.plugin.entries(),note=>note.path).sort(),[legacy.path,target.path].sort());
});

test('unsaved and pending native editors postpone migration without rewriting editor contents',async()=>{
  for(const kind of ['dirty','saving','transition']) {
    const s=setup();const file=s.add('2026-11-01-18-10-00.md','# Saved');const view=new MarkdownView(file,kind==='dirty'?'# Unsaved':'# Saved');const leaf={view};s.leaves.push(leaf);
    if(kind==='saving')view.savePromise=Promise.resolve();if(kind==='transition')s.plugin.modeTransitions.set(leaf,Promise.resolve());
    await s.plugin.storage.migrateLegacy();
    assert.equal(s.calls.renames.length,0,kind);assert.equal(s.disk.get(file.path),'# Saved');assert.equal(view.editor.getValue(),kind==='dirty'?'# Unsaved':'# Saved');
  }
});

test('a concurrent destination arriving during parent creation is never overwritten',async()=>{
  const s=setup();const file=s.add('2026-11-01-18-10-00.md','# Original');
  const create=s.vault.createFolder;s.vault.createFolder=async path=>{const folder=await create(path);if(path==='Pensamientos/2026/11')s.add(`${path}/2026-11-01-18-10-00.md`,'# Concurrent');return folder;};
  await s.plugin.storage.migrateLegacy();
  assert.equal(s.calls.renames.length,0);assert.equal(s.disk.get(file.path),'# Original');assert.equal(s.disk.get('Pensamientos/2026/11/2026-11-01-18-10-00.md'),'# Concurrent');
});

test('a user move during the final asynchronous editor check is left in place',async()=>{
  const s=setup();const file=s.add('2026-11-01-18-10-00.md','# Original');s.mkdir('Elsewhere');
  const external='Elsewhere/2026-11-01-18-10-00.md';const read=s.vault.read;let reads=0;
  s.vault.read=async current=>{const content=await read(current);if(++reads===2)await s.plugin.app.fileManager.renameFile(file,external);return content;};
  await s.plugin.storage.migrateLegacy();
  assert.deepEqual(s.calls.renames,[['2026-11-01-18-10-00.md',external]]);
  assert.equal(file.path,external);assert.equal(s.disk.get(external),'# Original');assert.equal(s.files.has('Pensamientos/2026/11/2026-11-01-18-10-00.md'),false);
});

test('one failed legacy migration does not prevent other thoughts from being organized',async()=>{
  const s=setup();s.add('2026-11-01-18-10-00.md','# November');s.add('2026-12-01-18-10-00.md','# December');
  const create=s.vault.createFolder;s.vault.createFolder=async path=>{if(path==='Pensamientos/2026/11')throw Error('Write denied');return create(path);};
  await s.plugin.storage.migrateLegacy();await s.plugin.indexAll();
  assert.equal(s.disk.get('2026-11-01-18-10-00.md'),'# November');assert.equal(s.disk.get('Pensamientos/2026/12/2026-12-01-18-10-00.md'),'# December');assert.equal(s.plugin.notes.size,2);
});

test('folder moves invalidate only their exact prefix, remap open paths and purge out-of-scope entries',async()=>{
  const s=setup();s.mkdir('Pensamientos');s.mkdir('Pensamientos/2026');s.mkdir('Pensamientos/2026/1');s.mkdir('Pensamientos/2026/10');
  const moved=s.add('Pensamientos/2026/1/2026-01-02-03-04-05.md');const untouched=s.add('Pensamientos/2026/10/2026-10-02-03-04-05.md');
  await s.plugin.indexAll();const leaf={view:{}};s.leaves.push(leaf);s.plugin.openedPaths.set(leaf,moved.path);s.plugin.lastPath=moved.path;s.plugin.activePath=moved.path;
  s.plugin.storage.remapPaths('Pensamientos/2026/1','Elsewhere');
  assert.equal(s.plugin.notes.has(moved.path),false);assert.equal(s.plugin.notes.has(untouched.path),true);
  assert.equal(s.plugin.lastPath,'Elsewhere/2026-01-02-03-04-05.md');assert.equal(s.plugin.activePath,s.plugin.lastPath);assert.equal(s.plugin.openedPaths.get(leaf),s.plugin.lastPath);
  // Simulate a whole folder leaving the archive without individual child events.
  s.files.get('Pensamientos/2026').children=s.files.get('Pensamientos/2026').children.filter(folder=>folder.path!=='Pensamientos/2026/1');
  await s.plugin.indexAll();assert.deepEqual(Array.from(s.plugin.entries(),note=>note.path),[untouched.path]);
});
