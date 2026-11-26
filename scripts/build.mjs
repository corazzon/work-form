import { cp, mkdir, rm, stat, writeFile } from 'node:fs/promises';
import { resolve } from 'node:path';

const destination = resolve('dist');

for (const path of ['index.html', 'src']) {
  await stat(path);
}

await rm(destination, { recursive: true, force: true });
await mkdir(destination, { recursive: true });
await cp('index.html', resolve(destination, 'index.html'));
await cp('src', resolve(destination, 'src'), { recursive: true });

try {
  await stat('public');
  await cp('public', resolve(destination, 'public'), { recursive: true });
} catch (error) {
  if (error.code !== 'ENOENT') throw error;
}

await writeFile(resolve(destination, '.nojekyll'), '');
console.log('정적 사이트를 dist 폴더에 준비했습니다.');
