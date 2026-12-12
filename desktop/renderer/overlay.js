const COMMANDS = [
  { id: 'nav-home', title: 'Home Overview', sub: '/dashboard', tag: '⌘1', run: () => window.cloverOverlay.navigate('/dashboard') },
  { id: 'nav-hub', title: 'Inbox & Hub', sub: 'Messages, Gmail sync & AI drafts', tag: '⌘4', run: () => window.cloverOverlay.navigate('/dashboard/hub') },
  { id: 'nav-pipeline', title: 'Projects Pipeline', sub: 'Kanban & active bookings', tag: '⌘2', run: () => window.cloverOverlay.navigate('/dashboard/pipeline') },
  { id: 'nav-calendar', title: 'Calendar & Schedule', sub: 'Shoots, calls & blocked dates', tag: '⌘3', run: () => window.cloverOverlay.navigate('/dashboard/calendar') },
  { id: 'nav-contacts', title: 'Contacts Directory', sub: 'Leads & clients', tag: '⌘5', run: () => window.cloverOverlay.navigate('/dashboard/contacts') },
  { id: 'nav-proposals', title: 'New Wedding Proposal', sub: 'Create & send custom proposal', tag: '⌘6', run: () => window.cloverOverlay.navigate('/dashboard/proposals') },
  { id: 'nav-galleries', title: 'Client Galleries', sub: 'Proofing, watermarks & delivery', tag: '⌘7', run: () => window.cloverOverlay.navigate('/dashboard/galleries') },
  { id: 'nav-store', title: 'Print Store & Orders', sub: 'Catalog, margins & print orders', tag: '⌘8', run: () => window.cloverOverlay.navigate('/dashboard/store') },
  { id: 'nav-finance', title: 'Finance & Legal', sub: 'Split invoices, contracts & expenses', tag: '⌘9', run: () => window.cloverOverlay.navigate('/dashboard/finance') },
  { id: 'nav-automations', title: 'Automations', sub: 'Studio follow-up workflows', tag: 'Route', run: () => window.cloverOverlay.navigate('/dashboard/automations') },
  { id: 'nav-reports', title: 'Reports & P&L Analytics', sub: 'Revenue vs expenses & lead ROI', tag: 'Route', run: () => window.cloverOverlay.navigate('/dashboard/reports') },
  { id: 'nav-web-settings', title: 'Clover Web Settings', sub: 'Integrations, domains & branding', tag: 'Route', run: () => window.cloverOverlay.navigate('/dashboard/settings') },
  { id: 'act-split', title: 'Toggle Split / Quick-Reference View', sub: 'Cycle Off → Studio Brief → Side-by-Side', tag: '⌘\\', run: () => { window.cloverOverlay.toggleSplitMode(); window.cloverOverlay.close(); } },
  { id: 'act-reload', title: 'Reload Current Workspace', sub: 'Refresh active Clover page', tag: '⌘R', run: () => { window.cloverOverlay.reload(); window.cloverOverlay.close(); } },
  { id: 'act-copy', title: 'Copy Current Clover URL', sub: 'Copy page link to clipboard', tag: '⌘⇧C', run: () => { window.cloverOverlay.copyCurrentUrl(); window.cloverOverlay.close(); } },
  { id: 'act-browser', title: 'Open Current Page in Default Browser', sub: 'Launch in Safari / Chrome', tag: 'Action', run: () => { window.cloverOverlay.openCurrentInBrowser(); window.cloverOverlay.close(); } },
  { id: 'act-refresh-alerts', title: 'Refresh Studio Alerts & Brief', sub: 'Poll /api/widget/summary now', tag: 'Action', run: () => { window.cloverOverlay.refreshAlerts(); window.cloverOverlay.close(); } },
  { id: 'act-check-updates', title: 'Check for App Updates', sub: 'Check GitHub Releases for a newer Clover build', tag: 'Update', run: () => { showSettingsView(); window.cloverOverlay.checkForUpdates(); } },
  { id: 'act-settings', title: 'Open Desktop Settings', sub: 'Base URL, secure widget token, updates & alerts', tag: '⌘,', run: () => showSettingsView() },
];

const backdrop = document.getElementById('backdrop');
const viewPalette = document.getElementById('view-palette');
const viewSettings = document.getElementById('view-settings');
const viewOffline = document.getElementById('view-offline');
const paletteInput = document.getElementById('palette-input');
const paletteList = document.getElementById('palette-list');

const inputBaseUrl = document.getElementById('input-base-url');
const inputWidgetToken = document.getElementById('input-widget-token');
const inputAlertsEnabled = document.getElementById('input-alerts-enabled');
const inputPollInterval = document.getElementById('input-poll-interval');
const tokenStatusBadge = document.getElementById('token-status-badge');
const widgetEmbeddedBadge = document.getElementById('widget-embedded-badge');
const btnAutoConnect = document.getElementById('btn-auto-connect');
const btnReloadWidget = document.getElementById('btn-reload-widget');
const btnClearToken = document.getElementById('btn-clear-token');
const updateVersionMeta = document.getElementById('update-version-meta');
const updateStatusBadge = document.getElementById('update-status-badge');
const updateProgressWrap = document.getElementById('update-progress-wrap');
const updateProgressFill = document.getElementById('update-progress-fill');
const updateErrorRow = document.getElementById('update-error-row');
const updateErrorText = document.getElementById('update-error-text');
const btnCheckUpdates = document.getElementById('btn-check-updates');
const btnRetryUpdate = document.getElementById('btn-retry-update');
const btnRestartUpdate = document.getElementById('btn-restart-update');
const settingsFeedback = document.getElementById('settings-feedback');
const offlineMessageEl = document.getElementById('offline-message');

let overlayState = null;
let activeIndex = 0;
let filteredCommands = [...COMMANDS];

function escapeHtml(str) {
  return String(str || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;');
}

function renderPalette() {
  const q = (paletteInput.value || '').trim().toLowerCase();
  filteredCommands = q
    ? COMMANDS.filter((c) => c.title.toLowerCase().includes(q) || c.sub.toLowerCase().includes(q))
    : [...COMMANDS];

  if (activeIndex >= filteredCommands.length) activeIndex = 0;

  if (filteredCommands.length === 0) {
    paletteList.innerHTML = `<div style="padding:24px;text-align:center;font-size:12.5px;color:#8c9099;">No matching pages or actions.</div>`;
    return;
  }

  paletteList.innerHTML = filteredCommands
    .map(
      (cmd, idx) => `
      <button class="palette-item ${idx === activeIndex ? 'active' : ''}" data-idx="${idx}">
        <div>
          <div class="palette-item-title">${escapeHtml(cmd.title)}</div>
          <div class="palette-item-sub">${escapeHtml(cmd.sub)}</div>
        </div>
        <span class="palette-tag">${escapeHtml(cmd.tag)}</span>
      </button>`
    )
    .join('');

  paletteList.querySelectorAll('.palette-item').forEach((el) => {
    el.addEventListener('mouseenter', () => {
      activeIndex = Number(el.getAttribute('data-idx') || 0);
      paletteList.querySelectorAll('.palette-item').forEach((node, i) => {
        node.classList.toggle('active', i === activeIndex);
      });
    });
    el.addEventListener('click', () => {
      const idx = Number(el.getAttribute('data-idx') || 0);
      if (filteredCommands[idx]) filteredCommands[idx].run();
    });
  });
}

function formatCheckedTime(iso) {
  if (!iso) return 'Not checked yet';
  try {
    const dt = new Date(iso);
    if (Number.isNaN(dt.getTime())) return 'Not checked yet';
    return `Last checked ${dt.toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' })}`;
  } catch {
    return 'Not checked yet';
  }
}

function hydrateUpdateUI(update) {
  if (!update || !updateVersionMeta || !updateStatusBadge) return;

  const ver = update.currentVersion || '1.0.0';
  updateVersionMeta.textContent = `Version ${ver} • ${formatCheckedTime(update.lastCheckedAt)}`;

  updateStatusBadge.classList.remove('ok', 'warn', 'err');
  updateProgressWrap?.classList.add('hidden');
  updateErrorRow?.classList.add('hidden');
  btnRestartUpdate?.classList.add('hidden');

  if (btnCheckUpdates) {
    btnCheckUpdates.disabled = update.phase === 'checking' || update.phase === 'downloading';
  }

  switch (update.phase) {
    case 'checking':
      updateStatusBadge.textContent = 'Checking…';
      updateStatusBadge.classList.add('warn');
      break;
    case 'available':
    case 'downloading': {
      const pct = typeof update.downloadPercent === 'number' ? update.downloadPercent : 0;
      updateStatusBadge.textContent = `Downloading (${pct}%)`;
      updateStatusBadge.classList.add('warn');
      if (updateProgressWrap && updateProgressFill) {
        updateProgressWrap.classList.remove('hidden');
        updateProgressFill.style.width = `${pct}%`;
      }
      break;
    }
    case 'ready': {
      const nextVer = update.availableVersion ? ` v${update.availableVersion}` : '';
      updateStatusBadge.textContent = `Ready to restart${nextVer}`;
      updateStatusBadge.classList.add('ok');
      btnRestartUpdate?.classList.remove('hidden');
      break;
    }
    case 'error':
      updateStatusBadge.textContent = 'Check failed';
      updateStatusBadge.classList.add('err');
      if (updateErrorRow && updateErrorText) {
        updateErrorText.textContent = update.errorMessage || 'Unable to check for updates.';
        updateErrorRow.classList.remove('hidden');
      }
      break;
    case 'unsupported':
      updateStatusBadge.textContent = 'Dev build';
      break;
    case 'up-to-date':
    case 'idle':
    default:
      updateStatusBadge.textContent = 'Up to date';
      updateStatusBadge.classList.add('ok');
      break;
  }
}

function hydrateSettings(settings, macWidget, update) {
  if (!settings) return;
  inputBaseUrl.value = settings.baseUrl || 'https://clover-crm.vercel.app';
  inputWidgetToken.value = '';
  inputAlertsEnabled.checked = Boolean(settings.alertsEnabled);
  inputPollInterval.value = String(settings.pollIntervalMinutes || 5);

  if (settings.hasWidgetToken) {
    tokenStatusBadge.textContent = `Encrypted (••••${settings.widgetTokenHint || '****'})`;
    tokenStatusBadge.classList.add('ok');
    btnClearToken.classList.remove('hidden');
  } else {
    tokenStatusBadge.textContent = 'Not configured';
    tokenStatusBadge.classList.remove('ok');
    btnClearToken.classList.add('hidden');
  }

  if (widgetEmbeddedBadge) {
    if (macWidget?.embedded) {
      widgetEmbeddedBadge.textContent = 'Built-in Widget Active';
      widgetEmbeddedBadge.classList.add('ok');
      btnReloadWidget?.classList.remove('hidden');
    } else if (macWidget?.supported) {
      widgetEmbeddedBadge.textContent = 'Dev Mode';
      widgetEmbeddedBadge.classList.remove('ok');
      btnReloadWidget?.classList.add('hidden');
    } else {
      widgetEmbeddedBadge.textContent = 'Desktop Alerts';
      widgetEmbeddedBadge.classList.remove('ok');
      btnReloadWidget?.classList.add('hidden');
    }
  }

  hydrateUpdateUI(update);
}

function showFeedback(text, isErr = false) {
  settingsFeedback.textContent = text;
  settingsFeedback.classList.toggle('error', isErr);
  settingsFeedback.classList.remove('hidden');
}

function showSettingsView() {
  viewPalette.classList.add('hidden');
  viewOffline.classList.add('hidden');
  viewSettings.classList.remove('hidden');
  settingsFeedback.classList.add('hidden');
  hydrateSettings(overlayState?.settings, overlayState?.macWidget, overlayState?.update);
}

function applyOverlayState(state) {
  overlayState = state;
  viewPalette.classList.add('hidden');
  viewSettings.classList.add('hidden');
  viewOffline.classList.add('hidden');
  settingsFeedback.classList.add('hidden');

  if (state.mode === 'palette') {
    viewPalette.classList.remove('hidden');
    paletteInput.value = '';
    activeIndex = 0;
    renderPalette();
    setTimeout(() => paletteInput.focus(), 20);
  } else if (state.mode === 'settings') {
    viewSettings.classList.remove('hidden');
    hydrateSettings(state.settings, state.macWidget, state.update);
  } else if (state.mode === 'offline') {
    viewOffline.classList.remove('hidden');
    offlineMessageEl.textContent =
      state.offlineMessage ||
      'Unable to reach Clover. Check your internet connection and retry.';
  }
}

paletteInput.addEventListener('input', () => {
  activeIndex = 0;
  renderPalette();
});

paletteInput.addEventListener('keydown', (e) => {
  if (e.key === 'ArrowDown') {
    e.preventDefault();
    if (filteredCommands.length > 0) {
      activeIndex = (activeIndex + 1) % filteredCommands.length;
      renderPalette();
    }
  } else if (e.key === 'ArrowUp') {
    e.preventDefault();
    if (filteredCommands.length > 0) {
      activeIndex = (activeIndex - 1 + filteredCommands.length) % filteredCommands.length;
      renderPalette();
    }
  } else if (e.key === 'Enter') {
    e.preventDefault();
    if (filteredCommands[activeIndex]) filteredCommands[activeIndex].run();
  }
});

backdrop.addEventListener('click', (e) => {
  if (e.target === backdrop && overlayState?.mode !== 'offline') {
    window.cloverOverlay.close();
  }
});

document.getElementById('btn-close-palette').onclick = () => window.cloverOverlay.close();
document.getElementById('btn-close-settings').onclick = () => window.cloverOverlay.close();
document.getElementById('btn-cancel-settings').onclick = () => window.cloverOverlay.close();

document.getElementById('btn-save-settings').onclick = async () => {
  const patch = {
    baseUrl: inputBaseUrl.value.trim(),
    alertsEnabled: inputAlertsEnabled.checked,
    pollIntervalMinutes: Number(inputPollInterval.value) || 5,
  };
  if (inputWidgetToken.value.trim()) {
    patch.widgetToken = inputWidgetToken.value.trim();
  }
  const res = await window.cloverOverlay.saveSettings(patch);
  if (res.ok) {
    hydrateSettings(res.settings, overlayState?.macWidget);
    showFeedback(
      res.widgetSynced
        ? 'Settings saved securely and synced to your macOS Desktop Widget.'
        : 'Desktop settings saved securely.'
    );
  } else {
    showFeedback(res.error || 'Could not save settings.', true);
  }
};

btnAutoConnect.onclick = async () => {
  btnAutoConnect.disabled = true;
  showFeedback('Connecting using your signed-in Clover session…');
  try {
    const res = await window.cloverOverlay.autoConnectWidget();
    if (res.ok) {
      hydrateSettings(res.settings, overlayState?.macWidget);
      const studio = res.summary?.studioName || 'Clover Studio';
      const pending = res.summary?.pendingInquiries?.totalCount || 0;
      const upcoming = res.summary?.calendar?.upcomingCount || 0;
      showFeedback(
        res.widgetSynced
          ? `Connected to ${studio} and synced your macOS Desktop Widget! (${pending} pending • ${upcoming} upcoming)`
          : `Connected to ${studio}! (${pending} pending • ${upcoming} upcoming)`
      );
    } else {
      showFeedback(res.error || 'Could not auto-connect.', true);
    }
  } finally {
    btnAutoConnect.disabled = false;
  }
};

if (btnReloadWidget) {
  btnReloadWidget.onclick = async () => {
    showFeedback('Refreshing macOS Desktop Widget…');
    const res = await window.cloverOverlay.reloadDesktopWidget();
    if (res.ok) {
      showFeedback('macOS Desktop Widget refreshed.');
    } else {
      showFeedback(res.error || 'Could not refresh desktop widget.', true);
    }
  };
}

btnClearToken.onclick = async () => {
  const res = await window.cloverOverlay.saveSettings({ clearWidgetToken: true });
  if (res.ok) {
    hydrateSettings(res.settings, overlayState?.macWidget, overlayState?.update);
    showFeedback('Widget token removed from OS secure storage and macOS Widget.');
  }
};

if (btnCheckUpdates) {
  btnCheckUpdates.onclick = async () => {
    const next = await window.cloverOverlay.checkForUpdates();
    hydrateUpdateUI(next);
  };
}

if (btnRetryUpdate) {
  btnRetryUpdate.onclick = async () => {
    const next = await window.cloverOverlay.checkForUpdates();
    hydrateUpdateUI(next);
  };
}

if (btnRestartUpdate) {
  btnRestartUpdate.onclick = () => {
    window.cloverOverlay.installUpdate();
  };
}

document.getElementById('btn-test-conn').onclick = async () => {
  showFeedback('Testing /api/widget/summary connection…');
  const res = await window.cloverOverlay.testConnection();
  if (res.ok && res.summary) {
    showFeedback(
      `Connected to ${res.summary.studioName}! ${res.summary.pendingInquiries?.totalCount || 0} pending inquiries • ${res.summary.calendar?.upcomingCount || 0} upcoming events.`
    );
  } else {
    showFeedback(res.error || 'Connection test failed.', true);
  }
};

document.getElementById('btn-retry-offline').onclick = () => window.cloverOverlay.reload();
document.getElementById('btn-offline-settings').onclick = () => showSettingsView();

window.cloverOverlay.onStateChange(applyOverlayState);
window.cloverOverlay.getState().then(applyOverlayState);
