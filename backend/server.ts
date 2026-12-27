import {sandboxBooks} from './storage/sandbox.ts'
import {syncBooks} from '../shared/books/book-sync.ts'
import {createAuth,ownerData} from './http/auth.ts'
import {applyTemplates,linkTemplates} from '../shared/agents/templates.ts'
import {records,validRecords,type Entry} from '../shared/agents/records.ts'
import {openStore} from './storage/sqlite.ts'
import {readLocalBooks} from './storage/books.ts'
import {installBooks} from '../shared/books/books.ts'
import {createServer} from 'node:http'
import {serveAsset} from './http/assets.ts'
import {join} from 'node:path'
import {homedir} from 'node:os'
import {valid} from '../shared/agents/model.ts'

export function app(file:string,seed=false,localBooks=readLocalBooks(),dev=false){
  if(localBooks.length)installBooks(localBooks)
  const store=openStore(file,seed)
  const {db,encode,transaction,insert,first,sheets,sync}=store
  const cookie=dev?'veu_dev':'veu'
  const catalog=dev?sandboxBooks(db):null
  const authenticate=createAuth(store,cookie)
  const server=createServer(async(req,res)=>{
    const send=(code:number,data:unknown)=>res.writeHead(code,{'Content-Type':'application/json'}).end(JSON.stringify(data))
    res.setHeader('Cache-Control','no-store')
    res.setHeader('Content-Security-Policy',"default-src 'self'; img-src 'self' data:; style-src 'self' 'unsafe-inline'; frame-ancestors 'none'; object-src 'none'; base-uri 'none'; form-action 'none'")
    const {host,origin}=req.headers
    if(!host||!/^(localhost|127\.0\.0\.1):\d+$/.test(host)||origin&&origin!=='http://'+host) return send(403,'Origem inválida')
    const url=req.url||''
    try{
      if(req.method==='GET'&&!url.startsWith('/api/')){
        return serveAsset(url,res,dev)
      }
      const token=req.headers.cookie?.split(/;\s*/).find(s=>s.startsWith(cookie+'='))?.slice(cookie.length+1)??''
      const session=()=>db.prepare('SELECT users.id,name,revision,library FROM sessions JOIN users ON users.id=sessions.user WHERE token=? AND expires>?').get(token,Date.now())
      if(req.method==='GET'&&url==='/api/session'){
        const u=session()
        return send(200,u?ownerData(u):{first:first()})
      }
      let body=''
      if(req.method!=='GET'){
        if(req.headers['content-type']!=='application/json')return send(400,'Pedido inválido')
        req.setEncoding('utf8')
        for await(const chunk of req){
          body+=chunk
          if(body.length>50000000)return send(413,'Arquivo muito grande')
        }
      }
      const data=JSON.parse(body||'{}')
      const register=url==='/api/register'
      if(req.method==='POST'&&(register||url==='/api/login')){
        if(dev&&register){delete data.library;delete data.migrated}
        return await authenticate(register,data,token,res,send)
      }
      const user=session()
      if(!user||req.headers['x-veu-user']!==String(user.id))return send(401,'Entre novamente na sua conta.')
      const owner=Number(user.id)
      if(catalog&&url==='/api/dev-books'&&req.method==='POST'){
        try{return send(200,catalog(String(owner),data.op,data))}
        catch(err){return send(400,(err as Error).message)}
      }
      if(catalog&&url.startsWith('/api/agents')){
        installBooks(catalog(String(owner),'list',{}).rows)
        if(req.method==='GET')transaction(()=>{
          for(const sheet of sheets(owner)){
            if(syncBooks([sheet])&&valid(sheet))db.prepare('UPDATE agents SET sheet=?,version=version+1 WHERE id=? AND owner=?').run(encode(sheet),sheet.id,owner)
          }
        })
      }
      if(req.method==='GET'&&url==='/api/books')return send(200,localBooks)
      if(req.method==='POST'&&url==='/api/logout'){
        db.prepare('DELETE FROM sessions WHERE token=?').run(token)
        res.setHeader('Set-Cookie',cookie+'=; HttpOnly; SameSite=Strict; Path=/; Max-Age=0')
        return send(200,true)
      }
      const library=JSON.parse(String(user.library))
      if(req.method==='PUT'&&url==='/api/library'){
        if(data?.revision!==user.revision)return send(409,'Biblioteca alterada em outra aba. Recarregue a página.')
        if(!validRecords({...records(),lists:data.lists})||data.lists.some((l:Entry[])=>l.some(e=>!e.templateId)||new Set(l.map(e=>e.templateId)).size!==l.length))return send(422,'Biblioteca inválida.')
        transaction(()=>{
          sync(owner,library,data.lists)
          db.prepare('UPDATE users SET library=?,revision=revision+1 WHERE id=?').run(JSON.stringify(data.lists),owner)
        })
        return send(200,{agents:sheets(owner),revision:Number(user.revision)+1})
      }
      const route=url.match(/^\/api\/agents(?:\/(\d+))?$/)
      if(!route)return send(404,'Não encontrado')
      if(req.method==='GET'&&!route[1])return send(200,sheets(owner))
      if(req.method==='POST'&&!route[1]){
        const items=Array.isArray(data)?data:[data]
        if(!items.length||!items.every(valid))return send(422,'Ficha inválida. Confira os valores.')
        linkTemplates(library,items)
        for(const sheet of items)applyTemplates(sheet,library)
        return send(201,{ids:transaction(()=>insert(items,owner))})
      }
      if(!route[1]||!Number.isInteger(data?.version))return send(400,'Versão inválida')
      const keys=[Number(route[1]),data.version,owner]
      let result
      if(req.method==='PUT'&&valid(data)){
        linkTemplates(library,[data])
        applyTemplates(data,library)
        result=db.prepare('UPDATE agents SET sheet=?, version=version+1 WHERE id=? AND version=? AND owner=?').run(encode(data),...keys)
      }else if(req.method==='DELETE')result=db.prepare('DELETE FROM agents WHERE id=? AND version=? AND owner=?').run(...keys)
      else return send(422,'Ficha inválida')
      return result.changes?send(200,true):send(409,'A ficha mudou em outra janela. Recarregue antes de editar.')
    }catch(e){
      if(e instanceof SyntaxError)return send(400,'JSON inválido')
      console.error(e)
      send(500,'Erro ao acessar os dados.')
    }
  })
  server.on('close',()=>db.close())
  return server
}
if(import.meta.main){
  const localBooks=readLocalBooks()
  if(!localBooks.length)throw Error('Falta data/books.json. Consulte a seção Versão local do README.')
  const port=Number(process.env.PORT||4173)
  const file=process.env.VEU_TEST==='1'?':memory:':join(process.env.LOCALAPPDATA||homedir(),'veu-rpg.sqlite')
  console.log(file)
  app(file,true,localBooks).listen(port,'127.0.0.1',()=>console.log('http://127.0.0.1:'+port+'/agentes'))
}
