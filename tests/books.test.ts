import test from 'node:test'
import assert from 'node:assert/strict'
import {rows,bookTest} from './fixtures.ts'
import {installBooks} from '../shared/books/books.ts'
import {catalogs,recordDescription,paths,matches,ritualSymbol} from '../shared/books/catalog.ts'
import {bookNames,origins,initial} from '../shared/agents/creation.ts'
import {valid,classes} from '../shared/agents/model.ts'
import {entry} from '../shared/agents/records.ts'
import {blank} from '../shared/agents/model.ts'
import {syncTrail,trailsFor,abilityLabel} from '../shared/rules/trails.ts'
import {rulesFor,autoValues,recalculate,gearEffects,combatAttacks,manual} from '../shared/rules/progression.ts'
import {trailEffects} from '../shared/rules/trail-effects.ts'

test('o catálogo é carregado pelos dados recebidos e preserva descrições da ficha',()=>{
  const spell={...entry('Ritual fictício'),description:'Base'}
  const source={id:'teste',kind:1,owner:null,revision:1,data:{...spell,book:0,symbol:7,detail:'Efeito do catálogo'}}
  installBooks([source])
  assert.equal(ritualSymbol(spell.name),7)
  assert.equal(recordDescription(spell,1),'Efeito do catálogo')
  assert.equal(recordDescription({...spell,description:'Minha versão'},1),'Minha versão')
  installBooks([])
  assert.equal(ritualSymbol(spell.name),undefined)
  assert.equal(recordDescription(spell,1),'Base')
})

bookTest('progressão em todas as trilhas, por nível e NEX, sem duplicar',()=>{
  installBooks(rows.map((r,i)=>({...r,id:String(i),owner:null,revision:1})))
  const a=blank()
  const rules=rulesFor(a)
  for(const role of classes){
    a.role=role
    for(const path of trailsFor(role)){
      a.path=path
      const thresholds=role==='Sobrevivente'?[2,4]:[2,8,13,20]
      for(const separate of [true,false]){
        rules.separate=separate
        for(const level of [0,1,2,4,7,8,12,13,19,20,2]){
          a.level=separate?level:0
          a.nex=separate?0:Math.min(99,level*5)
          syncTrail(a)
          assert.equal(syncTrail(a),false)
          assert.equal(a.records.lists[0].length,thresholds.filter(n=>n<=level).length,path)
          assert.ok(a.records.lists[0].every(e=>abilityLabel(e).startsWith(path+' · ')))
        }
      }
    }
  }
})

bookTest('preserva poderes adicionados à mão ao trocar ou limpar a trilha',()=>{
  const a=blank()
  a.path='Guerreiro'
  a.level=20
  const manual=entry('Revidar')
  a.records.lists[0].push(manual)
  syncTrail(a)
  assert.equal(a.records.lists[0].length,4)
  a.path='Aniquilador'
  syncTrail(a)
  assert.equal(a.records.lists[0].length,5)
  a.path=''
  syncTrail(a)
  assert.deepEqual(a.records.lists[0],[manual])
})

bookTest('catálogo remoto, filtros e livro privado sem duplicar ao recarregar',()=>{
  const source=rows.map((r,i)=>({...r,id:String(i),owner:null,revision:1}))
  const custom=[
    {kind:6,id:'id',data:{name:'Livro próprio'}},
    {kind:3,data:{name:'Origem pessoal',book:'id',trained:[],power:'Talento'}},
    {kind:5,data:{name:'Trilha pessoal',book:'id',group:0}},
    {kind:0,data:{...entry('Talento'),book:'id',description:'Trilha pessoal',detail:'Detalhes'}}
  ].map(r=>({...r,id:r.id??r.data.name,revision:1,owner:'pessoa'}))
  for(let i=0;i<2;i++)installBooks([...source,...custom])
  assert.deepEqual(catalogs.map(c=>c.length),[304,99,183])
  assert.equal(bookNames[2],'Livro próprio')
  const o=origins.findIndex(o=>o.book===2)
  assert.equal(origins[o].name,'Origem pessoal')
  const power=catalogs[0].find(e=>e.name==='Talento')!
  assert.ok(matches(power,0,0,paths[0].indexOf('Trilha pessoal')))
  assert.equal(recordDescription(power,0),'Detalhes')
  for(let i=0;i<classes.length;i++)assert.ok(valid({...initial([2,2,2,2,1],o,i),name:'Teste'}))
  installBooks(source)
  assert.equal(bookNames.length,2)
  assert.equal(origins.length,46)
  assert.equal(catalogs[0].length,303)
})

bookTest('Casca Grossa preserva ajustes e gastos ao trocar a trilha',()=>{
  const a=blank()
  a.role='Combatente'
  a.level=8
  a.stats[4]=3
  a.skills[9].training=5
  autoValues(a)
  a.max[0]+=4
  manual(a,'max.0')
  a.current[0]=a.max[0]-7
  const original=a.max[0],block=a.block
  a.path='Tropa de Choque'
  for(let i=0;i<2;i++){
    syncTrail(a)
    recalculate(a)
    assert.equal(a.max[0],original+8)
    assert.equal(a.current[0],original+1)
    assert.equal(a.block,block+3)
  }
  a.path='Guerreiro'
  recalculate(a)
  assert.equal(a.max[0],original)
  assert.equal(a.current[0],original-7)
  assert.equal(a.block,block)
})

bookTest('penalidades, perícias e DT dependem da progressão ativa',()=>{
  const a=blank()
  a.role='Combatente'
  a.path='Monstruoso'
  a.level=20
  rulesFor(a).separate=false
  Object.assign(a.records,{trailChoices:{rite:'Sim',element:'Conhecimento'}})
  for(const [nex,delta] of [[40,-2],[10,-1],[9,0]]){
    a.nex=nex
    assert.equal(trailEffects(a).dice[3],delta)
  }
  a.role='Ocultista'
  a.path='Graduado'
  rulesFor(a).separate=true
  a.level=13
  assert.equal(trailEffects(a).dt,5)
  a.level=12
  assert.equal(trailEffects(a).dt,0)
  a.role='Combatente'
  a.path='Operações Especiais'
  assert.equal(gearEffects(a).bonuses[11],5)
  a.level=1
  assert.equal(gearEffects(a).bonuses[11],0)
})

bookTest('a margem de crítico da arma volta ao original sem alterar o ataque salvo',()=>{
  const a=blank()
  a.role='Combatente'
  a.path='Guerreiro'
  a.level=2
  a.attacks=[{name:'Espada',damage:'1d8',critical:'19/x2',fields:{'Perícia':'Luta'}}]
  assert.equal(combatAttacks(a)[0].critical,'17/x2')
  a.level=1
  assert.equal(combatAttacks(a)[0].critical,'19/x2')
  assert.equal(a.attacks[0].critical,'19/x2')
})
