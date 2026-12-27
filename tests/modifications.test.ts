import test from 'node:test'
import assert from 'node:assert/strict'
import {blank} from '../shared/agents/model.ts'
import {addAbility,availableElements,entry,powerStatus,validRecords} from '../shared/agents/records.ts'
import {unionPowers,unionRituals} from '../shared/books/unions.ts'
import {attackExtras,base,combatAttacks,defense,gearEffects,rulesFor} from '../shared/rules/progression.ts'
import {itemCategory,spaces,eligible,lookupMod} from '../shared/rules/modifications.ts'

test('rajada, calibre, munição e dados que multiplicam no crítico',()=>{
  const a=blank()
  const weapon={...entry('Teste',0),equipped:true,critical:'19/x3',rolls:['2d6','',''],
    fields:{Tipo:'Arma de Fogo',Munição:'Balas curtas',Alcance:'Curto'},
    extras:['Calibre Grosso','Predadora','Mira Laser','Lancinante','Erosiva','Ferrolho Automático'],modes:['Rajada']}
  const ammo={...entry('Balas curtas',1),equipped:true,extras:['Explosiva','Dum Dum'],fields:{Calibre:'Normal'}}
  a.records.lists[2]=[weapon,ammo]
  assert.equal(combatAttacks(a)[0].critical,'15/x3')
  ammo.fields.Calibre='Grosso'
  const t=combatAttacks(a)[0]
  assert.equal(t.critical,'15/x4')
  assert.equal(t.fields?.Alcance,'Médio')
  assert.deepEqual(attackExtras(t,true),['2d6','1d8','4d8'])
  assert.deepEqual(attackExtras(t,false),['2d6','1d8','1d8'])
  const attack=()=>gearEffects(a).attack(t.name,t.damage,weapon)
  assert.equal(attack().damage,'4d6')
  assert.equal(attack().dice,-1)
  weapon.extras.push('Compensador')
  assert.equal(attack().dice,0)
  weapon.equipped=false
  assert.equal(combatAttacks(a).length,0)
})

test('proteções e acessórios respeitam uso, competência e tempo',()=>{
  const a=blank(),before=base(a).max
  const armor={...entry('Colete',2),equipped:true,fields:{Proteção:'Pesada','Defesa*':'10'},extras:['Reforçada','Cinética','Sombria']}
  const ring={...entry('Anel',3),equipped:true,extras:['Carisma','Vitalidade','Esforço Adicional','Função Adicional','Aprimorado (função adicional)'],fields:{'Função Adicional':'Intuição'},modes:[] as string[]}
  a.records.lists[2]=[armor,ring]
  assert.equal(eligible(armor,lookupMod('Discreta')!),false)
  assert.equal(spaces(armor),2)
  assert.equal(itemCategory(armor),4)
  assert.equal(defense(a),25)
  assert.equal(gearEffects(a).bonuses[10],5)
  assert.equal(gearEffects(a).bonuses[13],5)
  assert.equal(gearEffects(a).trail.stats[3],2)
  assert.deepEqual(base(a).max,before)
  ring.modes.push('Dia')
  assert.deepEqual(base(a).max,[before[0]+15,before[1],before[2]+5])
  armor.equipped=ring.equipped=false
  assert.equal(defense(a),11)
  assert.deepEqual(base(a).max,before)
})

test('novos elementos, afinidade verdadeira e preservação ao desligar',()=>{
  const a=blank(),data=a.records,r=rulesFor(a)
  assert.equal(availableElements(data).length,4)
  r.newElements=true
  assert.equal(availableElements(data).length,10)
  assert.equal(unionPowers.length,6)
  for(const power of unionPowers){
    const el=power.fields!.Elemento
    assert.ok(unionRituals.some(item=>item.fields?.Elemento===el))
    data.affinity=availableElements(data).find(v=>v===el)
    r.trueAffinity=false
    addAbility(data,power)
    assert.ok(powerStatus(data,power).canUpgrade)
    r.trueAffinity=true
    assert.ok(powerStatus(data,power).active)
  }
  assert.ok(validRecords(JSON.parse(JSON.stringify(data))))
  r.newElements=false
  assert.equal(powerStatus(data,unionPowers.at(-1)!).active,false)
  assert.equal(data.lists[0].length,6)
})
