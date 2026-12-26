import test from 'node:test'
import assert from 'node:assert/strict'
import {rows} from './seed-books.ts'
import {installBooks} from './books.ts'
import {catalogs,recordDescription,paths,matches} from './catalog.ts'
import {bookNames,origins,initial} from './creation.ts'
import {valid,classes} from './model.ts'
import {entry} from './records.ts'
import {blank} from './model.ts'
import {syncTrail,trailsFor,abilityLabel} from './trails.ts'
import {rulesFor} from './progression.ts'

test('progressão em todas as trilhas, por nível e NEX, sem duplicar',()=>{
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

test('preserva poderes adicionados à mão ao trocar ou limpar a trilha',()=>{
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

test('catálogo remoto, filtros e livro privado sem duplicar ao recarregar',()=>{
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
