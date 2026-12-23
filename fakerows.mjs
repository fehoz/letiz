#!/usr/bin/env node
// letiz: generate seeded fake records for tests.
import { readFileSync } from "node:fs";

const FIRST = ["Ada", "Bram", "Cleo", "Dario", "Edda", "Fenn", "Gita", "Hugo", "Ines", "Juno", "Kofi", "Lena"];
const LAST = ["Alder", "Birch", "Cedar", "Dune", "Ember", "Flint", "Grove", "Heath", "Isle", "Juniper"];
const WORDS = ["amber", "basin", "cobalt", "delta", "echo", "fable", "garnet", "harbor", "indigo", "juniper", "kettle", "lumen"];

function mulberry32(seed) {
  return () => {
    seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), seed | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function range(args, lo, hi) {
  const [a, b] = args.length === 2 ? args.map(Number) : [lo, hi];
  if (!Number.isFinite(a) || !Number.isFinite(b) || a > b) throw new Error(`bad range ${args.join(":")}`);
  return [a, b];
}

const int = (rand, a, b) => a + Math.floor(rand() * (b - a + 1));
const pick = (rand, list) => list[int(rand, 0, list.length - 1)];

// Each type receives (random, row number, arguments after the colon).
const TYPES = {
  id: (_r, n) => n + 1,
  uuid: (r) =>
    "xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx".replace(/[xy]/g, (c) =>
      (c === "x" ? int(r, 0, 15) : int(r, 8, 11)).toString(16)),
  first: (r) => pick(r, FIRST),
  name: (r) => `${pick(r, FIRST)} ${pick(r, LAST)}`,
  email: (r, n) => `${pick(r, FIRST).toLowerCase()}.${n + 1}@example.test`,
  int: (r, _n, a) => int(r, ...range(a, 0, 100).map(Math.trunc)),
  float: (r, _n, a) => {
    const [lo, hi] = range(a, 0, 1);
    return Math.round((lo + r() * (hi - lo)) * 100) / 100;
  },
  bool: (r, _n, a) => r() < (a.length ? Number(a[0]) : 0.5),
  date: (r, _n, a) => {
    const [from, to] = (a.length === 2 ? a : ["2020-01-01", "2025-12-31"]).map((d) => Date.parse(d) / 86400000);
    if (!Number.isFinite(from) || !Number.isFinite(to) || from > to) throw new Error(`bad date range ${a.join(":")}`);
    return new Date(int(r, from, to) * 86400000).toISOString().slice(0, 10);
  },
  word: (r) => pick(r, WORDS),
  words: (r, _n, a) => Array.from({ length: Number(a[0] ?? 4) }, () => pick(r, WORDS)).join(" "),
  oneof: (r, _n, a) => {
    if (!a.length) throw new Error("oneof needs choices, e.g. oneof:red|green");
    return pick(r, a.join(":").split("|"));
  },
};

function compile(schema) {
  return Object.entries(schema).map(([field, spec]) => {
    let [type, ...args] = String(spec).split(":");
    const optional = type.endsWith("?");
    if (optional) type = type.slice(0, -1);
    if (!Object.hasOwn(TYPES, type)) throw new Error(`field ${field}: unknown type "${type}"`);
    return { field, make: TYPES[type], args, optional };
  });
}

const csvCell = (v) => (v === null ? "" : /[",\r\n]/.test(String(v)) ? `"${String(v).replace(/"/g, '""')}"` : String(v));

function main(argv) {
  let file, count = 10, seed = 1, format = "json";
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    if (a === "-n") count = Number(argv[++i]);
    else if (a === "--seed") seed = Number(argv[++i]);
    else if (a === "-f") format = argv[++i];
    else if (!a.startsWith("-") && !file) file = a;
    else throw new Error(`unknown argument ${a}`);
  }
  if (!file) throw new Error("usage: fakerows.mjs schema.json [-n COUNT] [--seed N] [-f json|jsonl|csv]");
  if (!Number.isInteger(count) || count < 0 || count > 1e6) throw new Error("-n must be 0 to 1000000");
  if (!Number.isInteger(seed)) throw new Error("--seed must be an integer");
  if (!["json", "jsonl", "csv"].includes(format)) throw new Error("-f must be json, jsonl or csv");
  const fields = compile(JSON.parse(readFileSync(file, "utf8")));
  const rand = mulberry32(seed);
  const records = Array.from({ length: count }, (_, n) =>
    Object.fromEntries(fields.map((f) => [f.field, f.optional && rand() < 0.2 ? null : f.make(rand, n, f.args)])));
  if (format === "json") console.log(JSON.stringify(records, null, 2));
  else if (format === "jsonl") records.forEach((r) => console.log(JSON.stringify(r)));
  else {
    console.log(fields.map((f) => csvCell(f.field)).join(","));
    records.forEach((r) => console.log(fields.map((f) => csvCell(r[f.field])).join(",")));
  }
}

try {
  main(process.argv.slice(2));
} catch (err) {
  console.error(`error: ${err.message}`);
  process.exitCode = 1;
}
