#!/usr/bin/env node
// Verifies the third-party libraries in vendor/ against vendor-manifest.json.
//
//   node scripts/verify-vendor.mjs             offline: hash every vendor file and compare
//   node scripts/verify-vendor.mjs --upstream  also download each npm release and confirm the
//                                              recorded hash is really what that release ships
//
// The offline check catches accidental edits and unrecorded files. The upstream check proves
// provenance: the bytes we serve are the bytes the library authors published, not a modified copy.
// Exit code is 1 if anything does not match, so CI fails.

import { createHash } from "node:crypto";
import { execFileSync } from "node:child_process";
import { mkdirSync, mkdtempSync, readdirSync, readFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const root = resolve(fileURLToPath(import.meta.url), "..", "..");
const vendorDir = join(root, "vendor");
const manifest = JSON.parse(readFileSync(join(root, "vendor-manifest.json"), "utf8"));

const sha256 = (path) => createHash("sha256").update(readFileSync(path)).digest("hex");

const problems = [];

// 1. The manifest and the directory must list the same files: nothing unrecorded, nothing missing.
const listed = new Set(manifest.files.map((f) => f.file));
const present = new Set(readdirSync(vendorDir));
for (const name of present) if (!listed.has(name)) problems.push(`vendor/${name} is not in vendor-manifest.json`);
for (const name of listed) if (!present.has(name)) problems.push(`vendor/${name} is listed but missing`);

// 2. Every present file must match its recorded hash.
for (const entry of manifest.files) {
  if (!present.has(entry.file)) continue;
  const actual = sha256(join(vendorDir, entry.file));
  if (actual === entry.sha256) {
    console.log(`ok   vendor/${entry.file}  ${entry.package}@${entry.version}`);
  } else {
    problems.push(`vendor/${entry.file} hash ${actual} does not match manifest ${entry.sha256}`);
  }
}

// 3. Optional: compare the recorded hashes with the files inside the official npm tarballs.
if (process.argv.includes("--upstream")) {
  const work = mkdtempSync(join(tmpdir(), "vendor-verify-"));
  try {
    const specs = [...new Set(manifest.files.map((f) => `${f.package}@${f.version}`))];
    for (const spec of specs) {
      // `npm pack` downloads the tarball and checks it against the registry's integrity hash.
      // execFileSync (no shell) so a package name can never be interpreted as a command.
      const out = execFileSync("npm", ["pack", spec, "--json", "--pack-destination", work], { encoding: "utf8" });
      const tarball = join(work, JSON.parse(out)[0].filename);
      const dest = join(work, spec.replace(/[@/]/g, "_"));
      mkdirSync(dest);
      execFileSync("tar", ["-xzf", tarball, "-C", dest]);
      for (const entry of manifest.files.filter((f) => `${f.package}@${f.version}` === spec)) {
        let upstream;
        try {
          upstream = sha256(join(dest, "package", entry.source));
        } catch {
          problems.push(`${spec} has no file ${entry.source}`);
          continue;
        }
        if (upstream === entry.sha256) console.log(`ok   ${spec}/${entry.source} matches upstream`);
        else problems.push(`${spec}/${entry.source} upstream hash ${upstream} does not match manifest ${entry.sha256}`);
      }
    }
  } finally {
    rmSync(work, { recursive: true, force: true });
  }
}

if (problems.length) {
  for (const p of problems) console.error(`FAIL ${p}`);
  process.exit(1);
}
console.log("All vendored files verified.");
