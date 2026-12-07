// Runs the door generator through thousands of simulated runs and checks the rules from docs/GAME_DESIGN.md.
// Usage: npm run check
import { build } from 'esbuild';
import { resolve } from 'node:path';
import { pathToFileURL } from 'node:url';

const out = resolve('node_modules/.cache/check-rooms.mjs');
await build({ entryPoints: ['scripts/check-rooms.entry.ts'], bundle: true, format: 'esm', platform: 'node', outfile: out, logLevel: 'silent' });
await import(pathToFileURL(out).href);
