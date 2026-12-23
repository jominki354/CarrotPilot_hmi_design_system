// 문서 빌드는 설치 여부와 상관없이 저장소 안의 패키지를 바로 읽는다.
import { existsSync } from 'node:fs';
import { registerHooks } from 'node:module';
import { fileURLToPath, pathToFileURL } from 'node:url';
import path from 'node:path';

export const repoRoot = fileURLToPath(new URL('../../../', import.meta.url));

export const ENTRY = {
  '@carrot-hmi/tokens': 'packages/tokens/dist/tokens.js',
  '@carrot-hmi/brand': 'packages/brand/index.js',
  '@carrot-hmi/hmi': 'packages/hmi/src/index.js',
  '@carrot-hmi/scenes': 'packages/scenes/src/index.js',
};

registerHooks({
  resolve(specifier, context, next) {
    const entry = ENTRY[specifier];
    return entry ? { url: pathToFileURL(path.join(repoRoot, entry)).href, shortCircuit: true } : next(specifier, context);
  },
});

const load = async (file) => (existsSync(path.join(repoRoot, file))
  ? import(pathToFileURL(path.join(repoRoot, file)).href)
  : null);

export async function loadComponents() {
  const meta = await load('packages/hmi/src/meta.js');
  return (meta ?? await load(ENTRY['@carrot-hmi/hmi']))?.components ?? null;
}

export async function loadScenes() {
  const module = await load(ENTRY['@carrot-hmi/scenes']);
  return module && [module.baseScene, ...module.scenes];
}
