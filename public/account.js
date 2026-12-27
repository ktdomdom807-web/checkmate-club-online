(function () {
  'use strict';

  const topActions = document.querySelector('.top-actions');
  if (!topActions) return;

  const style = document.createElement('style');
  style.textContent = [
    '.cmc-account-button{border-color:#47815b!important;background:linear-gradient(145deg,#19452f,#10271b)!important;color:#e9faee!important;font-weight:850!important}',
    '.cmc-account-overlay{position:fixed;inset:0;z-index:40000;display:none;align-items:center;justify-content:center;padding:16px;background:#020906d9;backdrop-filter:blur(5px)}',
    '.cmc-account-overlay.show{display:flex}',
    '.cmc-account-card{width:min(440px,100%);max-height:min(88dvh,720px);overflow:auto;border:1px solid #4b805d;border-radius:18px;padding:20px;background:linear-gradient(155deg,#193b29,#0d2116);color:#eff9f1;box-shadow:0 24px 80px #000b}',
    '.cmc-account-head{display:flex;align-items:flex-start;justify-content:space-between;gap:14px;margin-bottom:16px}',
    '.cmc-account-kicker{color:#9bd8ad;font-size:9px;font-weight:900;letter-spacing:.16em}',
    '.cmc-account-head h2{margin:5px 0 0;font-size:22px}',
    '.cmc-account-close{border:1px solid #477456;border-radius:9px;background:#122c1d;color:#eaf9ee;padding:7px 10px;font-size:18px}',
    '.cmc-account-tabs{display:grid;grid-template-columns:1fr 1fr;gap:7px;margin-bottom:14px}',
    '.cmc-account-tabs button{border:1px solid #355b42;border-radius:10px;padding:10px;background:#10251a;color:#b8d6c0;font-weight:850;font-size:11px}',
    '.cmc-account-tabs button.active{background:linear-gradient(120deg,#286d46,#17442d);border-color:#81c899;color:#f4fff5}',
    '.cmc-account-card{border-color:#a97836;background:radial-gradient(ellipse at 50% 0%,#503019 0,transparent 62%),linear-gradient(155deg,#28190f,#160e09)!important;color:#fff2dc}',
    '.cmc-account-kicker{color:#f3c46c}.cmc-account-close{border-color:#80552b;background:#2b1a0e;color:#ffe9c4}',
    '.cmc-account-tabs button{border-color:#684522;background:#21140b;color:#e2c69d}.cmc-account-tabs button.active{background:linear-gradient(120deg,#9a5c1c,#60340f);border-color:#f0bd61;color:#fff4d8}',
    '.cmc-account-field label{color:#e3bf8c}.cmc-account-field input{border-color:#76502b;background:#130c07;color:#fff4e4}.cmc-account-field input:focus{border-color:#f2bf60;box-shadow:0 0 0 2px #e8aa3b30}',
    '.cmc-account-submit{background:linear-gradient(120deg,#ffe18b,#f4ad38 58%,#cf711d);color:#2a1708;box-shadow:0 8px 24px #c778242e}',
    '.cmc-account-status{color:#e8c98f}.cmc-account-status.error{color:#ffb4a5}',
    '.cmc-account-identity{border-color:#76502b;background:linear-gradient(120deg,#3c2411,#211308)}.cmc-account-avatar{background:linear-gradient(145deg,#bd7b2c,#63360f);color:#fff4d7}',
    '.cmc-account-stat{border-color:#684522;background:#1c1109}.cmc-account-stat b{color:#ffd779}.cmc-account-stat span,.cmc-account-profile h3{color:#d2ad7d}',
    '.cmc-account-secondary{border-color:#80552b;background:#39230f;color:#ffedcf}.cmc-account-secondary.danger{border-color:#805047;background:#321a14;color:#ffd5cc}',
    '.cmc-account-game{border-color:#684522;background:#1c1109}.cmc-account-game strong{color:#fff0d5}.cmc-account-game small,.cmc-account-note{color:#c6a47a}',
    '.cmc-account-social{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:7px;margin:0 0 12px}',
    '.cmc-account-social button{min-width:0;border:1px solid #80572f;border-radius:10px;padding:10px 4px;background:linear-gradient(145deg,#382312,#211308);color:#ffedcf;font-size:10px;font-weight:900}',
    '.cmc-account-social button:active{transform:translateY(1px)}.cmc-account-social button span{display:block;font-size:15px;margin-bottom:3px}',
    '.cmc-account-divider{display:flex;align-items:center;gap:9px;margin:10px 0;color:#b9976e;font-size:9px;font-weight:800;letter-spacing:.12em}.cmc-account-divider:before,.cmc-account-divider:after{content:"";height:1px;flex:1;background:#694522}',
    '.cmc-account-playerid{display:block;margin-top:4px;color:#f0c77d!important;font-size:9px!important;letter-spacing:.08em}',
    '.cmc-account-overlay.auth-required .cmc-account-close{display:none}.cmc-account-overlay.auth-required .cmc-account-card{border-color:#d39b48;box-shadow:0 25px 100px #000e,0 0 0 1px #e3b75a22}',
    '@media(max-width:420px){.cmc-account-social button{font-size:9px;padding:9px 2px}}',
    '.cmc-account-form{display:grid;gap:10px}',
    '.cmc-account-field label{display:block;margin:0 0 6px;color:#b7d5c0;font-size:10px;font-weight:800;letter-spacing:.05em}',
    '.cmc-account-field input{width:100%;border:1px solid #3d664b;border-radius:10px;padding:11px 12px;background:#091b11;color:#f5fff7;font:inherit;font-size:13px;outline:none}',
    '.cmc-account-field input:focus{border-color:#91d5a5;box-shadow:0 0 0 2px #70c58b25}',
    '.cmc-account-help{margin:0;color:#91b49c;font-size:10px;line-height:1.5}',
    '.cmc-account-submit{width:100%;border:0;border-radius:10px;padding:12px;background:linear-gradient(120deg,#b9edca,#54b77b);color:#082014;font-weight:950;font-size:12px;letter-spacing:.04em}',
    '.cmc-account-status{min-height:18px;margin:12px 0 0;color:#9fceb0;font-size:11px;line-height:1.5}',
    '.cmc-account-status.error{color:#ffb3a9}',
    '.cmc-account-profile{display:grid;gap:13px}',
    '.cmc-account-identity{display:flex;align-items:center;gap:12px;padding:13px;border:1px solid #3b6749;border-radius:13px;background:#10291b}',
    '.cmc-account-avatar{width:44px;height:44px;display:grid;place-items:center;flex:none;border-radius:14px;background:linear-gradient(145deg,#38865a,#17432c);color:#f0ffef;font-size:22px;font-weight:950}',
    '.cmc-account-identity strong{display:block;font-size:15px;color:#f4fff6}',
    '.cmc-account-identity small{display:block;margin-top:3px;color:#a5c8ae;font-size:10px}',
    '.cmc-account-stats{display:grid;grid-template-columns:repeat(3,1fr);gap:7px}',
    '.cmc-account-stat{padding:10px 7px;border:1px solid #315b40;border-radius:11px;background:#0d2116;text-align:center}',
    '.cmc-account-stat b{display:block;color:#f1d68f;font-size:18px;font-variant-numeric:tabular-nums}',
    '.cmc-account-stat span{display:block;margin-top:3px;color:#a7c5ae;font-size:9px}',
    '.cmc-account-profile h3{margin:2px 0 0;color:#b5d9bf;font-size:10px;letter-spacing:.11em}',
    '.cmc-account-actions{display:grid;gap:8px}',
    '.cmc-account-secondary{border:1px solid #42684d;border-radius:10px;padding:10px;background:#193624;color:#e9f8ed;font-size:11px;font-weight:850}',
    '.cmc-account-secondary.danger{border-color:#77534b;background:#34211c;color:#ffd5cc}',
    '.cmc-account-note{color:#8eb29a;font-size:10px;line-height:1.5}',
    '.cmc-account-history{display:grid;gap:7px}',
    '.cmc-account-game{display:grid;grid-template-columns:minmax(0,1fr) auto;gap:8px;align-items:center;padding:9px 10px;border:1px solid #315b40;border-radius:10px;background:#0d2116}',
    '.cmc-account-game strong{display:block;color:#eaf8ed;font-size:11px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}',
    '.cmc-account-game small{display:block;margin-top:3px;color:#92b59c;font-size:9px}',
    '.cmc-account-outcome{font-size:9px;font-weight:950;letter-spacing:.08em}',
    '.cmc-account-outcome.win{color:#9be5b0}.cmc-account-outcome.loss{color:#ffb2a6}.cmc-account-outcome.draw{color:#ead18e}',
    '@media(max-width:760px){.cmc-account-button{width:36px;min-width:36px;height:34px;padding:0!important;font-size:0!important}.cmc-account-button:before{content:"♙";font-size:17px}.cmc-account-card{padding:16px}.cmc-account-overlay{padding:9px}}'
  ].join('');
  document.head.appendChild(style);

  const accountButton = document.createElement('button');
  accountButton.type = 'button';
  accountButton.id = 'cmcAccountButton';
  accountButton.className = 'icon-btn cmc-account-button';
  accountButton.textContent = 'SIGN IN';
  accountButton.title = 'Account and player profile';
  const settingsButton = document.getElementById('settingsBtn');
  topActions.insertBefore(accountButton, settingsButton || null);

  const overlay = document.createElement('div');
  overlay.className = 'cmc-account-overlay';
  overlay.innerHTML = [
    '<section class="cmc-account-card" role="dialog" aria-modal="true" aria-labelledby="cmcAccountTitle">',
    ' <header class="cmc-account-head"><div><div class="cmc-account-kicker">CUTE CHESS PIXEL · PLAYER ACCOUNT</div><h2 id="cmcAccountTitle">Your account</h2></div><button class="cmc-account-close" id="cmcAccountClose" type="button" aria-label="Close">×</button></header>',
    ' <div id="cmcAccountForms">',
    '  <div class="cmc-account-tabs"><button id="cmcSignInTab" class="active" type="button">SIGN IN</button><button id="cmcRegisterTab" type="button">CREATE ACCOUNT</button></div>',
    '  <div class="cmc-account-social" aria-label="Social sign in"><button type="button" data-provider="google"><span>G</span>Google</button><button type="button" data-provider="apple"><span>●</span>Apple</button><button type="button" data-provider="facebook"><span>f</span>Facebook</button></div>',
    '  <div class="cmc-account-divider">OR USE YOUR PLAYER ACCOUNT</div>',
    '  <form class="cmc-account-form" id="cmcSignInForm">',
    '   <div class="cmc-account-field"><label for="cmcLoginUsername">USERNAME</label><input id="cmcLoginUsername" name="username" maxlength="18" minlength="3" autocomplete="username" required></div>',
    '   <div class="cmc-account-field"><label for="cmcLoginPassword">PASSWORD</label><input id="cmcLoginPassword" name="password" type="password" minlength="8" maxlength="128" autocomplete="current-password" required></div>',
    '   <button class="cmc-account-submit" type="submit">SIGN IN</button>',
    '  </form>',
    '  <form class="cmc-account-form" id="cmcRegisterForm" hidden>',
    '   <div class="cmc-account-field"><label for="cmcRegisterUsername">USERNAME</label><input id="cmcRegisterUsername" name="username" maxlength="18" minlength="3" pattern="[A-Za-z0-9_]{3,18}" autocomplete="username" required></div>',
    '   <div class="cmc-account-field"><label for="cmcRegisterName">DISPLAY NAME</label><input id="cmcRegisterName" name="displayName" maxlength="18" minlength="2" autocomplete="nickname" required></div>',
    '   <div class="cmc-account-field"><label for="cmcRegisterPassword">PASSWORD</label><input id="cmcRegisterPassword" name="password" type="password" minlength="8" maxlength="128" autocomplete="new-password" required></div>',
    '   <p class="cmc-account-help">Username: 3–18 letters, numbers or underscore. Password: at least 8 characters.</p>',
    '   <button class="cmc-account-submit" type="submit">CREATE ACCOUNT</button>',
    '  </form>',
    ' </div>',
    ' <section class="cmc-account-profile" id="cmcAccountProfile" hidden>',
    '  <div class="cmc-account-identity"><div class="cmc-account-avatar" id="cmcAvatar">♟</div><div><strong id="cmcProfileName">Player</strong><small id="cmcProfileUsername">@player</small><small class="cmc-account-playerid" id="cmcPlayerId">PLAYER ID · CMC-000000000</small></div></div>',
    '  <div class="cmc-account-stats"><div class="cmc-account-stat"><b id="cmcRating">1200</b><span>RATING</span></div><div class="cmc-account-stat"><b id="cmcGames">0</b><span>GAMES</span></div><div class="cmc-account-stat"><b id="cmcWins">0</b><span>WINS</span></div></div>',
    '  <form class="cmc-account-form" id="cmcProfileForm"><div class="cmc-account-field"><label for="cmcDisplayName">DISPLAY NAME</label><input id="cmcDisplayName" maxlength="18" minlength="2" required></div><button class="cmc-account-secondary" type="submit">SAVE PROFILE</button></form>',
    '  <section><h3>RECENT ONLINE MATCHES</h3><div class="cmc-account-history" id="cmcMatchHistory"><p class="cmc-account-note">Your completed online matches will appear here.</p></div></section>',
    '  <p class="cmc-account-note">Online game results are saved to your account. Your local coins and XP sync when you are signed in.</p>',
    '  <div class="cmc-account-actions"><button class="cmc-account-secondary danger" id="cmcLogout" type="button">SIGN OUT</button></div>',
    ' </section>',
    ' <p class="cmc-account-status" id="cmcAccountStatus" role="status" aria-live="polite"></p>',
    '</section>'
  ].join('');
  document.body.appendChild(overlay);

  const el = id => overlay.querySelector('#' + id);
  const state = { profile: null, tab: 'signin', syncing: false, applyingServer: false, syncTimer: null, unavailable: false };
  // A full-screen sign-in gate also blocks keyboard shortcuts from reaching the game.
  document.addEventListener('keydown', event => {
    if (state.profile || event.target?.closest?.('input,textarea,select,button,[contenteditable="true"]')) return;
    if (['Tab', 'Shift', 'Control', 'Alt', 'Meta'].includes(event.key)) return;
    event.preventDefault();
    event.stopImmediatePropagation();
  }, true);

  function setStatus(message, isError) {
    const node = el('cmcAccountStatus');
    node.textContent = message || '';
    node.classList.toggle('error', !!isError);
  }

  async function fetchWithTimeout(path, options = {}, timeoutMs = 10000) {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), timeoutMs);
    try {
      return await fetch(path, { ...options, signal: controller.signal });
    } finally {
      clearTimeout(timer);
    }
  }

  async function api(path, body) {
    const response = await fetchWithTimeout(path, {
      method: 'POST',
      credentials: 'same-origin',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body || {})
    });
    const data = await response.json().catch(() => ({}));
    if (!response.ok || data.ok === false) throw new Error(data.error || 'Request failed. Please try again.');
    return data;
  }

  function localProgress() {
    try {
      const value = JSON.parse(localStorage.getItem('checkmateClubSave') || '{}');
      return value && typeof value === 'object' ? value : {};
    } catch (_) {
      return {};
    }
  }

  function applyProfileProgress(profile) {
    const serverProgress = profile && profile.progress && typeof profile.progress === 'object' ? profile.progress : {};
    const hasServerProgress = Object.keys(serverProgress).length > 0;
    if (hasServerProgress) {
      state.applyingServer = true;
      try {
        localStorage.setItem('checkmateClubSave', JSON.stringify(serverProgress));
        if (typeof stats !== 'undefined' && stats && typeof stats === 'object') {
          Object.assign(stats, serverProgress);
          if (typeof saveStats === 'function') saveStats();
        }
      } catch (_) {
      } finally {
        state.applyingServer = false;
      }
    } else {
      saveProgress(localProgress()).catch(() => {});
    }
  }

  let pendingProgress = null;

  async function saveProgress(progress) {
    if (!state.profile || state.applyingServer) return;
    const accountId = state.profile.id;
    pendingProgress = progress || localProgress();
    if (state.syncing) return;

    state.syncing = true;
    let failed = false;
    try {
      while (state.profile && state.profile.id === accountId && pendingProgress) {
        const snapshot = pendingProgress;
        pendingProgress = null;
        try {
          const result = await api('/api/auth/progress', { progress: snapshot });
          if (state.profile && state.profile.id === accountId && result.profile) state.profile = result.profile;
        } catch (_) {
          pendingProgress = pendingProgress || snapshot;
          failed = true;
          break;
        }
      }
    } finally {
      state.syncing = false;
      if (pendingProgress && state.profile && state.profile.id === accountId && !state.syncTimer) {
        state.syncTimer = setTimeout(() => {
          state.syncTimer = null;
          saveProgress(pendingProgress || localProgress());
        }, failed ? 4000 : 1000);
      }
    }
  }

  function scheduleProgressSync() {
    if (!state.profile || state.applyingServer) return;
    if (state.syncTimer) clearTimeout(state.syncTimer);
    state.syncTimer = setTimeout(() => {
      state.syncTimer = null;
      saveProgress(localProgress());
    }, 1200);
  }

  try {
    const originalSetItem = Storage.prototype.setItem;
    Storage.prototype.setItem = function (key, value) {
      originalSetItem.apply(this, arguments);
      if (this === window.localStorage && key === 'checkmateClubSave') scheduleProgressSync();
    };
  } catch (_) {
  }

  async function loadMatchHistory() {
    const host = el('cmcMatchHistory');
    if (!state.profile) return;
    host.textContent = 'Loading recent matches…';
    try {
      const response = await fetchWithTimeout('/api/auth/history', { credentials: 'same-origin', cache: 'no-store' }, 12000);
      const data = await response.json().catch(() => ({}));
      if (!response.ok || data.ok === false) throw new Error(data.error || 'Could not load match history.');
      host.replaceChildren();
      if (!data.games || !data.games.length) {
        const empty = document.createElement('p');
        empty.className = 'cmc-account-note';
        empty.textContent = 'No completed online matches yet.';
        host.appendChild(empty);
        return;
      }
      for (const game of data.games) {
        const row = document.createElement('div');
        row.className = 'cmc-account-game';
        const info = document.createElement('div');
        const title = document.createElement('strong');
        title.textContent = 'vs ' + (game.opponent || 'Opponent');
        const meta = document.createElement('small');
        const date = new Date(game.finishedAt);
        meta.textContent = (game.mode === 'private' ? 'Private room' : 'Quick Match') + ' · ' +
          (Number.isNaN(date.getTime()) ? '' : date.toLocaleDateString());
        info.append(title, meta);
        const outcome = document.createElement('span');
        outcome.className = 'cmc-account-outcome ' + (game.outcome || 'draw');
        outcome.textContent = String(game.outcome || 'draw').toUpperCase();
        row.append(info, outcome);
        host.appendChild(row);
      }
    } catch (error) {
      host.textContent = error.message;
    }
  }

  function renderProfile() {
    const profile = state.profile;
    const signedIn = !!profile;
    el('cmcAccountForms').hidden = signedIn;
    el('cmcAccountProfile').hidden = !signedIn;
    accountButton.textContent = signedIn ? profile.displayName : 'SIGN IN';
    accountButton.title = signedIn ? 'Signed in as ' + profile.username : 'Sign in or create an account';
    if (!signedIn) return;
    loadMatchHistory();
    el('cmcProfileName').textContent = profile.displayName;
    el('cmcProfileUsername').textContent = '@' + profile.username;
    el('cmcPlayerId').textContent = 'PLAYER ID · CMC-' + String(profile.id || 0).padStart(9, '0');
    el('cmcAvatar').textContent = ({cat:'🐱',fox:'🦊',frog:'🐸',bunny:'🐰',bear:'🐻',panda:'🐼',ghost:'👻',robot:'🤖',knight:'🛡️',dragon:'🐲',slime:'🟢',chicken:'🐤'}[profile.avatarId] || (profile.displayName || '♟').trim().charAt(0).toUpperCase() || '♟');
    el('cmcRating').textContent = Number(profile.rating || 1200).toLocaleString();
    el('cmcGames').textContent = Number(profile.gamesPlayed || 0).toLocaleString();
    el('cmcWins').textContent = Number(profile.wins || 0).toLocaleString();
    el('cmcDisplayName').value = profile.displayName || '';
    const nameInput = document.getElementById('onlineName');
    if (nameInput) nameInput.value = profile.displayName || '';
  }

  function activate(profile, message) {
    state.profile = profile;
    overlay.classList.remove('auth-required');
    renderProfile();
    setStatus(message || 'Signed in. Your profile is ready.');
    applyProfileProgress(profile);
    const token = (() => { try { return localStorage.getItem('checkmateClubOnlineToken'); } catch (_) { return ''; } })();
    if (token) {
      api('/api/auth/link-player', { token }).catch(error => setStatus('Account is ready, but game profile linking will retry: ' + error.message, true));
    }
  }

  function showTab(tab) {
    state.tab = tab;
    const signIn = tab === 'signin';
    el('cmcSignInForm').hidden = !signIn;
    el('cmcRegisterForm').hidden = signIn;
    el('cmcSignInTab').classList.toggle('active', signIn);
    el('cmcRegisterTab').classList.toggle('active', !signIn);
    setStatus('');
  }

  function openModal() {
    overlay.classList.add('show');
    if (state.profile) loadAccount();
    if (!state.profile) showTab(state.tab);
    setTimeout(() => {
      const input = state.profile ? el('cmcDisplayName') : (state.tab === 'signin' ? el('cmcLoginUsername') : el('cmcRegisterUsername'));
      input?.focus();
    }, 30);
  }

  function closeModal() {
    if (!state.profile) return;
    overlay.classList.remove('show');
  }

  accountButton.addEventListener('click', openModal);
  el('cmcAccountClose').addEventListener('click', closeModal);
  overlay.addEventListener('click', event => { if (event.target === overlay && state.profile) closeModal(); });
  document.addEventListener('keydown', event => { if (event.key === 'Escape' && state.profile) closeModal(); });
  el('cmcSignInTab').addEventListener('click', () => showTab('signin'));
  el('cmcRegisterTab').addEventListener('click', () => showTab('register'));
  overlay.querySelectorAll('[data-provider]').forEach(button => {
    button.addEventListener('click', () => {
      const provider = button.dataset.provider;
      const label = provider.charAt(0).toUpperCase() + provider.slice(1);
      setStatus(label + ' sign-in is shown here, but the provider is not connected yet. OAuth client credentials and callback URLs must be configured before it can safely authenticate players.', true);
    });
  });

  el('cmcSignInForm').addEventListener('submit', async event => {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    setStatus('Signing in…');
    try {
      const result = await api('/api/auth/login', {
        username: form.get('username'),
        password: form.get('password')
      });
      activate(result.profile, 'Welcome back, ' + result.profile.displayName + '.');
    } catch (error) {
      setStatus(error.message, true);
    }
  });

  el('cmcRegisterForm').addEventListener('submit', async event => {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    setStatus('Creating your account…');
    try {
      const result = await api('/api/auth/register', {
        username: form.get('username'),
        displayName: form.get('displayName'),
        password: form.get('password')
      });
      activate(result.profile, 'Account created. Welcome to CUTE CHESS PIXEL!');
    } catch (error) {
      setStatus(error.message, true);
    }
  });

  el('cmcProfileForm').addEventListener('submit', async event => {
    event.preventDefault();
    setStatus('Saving profile…');
    try {
      const result = await api('/api/auth/profile', { displayName: el('cmcDisplayName').value });
      state.profile = result.profile;
      renderProfile();
      const nameInput = document.getElementById('onlineName');
      if (nameInput) nameInput.value = result.profile.displayName;
      const token = (() => { try { return localStorage.getItem('checkmateClubOnlineToken'); } catch (_) { return ''; } })();
      if (token) api('/api/auth/link-player', { token }).catch(() => {});
      setStatus('Profile updated.');
    } catch (error) {
      setStatus(error.message, true);
    }
  });

  el('cmcLogout').addEventListener('click', async () => {
    setStatus('Signing out…');
    try {
      let playerToken = '';
      try { playerToken = localStorage.getItem('checkmateClubOnlineToken') || ''; } catch (_) {}
      await api('/api/auth/logout', { playerToken });
      if (state.syncTimer) clearTimeout(state.syncTimer);
      state.syncTimer = null;
      pendingProgress = null;
      state.profile = null;
      renderProfile();
      overlay.classList.add('auth-required', 'show');
      showTab('signin');
      setStatus('You have signed out. Sign in or create an account to continue playing.');
    } catch (error) {
      setStatus(error.message, true);
    }
  });

  async function loadAccount() {
    try {
      const response = await fetchWithTimeout('/api/auth/me', { credentials: 'same-origin', cache: 'no-store' }, 12000);
      const data = await response.json().catch(() => ({}));
      if (!response.ok) {
        state.unavailable = true;
        setStatus(data.error || 'Account services are not ready yet.', true);
        return;
      }
      if (data.authenticated && data.profile) {
        activate(data.profile, 'Your account is signed in.');
        overlay.classList.remove('show');
      } else {
        overlay.classList.add('auth-required', 'show');
        showTab('signin');
        setStatus('Create your player account or sign in to unlock the game.');
      }
    } catch (_) {
      state.unavailable = true;
      overlay.classList.add('auth-required', 'show');
      showTab('signin');
      setStatus('Could not reach the account service. Online play stays locked until your account can be verified.', true);
    }
  }

  overlay.classList.add('auth-required', 'show');
  setStatus('Checking your player account…');
  loadAccount();
})();