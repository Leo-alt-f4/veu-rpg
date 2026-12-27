import {randomBytes,scrypt,timingSafeEqual} from 'node:crypto'
import {promisify} from 'node:util'
import type {ServerResponse} from 'node:http'
import type {openStore} from '../storage/sqlite.ts'
import {collectTemplates} from '../../shared/agents/templates.ts'
import {records,validRecords,type Entry} from '../../shared/agents/records.ts'

const derive=promisify(scrypt)
export const ownerData=(u:any)=>({id:u.id,name:u.name,revision:u.revision,library:JSON.parse(u.library)})

export function createAuth(store:ReturnType<typeof openStore>,cookie="veu"){
  const {db,first,transaction,sheets,sync}=store
  const failures=new Map<string,{until:number,count:number}>()
  return async function authenticate(register:boolean,data:any,token:string,res:ServerResponse,send:(code:number,data:unknown)=>void){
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
    res.setHeader('Set-Cookie',cookie+'='+next+'; HttpOnly; SameSite=Strict; Path=/; Max-Age=86400')
    return send(200,ownerData(db.prepare('SELECT * FROM users WHERE id=?').get(id)))
  }
}
