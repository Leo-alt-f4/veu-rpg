import type {DatabaseSync} from 'node:sqlite'
import {classes} from '../../shared/agents/model.ts'
import {entry} from '../../shared/agents/records.ts'
import type {BookRow} from '../../shared/books/books.ts'

function fixtures(){
  const rows:BookRow[]=[]
  const add=(kind:number,data:any)=>rows.push({id:crypto.randomUUID(),owner:null,revision:1,kind,data})
  classes.slice(0,5).forEach((name,base)=>add(4,{book:0,name,base,summary:'Classe de teste',detail:'Treinamento simulado',prof:'Armas simples',power:'Treino local'}))
  for(const book of [0,1]){
    const name=book?'Farol':'Observatório'
    add(3,{book,name,trained:['Percepção','Investigação'],power:'Vigia',story:'Origem de teste'})
    add(0,{...entry('Eco de '+name),book,element:'Energia',description:'Poder paranormal',detail:'Efeito de teste.'})
    add(1,{...entry('Luz de '+name),book,description:'Energia · 1º Círculo',detail:'Ilumina o cenário de teste.',rolls:['1d6','','']})
    add(2,{...entry('Bastão de '+name,0),book,description:'Armas Simples - Corpo a Corpo - Uma Mão',critical:'20/x2',rolls:['1d6','','']})
    add(5,{name:'Sentinela de '+name,book,group:0})
  }
  return rows
}

type State={rows:BookRow[],links:Record<string,string>,members:Record<string,Record<string,boolean>>}
export function sandboxBooks(db:DatabaseSync){
  db.exec('CREATE TABLE IF NOT EXISTS sandbox(id INTEGER PRIMARY KEY, state TEXT NOT NULL)')
  if(!db.prepare('SELECT 1 FROM sandbox').get())
    db.prepare('INSERT INTO sandbox VALUES(1,?)').run(JSON.stringify({rows:fixtures(),links:{},members:{}}))
  return (user:string,op:string,input:any)=>{
    const state:State=JSON.parse(String(db.prepare('SELECT state FROM sandbox WHERE id=1').get()!.state))
    const {rows,links,members}=state
    const admin=user==='1'
    const find=(id:string)=>rows.find(r=>r.id===id)
    const access=(r:BookRow)=>members[r.kind===6?r.id:r.data.book]?.[user]
    const visible=rows.filter(r=>!r.owner||r.owner===user||access(r)!==undefined)
    const save=(value:any)=>{
      db.prepare('UPDATE sandbox SET state=? WHERE id=1').run(JSON.stringify(state))
      return value
    }
    if(op==='list')return {rows:visible,admin,permissions:Object.fromEntries(visible.filter(r=>r.kind===6).map(r=>[r.id,access(r)===true]))}
    if(op==='save'){
      const {id,revision,kind,data}=input
      const row=id?find(id):undefined
      if(id&&(!row||revision!==row.revision))throw Error('Registro alterado. Recarregue a página.')
      if(data&&(!data.name?.trim()||data.name.length>100||/[<>&"]/.test(data.name)))throw Error('Nome inválido.')
      if(row){
        if(!(row.owner===null?admin:row.owner===user||row.kind!==6&&access(row)))throw Error('Sem permissão.')
        if(data){
          if(data.book!==row.data.book)throw Error('Livro inválido.')
          row.data=data
          row.revision++
        }else{
          if(row.kind===6&&rows.some(r=>r.data.book===id))throw Error('Livro ainda possui conteúdo.')
          rows.splice(rows.indexOf(row),1)
          delete links[id];delete members[id]
        }
        return save({id})
      }
      if(!data||!Number.isInteger(kind)||kind<0||kind>6)throw Error('Registro inválido.')
      let owner:string|null=user
      if(kind===6){
        if(data.book!=null)throw Error('Livro inválido.')
      }else if([0,1].includes(data.book)&&admin)owner=null
      else{
        const parent=find(data.book)
        if(parent?.kind!==6||!(parent.owner===user||access(parent)))throw Error('Sem permissão.')
        owner=parent.owner
      }
      const next=crypto.randomUUID()
      rows.push({id:next,owner,revision:1,kind,data})
      return save({id:next})
    }
    const {target,person}=input
    const book=op==='join'?rows.find(r=>r.kind===6&&links[r.id]&&links[r.id]===target):find(target)
    if(book?.kind!==6)throw Error('Livro local indisponível.')
    const id=book.id,people=members[id]??={}
    if(op==='join'){
      if(book.owner!==user)people[user]??=false
      return save(book.data.name)
    }
    if(op==='leave'){delete people[user];return save(true)}
    if(book.owner!==user)throw Error('Sem permissão.')
    if(op==='create')links[id]=crypto.randomUUID()
    if(op==='stop'||op==='remove')delete links[id]
    if(op==='remove')delete people[person]
    if((op==='edit'||op==='read')&&Object.hasOwn(people,person))people[person]=op==='edit'
    return save({token:links[id],people:Object.entries(people).map(([id,editor])=>({id,editor,email:db.prepare('SELECT name FROM users WHERE id=?').get(id)?.name}))})
  }
}
