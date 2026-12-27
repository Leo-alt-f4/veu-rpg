import type {ServerResponse} from 'node:http'
import {readFileSync} from 'node:fs'
import {stripTypeScriptTypes} from 'node:module'
import {pages} from '../../shared/pages.ts'

function assetPath(url:string){
  const path=url.split('?')[0]
  if(path==='/'||path==='/index.html'||pages.some(page=>path==='/'+page))return 'frontend/index.html'
  if(/^\/styles\/[\w-]+\.css$/.test(url))return 'frontend'+url
  if(/^\/(frontend|shared)\/(?:[\w-]+\/)*[\w-]+\.ts$/.test(url))return url.slice(1)
}

export function serveAsset(url:string,res:ServerResponse){
  const path=assetPath(url)
  if(!path)return res.writeHead(404).end()
  try{
    const source=readFileSync(new URL('../../'+path,import.meta.url),'utf8')
    const js=path.endsWith('.ts')
    const type=js?'text/javascript':path.endsWith('.css')?'text/css':'text/html'
    res.setHeader('Content-Type',type+'; charset=utf-8')
    return res.end(js?stripTypeScriptTypes(source):source)
  }catch(err){
    if((err as NodeJS.ErrnoException).code==='ENOENT')return res.writeHead(404).end()
    throw err
  }
}
