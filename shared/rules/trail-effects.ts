import {skills,type Sheet} from '../agents/model.ts'
import {elements,records,totals,type Entry,type Records} from '../agents/records.ts'
import {unlockedPowers} from './trails.ts'
import {itemCategory,hasMod,enabled} from './modifications.ts'

export function trailEffects(a:Sheet){
  const data:Records=a.records??records()
  const powers=unlockedPowers(a)
  const has=(name:string)=>powers.some(e=>e.name===name)
  const picks=data.trailChoices??{}
  const stats=a.stats.slice(),notes:string[]=[],resist=new Map<string,number>()
  const bonuses=skills.map(()=>0),dice=skills.map(()=>0)
  const attr=a.skills.map(s=>s.attr)
  const level=data.rules?.separate===false?(a.nex>=99?20:Math.floor(a.nex/5)):a.level
  let pv=0,pe=0,block=0,defense=0
  const favorite=has('A Favorita')?picks.favorite:''
  const reduction=has('Máquina de Matar')?3:has('Técnica Secreta')?2:1
  const category=(e:Entry)=>Math.max(0,itemCategory(e)-(e.kind===0&&favorite===e.name?reduction:e.kind===3&&has('Remendão')?1:0))
  const train=(i:number,extra=2)=>{
    if(i>=0)bonuses[i]+=a.skills[i].training?extra:5
  }
  if(has('Casca Grossa')){pv+=level;block+=stats[4]}
  if(has('Durão'))pv+=level>=3?6:4
  if(has('Inquebrável')&&a.current[0]<=a.max[0]/2){defense+=5;resist.set('Geral',5)}
  if(has('Iniciativa Aprimorada'))bonuses[11]+=5
  const prey=has('Estudar a Presa')&&picks.prey==='Sim'
  if(prey)resist.set('Contra a presa',5)
  if(prey||has('Fuga Obstinada')&&picks.escape==='Sim')dice.fill(1)
  const tests=skills.map(()=>0)
  if(has('Estudar Fraquezas')&&/^([1-9]|1\d|20)$/.test(picks.clues))tests.fill(Number(picks.clues))
  if(has('Poder Não Desejado')){
    const n=data.lists[0].filter(e=>e.name==='Transcender').reduce((n,e)=>n+e.quantity,0)
    notes.push((3+2*n)+' PP máximos · '+stats[3]+' PP/turno · Dormir +'+(has('As Sombras Dentro de Mim')?2:1)+' PP')
  }
  if(has('Gatuno')){bonuses[3]+=5;bonuses[6]+=5}
  if(has('Rastrear o Paranormal'))train(24)
  if(has('Carteirada')&&['Diplomacia','Enganação'].includes(picks.agency))train(skills.indexOf(picks.agency))
  if(has('O Sorriso')){bonuses[7]+=2;bonuses[8]+=2}
  if(has('Esperto'))train(skills.indexOf(picks.smart),0)
  if(has('Mascate'))train(21,0)
  if(has('Laboratório de Campo'))bonuses[21]+=5
  if(has('Revelação do Mal'))train(23)
  if(has('Poder da Fé')){
    if(a.skills[23].training>=10)dice[23]++
    else bonuses[23]+=5
  }
  if(has('A Força do Saber')){
    stats[2]++
    pe+=stats[2]
    const i=skills.indexOf(picks.intellect)
    if(i>=0)attr[i]=2
  }
  if(has('Mira de Elite'))notes.push('Proficiência em armas de fogo de balas longas')
  if(has('Inabalável')){resist.set('Mental',10);resist.set('Paranormal',10)}
  if(has('Mente Sã')){
    notes.push('Resistência contra efeitos paranormais +5'+(picks.paranormal==='Sim'?' (ativa)':''))
    if(picks.paranormal==='Sim')for(const i of [9,22,27])tests[i]+=5
  }
  const dt=has('Rituais Eficientes')?5:0
  if(dt)notes.push('DT de rituais +5')
  if(has('Presença Poderosa'))notes.push('Conjuração · '+(a.turn+stats[3])+' PE/turno')
  const final=has('Ser Aterrorizante'),third=has('Ser Assustador'),second=has('Ser Macabro')
  const element=has('Ser Amaldiçoado')&&(final||picks.rite==='Sim')?(elements.some(v=>v===data.affinity)?data.affinity:picks.element):''
  if(has('Ser Amaldiçoado'))train(17)
  if(third)stats[3]--
  if(final&&element){
    const i=elements.indexOf(element as typeof elements[number])
    if(i>=0){stats[[1,1,2,3][i]]--;stats[[2,0,1,4][i]]++}
  }
  const accessories=data.lists[2].filter(e=>e.equipped&&e.kind===3&&!(final&&element==='Energia'))
  const boost=(name:string,day=false)=>Number(accessories.some(e=>hasMod(e,name)&&(!day||enabled(e,'Dia'))))
  stats[0]+=boost('Destreza')
  stats[1]+=boost('Pujança')
  stats[2]+=boost('Sagacidade')
  stats[4]+=boost('Disposição')
  pv+=15*boost('Vitalidade',true)
  pe+=5*boost('Esforço Adicional',true)
  let effort=stats[3]
  stats[3]+=boost('Carisma')
  if(element){
    const rd=final?20:third?15:second?10:5
    const monster=(types:string,penalties:number[],key:number)=>{
      for(const t of types.split(' '))resist.set(t,rd)
      for(const i of penalties)dice[i]-=second?2:1
      if(second&&picks.effort==='Sim')effort=stats[key]
    }
    if(element==='Conhecimento'){
      if(second)stats[2]++
      monster('Balístico Conhecimento',[3,0],2)
      defense+=stats[2]
      if(second&&picks.deceit==='Sim')attr[8]=2
    }
    if(element==='Energia'){
      monster('Corte Eletricidade Fogo Energia',[14,18],0)
      if(third)resist.set('Químico',rd)
      block+=stats[0]
    }
    if(element==='Morte'){
      monster('Perfuração Morte',[7,8],4)
      pv+=stats[1]
      if(second)dice[12]++
      if(final){resist.delete('Morte');notes.push('Imunidade a Morte')}
    }
    if(element==='Sangue')monster('Balístico Sangue',[5,13],1)
  }
  const potency=boost('Potência')
  if(potency)notes.push('DT de habilidades, poderes e rituais +1')
  const adjustments=new Map<string,number>()
  for(const power of powers)for(const suffix of ['',' 2',' 3',' 4']){
    const key=power.fields?.['Ajuste'+suffix],n=Number(power.fields?.['Valor'+suffix])
    if(!key||!Number.isInteger(n)||Math.abs(n)>999)continue
    if(skills.includes(key))bonuses[skills.indexOf(key)]+=n
    else adjustments.set(key,(adjustments.get(key)??0)+n)
  }
  const inventory=totals(data,stats[1]+(has('Inventário Otimizado')?stats[2]:0),a.rank,category,has('Mascate')?5:0)
  if(pv)notes.push('PV '+(pv>0?'+':'')+pv)
  if(pe)notes.push('PE +'+pe)
  dice.forEach((n,i)=>{if(n)notes.push(skills[i]+' '+(n>0?'+':'')+n+'d20')})
  const sneak=has('Ataque Furtivo')&&picks.sneak==='Sim'?[2,8,13,20].filter(n=>level>=n).length:0
  return {has,stats,attr,effort,bonuses,tests,dice,pv,pe,block,defense,resist,dt:dt+potency,notes,adjustments,inventory,category,favorite,element,final,third,picks,prey,sneak}
}
