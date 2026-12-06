// minimal .env loader. .env.txt too because Notepad likes to add .txt
import { existsSync, readFileSync } from 'node:fs';

const candidates = ['../.env', '../.env.txt', '../../.env', '../../.env.txt'].map((p) => new URL(p, import.meta.url));
export const envFile = candidates.find((f) => existsSync(f)) ?? null;

if (envFile) {
  for (const line of readFileSync(envFile, 'utf8')
    .replace(/^\uFEFF/, '')
    .split(/\r?\n/)) {
    const m = line.match(/^\s*([A-Z0-9_]+)\s*=\s*(.*?)\s*$/i);
    if (!m || line.trim().startsWith('#')) continue;
    const value = m[2].replace(/^(['"])(.*)\1$/, '$2');
    if (process.env[m[1]] === undefined) process.env[m[1]] = value;
  }
}
