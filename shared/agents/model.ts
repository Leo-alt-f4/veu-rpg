import {records,validRecords,validDetails,type Details} from './records.ts'
export type Attack=Details&{name:string,damage:string,critical:string,description?:string}
import type {Adjustments} from '../rules/progression.ts'
export const classes = ['Combatente','Especialista','Ocultista','Mundano','Sobrevivente']
export const roleBases=new Map<string,number>()
export const hiddenRoles=new Set<string>()
export const baseIndex=(i:number)=>roleBases.get(classes[i])??i
export const baseRole=(name:string)=>classes[roleBases.get(name)??classes.indexOf(name)]
export const attributes = ['Agilidade','Força','Intelecto','Presença','Vigor']
export const resources = ['Vida','Sanidade','Esforço']
export const skills = 'Acrobacia Adestramento Artes Atletismo Atualidades Ciências Crime Diplomacia Enganação Fortitude Furtividade Iniciativa Intimidação Intuição Investigação Luta Medicina Ocultismo Percepção Pilotagem Pontaria Profissão Reflexos Religião Sobrevivência Tática Tecnologia Vontade'.split(' ')
export const notes = ['Habilidades','Rituais','Inventário','Descrição','Anotações']
export function blank(){
  return {
    registered:null as string|null, records:records(), adjustments:null as Adjustments|null,overflow:[0,0,0],
    name:'', role:classes[0], origin:'', path:'', player:'', campaign:'', rank:'',
    nex:5, level:1, turn:1, speed:9, favorite:false, portrait:'',
    equipment:0, extra:0, block:0, dodge:0, armor:'', resist:'', prof:'',
    skills:[0,3,3,1,2,2,0,3,3,4,0,0,3,3,2,1,2,2,3,0,0,2,0,3,2,2,2,3].map(attr=>({attr,training:0,other:0})),
    attacks:[] as Attack[],
    stats:[1,1,1,1,1], current:[20,15,5], max:[20,15,5], texts:notes.map(()=>'')
  }
}
export type Sheet = ReturnType<typeof blank>
export type Agent = Sheet & {id:number, version:number}
const integer = (n:number,min=0,max=9999)=> Number.isInteger(n)&&n>=min&&n<=max
function vector(v:number[],length:number,min:number,max=9999){
  return Array.isArray(v)&&v.length===length&&v.every(n=>integer(n,min,max))
}
export function valid(a:Sheet){
  return a && (a.overflow===undefined||vector(a.overflow,3,0)) && (a.records===undefined||validRecords(a.records)) &&
    (a.registered==null||typeof a.registered==='string'&&/^\d{4}-\d\d-\d\dT/.test(a.registered)&&Number.isFinite(Date.parse(a.registered))) &&
    Object.entries(blank()).every(([k,v])=>typeof v!=='string' ||
    (typeof a[k as keyof Sheet]==='string' && String(a[k as keyof Sheet]).length<=(k==='portrait'?300000:100))) &&
    !!a.name.trim() && classes.includes(a.role) && typeof a.favorite==='boolean' &&
    (!a.portrait || /^data:image\/(jpeg|png|webp);base64,[\w+/=]+$/.test(a.portrait)) &&
    (a.adjustments==null||vector(a.adjustments.max,3,-9999)&&[a.adjustments.turn,a.adjustments.dodge,a.adjustments.block].every(v=>integer(v,-9999)))&&
    integer(a.nex,0,100)&&integer(a.level,0,20)&&[a.turn,a.speed,a.block,a.dodge].every(n=>integer(n))&&
    integer(a.equipment,-999)&&integer(a.extra,-999)&&vector(a.stats,5,-20,20)&&
    Array.isArray(a.skills)&&a.skills.length===skills.length&&a.skills.every(s=>s&&integer(s.attr,0,4)&&[0,5,10,15].includes(s.training)&&integer(s.other,-999))&&
    Array.isArray(a.attacks)&&a.attacks.length<=100&&a.attacks.every(t=>t&&validDetails(t)&&(t.description===undefined||typeof t.description==='string'&&t.description.length<=20000)&&[t.name,t.damage,t.critical].every(x=>typeof x==='string'&&x.length<=100))&&
    vector(a.max,3,0)&&vector(a.current,3,0)&&a.current.every((n,i)=>n<=a.max[i]) &&
    Array.isArray(a.texts)&&a.texts.length===notes.length&&a.texts.every(t=>typeof t==='string'&&t.length<=20000)
}
export const examples:Sheet[] = [
  {...blank(),name:'Dante Rocha',origin:'Militar',path:'Aniquilador',nex:45,level:9,stats:[2,4,1,1,3],current:[48,24,18],max:[60,30,27],equipment:5},
  {...blank(),name:'Helena Prado',role:classes[2],origin:'Acadêmica',path:'Graduado',nex:55,level:11,stats:[1,1,4,4,2],current:[32,46,50],max:[38,60,55],equipment:2},
  {...blank(),name:'Caio Torres',role:classes[1],origin:'Investigador',path:'Infiltrador',nex:30,level:6,stats:[3,1,3,2,1],current:[30,28,16],max:[36,32,24],equipment:2}
]
