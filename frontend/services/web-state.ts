import {valid,type Agent,type Sheet} from '../../shared/agents/model.ts'
import {records,validRecords,type Entry} from '../../shared/agents/records.ts'
import {linkTemplates,applyTemplates} from '../../shared/agents/templates.ts'

export function emptyState(){
  return {revision:1,library:[[],[],[]] as Entry[][],agents:[] as Agent[],next:1}
}
export function change(state:ReturnType<typeof emptyState>,path:string,method:string,data:any){
  const conflict='Dados alterados em outra janela. Recarregue antes de editar.'
  if(path==='library'&&method==='PUT'){
    if(data.revision!==state.revision)throw Error(conflict)
    const lists:Entry[][]=data.lists
    if(!validRecords({...records(),lists})||lists.some(l=>l.some(e=>!e.templateId)||new Set(l.map(e=>e.templateId)).size!==l.length))throw Error('Biblioteca inválida.')
    for(const a of state.agents){
      const before=JSON.stringify(a)
      linkTemplates(state.library,[a])
      linkTemplates(lists,[a])
      applyTemplates(a,lists)
      if(!valid(a))throw Error('Ficha inválida após atualização.')
      if(before!==JSON.stringify(a))a.version++
    }
    state.library=lists
    return {agents:state.agents,revision:++state.revision}
  }
  function prepare(a:Sheet){
    if(!valid(a))throw Error('Ficha inválida.')
    linkTemplates(state.library,[a])
    applyTemplates(a,state.library)
    if(!valid(a))throw Error('Ficha inválida após atualização.')
  }
  if(path==='agents'&&method==='POST'){
    const items:Sheet[]=Array.isArray(data)?data:[data]
    return {ids:items.map(a=>{
      prepare(a)
      const id=state.next++
      state.agents.unshift({...a,registered:a.registered??new Date().toISOString(),id,version:1})
      return id
    })}
  }
  const id=Number(path.match(/^agents\/(\d+)$/)?.[1])
  const i=state.agents.findIndex(a=>a.id===id)
  if(i<0||state.agents[i].version!==data.version)throw Error(conflict)
  if(method==='DELETE')state.agents.splice(i,1)
  else if(method==='PUT'){
    prepare(data)
    state.agents[i]={...data,id,version:data.version+1}
  }else throw Error('Operação inválida.')
  return true
}
