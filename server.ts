import {randomBytes,scrypt,timingSafeEqual} from 'node:crypto'
import {promisify} from 'node:util'
import {applyTemplates,collectTemplates,linkTemplates} from './templates.ts'
import {records,validRecords,type Entry} from './records.ts'
const derive=promisify(scrypt)
import {DatabaseSync} from 'node:sqlite'
import {createServer} from 'node:http'
import {readFileSync} from 'node:fs'
import {join} from 'node:path'
import {homedir} from 'node:os'
import {stripTypeScriptTypes} from 'node:module'
import {blank,examples,valid,type Sheet} from './model.ts'

export function app(file:string,seed=false){
  const db=new DatabaseSync(file)
  const fresh=!db.prepare("SELECT name FROM sqlite_master WHERE name='agents'").get()
  db.exec('CREATE TABLE IF NOT EXISTS agents(id INTEGER PRIMARY KEY AUTOINCREMENT, version INTEGER DEFAULT 1, sheet TEXT NOT NULL)')

  if(!db.prepare('PRAGMA table_info(agents)').all().some(c=>c.name==='owner'))db.exec('ALTER TABLE agents ADD COLUMN owner INTEGER')
  db.exec(`
    CREATE TABLE IF NOT EXISTS users(id INTEGER PRIMARY KEY, name TEXT UNIQUE, salt TEXT, hash BLOB, library TEXT, revision INTEGER DEFAULT 1);
    CREATE TABLE IF NOT EXISTS sessions(token TEXT PRIMARY KEY, user INTEGER, expires INTEGER);
    CREATE INDEX IF NOT EXISTS agent_owner ON agents(owner);
  `)
  const failures=new Map<string,{until:number,count:number}>()
  const encode=(s:Sheet)=>JSON.stringify(Object.fromEntries(Object.keys(blank()).map(k=>[k,s[k as keyof Sheet]])))
  function transaction<T>(fn:()=>T){
    db.exec('BEGIN IMMEDIATE')
    try{const result=fn();db.exec('COMMIT');return result}
    catch(err){db.exec('ROLLBACK');throw err}
  }
  function insert(list:Sheet[],owner:number|null){
    const add=db.prepare('INSERT INTO agents(sheet,owner) VALUES(?,?)')
    return list.map(sheet=>Number(add.run(encode({...sheet,registered:sheet.registered??new Date().toISOString()}),owner).lastInsertRowid))
  }
  const first=()=>!db.prepare('SELECT 1 FROM users LIMIT 1').get()
  const rows=(owner:number)=>db.prepare('SELECT * FROM agents WHERE owner=? ORDER BY id DESC').all(owner)
  const sheets=(owner:number)=>rows(owner).map(r=>({...JSON.parse(String(r.sheet)),id:r.id,version:r.version}))
  function sync(owner:number,previous:Entry[][],lists:Entry[][]){
    const update=db.prepare('UPDATE agents SET sheet=?,version=version+1 WHERE owner=? AND id=?')
    for(const row of rows(owner)){
      const sheet=JSON.parse(String(row.sheet))
      linkTemplates(previous,[sheet])
      linkTemplates(lists,[sheet])
      applyTemplates(sheet,lists)
      const next=encode(sheet)
      if(next!==row.sheet){
        if(!valid(sheet))throw Error('Ficha inválida após atualização.')
        update.run(next,owner,row.id)
      }
    }
  }
  if(fresh&&seed&&first())insert(examples,null)
  const server=createServer(async(req,res)=>{
    const send=(code:number,data:unknown)=>res.writeHead(code,{'Content-Type':'application/json'}).end(JSON.stringify(data))
    res.setHeader('Cache-Control','no-store')
    res.setHeader('Content-Security-Policy',"default-src 'self'; img-src 'self' data:; style-src 'self' 'unsafe-inline'; frame-ancestors 'none'; object-src 'none'; base-uri 'none'; form-action 'none'")
    const {host,origin}=req.headers
    if(!host||!/^(localhost|127\.0\.0\.1):\d+$/.test(host)||origin&&origin!=='http://'+host) return send(403,'Origem inválida')
    const url=req.url||''
    try{
      if(req.method==='GET'&&!url.startsWith('/api/')){
        const path=['/','/agentes'].includes(url)?'/index.html':url
        if(!['/index.html','/style.css','/client.ts','/model.ts','/art.ts','/import.ts','/wizard.ts','/creation.ts','/diagrama.css','/ficha.css','/records.ts','/catalog.ts','/panels.ts','/cards.css','/progression.ts','/autosave.ts','/templates.ts'].includes(path)) return send(404,'Não encontrado')
        const source=readFileSync(new URL('.'+path,import.meta.url),'utf8')
        const js=path.endsWith('.ts')
        res.setHeader('Content-Type',(js?'text/javascript':path.endsWith('css')?'text/css':'text/html')+'; charset=utf-8')
        return res.end(js?stripTypeScriptTypes(source):source)
      }
      const token=req.headers.cookie?.match(/(?:^|;\s*)veu=([a-f0-9]{64})(?:;|$)/)?.[1]??''
      const session=()=>db.prepare('SELECT users.id,name,revision,library FROM sessions JOIN users ON users.id=sessions.user WHERE token=? AND expires>?').get(token,Date.now())
      const ownerData=(u:any)=>({id:u.id,name:u.name,revision:u.revision,library:JSON.parse(u.library)})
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
        const name=typeof data?.name==='string'?data.name.trim().normalize('NFC').toLowerCase():''
        if(!/^[\p{L}\p{N}_.-]{3,40}$/u.test(name)||typeof data.password!=='string'||data.password.length<8||data.password.length>256)return send(422,'Use 3 a 40 letras, números, pontos, hífens ou sublinhados no usuário e 8 a 256 caracteres na senha.')
        const attempt=failures.get(name)
        if(attempt&&attempt.until>Date.now()&&attempt.count>=8)return send(429,'Muitas tentativas. Aguarde um minuto.')
        const found=db.prepare('SELECT * FROM users WHERE name=?').get(name)
        const salt=String(found?.salt??randomBytes(16).toString('hex'))
        const hash=await derive(data.password,salt,64) as Buffer
        let id=Number(found?.id)
        if(register){
          if(db.prepare('SELECT 1 FROM users WHERE name=?').get(name))return send(409,'Nome de usuário já utilizado.')
          const initial=first()
          if(Boolean(data.first)!==initial)return send(409,'O cadastro inicial mudou. Recarregue a página.')
          const library:Entry[][]=initial?(data.library??[[],[],[]]):[[],[],[]]
          if(!validRecords({...records(),lists:library}))return send(422,'Biblioteca inválida.')
          for(const e of library.flat())e.templateId??=crypto.randomUUID()
          id=transaction(()=>{
            const owner=Number(db.prepare('INSERT INTO users(name,salt,hash,library) VALUES(?,?,?,?)').run(name,salt,hash,JSON.stringify(library)).lastInsertRowid)
            if(initial){
              db.prepare('UPDATE agents SET owner=? WHERE owner IS NULL').run(owner)
              if(!data.migrated)collectTemplates(library,sheets(owner))
              if(!validRecords({...records(),lists:library}))throw Error('Biblioteca muito grande')
              db.prepare('UPDATE users SET library=? WHERE id=?').run(JSON.stringify(library),owner)
              sync(owner,library,library)
            }
            return owner
          })
        }else if(!found||!timingSafeEqual(hash,found.hash as Uint8Array)){
          failures.set(name,attempt&&attempt.until>Date.now()?{...attempt,count:attempt.count+1}:{count:1,until:Date.now()+60000})
          return send(401,'Usuário ou senha incorretos.')
        }
        failures.delete(name)
        const next=randomBytes(32).toString('hex')
        db.prepare('DELETE FROM sessions WHERE expires<=? OR token=?').run(Date.now(),token)
        db.prepare('INSERT INTO sessions VALUES(?,?,?)').run(next,id,Date.now()+86400000)
        res.setHeader('Set-Cookie','veu='+next+'; HttpOnly; SameSite=Strict; Path=/; Max-Age=86400')
        return send(200,ownerData(db.prepare('SELECT * FROM users WHERE id=?').get(id)))
      }
      const user=session()
      if(!user||req.headers['x-veu-user']!==String(user.id))return send(401,'Entre novamente na sua conta.')
      const owner=Number(user.id)
      if(req.method==='POST'&&url==='/api/logout'){
        db.prepare('DELETE FROM sessions WHERE token=?').run(token)
        res.setHeader('Set-Cookie','veu=; HttpOnly; SameSite=Strict; Path=/; Max-Age=0')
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
  const port=Number(process.env.PORT||4173)
  const file=process.env.VEU_TEST==='1'?':memory:':join(process.env.LOCALAPPDATA||homedir(),'veu-rpg.sqlite')
  console.log(file)
  app(file,true).listen(port,'127.0.0.1',()=>console.log('http://127.0.0.1:'+port+'/agentes'))
}
