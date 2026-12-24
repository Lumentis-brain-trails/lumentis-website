/* The password page (download.html): fetch the encrypted parts of a file, open them in
   the browser with a key made from the password, and hand the file over. The password
   is never sent anywhere; without it the parts are noise. Format and reasons are in
   tools/protect-download.mjs, which writes downloads/<slug>/. */
(function (root) {
  "use strict";

  var CHECK_WORD = "lumentis-download";
  var CHECK_COUNTER = 0xffffffff;

  /** Only letters and digits count, in any case: the same rule as the tool that encrypts. */
  function normalise(password) {
    return password.toLowerCase().replace(/[^a-z0-9]/g, "");
  }

  function fromBase64(text) {
    var raw = atob(text);
    var out = new Uint8Array(raw.length);
    for (var i = 0; i < raw.length; i += 1) out[i] = raw.charCodeAt(i);
    return out;
  }

  function nonceFor(prefix, counter) {
    var nonce = new Uint8Array(12);
    nonce.set(prefix, 0);
    new DataView(nonce.buffer).setUint32(8, counter);
    return nonce;
  }

  /** The key the password makes for this file. Slow on purpose (kdf.iterations). */
  async function keyFor(password, manifest) {
    var subtle = root.crypto.subtle;
    var base = await subtle.importKey("raw", new TextEncoder().encode(normalise(password)), "PBKDF2", false, ["deriveKey"]);
    return subtle.deriveKey(
      { name: "PBKDF2", hash: manifest.kdf.hash, salt: fromBase64(manifest.kdf.salt), iterations: manifest.kdf.iterations },
      base,
      { name: "AES-GCM", length: 256 },
      false,
      ["decrypt"]
    );
  }

  function open(key, nonce, aad, sealed) {
    return root.crypto.subtle.decrypt({ name: "AES-GCM", iv: nonce, additionalData: new TextEncoder().encode(aad) }, key, sealed);
  }

  /** Whether the key opens this file: told from one small word, before any download. */
  async function opens(key, manifest) {
    try {
      var word = await open(key, nonceFor(fromBase64(manifest.nonce), CHECK_COUNTER), "check", fromBase64(manifest.check));
      return new TextDecoder().decode(word) === CHECK_WORD;
    } catch (_) {
      return false;
    }
  }

  /** One part, decrypted. Throws if it is not the part the manifest means. */
  function openPart(key, manifest, index, sealed) {
    return open(key, nonceFor(fromBase64(manifest.nonce), index), manifest.name + "|" + index + "|" + manifest.parts.length, sealed);
  }

  root.LumentisDownload = { normalise: normalise, keyFor: keyFor, opens: opens, openPart: openPart };

  if (!root.document) return; // the functions above are also run by tools/check-download.mjs

  var doc = root.document;
  var form = doc.getElementById("downloadForm");
  if (!form) return;
  var input = doc.getElementById("downloadPassword");
  var show = doc.getElementById("downloadShow");
  var button = doc.getElementById("downloadButton");
  var status = doc.getElementById("downloadStatus");
  var bar = doc.getElementById("downloadBar");
  var meter = doc.getElementById("downloadMeter");
  var save = doc.getElementById("downloadSave");
  var about = doc.getElementById("downloadAbout");

  var asked = new URLSearchParams(root.location.search).get("file") || "";
  var slug = /^[a-z0-9-]+$/.test(asked) ? asked : form.getAttribute("data-file");
  var base = "downloads/" + slug + "/";
  var manifest = null;
  var done = []; // parts already opened, kept so that trying again does not start over
  var busy = false;

  function megabytes(bytes) {
    return Math.max(1, Math.round(bytes / 1048576)) + " MB";
  }

  function say(text, problem) {
    status.textContent = text;
    status.classList.toggle("is-problem", Boolean(problem));
  }

  function progress(bytes, total) {
    meter.hidden = false;
    bar.style.width = Math.min(100, (bytes / total) * 100).toFixed(1) + "%";
    meter.setAttribute("aria-valuenow", String(Math.round((bytes / total) * 100)));
  }

  function working(on) {
    busy = on;
    button.disabled = on;
    input.disabled = on;
  }

  async function fetchPart(part, onBytes) {
    var response = await fetch(base + part.file);
    if (!response.ok) throw new Error("part");
    if (!response.body || !response.body.getReader) {
      var whole = new Uint8Array(await response.arrayBuffer());
      onBytes(whole.length);
      return whole;
    }
    var reader = response.body.getReader();
    var out = new Uint8Array(part.bytes);
    var at = 0;
    for (;;) {
      var step = await reader.read();
      if (step.done) break;
      if (at + step.value.length > out.length) throw new Error("part");
      out.set(step.value, at);
      at += step.value.length;
      onBytes(step.value.length);
    }
    if (at !== out.length) throw new Error("part");
    return out;
  }

  async function start() {
    if (busy || !manifest) return;
    if (!normalise(input.value)) {
      say("Enter the password you were given.", true);
      input.focus();
      return;
    }
    working(true);
    save.hidden = true;
    say("Checking the password…");
    var key;
    try {
      key = await keyFor(input.value, manifest);
    } catch (_) {
      key = null;
    }
    if (!key || !(await opens(key, manifest))) {
      working(false);
      say("That password does not open the download. Check it and try again.", true);
      input.focus();
      input.select();
      return;
    }
    var total = manifest.parts.reduce(function (sum, part) { return sum + part.bytes; }, 0);
    var got = manifest.parts.reduce(function (sum, part, i) { return sum + (done[i] ? part.bytes : 0); }, 0);
    try {
      for (var i = 0; i < manifest.parts.length; i += 1) {
        if (done[i]) continue;
        var before = got;
        var sealed = await fetchPart(manifest.parts[i], function (bytes) {
          got += bytes;
          progress(got, total);
          say("Downloading… " + megabytes(got) + " of " + megabytes(total));
        });
        got = before + manifest.parts[i].bytes;
        done[i] = await openPart(key, manifest, i, sealed);
      }
    } catch (_) {
      working(false);
      say("The download was interrupted. Check your connection and try again: it goes on from where it stopped.", true);
      return;
    }
    progress(total, total);
    say("Preparing the file…");
    var url = URL.createObjectURL(new Blob(done, { type: manifest.type }));
    save.href = url;
    save.setAttribute("download", manifest.name);
    save.textContent = "Save " + manifest.name;
    save.hidden = false;
    working(false);
    say("Your download has started. If nothing happened, use the button below.");
    save.click();
  }

  form.addEventListener("submit", function (event) {
    event.preventDefault();
    start();
  });
  show.addEventListener("change", function () {
    input.type = show.checked ? "text" : "password";
  });

  if (!root.crypto || !root.crypto.subtle || !root.fetch || !root.TextEncoder) {
    button.disabled = true;
    say("This browser cannot open the download. Use a recent Chrome, Edge, Firefox or Safari.", true);
    return;
  }
  button.disabled = true;
  fetch(base + "manifest.json", { cache: "no-store" })
    .then(function (response) {
      if (!response.ok) throw new Error("manifest");
      return response.json();
    })
    .then(function (found) {
      manifest = found;
      about.textContent = found.label + " · " + megabytes(found.bytes);
      button.disabled = false;
    })
    .catch(function () {
      say("There is nothing to download here at the moment.", true);
    });
})(typeof window !== "undefined" ? window : globalThis);
