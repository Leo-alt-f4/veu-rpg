import test from 'node:test'
import assert from 'node:assert/strict'
import {entry,records,validRecords,addAbility,powerStatus} from '../shared/agents/records.ts'
import {abilityLabel} from '../shared/rules/trails.ts'
import {addTemplate,applyTemplates,updateTemplate} from '../shared/agents/templates.ts'
import {blank} from '../shared/agents/model.ts'

test('classificação e requisito acompanham a habilidade nas fichas vinculadas',()=>{
  const library=records().lists
  const item={...entry('Teste'),fields:{Categoria:'Poder de trilha',Classe:'Ocultista',Trilha:'Exemplo',NEX:'40%',Nível:'8'}}
  assert.ok(addTemplate(library,0,item))
  const sheets=[blank(),blank()]
  for(const sheet of sheets){
    addAbility(sheet.records,structuredClone(library[0][0]))
    assert.equal(abilityLabel(sheet.records.lists[0][0]),'Poder de trilha · Ocultista · Exemplo · NEX 40% · Nível 8')
  }
  const edited={...item,fields:{Categoria:'Poder de origem',Origem:'Teste'}}
  assert.ok(updateTemplate(library,0,library[0][0],edited))
  for(const sheet of sheets){
    applyTemplates(sheet,library)
    assert.ok(validRecords(sheet.records))
    assert.equal(sheet.records.lists[0].length,1)
    assert.equal(abilityLabel(sheet.records.lists[0][0]),'Poder de origem · Teste')
  }
})

test('afinidade de um poder personalizado considera o elemento escolhido',()=>{
  const data=records()
  data.affinity='Morte'
  const power={...entry('Teste'),fields:{Categoria:'Poder paranormal',Elemento:'Morte'}}
  assert.equal(addAbility(data,power),'')
  assert.ok(powerStatus(data,power).canUpgrade)
  assert.equal(addAbility(data,power),'')
  assert.ok(powerStatus(data,'Teste').active)
  assert.equal(data.lists[0].length,1)
  data.affinity='Energia'
  assert.equal(powerStatus(data,power).active,false)
  assert.equal(powerStatus(data,{...power,fields:{...power.fields,Elemento:'Energia'}}).count,0)
})
