import test from 'node:test'
import {readLocalBooks} from '../backend/storage/books.ts'
import {installBooks,type BookRow} from '../shared/books/books.ts'
import {classes} from '../shared/agents/model.ts'
import {entry} from '../shared/agents/records.ts'

export const rows=process.env.VEU_TEST_EMPTY==='1'?[]:readLocalBooks()
export const bookTest=rows.length?test:test.skip
const samples:BookRow[]=[]
function sample(kind:number,data:object){
  samples.push({kind,data:{book:0,...data},owner:null,id:String(samples.length),revision:1})
}
classes.forEach((name,base)=>sample(4,{name,base,summary:'Teste',detail:'',power:'Ataque especial',prof:''}))
for(const name of ['Exemplo','Lutador'])sample(3,{name,power:'Exemplo',trained:['Reflexos','Crime']})
sample(2,entry('Item de teste',0))
for(const [name,element] of Object.entries({'Sangue de Ferro':'Sangue','Potencial Aprimorado':'Morte','Precognição':'Conhecimento','Sensitivo':'Conhecimento','Afortunado':'Energia'})){
  sample(0,{...entry(name),element,detail:'Afinidade: exemplo'})
}
installBooks(rows.length?rows:samples)
