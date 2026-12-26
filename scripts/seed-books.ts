import {catalogs,paths,recordDescription,fromHorror,ritualSymbol} from '../shared/books/catalog.ts'
import {origins,roles} from '../shared/agents/creation.ts'
import {classes} from '../shared/agents/model.ts'
import {powerElements} from '../shared/agents/records.ts'
const rows:any[]=[]
function add(kind:number,data:object){rows.push({kind,data})}
catalogs.forEach((list,i)=>list.forEach(e=>add(i,{...e,book:fromHorror(e)?1:0,detail:recordDescription(e,i),element:i===0?powerElements[e.name]:undefined,symbol:i===1?ritualSymbol(e.name):undefined})))
origins.forEach(o=>add(3,o))
roles.forEach(([summary,detail,power,prof],base)=>add(4,{name:classes[base],book:+(base===4),base,summary,detail,power,prof}))
for(const group of [0,1,2,5])paths[group].slice(1).forEach((name,i)=>add(5,{name,group,book:+(group===5||i>=5)}))
export {rows}
if(import.meta.main)console.log(JSON.stringify(rows))
