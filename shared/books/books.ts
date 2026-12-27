import {bookMods,scopes} from '../rules/modifications.ts'
import {catalogs,paths,bookMeta} from './catalog.ts'
import {origins,roles,bookNames} from '../agents/creation.ts'
import {classes,roleBases,hiddenRoles} from '../agents/model.ts'
import {records,validRecords} from '../agents/records.ts'
import {powerElements} from '../agents/records.ts'

export type BookRow={id:string,kind:number,revision:number,data:any,owner:string|null}
export const books:BookRow[]=[]
let editable=new Set<string>()
export const canEditBook=(id:string)=>editable.has(id)
export function bookAccess(user:string,permissions:Record<string,boolean>){
  editable=new Set(books.filter(r=>r.owner&&(r.owner===user||permissions[r.data.book]===true)).map(r=>r.id))
}
const core=classes.slice()
const initialPaths=paths.map(list=>list.slice(0,1))
function safeCustom({kind,data:d}:BookRow){
  if(typeof d?.name!=='string'||/[<>&"]/.test(d.name)||['__proto__','constructor','prototype'].includes(d.name))return false
  if(['detail','story','element','summary','prof','power','symbol'].some(k=>d[k]!=null&&typeof d[k]!=='string'))return false
  if(kind===6)return true
  if(typeof d.book!=='string')return false
  if(kind===2&&d.improvement===true)return scopes.has(d.scope)&&typeof d.detail==='string'&&d.detail.length<=20000&&d.name.length<=100&&typeof d.element==='string'&&d.element.length<=50
  if(kind===5)return [0,1,2,5].includes(d.group)
  if(kind===4)return [0,1,2,3,4].includes(d.base)&&typeof d.power==='string'&&typeof d.summary==='string'&&typeof d.prof==='string'&&typeof d.detail==='string'
  if(kind===3)return Array.isArray(d.trained)&&d.trained.every((v:any)=>typeof v==='string'&&!/[<>&"]/.test(v))&&typeof d.power==='string'
  return validRecords({...records(),lists:[[d],[],[]]})
}
export function installBooks(rows:BookRow[]){
  const owners=new Map(rows.filter(r=>r.owner&&r.kind===6&&safeCustom(r)).map(r=>[r.id,r.owner]))
  rows=rows.filter(r=>!r.owner||safeCustom(r)&&(r.kind===6||owners.get(r.data.book)===r.owner))
    .sort((a,b)=>Number(!!a.owner)-Number(!!b.owner))
  // Melhorias são um subtipo de item no armazenamento compartilhado.
  rows=rows.map(r=>r.owner&&r.kind===2&&r.data.improvement===true?{...r,kind:7}:r)
  books.splice(0,books.length,...rows)
  bookMods.length=0
  const custom=rows.filter(r=>r.kind===6)
  bookNames.splice(2,Infinity,...custom.map(r=>r.data.name))
  classes.splice(0,classes.length,...core)
  roles.length=0
  roleBases.clear()
  hiddenRoles.clear()
  for(const k of Object.keys(powerElements))delete powerElements[k]
  origins.length=0
  for(const list of catalogs)list.length=0
  for(const i of [0,1,2,5])paths[i]=initialPaths[i].slice()
  for(const {kind,data,id,revision,owner} of rows){
    if(kind===6)continue
    const index=custom.findIndex(r=>r.id===data.book)
    if(typeof data.book==='string'&&index<0)continue
    const d={...data,book:index<0?data.book:index+2}
    if(kind===7){
      bookMods.push({key:'@'+id+' '+d.name,name:d.name,scope:d.scope,element:d.element,help:d.detail,source:bookNames[d.book]})
      continue
    }
    if(kind===3)origins.push(d)
    if(kind===4){
      const i=core.indexOf(d.name)
      if(classes.includes(d.name)&&roleBases.has(d.name)||/[<>&"]/.test(d.name))continue
      if(i<0)classes.push(d.name)
      if(d.archived)hiddenRoles.add(d.name)
      roleBases.set(d.name,d.base)
      roles[i<0?classes.length-1:i]=[d.summary,d.detail,d.power,d.prof]
    }
    if(kind===5)paths[d.group].push(d.name)
    if(kind<3){
      const {book,detail,element,symbol,...item}=d
      delete item.autoPath
      delete item.bookEntry
      delete item.bookRevision
      delete item.templateId
      if(owner)Object.assign(item,{bookEntry:id,bookRevision:revision})
      bookMeta.set(item,d)
      catalogs[kind].push(item)
      if(kind===0&&element)powerElements[item.name]=element
    }
  }
  for(const list of [...catalogs,origins])list.sort((a,b)=>a.name.localeCompare(b.name,'pt-BR'))
}
