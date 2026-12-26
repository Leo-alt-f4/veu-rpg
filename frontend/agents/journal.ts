import {describe,descriptionFields,splitDescription} from '../../shared/agents/creation.ts'
import {descriptionEditor} from '../ui/rich-editor.ts'

export function mountJournal(root:HTMLElement,texts:string[],changed:()=>void){
  const parts=splitDescription(texts[3])
  function field(label:string,initial:string,save:(value:string)=>void){
    const host=document.createElement('div')
    host.textContent=label
    root.append(host)
    const read=descriptionEditor(host,initial,label)
    host.oninput=()=>{
      save(read())
      changed()
    }
    return host
  }
  if(parts){
    parts.forEach((part,i)=>{
      field(descriptionFields[i],part,value=>{
        parts[i]=value
        texts[3]=describe(parts)
      }).className='bioPart'
    })
  }else field('Descrição',texts[3],value=>texts[3]=value)
  field('Anotações',texts[4],value=>texts[4]=value)
}
