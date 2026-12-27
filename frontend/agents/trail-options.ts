import {skills,type Sheet} from '../../shared/agents/model.ts'
import {elements,type Records} from '../../shared/agents/records.ts'
import {trailEffects} from '../../shared/rules/trail-effects.ts'

export function trailOptions(a:Sheet,host:HTMLElement,change:(key:string,v:string)=>void){
  const {has}=trailEffects(a)
  const picks=(a.records as Records).trailChoices??{}
  host.replaceChildren()
  function choice(key:string,title:string,values:readonly string[],empty='Escolher…'){
    const label=document.createElement('label'),select=document.createElement('select')
    label.textContent=title
    select.add(new Option(empty,''))
    for(const value of new Set(values))if(value)select.add(new Option(value,value))
    select.value=picks[key]??''
    if(select.selectedIndex<0)select.selectedIndex=0
    select.onchange=()=>change(key,select.value)
    label.append(select)
    host.append(label)
  }
  const toggle=(key:string,title:string)=>choice(key,title,['Sim'],'Não')
  if(has('A Favorita'))choice('favorite','Arma favorita',[...a.records.lists[2].filter(e=>!e.kind),...a.attacks].map(e=>e.name),'Escolher arma')
  if(has('Técnica Secreta'))toggle('destroy','Destruidor · 2 PE')
  if(has('Técnica Sublime'))choice('lethal','Letal',['+2 (2 PE)','+5 (4 PE)'],'Não')
  if(has('Estudar Fraquezas'))choice('clues','Pistas contra o alvo',Array.from({length:20},(_,i)=>String(i+1)),'0')
  if(has('Estudar a Presa'))toggle('prey','Contra a presa')
  if(has('Ataque Furtivo'))toggle('sneak','Ataque furtivo · 1 PE')
  if(has('Disparo Letal'))toggle('aim','Disparo letal · 1 PE')
  if(has('Lâmina Maldita'))toggle('cursed','Atacar com Ocultismo')
  if(has('Fuga Obstinada'))toggle('escape','Em fuga')
  if(has('Carteirada'))choice('agency','Carteirada',['Diplomacia','Enganação'])
  if(has('Esperto'))choice('smart','Treino extra',skills.filter((_,i)=>!a.skills[i].training))
  if(has('A Força do Saber'))choice('intellect','Usar INT em',skills)
  if(has('Mente Sã'))toggle('paranormal','Resistindo ao paranormal')
  if(has('Ser Amaldiçoado')){
    if(!elements.some(v=>v===a.records.affinity))choice('element','Elemento',elements)
    if(!has('Ser Aterrorizante'))toggle('rite','Etapa ritualística feita')
    if(has('Ser Macabro')){
      toggle('effort','PE pelo elemento')
      if((a.records.affinity||picks.element)==='Conhecimento')toggle('deceit','Enganação com INT')
    }
  }
  if(host.querySelector('label')&&['Aniquilador','Infiltrador','Atirador de Elite'].includes(a.path)){
    const note=document.createElement('small')
    note.textContent='Efeitos opcionais valem enquanto marcados. Desconte os PE na ficha.'
    host.append(note)
  }
  host.hidden=!host.childElementCount
}
