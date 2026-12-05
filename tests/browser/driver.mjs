/* Sigil · © 2026 Silverlight DevTech. All rights reserved. */
// Drives a Chrome or Edge page over the DevTools Protocol, with Node's built-in
// WebSocket. Clicks, keys and text go in as the browser's own input events,
// the same as a person's; files are chosen through the file input itself.

/** @param {number} ms */
export const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

export class Cdp {
  /** @param {string} wsUrl */
  static async connect(wsUrl) {
    const ws = new WebSocket(wsUrl);
    await new Promise((resolve, reject) => {
      ws.addEventListener("open", resolve, { once: true });
      ws.addEventListener("error", reject, { once: true });
    });
    return new Cdp(ws);
  }

  /** @param {WebSocket} ws */
  constructor(ws) {
    this.ws = ws;
    this.id = 0;
    /** @type {Map<number, { resolve: (v: any) => void, reject: (e: Error) => void }>} */
    this.pending = new Map();
    /** @type {((msg: any) => void)[]} */
    this.listeners = [];
    ws.addEventListener("message", (e) => {
      const msg = JSON.parse(String(e.data));
      if (msg.id && this.pending.has(msg.id)) {
        const p = /** @type {any} */ (this.pending.get(msg.id));
        this.pending.delete(msg.id);
        if (msg.error) p.reject(new Error(msg.error.message));
        else p.resolve(msg.result);
      } else {
        for (const l of this.listeners) l(msg);
      }
    });
  }

  /** @param {string} method @param {object} [params] @returns {Promise<any>} */
  send(method, params = {}) {
    const id = ++this.id;
    this.ws.send(JSON.stringify({ id, method, params }));
    return new Promise((resolve, reject) => this.pending.set(id, { resolve, reject }));
  }

  /** @param {string} expression */
  async evaluate(expression) {
    const r = await this.send("Runtime.evaluate", { expression, awaitPromise: true, returnByValue: true });
    if (r.exceptionDetails) throw new Error(r.exceptionDetails.exception?.description ?? r.exceptionDetails.text);
    return r.result.value;
  }

  close() {
    this.ws.close();
  }
}

/** Keys the tests use: [key, code, Windows virtual key code]. */
const KEYS = {
  Enter: ["Enter", "Enter", 13],
  Tab: ["Tab", "Tab", 9],
  Backspace: ["Backspace", "Backspace", 8],
  ArrowLeft: ["ArrowLeft", "ArrowLeft", 37],
  ArrowRight: ["ArrowRight", "ArrowRight", 39],
  Home: ["Home", "Home", 36],
  End: ["End", "End", 35],
  a: ["a", "KeyA", 65],
};

export class Driver {
  /** @param {Cdp} cdp */
  constructor(cdp) {
    this.cdp = cdp;
  }

  /** @param {string} expression */
  evaluate(expression) {
    return this.cdp.evaluate(expression);
  }

  /**
   * Waits until an expression is true in the page.
   * @param {string} expression
   * @param {string} description
   * @param {number} [timeoutMs]
   */
  async waitFor(expression, description, timeoutMs = 10_000) {
    const deadline = Date.now() + timeoutMs;
    for (;;) {
      if (await this.evaluate(expression).catch(() => false)) return;
      if (Date.now() > deadline) throw new Error(`timed out waiting for ${description}`);
      await sleep(60);
    }
  }

  /**
   * Moves the mouse onto the element and clicks it.
   * @param {string} selector
   */
  async click(selector) {
    const point = await this.evaluate(`(() => {
      const el = document.querySelector(${JSON.stringify(selector)});
      if (!el) return null;
      el.scrollIntoView({ block: "center", inline: "nearest" });
      const r = el.getBoundingClientRect();
      return { x: r.left + r.width / 2, y: r.top + r.height / 2 };
    })()`);
    if (!point) throw new Error(`no element matches ${selector}`);
    const { x, y } = point;
    await this.cdp.send("Input.dispatchMouseEvent", { type: "mouseMoved", x, y });
    await this.cdp.send("Input.dispatchMouseEvent", { type: "mousePressed", x, y, button: "left", clickCount: 1 });
    await this.cdp.send("Input.dispatchMouseEvent", { type: "mouseReleased", x, y, button: "left", clickCount: 1 });
  }

  /** @param {string} text Typed as text input, one event for the whole string. */
  type(text) {
    return this.cdp.send("Input.insertText", { text });
  }

  /**
   * A key press: down then up.
   * @param {keyof typeof KEYS} key
   * @param {{ ctrl?: boolean }} [options]
   */
  async press(key, options = {}) {
    const [name, code, vk] = KEYS[key];
    const modifiers = options.ctrl ? 2 : 0;
    await this.cdp.send("Input.dispatchKeyEvent", { type: "keyDown", key: name, code, windowsVirtualKeyCode: vk, modifiers });
    await this.cdp.send("Input.dispatchKeyEvent", { type: "keyUp", key: name, code, windowsVirtualKeyCode: vk, modifiers });
  }

  /**
   * Chooses files in a file input, as the file picker would.
   * @param {string} selector
   * @param {string[]} paths Absolute paths on this computer.
   */
  async chooseFiles(selector, paths) {
    const { root } = await this.cdp.send("DOM.getDocument", { depth: -1 });
    const { nodeId } = await this.cdp.send("DOM.querySelector", { nodeId: root.nodeId, selector });
    if (!nodeId) throw new Error(`no file input matches ${selector}`);
    await this.cdp.send("DOM.setFileInputFiles", { nodeId, files: paths });
  }

  /**
   * Reloads the page and waits until the app has started.
   * @param {() => Promise<void>} [beforeWait]
   */
  async reload(beforeWait) {
    // A marker set on the old page tells us when the new one has replaced it.
    await this.evaluate("window.__oldPage = true");
    await this.cdp.send("Page.reload", { ignoreCache: true });
    if (beforeWait) await beforeWait();
    await this.waitFor(`document.documentElement.dataset.ready === "1" && !window.__oldPage`, "the app to start after reloading");
  }
}
