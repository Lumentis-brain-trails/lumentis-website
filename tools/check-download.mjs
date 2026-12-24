#!/usr/bin/env node
/**
 * Check that the page's own code opens what the tool protects.
 *
 *   node tools/check-download.mjs            self-test: a throwaway password and file in a
 *                                            temporary folder, opened by assets/js/download.js;
 *                                            a wrong password and a swapped part must fail
 *   node tools/check-download.mjs <slug>     the same code on downloads/<slug> with the real
 *                                            password from .env-download-apk (not in CI)
 */
import { execFileSync } from "node:child_process";
import { createHash, randomBytes } from "node:crypto";
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";

const here = path.dirname(fileURLToPath(import.meta.url));
const site = path.resolve(here, "..");
// the page's script, run as the page runs it but with no document: only its functions
new Function("window", readFileSync(path.join(site, "assets/js/download.js"), "utf8"))(undefined);
const page = globalThis.LumentisDownload;

async function openAll(root, slug, password) {
  const dir = path.join(root, "downloads", slug);
  const manifest = JSON.parse(readFileSync(path.join(dir, "manifest.json"), "utf8"));
  const key = await page.keyFor(password, manifest);
  if (!(await page.opens(key, manifest))) return { manifest, plain: null };
  const parts = [];
  for (let i = 0; i < manifest.parts.length; i += 1)
    parts.push(Buffer.from(await page.openPart(key, manifest, i, readFileSync(path.join(dir, manifest.parts[i].file)))));
  return { manifest, plain: Buffer.concat(parts) };
}

function check(ok, what) {
  if (!ok) {
    console.error(`FAILED: ${what}`);
    process.exit(1);
  }
  console.log(`ok: ${what}`);
}

const slug = process.argv[2];
if (slug) {
  const line = readFileSync(path.join(site, ".env-download-apk"), "utf8")
    .split("\n")
    .find((l) => l.startsWith("DOWNLOAD_APK_PASSWORD="));
  const { manifest, plain } = await openAll(site, slug, line.slice("DOWNLOAD_APK_PASSWORD=".length));
  check(plain !== null, "the page's code accepts the password");
  check(
    createHash("sha256").update(plain).digest("hex") === manifest.sha256 && plain.length === manifest.bytes,
    `the page's code opens ${manifest.name} (${plain.length} bytes) as the manifest describes it`
  );
} else {
  const root = mkdtempSync(path.join(tmpdir(), "lumentis-download-"));
  try {
    const env = { ...process.env, DOWNLOAD_ROOT: root, DOWNLOAD_ENV_FILE: path.join(root, "password.env") };
    const tool = (...args) => execFileSync(process.execPath, [path.join(here, "protect-download.mjs"), ...args], { env, stdio: "pipe" });
    tool("password");
    const password = readFileSync(env.DOWNLOAD_ENV_FILE, "utf8").match(/DOWNLOAD_APK_PASSWORD=(.+)/)[1];
    check(/^[a-z2-9]{4}(-[a-z2-9]{4}){3}$/.test(password), "a new password is four groups a phone can type");
    const file = path.join(root, "sample.bin");
    const original = randomBytes(9 * 1024 * 1024 + 123);
    writeFileSync(file, original);
    tool("protect", file, "sample", "--name", "sample.apk");
    tool("verify", "sample", file);
    const right = await openAll(root, "sample", `  ${password.toUpperCase().replace(/-/g, " ")} `);
    check(right.plain !== null && right.plain.equals(original), "the page opens three parts into the original file, whatever the case, spaces and dashes");
    check((await openAll(root, "sample", password.replace(/-/g, ""))).plain !== null, "the password typed in one piece opens it too");
    check((await openAll(root, "sample", `${password}x`)).plain === null, "a wrong password is told before anything is downloaded");
    const dir = path.join(root, "downloads", "sample");
    const first = readFileSync(path.join(dir, "part-000.bin"));
    writeFileSync(path.join(dir, "part-000.bin"), readFileSync(path.join(dir, "part-001.bin")));
    writeFileSync(path.join(dir, "part-001.bin"), first);
    const swapped = await openAll(root, "sample", password).then(() => false, () => true);
    check(swapped, "parts put in another order do not open");
    const sealed = Buffer.concat(["part-000.bin", "part-001.bin", "part-002.bin"].map((f) => readFileSync(path.join(dir, f))));
    check(!sealed.includes(original.subarray(0, 64)), "nothing of the file is readable in the published parts");
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
}
