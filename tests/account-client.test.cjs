'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

function client(globals = {}) {
  // Run the browser save code with an isolated guest store and controlled network.
  const files = ['game.js', 'account.js'].map(file =>
    fs.readFileSync(path.join(__dirname, '../public/game', file), 'utf8'));
  const guest = new Map();
  const button = {dataset:{}, setAttribute(){}};
  const context = vm.createContext({
    localStorage: {getItem: k => guest.get(k), setItem: (k,v) => guest.set(k,v)},
    $: id => id === 'accountButton' ? button : null, txt(){}, setTimeout, clearTimeout,
    ...globals
  });
  return vm.runInContext(files.join('\n')+'\n;({Account, profile, save, defaultProfile, loadGuest})', context);
}

test('guest saves stay local and survive switching to and from an account', async () => {
  const {Account, profile, save, defaultProfile, loadGuest} = client();
  profile.scrap = 722;
  save();
  Account.use({user:{username:'Pilot'},progress:defaultProfile(),revision:2});
  assert.equal(profile.scrap,350);
  Account.request = async () => ({revision:3});
  profile.scrap = 218;
  save();
  await Account.writing;
  assert.equal(loadGuest().scrap,722);
  Account.use({user:null});
  assert.equal(profile.scrap,722);
  assert.equal(Account.state,'guest');
});

test('fast consecutive upgrades are serialized and duplicate snapshots are skipped', async () => {
  const {Account, profile, defaultProfile} = client();
  Account.use({user:{username:'Pilot'},progress:defaultProfile(),revision:4});
  let release;
  const first = new Promise(resolve => { release=resolve; });
  const writes = [];
  Account.request = async (route, payload) => {
    writes.push([route,payload.username,payload.revision,payload.progress.scrap]);
    if (writes.length === 1) await first;
    return {revision:payload.revision+1};
  };
  await Account.save();
  assert.equal(writes.length,0);
  profile.scrap=225;
  const saving=Account.save();
  profile.scrap=100;
  Account.save();
  Account.save();
  assert.equal(writes.length,1);
  release();
  await saving;
  await Account.save();
  assert.deepEqual(writes,[['progress','Pilot',4,225],['progress','Pilot',5,100]]);
  assert.equal(Account.state,'saved');
  assert.equal(Account.revision,6);
});

test('network failure is retryable but a session change or revision conflict stops all writes', async () => {
  const {Account, profile, defaultProfile} = client();
  const data={user:{username:'Pilot'},progress:defaultProfile(),revision:1};
  Account.use(data);
  let attempts=0;
  Account.request=async()=>{attempts++;throw new Error('offline')};
  profile.wins++;
  await Account.save();
  assert.equal(Account.state,'offline');
  Account.request=async()=>{attempts++;return {revision:2}};
  await Account.save();
  assert.equal(Account.state,'saved');
  assert.equal(attempts,2);
  for (const [code,state] of [[401,'expired'],[409,'conflict']]) {
    Account.use(data);
    const before=attempts;
    Account.request=async()=>{attempts++;throw {status:code}};
    profile.scrap++;
    await Account.save();
    assert.equal(Account.state,state);
    profile.scrap++;
    await Account.save();
    assert.equal(attempts,before+1);
  }
});

test('scrap from the administrator is counted once, even while another save is waiting', async () => {
  const {Account, profile, defaultProfile} = client();
  Account.use({user:{username:'Pilot'},progress:defaultProfile(),revision:0,granted:0});
  const total = 500, sent = [];
  let stored, release;
  const first = new Promise(resolve => { release=resolve; });
  Account.request = async (route, body) => {
    sent.push([body.granted, body.progress.scrap]);
    if (sent.length === 1) await first;
    stored = body.progress.scrap + total - body.granted;
    return {revision:body.revision+1, granted:total};
  };
  profile.scrap += 20;
  const saving = Account.save();
  profile.scrap += 5;
  Account.save();
  release();
  await saving;
  assert.deepEqual(sent, [[0,370],[500,875]]);
  assert.equal(profile.scrap, 875);
  assert.equal(stored, 875);
  Account.receive(200);
  assert.equal(profile.scrap, 575);
});

test('a reset link opened while a request is running is used when the request ends', async () => {
  const opened = [], token = 'aB3_-'.repeat(9).slice(0,43);
  const location = {hash:'', pathname:'/', search:''};
  const panel = {setAttribute(){}, removeAttribute(){}, querySelectorAll: () => []};
  const {Account} = client({
    location, history: {replaceState(){ location.hash = ''; }},
    document: {querySelector: () => panel},
    game: {mode:'ffa'}, UI: {open: page => opened.push(page)}
  });
  let finish;
  const running = Account.run(() => new Promise(resolve => { finish = resolve; }));
  location.hash = '#reset=' + token;
  Account.checkLink();
  assert.equal(opened.length, 0);
  finish();
  await running;
  assert.deepEqual(opened, ['account']);
  assert.equal(Account.view, 'reset');
  assert.equal(Account.resetToken, token);
  assert.equal(location.hash, '');
});
