import {copyFile,mkdir} from 'node:fs/promises';
import {dirname} from 'node:path';

const files = ['unilife.html','icon.svg','manifest.webmanifest','sw.js','Codes/script.js','Codes/model.js','Codes/locale.js','Codes/style.css'];
for (const file of files) {
  const target = 'dist/' + file;
  await mkdir(dirname(target), {recursive:true});
  await copyFile(file,target);
}
console.log('Prepared '+files.length+' public UniLife files in dist/.');
