import fs from 'node:fs';
import http from 'node:http';
import os from 'node:os';
import path from 'node:path';

export function getCandidateDevToolsPortFiles({
  platform = process.platform,
  homedir = os.homedir(),
  env = process.env,
} = {}) {
  const candidates = [];

  if (env.ANTIGRAVITY_DEVTOOLS_PORT_FILE) {
    candidates.push(path.resolve(env.ANTIGRAVITY_DEVTOOLS_PORT_FILE));
  }

  if (platform === 'darwin') {
    const appSupport = path.join(homedir, 'Library', 'Application Support');
    candidates.push(
      path.join(appSupport, 'Antigravity', 'DevToolsActivePort'),
      path.join(appSupport, 'Antigravity - Insiders', 'DevToolsActivePort'),
      path.join(appSupport, 'Google Antigravity', 'DevToolsActivePort'),
    );
  } else if (platform === 'win32') {
    const appData = env.APPDATA || path.join(homedir, 'AppData', 'Roaming');
    candidates.push(
      path.join(appData, 'Antigravity', 'DevToolsActivePort'),
      path.join(appData, 'Antigravity - Insiders', 'DevToolsActivePort'),
      path.join(appData, 'Google Antigravity', 'DevToolsActivePort'),
    );
  } else {
    const configHome = env.XDG_CONFIG_HOME || path.join(homedir, '.config');
    candidates.push(
      path.join(configHome, 'Antigravity', 'DevToolsActivePort'),
      path.join(configHome, 'Antigravity - Insiders', 'DevToolsActivePort'),
    );
  }

  return [...new Set(candidates)];
}

export function parseDevToolsActivePort(content) {
  if (typeof content !== 'string') return null;
  const lines = content
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter(Boolean);
  if (lines.length === 0) return null;

  const port = Number(lines[0]);
  if (!Number.isInteger(port) || port < 1 || port > 65535) return null;

  const wsPath = lines[1] && lines[1].startsWith('/') ? lines[1] : null;
  return { port, wsPath };
}

export function readDiscoveredPorts(options = {}) {
  const files = getCandidateDevToolsPortFiles(options);
  const discovered = [];

  for (const filePath of files) {
    try {
      if (!fs.existsSync(filePath)) continue;
      const stat = fs.statSync(filePath);
      const parsed = parseDevToolsActivePort(fs.readFileSync(filePath, 'utf8'));
      if (parsed) {
        discovered.push({
          ...parsed,
          filePath,
          mtimeMs: stat.mtimeMs,
        });
      }
    } catch {
      // Ignore unreadable or disappearing port files
    }
  }

  discovered.sort((a, b) => b.mtimeMs - a.mtimeMs);
  return discovered;
}

export function isLoopbackHost(host) {
  return host === '127.0.0.1' || host === 'localhost' || host === '::1';
}

export function httpGetJson(urlString, timeoutMs = 2000) {
  return new Promise((resolve, reject) => {
    let parsed;
    try {
      parsed = new URL(urlString);
    } catch (err) {
      reject(err);
      return;
    }

    if (!isLoopbackHost(parsed.hostname)) {
      reject(new Error(`Refusing non-loopback CDP HTTP host: ${parsed.hostname}`));
      return;
    }

    const req = http.get(
      {
        hostname: parsed.hostname,
        port: parsed.port,
        path: `${parsed.pathname}${parsed.search}`,
        timeout: timeoutMs,
      },
      (res) => {
        if (res.statusCode !== 200) {
          res.resume();
          reject(new Error(`HTTP ${res.statusCode} from ${urlString}`));
          return;
        }
        let body = '';
        res.setEncoding('utf8');
        res.on('data', (chunk) => {
          body += chunk;
        });
        res.on('end', () => {
          try {
            resolve(JSON.parse(body));
          } catch (err) {
            reject(err);
          }
        });
      },
    );

    req.on('timeout', () => {
      req.destroy(new Error(`Timeout fetching ${urlString}`));
    });
    req.on('error', reject);
  });
}

export function selectMainTargets(targets) {
  if (!Array.isArray(targets)) return [];
  return targets.filter((t) => {
    if (!t || t.type !== 'page' || !t.webSocketDebuggerUrl) return false;
    const url = String(t.url || '');
    if (
      url.startsWith('devtools://') ||
      url.startsWith('chrome-extension://') ||
      url.startsWith('data:') ||
      url.startsWith('about:')
    ) {
      return false;
    }
    return true;
  });
}

export async function discoverCdpTargets({
  host = '127.0.0.1',
  port = null,
  timeoutMs = 2000,
  portDiscoveryOptions = {},
} = {}) {
  if (!isLoopbackHost(host)) {
    throw new Error(`CDP host must be loopback, got: ${host}`);
  }

  const candidatePorts = [];
  if (Number.isInteger(port) && port >= 1 && port <= 65535) {
    candidatePorts.push({ port, source: 'config' });
  } else {
    for (const item of readDiscoveredPorts(portDiscoveryOptions)) {
      candidatePorts.push({ port: item.port, source: item.filePath });
    }
  }

  const seen = new Set();
  for (const entry of candidatePorts) {
    if (seen.has(entry.port)) continue;
    seen.add(entry.port);
    try {
      const list = await httpGetJson(`http://${host}:${entry.port}/json/list`, timeoutMs);
      const targets = selectMainTargets(list);
      if (targets.length > 0) {
        return {
          host,
          port: entry.port,
          source: entry.source,
          targets,
        };
      }
    } catch {
      // Try next port candidate
    }
  }

  return null;
}

export class CdpSession {
  constructor(wsUrl, { requestTimeoutMs = 5000 } = {}) {
    const parsed = new URL(wsUrl);
    if (!isLoopbackHost(parsed.hostname)) {
      throw new Error(`Refusing non-loopback CDP WebSocket host: ${parsed.hostname}`);
    }
    this.wsUrl = wsUrl;
    this.requestTimeoutMs = requestTimeoutMs;
    this.ws = null;
    this.nextId = 1;
    this.pending = new Map();
    this.listeners = new Map();
    this.closed = false;
  }

  connect() {
    return new Promise((resolve, reject) => {
      const ws = new WebSocket(this.wsUrl);
      this.ws = ws;

      const onOpen = () => {
        ws.removeEventListener('error', onEarlyError);
        resolve(this);
      };

      const onEarlyError = (event) => {
        ws.removeEventListener('open', onOpen);
        reject(new Error(`WebSocket connection failed: ${event?.message || this.wsUrl}`));
      };

      ws.addEventListener('open', onOpen, { once: true });
      ws.addEventListener('error', onEarlyError, { once: true });

      ws.addEventListener('message', (event) => {
        let msg;
        try {
          msg = JSON.parse(typeof event.data === 'string' ? event.data : String(event.data));
        } catch {
          return;
        }

        if (typeof msg.id === 'number') {
          const entry = this.pending.get(msg.id);
          if (!entry) return;
          this.pending.delete(msg.id);
          clearTimeout(entry.timer);
          if (msg.error) {
            entry.reject(new Error(msg.error.message || JSON.stringify(msg.error)));
          } else {
            entry.resolve(msg.result);
          }
          return;
        }

        if (typeof msg.method === 'string') {
          this.#emit(msg.method, msg.params);
        }
      });

      ws.addEventListener('close', () => {
        this.closed = true;
        for (const [, entry] of this.pending) {
          clearTimeout(entry.timer);
          entry.reject(new Error('CDP session closed'));
        }
        this.pending.clear();
        this.#emit('close', {});
      });
    });
  }

  on(eventName, handler) {
    let set = this.listeners.get(eventName);
    if (!set) {
      set = new Set();
      this.listeners.set(eventName, set);
    }
    set.add(handler);
    return () => set.delete(handler);
  }

  #emit(eventName, payload) {
    const set = this.listeners.get(eventName);
    if (!set) return;
    for (const handler of set) {
      try {
        handler(payload);
      } catch {
        // Keep session resilient to listener errors
      }
    }
  }

  send(method, params = {}) {
    if (!this.ws || this.ws.readyState !== WebSocket.OPEN) {
      return Promise.reject(new Error('CDP WebSocket is not open'));
    }

    const id = this.nextId++;
    return new Promise((resolve, reject) => {
      const timer = setTimeout(() => {
        this.pending.delete(id);
        reject(new Error(`CDP timeout on ${method}`));
      }, this.requestTimeoutMs);

      this.pending.set(id, { resolve, reject, timer });
      this.ws.send(JSON.stringify({ id, method, params }));
    });
  }

  async evaluate(expression, { awaitPromise = true, returnByValue = true } = {}) {
    const res = await this.send('Runtime.evaluate', {
      expression,
      awaitPromise,
      returnByValue,
    });
    if (res?.exceptionDetails) {
      const desc = res.exceptionDetails.exception?.description || res.exceptionDetails.text;
      throw new Error(`Runtime.evaluate exception: ${desc}`);
    }
    return res?.result?.value;
  }

  close() {
    this.closed = true;
    if (this.ws && (this.ws.readyState === WebSocket.OPEN || this.ws.readyState === WebSocket.CONNECTING)) {
      this.ws.close();
    }
  }
}
