import {skills} from '../../shared/agents/model.ts'
import {availableElements,type Entry,type Records} from '../../shared/agents/records.ts'
import {catalogs} from '../../shared/books/catalog.ts'
import {automatic,eligible,hasMod,itemCategory,lookupMod,bookMods,modTitle,modifications,modesFor,norm,spaces} from '../../shared/rules/modifications.ts'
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
    <div class="modRows"></div>
    <input class="modSearch" type="search" placeholder="Buscar por nome, elemento ou efeito" aria-label="Buscar melhorias">
    <div class="modChoices" tabindex="0" role="region" aria-label="Melhorias compatíveis"></div>
    <details class="modCustom"><summary>Outra melhoria personalizada</summary>
      <div class="modChoose"><input placeholder="Nome da melhoria" maxlength="150" aria-label="Nome da melhoria personalizada">
      <button type="button" class="primary">Adicionar</button></div>
    </details><p role="status"></p>`
  const search=host.querySelector<HTMLInputElement>('.modSearch')!
  const choices=host.querySelector<HTMLElement>('.modChoices')!
  const custom=host.querySelector<HTMLInputElement>('.modChoose input')!
  const hint=host.querySelector('p')!
  const rows=host.querySelector<HTMLElement>('.modRows')!
  function issue(e:Entry,name:string){
    const m=lookupMod(name)
    if(!m)return ''
    if(!eligible(e,m))return 'Incompatível com o tipo de item.'
    if(m.key)return ''
    if(m.name==='Compensador'&&!automatic(e))return 'Exige disparo automático ou Ferrolho Automático.'
    if(m.name==='Aprimorado (função adicional)'&&!hasMod(e,'Função Adicional'))return 'Adicione Função Adicional primeiro.'
    if(e.kind===2&&['Reforçada','Discreta'].includes(m.name)&&hasMod(e,'Reforçada')&&hasMod(e,'Discreta'))return 'Reforçada e Discreta são incompatíveis.'
    return ''
  }
  function showChoices(){
    const e=current(),query=norm(search.value)
    const groups=new Map<string,string[]>()
    const options=[...modifications,...bookMods].filter(m=>eligible(e,m)&&!selected.some(key=>lookupMod(key)===m))
    for(const m of options.sort((a,b)=>a.name.localeCompare(b.name,'pt-BR'))){
      const label=m.element?'Maldições · '+m.element:'Modificações'
      if(!norm([label,m.name,m.source??'',m.help].join(' ')).includes(query))continue
      const key=m.key??m.name
      const reason=issue({...e,extras:[...selected,key]},key)
      if(!groups.has(label))groups.set(label,[])
      groups.get(label)!.push(`<div class="modOption"><div><b>${clean(m.name)}</b>
        <small>${m.source?clean(m.source)+' · ':''}${clean(m.help)}</small>${reason?'<small class="modReason">'+clean(reason)+'</small>':''}</div>
        <button type="button" class="primary" data-mod="${clean(key)}" aria-label="Adicionar ${clean(m.name)}" ${reason?'disabled':''}>+</button></div>`)
    }
    choices.innerHTML=[...groups].sort(([a],[b])=>a==='Modificações'?-1:b==='Modificações'?1:a.localeCompare(b,'pt-BR'))
      .map(([label,items])=>'<h4>'+clean(label)+'</h4>'+items.join('')).join('')||
      '<p>'+(query?'Nenhuma melhoria encontrada.':e.kind===1&&!eligible(e,lookupMod('Dum Dum')!)?'Dum Dum e Explosiva exigem balas curtas ou longas.':'Não há outras melhorias disponíveis para este tipo de item.')+'</p>'
  }
  function draw(){
    const e=current()
    hint.textContent=''
    showChoices()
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
      row.innerHTML='<div class="row"><b>'+clean(modTitle(name))+(m?.element?' · '+clean(m.element):'')+'</b><button type="button" aria-label="Remover '+clean(modTitle(name))+'">×</button></div><small>'+clean(m?.help??'Melhoria personalizada')+'</small>'
      if(warning)row.insertAdjacentHTML('beforeend','<p role="alert">'+warning+'</p>')
      row.querySelector('button')!.onclick=()=>{selected.splice(i,1);draw()}
      if(m?.key){rows.append(row);return}
      if(m?.name==='Antielemento'||m?.name==='Proteção Elemental')parameter(row,m.name,'Elemento',availableElements(data))
      if(m?.name==='Instrumental'||m?.name==='Função Adicional')parameter(row,m.name,'Perícia',skills)
      if(m?.name==='Ritualística'||m?.name==='Conjuração'){
        const first=m.name==='Conjuração'
        parameter(row,m.name,first?'Ritual de 1º círculo':'Ritual armazenado (opcional)',undefined,catalogs[1].filter(r=>!first||r.description.includes('1º')).map(r=>r.name))
      }
      rows.append(row)
    })
  }
  function add(name:string){
    const e=current()
    const problem=!name?'Informe um nome.':hasMod(e,name)?'Já adicionada.':selected.length>=30?'Limite de 30 melhorias.':issue({...e,extras:[...selected,name]},name)
    if(problem){hint.textContent=problem;return}
    selected.push(lookupMod(name)?.key??lookupMod(name)?.name??name)
    custom.value='';search.value='';draw()
    hint.textContent='Melhoria adicionada — '+modTitle(name)
  }
  choices.onclick=ev=>{
    const button=(ev.target as Element).closest<HTMLButtonElement>('button[data-mod]')
    if(button&&!button.disabled)add(button.dataset.mod!)
  }
  host.querySelector<HTMLButtonElement>('.modChoose button')!.onclick=()=>add(custom.value.trim())
  search.oninput=()=>{showChoices();choices.scrollTop=0}
  host.onkeydown=ev=>{
    if(ev.key==='Enter'&&(ev.target===custom||ev.target===search)){
      ev.preventDefault()
      if(ev.target===custom)add(custom.value.trim())
    }
  }
  form.addEventListener('change',ev=>{
    if(['Tag','Tipo','Disparo','Munição','Proteção','Espaços*','Categoria*','Nome*'].includes((ev.target as HTMLInputElement).name))draw()
  })
  draw()
  return ()=>{
    const e=current()
    for(const name of selected){
      const msg=issue(e,name)
      if(msg&&(!item.extras?.includes(name)||!issue(item,name)))throw Error(modTitle(name)+' · '+msg)
    }
    if(hasMod(e,'Aprimorado')&&value('Perícia vinculada')==='Nenhuma')throw Error('Selecione a perícia vinculada para Aprimorado.')
    if(hasMod(e,'Função Adicional')&&value('Função Adicional')===value('Perícia vinculada'))throw Error('Escolha uma segunda perícia diferente.')
    return selected
  }
}
