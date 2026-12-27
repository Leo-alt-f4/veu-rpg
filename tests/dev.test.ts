import test from 'node:test'
import assert from 'node:assert/strict'
import {once} from 'node:events'
import {join} from 'node:path'
import {tmpdir} from 'node:os'
import {unlinkSync} from 'node:fs'
import {app} from '../backend/server.ts'

test('develop isola sessões, fichas e permissões, sem usar o catálogo externo',async t=>{
  const file=join(tmpdir(),crypto.randomUUID()+'.sqlite')
  let server:ReturnType<typeof app>,url:string
  async function start(){
    server=app(file,true,[],true).listen(0,'127.0.0.1')
    await once(server,'listening')
    const addr=server.address()
    if(!addr||typeof addr==='string')throw Error()
    url='http://127.0.0.1:'+addr.port
  }
  async function stop(){server.close();await once(server,'close')}
  await start()
  t.after(async()=>{await stop();unlinkSync(file)})
  const html=await fetch(url!+'/agentes')
  assert.match(await html.text(),/data-dev/)
  assert.doesNotMatch(html.headers.get('content-security-policy')!,/https:/)
  assert.doesNotMatch(await (await fetch(url!+'/frontend/services/web.ts')).text(),/supabase/)
  async function account(name:string,first:boolean){
    const headers={'Content-Type':'application/json',cookie:'','X-Veu-User':''}
    const res=await fetch(url+'/api/register',{method:'POST',headers,body:JSON.stringify({name,password:crypto.randomUUID(),first})})
    headers.cookie=res.headers.get('set-cookie')!.split(';')[0]
    assert.match(headers.cookie,/^veu_dev=/)
    headers['X-Veu-User']=String((await res.json()).id)
    async function request(path:string,method='GET',body?:unknown,status=200){
      const response=await fetch(url+'/api/'+path,{method,headers,body:JSON.stringify(body)})
      const result=await response.json()
      assert.equal(response.status,status,JSON.stringify(result).slice(0,100))
      return result
    }
    return {request,books:(op:string,data={},status=200)=>request('dev-books','POST',{op,...data},status)}
  }
  const a=await account('alfa',true),b=await account('beta',false)
  assert.equal((await a.books('list')).admin,true)
  assert.equal((await b.books('list')).admin,false)
  const agents=await a.request('agents')
  assert.equal(agents.length,3)
  assert.deepEqual(await b.request('agents'),[])
  const sheet=agents[0]
  sheet.name='Ficha sintética'
  await a.request('agents/'+sheet.id,'PUT',sheet)
  const {id}=await a.books('save',{kind:6,data:{name:'Teste'}})
  const {token}=await a.books('create',{target:id})
  await b.books('join',{target:token})
  const mod={kind:2,data:{name:'Experimental',book:id,improvement:true,scope:'arma',element:'',detail:'Exemplo'}}
  await b.books('save',mod,400)
  await a.books('edit',{target:id,person:'2'})
  const saved=await b.books('save',mod)
  await stop()
  await start()
  assert.equal((await a.request('agents'))[0].name,sheet.name)
  assert.ok((await a.books('list')).rows.some((r:any)=>r.id===saved.id))
  await b.books('save',{id:saved.id,revision:1})
  await a.books('remove',{target:id,person:'2'})
  await b.books('save',mod,400)
})
