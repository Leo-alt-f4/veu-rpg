import {skills,baseRole,examples,type Sheet,type Attack} from '../agents/model.ts'

import {trailEffects} from './trail-effects.ts'
import {modTitle,ammoFor,ammoType,armorType,automatic,enabled,hasMod as mods,weaponRange,weaponType} from './modifications.ts'
import {entry,powerRank,protection,type Entry} from '../agents/records.ts'

const conditional=new Map<string,[string,string[],number]>([
  ['Faixas da Vidência',['Alcance médio ou menor',['Fortitude','Reflexos','Vontade'],10]],
  ['Documentos Falsos',['Assumindo a identidade falsa',['Diplomacia','Enganação','Intimidação'],2]],
  ['Máscara de gás',['Efeito respiratório',['Fortitude'],10]],
  ['Corda',['Escalada',['Atletismo'],5]],
  ['Arpéu',['Escalada com corda',['Atletismo'],5]],
  ['Binóculos',['Observação à distância',['Percepção'],5]],
  ['Equipamento de sobrevivência',['Acampamento',['Sobrevivência'],5]],
  ['Escuta de Ruídos Paranormais',['Identificando criatura',['Ocultismo'],5]],
  ['Teclado de Conexão Neural',['Invasão de sistemas',['Tecnologia'],10]],
  ['Chaves',['Furtividade na missão das chaves',['Furtividade'],2]],
  ['Dedo Decepado',['Dedo visível',['Diplomacia'],-10]],
  ['Traje hazmat',['Efeito ambiental',['Fortitude','Reflexos','Vontade'],5]],
  ['Traje de Mergulho',['Efeito ambiental',['Fortitude','Reflexos','Vontade'],5]],
  ['Traje Espacial',['Efeito ambiental',['Fortitude','Reflexos','Vontade'],10]],
  ['Pérola de Sangue',['Ativada nesta cena',[],5]],
  ['Cão Adestrado',['Postura defensiva nesta rodada',[],2]],
  ['Faca Tática',['Bloqueio especial',[],20]],
  ['Espelho Refletor',['Reflexo ativo',[],1]],
  ['Pistola Pesada',['Empunhada com as duas mãos',[],0]],
  ['Metralhadora',['Arma apoiada',[],0]],
  ['Ligação Direta Infernal',['Conduzindo o veículo conectado',['Pilotagem'],5]],
  ['Corrente',['Desarmar ou derrubar',['Luta'],2]],
  ['Óculos de Visão Noturna',['Resistência contra luz ou ofuscamento',[],0]],
  ['Pá',['Cavando ou movendo detritos',[],0]],
  ['Pé de cabra',['Arrombando portas',[],0]],
  ['Celular',['Buscando informações com internet',[],0]],
  ['Notebook',['Buscando informações com internet',[],0]],
  ['Chave de Fenda Universal',['Criando ou reparando objetos',[],0]],
  ['Manual Operacional',['Leitura válida até o próximo interlúdio',[],0]],
])
export const linkedGear=['Vestimenta','Utensílio','Celular','Notebook','Chave de Fenda Universal','Manual Operacional']
export const adjustmentSuffixes=['',' 2',' 3',' 4']
export const conditionLabel=(e:Entry)=>conditional.get(e.name)?.[0]
const normalized=(s:string)=>s.normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase()
export type CombatAttack=Attack&{weapon?:Entry,secondary?:string,maximumCritical?:boolean,trailDamage?:number}

export function testRoll(count:number,bonus:number,random=Math.random){
  if(!Number.isInteger(count)||count< -30||count>100||!Number.isFinite(bonus))throw Error('Confira a quantidade de dados e o bônus.')
  const dice=Array.from({length:count>0?count:2-count},()=>1+Math.floor(random()*20))
  const natural=count>0?Math.max(...dice):Math.min(...dice)
  return {dice,natural,total:natural+bonus}
}
export function criticalRange(spec:string){
  const match=spec.replace(/\s/g,'').match(/^(?:(\d+)\/?)?(?:[x×](\d+))?$/i)
  return {margin:Number(match?.[1]||20),multiplier:Number(match?.[2]||2)}
}
export function rollSum(formula:string,multiplier=1,random=Math.random){
  const s=formula.replace(/\s/g,'').toLowerCase()
  if(!s||s.length>300||!/^([+-]?(?:\d*d\d+|\d+))([+-](?:\d*d\d+|\d+))*$/.test(s))throw Error('Confira a fórmula. Exemplo: 2d6+1d4-3.')
  let total=0,count=0
  const groups:string[]=[]
  for(const term of s.match(/[+-]?[^+-]+/g)!){
    if(!term.includes('d')){
      if(Math.abs(Number(term))>99999)throw Error('Modificador fora do limite.')
      total+=Number(term)
      groups.push(term)
      continue
    }
    const [amount,faces]=term.replace(/^[+-]/,'').split('d')
    const n=Number(amount||1)*(count===0?multiplier:1),sides=Number(faces)
    count+=n
    if(!Number.isInteger(n)||n<1||count>1000||sides<2||sides>1000)throw Error('Use até 1000 dados de 2 a 1000 lados.')
    const values=Array.from({length:n},()=>1+Math.floor(random()*sides))
    const sign=term[0]==='-'?-1:1
    total+=sign*values.reduce((a,b)=>a+b,0)
    groups.push((sign<0?'−':groups.length?'+':'')+n+'d'+sides+' ['+values.join(', ')+']')
  }
  return {total,detail:groups.join(' ')}
}
export function damageRoll(main:string,extras:string[],bonus:number,multiplier:number,random=Math.random){
  const base=rollSum(main,multiplier,random)
  const additional=extras.map(s=>rollSum(s,1,random))
  return {total:additional.reduce((sum,x)=>sum+x.total,base.total+bonus),
    detail:[base.detail,...additional.map(x=>'Extra '+x.detail),...(bonus?['Bônus '+bonus]:[])].join(' · ')}
}

// Os ataques de inventário são uma projeção da ficha, nunca entram no backup como ataques manuais.
export function attackExtras(t:CombatAttack,critical:boolean){
  const extras=[...t.extras??[]]
  if(t.weapon&&mods(t.weapon,'Lancinante'))extras.push((critical?criticalRange(t.critical).multiplier:1)+'d8')
  return extras
}
export function combatAttacks(a:Sheet):CombatAttack[]{
  const trail=trailEffects(a)
  const result:CombatAttack[]=[...a.attacks]
  for(const weapon of a.records.lists[2]){
    if(!weapon.equipped||weapon.kind!==0)continue
    const {name,description,fields,critical,image}=weapon
    const type=weaponType(weapon)
    const thrown=mods(weapon,'Empuxo')&&enabled(weapon,'Empuxo')
    const melee=type==='Corpo a Corpo'&&!thrown
    const strength=melee||thrown||type==='Arma de Arremesso'||name==='Arco Composto'
    const ammo=ammoFor(weapon,a.records.lists[2])
    const extra=fields?.['Dano extra']?.split(',').map(s=>s.trim()).filter(Boolean)??[]
    if(ammo&&mods(ammo,'Explosiva'))extra.push('2d6')
    if(mods(weapon,'Erosiva'))extra.push('1d8')
    if(mods(weapon,'Antielemento')&&enabled(weapon,'Antielemento'))extra.push('4d8')
    const energy=mods(weapon,'Energética')&&enabled(weapon,'Energética')
    const secondary=fields?.['Dano secundário']||description.match(/Dano alternativo: ([^ ·\n]+)/)?.[1]
    const crit=criticalRange(critical)
    const threat=(21-crit.margin)*(mods(weapon,'Predadora')?2:1)
    const margin=Math.max(1,21-threat-(mods(weapon,'perigosa')||mods(weapon,'mira laser')?2:0))
    result.push({weapon,name,description,image,damage:weapon.rolls[0],secondary,
      critical:margin+'/x'+(crit.multiplier+Number(!!ammo&&mods(ammo,'Dum Dum'))),extras:extra.length?extra:undefined,
      fields:{...fields,'Perícia':melee?'Luta':'Pontaria','Atributo Dano':strength?'Força':'Nenhum',
        Alcance:weaponRange(weapon),Munição:ammo?[ammo.name,...ammo.extras?.map(modTitle)??[]].join(' · '):ammoType(weapon),
        ...(mods(weapon,'Calibre Grosso')&&!ammo?{Aviso:'Equipe munição de calibre grosso'}:{}),
        ...(energy?{'Tipo de Dano':'Energia · ignora RD'}:{}),
        'Melhorias':weapon.extras?.map(modTitle).join(', ')||''}})
  }
  if(trail.third&&trail.element==='Sangue'){
    result.push({name:'Mordida',damage:'1d8',critical:'20/x2',weapon:entry('Mordida',0),
      fields:{'Perícia':'Luta','Atributo Dano':'Força','Tipo de Dano':'Perfuração'}})
  }
  return result.map(t=>{
    const melee=t.fields?.['Perícia']==='Luta'
    const info=[t.description,...Object.values(t.fields??{})].join(' ')
    const long=/balas longas/i.test(info)
    const firearm=long||/arma de fogo|balas curtas|cartuchos/i.test(info)
    const chosen=!!trail.favorite&&t.name===trail.favorite
    const favorite=trail.has('Máquina de Matar')&&chosen
    const crit=criticalRange(t.critical)
    const more=(s:string)=>s.replace(/^(\d*)d/i,(_,n)=>String(Number(n||1)+1)+'d')
    const attack={...t}
    let margin=trail.prey?1:0,multiplier=trail.prey?1:0
    if(favorite||melee&&trail.has('Técnica Letal'))margin+=2
    if(chosen&&trail.has('Técnica Secreta')&&trail.picks.destroy==='Sim')multiplier++
    if(chosen&&trail.has('Técnica Sublime'))margin+=trail.picks.lethal==='+5 (4 PE)'?5:trail.picks.lethal==='+2 (2 PE)'?2:0
    if(trail.has('Disparo Letal')&&trail.picks.aim==='Sim'&&!melee)margin+=2
    if(margin||multiplier)attack.critical=Math.max(1,crit.margin-margin)+'/x'+(crit.multiplier+multiplier)
    if(trail.sneak)attack.extras=[...t.extras??[],trail.sneak+'d6']
    if(trail.has('Lâmina Maldita')&&trail.picks.cursed==='Sim'&&['Luta','Pontaria'].includes(t.fields?.['Perícia']??''))attack.fields={...t.fields,'Perícia':'Ocultismo'}
    if(favorite){
      attack.damage=more(t.damage)
      if(t.secondary)attack.secondary=more(t.secondary)
    }
    if(long&&trail.has('Mira de Elite'))attack.trailDamage=trail.stats[2]
    if(firearm&&trail.has('Atirar para Matar'))attack.maximumCritical=true
    return attack
  })
}
const value=(s?:string)=>s&&/^[+-]?\d{1,3}$/.test(s)?Number(s):0

export function gearEffects(a:Sheet){
  const trail=trailEffects(a)
  const worn=a.records?.lists[2].filter(e=>e.equipped&&(!(trail.final&&trail.element==='Energia')||e.kind<2))??[]
  const names=new Set(worn.map(e=>e.name))
  const has=(name:string)=>names.has(name)
  const active=(name:string)=>worn.some(e=>e.name===name&&e.activeEffect)
  const positive=skills.map(()=>0),negative=skills.map(()=>0)
  const apply=(name:string,n:number)=>{
    const i=skills.indexOf(name)
    if(i<0)return
    if(n>0)positive[i]=Math.max(positive[i],n)
    else negative[i]=Math.min(negative[i],n)
  }
  const {notes,resist}=trail
  const rd=(types:string,n:number)=>types.split(' ').forEach(t=>resist.set(t,Math.max(n,resist.get(t)??0)))
  let armor=0,shield=0,heavy=false,untrained=false
  const prof=normalized(a.prof)
  const adjustable=trail.adjustments
  const weaponBonuses=new Map<Entry,{Ataque:number,Dano:number}>()
  let manualSkill=-1
  const modified=(name:string)=>worn.some(e=>mods(e,name))
  const using=(name:string)=>worn.some(e=>mods(e,name)&&enabled(e,name))
  const sadistic=Math.max(0,...worn.filter(e=>mods(e,'Sádica')).map(e=>Math.floor((e.recentDamage??0)/10)))
  const add=(key:string,n:number)=>adjustable.set(key,(adjustable.get(key)??0)+n)
  if(modified('Repulsora'))add('Defesa',2+(using('Repulsora')?5:0))
  if(modified('Defesa'))add('Defesa',5)
  if(modified('Cinética'))add('Defesa',2)
  if(modified('Letárgica'))add('Defesa',2)
  if(modified('Lépida')){apply('Atletismo',10);add('Deslocamento',3)}
  if(modified('Sombria'))apply('Furtividade',5)
  if(worn.some(e=>enabled(e,'Ocultar')&&(mods(e,'Discreto')||mods(e,'Discreta'))))apply('Crime',5)
  if(modified('Escudo Mental'))rd('Mental',10)
  for(const [name,type] of [['Profética','Conhecimento'],['Voltaica','Energia'],['Repulsiva','Morte'],['Regenerativa','Sangue']])
    if(modified(name))rd(type,10)
  if(modified('Vibrante'))notes.push('Ataque Extra'+(a.records.lists[0].some(p=>p.name==='Ataque Extra')?' · −1 PE':' · concedido por Vibrante'))
  for(const i of [9,22,27])trail.tests[i]+=5*(Number(using('Abascanta'))+Number(using('Antibombas')))
  for(const e of worn){
    const f=e.fields??{}
    if(mods(e,'Proteção Elemental')&&f['Proteção Elemental'])rd(f['Proteção Elemental'],10)
    if(mods(e,'Função Adicional')&&f['Função Adicional'])apply(f['Função Adicional'],mods(e,'Aprimorado (função adicional)')?5:2)
    if(mods(e,'Instrumental'))notes.push('Kit de '+f.Instrumental)
    if(mods(e,'Conjuração')&&f.Conjuração)notes.push(f.Conjuração+(a.records.lists[1].some(r=>r.name===f.Conjuração)?' · −1 PE':' · disponível por Conjuração'))
    if(e.kind===2){
      const isShield=armorType(e)==='Escudo'
      const isHeavy=armorType(e)==='Pesada'
      if(mods(e,'Cinética'))rd('Geral',isHeavy?5:2)
      const points=value(e.fields?.['Defesa*']??protection(e))+(mods(e,'reforcada')?2:0)
      if(isShield)shield=Math.max(shield,points)
      else armor=Math.max(armor,points)
      if(isHeavy){
        heavy=true
        rd('Balístico Corte Impacto Perfuração',mods(e,'blindada')?5:2)
      }
      if((isHeavy||isShield||e.name==='Proteção leve')&&prof){
        const trained=isHeavy||isShield?/protec\S* (?:leves? e )?pesad/.test(prof):/protec\S* lev/.test(prof)
        if(!trained&&!(isShield&&prof.includes('escudo')))untrained=true
      }
    }
    const skill=e.fields?.['Perícia vinculada']
    const rule=conditional.get(e.name)
    if(skill&&skill!=='Nenhuma'){
      if(!rule||e.activeEffect){
        const improved=mods(e,'aprimorado')||mods(e,'aprimorada')
        if(e.name==='Manual Operacional'){
          manualSkill=skills.indexOf(skill)
          if(improved)apply(skill,5)
        }else apply(skill,improved?5:2)
      }
    }else if(linkedGear.includes(e.name))notes.push(e.name+' · escolha a perícia em Editar')
    if(rule&&e.activeEffect){
      rule[1].forEach(name=>apply(name,rule[2]))
      notes.push(e.name+' · '+rule[0])
    }
    for(const suffix of adjustmentSuffixes){
      const key=e.fields?.['Ajuste'+suffix]
      if(!key||key==='Nenhum')continue
      const n=value(e.fields?.['Valor'+suffix])
      if(e.kind===0&&(key==='Ataque'||key==='Dano')){
        const local=weaponBonuses.get(e)??{Ataque:0,Dano:0}
        local[key]+=n
        weaponBonuses.set(e,local)
      }else if(skills.includes(key))apply(key,n)
      else adjustable.set(key,(adjustable.get(key)??0)+n)
    }
  }
  const mod=(key:string)=>adjustable.get(key)??0
  if(has('Amuleto Sagrado')){apply('Religião',2);apply('Vontade',2)}
  if(has('Pé de Morto'))apply('Furtividade',5)
  if(has('Medidor de Condição Vertebral'))apply('Fortitude',2)
  if(has('Cão Adestrado')){apply('Investigação',2);apply('Percepção',2)}
  if(has('Casaco de Lodo')){
    rd('Corte Impacto Morte Perfuração',5)
    notes.push('Vulnerável a Balístico e Energia')
  }
  if(has('Retalho Tenebroso'))notes.push('Vulnerável a Morte · −2d20 em interações sociais')
  if(has('Máscara das Pessoas nas Sombras'))rd('Conhecimento',10)
  if(has('Jaqueta de Veríssimo'))rd('Paranormal',15)
  if(has('Traje de Mergulho'))rd('Químico',5)
  if(has('Traje Espacial'))rd('Químico',20)
  if(has('Traje hazmat'))rd('Químico',10)
  if(has('Faixas da Vidência'))notes.push('Cego além do alcance médio')
  const {load,max,bag}=trail.inventory
  const over=load>max
  if(over)notes.push('Sobrecarga · −5 Defesa, −3 m')
  if(bag)notes.push('Carga máxima +2')
  if(untrained)notes.push('Sem proficiência · −2d20 em AGI e FOR')
  const attribute=(attr:number)=>active('Pérola de Sangue')&&[0,1,4].includes(attr)?5:0
  const digging=active('Pá')||active('Pé de cabra')
  const penalty=(heavy?5:0)+(over?5:0)
  const bonuses=skills.map((_,i)=>positive[i]+negative[i]+trail.bonuses[i]+trail.tests[i]+(manualSkill===i&&!a.skills[i].training?5:0)
    +attribute(a.skills[i].attr)-([0,6].includes(i)||i===10&&!modified('Sombria')?penalty:0))
  const dice=(attr:number,name='')=>(trail.dice[skills.indexOf(name)]??0)+(untrained&&attr<2?-2:0)
    +(name==='Furtividade'&&using('Silenciador')?2:0)
    -(has('Retalho Tenebroso')&&['Diplomacia','Enganação','Intimidação'].includes(name)?2:0)
    +(active('Espelho Refletor')&&name==='Percepção'?1:0)
    -(active('Óculos de Visão Noturna')&&['Fortitude','Reflexos','Vontade'].includes(name)?1:0)
  const attack=(name:string,damage:string,weapon:Entry|null|undefined=worn.find(e=>e.kind===0&&normalized(e.name.trim())===normalized(name.trim())))=>{
    const unarmed=/desarmad|^soco$|^chute$/i.test(name)
    const unsupported=weapon&&!weapon.activeEffect
    const local=weapon&&weaponBonuses.get(weapon)
    const burst=weapon&&automatic(weapon)&&enabled(weapon,'Rajada')
    const more=weapon?Number(!!mods(weapon,'Calibre Grosso'))+Number(!!burst)+Number(mods(weapon,'Empuxo')&&enabled(weapon,'Empuxo')):0
    return {
      dice:(unsupported&&weapon.name==='Pistola Pesada'?-1:0)-(burst&&!mods(weapon!,'Compensador')?1:0),
      bonus:mod('Ataque')+(local?.Ataque??0)+(unsupported&&weapon.name==='Metralhadora'?-5:weapon?.name==='Arcabuz dos Moretti'?2:0)
        +sadistic+(weapon&&(mods(weapon,'Certeira')||mods(weapon,'Alongada'))?2:0)
        +(weapon&&mods(weapon,'Energética')&&enabled(weapon,'Energética')?5:0),
      damageBonus:sadistic+mod('Dano')+(local?.Dano??0)+(unarmed&&has('Soqueira')?1:0)+(weapon&&mods(weapon,'cruel')?2:0),
      damage:unarmed&&has('Punhos Enraivecidos')?'1d8':more
        ?damage.replace(/^(\d*)d/i,(_,n)=>String(Number(n||1)+more)+'d'):damage
    }
  }
  const protectionBonus=trail.defense+armor+shield+mod('Defesa')+(active('Cão Adestrado')?2:0)
  const block=trail.block+(has('Braçadeira Reforçada')?2:0)+(active('Faca Tática')?20:0)+mod('Bloqueio')
  const dodge=(has('Bastão Policial')?1:0)+(active('Faixas da Vidência')?10:0)+mod('Esquiva')
  return {trail,defense:protectionBonus-(over?5:0),block,dodge,bonuses,manualSkill,dice,attack,attribute:(i:number)=>attribute(i)+(digging&&i===1?5:0),notes,resist,mod,has,active,
    speed:clamp((trail.final&&trail.element==='Energia'?12:a.speed)+mod('Deslocamento')-(over?3:0)),armor:worn.filter(e=>e.kind===2).map(e=>e.name)}
}


export function powerSkillBonus(a:Sheet,i:number){
  if(i===9&&powerRank(a.records,'Sangue de Ferro')===2)return 5
  if(i===18&&powerRank(a.records,'Visão do Oculto'))return 5
  if([7,12,13].includes(i)&&powerRank(a.records,'Sensitivo'))return 5
  return 0
}
export type Adjustments={max:number[],block:number,dodge:number,turn:number}
const clamp=(n:number)=>Math.max(0,Math.min(9999,n))
export function defense(a:Sheet,g=gearEffects(a)){
  return 10+g.defense+g.trail.stats[0]+a.equipment+a.extra+(powerRank(a.records,'Precognição')?2:0)
}
export function base(a:Sheet){
  const g=gearEffects(a)
  const {effort:pre,stats:[,,,,vig],pv:lifeBonus,pe:effortBonus}=g.trail
  const origin=a.origin.trim().toLocaleLowerCase('pt-BR')
  const student=origin==='universitário'
  const novice=a.level===0||baseRole(a.role)==='Mundano'
  const survivor=baseRole(a.role)==='Sobrevivente'&&!novice
  const n=novice?0:survivor?Math.min(a.level,5):a.level
  const [life,hpStep,sanity,sanStep,effort]=baseRole(a.role)==='Combatente'?[20,4,12,3,2]:
    baseRole(a.role)==='Especialista'?[16,3,16,4,3]:[12,2,20,5,4]
  // VIG e PRE entram com sinal a cada nível, ou uma vez para mundanos e sobreviventes.
  const multiplier=novice||survivor?1:n
  let pv=lifeBonus+(novice?8:survivor?8+2*(n-1):life+(n-1)*hpStep)+multiplier*vig
  let san=novice?8:survivor?8+2*(n-1):sanity+sanStep*(n-1)
  let pe=effortBonus+(novice?1:survivor?n+1:n*effort)+multiplier*pre
  const levels=survivor?0:n
  if(origin==='desgarrado')pv+=levels
  if(origin==='mergulhador')pv+=5
  if(origin==='vítima')san+=levels
  if(origin==='cultista arrependido')san-=novice||survivor?4:sanity/2
  if(powerRank(a.records,'Sangue de Ferro'))pv+=2*levels
  pe+=powerRank(a.records,'Potencial Aprimorado')*levels
  if(student)pe+=Math.max(1,Math.ceil(levels/2))
  const turn=clamp((survivor?1:n)+Number(student&&n>0)+g.mod('PE por turno'))
  const fort=a.skills[9],ref=a.skills[22]
  const block=fort.training||g.manualSkill===9?fort.training+fort.other+powerSkillBonus(a,9)+g.bonuses[9]-g.trail.tests[9]+g.block:g.mod('Bloqueio')+g.trail.block
  const dodge=ref.training||g.manualSkill===22?defense(a,g)+ref.training+ref.other+g.bonuses[22]-g.trail.tests[22]+g.dodge:g.mod('Esquiva')
  // Preserve a penalidade até somar os ajustes manuais da ficha.
  const rawMax=[pv+g.mod('PV'),san+g.mod('Sanidade'),pe+g.mod('PE')]
  return {rawMax,max:rawMax.map(clamp),block:clamp(block),dodge:clamp(dodge),turn,pd:determination(a)}
}

export function offsets(a:Sheet):Adjustments{
  const b=base(a)
  return {
    max:a.max.map((v,i)=>v===b.max[i]?0:v-b.rawMax[i]),
    block:a.block-b.block,dodge:a.dodge-b.dodge,turn:a.turn-b.turn
  }
}
export function autoValues(a:Sheet){
  const b=base(a)
  a.max=b.max
  a.current=[...b.max]
  a.block=b.block
  a.dodge=b.dodge
  a.turn=b.turn
  a.adjustments=offsets(a)
}
export function determination(a:Sheet){
  const pre=trailEffects(a).effort
  if(!a.level||baseRole(a.role)==='Mundano')return clamp(4+pre)
  if(baseRole(a.role)==='Sobrevivente')return clamp(4+pre+2*(Math.min(5,a.level)-1))
  const step=baseRole(a.role)==='Combatente'?3:baseRole(a.role)==='Especialista'?4:5
  return clamp(step*(a.level+1)+pre*a.level)
}
export function rulesFor(a:Sheet){
  const maxPD=determination(a)
  return a.records.rules??={separate:true,noSanity:false,pd:maxPD,maxPD,bonus:0,overflow:0}
}
export function syncLevel(a:Sheet){
  if(a.records.rules?.separate===false)a.level=a.nex>=99?20:Math.floor(a.nex/5)
}
export function prepare(a:Sheet){
  if(a.adjustments)return
  // Legacy sheets store the final numbers only. Keep their custom values.
  const mods=offsets(a)
  // The initial demo records predate the progression rules. Ignore their
  // placeholder totals only when their original progression inputs still match.
  const sample=examples.find(s=>s.name===a.name&&s.role===a.role&&s.level===a.level&&
    s.origin===a.origin&&s.stats.every((v,i)=>v===a.stats[i]))
  if(sample)sample.max.forEach((v,i)=>{if(v===a.max[i])mods.max[i]=0})
  if(!a.block)mods.block=0
  if(!a.dodge)mods.dodge=0
  // Older examples had a placeholder of 1 PE even at higher levels.
  if(sample&&a.turn===1)mods.turn=0
  a.adjustments=mods
}
export function recalculate(a:Sheet,reset=false,previous?:ReturnType<typeof base>){
  const r=a.records?.rules
  const b=base(a)
  if(r&&previous?.pd!==b.pd){
    const spent=r.maxPD-r.pd+r.overflow
    if(reset)r.bonus=0
    r.maxPD=clamp(b.pd+r.bonus)
    r.pd=clamp(r.maxPD-spent)
    r.overflow=clamp(spent-r.maxPD)
  }
  const mods=reset?{max:[0,0,0],turn:0,block:0,dodge:0}:a.adjustments
  if(!mods)throw Error('Inicialize a progressão antes de recalcular.')
  a.adjustments=mods
  const max=b.rawMax.map((v,i)=>previous?.rawMax[i]===v?a.max[i]:clamp(v+mods.max[i]))
  const spent=a.max.map((v,i)=>v-a.current[i]+(a.overflow?.[i]??0))
  a.current=max.map((v,i)=>clamp(v-spent[i]))
  a.overflow=max.map((v,i)=>clamp(spent[i]-v))
  a.max=max
  if(previous?.block!==b.block)a.block=clamp(b.block+mods.block)
  const dodge=a.path==='Tropa de Choque'?base(a).dodge:b.dodge
  if(previous?.dodge!==dodge)a.dodge=clamp(dodge+mods.dodge)
  if(previous?.turn!==b.turn)a.turn=clamp(b.turn+mods.turn)
}
export function manual(a:Sheet,key:string){
  if((key.startsWith('current.')||key.startsWith('max.'))&&a.overflow)
    a.overflow[Number(key.split('.')[1])]=0
  const mods=a.adjustments!
  const delta=offsets(a)
  if(key==='block'||key==='dodge'||key==='turn')mods[key]=delta[key]
  if(key.startsWith('max.')){
    const i=Number(key.split('.')[1])
    mods.max[i]=delta.max[i]
  }
}
