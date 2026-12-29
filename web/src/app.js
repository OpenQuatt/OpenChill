import qrcode from 'qrcode-generator';

const SENSOR_ID = 'text_sensor/Koppelcode (OpenQuatt)';
const USAGE_SWITCH_ID = 'switch/Usage statistics';
const USAGE_SWITCH_URL = '/switch/Usage%20statistics';
const CONFIRMATION_URL = '/openchill-usage-confirmation';
const NATIVE_URL = 'https://oi.esphome.io/v3/www.js';
const THEME_KEY = 'openchill-theme';

qrcode.stringToBytes = (value) => Array.from(new TextEncoder().encode(value));

document.documentElement.lang = 'nl';
document.title = 'OpenChill';
const viewport = document.createElement('meta');
viewport.name = 'viewport';
viewport.content = 'width=device-width, initial-scale=1';
document.head.append(viewport);

const originalNative = document.querySelector('esp-app');
if (originalNative) originalNative.remove();

const root = document.createElement('div');
root.id = 'openchill';
root.innerHTML = `
  <div id="app-content" inert aria-busy="true">
  <header class="topbar">
    <div class="brand">
      <strong>Open<span>Chill</span></strong>
      <p class="subtitle">Lokaal inzicht in je Chill-controller.</p>
    </div>
    <div class="topbar-actions">
      <button id="theme" type="button"></button>
      <button id="surface" type="button" aria-label="Open standaardinterface" title="Open standaardinterface" aria-pressed="false"><svg viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path d="M11.999.311c-.384 0-.769.146-1.06.437l-9.878 9.88C.478 11.21 0 12.364 0 13.189v9c0 .825.675 1.5 1.5 1.5h5.899V8.755a.6.6 0 0 1 .6-.6h8a.6.6 0 0 1 .6.6v2.4a.6.6 0 0 1-.6.6h-5v1.2h5a.6.6 0 0 1 .6.6v2.4a.6.6 0 0 1-.6.6h-5v1.2h5a.6.6 0 0 1 .6.6v2.4a.6.6 0 0 1-.6.6h-5.6a.6.6 0 1 1 0-1.2h5v-1.2h-5a.6.6 0 0 1-.6-.6v-2.4a.6.6 0 0 1 .6-.6h5v-1.2h-5a.6.6 0 0 1-.6-.6v-2.4a.6.6 0 0 1 .6-.6h5v-1.2H8.6v14.334h13.9c.825 0 1.5-.675 1.5-1.5v-9c0-.825-.478-1.978-1.061-2.561l-9.88-9.88A1.5 1.5 0 0 0 12 .311"/></svg></button>
    </div>
  </header>
  <main>
    <div class="heading">
      <nav id="tabs" class="tabs" role="tablist" aria-label="Pagina's">
        <button id="overview-tab" class="tab" type="button" role="tab" aria-selected="true" aria-controls="overview-panel" tabindex="0"><span aria-hidden="true">▦</span> Overzicht</button>
        <button id="settings-tab" class="tab" type="button" role="tab" aria-selected="false" aria-controls="settings-panel" tabindex="-1"><span aria-hidden="true">◇</span> Instellingen</button>
      </nav>
      <span id="connection" class="connection" role="status" aria-live="polite">Verbinden met controller…</span>
    </div>
    <p id="confirmation-load-error" class="error" role="alert" hidden>De bevestigingsstatus kon niet worden gelezen. Opnieuw proberen…</p>
    <div id="overview-panel" role="tabpanel" aria-labelledby="overview-tab">
    <section id="dashboard" aria-labelledby="pairing-title">
      <article class="card">
        <div><h2 id="pairing-title">Koppelen met OpenQuatt</h2>
        <p class="eyebrow">Koppelcode (OpenQuatt)</p>
        <p id="pairing-code" class="code" aria-live="polite">Onbekend</p>
        <p class="hint">Vul deze code in bij Chill toevoegen in OpenQuatt.</p>
        <p id="pairing-qr-error" class="error" role="alert" hidden>De QR-code kon niet worden gemaakt. Gebruik de koppelcode hierboven.</p></div>
        <svg id="pairing-qr" role="img" aria-label="QR-code met de koppelcode" hidden></svg>
      </article>
    </section>
    <section class="fallback" aria-labelledby="fallback-title" hidden>
      <h2 id="fallback-title">Standaard ESPHome-interface</h2>
      <p>De standaardinterface heeft internet nodig om te laden en bevat ook bediening en firmwarefuncties.</p>
      <p id="fallback-error" class="error" role="alert" hidden></p>
      <div id="native"></div>
    </section>
    </div>
    <section id="settings-panel" class="sharing card" role="tabpanel" aria-labelledby="settings-tab" hidden>
      <p class="sharing-eyebrow">Privacy</p>
      <h1>Vrijwillig gegevens delen</h1>
      <p class="sharing-intro">Help OpenChill verbeteren door technische gegevens te delen. Je kiest zelf of je dit wilt delen.</p>
      <div class="sharing-option">
        <div class="sharing-header">
          <div class="sharing-heading"><span class="sharing-icon" aria-hidden="true"><svg class="oq-ot" viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path d="M4 19V5"></path><path d="M20 19H4"></path><rect x="7" y="11" width="3" height="5" rx="1"></rect><rect x="12" y="7" width="3" height="9" rx="1"></rect><rect x="17" y="3" width="3" height="13" rx="1"></rect></svg></span><div>
            <h2>Technische statistieken delen</h2>
            <p>Help OpenChill stabieler en betrouwbaarder te maken met technische systeeminformatie.</p>
          </div></div>
          <div class="switch-control">
            <span id="usage-status" aria-live="polite">Onbekend</span>
            <button id="usage-switch" class="switch" type="button" role="switch" aria-label="Technische statistieken delen" aria-checked="false" disabled><span></span></button>
          </div>
        </div>
        <p id="usage-error" class="error" role="alert" hidden></p>
        <div class="sharing-details">
          <h3>Welke gegevens worden gedeeld?</h3>
          <p class="sharing-notice">Delen staat standaard aan. Er worden pas gegevens verzonden nadat je je keuze hebt bevestigd. Uitzetten stopt het delen.</p>
          <div class="sharing-columns">
            <div>
              <h4>▥ &nbsp;Gegevens</h4>
              <dl class="sharing-list">
                <dt>Installatie</dt><dd>Een willekeurig OpenChill-installatie-ID en, indien ontvangen, het installatie-ID van de gekoppelde OpenQuatt</dd>
                <dt>Hardware</dt><dd>Revisie, batch en serienummer</dd>
                <dt>Software</dt><dd>Firmwareversie, bericht-ID, tijdstip, uptime en herstartreden</dd>
                <dt>Diagnose</dt><dd>Loopduur, chiptemperatuur, geheugen, wifi-signaalsterkte en verbinding met OpenQuatt</dd>
              </dl>
            </div>
            <div class="sharing-aside">
              <h4>◷ &nbsp;Hoe vaak?</h4>
              <p>Staat delen aan, dan volgt ongeveer anderhalve minuut na het verbinden een bericht en daarna ongeveer elk uur. Na bevestigen of opnieuw aanzetten kan het eerste bericht direct volgen.</p>
              <div class="sharing-why"><h4>ⓘ &nbsp;Waarom?</h4><p>Technische informatie kan helpen om problemen op te sporen en OpenChill te verbeteren.</p></div>
            </div>
          </div>
          <details class="sharing-example"><summary>Voorbeeld van het verzonden bericht (JSON)</summary><pre>{
  "installation_id": "12345678-1234-4123-8123-123456789abc",
  "openquatt_installation_id": "87654321-4321-4321-8321-cba987654321",
  "message_id": "12345678-1234-4123-8123-123456789def",
  "firmware_version": "0.4.8",
  "timestamp_s": 1797852849,
  "uptime_s": 3704,
  "heap_free_b": 111347,
  "heap_min_free_b": 40060,
  "heap_largest_block_b": 57344,
  "psram_free_b": 5019696,
  "loop_time_ms": 10,
  "esp_internal_temp_c": 37.1,
  "wifi_rssi_dbm": -53,
  "reset_reason": "software",
  "hardware_revision": "1.0 (batch 2)",
  "hardware_serial": 42,
  "openquatt_connected": true
}</pre></details>
          <p class="sharing-footnote">Dit voorbeeld bevat fictieve gegevens en is geen daadwerkelijk verzonden bericht.</p>
        </div>
      </div>
    </section>
  </main>
  </div>
  <div id="initial-loading" class="loading-backdrop" role="status" aria-live="polite" tabindex="-1">
    <div class="loading-dialog">
      <p class="loading-kicker">OpenChill</p>
      <h1>OpenChill laden</h1>
      <p>We wachten tot de gegevens zijn geladen, zodat de interface niet half gevuld verschijnt. Dit kan enkele seconden duren.</p>
      <div class="loading-status">
        <span class="loading-spinner" aria-hidden="true"></span>
        <div><strong>Eerste synchronisatie</strong><span>De gegevens op dit scherm worden klaargezet.</span></div>
      </div>
    </div>
  </div>
  <div id="usage-confirmation" class="loading-backdrop" role="dialog" aria-modal="true" aria-labelledby="confirmation-title" aria-describedby="confirmation-description" tabindex="-1" hidden>
    <div class="loading-dialog">
      <p class="loading-kicker">Privacy</p>
      <h1 id="confirmation-title">Technische statistieken delen</h1>
      <p id="confirmation-description">Delen staat standaard aan, maar er wordt nog niets verzonden. OpenChill verstuurt ongeveer elk uur een bericht met statistieken over de werking. Deze informatie helpt OpenChill te verbeteren. Je kunt je keuze later wijzigen bij Instellingen.</p>
      <p id="confirmation-status" aria-live="polite"></p>
      <p id="confirmation-read-error" class="error" role="alert" hidden>De bevestigingsstatus kon niet worden gelezen. Opnieuw proberen…</p>
      <p id="confirmation-error" class="error" role="alert" hidden></p>
      <div class="confirmation-actions">
        <button id="confirmation-on" type="button">Aan laten staan</button>
        <button id="confirmation-off" type="button">Uitzetten</button>
      </div>
    </div>
  </div>`;
document.body.append(root);

const appContent = root.querySelector('#app-content');
const initialLoading = root.querySelector('#initial-loading');
const themeButton = root.querySelector('#theme');
const surfaceButton = root.querySelector('#surface');
const connection = root.querySelector('#connection');
const code = root.querySelector('#pairing-code');
const pairingQr = root.querySelector('#pairing-qr');
const pairingQrError = root.querySelector('#pairing-qr-error');
const dashboard = root.querySelector('#dashboard');
const fallback = root.querySelector('.fallback');
const nativeContainer = root.querySelector('#native');
const fallbackError = root.querySelector('#fallback-error');
const tabs = root.querySelector('#tabs');
const tabButtons = [...tabs.querySelectorAll('[role="tab"]')];
const usageSwitch = root.querySelector('#usage-switch');
const usageStatus = root.querySelector('#usage-status');
const usageError = root.querySelector('#usage-error');
const confirmationDialog = root.querySelector('#usage-confirmation');
const confirmationOn = root.querySelector('#confirmation-on');
const confirmationOff = root.querySelector('#confirmation-off');
const confirmationStatus = root.querySelector('#confirmation-status');
const confirmationError = root.querySelector('#confirmation-error');
const confirmationReadError = root.querySelector('#confirmation-read-error');
const confirmationLoadError = root.querySelector('#confirmation-load-error');
let source = null;
let watchdog;
let retryTimer;
let nativeOpen = false;
let loadPromise;
let surfaceRevision = 0;
let currentPairingValue = null;
let usageValue = null;
let usagePending = null;
let usageTimer;
let usageRevision = 0;
let initialLoadingDone = false;
let initialPairingReceived = false;
let initialUsageReceived = false;
let initialLoadingTimer;
let confirmationValue = null;
let confirmationPending = null;
let confirmationTimer;
let confirmationPollTimer;
let confirmationRevision = 0;
let confirmationPollController;
let confirmationInterrupted = false;

function renderConfirmation() {
  const visible = initialLoadingDone && confirmationValue === false && usageValue !== null;
  const unavailable = usageValue === null || confirmationPending !== null;
  if (!confirmationDialog.hidden && unavailable &&
      (document.activeElement === confirmationOn || document.activeElement === confirmationOff))
    confirmationDialog.focus();
  confirmationOn.textContent = usageValue === false ? 'Inschakelen' : 'Aan laten staan';
  confirmationOff.textContent = usageValue === false ? 'Uit laten staan' : 'Uitzetten';
  confirmationOn.disabled = unavailable;
  confirmationOff.disabled = unavailable;
  if (visible && confirmationDialog.hidden) {
    confirmationDialog.hidden = false;
    appContent.setAttribute('inert', '');
    appContent.setAttribute('aria-busy', 'true');
    confirmationOn.focus();
  } else if (confirmationValue === true && !confirmationDialog.hidden) {
    confirmationDialog.hidden = true;
    appContent.removeAttribute('inert');
    appContent.removeAttribute('aria-busy');
    root.querySelector('#overview-tab').focus();
  }
  confirmationStatus.textContent = confirmationPending
    ? confirmationPending.uncertain ? 'De reactie is onduidelijk. De controllerstatus wordt gecontroleerd…' : 'Je keuze wordt opgeslagen…'
    : confirmationInterrupted ? 'Verbinding verbroken. De controllerstatus wordt opnieuw gecontroleerd…'
    : usageValue === null ? 'Wachten op verbinding met de controller…'
      : `Technische statistieken staan nu ${usageValue ? 'aan' : 'uit'}.`;
}

function resetConfirmation() {
  confirmationRevision++;
  clearTimeout(confirmationPollTimer);
  if (confirmationPollController) confirmationPollController.abort();
  clearTimeout(confirmationTimer);
  if (confirmationPending) confirmationInterrupted = true;
  confirmationPending = null;
  confirmationValue = null;
  renderConfirmation();
}

async function pollConfirmation(revision) {
  const controller = new AbortController();
  confirmationPollController = controller;
  const timeout = setTimeout(() => controller.abort(), 8000);
  try {
    const response = await fetch(CONFIRMATION_URL, { cache: 'no-store', signal: controller.signal });
    if (!response.ok) throw new Error(`HTTP ${response.status}`);
    const data = await response.json();
    if (typeof data.confirmed !== 'boolean') throw new Error('Ongeldige bevestigingsstatus');
    if (revision !== confirmationRevision) return;
    confirmationLoadError.hidden = true;
    confirmationReadError.hidden = true;
    confirmationValue = data.confirmed;
    if (confirmationValue) {
      clearTimeout(confirmationTimer);
      confirmationPending = null;
      confirmationError.hidden = true;
    } else if (confirmationInterrupted) {
      confirmationError.textContent = 'Je keuze is nog niet bevestigd. Controleer de stand en probeer opnieuw.';
      confirmationError.hidden = false;
    }
    confirmationInterrupted = false;
    renderConfirmation();
  } catch (error) {
    if (revision !== confirmationRevision) return;
    console.error('Bevestigingsstatus kon niet worden gelezen:', error);
    confirmationLoadError.hidden = false;
    confirmationReadError.hidden = false;
  } finally {
    clearTimeout(timeout);
    if (confirmationPollController === controller) confirmationPollController = null;
  }
  if (revision === confirmationRevision && confirmationValue !== true)
    confirmationPollTimer = setTimeout(() => pollConfirmation(revision), 2000);
}

async function submitConfirmation(pending) {
  if (confirmationPending !== pending || pending.confirming) return;
  pending.confirming = true;
  try {
    const response = await fetch(CONFIRMATION_URL, { method: 'POST' });
    if (!response.ok) throw new Error(`HTTP ${response.status}`);
  } catch (error) {
    if (confirmationPending !== pending) return;
    console.error('Bevestigingsaanvraag niet bevestigd; opgeslagen status wordt gecontroleerd:', error);
    pending.uncertain = true;
    renderConfirmation();
  }
}

async function chooseUsage(target) {
  if (usageValue === null || confirmationPending) return;
  const pending = { target, confirming: false };
  confirmationPending = pending;
  confirmationError.hidden = true;
  renderConfirmation();
  confirmationTimer = setTimeout(() => {
    if (confirmationPending !== pending) return;
    confirmationError.textContent = 'Je keuze is nog niet bevestigd. Controleer de verbinding en probeer opnieuw.';
    confirmationError.hidden = false;
    confirmationPending = null;
    renderConfirmation();
    connect();
  }, 10000);
  if (usageValue === target) {
    await submitConfirmation(pending);
    return;
  }
  try {
    const response = await fetch(`${USAGE_SWITCH_URL}/${target ? 'turn_on' : 'turn_off'}`, { method: 'POST' });
    if (!response.ok) throw new Error(`HTTP ${response.status}`);
  } catch (error) {
    if (confirmationPending !== pending) return;
    console.error('Schakelaanvraag niet bevestigd; controllerstatus wordt gecontroleerd:', error);
    pending.uncertain = true;
    renderConfirmation();
  }
}

confirmationOn.addEventListener('click', () => chooseUsage(true));
confirmationOff.addEventListener('click', () => chooseUsage(false));
confirmationDialog.addEventListener('keydown', (event) => {
  if (event.key !== 'Tab') return;
  const buttons = [confirmationOn, confirmationOff].filter((button) => !button.disabled);
  if (!buttons.length) {
    event.preventDefault();
    return;
  }
  if (document.activeElement === confirmationDialog) {
    event.preventDefault();
    buttons[event.shiftKey ? buttons.length - 1 : 0].focus();
  } else if (event.shiftKey && document.activeElement === buttons[0]) {
    event.preventDefault();
    buttons[buttons.length - 1].focus();
  } else if (!event.shiftKey && document.activeElement === buttons[buttons.length - 1]) {
    event.preventDefault();
    buttons[0].focus();
  }
});

function finishInitialLoading() {
  if (initialLoadingDone) return;
  initialLoadingDone = true;
  clearTimeout(initialLoadingTimer);
  appContent.removeAttribute('inert');
  appContent.removeAttribute('aria-busy');
  const restoreFocus = initialLoading.contains(document.activeElement);
  initialLoading.hidden = true;
  if (restoreFocus) root.querySelector('#overview-tab').focus();
  renderConfirmation();
}

function resetInitialValues() {
  if (initialLoadingDone) return;
  initialPairingReceived = false;
  initialUsageReceived = false;
}

initialLoading.focus();
initialLoadingTimer = setTimeout(finishInitialLoading, 15000);

function selectTab(tab) {
  for (const button of tabButtons) {
    const selected = button === tab;
    button.setAttribute('aria-selected', String(selected));
    button.tabIndex = selected ? 0 : -1;
    root.querySelector(`#${button.getAttribute('aria-controls')}`).hidden = !selected;
  }
}

for (const tab of tabButtons) {
  tab.addEventListener('click', () => selectTab(tab));
  tab.addEventListener('keydown', (event) => {
    if (!['ArrowLeft', 'ArrowRight', 'Home', 'End'].includes(event.key)) return;
    event.preventDefault();
    const index = tabButtons.indexOf(tab);
    const next = event.key === 'Home' ? 0 : event.key === 'End' ? tabButtons.length - 1
      : (index + (event.key === 'ArrowRight' ? 1 : -1) + tabButtons.length) % tabButtons.length;
    selectTab(tabButtons[next]);
    tabButtons[next].focus();
  });
}

function renderUsage() {
  usageSwitch.disabled = usageValue === null || usagePending !== null;
  usageSwitch.setAttribute('aria-checked', String(usageValue === true));
  usageStatus.textContent = usagePending !== null ? 'Bijwerken…' : usageValue === null ? 'Onbekend' : usageValue ? 'Aan' : 'Uit';
}

function resetUsage() {
  clearTimeout(usageTimer);
  usageRevision++;
  usagePending = null;
  usageValue = null;
  renderUsage();
  renderConfirmation();
}

function setUsageValue(value) {
  if (typeof value !== 'boolean') return;
  usageValue = value;
  if (usagePending === value) {
    clearTimeout(usageTimer);
    usagePending = null;
    usageRevision++;
  }
  renderUsage();
  renderConfirmation();
  if (confirmationPending && confirmationPending.target === value)
    submitConfirmation(confirmationPending);
}

usageSwitch.addEventListener('click', async () => {
  if (usageValue === null || usagePending !== null) return;
  const target = !usageValue;
  const revision = ++usageRevision;
  usagePending = target;
  usageError.hidden = true;
  renderUsage();
  usageTimer = setTimeout(() => {
    if (revision !== usageRevision) return;
    resetUsage();
    usageError.textContent = 'De nieuwe stand is niet bevestigd. Controleer de huidige stand en probeer opnieuw.';
    usageError.hidden = false;
    connect();
  }, 10000);
  try {
    const response = await fetch(`${USAGE_SWITCH_URL}/${target ? 'turn_on' : 'turn_off'}`, { method: 'POST' });
    if (!response.ok) throw new Error(`HTTP ${response.status}`);
  } catch (error) {
    if (revision !== usageRevision) return;
    resetUsage();
    usageError.textContent = 'De schakelaar kon niet worden bijgewerkt. Controleer de huidige stand en probeer opnieuw.';
    usageError.hidden = false;
    console.error('Schakelaar kon niet worden bijgewerkt:', error);
    connect();
  }
});

function readTheme() {
  try {
    return localStorage.getItem(THEME_KEY) || (matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light');
  } catch (error) {
    console.warn('Themakeuze kon niet worden gelezen:', error);
    return 'light';
  }
}

function setTheme(theme) {
  document.documentElement.dataset.openchillTheme = theme;
  themeButton.textContent = theme === 'dark' ? '☀ Licht thema' : '☾ Donker thema';
}
setTheme(readTheme());
themeButton.addEventListener('click', () => {
  const theme = document.documentElement.dataset.openchillTheme === 'dark' ? 'light' : 'dark';
  setTheme(theme);
  try {
    localStorage.setItem(THEME_KEY, theme);
  } catch (error) {
    console.warn('Themakeuze kon niet worden opgeslagen:', error);
  }
});

function status(text, connected = false) {
  connection.textContent = text;
  connection.classList.toggle('connected', connected);
}

function setPairingCode(value) {
  const next = typeof value === 'string' && value.trim() ? value : null;
  if (next === currentPairingValue) return;
  currentPairingValue = next;
  code.textContent = next ?? 'Onbekend';
  pairingQr.setAttribute('hidden', '');
  pairingQr.replaceChildren();
  pairingQrError.hidden = true;
  if (next === null) return;

  try {
    const qr = qrcode(0, 'M');
    qr.addData(next);
    qr.make();
    const size = qr.getModuleCount();
    pairingQr.setAttribute('viewBox', `0 0 ${size + 8} ${size + 8}`);
    const modules = document.createDocumentFragment();
    for (let row = 0; row < size; row++) {
      for (let col = 0; col < size; col++) {
        if (!qr.isDark(row, col)) continue;
        const module = document.createElementNS('http://www.w3.org/2000/svg', 'rect');
        module.setAttribute('x', col + 4);
        module.setAttribute('y', row + 4);
        module.setAttribute('width', '1');
        module.setAttribute('height', '1');
        modules.append(module);
      }
    }
    pairingQr.append(modules);
    pairingQr.removeAttribute('hidden');
  } catch (error) {
    console.error('QR-code kon niet worden gemaakt:', error);
    pairingQrError.hidden = false;
  }
}

function stopEvents() {
  clearTimeout(watchdog);
  clearTimeout(retryTimer);
  if (source) source.close();
  source = null;
  resetInitialValues();
  setPairingCode(null);
  resetUsage();
  resetConfirmation();
}

function connect() {
  if (nativeOpen) return;
  stopEvents();
  status('Verbinden met controller…');
  try {
    const current = new EventSource('/events');
    source = current;
    const alive = () => {
      clearTimeout(watchdog);
      watchdog = setTimeout(() => {
        if (source !== current) return;
        stopEvents();
        status('Geen antwoord van de controller. Opnieuw verbinden…');
        retryTimer = setTimeout(connect, 1000);
      }, 45000);
    };
    current.addEventListener('open', () => {
      if (source !== current) return;
      resetInitialValues();
      setPairingCode(null);
      resetUsage();
      resetConfirmation();
      pollConfirmation(confirmationRevision);
      status('Verbonden', true);
      alive();
    });
    current.addEventListener('ping', alive);
    current.addEventListener('state', (event) => {
      if (source !== current) return;
      alive();
      let payload;
      try {
        payload = JSON.parse(event.data);
      } catch (error) {
        console.warn('Ongeldige status van ESPHome ontvangen:', error);
        return;
      }
      if (payload?.id === SENSOR_ID) {
        setPairingCode(payload.value);
        if (typeof payload.value === 'string') initialPairingReceived = true;
      }
      if (payload?.id === USAGE_SWITCH_ID) {
        setUsageValue(payload.value);
        if (typeof payload.value === 'boolean') initialUsageReceived = true;
      }
      if (initialPairingReceived && initialUsageReceived) finishInitialLoading();
    });
    current.addEventListener('error', () => {
      if (source !== current) return;
      clearTimeout(watchdog);
      resetInitialValues();
      setPairingCode(null);
      resetUsage();
      resetConfirmation();
      status('Verbinding verbroken. Opnieuw verbinden…');
    });
  } catch (error) {
    console.error('Eventstream kon niet worden gestart:', error);
    status('Verbinding kon niet worden gestart. Opnieuw verbinden…');
    retryTimer = setTimeout(connect, 5000);
  }
}

function loadNative() {
  if (customElements.get('esp-app')) return Promise.resolve();
  if (loadPromise) return loadPromise;
  loadPromise = new Promise((resolve, reject) => {
    const script = document.createElement('script');
    script.src = NATIVE_URL;
    script.onload = () => {
      if (customElements.get('esp-app')) resolve();
      else {
        script.remove();
        reject(new Error('De ESPHome-interface kon niet worden gestart.'));
      }
    };
    script.onerror = () => {
      script.remove();
      reject(new Error('Laden mislukt. Controleer je internetverbinding en probeer opnieuw.'));
    };
    document.head.append(script);
  }).catch((error) => {
    loadPromise = null;
    throw error;
  });
  return loadPromise;
}

surfaceButton.addEventListener('click', async () => {
  const revision = ++surfaceRevision;
  if (nativeOpen) {
    nativeOpen = false;
    nativeContainer.replaceChildren();
    dashboard.hidden = false;
    tabs.hidden = false;
    connection.hidden = false;
    surfaceButton.setAttribute('aria-label', 'Open standaardinterface');
    surfaceButton.title = 'Open standaardinterface';
    surfaceButton.setAttribute('aria-pressed', 'false');
    fallback.hidden = true;
    fallbackError.hidden = true;
    connect();
    return;
  }
  nativeOpen = true;
  selectTab(tabButtons[0]);
  stopEvents();
  dashboard.hidden = true;
  tabs.hidden = true;
  connection.hidden = true;
  surfaceButton.setAttribute('aria-label', 'Terug naar OpenChill');
  surfaceButton.title = 'Terug naar OpenChill';
  surfaceButton.setAttribute('aria-pressed', 'true');
  fallback.hidden = false;
  fallbackError.hidden = true;
  try {
    await loadNative();
    if (nativeOpen && revision === surfaceRevision) nativeContainer.append(document.createElement('esp-app'));
  } catch (error) {
    if (!nativeOpen || revision !== surfaceRevision) return;
    fallbackError.textContent = error.message;
    fallbackError.hidden = false;
    nativeOpen = false;
    dashboard.hidden = false;
    tabs.hidden = false;
    connection.hidden = false;
    surfaceButton.setAttribute('aria-label', 'Probeer standaardinterface opnieuw');
    surfaceButton.title = 'Probeer standaardinterface opnieuw';
    surfaceButton.setAttribute('aria-pressed', 'false');
    connect();
  }
});

connect();
