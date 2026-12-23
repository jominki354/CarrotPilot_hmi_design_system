/* DTCG 토큰 원본을 읽어 별칭을 풀고, 코드·CSS·문서가 함께 쓰는 한 벌의 목록으로 만든다. */
import { readFile, readdir } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

export const packageRoot = path.dirname(fileURLToPath(import.meta.url));
const src = path.join(packageRoot, 'src');
const TYPES = new Set(['color', 'number', 'dimension', 'duration', 'fontFamily', 'fontWeight', 'string']);
const kebab = (s) => s.replace(/([a-z0-9])([A-Z])/g, '$1-$2').toLowerCase();

function walk(node, trail, tier, file, out) {
  if (node && typeof node === 'object' && '$value' in node) {
    if (!TYPES.has(node.$type)) throw new Error(`${file}: ${trail.join('.')} — 알 수 없는 $type ${node.$type}`);
    out.push({ path: trail.join('.'), tier, file, type: node.$type, raw: node.$value, description: node.$description || '' });
    return;
  }
  for (const [key, child] of Object.entries(node)) if (!key.startsWith('$')) walk(child, [...trail, key], tier, file, out);
}

export async function loadTokens() {
  const list = [];
  const read = async (rel, tier) => walk(JSON.parse(await readFile(path.join(src, rel), 'utf8')), [], tier, `src/${rel}`, list);
  await read('primitive.tokens.json', 'primitive');
  await read('semantic.tokens.json', 'semantic');
  for (const name of (await readdir(path.join(src, 'components'))).filter((n) => n.endsWith('.tokens.json')).sort()) await read(`components/${name}`, 'component');

  const byPath = new Map();
  for (const token of list) {
    if (byPath.has(token.path)) throw new Error(`토큰 이름이 겹칩니다: ${token.path}`);
    byPath.set(token.path, token);
  }
  const resolve = (token, seen = []) => {
    if ('value' in token) return token.value;
    if (seen.includes(token.path)) throw new Error(`별칭이 서로를 가리킵니다: ${[...seen, token.path].join(' → ')}`);
    const alias = typeof token.raw === 'string' && /^\{([^}]+)\}$/.exec(token.raw);
    if (alias) {
      const target = byPath.get(alias[1]);
      if (!target) throw new Error(`${token.file}: ${token.path} 가 없는 토큰 ${alias[1]} 을 가리킵니다`);
      if (token.tier === 'component' && target.tier === 'primitive') throw new Error(`${token.path}: 컴포넌트는 primitive 를 직접 쓰지 않습니다 (${alias[1]})`);
      token.alias = target.path;
      token.value = resolve(target, [...seen, token.path]);
    } else token.value = token.raw;
    return token.value;
  };
  for (const token of list) { resolve(token); token.css = `--hmi-${kebab(token.path).replaceAll('.', '-')}`; }
  return list;
}

export function nest(tokens) {
  const root = {};
  for (const token of tokens) {
    const keys = token.path.split('.');
    let at = root;
    for (const key of keys.slice(0, -1)) at = at[key] ??= {};
    at[keys.at(-1)] = token.value;
  }
  return root;
}

export const cssValue = (t) => (t.type === 'dimension' ? `${t.value}px` : t.type === 'duration' ? `${t.value}ms` : String(t.value));
