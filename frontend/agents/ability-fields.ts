import {classes,hiddenRoles} from '../../shared/agents/model.ts'
import {type Entry} from '../../shared/agents/records.ts'
import {origins} from '../../shared/books/origins.ts'
import {trailsFor} from '../../shared/rules/trails.ts'

export const abilityKinds=['Poder de classe','Poder de trilha','Poder paranormal','Poder de origem']

export function abilityFields(host:HTMLElement,item:Entry,elements:readonly string[]){
  const saved=item.fields??{}
  function select(name:string,options:string[],width:number,empty?:string){
    const label=document.createElement('label')
    label.style.width=width+'px'
    label.textContent=name
    const input=document.createElement('select')
    input.name=name
    if(empty)input.add(new Option(empty,''))
    for(const value of new Set(options))input.add(new Option(value,value))
    if(saved[name]&&options.includes(saved[name]))input.value=saved[name]
    label.append(input)
    host.append(label)
    return input
  }
  const type=select('Categoria',abilityKinds,186,'Sem classificação')
  const roles=classes.filter(c=>!hiddenRoles.has(c)&&c!=='Mundano')
  if(saved.Classe)roles.push(saved.Classe)
  const role=select('Classe',['Geral',...roles],165)
  const element=select('Elemento',[...elements,'Medo',...saved.Elemento?[saved.Elemento]:[]],148)
  function lookup(key:string){
    const label=document.createElement('label')
    label.style.width='202px'
    label.textContent=key
    const input=document.createElement('input')
    input.name=key
    input.maxLength=100
    input.placeholder='Escolha ou digite'
    input.value=saved[key]??''
    const list=document.createElement('datalist')
    list.id='opcoes-'+crypto.randomUUID()
    input.setAttribute('list',list.id)
    label.append(input,list)
    host.append(label)
    return {input,list}
  }
  const trail=lookup('Trilha'),origin=lookup('Origem')
  for(const o of origins)origin.list.append(new Option(o.name,o.name))
  function updateTrails(){
    const names=role.value==='Geral'?roles.flatMap(trailsFor):trailsFor(role.value)
    trail.list.replaceChildren(...Array.from(new Set(names)).sort((a,b)=>a.localeCompare(b,'pt-BR')).map(n=>new Option(n,n)))
  }
  role.onchange=()=>{trail.input.value='';updateTrails()}
  function show(input:HTMLInputElement|HTMLSelectElement,visible:boolean){
    input.disabled=!visible
    input.parentElement!.hidden=!visible
  }
  function update(){
    show(role,type.value==='Poder de classe'||type.value==='Poder de trilha')
    show(element,type.value==='Poder paranormal')
    show(trail.input,type.value==='Poder de trilha')
    show(origin.input,type.value==='Poder de origem')
    updateTrails()
  }
  type.onchange=update
  update()
  const nex=select('NEX',Array.from({length:100},(_,i)=>i+'%'),112,'Sem mínimo')
  const level=select('Nível',Array.from({length:21},(_,i)=>String(i)),112,'Sem mínimo')
  level.onchange=()=>{nex.value=level.value===''?'':Math.min(99,5*Number(level.value))+'%'}
  nex.onchange=()=>{level.value=nex.value===''?'':String(Math.ceil(parseInt(nex.value)/5))}
  return (values:Record<string,string>)=>{
    const result={...saved}
    for(const control of [type,role,element,trail.input,origin.input,nex,level]){
      const key=control.name
      if(values[key]?.trim())result[key]=values[key].trim()
      else delete result[key]
    }
    return result
  }
}
