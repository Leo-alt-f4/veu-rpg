import {DatabaseSync} from 'node:sqlite'
import {blank,examples,valid,type Sheet} from '../../shared/agents/model.ts'
import {applyTemplates,linkTemplates} from '../../shared/agents/templates.ts'
import type {Entry} from '../../shared/agents/records.ts'

export function openStore(file:string,seed:boolean){
  const db=new DatabaseSync(file)
  const fresh=!db.prepare("SELECT name FROM sqlite_master WHERE name='agents'").get()
  db.exec('CREATE TABLE IF NOT EXISTS agents(id INTEGER PRIMARY KEY AUTOINCREMENT, version INTEGER DEFAULT 1, sheet TEXT NOT NULL)')

  if(!db.prepare('PRAGMA table_info(agents)').all().some(c=>c.name==='owner'))db.exec('ALTER TABLE agents ADD COLUMN owner INTEGER')
  db.exec(`
    CREATE TABLE IF NOT EXISTS users(id INTEGER PRIMARY KEY, name TEXT UNIQUE, salt TEXT, hash BLOB, library TEXT, revision INTEGER DEFAULT 1);
    CREATE TABLE IF NOT EXISTS sessions(token TEXT PRIMARY KEY, user INTEGER, expires INTEGER);
    CREATE INDEX IF NOT EXISTS agent_owner ON agents(owner);
  `)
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
  return {db,encode,transaction,insert,first,sheets,sync}
}
