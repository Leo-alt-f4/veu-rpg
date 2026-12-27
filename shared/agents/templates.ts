import {isUnionEntry} from '../books/unions.ts'
import {origins,roles} from './creation.ts'
import {catalogs,recordDescription as description} from '../books/catalog.ts'
import {base,prepare,recalculate} from '../rules/progression.ts'
import type {Entry} from './records.ts'
import type {Sheet} from './model.ts'

const normalize=(s:string)=>s.trim().replace(/\r\n?/g,'\n').normalize('NFC')
const nameKey=(s:string)=>normalize(s).replace(/\s+/g,' ').toLocaleLowerCase('pt-BR')
function isStarter(name:string){
  return origins.some(o=>nameKey(o.power)===name)||
    roles.some(r=>r[2].split(' e ').some(power=>nameKey(power)===name))
}

// O estado de uso pertence à ficha, não à identidade do modelo.
export function templateKey(e:Entry,page:number){
  const fields=Object.entries(e.fields??{}).filter(([,v])=>v.trim()).sort(([a],[b])=>a.localeCompare(b))
  return JSON.stringify([nameKey(e.name),normalize(e.description),page===2?[e.kind,e.category,e.spaces]:null,
    e.critical,e.rolls,fields,e.extras??[],e.image??''])
}

export function fromCatalog(e:Entry,page:number){
  if(e.autoPath||e.bookEntry||isUnionEntry(e,page))return true
  const name=nameKey(e.name)
  if(page===0&&!e.description.trim()&&!e.image&&!Object.keys(e.fields??{}).length&&isStarter(name))return true
  return catalogs[page].some(c=>{
    if(nameKey(c.name)!==name||page===2&&c.kind!==e.kind)return false
    const body=normalize(e.description)
    if(body&&body!==normalize(c.description)&&body!==normalize(description(c,page)))return false
    if(!e.fields&&!e.extras?.length&&!e.image)return true
    return templateKey({...e,description:c.description},page)===templateKey(c,page)
  })
}
export function findTemplate(list:Entry[],page:number,item:Entry){
  if(item.bookEntry)return undefined
  if(item.templateId)return list.find(e=>e.templateId===item.templateId)
  const key=templateKey(item,page)
  return list.find(e=>templateKey(e,page)===key)
}
// Vincula cópias antigas antes de qualquer edição ou mudança de nome na sessão.
export function linkTemplates(lists:Entry[][],sheets:Sheet[]){
  const ids=lists.map((list,page)=>new Map(list.map(e=>[templateKey(e,page),e.templateId])))
  for(const sheet of sheets)sheet.records?.lists.forEach((entries,page)=>{
    if(!ids[page].size)return
    for(const e of entries){
      if(e.templateId||e.autoPath||e.bookEntry)continue
      const id=ids[page].get(templateKey(e,page))
      if(id&&!fromCatalog(e,page))e.templateId=id
    }
  })
}
function asTemplate(item:Entry){
  const template=structuredClone(item)
  template.templateId??=crypto.randomUUID()
  template.equipped=false
  delete template.activeEffect
  delete template.modes
  delete template.recentDamage
  return template
}
export function updateTemplate(lists:Entry[][],page:number,original:Entry,edited:Entry){
  const list=lists[page]
  const existing=findTemplate(list,page,original)
  if(!existing)return false
  const replacement=asTemplate({...edited,templateId:existing.templateId})
  const key=templateKey(replacement,page)
  if(list.some(e=>e!==existing&&templateKey(e,page)===key))throw Error('Já existe um modelo idêntico. Diferencie o nome ou os detalhes.')
  edited.templateId=replacement.templateId
  list[list.indexOf(existing)]=replacement
  return true
}
export function addTemplate(lists:Entry[][],page:number,item:Entry){
  const list=lists[page]
  if(item.templateId&&list.some(e=>e.templateId===item.templateId))return false
  if(findTemplate(list,page,{...item,templateId:undefined}))return false
  list.unshift(asTemplate(item))
  return true
}
export function collectTemplates(lists:Entry[][],sheets:Sheet[]){
  let count=0
  for(const sheet of sheets){
    sheet.records?.lists.forEach((entries,page)=>{
      for(const e of entries){
        if(!fromCatalog(e,page)&&addTemplate(lists,page,e))count++
      }
    })
  }
  return count
}

export function applyTemplates(sheet:Sheet,lists:Entry[][]){
  if(!sheet.records)return
  const before=base(sheet)
  let changed=false
  sheet.records.lists.forEach((entries,page)=>{
    const models=new Map(lists[page].map(t=>[t.templateId,t]))
    entries.forEach((e,index)=>{
      const template=e.templateId&&models.get(e.templateId)
      if(!template||templateKey(template,page)===templateKey(e,page)&&template.name===e.name&&template.description===e.description)return
      if(!changed)prepare(sheet)
      entries[index]={...structuredClone(template),quantity:e.quantity,equipped:e.equipped,activeEffect:e.activeEffect,modes:e.modes,recentDamage:e.recentDamage}
      changed=true
    })
  })
  if(changed)recalculate(sheet,false,before)
}
