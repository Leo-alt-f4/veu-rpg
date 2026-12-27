import type {Entry} from '../agents/records.ts'

type Mod={name:string,help:string,element:string,scope:string,key?:string,source?:string}
export const scopes=new Map(Object.entries({
  arma:'Armas',fogo:'Armas de fogo',comum:'Armas que não são de fogo',corpo:'Armas corpo a corpo',
  balas:'Balas curtas e longas',proteção:'Proteções',pesada:'Proteções pesadas',leve:'Proteções leves',
  leveOuArma:'Armas e proteções leves',acessório:'Acessórios'
}))
export const bookMods:Mod[]=[]
export const modifications:Mod[]=[]
function group(scope:string,element:string,rows:string){
  for(const line of rows.split('\n')){
    const [name,help]=line.split('|')
    modifications.push({name,help,element,scope})
  }
}
group('fogo','',`Alongada|+2 no ataque.
Calibre Grosso|+1 dado de dano da arma. Exige munição de calibre grosso.
Compensador|Anula a perda de 1d20 em rajadas. Exige arma automática.
Ferrolho Automático|Permite disparar rajadas.
Mira Laser|+2 na margem de ameaça.
Mira Telescópica|Aumenta o alcance em uma categoria e permite Ataque Furtivo em qualquer distância.
Silenciador|Reduz em 2d20 a penalidade de Furtividade ao se esconder após atirar no mesmo turno.
Visão de Calor|Ignora camuflagem ao disparar.`)
group('comum','',`Certeira|+2 no ataque.
Cruel|+2 no dano.
Perigosa|+2 na margem de ameaça.`)
group('arma','',`Tática|Saque como ação livre.`)
group('leveOuArma','','Discreta|−1 espaço. +5 em Crime para ocultar este item, mesmo sem treino.')
group('balas','',`Dum Dum|+1 no multiplicador de crítico.
Explosiva|+2d6 de dano adicional.`)
group('pesada','',`Antibombas|+5 nas resistências contra efeitos de área.
Blindada|RD física 5 e +1 espaço.`)
group('proteção','','Reforçada|+2 na Defesa e +1 espaço. Incompatível com Discreta.')
group('acessório','',`Aprimorado|Aumenta para +5 o bônus da perícia principal.
Discreto|−1 espaço e +5 em Crime para ocultar este acessório, mesmo sem treino.
Função Adicional|+2 em outra perícia, com aprovação do mestre.
Aprimorado (função adicional)|Aumenta para +5 o bônus da segunda perícia.
Instrumental|Também funciona como kit da perícia escolhida.`)
group('arma','Conhecimento',`Antielemento|Por 2 PE, +4d8 contra uma criatura do elemento escolhido.
Ritualística|Armazene um ritual de alvo ou área pagando seu custo. Libere ao acertar como ação livre, centrado no alvo. Guarda um por vez.
Senciente|Movimento e 2 PE para flutuar. Ataca 1 vez por rodada com os mesmos valores, no mínimo em alcance curto. Mantenha por 1 PE por turno ou a arma cai. Movimento para apanhar, ação livre para soltar.`)
group('corpo','Energia','Empuxo|Arremesso curto ou uma categoria além do alcance normal, +1 dado de dano ao arremessar. A arma retorna no turno, pegue com reação.')
group('arma','Energia',`Energética|Por 2 PE, +5 no ataque. Todo dano vira Energia e ignora RD.
Vibrante|Concede Ataque Extra ou reduz seu custo em 1 PE se já possuir o poder.`)
group('arma','Morte',`Consumidora|O alvo atingido fica lento até o fim da cena. Por 2 PE, também fica imóvel por uma rodada.
Erosiva|+1d8 de Morte. Por 2 PE, o alvo sofre 2d4 de Morte no início de cada um dos próximos dois turnos.
Repulsora|+2 na Defesa. Ao bloquear, gaste 2 PE para receber mais +5 na Defesa.`)
group('arma','Sangue',`Lancinante|+1d8 de Sangue, multiplicado no crítico.
Predadora|Dobra a margem antes dos demais bônus, aumenta o alcance à distância e ignora camuflagem e cobertura parcial.
Sanguinária|Cada acerto causa sangramento cumulativo de 1d6 por rodada. Crítico deixa o alvo fraco e concede 2d10 PV temporários.`)
group('proteção','Conhecimento',`Abascanta|+5 nas resistências contra rituais. Uma vez por cena, reação e PE iguais ao custo refletem o ritual preservando a DT. Você decide os efeitos.
Profética|RD Conhecimento 10. Por 2 PE, repita uma vez um teste de resistência.
Sombria|+5 em Furtividade e ignora a penalidade de carga nessa perícia. Movimento e 1 PE para disfarçar como roupa comum.`)
group('proteção','Energia',`Cinética|+2 na Defesa e RD 2, ou RD 5 se pesada.
Lépida|+10 em Atletismo e +3 m. Por 2 PE, até o fim do turno ignore terreno difícil, escale na velocidade terrestre e ignore quedas de até 9 m.
Voltaica|RD Energia 10. Movimento e 2 PE ativam até o fim da cena. Ao final dos seus turnos, cause 2d6 de Energia aos adjacentes.`)
group('proteção','Morte',`Letárgica|+2 na Defesa. Chance de ignorar dano extra crítico ou furtivo de 25%, ou 50% se pesada.
Repulsiva|RD Morte 10. Movimento e 2 PE ativam até o fim da cena. Quem atacar você em corpo a corpo sofre 2d8 de Morte.`)
group('proteção','Sangue',`Regenerativa|RD Sangue 10. Movimento e 1 PE para recuperar 1d12 PV.
Sádica|+1 em ataque e dano por 10 de dano sofrido desde o fim do turno anterior.`)
group('acessório','Conhecimento',`Carisma|+1 em Presença, sem aumentar PE.
Conjuração|Conjure o ritual de 1º círculo escolhido enquanto empunha o item. Se já o conhece, custa 1 PE a menos.
Escudo Mental|RD mental 10.
Reflexão|Uma vez por rodada, reflita um ritual que o tenha como alvo pagando o mesmo custo em PE. A DT é mantida e você faz as escolhas.
Sagacidade|+1 em Intelecto, sem conceder perícias.`)
group('acessório','Energia',`Defesa|+5 na Defesa.
Destreza|+1 em Agilidade.
Potência|+1 na DT de habilidades, poderes e rituais.`)
group('acessório','Morte','Esforço Adicional|+5 PE após um dia de uso.')
group('acessório','Sangue',`Disposição|+1 em Vigor.
Pujança|+1 em Força.
Vitalidade|+15 PV após um dia de uso.`)
group('acessório','Varia','Proteção Elemental|RD 10 contra o elemento escolhido. O acessório conta como item desse elemento.')

export const norm=(s:string)=>s.trim().normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase()
export const hasMod=(e:Entry,name:string)=>!!e.extras?.some(s=>norm(s)===norm(name))
export const enabled=(e:Entry,key:string)=>!!e.modes?.includes(key)
export const automatic=(e:Entry)=>hasMod(e,'Ferrolho Automático')||e.fields?.Disparo==='Automático'||['Fuzil de Assalto','Metralhadora','Submetralhadora'].includes(e.name)
export const armorType=(e:Entry)=>e.fields?.Proteção||(e.name==='Escudo'?'Escudo':norm(e.name).includes('pesada')?'Pesada':'Leve')
export const weaponType=(e:Entry)=>e.fields?.Tipo||e.description.split(' - ')[1]||'Corpo a Corpo'
export const ammoType=(e:Entry)=>e.fields?.Munição||e.description.match(/Munição: ([^·\n]+)/)?.[1]?.trim()||''
export function ammoFor(weapon:Entry,items:Entry[]){
  const type=norm(ammoType(weapon))
  if(!type||type==='nenhuma')return
  const compatible=items.filter(e=>e.kind===1&&e.equipped&&norm(ammoType(e)||e.name)===type&&
    hasMod(weapon,'Calibre Grosso')===(e.fields?.Calibre==='Grosso'))
  return compatible[0]
}
export function weaponRange(e:Entry){
  const ranges=['Curto','Médio','Longo','Extremo']
  const start=e.fields?.Alcance||e.description.match(/Alcance: ([^·\n]+)/)?.[1]?.trim()||'-'
  const throwing=hasMod(e,'Empuxo')&&enabled(e,'Empuxo')
  const i=ranges.indexOf(start)
  if(!throwing&&i<0)return start
  const step=Number(throwing)+Number(hasMod(e,'Mira Telescópica'))+Number(hasMod(e,'Predadora'))
  return ranges[Math.min(3,i+step)]
}
export function eligible(e:Entry,m:Mod){
  const fire=weaponType(e)==='Arma de Fogo'
  switch(m.scope){
    case 'arma':return e.kind===0
    case 'fogo':return e.kind===0&&fire
    case 'comum':return e.kind===0&&!fire
    case 'corpo':return e.kind===0&&weaponType(e)==='Corpo a Corpo'
    case 'balas':return e.kind===1&&/^balas (curtas|longas)$/.test(norm(ammoType(e)||e.name))
    case 'pesada':return e.kind===2&&armorType(e)==='Pesada'
    case 'leve':return e.kind===2&&armorType(e)==='Leve'
    case 'leveOuArma':return e.kind===0||e.kind===2&&armorType(e)==='Leve'
    case 'proteção':return e.kind===2
    case 'acessório':return e.kind===3&&(!e.fields?.Tag||e.fields.Tag==='Acessórios')
  }
  return false
}
const byName=new Map(modifications.map(m=>[norm(m.name),m]))
export const lookupMod=(name:string)=>byName.get(norm(name))??bookMods.find(m=>m.key?.split(' ')[0]===name.split(' ')[0])
export const modTitle=(key:string)=>lookupMod(key)?.name??key.replace(/^@[^ ]+ /,'')
export function itemCategory(e:Entry){
  const known=(e.extras??[]).map(lookupMod).filter(Boolean)
  return e.category+known.length+Number(known.some(m=>m?.element))
}
export function spaces(e:Entry){
  return Math.max(0,e.spaces+Number(hasMod(e,'Reforçada'))+Number(hasMod(e,'Blindada'))-Number(hasMod(e,'Discreta')||hasMod(e,'Discreto')))
}
export function modesFor(e:Entry){
  const list:[string,string][]=[]
  const add=(key:string,label:string)=>{if(hasMod(e,key))list.push([key,label])}
  if(e.kind===0&&automatic(e))list.push(['Rajada','Rajada · +1 dado de dano'+(hasMod(e,'Compensador')?'':' e −1d20')])
  add('Empuxo','Arremessar com Empuxo')
  add('Antielemento','Alvo de '+(e.fields?.Antielemento||'elemento escolhido')+' · 2 PE')
  add('Energética','Ataque energético · 2 PE')
  add('Repulsora','Bloqueio reforçado · 2 PE')
  add('Antibombas','Resistir a efeito de área')
  add('Abascanta','Resistir a ritual')
  add('Silenciador','Esconder após disparar · recuperar 2d20')
  if(hasMod(e,'Discreta')||hasMod(e,'Discreto'))list.push(['Ocultar','Ocultar este item · Crime +5'])
  if(hasMod(e,'Vitalidade')||hasMod(e,'Esforço Adicional'))list.push(['Dia','Um dia de uso completo'])
  return list
}
