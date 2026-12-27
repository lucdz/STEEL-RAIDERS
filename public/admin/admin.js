'use strict';

const $ = id => document.getElementById(id);
const state = { search: '', sort: 'new', locked: false, page: 0, logPage: 0, tab: 'players' };
let selected = null, listing = 0;

const number = value => Number(value).toLocaleString('vi-VN');
const dateTime = new Intl.DateTimeFormat('vi-VN', { dateStyle: 'short', timeStyle: 'short' });
const day = new Intl.DateTimeFormat('vi-VN', { dateStyle: 'short' });
const relative = new Intl.RelativeTimeFormat('vi', { numeric: 'auto' });

// Text is always added as text, so a player name or email can never become markup.
function el(tag, props = {}, ...children) {
  const node = Object.assign(document.createElement(tag), props);
  node.append(...children);
  return node;
}

function when(time) {
  if (!time) return el('span', { className: 'none', title: 'Chưa ghi nhận' }, '—');
  const minutes = Math.round((Date.now() - time) / 60000);
  const text = minutes < 1 ? 'vừa xong' : minutes < 60 ? relative.format(-minutes, 'minute') :
    minutes < 1440 ? relative.format(-Math.round(minutes / 60), 'hour') :
      minutes < 10080 ? relative.format(-Math.round(minutes / 1440), 'day') : day.format(time);
  return el('time', { dateTime: new Date(time).toISOString(), title: dateTime.format(time) }, text);
}

async function api(route, body = {}) {
  let response, data;
  try {
    response = await fetch('/api/admin/' + route, {
      method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body),
      cache: 'no-store', credentials: 'same-origin', signal: AbortSignal.timeout(10000)
    });
    data = await response.json();
  } catch {
    throw new Error('Không kết nối được máy chủ. Kiểm tra mạng rồi thử lại.');
  }
  if (response.ok) return data;
  const { status } = response;
  const message = status === 429 ? 'Quá nhiều yêu cầu. Đợi một phút rồi thử lại.' :
    status >= 500 ? 'Máy chủ đang gặp lỗi. Thử lại sau.' : data.error;
  // The session ends after 8 hours, a restart or a password change.
  if (status === 401 && route !== 'login') showLogin(message);
  throw Object.assign(new Error(message), { status });
}

function showLogin(message = '') {
  $('player').close();
  $('office').hidden = $('account').hidden = true;
  $('login').hidden = false;
  $('loginError').textContent = message;
}

function showTotals({ admin, mailReady, arena, players, recent, active, recoverable, locked }) {
  $('login').hidden = true;
  $('office').hidden = $('account').hidden = false;
  $('adminName').textContent = admin;
  $('mailNote').hidden = mailReady;
  const waiting = arena.queued + arena.rooms;
  const tile = (label, value, note) => el('div', {}, el('dt', {}, label),
    el('dd', {}, number(value), ...(note ? [el('small', {}, note)] : [])));
  $('totals').replaceChildren(
    tile('Người chơi', players),
    tile('Mới trong 7 ngày', recent),
    tile('Chơi trong 24 giờ', active),
    tile('Trận 1v1 đang đấu', arena.matches, waiting ? number(waiting) + ' người đang chờ' : ''),
    tile('Có email khôi phục', recoverable),
    tile('Bị khóa', locked)
  );
}

function tags(player) {
  return [
    ...(player.admin ? [el('span', { className: 'tag' }, 'Quản trị')] : []),
    ...(player.locked ? [el('span', { className: 'tag locked' }, 'Bị khóa')] : [])
  ];
}

const record = player => [player.duelWins, player.duelDraws, player.duelLosses].map(number).join('–');

function showRow(player) {
  const cell = (label, value, className = '') => {
    const td = el('td', { className }, value);
    td.dataset.label = label;
    return td;
  };
  const manage = el('button', { type: 'button', onclick: () => openPlayer(player) }, 'Quản lý');
  manage.setAttribute('aria-label', 'Quản lý ' + player.username);
  return el('tr', {},
    el('td', { className: 'who' }, el('b', {}, player.username), ...tags(player),
      el('span', { className: player.email ? '' : 'none' }, player.email || 'Chưa có email')),
    cell('Tạo lúc', when(player.created)), cell('Chơi gần nhất', when(player.seen)),
    cell('Scrap', number(player.scrap), 'number'), cell('Thắng đơn', number(player.soloWins), 'number'),
    cell('1v1 T–H–B', record(player), 'number'), el('td', { className: 'manage' }, manage));
}

function showPager(target, { total, page, pages }, unit, go) {
  target.replaceChildren(el('span', {}, `${number(total)} ${unit}` + (pages > 1 ? ` · trang ${page + 1}/${pages}` : '')));
  if (pages < 2) return;
  target.append(el('div', {},
    el('button', { type: 'button', disabled: !page, onclick: () => go(page - 1) }, 'Trước'),
    el('button', { type: 'button', disabled: page >= pages - 1, onclick: () => go(page + 1) }, 'Sau')));
}

async function loadPlayers() {
  const { search, sort, locked, page } = state, turn = ++listing;
  const data = await api('players', { search, sort, locked, page });
  if (turn !== listing) return; // A newer search has started.
  state.page = data.page;
  $('rows').replaceChildren(...data.players.map(showRow));
  $('rows').parentElement.hidden = !data.total;
  $('empty').hidden = !!data.total;
  $('empty').textContent = search ? 'Không có người chơi nào khớp với “' + search + '”.' :
    locked ? 'Không có tài khoản nào bị khóa.' : 'Chưa có ai đăng ký.';
  showPager($('playersPager'), data, 'người chơi', next => { state.page = next; attempt(loadPlayers); });
}

const events = {
  login: () => ['đăng nhập trang quản trị'],
  scrap: ({ detail, player }) => detail.startsWith('+') ?
    ['cộng ' + detail.slice(1) + ' scrap cho ', el('b', {}, player)] : ['trừ ' + detail.slice(1) + ' scrap của ', el('b', {}, player)],
  link: ({ player }) => ['tạo link đặt lại mật khẩu cho ', el('b', {}, player)],
  lock: ({ player }) => ['khóa ', el('b', {}, player)],
  unlock: ({ player }) => ['mở khóa ', el('b', {}, player)],
  delete: ({ detail, player }) => ['xóa ', el('b', {}, player), ' (' + detail + ')']
};

async function loadLog() {
  const data = await api('log', { page: state.logPage });
  state.logPage = data.page;
  $('entries').replaceChildren(...data.entries.map(entry => el('li', {},
    el('time', { dateTime: new Date(entry.at).toISOString() }, dateTime.format(entry.at)),
    el('div', {}, el('b', {}, entry.admin), ' ', ...(events[entry.action]?.(entry) || [entry.action, ' ', entry.player])))));
  showPager($('logPager'), data, 'thao tác', next => { state.logPage = next; attempt(loadLog); });
}

// Runs a request and shows its error above the list.
async function attempt(work) {
  try { await work(); $('officeError').textContent = ''; }
  catch (err) { $('officeError').textContent = $('office').hidden ? '' : err.message; }
}

const refresh = () => attempt(async () => {
  showTotals(await api('overview'));
  await (state.tab === 'log' ? loadLog() : loadPlayers());
});

function showTab(tab) {
  state.tab = tab;
  for (const name of ['players', 'log']) {
    $(name).hidden = name !== tab;
    $(name + 'Tab').setAttribute('aria-selected', String(name === tab));
  }
  refresh();
}

function showPlayer(player) {
  selected = player;
  $('playerTitle').replaceChildren(player.username, ...tags(player));
  $('playerEmail').textContent = player.email || 'Chưa có email khôi phục';
  const fact = (label, value) => el('div', {}, el('dt', {}, label), el('dd', {}, value));
  $('facts').replaceChildren(
    fact('Scrap', number(player.scrap)), fact('Thắng đơn', number(player.soloWins)), fact('1v1 thắng–hòa–thua', record(player)),
    fact('Tạo lúc', when(player.created)), fact('Chơi gần nhất', when(player.seen))
  );
  $('toggleLock').textContent = player.locked ? 'Mở khóa' : 'Khóa tài khoản';
  $('makeLink').disabled = player.locked;
  $('danger').hidden = player.admin;
  $('protected').hidden = !player.admin;
}

function openPlayer(player) {
  showPlayer(player);
  $('scrapForm').reset();
  $('deleteForm').reset();
  $('deletePlayer').disabled = $('linkRow').hidden = true;
  $('confirmName').placeholder = 'Nhập ' + player.username;
  $('link').value = $('result').textContent = $('officeNotice').textContent = '';
  $('player').showModal();
}

// Sends one action for the open player, then updates the dialog and the list behind it.
async function act(action, done, extra = {}) {
  const player = selected, buttons = [...$('player').querySelectorAll('button:not(:disabled)')];
  for (const button of buttons) button.disabled = true;
  let message, failed = false, result;
  try {
    result = await api('action', { action, id: player.id, username: player.username, ...extra });
    message = done;
  } catch (err) {
    message = err.message;
    failed = true;
  } finally {
    for (const button of buttons) button.disabled = false;
  }
  if ($('office').hidden) return null; // The session ended.
  if (result?.player) showPlayer(result.player);
  $('result').textContent = message;
  $('result').className = failed ? 'error' : '';
  if (!failed) refresh();
  return result;
}

$('loginForm').onsubmit = async e => {
  e.preventDefault();
  const { username, password } = e.target.elements, button = e.target.querySelector('button');
  button.disabled = true;
  $('loginError').textContent = '';
  try {
    await api('login', { username: username.value.trim(), password: password.value });
    password.value = '';
    await refresh();
  } catch (err) {
    $('loginError').textContent = err.message;
  } finally {
    button.disabled = false;
  }
};
$('signOut').onclick = async () => {
  try { await api('logout'); showLogin(); }
  catch (err) { $('officeError').textContent = err.message; }
};
$('playersTab').onclick = () => showTab('players');
$('logTab').onclick = () => showTab('log');

let typing;
$('filters').onsubmit = e => e.preventDefault();
$('search').oninput = e => {
  clearTimeout(typing);
  typing = setTimeout(() => { state.search = e.target.value.trim(); state.page = 0; attempt(loadPlayers); }, 250);
};
$('sort').onchange = e => { state.sort = e.target.value; state.page = 0; attempt(loadPlayers); };
$('locked').onchange = e => { state.locked = e.target.checked; state.page = 0; attempt(loadPlayers); };

$('closePlayer').onclick = () => $('player').close();
$('scrapForm').onsubmit = async e => {
  e.preventDefault();
  const amount = Number($('amount').value), sign = Number(e.submitter?.value || 1);
  const result = await act('scrap', (sign > 0 ? 'Đã cộng ' : 'Đã trừ ') + number(amount) + ' scrap.', { amount: amount * sign });
  if (result) $('amount').value = '';
};
$('makeLink').onclick = async () => {
  const result = await act('link', 'Đã tạo link. Chỉ hiện một lần, hãy sao chép trước khi đóng.');
  if (!result) return;
  // A fragment is never sent to the server, so the token stays out of request logs.
  $('link').value = location.origin + '/#reset=' + result.token;
  $('linkRow').hidden = false;
  $('link').select();
};
$('copyLink').onclick = async () => {
  $('link').select();
  try { await navigator.clipboard.writeText($('link').value); $('result').textContent = 'Đã sao chép link.'; }
  catch { $('result').textContent = 'Trình duyệt không cho sao chép tự động. Link đã được bôi đen, hãy tự sao chép.'; }
};
$('toggleLock').onclick = () => selected.locked ?
  act('unlock', 'Đã mở khóa.') : act('lock', 'Đã khóa và đăng xuất mọi thiết bị.');
$('confirmName').oninput = e => { $('deletePlayer').disabled = e.target.value !== selected.username; };
$('deleteForm').onsubmit = async e => {
  e.preventDefault();
  if ($('confirmName').value !== selected.username) return;
  const { username } = selected;
  if (!await act('delete', '')) return;
  $('player').close();
  $('officeNotice').textContent = 'Đã xóa ' + username + '.';
};

// Keep the live numbers current while the page is open.
setInterval(() => {
  if (!document.hidden && !$('office').hidden) attempt(async () => showTotals(await api('overview')));
}, 30000);
api('overview').then(data => { showTotals(data); return attempt(loadPlayers); }, err => showLogin(err.status === 401 ? '' : err.message));
