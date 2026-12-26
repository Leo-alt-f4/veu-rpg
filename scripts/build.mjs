import {build} from 'esbuild'
import {readFileSync} from 'node:fs'
const html=readFileSync('frontend/index.html','utf8').replace('<html ','<html data-cloud ').replaceAll('href="/','href="./').replace('/frontend/client.ts','./client.js')
export function buildWeb(write=true){
  return build({
    entryPoints:['frontend/client.ts','frontend/index.html','frontend/styles/*.css'],outbase:'frontend',
    bundle:true,format:'esm',platform:'browser',target:'es2022',minify:true,outdir:'dist',write,
    loader:{'.css':'copy'},
    plugins:[{name:'web-html',setup(ctx){
      ctx.onLoad({filter:/index\.html$/},()=>({contents:html,loader:'copy'}))
    }}]
  })
}

if(import.meta.main)await buildWeb()
