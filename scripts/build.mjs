import {copyFile,mkdir,readFile,writeFile} from 'node:fs/promises';
import {dirname} from 'node:path';
import {createHash} from 'node:crypto';

const files = ['unilife.html','icon.svg','icon-192.png','icon-512.png','manifest.webmanifest','Codes/script.js','Codes/model.js','Codes/locale.js','Codes/style.css'];
const worker = await readFile('sw.js','utf8');
const hash = createHash('sha256').update(worker);
for (const file of files) {
  const target = 'dist/' + file;
  await mkdir(dirname(target), {recursive:true});
  hash.update(await readFile(file));
  await copyFile(file,target);
}
await writeFile('dist/sw.js',worker.replace('unilife-shell-development','unilife-shell-'+hash.digest('hex').slice(0,16)));
console.log('Prepared '+(files.length+1)+' public UniLife files in dist/.');
