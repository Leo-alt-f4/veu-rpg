import test from 'node:test'
import assert from 'node:assert/strict'
import {installBooks} from '../shared/books/books.ts'
import {catalogs} from '../shared/books/catalog.ts'
import {entry} from '../shared/agents/records.ts'
import {bookMods,eligible,itemCategory,lookupMod} from '../shared/rules/modifications.ts'

test('melhoria compartilhada mantém o vínculo ao mudar de nome e não vira item comum',()=>{
  const book={id:'b',owner:'autor',revision:1,kind:6,data:{name:'Campanha'}}
  const mod={...book,id:'m',kind:2,data:{book:'b',name:'Brasa',element:'Sangue',scope:'arma',improvement:true,detail:'Fagulhas'}}
  installBooks([book,mod])
  assert.equal(catalogs[2].length,0)
  assert.equal(bookMods.length,1)
  const key=bookMods[0].key!
  const weapon={...entry('Faca',0),extras:[key]}
  assert.equal(itemCategory(weapon),2)
  assert.ok(eligible(weapon,bookMods[0]))
  assert.ok(!eligible(entry('Escudo',2),bookMods[0]))
  mod.data.name='Chama'
  installBooks([book,mod])
  assert.equal(lookupMod(key)?.name,'Chama')
  installBooks([mod])
  assert.equal(lookupMod(key),undefined)
})
