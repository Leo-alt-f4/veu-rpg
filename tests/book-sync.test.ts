import test from 'node:test'
import assert from 'node:assert/strict'
import {blank,valid} from '../shared/agents/model.ts'
import {entry} from '../shared/agents/records.ts'
import {installBooks,bookAccess,canEditBook} from '../shared/books/books.ts'
import {syncBooks} from '../frontend/services/book-sync.ts'
import {catalogs} from '../shared/books/catalog.ts'
import {collectTemplates} from '../shared/agents/templates.ts'

function volume(revision:number,book='volume'){
  const owner='dono'
  return [{owner,revision,id:book,kind:6,data:{name:book}},...[0,1,2].map(kind=>({
    owner,revision,id:book+kind,kind,data:{...entry('Nome '+revision),book,detail:'Descrição '+revision,rolls:[revision+'d6','','']}
  }))]
}
test('atualiza pelo vínculo em todas as fichas sem duplicar nem perder estado',()=>{
  installBooks(volume(1))
  bookAccess('leitor',{})
  assert.equal(canEditBook('volume1'),false)
  bookAccess('editor',{volume:true})
  assert.equal(canEditBook('volume1'),true)
  const sheets=[0,1].map(i=>{
    const a={...blank(),name:'Teste'}
    a.records.lists=catalogs.map(([e])=>[{...structuredClone(e),description:'Descrição 1',quantity:i+1,equipped:!!i,activeEffect:!!i}])
    return a
  })
  installBooks(volume(2))
  assert.ok(syncBooks(sheets))
  assert.equal(syncBooks(sheets),false)
  assert.equal(collectTemplates([[],[],[]],sheets),0)
  sheets.forEach((a,i)=>{
    assert.ok(valid(a))
    for(const list of a.records.lists){
      assert.equal(list.length,1)
      const [e]=list
      assert.deepEqual([e.name,e.description,e.rolls[0],e.quantity,e.equipped,e.activeEffect],['Nome 2','Descrição 2','2d6',i+1,!!i,!!i])
    }
  })
  installBooks([])
  assert.equal(syncBooks(sheets),false)
})
test('ignora homônimos ambíguos e modelos pessoais ao vincular cópias antigas',()=>{
  const a=blank()
  const old={...entry('Nome 1'),description:'Descrição 1',rolls:['1d6','','']}
  const list=a.records.lists[1]
  list.push(old,{...old,templateId:'privado'})
  installBooks([...volume(1),...volume(1,'outro')])
  assert.equal(syncBooks([a]),false)
  installBooks(volume(1))
  assert.ok(syncBooks([a]))
  assert.equal(list[0].bookEntry,'volume1')
  assert.equal(list[1].bookEntry,undefined)
})
