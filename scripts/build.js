import {build} from 'esbuild';
import {mkdirSync,readFileSync as read, writeFileSync} from 'node:fs';
const result = await build({entryPoints:['src/main.js'], bundle:true, minify:true, write:false, target:'es2022'});
const html=read('src/index.html','utf8').replace('/*styles*/',()=>read('src/style.css','utf8'))
.replace('/*bundle*/',()=>result.outputFiles[0].text.replaceAll(/<\/script/gi,'<\\/script'));
mkdirSync('dist',{recursive:true});
writeFileSync('dist/Nacre.html',html+'\n<!--\n'+read('node_modules/three/LICENSE','utf8')+'\n-->\n');
