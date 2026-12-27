import {skills} from '../../shared/agents/model.ts'
import {availableElements,type Entry,type Records} from '../../shared/agents/records.ts'
import {catalogs} from '../../shared/books/catalog.ts'
import {automatic,eligible,hasMod,itemCategory,lookupMod,modifications,modesFor,norm,spaces} from '../../shared/rules/modifications.ts'
import {clean} from './wizard.ts'

export function itemControls(e:Entry){
  const modes=modesFor(e).map(([key,label])=>`<label class="condition"><input type="checkbox" data-key="mode" value="${key}" ${e.modes?.includes(key)?'checked':''}> ${clean(label)}</label>`)
  if(hasMod(e,'Sádica'))modes.push('<label class="condition">Dano desde o último turno <input type="number" min="0" max="9999" data-key="recentDamage" value="'+(e.recentDamage??0)+'"></label>')
  const rolls=[['Erosiva','2d4'],['Regenerativa','1d12'],['Repulsiva','2d8'],['Voltaica','2d6'],['Sanguinária','1d6'],['Letárgica','1d100']]
  for(const [name,formula] of rolls)if(hasMod(e,name))modes.push('<button type="button" data-op="effect" data-roll="'+formula+'">'+name+' · '+formula+'</button>')
  return modes.length?'<fieldset class="modUsage" '+(e.equipped?'':'disabled')+'><legend>Uso em cena</legend>'+modes.join('')+'<small>Marque só enquanto o efeito durar. Gaste os PE na ficha.</small></fieldset>':''
}

export function improvements(form:HTMLFormElement,item:Entry,data?:Records){
  const host=form.querySelector<HTMLElement>('.improvements')!
  const selected=[...item.extras??[]]
  const params={...item.fields}
  const value=(name:string)=>(form.elements.namedItem(name) as HTMLInputElement)?.value??''
  const current=():Entry=>({...item,name:value('Nome*'),fields:{...params,Tag:value('Tag'),Tipo:value('Tipo'),Proteção:value('Proteção'),Munição:value('Munição'),Disparo:value('Disparo')},
    category:['0','I','II','III','IV'].indexOf(value('Categoria*')),spaces:Number(value('Espaços*')),extras:selected})
  host.innerHTML=`<div class="row"><b>Modificações e maldições</b><output></output></div>
    <div class="modChoose"><select aria-label="Modificação ou maldição"></select><button type="button" class="primary">Adicionar</button></div>
    <p aria-live="polite"></p><div class="modRows"></div>`
  const picker=host.querySelector('select')!,add=host.querySelector('button')!,hint=host.querySelector('p')!
  const rows=host.querySelector<HTMLElement>('.modRows')!
  const custom=document.createElement('input')
  custom.placeholder='Nome da melhoria personalizada'
  custom.maxLength=150
  hint.after(custom)
  function explain(){
    custom.hidden=picker.value!=='Outra'
    hint.textContent=lookupMod(picker.value)?.help??''
    add.disabled=!picker.value
  }
  function issue(e:Entry,name:string){
    const m=lookupMod(name)
    if(!m)return ''
    if(!eligible(e,m))return 'Incompatível com o tipo de item.'
    if(m.name==='Compensador'&&!automatic(e))return 'Exige disparo automático ou Ferrolho Automático.'
    if(m.name==='Aprimorado (função adicional)'&&!hasMod(e,'Função Adicional'))return 'Adicione Função Adicional primeiro.'
    if(e.kind===2&&['Reforçada','Discreta'].includes(m.name)&&hasMod(e,'Reforçada')&&hasMod(e,'Discreta'))return 'Reforçada e Discreta são incompatíveis.'
    return ''
  }
  function draw(){
    const e=current(),previous=picker.value
    picker.replaceChildren(new Option('Escolher modificação ou maldição',''))
    const groups=new Map<string,HTMLOptGroupElement>()
    for(const m of modifications){
      if(!eligible(e,m)||hasMod(e,m.name))continue
      const label=m.element?'Maldições · '+m.element:'Modificações'
      if(!groups.has(label)){
        const group=document.createElement('optgroup')
        group.label=label;groups.set(label,group);picker.append(group)
      }
      const option=new Option(m.name,m.name)
      groups.get(label)!.append(option)
    }
    picker.add(new Option('Outra melhoria…','Outra'))
    if(Array.from(picker.options).some(o=>o.value===previous))picker.value=previous
    explain()
    const n=itemCategory(e)
    host.querySelector('output')!.textContent='Categoria '+(['0','I','II','III','IV'][n]??(n+' · acima de IV'))+' · '+spaces(e)+' espaço(s)'
    rows.replaceChildren()
    const parameter=(parent:HTMLElement,key:string,label:string,options?:readonly string[],suggestions?:string[])=>{
      const wrap=document.createElement('label')
      wrap.textContent=label
      const el=options?document.createElement('select'):document.createElement('input')
      if(el instanceof HTMLSelectElement){
        for(const v of new Set([...options!,params[key]].filter(Boolean)))el.add(new Option(v,v))
      }else{
        el.maxLength=100
        if(suggestions){
          const list=document.createElement('datalist')
          list.id=crypto.randomUUID()
          for(const v of suggestions)list.append(new Option(v,v))
          el.setAttribute('list',list.id);wrap.append(list)
        }
      }
      el.name=key
      if(params[key])el.value=params[key]
      el.oninput=()=>params[key]=el.value
      el.required=key!=='Ritualística'
      wrap.append(el);parent.append(wrap)
    }
    selected.forEach((name,i)=>{
      const m=lookupMod(name),row=document.createElement('div')
      const warning=issue(e,name)
      row.innerHTML='<div class="row"><b>'+clean(name)+(m?.element?' · '+m.element:'')+'</b><button type="button" aria-label="Remover '+clean(name)+'">×</button></div><small>'+clean(m?.help??'Melhoria personalizada')+'</small>'
      if(warning)row.insertAdjacentHTML('beforeend','<p role="alert">'+warning+'</p>')
      row.querySelector('button')!.onclick=()=>{selected.splice(i,1);draw()}
      if(m?.name==='Antielemento'||m?.name==='Proteção Elemental')parameter(row,m.name,'Elemento',availableElements(data))
      if(m?.name==='Instrumental'||m?.name==='Função Adicional')parameter(row,m.name,'Perícia',skills)
      if(m?.name==='Ritualística'||m?.name==='Conjuração'){
        const first=m.name==='Conjuração'
        parameter(row,m.name,first?'Ritual de 1º círculo':'Ritual armazenado (opcional)',undefined,catalogs[1].filter(r=>!first||r.description.includes('1º')).map(r=>r.name))
      }
      rows.append(row)
    })
  }
  picker.onchange=explain
  add.onclick=()=>{
    const name=picker.value==='Outra'?custom.value.trim():picker.value
    const e=current()
    const problem=!name?'Informe um nome.':hasMod(e,name)?'Já adicionada.':selected.length>=30?'Limite de 30 melhorias.':issue({...e,extras:[...selected,name]},name)
    if(problem){hint.textContent=problem;return}
    selected.push(lookupMod(name)?.name??name)
    custom.value='';picker.value='';draw()
  }
  form.addEventListener('change',ev=>{
    if(['Tag','Tipo','Disparo','Munição','Proteção','Espaços*','Categoria*','Nome*'].includes((ev.target as HTMLInputElement).name))draw()
  })
  draw()
  return ()=>{
    const e=current()
    for(const name of selected){
      const msg=issue(e,name)
      if(msg&&(!item.extras?.includes(name)||!issue(item,name)))throw Error(name+' · '+msg)
    }
    if(hasMod(e,'Aprimorado')&&value('Perícia vinculada')==='Nenhuma')throw Error('Selecione a perícia vinculada para Aprimorado.')
    if(hasMod(e,'Função Adicional')&&value('Função Adicional')===value('Perícia vinculada'))throw Error('Escolha uma segunda perícia diferente.')
    return selected
  }
}
