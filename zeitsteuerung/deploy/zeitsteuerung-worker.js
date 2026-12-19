/*!
@block65/webcrypto-web-push@2.0.0
Copyright 2024 Block65 Pte Ltd

Permission is hereby granted, free of charge, to any person obtaining a copy of
this software and associated documentation files (the "Software"), to deal in
the Software without restriction, including without limitation the rights to
use, copy, modify, merge, publish, distribute, sublicense, and/or sell copies of
the Software, and to permit persons to whom the Software is furnished to do so,
subject to the following conditions:

The above copyright notice and this permission notice shall be included in all
copies or substantial portions of the Software.

THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR
IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY, FITNESS
FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE AUTHORS OR
COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER LIABILITY, WHETHER
IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM, OUT OF OR IN
CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE SOFTWARE.


uint8array-extras
MIT License

Copyright (c) Sindre Sorhus <sindresorhus@gmail.com> (https://sindresorhus.com)

Permission is hereby granted, free of charge, to any person obtaining a copy of this software and associated documentation files (the "Software"), to deal in the Software without restriction, including without limitation the rights to use, copy, modify, merge, publish, distribute, sublicense, and/or sell copies of the Software, and to permit persons to whom the Software is furnished to do so, subject to the following conditions:

The above copyright notice and this permission notice shall be included in all copies or substantial portions of the Software.

THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY, FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM, OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE SOFTWARE.

*/

// worker.js
import { WorkerEntrypoint } from "cloudflare:workers";

// adapter-contract.mjs
async function verifyAdapterResponse(response) {
  if (!response.ok) throw new Error("Adapter HTTP " + response.status);
  let result;
  try {
    result = await response.json();
  } catch {
    throw new Error("Adapter: ung\xFCltige R\xFCckmeldung");
  }
  if (!result || result.ok !== true || result.verified !== true || !["updated", "unchanged"].includes(result.status)) {
    throw new Error("Adapter: Speicherung oder Datenpr\xFCfung nicht best\xE4tigt");
  }
  return result.status;
}

// node_modules/uint8array-extras/index.js
var objectToString = Object.prototype.toString;
var uint8ArrayStringified = "[object Uint8Array]";
var arrayBufferStringified = "[object ArrayBuffer]";
function isType(value, typeConstructor, typeStringified) {
  if (!value) {
    return false;
  }
  if (value.constructor === typeConstructor) {
    return true;
  }
  return objectToString.call(value) === typeStringified;
}
function isUint8Array(value) {
  return isType(value, Uint8Array, uint8ArrayStringified);
}
function isArrayBuffer(value) {
  return isType(value, ArrayBuffer, arrayBufferStringified);
}
function isUint8ArrayOrArrayBuffer(value) {
  return isUint8Array(value) || isArrayBuffer(value);
}
function toUint8ArrayIfArrayBuffer(value) {
  return isArrayBuffer(value) ? new Uint8Array(value) : value;
}
function assertUint8ArrayOrArrayBuffer(value) {
  if (!isUint8ArrayOrArrayBuffer(value)) {
    throw new TypeError(`Expected \`Uint8Array\` or \`ArrayBuffer\`, got \`${typeof value}\``);
  }
}
function toUint8Array(value) {
  if (value instanceof ArrayBuffer) {
    return new Uint8Array(value);
  }
  if (ArrayBuffer.isView(value)) {
    return new Uint8Array(value.buffer, value.byteOffset, value.byteLength);
  }
  throw new TypeError(`Unsupported value, got \`${typeof value}\`.`);
}
function concatUint8Arrays(arrays, totalLength) {
  if (arrays.length === 0) {
    return new Uint8Array(0);
  }
  totalLength ??= arrays.reduce((accumulator, currentValue) => accumulator + currentValue.byteLength, 0);
  const returnValue = new Uint8Array(totalLength);
  let offset = 0;
  for (let array of arrays) {
    assertUint8ArrayOrArrayBuffer(array);
    array = toUint8ArrayIfArrayBuffer(array);
    returnValue.set(array, offset);
    offset += array.length;
  }
  return returnValue;
}
var cachedDecoders = {
  utf8: new globalThis.TextDecoder("utf8")
};
function assertString(value) {
  if (typeof value !== "string") {
    throw new TypeError(`Expected \`string\`, got \`${typeof value}\``);
  }
}
var cachedEncoder = new globalThis.TextEncoder();
function stringToUint8Array(string) {
  assertString(string);
  return cachedEncoder.encode(string);
}
function base64ToBase64Url(base64) {
  return base64.replaceAll("+", "-").replaceAll("/", "_").replace(/=+$/, "");
}
function base64UrlToBase64(base64url) {
  const base64 = base64url.replaceAll("-", "+").replaceAll("_", "/");
  const padding = (4 - base64.length % 4) % 4;
  return base64 + "=".repeat(padding);
}
var MAX_BLOCK_SIZE = 65535;
function uint8ArrayToBase64(array, { urlSafe = false } = {}) {
  assertUint8ArrayOrArrayBuffer(array);
  array = toUint8ArrayIfArrayBuffer(array);
  let base64 = "";
  for (let index = 0; index < array.length; index += MAX_BLOCK_SIZE) {
    const chunk = array.subarray(index, index + MAX_BLOCK_SIZE);
    base64 += globalThis.btoa(String.fromCodePoint.apply(void 0, chunk));
  }
  return urlSafe ? base64ToBase64Url(base64) : base64;
}
function base64ToUint8Array(base64String) {
  assertString(base64String);
  return Uint8Array.from(globalThis.atob(base64UrlToBase64(base64String)), (x) => x.codePointAt(0));
}
var byteToHexLookupTable = Array.from({ length: 256 }, (_, index) => index.toString(16).padStart(2, "0"));

// node_modules/@block65/webcrypto-web-push/dist/lib/utils.js
function encodeRecordSize(size) {
  const bytes = new Uint8Array(4);
  new DataView(bytes.buffer).setUint32(0, size);
  return bytes;
}
function invariant(condition, message) {
  if (!condition) {
    throw new Error(message);
  }
}

// node_modules/@block65/webcrypto-web-push/dist/lib/client-keys.js
async function deriveClientKeys(sub) {
  const bytes = base64ToUint8Array(sub.keys.p256dh);
  const authSecretBytes = base64ToUint8Array(sub.keys.auth);
  invariant(bytes.byteLength === 65 && bytes[0] === 4, "Subscription p256dh is not an uncompressed P-256 point");
  invariant(authSecretBytes.byteLength === 16, "Subscription auth secret is not 16 bytes");
  return {
    publicKeyBytes: bytes,
    publicKey: await crypto.subtle.importKey("raw", bytes, {
      name: "ECDH",
      namedCurve: "P-256"
    }, false, []),
    authSecretBytes
  };
}

// node_modules/@block65/webcrypto-web-push/dist/lib/hkdf.js
function createHMAC(data) {
  const keyPromise = crypto.subtle.importKey("raw", data, {
    name: "HMAC",
    hash: "SHA-256"
  }, false, ["sign"]);
  return {
    hash: async (input) => {
      const k = await keyPromise;
      return crypto.subtle.sign("HMAC", k, input);
    }
  };
}
async function hkdf(salt, ikm) {
  const prkhPromise = createHMAC(salt).hash(ikm).then((prk) => createHMAC(prk));
  return {
    extract: async (info, len) => {
      const prkh = await prkhPromise;
      const blocks = await Array.from({ length: Math.ceil(len / 32) }, (_, i) => i).reduce(async (acc, i) => {
        const previous = await acc;
        const hash = await prkh.hash(new Uint8Array([...previous.at(-1) ?? [], ...info, i + 1]));
        return [...previous, new Uint8Array(hash)];
      }, Promise.resolve([]));
      return concatUint8Arrays(blocks).slice(0, len);
    }
  };
}

// node_modules/@block65/webcrypto-web-push/dist/lib/info.js
function createKeyInfo(clientPublic, serverPublic) {
  return new Uint8Array([
    ...stringToUint8Array("WebPush: info\0"),
    ...clientPublic,
    ...serverPublic
  ]);
}
function createInfo(type) {
  return stringToUint8Array(`Content-Encoding: ${type}\0`);
}

// node_modules/@block65/webcrypto-web-push/dist/lib/local-keys.js
async function generateLocalKeys() {
  const keyPair = await crypto.subtle.generateKey({
    name: "ECDH",
    namedCurve: "P-256"
  }, false, ["deriveBits"]);
  return {
    privateKey: keyPair.privateKey,
    publicKeyBytes: new Uint8Array(await crypto.subtle.exportKey("raw", keyPair.publicKey))
  };
}

// node_modules/@block65/webcrypto-web-push/dist/lib/salt.js
async function getSalt() {
  return crypto.getRandomValues(new Uint8Array(16));
}

// node_modules/@block65/webcrypto-web-push/dist/lib/encrypt.js
var recordSize = 4096;
var headerSize = 21 + 65;
var maxPlaintextSize = recordSize - headerSize - 17;
async function encryptNotification(subscription, plaintext, options = {}) {
  invariant(plaintext.byteLength <= maxPlaintextSize, `Payload is ${plaintext.byteLength} bytes, the maximum is ${maxPlaintextSize}`);
  const clientKeys = await deriveClientKeys(subscription);
  const salt = await getSalt();
  const localKeys = await generateLocalKeys();
  const sharedSecret = await crypto.subtle.deriveBits({
    name: "ECDH",
    public: clientKeys.publicKey
  }, localKeys.privateKey, 256);
  const keyInfo = createKeyInfo(clientKeys.publicKeyBytes, localKeys.publicKeyBytes);
  const cekInfo = createInfo("aes128gcm");
  const nonceInfo = createInfo("nonce");
  const ikmHkdf = await hkdf(clientKeys.authSecretBytes, sharedSecret);
  const ikm = await ikmHkdf.extract(keyInfo, 32);
  const messageHkdf = await hkdf(salt, ikm);
  const cekBytes = await messageHkdf.extract(cekInfo, 16);
  const nonceBytes = await messageHkdf.extract(nonceInfo, 12);
  const cekCryptoKey = await crypto.subtle.importKey("raw", cekBytes, {
    name: "AES-GCM",
    length: 128
  }, false, ["encrypt"]);
  const padTo = options.pad ?? true ? maxPlaintextSize : plaintext.byteLength;
  const padded = new Uint8Array(padTo + 1);
  padded.set(plaintext);
  padded[plaintext.byteLength] = 2;
  const encrypted = await crypto.subtle.encrypt({
    name: "AES-GCM",
    iv: nonceBytes
  }, cekCryptoKey, padded);
  return new Uint8Array([
    ...salt,
    ...encodeRecordSize(recordSize),
    localKeys.publicKeyBytes.byteLength,
    ...localKeys.publicKeyBytes,
    ...new Uint8Array(encrypted)
  ]);
}

// node_modules/@block65/webcrypto-web-push/dist/lib/base64.js
function encodeBase64Url(value) {
  return uint8ArrayToBase64(toUint8Array(value), { urlSafe: true });
}
function objectToBase64Url(obj) {
  return encodeBase64Url(stringToUint8Array(JSON.stringify(obj)));
}

// node_modules/@block65/webcrypto-web-push/dist/lib/jwt.js
async function sign(payload, key) {
  const headerStr = objectToBase64Url({
    typ: "JWT",
    alg: "ES256"
  });
  const payloadStr = objectToBase64Url({
    iat: Math.floor(Date.now() / 1e3),
    ...payload
  });
  const dataStr = `${headerStr}.${payloadStr}`;
  const signature = await crypto.subtle.sign({
    name: "ECDSA",
    hash: "SHA-256"
  }, key, stringToUint8Array(dataStr));
  return `${dataStr}.${encodeBase64Url(signature)}`;
}

// node_modules/@block65/webcrypto-web-push/dist/lib/vapid.js
async function vapidHeaders(subscription, vapid) {
  invariant(vapid.subject, "Vapid subject is empty");
  invariant(vapid.privateKey, "Vapid private key is empty");
  invariant(vapid.publicKey, "Vapid public key is empty");
  const endpoint = new URL(subscription.endpoint);
  invariant(endpoint.protocol === "https:", `Subscription endpoint is not https: ${endpoint.protocol}`);
  const vapidPublicKeyBytes = base64ToUint8Array(vapid.publicKey);
  const publicKey = await crypto.subtle.importKey("jwk", {
    kty: "EC",
    crv: "P-256",
    x: encodeBase64Url(vapidPublicKeyBytes.slice(1, 33)),
    y: encodeBase64Url(vapidPublicKeyBytes.slice(33, 65)),
    d: vapid.privateKey
  }, {
    name: "ECDSA",
    namedCurve: "P-256"
  }, false, ["sign"]);
  const jwt = await sign({
    aud: endpoint.origin,
    exp: Math.floor(Date.now() / 1e3) + 12 * 60 * 60,
    sub: vapid.subject
  }, publicKey);
  return {
    headers: {
      authorization: `vapid t=${jwt}, k=${vapid.publicKey}`
    }
  };
}

// node_modules/@block65/webcrypto-web-push/dist/lib/payload.js
async function buildPushPayload(message, subscription, vapid) {
  const { headers } = await vapidHeaders(subscription, vapid);
  const body = await encryptNotification(subscription, stringToUint8Array(
    // if its a primitive, convert to string, otherwise stringify
    typeof message.data === "string" || typeof message.data === "number" ? message.data.toString() : JSON.stringify(message.data)
  ));
  return {
    headers: {
      ...headers,
      ttl: (message.options?.ttl || 60).toString(),
      ...message.options?.urgency && {
        urgency: message.options.urgency
      },
      ...message.options?.topic && {
        topic: message.options.topic
      },
      "content-encoding": "aes128gcm",
      "content-length": body.byteLength.toString(),
      "content-type": "application/octet-stream"
    },
    method: "post",
    body
  };
}

// reminder-service.mjs
var reminderTable = "CREATE TABLE IF NOT EXISTS reminders (id TEXT PRIMARY KEY,title TEXT NOT NULL,kind TEXT NOT NULL,due_at INTEGER NOT NULL,created_at INTEGER NOT NULL,state TEXT NOT NULL DEFAULT 'waiting',fired_at INTEGER)";
async function ensureReminders(db) {
  await db.prepare(reminderTable).run();
  const { results } = await db.prepare("PRAGMA table_info(reminders)").all();
  for (const [name, type] of [["owner", "TEXT"], ["completed_at", "INTEGER"]]) if (!results.some((c) => c.name === name)) {
    try {
      await db.prepare(`ALTER TABLE reminders ADD COLUMN ${name} ${type}`).run();
    } catch (error) {
      if (!(await db.prepare("PRAGMA table_info(reminders)").all()).results.some((c) => c.name === name)) throw error;
    }
  }
  await db.prepare("CREATE TABLE IF NOT EXISTS reminder_devices (owner TEXT PRIMARY KEY,subscription TEXT NOT NULL)").run();
  await db.prepare("CREATE TABLE IF NOT EXISTS reminder_deliveries (reminder_id TEXT PRIMARY KEY,sent_at INTEGER,attempts INTEGER NOT NULL DEFAULT 0,next_attempt INTEGER NOT NULL DEFAULT 0,lease_until INTEGER NOT NULL DEFAULT 0,last_status INTEGER)").run();
}
var validOwner = (owner) => typeof owner === "string" && /^[a-f0-9]{64}$/.test(owner);
async function listOwned(db, owner) {
  if (!validOwner(owner)) throw Error("Ung\xFCltiges Ger\xE4t");
  await ensureReminders(db);
  return (await db.prepare("SELECT id,title,kind,due_at,created_at,state,fired_at FROM reminders WHERE owner=? ORDER BY state NOT IN ('waiting','due'),due_at DESC LIMIT 100").bind(owner).all()).results;
}
async function createOwned(db, owner, { title, kind, delayMinutes, dueAt }) {
  if (!validOwner(owner)) return null;
  const now = Math.floor(Date.now() / 1e3), due = delayMinutes === null ? dueAt : now + delayMinutes * 60;
  if (typeof title !== "string" || !title.trim() || title.length > 100 || !["alarm", "event"].includes(kind) || delayMinutes !== null && (!Number.isInteger(delayMinutes) || delayMinutes < 1) || !Number.isSafeInteger(due) || due <= now || due - now > 366 * 86400) return null;
  await ensureReminders(db);
  const reminder = { id: crypto.randomUUID(), title: title.trim(), kind, due_at: due, created_at: now, state: "waiting" };
  const result = await db.prepare("INSERT INTO reminders (id,title,kind,due_at,created_at,owner) SELECT ?,?,?,?,?,? WHERE (SELECT COUNT(*) FROM reminders WHERE owner=? AND state IN ('waiting','due'))<30").bind(reminder.id, reminder.title, kind, due, now, owner, owner).run();
  return result.meta.changes === 1 ? reminder : null;
}
async function changeOwned(db, owner, id, action) {
  if (!validOwner(owner) || typeof id !== "string" || !/^[a-f0-9-]{36}$/.test(id)) return false;
  await ensureReminders(db);
  const now = Math.floor(Date.now() / 1e3);
  const query = action === "cancel" ? "UPDATE reminders SET state='cancelled' WHERE owner=? AND id=? AND state='waiting'" : action === "complete" ? "UPDATE reminders SET state='completed',completed_at=? WHERE owner=? AND id=? AND (state='due' OR (state='waiting' AND due_at<=?))" : null;
  if (!query) return false;
  const result = await (action === "cancel" ? db.prepare(query).bind(owner, id) : db.prepare(query).bind(now, owner, id, now)).run();
  return result.meta.changes === 1;
}
var encode = (bytes) => btoa(String.fromCharCode(...new Uint8Array(bytes))).replaceAll("+", "-").replaceAll("/", "_").replaceAll("=", "");
async function vapidKeys(db) {
  await db.prepare("CREATE TABLE IF NOT EXISTS reminder_push_keys (id INTEGER PRIMARY KEY,public_key TEXT NOT NULL,private_key TEXT NOT NULL)").run();
  let row = await db.prepare("SELECT public_key,private_key FROM reminder_push_keys WHERE id=1").first();
  if (!row) {
    const pair = await crypto.subtle.generateKey({ name: "ECDSA", namedCurve: "P-256" }, true, ["sign", "verify"]);
    const publicKey = encode(await crypto.subtle.exportKey("raw", pair.publicKey));
    const privateKey = (await crypto.subtle.exportKey("jwk", pair.privateKey)).d;
    await db.prepare("INSERT OR IGNORE INTO reminder_push_keys VALUES (1,?,?)").bind(publicKey, privateKey).run();
    row = await db.prepare("SELECT public_key,private_key FROM reminder_push_keys WHERE id=1").first();
  }
  return { publicKey: row.public_key, privateKey: row.private_key, subject: "https://privat-test.kanarenportal.workers.dev/wecker/" };
}
async function publicPushKey(db) {
  return (await vapidKeys(db)).publicKey;
}
function safeSubscription(value) {
  try {
    const u = new URL(value.endpoint);
    const allowed = ["fcm.googleapis.com", "updates.push.services.mozilla.com", "web.push.apple.com"];
    if (u.protocol !== "https:" || u.port || u.username || u.password || u.hash || !allowed.includes(u.hostname) || value.endpoint.length > 2048) return null;
    if (!/^[A-Za-z0-9_-]{87}=?$/.test(value.keys?.p256dh) || !/^[A-Za-z0-9_-]{22}={0,2}$/.test(value.keys?.auth)) return null;
    return { endpoint: u.href, keys: { p256dh: value.keys.p256dh, auth: value.keys.auth }, expirationTime: null };
  } catch {
    return null;
  }
}
async function subscribe(db, owner, value) {
  if (!validOwner(owner)) return false;
  const subscription = safeSubscription(value);
  if (!subscription) return false;
  await ensureReminders(db);
  await db.prepare("INSERT INTO reminder_devices VALUES (?,?) ON CONFLICT(owner) DO UPDATE SET subscription=excluded.subscription").bind(owner, JSON.stringify(subscription)).run();
  return true;
}
async function unsubscribe(db, owner) {
  if (!validOwner(owner)) return false;
  await ensureReminders(db);
  await db.prepare("DELETE FROM reminder_devices WHERE owner=?").bind(owner).run();
  return true;
}
async function pushEnabled(db, owner) {
  if (!validOwner(owner)) return false;
  await ensureReminders(db);
  return !!await db.prepare("SELECT owner FROM reminder_devices WHERE owner=?").bind(owner).first();
}
async function dispatchReminders(db, now = Math.floor(Date.now() / 1e3), send = fetch) {
  await ensureReminders(db);
  await db.prepare("UPDATE reminders SET state='due',fired_at=? WHERE state='waiting' AND due_at<=?").bind(now, now).run();
  const day = Math.floor(now / 86400);
  await db.batch([
    db.prepare("CREATE TABLE IF NOT EXISTS reminder_maintenance (id INTEGER PRIMARY KEY,last_day INTEGER NOT NULL)"),
    db.prepare("INSERT OR IGNORE INTO reminder_maintenance VALUES (1,-1)"),
    db.prepare("DELETE FROM reminder_deliveries WHERE reminder_id IN (SELECT id FROM reminders WHERE state='completed' AND due_at<? AND completed_at<?) AND EXISTS (SELECT 1 FROM reminder_maintenance WHERE id=1 AND last_day<?)").bind(now - 86400, now - 86400, day),
    db.prepare("DELETE FROM reminders WHERE state='completed' AND due_at<? AND completed_at<? AND EXISTS (SELECT 1 FROM reminder_maintenance WHERE id=1 AND last_day<?)").bind(now - 86400, now - 86400, day),
    db.prepare("UPDATE reminder_maintenance SET last_day=? WHERE id=1 AND last_day<?").bind(day, day)
  ]);
  await db.prepare("INSERT OR IGNORE INTO reminder_deliveries (reminder_id) SELECT id FROM reminders WHERE state='due' AND owner IN (SELECT owner FROM reminder_devices)").run();
  const { results } = await db.prepare("SELECT r.id,r.title,r.owner,r.due_at,d.subscription FROM reminders r JOIN reminder_devices d ON d.owner=r.owner JOIN reminder_deliveries p ON p.reminder_id=r.id WHERE r.state='due' AND p.sent_at IS NULL AND p.attempts<10 AND p.next_attempt<=? AND p.lease_until<=? ORDER BY r.due_at LIMIT 20").bind(now, now).all();
  if (!results.length) return;
  const keys = await vapidKeys(db);
  for (const reminder of results) {
    const claimed = await db.prepare("UPDATE reminder_deliveries SET attempts=attempts+1,lease_until=? WHERE reminder_id=? AND sent_at IS NULL AND attempts<10 AND lease_until<=? AND next_attempt<=?").bind(now + 120, reminder.id, now, now).run();
    if (!claimed.meta.changes) continue;
    let status = 0;
    try {
      const subscription = safeSubscription(JSON.parse(reminder.subscription));
      if (!subscription) throw Error("Ung\xFCltiges Pushziel");
      const payload = await buildPushPayload({ data: JSON.stringify({ id: reminder.id, title: reminder.title, dueAt: reminder.due_at }), options: { ttl: 3600, urgency: "high", topic: reminder.id.replaceAll("-", "") } }, subscription, keys);
      const response = await send(subscription.endpoint, { ...payload, redirect: "manual", signal: AbortSignal.timeout(1e4) });
      status = response.status;
      if (response.ok) {
        await db.prepare("UPDATE reminder_deliveries SET sent_at=?,lease_until=0,last_status=? WHERE reminder_id=? AND lease_until=?").bind(now, status, reminder.id, now + 120).run();
        continue;
      }
      if (status === 404 || status === 410) await db.prepare("DELETE FROM reminder_devices WHERE owner=? AND subscription=?").bind(reminder.owner, reminder.subscription).run();
    } catch {
    }
    await db.prepare("UPDATE reminder_deliveries SET lease_until=0,next_attempt=?,last_status=? WHERE reminder_id=? AND lease_until=?").bind(now + 60, status, reminder.id, now + 120).run();
  }
}

// worker.js
var siteWeatherUrl = "https://teneriffa-tagblick.sugaryhawk514.chatgpt.site/api/weather?part=weather&verify=1";
function jobAdapter(env, id) {
  const bound = env["JOB_" + id.toUpperCase()];
  if (bound) return bound;
  return id === "wetter" ? { fetch: () => fetch(siteWeatherUrl, { headers: { Accept: "application/json" }, signal: AbortSignal.timeout(6e4) }) } : null;
}
var jobsTable = "CREATE TABLE IF NOT EXISTS jobs (id TEXT PRIMARY KEY, enabled INTEGER NOT NULL DEFAULT 0, interval_minutes INTEGER NOT NULL, next_run INTEGER NOT NULL DEFAULT 0, attempts INTEGER NOT NULL DEFAULT 0, status TEXT NOT NULL DEFAULT 'paused', lease_until INTEGER NOT NULL DEFAULT 0, last_error TEXT, last_success INTEGER, refresh_requested INTEGER NOT NULL DEFAULT 0)";
async function ensureJobs(db) {
  await db.prepare(jobsTable).run();
  const { results } = await db.prepare("PRAGMA table_info(jobs)").all();
  if (!results.some((column) => column.name === "refresh_requested")) {
    try {
      await db.prepare("ALTER TABLE jobs ADD COLUMN refresh_requested INTEGER NOT NULL DEFAULT 0").run();
    } catch (error) {
      const check = await db.prepare("PRAGMA table_info(jobs)").all();
      if (!check.results.some((column) => column.name === "refresh_requested")) throw error;
    }
  }
}
var reminderFields = "id,title,kind,due_at,created_at,state,fired_at";
var SchedulerAdmin = class extends WorkerEntrypoint {
  async deviceReminders(owner) {
    return listOwned(this.env.DB, owner);
  }
  async createDeviceReminder(owner, input) {
    return createOwned(this.env.DB, owner, input);
  }
  async changeDeviceReminder(owner, id, action) {
    return changeOwned(this.env.DB, owner, id, action);
  }
  async devicePushKey() {
    return publicPushKey(this.env.DB);
  }
  async subscribeDevice(owner, input) {
    return subscribe(this.env.DB, owner, input);
  }
  async unsubscribeDevice(owner) {
    return unsubscribe(this.env.DB, owner);
  }
  async devicePushEnabled(owner) {
    return pushEnabled(this.env.DB, owner);
  }
  async listReminders() {
    await ensureReminders(this.env.DB);
    const { results } = await this.env.DB.prepare("SELECT " + reminderFields + " FROM reminders WHERE owner IS NULL ORDER BY state!='waiting', CASE WHEN state='waiting' THEN due_at END, due_at DESC LIMIT 100").all();
    return results;
  }
  async getReminder(id) {
    await ensureReminders(this.env.DB);
    return this.env.DB.prepare("SELECT " + reminderFields + " FROM reminders WHERE id=? AND owner IS NULL AND state!='cancelled'").bind(id).first();
  }
  async createReminder({ title, kind, delayMinutes, dueAt }) {
    const now = Math.floor(Date.now() / 1e3);
    const due = delayMinutes === null ? dueAt : now + delayMinutes * 60;
    if (typeof title !== "string" || !title.trim() || title.length > 100 || !["alarm", "event"].includes(kind) || delayMinutes !== null && (!Number.isInteger(delayMinutes) || delayMinutes < 1) || !Number.isSafeInteger(due) || due <= now || due - now > 366 * 86400) return false;
    await ensureReminders(this.env.DB);
    await this.env.DB.prepare("INSERT INTO reminders (id,title,kind,due_at,created_at) VALUES (?,?,?,?,?)").bind(crypto.randomUUID(), title.trim(), kind, due, now).run();
    return true;
  }
  async cancelReminder(id) {
    await ensureReminders(this.env.DB);
    const result = await this.env.DB.prepare("UPDATE reminders SET state='cancelled' WHERE id=? AND owner IS NULL AND state='waiting'").bind(id).run();
    return result.meta.changes === 1;
  }
  async control(id, action) {
    if (!["retrytest", "wetter", "bus", "meldungen"].includes(id) || !["start", "pause", "delete"].includes(action)) throw new Error("Ung\xFCltige Aktion");
    if (action === "start" && id !== "retrytest" && !jobAdapter(this.env, id)) return false;
    await ensureJobs(this.env.DB);
    const now = Math.floor(Date.now() / 1e3);
    const q = action === "start" ? "UPDATE jobs SET enabled=1,refresh_requested=0,attempts=0,next_run=?,status='waiting',last_error=NULL WHERE id=? AND lease_until<=?" : action === "delete" ? "UPDATE jobs SET enabled=0,refresh_requested=0,next_run=0,status='deleted' WHERE id=? AND lease_until<=?" : "UPDATE jobs SET enabled=0,refresh_requested=0,next_run=0,status='paused' WHERE id=? AND lease_until<=?";
    const stmt = this.env.DB.prepare(q);
    const result = await (action === "start" ? stmt.bind(now, id, now) : stmt.bind(id, now)).run();
    return result.meta.changes === 1;
  }
  async requestRefresh(id) {
    if (!["wetter", "bus", "meldungen"].includes(id)) throw new Error("Ung\xFCltiger Auftrag");
    if (!jobAdapter(this.env, id)) return { accepted: false, reason: "Datenadapter fehlt" };
    await ensureJobs(this.env.DB);
    const now = Math.floor(Date.now() / 1e3);
    const result = await this.env.DB.prepare("UPDATE jobs SET refresh_requested=1,attempts=0,next_run=?,status='waiting',last_error=NULL WHERE id=? AND status!='deleted' AND refresh_requested=0 AND lease_until<=?").bind(now, id, now).run();
    return { accepted: result.meta.changes === 1, reason: result.meta.changes === 1 ? null : "Auftrag fehlt, l\xE4uft bereits oder ist vorgemerkt" };
  }
  async listJobs() {
    await ensureJobs(this.env.DB);
    const { results } = await this.env.DB.prepare("SELECT id,enabled,refresh_requested,interval_minutes,next_run,attempts,status,last_success,last_error FROM jobs WHERE status!='deleted' ORDER BY id").all();
    return results.map((job) => ({ ...job, adapter_ready: job.id === "systemtest" || job.id === "retrytest" || Boolean(jobAdapter(this.env, job.id)) }));
  }
};
var worker_default = {
  async fetch(request, env) {
    const url = new URL(request.url);
    if (url.pathname === "/" || url.pathname === "/anzeige") {
      let last = null;
      try {
        last = (await env.DB.prepare("SELECT last_success FROM jobs WHERE id='systemtest'").first())?.last_success ?? null;
      } catch {
      }
      const now = Date.now();
      const fmt = (t) => new Intl.DateTimeFormat("de-DE", { timeZone: "Atlantic/Canary", dateStyle: "full", timeStyle: "medium" }).format(t);
      const fresh = last !== null && now - last * 1e3 < 18e4;
      return new Response(`<!doctype html><html lang="de"><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><meta http-equiv="refresh" content="30"><title>Zeitsteuerung</title><style>:root{color-scheme:light dark}body{font:1.1rem/1.6 system-ui;max-width:42rem;margin:auto;padding:1rem}dt{font-weight:bold}dd{margin:0 0 1rem}</style><h1>Zeitsteuerung</h1><dl><dt>Serverzeit (Kanaren)</dt><dd>${fmt(now)}</dd><dt>Letzter automatischer Test</dt><dd>${last === null ? "Noch nicht best\xE4tigt" : fmt(last * 1e3)}</dd><dt>Status</dt><dd>${fresh ? "Aktueller Test erfolgreich" : "Automatische Ausf\xFChrung nicht best\xE4tigt"}</dd><dt>N\xE4chster erwarteter Minutentermin</dt><dd>${fmt((Math.floor(now / 6e4) + 1) * 6e4)}</dd></dl><p>Anzeige wird alle 30 Sekunden aktualisiert.</p><p><a href="/anzeige">Jetzt aktualisieren</a></p></html>`, { headers: { "Content-Type": "text/html; charset=utf-8", "Cache-Control": "no-store", "X-Content-Type-Options": "nosniff", "Content-Security-Policy": "default-src 'none'; style-src 'unsafe-inline'; frame-ancestors 'none'" } });
    }
    if (url.pathname === "/teststatus") {
      try {
        const row = await env.DB.prepare("SELECT last_success FROM jobs WHERE id='systemtest'").first();
        return Response.json({ last_success: row?.last_success ?? null, utc: (/* @__PURE__ */ new Date()).toISOString() }, { headers: { "Cache-Control": "no-store" } });
      } catch {
        return Response.json({ status: "pending" }, { status: 503, headers: { "Cache-Control": "no-store" } });
      }
    }
    if (url.pathname === "/zeit") return Response.json({ utc: (/* @__PURE__ */ new Date()).toISOString(), zone: "Atlantic/Canary" }, { headers: { "Cache-Control": "no-store" } });
    return new Response("Not found", { status: 404 });
  },
  async scheduled(event, env) {
    if (!env.DB) return;
    await ensureJobs(env.DB);
    await env.DB.prepare("INSERT OR IGNORE INTO jobs(id,interval_minutes) VALUES ('wetter',60),('bus',1440),('meldungen',2880)").run();
    const now = Math.floor(Date.now() / 1e3);
    await dispatchReminders(env.DB, now);
    await env.DB.prepare("INSERT OR IGNORE INTO jobs(id,interval_minutes) VALUES ('retrytest',1)").run();
    await env.DB.prepare("INSERT INTO jobs(id,enabled,interval_minutes,next_run,status,last_success) VALUES ('systemtest',0,1,0,'ok',?) ON CONFLICT(id) DO UPDATE SET last_success=excluded.last_success,status='ok'").bind(now).run();
    await env.DB.prepare("UPDATE jobs SET enabled=0,refresh_requested=0,next_run=0,status='error',last_error='Letzter Versuch abgelaufen',lease_until=0 WHERE status='running' AND attempts>=99 AND lease_until<=?").bind(now).run();
    const { results } = await env.DB.prepare("SELECT id,attempts FROM jobs WHERE (enabled=1 OR refresh_requested=1) AND next_run<=? AND lease_until<=? AND attempts<99").bind(now, now).all();
    for (const { id, attempts } of results) {
      const claim = await env.DB.prepare("UPDATE jobs SET lease_until=?, attempts=attempts+1,status='running' WHERE id=? AND (enabled=1 OR refresh_requested=1) AND next_run<=? AND lease_until<=? AND attempts<99").bind(now + 120, id, now, now).run();
      if (!claim.meta.changes) continue;
      try {
        if (id === "retrytest") {
          if (attempts < 2) throw new Error("Absichtlicher Testfehler");
          await env.DB.prepare("UPDATE jobs SET enabled=0,status='ok',last_success=?,next_run=0,lease_until=0,last_error=NULL WHERE id=? AND lease_until=?").bind(now, id, now + 120).run();
          continue;
        }
        const target = jobAdapter(env, id);
        if (!target) throw new Error("Datenadapter fehlt");
        const res = await target.fetch("https://internal/run", { method: "POST", signal: AbortSignal.timeout(2e4) });
        await verifyAdapterResponse(res);
        await env.DB.prepare("UPDATE jobs SET refresh_requested=0,attempts=0,status='ok',last_success=?,next_run=CASE WHEN enabled=1 THEN ?+interval_minutes*60 ELSE 0 END,lease_until=0,last_error=NULL WHERE id=? AND lease_until=?").bind(now, now, id, now + 120).run();
      } catch (e) {
        await env.DB.prepare("UPDATE jobs SET enabled=CASE WHEN attempts>=99 THEN 0 ELSE enabled END,refresh_requested=CASE WHEN attempts>=99 THEN 0 ELSE refresh_requested END,status=CASE WHEN attempts>=99 THEN 'error' ELSE 'retry' END, next_run=CASE WHEN attempts>=99 THEN 0 ELSE ? END,lease_until=0,last_error=? WHERE id=? AND lease_until=?").bind(now + 60, String(e.message).slice(0, 200), id, now + 120).run();
      }
    }
  }
};
export {
  SchedulerAdmin,
  worker_default as default
};
