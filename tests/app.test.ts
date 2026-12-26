import test from 'node:test'
import {bookTest} from './fixtures.ts'
import assert from 'node:assert/strict'
import {once} from 'node:events'
import {join} from 'node:path'
import {tmpdir} from 'node:os'
import {unlinkSync} from 'node:fs'
import {randomUUID} from 'node:crypto'
import {app} from '../backend/server.ts'
import {change,emptyState} from '../frontend/services/web-state.ts'
import {examples,valid} from '../shared/agents/model.ts'
import {addTemplate,collectTemplates,linkTemplates,updateTemplate} from '../shared/agents/templates.ts'

test('web sincroniza personalizados sem duplicar e rejeita versões antigas',()=>{
  const state=emptyState()
  const agent=structuredClone(examples[0])
  agent.records.lists[0].push(entry('Vínculo'))
  const lists=records().lists
  collectTemplates(lists,[agent])
  change(state,'library','PUT',{revision:1,lists})
  change(state,'agents','POST',[structuredClone(agent),structuredClone(agent)])
  const edited=structuredClone(lists)
  edited[0][0].description='Nova descrição'
  change(state,'library','PUT',{revision:2,lists:edited})
  for(const row of state.agents){
    assert.equal(row.records.lists[0].length,1)
    assert.equal(row.records.lists[0][0].description,'Nova descrição')
    assert.equal(row.version,2)
  }
  assert.throws(()=>change(state,'library','PUT',{revision:2,lists}))
  assert.throws(()=>change(state,'agents/1','DELETE',{version:1}))
  change(state,'agents/1','DELETE',{version:2})
  assert.equal(state.agents.length,1)
})

test('editar cópias antigas atualiza o mesmo modelo mesmo após renomear',()=>{
  const lists=records().lists
  const a=structuredClone(examples[0])
  a.records.lists=['Minha habilidade','Meu ritual','Meu item'].map(name=>[entry(name)])
  const b=structuredClone(a)
  collectTemplates(lists,[a,b])
  linkTemplates(lists,[a,b])
  for(const page of [0,1,2]){
    const first=a.records.lists[page][0],other=b.records.lists[page][0]
    const id=lists[page][0].templateId
    assert.ok(id)
    assert.equal(first.templateId,id)
    const edited={...first,name:'Renomeado',equipped:true,activeEffect:true}
    assert.ok(updateTemplate(lists,page,first,edited))
    assert.equal(lists[page][0].name,'Renomeado')
    assert.notEqual(other.name,edited.name)
    assert.ok(updateTemplate(lists,page,other,{...other,name:'Nova versão'}))
    assert.equal(lists[page][0].templateId,id)
    assert.equal(lists[page][0].equipped,false)
    assert.equal(lists[page][0].activeEffect,undefined)
    assert.equal(lists[page].length,1)
    lists[page].pop()
    assert.equal(updateTemplate(lists,page,first,edited),false)
    assert.equal(lists[page].length,0)
  }
})

test('recupera criações antigas sem importar livros, duplicar modelos ou mudar fichas',()=>{
  const lists=records().lists
  const a=structuredClone(examples[0])
  const b=structuredClone(examples[1])
  const skill={...entry('Técnica pessoal'),description:'Minha habilidade'}
  const ritual={...entry('Sombra local'),fields:{Elemento:'Morte',Alcance:'Curto'}}
  const item={...entry('Espada especial',0),equipped:true,activeEffect:true,rolls:['1d6','','']}
  lists[0].push(skill)
  a.records.lists=[[skill,entry('Ataque especial'),entry('Outra técnica')],[ritual],[item]]
  b.records.lists=[[],[{...ritual,name:' sombra LOCAL ',fields:{Alcance:'Curto',Elemento:'Morte'}}],
    [{...item,equipped:false,quantity:3},{...item,rolls:['2d8','','']}]]
  const original=structuredClone([a,b])
  assert.equal(collectTemplates(lists,[a,b]),4)
  assert.deepEqual(lists.map(l=>l.length),[2,1,2])
  assert.ok(lists[2].every(e=>!e.equipped&&!e.activeEffect))
  assert.equal(collectTemplates(lists,[a,b]),0)
  assert.deepEqual([a,b],original)
  a.records.lists=catalogs.map((list,i)=>list.map(e=>({...e,description:recordDescription(e,i)})))
  assert.equal(collectTemplates(lists,[a]),0)
})

test('criações da ficha geram modelos independentes, sem repetir cópias idênticas',()=>{
  const library=records()
  for(const [page,name] of ['Técnica','Ritual','Arma'].entries()){
    const item={...entry(name,page===2?0:3),equipped:true,activeEffect:true,fields:{Elemento:'Morte'}}
    item.rolls[0]='2d6'
    assert.equal(addTemplate(library.lists,page,item),true)
    assert.equal(addTemplate(library.lists,page,structuredClone(item)),false)
    const model=library.lists[page][0]
    assert.equal(model.equipped,false)
    assert.equal(model.activeEffect,undefined)
    assert.equal(item.equipped,true)
    item.fields.Elemento='Sangue'
    item.rolls[0]='3d8'
    assert.equal(model.fields?.Elemento,'Morte')
    assert.equal(model.rolls[0],'2d6')
    assert.equal(addTemplate(library.lists,page,item),true)
    assert.equal(library.lists[page].length,2)
  }
  assert.ok(validRecords(library))
})
import {testRoll,criticalRange,damageRoll,rollSum} from '../shared/rules/progression.ts'

test('crítico usa o d20 escolhido, ignora o bônus de ataque e multiplica apenas os dados da arma',()=>{
  const {margin,multiplier}=criticalRange('19/×3')
  const normal=testRoll(2,8,()=>.85)
  assert.equal(normal.total,26)
  assert.equal(normal.natural>=margin,false)
  const critical=testRoll(2,-5,()=>.91)
  assert.equal(critical.natural>=margin,true)
  assert.equal(critical.total,14)
  assert.equal(damageRoll('2d6+3',['1d4','1d8-2'],4,multiplier,()=>0).total,13)
  assert.equal(damageRoll('2d6+3',['1d4','1d8-2'],4,1,()=>0).total,9)
  assert.deepEqual(criticalRange('x4'),{margin:20,multiplier:4})
  assert.deepEqual(criticalRange('18'),{margin:18,multiplier:2})
  const rolls=[.99,.1,.5]
  assert.equal(testRoll(-1,0,()=>rolls.shift()!).natural,3)
})

test('dados combinam tipos, aceitam modificadores e recusam fórmulas inválidas',()=>{
  assert.equal(rollSum('2d6 + d4 - 3',1,()=>.99).total,13)
  assert.equal(rollSum('1d20-1d6+2',1,()=>.99).total,16)
  for(const invalid of ['d0','2d','1d20++3','2d6-','1001d8','1d20;',''])assert.throws(()=>rollSum(invalid))
})
import {powerElements,powerStatus,addAbility,powerRank,entry,records,totals,ritualDT,validRecords} from '../shared/agents/records.ts'
import {abilityDescription,catalogs,groups,paths,matches,protection,recordDescription,ritualSymbol,fromHorror} from '../shared/books/catalog.ts'

bookTest('Sobrevivendo ao Horror mantém origens, trilhas, poderes e rituais separados',()=>{
  const powers=catalogs[0].filter(fromHorror)
  const count=(group:number,sub=0)=>powers.filter(e=>matches(e,0,group,sub)).length
  assert.equal(origins.filter(o=>o.book===1&&o.story).length,20)
  assert.equal(count(3,2),20)
  assert.equal(count(4),8)
  assert.equal(count(6),34)
  assert.deepEqual([0,1,2].map(g=>count(g)),[11,11,9])
  for(const g of [0,1,2,5]){
    for(let i=paths[g].length-3;i<paths[g].length;i++)assert.equal(count(g,i),g===5?2:4)
  }
  const therapy=powers.filter(e=>e.name==='Terapia').map(abilityDescription)
  assert.equal(therapy.length,2)
  assert.notEqual(therapy[0].split('\n\n')[1],therapy[1].split('\n\n')[1])
  const rituals=catalogs[1].filter(fromHorror)
  assert.equal(new Set(rituals.map(e=>ritualSymbol(e.name))).size,16)
  for(const e of rituals){
    const [element,circle]=e.description.split(' · ')
    assert.ok(matches(e,1,groups[1].indexOf(element),Number(circle[0])))
    assert.match(recordDescription(e,1),/Execução: .+\nAlcance: .+[\s\S]+Duração: /)
  }
})

bookTest('detalhes de consulta preservam dados personalizados',()=>{
  const item=(name:string)=>catalogs[2].find(e=>e.name===name)!
  assert.equal(protection(item('Escudo')),'+2')
  assert.match(recordDescription(item('Gadanho'),2),/ferramenta agrícola/)
  assert.match(recordDescription(item('Faixas da Vidência'),2),/^MORTE\n\n/)
  assert.equal(recordDescription({...item('Escudo'),description:'Meu escudo'},2),'Meu escudo')
  const rituals=catalogs[1].filter(e=>!e.description.startsWith('Personalizado'))
  for(const e of rituals){
    assert.match(recordDescription(e,1),/Execução:/,e.name)
    assert.ok(Number.isInteger(ritualSymbol(e.name)),e.name)
  }
  const hate=recordDescription(rituals.find(e=>e.name==='Ódio Incontrolável')!,1)
  assert.match(hate,/SANGUE 1[\s\S]*Discente \(\+2 PE\)[\s\S]*Verdadeiro \(\+5 PE\)/)
})

bookTest('filtros dos três modais de adição',()=>{
  const names=(page:number,group:number,sub=0)=>catalogs[page].filter(e=>matches(e,page,group,sub)).map(e=>e.name)
  groups.forEach((options,page)=>options.forEach((label,group)=>{
    assert.ok(names(page,group).length,label)
  }))
  paths.forEach((options,group)=>options.forEach((label,sub)=>{
    assert.ok(names(0,group,sub).length,label)
  }))
  assert.ok(names(0,0,1).includes('A Favorita'))
  assert.ok(!names(0,0).includes('A Favorita'))
  assert.ok(names(1,2,4).includes('Alterar Destino'))
  assert.ok(!names(1,2,3).includes('Alterar Destino'))
  assert.deepEqual(names(2,0,1).slice(0,5),['Acha','Arco','Arco Composto','Balestra','Bastão'])
  assert.ok(names(2,1).includes('Flechas'))
})
import {autosave} from '../frontend/services/autosave.ts'
import {combatAttacks,gearEffects,powerSkillBonus,base,prepare,manual,recalculate,defense,rulesFor} from '../shared/rules/progression.ts'

bookTest('combate acompanha armas iguais sem modificar ataques manuais ou duplicar no backup',()=>{
  const a=initial([1,3,2,2,1],0,0)
  a.attacks=[{name:'Espada',damage:'3d6',critical:'18/x3'}]
  const sword={...structuredClone(catalogs[2].find(e=>e.name==='Espada')!),equipped:true}
  a.records.lists[2]=[sword,{...sword,extras:['Perigosa','Cruel'],fields:{Ajuste:'Ataque',Valor:'-2'}}]
  const saved=JSON.parse(JSON.stringify(a))
  assert.equal(saved.attacks.length,1)
  const attacks=combatAttacks(saved)
  assert.deepEqual(attacks.map(t=>t.critical),['18/x3','19/x2','17/x2'])
  assert.equal(attacks[1].secondary,'1d10')
  assert.equal(attacks[1].fields?.['Perícia'],'Luta')
  assert.deepEqual(attacks.map(t=>gearEffects(saved).attack(t.name,t.damage,t.weapon??null).damageBonus),[0,0,2])
  assert.deepEqual(attacks.map(t=>gearEffects(saved).attack(t.name,t.damage,t.weapon??null).bonus),[0,0,-2])
  saved.records.lists[2][0].equipped=false
  assert.equal(combatAttacks(saved)[1].critical,'17/x2')
  saved.records.lists[2].pop()
  assert.deepEqual(combatAttacks(saved),a.attacks)
})

test('afinidade verdadeira usa uma aquisição, respeita o elemento e preserva compras',()=>{
  const a=initial([1,3,2,2,1],0,0)
  const name='Sangue de Ferro'
  a.records.affinity='Sangue'
  addAbility(a.records,entry(name))
  rulesFor(a).trueAffinity=true
  const saved=JSON.parse(JSON.stringify(a))
  assert.equal(powerRank(saved.records,name),2)
  assert.equal(powerSkillBonus(saved,9),5)
  assert.equal(powerStatus(saved.records,name).canUpgrade,false)
  saved.records.affinity='Morte'
  assert.equal(powerRank(saved.records,name),1)
  saved.records.affinity='Sangue'
  rulesFor(saved).trueAffinity=false
  assert.equal(powerRank(saved.records,name),1)
  assert.equal(addAbility(saved.records,entry(name)),'')
  rulesFor(saved).trueAffinity=true
  rulesFor(saved).trueAffinity=false
  assert.equal(powerRank(saved.records,name),2)
})

test('Vigor e Presença negativos reduzem os recursos sem alterar Sanidade',()=>{
  for(const [role,expected] of [[0,[22,18,3]],[1,[16,24,6]],[2,[10,30,9]],[3,[6,8,0]],[4,[10,12,3]]] as const){
    const a=initial([3,3,3,-1,1],0,role)
    a.name='Teste'
    a.level=3
    a.stats[4]=-2
    recalculate(a)
    assert.deepEqual(a.max,expected)
    assert.deepEqual(a.current,expected)
    assert.ok(valid(a))
  }
})

test('penalidades preservam os gastos, ajustes manuais e recursos independentes',()=>{
  const a=initial([2,2,3,1,1],0,0)
  a.name='Teste'
  a.level=4
  recalculate(a)
  const rules=rulesFor(a)
  a.max[2]+=6
  manual(a,'max.2')
  a.current=[30,17,15]
  const change=(i:number,value:number)=>{
    const previous=base(a)
    a.stats[i]=value
    recalculate(a,false,previous)
    assert.ok(valid(a))
  }
  change(3,-3)
  assert.deepEqual(a.max,[36,21,2])
  assert.deepEqual(a.current,[30,17,0])
  assert.equal(rules.maxPD,3)
  change(4,-20)
  assert.deepEqual(a.current,[0,17,0])
  change(3,1)
  change(4,1)
  assert.deepEqual(a.current,[30,17,15])
  const old=structuredClone(examples[2])
  prepare(old)
  const previous=base(old)
  old.stats[4]=-1
  recalculate(old,false,previous)
  assert.deepEqual(old.max,[25,32,24])
})

test('nível 0 a 20, NEX independente e progressão das três classes',()=>{
  for(const [role,expected] of [[0,[21+19*5,69,60]],[1,[17+19*4,92,80]],[2,[13+19*3,115,100]]] as const){
    const a=initial([2,2,3,1,1],0,role)
    a.name='Teste'
    a.nex=89
    for(let i=0;i<=20;i++){
      a.level=i
      recalculate(a)
      assert.equal(a.turn,i)
      assert.equal(a.nex,89)
      assert.ok(valid(a))
      assert.equal(defense(a),12)
      if(i===0)assert.deepEqual(a.max,[9,8,2])
    }
    assert.deepEqual(a.max,expected)
    assert.deepEqual(a.current,expected)
    a.level=21
    assert.equal(valid(a),false)
    a.level=-1
    assert.equal(valid(a),false)
  }
})
test('gastos e ajustes antigos sobrevivem à redução temporária do nível',()=>{
  const a=structuredClone(examples[2])
  prepare(a)
  a.level=20
  recalculate(a)
  assert.deepEqual(a.max,[93,92,100])
  a.current=[2,3,4]
  a.level=0
  recalculate(a)
  assert.deepEqual(a.current,[0,0,0])
  a.level=20
  recalculate(a)
  assert.deepEqual(a.current,[2,3,4])
  a.max[0]+=10
  manual(a,'max.0')
  a.level=19
  recalculate(a)
  assert.equal(a.max[0],99)
})
test('origens, estágios e defesas dependem das entradas corretas',()=>{
  const a=initial([2,2,3,1,1],origins.findIndex(o=>o.name==='Lutador'),0,['Pontaria','Fortitude'])
  assert.equal(a.block,5)
  assert.equal(a.dodge,17)
  a.stats[0]++
  a.equipment=4
  a.skills[22].other=2
  assert.equal(base(a).dodge,24)
  a.level=3
  a.origin='Universitário'
  assert.equal(base(a).turn,4)
  assert.deepEqual(base(a).max,[31,18,11])
  a.role='Sobrevivente'
  a.origin='Lutador'
  assert.deepEqual(base(a).max,[13,12,5])
  assert.equal(base(a).turn,1)
})
test('autosave serializa alterações simultâneas e sinaliza erro de escrita',async()=>{
  let release!:()=>void
  const wait=new Promise<void>(resolve=>release=resolve)
  const written:number[]=[]
  let value=1,pending=false,fail=false
  const queue=autosave(async()=>{
    if(fail)throw Error('Falha')
    written.push(value)
    await wait
  },(_,dirty)=>pending=dirty)
  queue.change()
  const done=queue.flush()
  value=2
  queue.change()
  value=3
  queue.change()
  assert.deepEqual(written,[1])
  release()
  assert.ok(await done)
  assert.deepEqual(written,[1,3])
  assert.equal(pending,false)
  fail=true
  queue.change()
  assert.equal(await queue.flush(),false)
  assert.ok(pending)
  fail=false
  assert.ok(await queue.flush())
  assert.equal(pending,false)
  queue.stop()
})

test('catálogos e fichas anteriores à atualização',()=>{
  const previous=structuredClone(examples[0])
  const {registered,records:old,...legacy}=previous
  assert.ok(valid(legacy as typeof previous))
  const data=records()
  data.lists=structuredClone(catalogs)
  assert.ok(validRecords(data))
  data.lists[2][0].category=5
  assert.ok(!validRecords(data))
})
bookTest('inventário dos dois livros conserva dados e separa origens',()=>{
  const items=catalogs[2]
  const find=(name:string)=>items.find(e=>e.name===name)!
  assert.equal(new Set(items.map(e=>e.name)).size,items.length)
  for(const [book,counts] of [[1,[35,6,3,34,28]],[2,[11,0,0,45,19]]] as const){
    counts.forEach((count,i)=>{
      const rows=items.filter(e=>matches(e,2,i,book))
      assert.equal(rows.length,count)
      for(const e of rows){
        assert.ok(recordDescription(e,2).length>35,e.name)
        if(i===0)assert.ok(e.critical&&e.rolls[0],e.name)
        if(i===4)assert.ok(e.fields?.Elemento,e.name)
      }
    })
  }
  assert.equal(find('Pistola Pesada').rolls[0],'2d8')
  assert.equal(find('Jaqueta de Veríssimo').category,4)
  assert.equal(find('Isqueiro').spaces,0.5)
  assert.equal(find('Mochila Militar').spaces,0)
  assert.equal(find('Cão Adestrado').spaces,0)
  assert.equal(find('Injeção de Lodo').fields?.Elemento,'Morte')
})
test('prestígio, carga, quantidade, DT e ajustes manuais',()=>{
  const data=records()
  data.lists[2]=[{...entry('Lanterna'),quantity:3,category:1,spaces:1.5},entry('Corda')]
  assert.deepEqual(totals(data,0,'').count,[3,0,0,0])
  assert.equal(totals(data,0,'').max,2)
  assert.equal(totals(data,5,'').load,5.5)
  assert.equal(totals(data,5,'').max,25)
  data.prestige=100
  assert.deepEqual(totals(data,1,'').grade.limits,[3,3,2,1])
  assert.equal(totals(data,1,'Recruta').grade.credit,'Baixo')
  assert.equal(ritualDT(data,1,3),14)
  data.dt=20
  assert.equal(ritualDT(data,1,3),20)
})
import {initial,origins,roles,remaining,describe,splitDescription} from '../shared/agents/creation.ts'

bookTest('46 origens e cinco classes geram fichas válidas',()=>{
  assert.equal(origins.length,46)
  for(const [i,o] of origins.entries()){
    for(const r of roles.keys()){
      const a=initial([2,3,1,1,2],i,r)
      a.name='Agente'
      assert.ok(valid(a),o.name)
      assert.equal(a.skills.filter(s=>s.training===5).length,new Set([...o.trained,...(r===2?['Ocultismo','Vontade']:[])]).size)
    }
  }
})
test('criação distribui nove pontos e preserva as quatro partes da descrição',()=>{
  assert.equal(remaining([1,1,1,1,1]),4)
  assert.throws(()=>initial([4,1,2,1,1],0,0))
  assert.throws(()=>initial([1,1,1,1,1],0,0))
  const a=initial([2,3,1,1,2],origins.findIndex(o=>o.name==='Lutador'),0,['Fortitude','Pontaria'])
  assert.deepEqual(a.max,[22,12,3])
  assert.equal(a.skills.filter(s=>s.training).length,4)
  const parts=['A','B','Uma linha\nOutra linha','']
  assert.deepEqual(splitDescription(describe(parts)),parts)
  assert.equal(splitDescription('Texto anterior'),null)
})

test('validação de recursos, atributos e perícias',()=>{
  const a=structuredClone(examples[0])
  a.stats[0]=-2
  assert.ok(valid(a))
  assert.ok(!valid({...a,current:[999,0,0]}))
  assert.ok(!valid({...a,skills:[]}))
  assert.ok(!valid({...a,name:' '}))
})
test('login, migração, isolamento e edição compartilhada dos três tipos',async()=>{
  const server=app(':memory:',true)
  server.listen(0,'127.0.0.1')
  await once(server,'listening')
  const address=server.address()
  if(!address||typeof address==='string')throw Error()
  const url='http://127.0.0.1:'+address.port+'/api/'
  const call=(path:string,headers:Record<string,string>={},body?:unknown,method=body?'POST':'GET')=>
    fetch(url+path,{headers:{'Content-Type':'application/json',...headers},method,body:JSON.stringify(body)})
  const credentials={name:'Dora',password:randomUUID()}
  const login=async (data:object,route='register')=>{
    const res=await call(route,{},data)
    assert.equal(res.status,200)
    const user=await res.json()
    return {cookie:res.headers.get('set-cookie')!.split(';')[0],'x-veu-user':String(user.id)}
  }
  try{
    assert.equal((await call('agents')).status,401)
    const library=records().lists
    for(let i=0;i<3;i++)addTemplate(library,i,entry('Personalizado '+i))
    const one=await login({...credentials,first:true,library})
    const initial=await (await call('agents',one)).json()
    assert.equal(initial.length,3)
    for(const [i,a] of initial.slice(0,2).entries()){
      a.records.lists=structuredClone(library)
      Object.assign(a.records.lists[2][0],{equipped:i===0,quantity:i+2})
      assert.equal((await call('agents/'+a.id,one,a,'PUT')).status,200)
    }
    const two=await login({name:'Lia',password:randomUUID()})
    assert.deepEqual(await (await call('agents',two)).json(),[])
    assert.equal((await call('agents/'+initial[0].id,two,{version:2},'DELETE')).status,409)
    assert.equal((await call('agents',{...one,'x-veu-user':two['x-veu-user']})).status,401)
    for(const list of library)list[0].name+=' atualizado'
    library[2][0].fields={Ajuste:'PV',Valor:'5'}
    const payload={revision:1,lists:library}
    assert.equal((await call('library',one,payload,'PUT')).status,200)
    assert.equal((await call('library',one,payload,'PUT')).status,409)
    assert.equal((await call('logout',one,{})).status,200)
    assert.equal((await call('agents',one)).status,401)
    assert.equal((await call('login',{},{...credentials,password:randomUUID()})).status,401)
    const again=await login(credentials,'login')
    const updated=await (await call('agents',again)).json()
    for(const [i,a] of updated.slice(0,2).entries()){
      for(const [page,list] of a.records.lists.entries()){
        assert.equal(list.length,1)
        assert.equal(list[0].name,library[page][0].name)
      }
      assert.equal(a.records.lists[2][0].quantity,i+2)
      assert.equal(a.records.lists[2][0].equipped,i===0)
    }
    assert.deepEqual(updated[2].records.lists,[[],[],[]])
    assert.deepEqual((await (await call('session',two)).json()).library,[[],[],[]])
  }finally{server.close()}
})

test('persistência, concorrência e restauração',async()=>{
  const path=join(tmpdir(),randomUUID()+'.sqlite')
  let server=app(path)
  let cookie=''
  async function start(){
    server.listen(0,'127.0.0.1')
    await once(server,'listening')
  }
  function request(method='GET',data?:unknown,id?:number){
    const addr=server.address()
    if(!addr||typeof addr==='string') throw Error('Servidor indisponível')
    return fetch('http://127.0.0.1:'+addr.port+'/api/agents'+(id?'/'+id:''),{method,headers:{'Content-Type':'application/json',cookie,'x-veu-user':'1'},body:JSON.stringify(data)})
  }
  try{
    await start()
    const addr=server.address()
    if(!addr||typeof addr==='string')throw Error()
    const register=await fetch('http://127.0.0.1:'+addr.port+'/api/register',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({name:'Teste',password:randomUUID(),first:true})})
    cookie=register.headers.get('set-cookie')!.split(';')[0]
    assert.equal((await request('POST',examples[0])).status,201)
    const [a]=await (await request()).json()
    a.name='Teste de edição'
    a.records.lists=structuredClone(catalogs)
    const image='data:image/webp;base64,YQ=='
    a.attacks=[{name:'Martelo',damage:'1d6',critical:'19/x2',fields:{'Perícia':'Luta','Atributo Dano':'Força'},extras:['1d4'],image,description:'**Impacto**'}]
    a.records.lists[1].push({...entry('Bruma'),fields:{Elemento:'Morte',Círculo:'2'},image})
    a.records.lists[2][0].extras=['Certeira']
    assert.equal(valid({...a,attacks:[{...a.attacks[0],image:'https://invalid/'}]}),false)
    a.records.lists[2][0].equipped=true
    a.texts[2]='Anotação antiga'
    assert.equal((await request('PUT',a,a.id)).status,200)
    assert.equal((await request('PUT',a,a.id)).status,409)
    await new Promise(resolve=>server.close(resolve))
    server=app(path)
    await start()
    const backup=await (await request()).json()
    assert.equal(backup[0].name,a.name)
    assert.equal((await request('DELETE',backup[0],a.id)).status,200)
    assert.equal((await request('POST',[a,{}])).status,422)
    assert.deepEqual(await (await request()).json(),[])
    assert.equal((await request('POST',backup)).status,201)
    const [copy]=await (await request()).json()
    assert.notEqual(copy.id,a.id)
    assert.deepEqual(copy.skills,a.skills)
    assert.deepEqual(copy.attacks,a.attacks)
    assert.deepEqual(copy.records,a.records)
    assert.equal(copy.texts[2],a.texts[2])
  }finally{
    await new Promise(resolve=>server.close(resolve))
    unlinkSync(path)
  }
})

bookTest('habilidades mostram efeitos sem sobrescrever as descrições personalizadas',()=>{
  for(const e of catalogs[0])assert.ok(abilityDescription(e).length>e.description.length,e.name)
  const heavy=catalogs[0].find(e=>e.name==='Armamento Pesado')!
  assert.match(abilityDescription(heavy),/proficiência com armas pesadas.*For 2/)
  assert.equal(abilityDescription({...heavy,description:'Minha regra'}),'Minha regra')
  assert.match(abilityDescription(entry('A Favorita')),/arma escolhida/)
})

test('catálogo separa poderes adquiridos e disponíveis para afinidade',()=>{
  const data=records()
  data.affinity='Conhecimento'
  data.lists[0]=[entry('Precognição'),entry('Afortunado'),{...entry('Sensitivo'),quantity:2}]
  const available=()=>Object.keys(powerElements).filter(name=>powerStatus(data,name).canUpgrade)
  assert.deepEqual(available(),['Precognição'])
  assert.equal(powerStatus(data,'Sensitivo').active,true)
  assert.equal(powerStatus(data,'Afortunado').count,1)
  assert.equal(addAbility(data,entry('Precognição')),'')
  assert.deepEqual(available(),[])
  data.affinity='Energia'
  assert.deepEqual(available(),['Afortunado'])
  assert.equal(powerStatus(data,'Sensitivo').active,false)
  data.affinity=''
  assert.deepEqual(available(),[])
})

test('afinidade só habilita o segundo efeito do mesmo poder e preserva a aquisição',()=>{
  for(const [name,element] of Object.entries(powerElements)){
    const data=records()
    const e=catalogs[0].find(v=>v.name===name)!
    assert.match(abilityDescription(e),/Afinidade:/)
    assert.equal(addAbility(data,e),'')
    assert.equal(powerRank(data,name),1)
    assert.ok(addAbility(data,e))
    data.affinity=element
    assert.equal(powerRank(data,name),1)
    assert.equal(addAbility(data,e),'')
    assert.equal(powerRank(data,name),2)
    assert.ok(addAbility(data,e))
    assert.equal(data.lists[0].length,1)
    assert.equal(e.quantity,1)
    data.affinity=element==='Morte'?'Energia':'Morte'
    assert.equal(powerRank(data,name),1)
    data.affinity=element
    assert.equal(powerRank(data,name),2)
    assert.ok(validRecords(JSON.parse(JSON.stringify(data))))
    assert.equal(validRecords({...data,affinity:'Medo'}),false)
  }
})
test('trocar afinidade preserva totais antigos sem relação com o poder',()=>{
  const a=structuredClone(examples[0])
  a.records=records()
  prepare(a)
  const previous=base(a)
  const old=structuredClone(a)
  a.records.affinity='Energia'
  recalculate(a,false,previous)
  assert.deepEqual(a.max,old.max)
  assert.deepEqual(a.current,old.current)
  assert.equal(a.turn,old.turn)
  assert.equal(a.block,old.block)
  assert.equal(a.dodge,old.dodge)
})
test('bônus de afinidade preservam gastos e não duplicam o efeito base',()=>{
  const a=structuredClone(examples[0])
  a.records=records()
  prepare(a)
  recalculate(a)
  const pe=a.max[2],pv=a.max[0]
  a.current[2]=pe-2
  for(const affinity of ['Morte','Sangue'] as const){
    a.records.affinity=affinity
    const e=entry(affinity==='Morte'?'Potencial Aprimorado':'Sangue de Ferro')
    addAbility(a.records,e)
    addAbility(a.records,e)
    recalculate(a)
    assert.equal(a.max[2],pe+(affinity==='Morte'?2:1)*a.level)
    assert.equal(a.current[2],a.max[2]-2)
  }
  assert.equal(a.max[0],pv+2*a.level)
  assert.equal(powerSkillBonus(a,9),5)
  a.records.affinity=''
  assert.equal(powerSkillBonus(a,9),0)
})

bookTest('equipar, trocar e remover preserva ajustes e pontos gastos',()=>{
  const a=initial([1,3,2,2,1],0,0)
  a.name='Teste'
  a.skills[22].training=5
  a.equipment=1
  a.prof='Proteções leves'
  recalculate(a)
  a.current[0]-=4
  const original=structuredClone(a)
  const [heavy,light,shield]=['Proteção pesada','Proteção leve','Escudo'].map(name=>structuredClone(catalogs[2].find(e=>e.name===name)!))
  a.records.lists[2].push(heavy,light,shield)
  heavy.fields={Ajuste:'PV',Valor:'6'}
  const toggle=(e:typeof heavy)=>{
    const previous=base(a)
    e.equipped=!e.equipped
    recalculate(a,false,previous)
    assert.ok(valid(a))
  }
  toggle(light)
  assert.equal(defense(a),defense(original)+5)
  toggle(heavy)
  toggle(shield)
  assert.equal(defense(a),defense(original)+12)
  assert.equal(a.dodge,original.dodge+12)
  assert.equal(a.current[0],original.current[0]+6)
  assert.equal(gearEffects(a).bonuses[10],-5)
  assert.equal(gearEffects(a).dice(0),-2)
  assert.equal(gearEffects(a).resist.get('Corte'),2)
  toggle(heavy)
  toggle(shield)
  toggle(light)
  assert.equal(a.dodge,original.dodge)
  assert.deepEqual(a.current,original.current)
  assert.deepEqual(a.max,original.max)
  assert.equal(gearEffects(a).dice(0),0)
  assert.equal(gearEffects(a).bonuses[10],0)
})

bookTest('mochila, sobrecarga, perícia vinculada e efeito condicional',()=>{
  const a=initial([3,1,2,2,1],0,0)
  const [bag,mask,vest]=['Mochila Militar','Máscara de gás','Vestimenta'].map(name=>structuredClone(catalogs[2].find(e=>e.name===name)!))
  a.records.lists[2].push(bag,mask,vest)
  vest.quantity=5
  vest.fields={'Perícia vinculada':'Fortitude'}
  assert.equal(gearEffects(a).speed,a.speed-3)
  bag.equipped=mask.equipped=vest.equipped=true
  assert.equal(gearEffects(a).speed,a.speed)
  assert.equal(gearEffects(a).bonuses[9],2)
  mask.activeEffect=true
  assert.equal(gearEffects(a).bonuses[9],10)
  mask.equipped=false
  assert.equal(gearEffects(a).bonuses[9],2)
  a.records.lists[2]=[]
  assert.equal(gearEffects(a).bonuses[9],0)
})

bookTest('quatro ajustes simultâneos são reversíveis mesmo após salvar e equipar de novo',()=>{
  const a=initial([1,3,2,2,1],0,0)
  a.name='Teste'
  const item={...structuredClone(catalogs[2].find(e=>e.name==='Escudo')!),fields:{
    Ajuste:'PV',Valor:'4','Ajuste 2':'Deslocamento','Valor 2':'-3',
    'Ajuste 3':'PE por turno','Valor 3':'2','Ajuste 4':'Fortitude','Valor 4':'-2'
  }}
  a.records.lists[2].push(item)
  const original=structuredClone(a)
  for(const equipped of [true,false,true,false]){
    const previous=base(a)
    item.equipped=equipped
    recalculate(a,false,previous)
    const saved=JSON.parse(JSON.stringify(a))
    assert.ok(valid(saved))
    const g=gearEffects(saved)
    assert.equal(g.speed,original.speed-(equipped?3:0))
    assert.equal(g.bonuses[9],equipped?-2:0)
    assert.equal(saved.max[0],original.max[0]+(equipped?4:0))
    assert.equal(saved.turn,original.turn+(equipped?2:0))
    assert.equal(defense(saved),defense(original)+(equipped?2:0))
  }
})

bookTest('melhorias de arma usam o ataque correspondente e saem ao desequipar',()=>{
  const a=initial([1,3,2,2,1],0,0)
  const gun={...structuredClone(catalogs[2].find(e=>e.name==='Pistola Pesada')!),equipped:true,extras:['Certeira','Cruel'],activeEffect:false}
  a.records.lists[2].push(gun)
  const attack=(name='pistola pesada')=>gearEffects(a).attack(name,'2d6')
  const original=attack('Arco')
  assert.deepEqual(attack(),{dice:-1,bonus:2,damageBonus:2,damage:'2d6'})
  gun.activeEffect=true
  assert.equal(attack().dice,0)
  gun.equipped=false
  assert.deepEqual(attack(),original)
})
