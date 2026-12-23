import { mkdir, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { cssValue, loadTokens, nest, packageRoot } from './tokens-core.mjs';

const tokens = await loadTokens();
const dist = path.join(packageRoot, 'dist');
await mkdir(dist, { recursive: true });
const note = '생성 파일입니다. packages/tokens/src 를 고친 뒤 pnpm tokens:build 를 실행하세요.';
const semantic = nest(tokens.filter((t) => t.tier === 'semantic'));
const component = nest(tokens.filter((t) => t.tier === 'component'));
const groups = Object.entries(semantic);

const js = [`/* ${note} */`, ...groups.map(([name, value]) => `export const ${name} = ${JSON.stringify(value, null, 2)};`), `export const component = ${JSON.stringify(component, null, 2)};`, ''].join('\n');
const css = [`/* ${note} */`, ':root {', ...tokens.map((t) => `  ${t.css}: ${t.alias ? `var(--hmi-${tokens.find((x) => x.path === t.alias).css.slice(6)})` : cssValue(t)};`), '}', ''].join('\n');
const typeOf = (v, pad = '') => (typeof v === 'object' ? `{\n${Object.entries(v).map(([k, x]) => `${pad}  readonly ${JSON.stringify(k)}: ${typeOf(x, `${pad}  `)};`).join('\n')}\n${pad}}` : typeof v);
const dts = [`/* ${note} */`, ...groups.map(([name, value]) => `export declare const ${name}: ${typeOf(value)};`), `export declare const component: ${typeOf(component)};`, ''].join('\n');
const manifest = tokens.map(({ path: p, css: c, tier, type, value, alias, description }) => ({ path: p, css: c, tier, type, value, ...(alias ? { alias } : {}), description }));

await Promise.all([
  writeFile(path.join(dist, 'tokens.js'), js),
  writeFile(path.join(dist, 'tokens.css'), css),
  writeFile(path.join(dist, 'tokens.d.ts'), dts),
  writeFile(path.join(dist, 'tokens.manifest.json'), `${JSON.stringify(manifest, null, 1)}\n`),
]);
console.log(`토큰 ${tokens.length}개를 만들었습니다`);
