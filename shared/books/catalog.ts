import type {Entry} from '../agents/records.ts'
import {origins} from './origins.ts'
export const groups=[
 ['Combatente','Especialista','Ocultista','Origens','Poderes Paranormais'],
 ['Todos','Conhecimento','Energia','Morte','Sangue','Medo','Varia'],
 ['Armas','Munições','Proteções','Geral','Itens Amaldiçoados']
]
groups[0].push('Sobrevivente','Poderes Gerais')
export const paths=[
 ['Poderes de Combatente'],['Poderes de Especialista'],['Poderes de Ocultista'],
 ['Todas','Ordem Paranormal','Sobrevivendo ao Horror'],[],['Poderes de Sobrevivente']
]
export const catalogs:Entry[][]=[[],[],[]]
export const bookMeta=new WeakMap<Entry,any>()
export function fromHorror(e:Entry){
  return bookMeta.get(e)?.book===1
}
export function matches(e:Entry,page:number,group:number,sub:number){
  if(page===2){
    if(e.kind!==group)return false
    if(!sub)return true
    if(e.name==='Amuleto'||e.name==='Faixas da Vidência')return false
    return sub===(fromHorror(e)?2:1)
  }
  if(page===1)return (!group||e.description.includes(groups[1][group])||
    (group<=4&&e.name==='Amaldiçoar Arma'))&&(!sub||e.description.includes(sub+'º Círculo'))
  if(group===3)return sub===0?e.description.startsWith('Origem')||e.description==='Mundano':
    origins.some(o=>o.book===sub-1&&e.description.startsWith('Origem · '+o.name+' · '))
  if(group===5&&sub===0&&e.name==='Empenho')return true
  if(group===6)return e.description.startsWith('Poderes Gerais · ')
  if(group===4)return e.description==='Poder paranormal'
  return e.description.split(' · ')[0]===paths[group][sub]
}

export function ritualSymbol(name:string){
  const ritual=catalogs[1].find(e=>e.name===name&&Number.isInteger(bookMeta.get(e)?.symbol))
  return ritual?bookMeta.get(ritual).symbol:undefined
}
export function recordDescription(e:Entry,page:number){
  if(bookMeta.has(e))return bookMeta.get(e).detail??e.description
  if(e.templateId)return e.description
  const match=catalogs[page].find(v=>
    (page!==2||v.kind===e.kind)&&
    (page===0&&!e.description?v.name.toLowerCase()===e.name.toLowerCase():
      v.name===e.name&&v.description===e.description))
  return match?bookMeta.get(match)?.detail??e.description:e.description
}
export const abilityDescription=(e:Entry)=>recordDescription(e,0)
export {protection} from '../agents/records.ts'
