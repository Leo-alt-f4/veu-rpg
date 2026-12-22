import {build} from 'esbuild'
import {readFileSync} from 'node:fs'
const html=readFileSync('index.html','utf8').replace('<html ','<html data-cloud ').replaceAll('href="/','href="./').replace('/client.ts','./client.js')
await build({
  entryPoints:['client.ts','index.html','style.css','diagrama.css','ficha.css','cards.css'],
  bundle:true,format:'esm',platform:'browser',target:'es2022',minify:true,outdir:'dist',
  loader:{'.css':'copy'},
  plugins:[{name:'web-html',setup(ctx){
    ctx.onLoad({filter:/index\.html$/},()=>({contents:html,loader:'copy'}))
  }}]
})
