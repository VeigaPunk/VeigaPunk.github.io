// Behaviour check for sw.js in a stubbed worker scope. Plain node, no packages.
const fs = require("fs");
const path = require("path");
const vm = require("vm");
const assert = require("assert");

const root = path.join(__dirname, "..");
const ORIGIN = "https://veigapunk.github.io";
const abs = (r) => new URL(typeof r === "string" ? r : r.url, ORIGIN).href;
const stores = new Map();
let online = true;
let version = "old";

const respond = (body, status = 200) => ({ status, ok: status === 200, body, clone: () => respond(body, status) });
const fetchStub = async () => {
  if (!online) throw new TypeError("offline");
  return respond(version);
};
const open = async (name) => {
  if (!stores.has(name)) stores.set(name, new Map());
  const store = stores.get(name);
  const strip = (u) => u.split("?")[0];
  return {
    addAll: async (list) => { for (const u of list) store.set(abs(u), await fetchStub()); },
    put: async (r, res) => void store.set(abs(r), res),
    match: async (r) => [...store].find(([k]) => strip(k) === strip(abs(r)))?.[1],
  };
};
const listeners = {};
const self = {
  location: { origin: ORIGIN },
  addEventListener: (type, fn) => { listeners[type] = fn; },
  skipWaiting: async () => {},
  clients: { claim: async () => {} },
};
const caches = { open, keys: async () => [...stores.keys()], delete: async (k) => stores.delete(k) };
const ctx = vm.createContext({ self, caches, fetch: fetchStub, URL });
vm.runInContext(fs.readFileSync(path.join(root, "sw.js"), "utf8") + "\nself.t = { CACHE, PRECACHE, OWN };", ctx);
const { CACHE, PRECACHE, OWN } = self.t;

async function fire(type, request) {
  const waits = [];
  let response;
  listeners[type]({ request, waitUntil: (p) => waits.push(p), respondWith: (p) => { response = p; } });
  const result = response && await response;
  await Promise.all(waits);
  return result;
}
const get = (p, mode = "no-cors") => fire("fetch", { url: abs(p), method: "GET", mode });

(async () => {
  for (const p of PRECACHE) {
    assert(fs.existsSync(path.join(root, p.endsWith("/") ? p + "index.html" : p)), `precache path missing: ${p}`);
  }
  for (const d of fs.readdirSync(root, { withFileTypes: true })) {
    if (d.isDirectory() && fs.existsSync(path.join(root, d.name, "index.html"))) {
      assert.strictEqual(OWN.test(`/${d.name}/`), !["demos", "sekhmet"].includes(d.name), `OWN list is wrong for /${d.name}/`);
    }
  }
  stores.set("plazir15-v5", new Map());
  stores.set("sibling-site", new Map());
  await fire("install"); await fire("activate");
  await fire("install"); await fire("activate");
  assert.deepStrictEqual([...stores.keys()].sort(), [CACHE, "sibling-site"].sort(), "activate drops our old caches only");
  assert.strictEqual(stores.get(CACHE).size, PRECACHE.length, "repeat install adds nothing");

  version = "new";
  assert.strictEqual((await get("/styles.css")).body, "new", "a deploy shows on the next load");
  online = false;
  assert.strictEqual((await get("/styles.css?x=1")).body, "new", "offline serves the last seen copy");
  assert.strictEqual((await get("/", "navigate")).body, "old", "offline home page works");
  assert.strictEqual((await get("/snake/", "navigate")).body, "old", "offline unseen page falls back to 404.html");
  await assert.rejects(get("/images/none.jpg"), "a failed asset stays a failure");
  for (const p of ["/xbrd-spark/highlights.html", "/demos/", "https://example.com/x.js"]) {
    assert.strictEqual(await get(p), undefined, `not intercepted: ${p}`);
  }
  console.log("OK  service worker: fresh after deploy, offline fallback, sibling sites untouched");
})().catch((err) => { console.error("FAIL service worker:", err.message); process.exit(1); });
