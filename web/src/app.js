const SENSOR_ID = 'text_sensor/Koppelcode (OpenQuatt)';
const NATIVE_URL = 'https://oi.esphome.io/v3/www.js';
const THEME_KEY = 'openchill-theme';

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
  <header class="topbar">
    <div class="brand">
      <strong>Open<span>Chill</span></strong>
      <p class="subtitle">Lokaal inzicht in je Chill-controller.</p>
    </div>
    <button id="theme" type="button"></button>
  </header>
  <main>
    <div class="heading">
      <h1><span class="overview-icon" aria-hidden="true">▦</span>Overzicht</h1>
      <span id="connection" class="connection" role="status" aria-live="polite">Verbinden met controller…</span>
    </div>
    <section id="dashboard" aria-labelledby="pairing-title">
      <article class="card">
        <div><h2 id="pairing-title">Koppelen met OpenQuatt</h2>
        <p class="eyebrow">Koppelcode (OpenQuatt)</p>
        <p id="pairing-code" class="code" aria-live="polite">Onbekend</p>
        <p class="hint">Vul deze code in bij Chill toevoegen in OpenQuatt.</p></div>
      </article>
    </section>
    <section class="fallback" aria-labelledby="fallback-title">
      <h2 id="fallback-title">Standaard ESPHome-interface</h2>
      <p>De standaardinterface heeft internet nodig om te laden en bevat ook bediening en firmwarefuncties.</p>
      <button id="surface" type="button">Open standaardinterface</button>
      <p id="fallback-error" class="error" role="alert" hidden></p>
      <div id="native"></div>
    </section>
  </main>`;
document.body.append(root);

const themeButton = root.querySelector('#theme');
const surfaceButton = root.querySelector('#surface');
const connection = root.querySelector('#connection');
const code = root.querySelector('#pairing-code');
const dashboard = root.querySelector('#dashboard');
const nativeContainer = root.querySelector('#native');
const fallbackError = root.querySelector('#fallback-error');
let source = null;
let watchdog;
let retryTimer;
let nativeOpen = false;
let loadPromise;
let surfaceRevision = 0;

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

function stopEvents() {
  clearTimeout(watchdog);
  clearTimeout(retryTimer);
  if (source) source.close();
  source = null;
  code.textContent = 'Onbekend';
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
      code.textContent = 'Onbekend';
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
      if (payload?.id !== SENSOR_ID) return;
      code.textContent = typeof payload.value === 'string' && payload.value.trim()
        ? payload.value : 'Onbekend';
    });
    current.addEventListener('error', () => {
      if (source !== current) return;
      clearTimeout(watchdog);
      code.textContent = 'Onbekend';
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
    connection.hidden = false;
    surfaceButton.textContent = 'Open standaardinterface';
    fallbackError.hidden = true;
    connect();
    return;
  }
  nativeOpen = true;
  stopEvents();
  dashboard.hidden = true;
  connection.hidden = true;
  surfaceButton.textContent = 'Terug naar OpenChill';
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
    connection.hidden = false;
    surfaceButton.textContent = 'Probeer standaardinterface opnieuw';
    connect();
  }
});

connect();
