import test from 'node:test'
import assert from 'node:assert/strict'
import {once} from 'node:events'
import {relative,sep} from 'node:path'
import {app} from '../backend/server.ts'
import {buildWeb} from '../scripts/build.mjs'

test('a versão local entrega a árvore de módulos da ficha e mantém o servidor privado',async t=>{
  const server=app(':memory:')
  server.listen(0,'127.0.0.1')
  await once(server,'listening')
  t.after(()=>server.close())
  const address=server.address()
  assert.ok(address&&typeof address==='object')
  const origin='http://127.0.0.1:'+address.port
  const seen=new Set<string>()
  async function visit(path:string){
    if(seen.has(path))return
    seen.add(path)
    const response=await fetch(origin+path)
    assert.equal(response.status,200,path)
    const source=await response.text()
    if(path==='/agentes')assert.ok(!source.includes('data-cloud'))
    for(const match of source.matchAll(/(?:href="|src="|from ['"])([./][^'"]+\.(?:ts|css))['"]/g)){
      await visit(new URL(match[1],origin+path).pathname)
    }
  }
  await visit('/agentes')
  for(const path of ['/frontend/client.ts','/frontend/agents/dice.ts','/shared/rules/trails.ts','/styles/ficha.css'])assert.ok(seen.has(path),path)
  for(const path of ['/backend/server.ts','/supabase/schema.sql','/tests/app.test.ts','/package.json']){
    assert.equal((await fetch(origin+path)).status,404)
  }
})

test('o build web gera todos os recursos citados no HTML',async()=>{
  const {outputFiles}=await buildWeb(false)
  const files=new Map(outputFiles.map(f=>[relative('dist',f.path).split(sep).join('/'),f.text]))
  const html=files.get('index.html')!
  assert.match(html,/<html data-cloud /)
  assert.match(html,/src="\.\/client\.js"/)
  for(const [,path] of html.matchAll(/(?:href|src)="\.\/([^"]+)"/g))assert.ok(files.has(path),path)
  assert.deepEqual([...files.keys()].sort(),['client.js','index.html','styles/cards.css','styles/diagrama.css','styles/ficha.css','styles/style.css'])
})
