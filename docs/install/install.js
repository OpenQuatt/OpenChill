const FIRMWARE_ROOT = new URL("../firmware/main/", window.location.href).toString().replace(/\/$/, "");
const VERSION_URL = `${FIRMWARE_ROOT}/version.json`;
const FALLBACK_RELEASE_URL = "https://github.com/OpenQuatt/OpenChill/releases/latest";
const FACTORY_FILE = "openchill.factory.bin";
const CHIP_FAMILY = "ESP32-S3";

const selectionVersion = document.getElementById("selection-version");
const selectionFile = document.getElementById("selection-file");
const releaseLink = document.getElementById("release-link");
const installPanel = document.getElementById("install-panel");
const installState = document.getElementById("install-state");
const installButton = document.getElementById("install-button");
const provisionPanel = document.getElementById("wifi-provision-panel");
const provisionState = document.getElementById("wifi-provision-state");
const provisionDevice = document.getElementById("wifi-provision-device");
const provisionConnectButton = document.getElementById("wifi-provision-connect");
const provisionDisconnectButton = document.getElementById("wifi-provision-disconnect");
const provisionForm = document.getElementById("wifi-provision-form");
const provisionSsidInput = document.getElementById("wifi-provision-ssid");
const provisionPasswordInput = document.getElementById("wifi-provision-password");
const provisionSubmitButton = document.getElementById("wifi-provision-submit");
const provisionOpenDeviceLink = document.getElementById("wifi-provision-open-device");
const installRouteTabs = Array.from(document.querySelectorAll("[data-install-route-tab]"));
const installRoutePanels = Array.from(document.querySelectorAll("[data-install-route-panel]"));

const IMPROV_PACKET = {
  CURRENT_STATE: 1,
  ERROR_STATE: 2,
  RPC: 3,
  RPC_RESULT: 4,
};

const IMPROV_COMMAND = {
  WIFI_SETTINGS: 1,
  GET_CURRENT_STATE: 2,
  GET_DEVICE_INFO: 3,
};

const IMPROV_STATE = {
  READY: 2,
  PROVISIONING: 3,
  PROVISIONED: 4,
};

const IMPROV_ERROR_MESSAGES = {
  1: "Ongeldig Improv-pakket ontvangen.",
  2: "De module herkende het Improv-commando niet.",
  3: "Verbinden met dit Wi-Fi-netwerk is niet gelukt.",
  254: "Wi-Fi instellen duurde te lang.",
  255: "Onbekende Improv-fout.",
};

const IMPROV_HEADER = [73, 77, 80, 82, 79, 86, 1];
const IMPROV_INIT_TIMEOUT_MS = 12000;
const IMPROV_PROVISION_TIMEOUT_MS = 30000;

class ImprovSerialClient {
  constructor(port, onDisconnect, onStateChange) {
    this.port = port;
    this.onDisconnect = onDisconnect;
    this.onStateChange = onStateChange;
    this.reader = null;
    this.pendingRpc = null;
    this.pendingState = null;
    this.readLoopClosed = false;
    this.state = null;
    this.error = 0;
    this.info = null;
    this.nextUrl = "";
  }

  async connect() {
    await this.port.open({ baudRate: 115200, bufferSize: 8192 });
    this.startReadLoop();
    await delay(1000);

    const currentStateUrls = await this.requestCurrentState(IMPROV_INIT_TIMEOUT_MS);
    this.nextUrl = getProvisionUrl(currentStateUrls[0]);
    const info = await this.rpc(IMPROV_COMMAND.GET_DEVICE_INFO, [], { timeoutMs: IMPROV_INIT_TIMEOUT_MS });
    this.info = {
      firmware: info[0] || "OpenChill",
      version: info[1] || "",
      chipFamily: info[2] || "",
      name: info[3] || "",
    };
  }

  async close() {
    this.rejectPending(new Error("USB-verbinding verbroken."));
    this.rejectPendingState(new Error("USB-verbinding verbroken."));
    if (this.reader) {
      try {
        await this.reader.cancel();
      } catch (error) {
        console.debug("Kon Improv-reader niet annuleren", error);
      }
    }
    if (this.port?.readable || this.port?.writable) {
      try {
        await this.port.close();
      } catch (error) {
        console.debug("Kon seriele poort niet sluiten", error);
      }
    }
  }

  async provision(ssid, password, options = {}) {
    const encoder = new TextEncoder();
    const ssidBytes = Array.from(encoder.encode(ssid));
    const passwordBytes = Array.from(encoder.encode(password));
    const payload = [ssidBytes.length, ...ssidBytes, passwordBytes.length, ...passwordBytes];
    const urls = await this.rpc(IMPROV_COMMAND.WIFI_SETTINGS, payload, {
      timeoutMs: IMPROV_PROVISION_TIMEOUT_MS,
      afterWrite: options.afterWrite,
    });
    this.nextUrl = getProvisionUrl(urls[0] || this.nextUrl);
    return this.nextUrl;
  }

  startReadLoop() {
    this.readLoopClosed = false;
    this.readLoop().catch((error) => {
      if (!this.readLoopClosed) {
        console.debug("Improv read loop gestopt", error);
        this.rejectPending(error);
        this.onDisconnect?.();
      }
    });
  }

  async readLoop() {
    this.reader = this.port.readable.getReader();
    let packet = [];
    let expectedLength = 0;
    let skippingLogLine = false;

    try {
      while (true) {
        const { value, done } = await this.reader.read();
        if (done) {
          break;
        }
        if (!value) {
          continue;
        }

        for (const byte of value) {
          if (skippingLogLine) {
            if (byte === 10) {
              skippingLogLine = false;
            }
            continue;
          }

          if (!expectedLength && packet.length < 6 && (byte === 10 || byte === 13)) {
            packet = [];
            continue;
          }

          packet.push(byte);

          if (packet.length === 6 && String.fromCharCode(...packet) !== "IMPROV") {
            packet = [];
            expectedLength = 0;
            skippingLogLine = true;
            continue;
          }

          if (packet.length === 9) {
            expectedLength = 10 + packet[8];
          }

          if (expectedLength && packet.length === expectedLength) {
            this.handlePacket(packet);
            packet = [];
            expectedLength = 0;
          }
        }
      }
    } finally {
      this.readLoopClosed = true;
      this.reader?.releaseLock();
      this.reader = null;
    }
  }

  handlePacket(packet) {
    const version = packet[6];
    const type = packet[7];
    const dataLength = packet[8];
    const data = packet.slice(9, 9 + dataLength);
    const checksum = packet[9 + dataLength];
    const expectedChecksum = packet.slice(0, packet.length - 1).reduce((sum, byte) => (sum + byte) & 255, 0);

    if (version !== 1 || checksum !== expectedChecksum) {
      return;
    }

    if (type === IMPROV_PACKET.CURRENT_STATE) {
      this.state = data[0];
      this.onStateChange?.(data[0]);
      this.resolvePendingState(data[0]);
      return;
    }

    if (type === IMPROV_PACKET.ERROR_STATE) {
      this.error = data[0];
      if (this.error > 0) {
        this.rejectPending(new Error(IMPROV_ERROR_MESSAGES[this.error] || `Improv-fout ${this.error}.`));
      }
      return;
    }

    if (type === IMPROV_PACKET.RPC_RESULT) {
      this.handleRpcResult(data);
    }
  }

  handleRpcResult(data) {
    if (!this.pendingRpc) {
      return;
    }

    const command = data[0];
    if (command !== this.pendingRpc.command) {
      return;
    }

    const strings = parseImprovStrings(data.slice(1));
    if (this.pendingRpc.multiple) {
      if (strings.length) {
        this.pendingRpc.results.push(strings);
        return;
      }
      this.resolvePending(this.pendingRpc.results);
      return;
    }

    this.resolvePending(strings);
  }

  async rpc(command, payload, options = {}) {
    if (this.pendingRpc) {
      throw new Error("Er loopt al een Improv-actie.");
    }

    const timeoutMs = options.timeoutMs || IMPROV_INIT_TIMEOUT_MS;
    const response = new Promise((resolve, reject) => {
      const timer = window.setTimeout(() => {
        this.rejectPending(new Error("Geen Improv-antwoord ontvangen."));
      }, timeoutMs);
      this.pendingRpc = {
        command,
        multiple: Boolean(options.multiple),
        results: [],
        resolve,
        reject,
        timer,
      };
    });

    try {
      await this.writePacket(IMPROV_PACKET.RPC, [command, payload.length, ...payload]);
      options.afterWrite?.();
    } catch (error) {
      this.rejectPending(error);
      throw error;
    }
    return response;
  }

  async requestCurrentState(timeoutMs) {
    if (this.pendingRpc || this.pendingState) {
      throw new Error("Er loopt al een Improv-actie.");
    }

    const stateResponse = new Promise((resolve, reject) => {
      const timer = window.setTimeout(() => {
        this.rejectPendingState(new Error("Geen Improv-status ontvangen."));
      }, timeoutMs);
      this.pendingState = { resolve, reject, timer };
    });

    const urlResponse = new Promise((resolve, reject) => {
      const timer = window.setTimeout(() => {
        this.rejectPending(new Error("Geen Improv-antwoord ontvangen."));
      }, timeoutMs);
      this.pendingRpc = {
        command: IMPROV_COMMAND.GET_CURRENT_STATE,
        multiple: false,
        results: [],
        resolve,
        reject,
        timer,
      };
    });
    urlResponse.catch(() => {});

    try {
      await this.writePacket(IMPROV_PACKET.RPC, [IMPROV_COMMAND.GET_CURRENT_STATE, 0]);
      const state = await stateResponse;
      if (state !== IMPROV_STATE.PROVISIONED) {
        this.resolvePending([]);
        return [];
      }
      return await urlResponse;
    } catch (error) {
      this.rejectPending(error);
      this.rejectPendingState(error);
      throw error;
    }
  }

  async writePacket(type, data) {
    const packet = new Uint8Array([...IMPROV_HEADER, type, data.length, ...data, 0, 10]);
    packet[packet.length - 2] = packet.slice(0, packet.length - 2).reduce((sum, byte) => (sum + byte) & 255, 0);
    const writer = this.port.writable.getWriter();
    try {
      await writer.write(packet);
    } finally {
      writer.releaseLock();
    }
  }

  resolvePending(value) {
    if (!this.pendingRpc) {
      return;
    }
    window.clearTimeout(this.pendingRpc.timer);
    this.pendingRpc.resolve(value);
    this.pendingRpc = null;
  }

  rejectPending(error) {
    if (!this.pendingRpc) {
      return;
    }
    window.clearTimeout(this.pendingRpc.timer);
    this.pendingRpc.reject(error);
    this.pendingRpc = null;
  }

  resolvePendingState(value) {
    if (!this.pendingState) {
      return;
    }
    window.clearTimeout(this.pendingState.timer);
    this.pendingState.resolve(value);
    this.pendingState = null;
  }

  rejectPendingState(error) {
    if (!this.pendingState) {
      return;
    }
    window.clearTimeout(this.pendingState.timer);
    this.pendingState.reject(error);
    this.pendingState = null;
  }
}

let activeManifestUrl;
let provisionClient = null;
let releaseInfo = {
  version: "",
  releaseUrl: FALLBACK_RELEASE_URL,
  available: false,
};

function delay(ms) {
  return new Promise((resolve) => window.setTimeout(resolve, ms));
}

function parseImprovStrings(data) {
  const decoder = new TextDecoder();
  const stringCount = data[0] || 0;
  const strings = [];
  let offset = 1;

  for (let index = 0; index < stringCount; index += 1) {
    const length = data[offset] || 0;
    const start = offset + 1;
    const end = start + length;
    strings.push(decoder.decode(new Uint8Array(data.slice(start, end))));
    offset = end;
  }

  return strings;
}

function getProvisionUrl(url) {
  if (!url) {
    return "";
  }

  try {
    const parsedUrl = new URL(url, window.location.href);
    if (parsedUrl.hostname === "0.0.0.0" || parsedUrl.hostname === "::" || parsedUrl.hostname === "[::]") {
      return "";
    }
    if (parsedUrl.protocol !== "http:" && parsedUrl.protocol !== "https:") {
      return "";
    }
    return parsedUrl.toString();
  } catch (error) {
    return "";
  }
}

function setProvisionState(message, state = "") {
  provisionState.textContent = message;
  if (state) {
    provisionPanel.dataset.state = state;
  } else {
    delete provisionPanel.dataset.state;
  }
}

function setProvisionBusy(busy) {
  provisionConnectButton.disabled = busy;
  provisionDisconnectButton.disabled = busy;
  provisionSubmitButton.disabled = busy;
}

function setProvisionFormVisible(visible) {
  provisionForm.hidden = !visible;
  provisionDisconnectButton.hidden = !visible;
}

function setProvisionOpenLink(url) {
  const deviceUrl = getProvisionUrl(url);
  provisionOpenDeviceLink.href = deviceUrl || "#";
  provisionOpenDeviceLink.hidden = !deviceUrl;
}

function updateProvisionDeviceInfo() {
  if (!provisionClient?.info) {
    provisionDevice.hidden = true;
    provisionDevice.textContent = "";
    return;
  }

  const parts = [
    provisionClient.info.name || "OpenChill",
    provisionClient.info.firmware,
    provisionClient.info.version,
    provisionClient.info.chipFamily,
  ].filter(Boolean);
  provisionDevice.textContent = parts.join(" / ");
  provisionDevice.hidden = false;
}

function describeProvisionReadyState() {
  if (provisionClient?.state === IMPROV_STATE.PROVISIONED) {
    return "De controller is al verbonden. Je kunt Wi-Fi wijzigen of de controller openen.";
  }
  if (provisionClient?.state === IMPROV_STATE.PROVISIONING) {
    return "De controller is bezig met Wi-Fi verbinden.";
  }
  return "Kies je Wi-Fi-netwerk en sla de gegevens op de controller op.";
}

function handleProvisionStateChange(state) {
  if (!provisionClient || provisionForm.hidden || !provisionSubmitButton.disabled) {
    return;
  }

  if (state === IMPROV_STATE.PROVISIONING) {
    setProvisionState("Wi-Fi-gegevens verzonden. De controller probeert nu te verbinden; dit kan tot 30 seconden duren.");
  }
  if (state === IMPROV_STATE.PROVISIONED) {
    setProvisionState("Wi-Fi is verbonden. Bevestiging ophalen...");
  }
}

function getProvisionSubmitErrorMessage(error) {
  if (error.message === "Geen Improv-antwoord ontvangen.") {
    return "Geen bevestiging ontvangen. Controleer netwerknaam en wachtwoord. Kwam de controller toch online, dan vind je hem in je router.";
  }
  return error.message || "Verbinden met dit Wi-Fi-netwerk is niet gelukt.";
}

async function disconnectProvisionClient(message = "USB-verbinding verbroken.") {
  const client = provisionClient;
  provisionClient = null;
  if (client) {
    await client.close();
  }

  setProvisionFormVisible(false);
  provisionDevice.hidden = true;
  provisionOpenDeviceLink.hidden = true;
  provisionConnectButton.textContent = "Configureer Wi-Fi";
  setProvisionBusy(false);
  setProvisionState(message, "warning");
}

async function startProvisionFlow() {
  if (!("serial" in navigator)) {
    setProvisionState("Web Serial is in deze browser niet beschikbaar. Gebruik Chrome of Edge op desktop.", "error");
    return;
  }
  if (!window.isSecureContext) {
    setProvisionState("Open deze installatiehulp via HTTPS om Web Serial te kunnen gebruiken.", "error");
    return;
  }

  setProvisionBusy(true);
  provisionOpenDeviceLink.hidden = true;
  setProvisionState("Kies de USB-poort van de controller...");

  try {
    if (provisionClient) {
      await disconnectProvisionClient("Nieuwe USB-poort kiezen.");
      setProvisionBusy(true);
    }

    const port = await navigator.serial.requestPort();
    const client = new ImprovSerialClient(
      port,
      () => {
        disconnectProvisionClient("USB-verbinding verbroken.");
      },
      handleProvisionStateChange,
    );
    provisionClient = client;

    setProvisionState("Verbinden met de controller...");
    await client.connect();
    updateProvisionDeviceInfo();
    setProvisionFormVisible(true);
    provisionConnectButton.textContent = "Andere USB-poort";
    setProvisionOpenLink(client.nextUrl);
    setProvisionState(describeProvisionReadyState(), client.state === IMPROV_STATE.PROVISIONED ? "ok" : "");
  } catch (error) {
    if (error.name === "NotFoundError") {
      setProvisionState("Geen USB-poort gekozen.", "warning");
    } else {
      console.debug("Wi-Fi provisioning kon niet starten", error);
      setProvisionState(error.message || "Wi-Fi configureren kon niet starten.", "error");
    }
    if (provisionClient) {
      const client = provisionClient;
      provisionClient = null;
      await client.close();
      setProvisionFormVisible(false);
      provisionDevice.hidden = true;
      provisionOpenDeviceLink.hidden = true;
      provisionConnectButton.textContent = "Configureer Wi-Fi";
    }
  } finally {
    setProvisionBusy(false);
  }
}

async function submitProvisionForm(event) {
  event.preventDefault();
  if (!provisionClient) {
    setProvisionState("Verbind eerst de controller via USB.", "warning");
    return;
  }

  const ssid = provisionSsidInput.value.trim();
  if (!ssid) {
    setProvisionState("Vul een Wi-Fi-netwerknaam in.", "warning");
    return;
  }

  setProvisionBusy(true);
  setProvisionState("Wi-Fi-gegevens verzenden...");
  try {
    const nextUrl = await provisionClient.provision(ssid, provisionPasswordInput.value, {
      afterWrite: () => {
        setProvisionState(
          "Wi-Fi-gegevens verzonden. De controller probeert nu te verbinden; dit kan tot 30 seconden duren.",
        );
      },
    });
    setProvisionOpenLink(nextUrl);
    setProvisionState("Wi-Fi is ingesteld. Open de controller en koppel hem daarna met OpenQuatt.", "ok");
  } catch (error) {
    console.debug("Wi-Fi provisioning mislukt", error);
    setProvisionState(getProvisionSubmitErrorMessage(error), "error");
  } finally {
    setProvisionBusy(false);
  }
}

function setInstallRoute(route) {
  installRouteTabs.forEach((tab) => {
    const active = tab.dataset.installRouteTab === route;
    tab.setAttribute("aria-selected", active ? "true" : "false");
    tab.tabIndex = active ? 0 : -1;
  });
  installRoutePanels.forEach((panel) => {
    panel.hidden = panel.dataset.installRoutePanel !== route;
  });
}

function focusAdjacentInstallRoute(currentTab, direction) {
  const currentIndex = installRouteTabs.indexOf(currentTab);
  if (currentIndex < 0) {
    return;
  }

  const nextIndex = (currentIndex + direction + installRouteTabs.length) % installRouteTabs.length;
  const nextTab = installRouteTabs[nextIndex];
  setInstallRoute(nextTab.dataset.installRouteTab);
  nextTab.focus();
}

provisionConnectButton.addEventListener("click", startProvisionFlow);
provisionDisconnectButton.addEventListener("click", () => {
  disconnectProvisionClient("USB-verbinding verbroken.");
});
provisionForm.addEventListener("submit", submitProvisionForm);
installRouteTabs.forEach((tab) => {
  tab.addEventListener("click", () => {
    setInstallRoute(tab.dataset.installRouteTab);
  });
  tab.addEventListener("keydown", (event) => {
    if (event.key === "ArrowLeft" || event.key === "ArrowUp") {
      event.preventDefault();
      focusAdjacentInstallRoute(tab, -1);
    }
    if (event.key === "ArrowRight" || event.key === "ArrowDown") {
      event.preventDefault();
      focusAdjacentInstallRoute(tab, 1);
    }
    if (event.key === "Home") {
      event.preventDefault();
      setInstallRoute(installRouteTabs[0].dataset.installRouteTab);
      installRouteTabs[0].focus();
    }
    if (event.key === "End") {
      event.preventDefault();
      const lastTab = installRouteTabs[installRouteTabs.length - 1];
      setInstallRoute(lastTab.dataset.installRouteTab);
      lastTab.focus();
    }
  });
});

function buildManifest() {
  return {
    name: "OpenChill",
    version: releaseInfo.version,
    new_install_prompt_erase: true,
    new_install_improv_wait_time: 30,
    builds: [
      {
        chipFamily: CHIP_FAMILY,
        parts: [
          {
            path: `${FIRMWARE_ROOT}/${FACTORY_FILE}`,
            offset: 0,
          },
        ],
      },
    ],
  };
}

function updateSummary() {
  releaseLink.href = releaseInfo.releaseUrl;
  selectionVersion.textContent = releaseInfo.version || "Niet beschikbaar";

  if (!releaseInfo.available) {
    selectionFile.textContent = "Nog niet gepubliceerd";
    installPanel.dataset.ready = "false";
    installState.textContent = "Er staat nog geen stabiele firmware op deze site. Gebruik de handmatige route hieronder.";
    installButton.manifest = "";
    return;
  }

  if (activeManifestUrl) {
    URL.revokeObjectURL(activeManifestUrl);
  }
  activeManifestUrl = URL.createObjectURL(new Blob([JSON.stringify(buildManifest())], { type: "application/json" }));
  installButton.manifest = activeManifestUrl;
  selectionFile.textContent = FACTORY_FILE;
  installPanel.dataset.ready = "true";
  installState.textContent = "Klaar om te installeren. Na het installeren stel je Wi-Fi in.";
}

async function loadReleaseInfo() {
  try {
    const response = await fetch(VERSION_URL, { cache: "no-cache" });
    if (!response.ok) {
      throw new Error(`version HTTP ${response.status}`);
    }
    const metadata = await response.json();
    if (typeof metadata.version === "string" && metadata.version) {
      releaseInfo.version = metadata.version;
      releaseInfo.available = true;
    }
    if (typeof metadata.release_url === "string" && metadata.release_url) {
      releaseInfo.releaseUrl = metadata.release_url;
    }
  } catch (error) {
    console.warn("Kon de gespiegelde release-metadata niet laden", error);
  } finally {
    updateSummary();
  }
}

window.addEventListener("beforeunload", () => {
  if (activeManifestUrl) {
    URL.revokeObjectURL(activeManifestUrl);
  }
  if (provisionClient) {
    provisionClient.close().catch((error) => console.debug("Kon Improv-client niet sluiten", error));
  }
});

setInstallRoute("bluetooth");
loadReleaseInfo();

if (!("serial" in navigator)) {
  provisionConnectButton.disabled = true;
  setProvisionState("Web Serial is in deze browser niet beschikbaar. Gebruik Chrome of Edge op desktop.", "error");
} else if (!window.isSecureContext) {
  provisionConnectButton.disabled = true;
  setProvisionState("Open deze installatiehulp via HTTPS om Web Serial te kunnen gebruiken.", "error");
}
