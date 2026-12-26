import {catalogs,paths,recordDescription} from '../books/catalog.ts'
import {classes,baseIndex,type Sheet} from '../agents/model.ts'
import type {Entry} from '../agents/records.ts'

export function trailsFor(role:string){
  const i=baseIndex(classes.indexOf(role))
  return paths[i===4?5:i===3?-1:i]?.slice(1)??[]
}

export function requirement(description:string){
  const match=description.match(/(?:^| · )(NEX|Nível|Estágio)\s*(\d{1,2})(?:%|º)?(?= · |$)/i)
  if(!match)return
  const n=Number(match[2])
  const stage=/estágio/i.test(match[1])
  const level=/nex/i.test(match[1])?Math.ceil(n/5):n
  if(level<1||level>20)return
  const nex=/nex/i.test(match[1])?n:Math.min(99,level*5)
  return {level,nex,label:stage?'Estágio '+level:'Nível '+level+' · NEX '+nex+'%'}
}

export function abilityLabel(item:Entry){
  const f=item.fields
  if(f&&(f.Categoria||f.NEX||f.Nível)){
    return [f.Categoria,f.Classe,f.Trilha,f.Origem,f.Elemento,
      f.NEX&&'NEX '+f.NEX,f.Nível&&'Nível '+f.Nível].filter(Boolean).join(' · ')
  }
  if(item.templateId)return ''
  const matches=catalogs[0].filter(c=>item.bookEntry?c.bookEntry===item.bookEntry:c.name===item.name)
  const source=matches.length===1?matches[0]:matches.find(c=>c===item||recordDescription(c,0)===item.description)
  if(!source)return item.autoPath??''
  const group=source.description.split(' · ')[0]
  if(group==='Poder paranormal')return ''
  const req=requirement(source.description)
  return req?group+' · '+req.label:group
}

export function unlockedPowers(a:Sheet){
  if(!a.path||!trailsFor(a.role).includes(a.path))return []
  return catalogs[0].filter(e=>{
    if(!e.description.startsWith(a.path+' · '))return false
    const req=requirement(e.description)
    return req&&(a.records.rules?.separate===false?a.nex>=req.nex:a.level>=req.level)
  }).sort((a,b)=>requirement(a.description)!.level-requirement(b.description)!.level)
}

export function syncTrail(a:Sheet){
  const list=a.records.lists[0]
  const available=trailsFor(a.role)
  // Keep imported paths intact when the corresponding book is unavailable.
  if(a.path&&!available.includes(a.path))return false
  const manual=list.filter(e=>!e.autoPath)
  const automatic:Entry[]=[]
  if(a.path){
    for(const source of unlockedPowers(a)){
      const same=(e:Entry)=>source.bookEntry&&source.bookEntry===e.bookEntry||e.name===source.name
      if(manual.some(same)||automatic.some(same))continue
      const old=list.find(e=>e.autoPath===a.path&&same(e))
      automatic.push(old??{...structuredClone(source),description:recordDescription(source,0)??'',autoPath:a.path})
    }
  }
  const next=[...manual,...automatic]
  if(next.length>500||next.length===list.length&&next.every((e,i)=>list[i]===e))return false
  list.splice(0,list.length,...next)
  return true
}
