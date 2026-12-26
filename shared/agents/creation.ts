import {autoValues} from '../rules/progression.ts'
export const bookNames=['Ordem Paranormal','Sobrevivendo ao Horror']
import {entry} from './records.ts'
import {blank,baseIndex,classes,skills,type Sheet} from './model.ts'

import {origins} from '../books/origins.ts'
export {origins}
export const roles=[
  ['Você mantém a linha de frente quando uma investigação se transforma em confronto.','Escolha entre Luta e Pontaria, depois entre Fortitude e Reflexos. Pode se especializar em proteger a equipe ou causar dano.','Ataque especial','Armas simples, táticas e proteções leves'],
  ['Você resolve problemas com técnica, precisão e improviso.','A variedade de perícias permite montar um investigador, médico, infiltrador ou atirador. Decida em quais situações a equipe vai contar com você.','Eclético e Perito','Armas simples e proteções leves'],
  ['Você estuda o Outro Lado e usa rituais para intervir no mundo real.','Ocultismo e Vontade começam treinadas. Escolha seus rituais e registre-os na ficha. Fique de olho na sanidade e nos pontos de esforço.','Escolhido pelo Outro Lado','Armas simples'],
  ['Uma pessoa comum diante do paranormal.','','Empenho','Armas simples'],
  ['Uma pessoa tentando sobreviver ao primeiro contato com o horror.','','Sobrevivente','Armas simples']
]
// Com nove pontos no total, os outros quatro atributos podem somar até 12.
export const minInitial=9-4*3
export function remaining(stats:number[]){
  return 9-stats.reduce((sum,n)=>sum+n,0)
}
export function initial(stats:number[],origin:number,role:number,choices:string[]=[]){
  const o=origins[origin]
  if(!o||!roles[role]||stats.length!==5||stats.some(v=>!Number.isInteger(v)||v<minInitial||v>3)||remaining(stats)!==0)throw Error('Revise os atributos, a origem e a classe.')
  const a=blank()
  a.stats=[...stats]
  a.origin=o.name
  a.role=classes[role]
  const base=baseIndex(role)
  a.nex=base>=3?0:5
  if(base===3)a.level=0
  const int=stats[2]
  a.prof=roles[role][3]
  a.extra=o.name==='Policial'?2:0
  a.records.lists[0]=[o.power,...roles[role][2].split(' e ')].map(name=>entry(name))
  const fixed=[...o.trained,...(base===2?['Ocultismo','Vontade']:[]),...choices]
  for(const name of fixed)a.skills[skills.indexOf(name)].training=5
  autoValues(a)
  const pending=2+[3,7,5,1,1][base]+int-new Set(fixed).size
  if(pending>0)a.texts[4]='Treinos a definir com o mestre ou na ficha: '+pending+'.'
  return a
}
export const descriptionFields=['Aparência','Personalidade','Histórico','Objetivo']
export function describe(parts:string[]){
  return parts.map((value,i)=>descriptionFields[i]+'\n'+value).join('\n\n')
}
export function splitDescription(text:string){
  const parts=text.split(/\n\n(?=Personalidade\n|Histórico\n|Objetivo\n)/)
  return parts.length===4&&parts.every((s,i)=>s.startsWith(descriptionFields[i]+'\n'))?parts.map((s,i)=>s.slice(descriptionFields[i].length+1)):null
}
