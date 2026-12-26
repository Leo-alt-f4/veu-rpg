import {catalogs,recordDescription} from '../../shared/books/catalog.ts'
import {templateKey} from '../../shared/agents/templates.ts'
import type {Sheet} from '../../shared/agents/model.ts'
import {prepare,base,recalculate} from '../../shared/rules/progression.ts'
import type {Entry} from '../../shared/agents/records.ts'

export function syncBooks(sheets:Sheet[]){
  const ids=catalogs.map(list=>new Map(list.filter(e=>e.bookEntry).map(e=>[e.bookEntry,e])))
  const legacy=ids.map(()=>new Map<string,Entry|null>())
  for(const [page,map] of ids.entries())if(map.size){
    for(const e of catalogs[page]){
      const key=templateKey({...e,description:recordDescription(e,page)??''},page)
      legacy[page].set(key,legacy[page].has(key)||!e.bookEntry?null:e)
    }
  }
  let changed=false
  for(const sheet of sheets){
    let previous:ReturnType<typeof base>|undefined
    sheet.records?.lists.forEach((list,page)=>{
      if(!ids[page].size)return
      list.forEach((e,i)=>{
        if(e.templateId)return
        const source=e.bookEntry?ids[page].get(e.bookEntry):legacy[page].get(templateKey(e,page))
        if(!source||e.bookEntry&&(e.bookRevision??0)>=source.bookRevision!)return
        if(!previous){previous=base(sheet);prepare(sheet)}
        list[i]={...structuredClone(source),description:recordDescription(source,page)??'',
          autoPath:e.autoPath,quantity:e.quantity,equipped:e.equipped,activeEffect:e.activeEffect}
        changed=true
      })
    })
    if(previous)recalculate(sheet,false,previous)
  }
  return changed
}
