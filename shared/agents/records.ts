import {spaces,itemCategory} from '../rules/modifications.ts'
export const kinds=['Arma','Munição','Proteção','Geral','Item Amald.']
export const categories=['0','I','II','III','IV']
export const ranks=[
  {min:0,name:'Recruta',credit:'Baixo',limits:[2,0,0,0]},
  {min:20,name:'Operador',credit:'Médio',limits:[3,1,0,0]},
  {min:50,name:'Agente Especial',credit:'Médio',limits:[3,2,1,0]},
  {min:100,name:'Oficial de Operações',credit:'Alto',limits:[3,3,2,1]},
  {min:200,name:'Agente de Elite',credit:'Ilimitado',limits:[3,3,3,2]}
]
export type Details={image?:string,fields?:Record<string,string>,extras?:string[],activeEffect?:boolean,modes?:string[],recentDamage?:number}
export function validDetails(t:Details){
  const short=(v:unknown)=>typeof v==='string'&&v.length<=150
  return (t.activeEffect===undefined||typeof t.activeEffect==='boolean')&&
    (t.modes===undefined||Array.isArray(t.modes)&&t.modes.length<=30&&t.modes.every(short))&&
    (t.recentDamage===undefined||Number.isInteger(t.recentDamage)&&t.recentDamage>=0&&t.recentDamage<=9999)&&
    (t.image===undefined||typeof t.image==='string'&&t.image.length<=100000&&/^data:image\/(jpeg|png|webp);base64,[a-z0-9+/=]+$/i.test(t.image))&&
    (t.fields===undefined||!!t.fields&&typeof t.fields==='object'&&!Array.isArray(t.fields)&&Object.keys(t.fields).length<=25&&Object.entries(t.fields).every(([k,v])=>short(k)&&short(v)))&&
    (t.extras===undefined||Array.isArray(t.extras)&&t.extras.length<=30&&t.extras.every(short))
}
export function entry(name='',kind=3){
  return {name,description:'',kind,category:0,spaces:1,quantity:1,equipped:false,critical:'',rolls:['','','']}
}
export type Entry=ReturnType<typeof entry>&Details&{autoPath?:string,templateId?:string,bookEntry?:string,bookRevision?:number}
export function protection(e:Entry){
  if(e.kind!==2)return ''
  return e.name==='Escudo'?'+2':e.name==='Proteção leve'?'+5':e.name==='Proteção pesada'?'+10':''
}
export type Rules={independent?:number,trueAffinity?:boolean,newElements?:boolean,separate:boolean,noSanity:boolean,pd:number,maxPD:number,bonus:number,overflow:number}
export const elements=['Conhecimento','Energia','Sangue','Morte'] as const
export const unions={
  Sacrilégio:'Sangue + Energia',Assombração:'Morte + Energia',Transmissão:'Conhecimento + Energia',
  Intenção:'Conhecimento + Sangue',Tinta:'Sangue + Morte',Sintropia:'Morte + Conhecimento'
}
export const allElements=[...elements,...Object.keys(unions) as (keyof typeof unions)[]]
export type ElementName=typeof allElements[number]
export const availableElements=(data?:Records)=>!data||data.rules?.newElements?allElements:[...elements]
export const powerElements:Record<string,ElementName>={}
export function elementOf(power:string|Entry){
  if(typeof power!=='string'&&power.fields?.Categoria){
    const selected=power.fields.Elemento as ElementName
    return power.fields.Categoria==='Poder paranormal'&&allElements.includes(selected)?selected:undefined
  }
  const name=typeof power==='string'?power:power.name
  return Object.hasOwn(powerElements,name)?powerElements[name]:undefined
}
export function powerStatus(data:Records|undefined,power:string|Entry){
  const name=typeof power==='string'?power:power.name
  const element=elementOf(typeof power==='string'?data?.lists[0].find(e=>e.name===name)??name:power)
  const count=data?.lists[0].reduce((total,e)=>total+(e.name===name&&elementOf(e)===element?e.quantity:0),0)??0
  const matches=!!element&&element===data?.affinity&&availableElements(data).includes(element)
  const automatic=!!data?.rules?.trueAffinity
  return {element,count,active:matches&&count>=(automatic?1:2),canUpgrade:matches&&!automatic&&count===1}
}
export function powerRank(data:Records|undefined,name:string|Entry){
  const {element,count,active}=powerStatus(data,name)
  return !element||!count?0:active?2:1
}
export function addAbility(data:Records,e:Entry){
  const list=data.lists[0]
  const element=elementOf(e)
  const existing=element&&list.find(v=>v.name===e.name&&elementOf(v)===element)
  if(existing){
    const status=powerStatus(data,e)
    if(status.active)return 'Afinidade já ativa para este poder.'
    if(!status.canUpgrade)return 'Para ativar a afinidade, selecione '+element+'.'
    existing.quantity=2
  }else{
    if(list.length>=500)return 'Limite de 500 registros nesta aba.'
    list.unshift({...e,quantity:1})
  }
  return ''
}
export function records(){
  return {affinity:undefined as ElementName|''|undefined,rules:undefined as Rules|undefined,prestige:0,dt:null as number|null,capacity:null as number|null,lists:[[],[],[]] as Entry[][]}
}
export type Records=ReturnType<typeof records>&{trailChoices?:Record<string,string>}
export function validRecords(data:Records){
  const picks=data?.trailChoices
  if(picks!==undefined&&(!picks||typeof picks!=='object'||Array.isArray(picks)||Object.entries(picks).some(([k,v])=>k.length>100||typeof v!=='string'||v.length>100)))return false
  const int=(v:number,min=0,max=9999)=>Number.isInteger(v)&&v>=min&&v<=max
  const str=(v:string,max=100)=>typeof v==='string'&&v.length<=max
  const r=data?.rules
  if(data?.affinity!==undefined&&data.affinity!==''&&!allElements.includes(data.affinity))return false
  if(r?.newElements!==undefined&&typeof r.newElements!=='boolean')return false
  if(r?.trueAffinity!==undefined&&typeof r.trueAffinity!=='boolean')return false
  return data&&(r===undefined||!!r&&(r.independent===undefined||int(r.independent,0,20))&&typeof r.separate==='boolean'&&typeof r.noSanity==='boolean'&&int(r.maxPD)&&int(r.pd,0,r.maxPD)&&int(r.bonus,-9999)&&int(r.overflow))&&int(data.prestige)&&[data.dt,data.capacity].every(n=>n===null||int(n))
    &&Array.isArray(data.lists)&&data.lists.length===3&&data.lists.every(list=>Array.isArray(list)&&list.length<=500&&list.every(t=>
        t&&validDetails(t)&&(t.autoPath===undefined||str(t.autoPath))&&(t.bookEntry===undefined||str(t.bookEntry)&&!!t.bookEntry&&Number.isSafeInteger(t.bookRevision))&&(t.templateId===undefined||str(t.templateId)&&!!t.templateId)&&str(t.name)&&!!t.name.trim()&&str(t.description,20000)&&str(t.critical)&&int(t.kind,0,4)&&int(t.category,0,4)
      &&int(t.quantity,1,999)&&typeof t.equipped==='boolean'&&Number.isFinite(t.spaces)&&t.spaces>=0&&t.spaces<=999&&Number.isInteger(t.spaces*10)
      &&Array.isArray(t.rolls)&&t.rolls.length===3&&t.rolls.every(r=>str(r))))
}
export function totals(data:Records,force:number,rank:string,category=itemCategory,extra=0){
  const auto=ranks.filter(r=>r.min<=data.prestige).at(-1)!
  const grade=ranks.find(r=>r.name.toLowerCase()===rank.toLowerCase())||auto
  const count=[0,0,0,0]
  let load=0
  for(const item of data.lists[2]){
    const effective=category(item)
    if(effective)count[Math.min(4,effective)-1]+=item.quantity
    load+=spaces(item)*item.quantity
  }
  const bag=data.lists[2].some(e=>e.equipped&&e.name==='Mochila Militar')?2:0
  return {grade,count,load:Math.round(load*10)/10,max:(data.capacity??(force>0?5*force:2))+bag+extra,bag}
}
export const ritualDT=(data:Records,turn:number,presence:number)=>data.dt??(10+turn+presence)
