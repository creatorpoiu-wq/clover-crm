const QUICK_ROUTES = [
  { label: 'Home', path: '/dashboard', exact: true },
  { label: 'Projects', path: '/dashboard/pipeline' },
  { label: 'Calendar', path: '/dashboard/calendar' },
  { label: 'Inbox', path: '/dashboard/hub' },
  { label: 'Contacts', path: '/dashboard/contacts' },
  { label: 'Proposals', path: '/dashboard/proposals' },
  { label: 'Galleries', path: '/dashboard/galleries' },
  { label: 'Store', path: '/dashboard/store' },
  { label: 'Finance', path: '/dashboard/finance' },
];

const quickNavEl = document.getElementById('quick-nav');
const btnBack = document.getElementById('btn-back');
const btnForward = document.getElementById('btn-forward');
const btnReload = document.getElementById('btn-reload');
const btnPalette = document.getElementById('btn-palette');
const btnSettings = document.getElementById('btn-settings');
const btnUpdatePill = document.getElementById('btn-update-pill');
const updatePillLabel = document.getElementById('update-pill-label');
const btnSplitBrief = document.getElementById('btn-split-brief');
const btnSplitDual = document.getElementById('btn-split-dual');
const loadingBar = document.getElementById('loading-bar');
const splitPanel = document.getElementById('split-panel');
const secondaryHeader = document.getElementById('secondary-header');
const secondarySelect = document.getElementById('secondary-route-select');
const briefContainer = document.getElementById('brief-container');
const briefStudioName = document.getElementById('brief-studio-name');
const briefBody = document.getElementById('brief-body');
const splashHost = document.getElementById('clover-splash');
const loginHost = document.getElementById('clover-login');

const splashController = window.CloverSplashScreen
  ? window.CloverSplashScreen.mount(splashHost, { version: '1.0.0' })
  : null;

const loginController = window.CloverLoginScreen
  ? window.CloverLoginScreen.mount(loginHost, {
      onSignIn: (payload) => window.cloverShell.authSignIn(payload),
      onSignUp: (payload) => window.cloverShell.authSignUp(payload),
      onForgotPassword: (payload) => window.cloverShell.authForgotPassword(payload),
      onGoogleSignIn: () => window.cloverShell.authGoogleSignIn(),
      onOpenSettings: () => window.cloverShell.openSettings(),
    })
  : null;

let latestState = null;
let lastAuthPhase = 'splash';

function escapeHtml(str) {
  return String(str || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function renderQuickNav(currentPath) {
  quickNavEl.innerHTML = '';
  for (const r of QUICK_ROUTES) {
    const btn = document.createElement('button');
    btn.className = 'nav-pill';
    const isActive = r.exact
      ? currentPath === r.path || currentPath === '/'
      : currentPath.startsWith(r.path);
    if (isActive) btn.classList.add('active');
    btn.textContent = r.label;
    btn.onclick = () => window.cloverShell.navigate(r.path);
    quickNavEl.appendChild(btn);
  }
}

function renderBrief(state) {
  const { summary, settings, summaryError } = state;
  briefStudioName.textContent = summary?.studioName || 'Clover Studio';

  if (!settings.hasWidgetToken) {
    briefBody.innerHTML = `
      <div class="brief-card">
        <div class="brief-card-title">Connect Live Studio Brief</div>
        <p class="brief-empty" style="margin:8px 0 0;line-height:1.5;">
          Paste your read-only Clover Widget Token in Desktop Settings to stream live Pending Inquiries, Calendar Events, and OS Alerts right here.
        </p>
        <button id="brief-open-settings" class="connect-cta">Open Desktop Settings</button>
      </div>
    `;
    const btn = document.getElementById('brief-open-settings');
    if (btn) btn.onclick = () => window.cloverShell.openSettings();
    return;
  }

  if (!summary) {
    briefBody.innerHTML = `
      <div class="brief-card">
        <div class="brief-card-title">Studio Brief</div>
        <div class="brief-empty">${escapeHtml(summaryError || 'Loading live studio data…')}</div>
      </div>
    `;
    return;
  }

  const inqItems = (summary.pendingInquiries?.items || []).slice(0, 4);
  const calItems = (summary.calendar?.items || []).slice(0, 4);
  const notifItems = (summary.notifications?.items || []).slice(0, 4);

  briefBody.innerHTML = `
    ${summaryError ? `<div class="brief-card" style="background:#fef3c7;border-color:#fde68a;font-size:11px;color:#92400e;">${escapeHtml(summaryError)}</div>` : ''}

    <div class="brief-card">
      <div class="brief-card-head">
        <span class="brief-card-title">Pending Inquiries</span>
        <span class="brief-badge">${summary.pendingInquiries?.totalCount || 0}</span>
      </div>
      ${
        inqItems.length === 0
          ? `<div class="brief-empty">No open leads waiting for follow-up.</div>`
          : inqItems
              .map(
                (i) => `
            <button class="brief-row" data-link="${escapeHtml(i.deepLink || '/dashboard/hub')}">
              <div class="brief-row-title">${escapeHtml(i.clientName)}</div>
              <div class="brief-row-sub">${escapeHtml(i.inquiryType)}${i.eventDate ? ` • ${escapeHtml(i.eventDate)}` : ''} • ${escapeHtml(i.status)}</div>
            </button>`
              )
              .join('')
      }
    </div>

    <div class="brief-card">
      <div class="brief-card-head">
        <span class="brief-card-title">Upcoming Calendar</span>
        <span class="brief-badge">${summary.calendar?.upcomingCount || 0}</span>
      </div>
      ${
        calItems.length === 0
          ? `<div class="brief-empty">No upcoming shoots or calls.</div>`
          : calItems
              .map(
                (ev) => `
            <button class="brief-row" data-link="${escapeHtml(ev.deepLink || '/dashboard/calendar')}">
              <div class="brief-row-title">${escapeHtml(ev.title)}</div>
              <div class="brief-row-sub">${escapeHtml(ev.startAt.slice(0, 10))}${ev.location ? ` • ${escapeHtml(ev.location)}` : ''}</div>
            </button>`
              )
              .join('')
      }
    </div>

    <div class="brief-card">
      <div class="brief-card-head">
        <span class="brief-card-title">Notifications</span>
        <span class="brief-badge ${(summary.notifications?.unreadCount || 0) > 0 ? 'alert' : ''}">${summary.notifications?.unreadCount || 0}</span>
      </div>
      ${
        notifItems.length === 0
          ? `<div class="brief-empty">All caught up.</div>`
          : notifItems
              .map(
                (n) => `
            <button class="brief-row" data-link="${escapeHtml(n.deepLink || '/dashboard')}">
              <div class="brief-row-title">${escapeHtml(n.title)}</div>
              <div class="brief-row-sub">${escapeHtml(n.message)}</div>
            </button>`
              )
              .join('')
      }
    </div>
  `;

  briefBody.querySelectorAll('.brief-row').forEach((el) => {
    el.addEventListener('click', () => {
      const link = el.getAttribute('data-link') || '/dashboard';
      window.cloverShell.navigate(link);
    });
  });
}

function applyAuthPhase(state) {
  const phase = state.authPhase || 'authenticated';
  if (state.appVersion && splashController) {
    splashController.setVersion(state.appVersion);
  }

  if (phase === 'splash') {
    document.body.classList.add('auth-active');
    document.body.style.background = '#35885B';
    splashController?.show();
    loginController?.hide();
  } else if (phase === 'login') {
    document.body.classList.add('auth-active');
    document.body.style.background = '#FAF9F6';
    if (lastAuthPhase !== 'login') {
      loginController?.show(state.lastEmail || '');
      splashController?.hideSmooth();
    }
  } else {
    document.body.classList.remove('auth-active');
    document.body.style.background = '#FAF9F6';
    if (lastAuthPhase !== 'authenticated') {
      loginController?.hide();
      loginController?.reset();
      splashController?.hideSmooth();
    }
  }

  lastAuthPhase = phase;
}

function applyState(state) {
  latestState = state;
  if (state.platform === 'darwin') {
    document.body.classList.add('platform-darwin');
  }

  applyAuthPhase(state);

  btnBack.disabled = !state.canGoBack;
  btnForward.disabled = !state.canGoForward;
  loadingBar.classList.toggle('active', Boolean(state.isLoading));

  renderUpdatePill(state.update);
  renderQuickNav(state.currentPath || '/dashboard');

  const mode = state.settings?.splitMode || 'off';
  const wideEnough = window.innerWidth >= 960;
  btnSplitBrief.classList.toggle('active', mode === 'brief');
  btnSplitDual.classList.toggle('active', mode === 'secondary');

  if (mode !== 'off' && wideEnough) {
    splitPanel.classList.remove('hidden');
    if (mode === 'brief') {
      briefContainer.classList.remove('hidden');
      secondaryHeader.classList.add('hidden');
      renderBrief(state);
    } else {
      briefContainer.classList.add('hidden');
      secondaryHeader.classList.remove('hidden');
      secondarySelect.value = state.settings?.secondaryPath || '/dashboard/calendar';
    }
  } else {
    splitPanel.classList.add('hidden');
  }
}

function renderUpdatePill(update) {
  if (!btnUpdatePill || !updatePillLabel) return;
  if (!update) {
    btnUpdatePill.classList.add('hidden');
    return;
  }

  if (update.phase === 'ready') {
    const ver = update.availableVersion ? `v${update.availableVersion} · ` : '';
    updatePillLabel.textContent = `Update available · Restart`;
    btnUpdatePill.title = `Clover ${ver}is ready. Click to restart and install.`;
    btnUpdatePill.classList.remove('hidden', 'downloading');
  } else if (update.phase === 'downloading' || update.phase === 'available') {
    const pct = typeof update.downloadPercent === 'number' ? ` (${update.downloadPercent}%)` : '';
    updatePillLabel.textContent = `Downloading update${pct}`;
    btnUpdatePill.title = 'Clover is downloading an update silently in the background.';
    btnUpdatePill.classList.remove('hidden');
    btnUpdatePill.classList.add('downloading');
  } else {
    btnUpdatePill.classList.add('hidden');
  }
}

btnBack.onclick = () => window.cloverShell.goBack();
btnForward.onclick = () => window.cloverShell.goForward();
btnReload.onclick = () => window.cloverShell.reload();
btnPalette.onclick = () => window.cloverShell.openCommandPalette();
btnSettings.onclick = () => window.cloverShell.openSettings();
if (btnUpdatePill) {
  btnUpdatePill.onclick = () => {
    if (latestState?.update?.phase === 'ready') {
      window.cloverShell.installUpdate();
    } else {
      window.cloverShell.openSettings();
    }
  };
}

btnSplitBrief.onclick = () => {
  const next = latestState?.settings?.splitMode === 'brief' ? 'off' : 'brief';
  window.cloverShell.setSplitMode(next);
};

btnSplitDual.onclick = () => {
  const next = latestState?.settings?.splitMode === 'secondary' ? 'off' : 'secondary';
  window.cloverShell.setSplitMode(next);
};

document.getElementById('btn-close-split-1').onclick = () => window.cloverShell.setSplitMode('off');
document.getElementById('btn-close-split-2').onclick = () => window.cloverShell.setSplitMode('off');
document.getElementById('btn-refresh-brief').onclick = () => window.cloverShell.refreshSummary();

secondarySelect.onchange = () => {
  window.cloverShell.setSecondaryPath(secondarySelect.value);
};

window.addEventListener('resize', () => {
  if (latestState) applyState(latestState);
});

window.cloverShell.onStateChange(applyState);
window.cloverShell.getInitialState().then(applyState);
