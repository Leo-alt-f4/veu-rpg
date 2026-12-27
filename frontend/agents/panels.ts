import {isUnion,unionPowers,unionRituals} from '../../shared/books/unions.ts'
import {improvements,itemControls} from './improvements.ts'
import {ammoType,armorType,automatic,itemCategory,modTitle,lookupMod,modesFor,norm,spaces} from '../../shared/rules/modifications.ts'
import {availableElements,powerStatus,addAbility,powerRank,elementOf,type Records,entry,ritualDT,kinds,categories,ranks,type Entry} from '../../shared/agents/records.ts'
import {trailEffects} from '../../shared/rules/trail-effects.ts'
import {abilityFields,abilityKinds} from './ability-fields.ts'
import {bookNames} from '../../shared/agents/creation.ts'
import {descriptionEditor,rich} from '../ui/rich-editor.ts'
import {abilityLabel,syncTrail} from '../../shared/rules/trails.ts'
import {canEditBook} from '../../shared/books/books.ts'
import {bookMeta,recordDescription as description,ritualSymbol,protection,catalogs,groups,paths,matches,fromHorror} from '../../shared/books/catalog.ts'
import {clean} from './wizard.ts'
import {icon} from '../ui/art.ts'
import type {Details} from '../../shared/agents/records.ts'
import {attributes,skills,type Attack,type Sheet} from '../../shared/agents/model.ts'
import {base,conditionLabel,linkedGear,adjustmentSuffixes,rollSum} from '../../shared/rules/progression.ts'
import {records,validRecords} from '../../shared/agents/records.ts'
import {addTemplate,updateTemplate,findTemplate,fromCatalog,templateKey,applyTemplates} from '../../shared/agents/templates.ts'

const fold=(v:string)=>v.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g,'')
const modes=['Normal','Discente','Verdadeiro']
const labels=['habilidades','rituais','itens']
const alphabet=new Intl.Collator('pt-BR',{sensitivity:'base',numeric:true})
const byName=(a:Entry,b:Entry)=>alphabet.compare(a.name.trim(),b.name.trim())
const button=(action:string,text:string,style='')=>`<button type="button" data-op="${action}" class="${style}">${text}</button>`
const opts=(list:string[],value:number)=>list.map((v,i)=>`<option value="${i}" ${i===value?'selected':''}>${v}</option>`).join('')
const num=(id:string,label:string,value:number|null,max=9999,min=0,step=1)=>`<input data-key="${id}" aria-label="${label}" type="number" min="${min}" max="${max}" step="${step}" value="${value??''}">`
function inventory(a:Sheet){
  const data=a.records
  return `<div class="inv"><div><label>Pontos de prestígio ${num('prestige','Pontos de prestígio',data.prestige)}</label>
    <label>Patente<select data-key="rank"><option value="">Automática</option>${[...new Set([...ranks.map(r=>r.name),a.rank].filter(Boolean))].map(n=>`<option ${n===a.rank?'selected':''}>${clean(n)}</option>`).join('')}</select></label></div>
    <div class="quota"><b>Limite de itens</b>${categories.slice(1).map(c=>`<output title="Categoria ${c}"></output>`).join('')}</div>
    <div class="quota"><b>No inventário</b>${categories.slice(1).map(c=>`<output title="Categoria ${c}"></output>`).join('')}</div>
    <div><label>Limite de crédito <output class="credit"></output></label>
    <label>Carga máx. <output class="weight" title="Espaços usados"></output>${num('capacity','Carga máxima',data.capacity)}</label></div>
    <div class="alerts" role="status"></div>
    <div class="types">Novo ${kinds.map((k,i)=>button('new'+i,k)).join('')}</div></div>`
}
function powerTag(e:Entry,data:Records,catalog=false){
  const element=elementOf(e)
  if(!element){
    const label=abilityLabel(e)
    return label?'<span class="powerTag">'+clean(label)+'</span>':''
  }
  const rank=powerRank(data,e)
  const state=rank===2?'Afinidade ativa':catalog&&rank===1&&data.affinity===element?'Adquirir afinidade':catalog&&rank?'Já adquirido':'Base'
  return '<span class="powerTag">'+clean(abilityLabel(e)||element)+' · '+state+'</span>'
}
function summary(e:Entry,page:number,data:Records){
  const line=page!==2?'':e.kind===0?`Dano: <span>${clean(e.rolls[0]||'—')}</span>　Crítico: <span>${clean(e.critical||'—')}</span>`:
    `${(e.fields?.['Defesa*']||protection(e))?`Defesa: <span>${clean(e.fields?.['Defesa*']||protection(e))}</span>　`:""}Categoria: <span>${(categories[itemCategory(e)]??itemCategory(e))}</span>　Espaços: <span>${spaces(e)}</span>`
  return `<div><b>${clean(e.name||'Sem nome')}${e.quantity>1?' × '+e.quantity:''}</b>${page===0?powerTag(e,data):''}${line?`<div>${line}</div>`:''}</div>`
}
function rolls(e:Entry,page:number){
  if(page!==1)return ''
  return e.rolls.map((r,j)=>r?`<div><small>${modes[j]}</small>${button('roll'+j,clean(r)+icon('dice'))}</div>`:'').join('')
}
function detailView(e:Entry,page:number,data:Records,inCatalog=false){
  let body=description(e,page)
  let header=''
  const field=(line:string)=>{
    const split=line.indexOf(':')+1
    return '<div><span>'+clean(line.slice(0,split))+'</span> '+clean(line.slice(split).trim())+'</div>'
  }
  if(page===0&&elementOf(e)){
    const [base,bonus]=body.split(/Afinidade:\s*/i,2)
    const active=powerRank(data,e)===2
    if(bonus){
      return '<div class="recordDetails">'+facts(e)+(inCatalog?powerTag(e,data,true):'')+
        '<p><span>Efeito base </span>'+rich(base.replace(/^Poder paranormal\s*/i,'').trim())+'</p>'+
        (inCatalog||active?'<p class="powerActive"><span>Afinidade </span>'+rich(bonus)+'</p>':'')+
        (inCatalog&&!active?'<p>Com afinidade em '+elementOf(e)+', adquira este poder '+(data.rules?.trueAffinity?'uma vez':'duas vezes')+' para ativar o benefício.</p>':'')+
        '</div>'
    }
  }
  if(page===1){
    const [block,...rest]=body.split('\n\n')
    const [badge,...fields]=block.split('\n')
    if(/^(SANGUE|MORTE|CONHECIMENTO|ENERGIA|MEDO) [1-4]/.test(badge)){
      const symbol=ritualSymbol(e.name)
      header=`<div class="ritualFacts">${symbol===undefined?'':'<div aria-hidden="true" class="sigil sigil-'+symbol+'"></div>'}
        <b class="element ${badge.split(' ')[0]}">${clean(badge)}</b>${fields.map(field).join('')}</div>`
      body=rest.join('\n\n')
    }
    if(inCatalog)body=[body,...e.rolls.map((r,j)=>r?modes[j]+' · '+r:'')].filter(Boolean).join('\n\n')
  }
  if(page===2){
    if(e.kind===0){
      const [first,...rest]=body.split('\n\n')
      const parts=first.startsWith('Armas ')?first.split(' · '):[]
      const style=parts.shift()
      if(style)body=rest.join('\n\n')
      if(!inCatalog){
        const fields=['Categoria: '+(categories[itemCategory(e)]??itemCategory(e)),...parts,'Espaços: '+spaces(e)]
        header=(style?'<div class="weaponStyle">'+clean(style)+'</div>':'')+fields.map(field).join('')
      }
    }
    if(e.kind===4&&body.startsWith('MORTE\n\n')){
      header='<b class="element MORTE">MORTE</b>'
      body=body.slice(7)
    }
  }
  const paragraphs=(body||'Sem descrição.').split(/\n{2,}/).map(p=>{
    const prefix=p.match(/^(Discente|Verdadeiro)\s*[^:]*:/)?.[0]||''
    return '<p>'+(prefix?'<span>'+clean(prefix)+'</span> ':'')+rich(p.slice(prefix.length).trim())+'</p>'
  }).join('')
  return '<div class="recordDetails">'+facts(e)+header+paragraphs+'</div>'
}

export function facts(e:Details,attack=false){
  const props=Object.entries(e.fields??{}).filter(([,v])=>v).map(([k,v])=>'<div><span>'+clean(k.replace(/\*$/,''))+':</span> '+clean(v)+'</div>')
  if(!attack)for(const name of e.extras??[]){
    const m=lookupMod(name)
    if(m)props.push('<p><span>'+clean(m.name)+(m.element?' · '+clean(m.element):'')+'</span> '+clean(m.help)+'</p>')
  }
  if(e.extras?.length)props.push('<div><span>'+(attack?'Dano extra':'Melhorias')+':</span> '+e.extras.map(s=>clean(attack?s:modTitle(s))).join(' · ')+'</div>')
  return (e.image?'<img class="entryImage" alt="" src="'+clean(e.image)+'">':'')+props.join('')
}
export function attackInfo(t:Attack){
  return '<div class="recordDetails">'+facts(t,true)+'<p>'+rich(t.description??'')+'</p></div>'
}

function inlineEditor(list:HTMLElement,title:string,content:string){
  const focus=document.activeElement,scroll=window.scrollY
  const editor=document.createElement('div')
  editor.className='catalogModal inlineEditor'
  editor.innerHTML='<h2>'+clean(title)+'</h2><div class="modalBody">'+content+'</div>'
  list.hidden=true
  list.after(editor)
  window.scrollTo(0,0)
  return Object.assign(editor,{close(){
    editor.remove()
    list.hidden=false
    if(focus instanceof HTMLElement&&focus.isConnected)focus.focus({preventScroll:true})
    else list.querySelector('input')?.focus({preventScroll:true})
    window.scrollTo(0,scroll)
  }})
}
export function editRecord(page:number,kind:number,original:Entry|undefined,commit:(e:Entry)=>string|Promise<string>,data?:Records,list?:HTMLElement){
  const elements=availableElements(data)
  const attack=page===-1,ritual=page===1,gear=page===2,weapon=gear&&kind===0
  const title=attack?'Novo Ataque':ritual?'Novo Ritual':gear?['Nova Arma','Nova Munição','Nova Proteção','Novo Item','Novo Item Amaldiçoado'][kind]:'Nova Habilidade'
  const item:Entry=original?structuredClone(original):entry(title,kind)
  if(!original&&gear&&kind===4)item.category=2
  let body=original?(attack?item.description:description(item,page)):''
  const fields={...item.fields}
  if(weapon&&!item.fields&&body.startsWith('Armas ')){
    const [block,...rest]=body.split('\n\n')
    const [style,...specs]=block.split(' · ')
    const [proficiency,type,grip]=style.split(' - ')
    if(proficiency&&type&&grip){
      fields.Proficiência=proficiency
      fields.Tipo=type
      fields.Empunhadura=grip
      const remaining:string[]=[]
      for(const spec of specs){
        const [label,value]=spec.split(': ')
        if(label==='Tipo')fields['Tipo de Dano']=value
        else if(label==='Alcance')fields.Alcance=value
        else if(label==='Dano alternativo')fields['Dano secundário']=value
        else if(label!=='Munição')remaining.push(spec)
      }
      body=[remaining.join(' · '),...rest].filter(Boolean).join('\n\n')
    }
  }
  if(gear&&kind===4&&body.startsWith('MORTE\n\n')){
    fields.Elemento='Morte'
    body=body.slice(7)
  }
  if(ritual&&!item.fields){
    const [block,...rest]=body.split('\n\n')
    const [badge,...lines]=block.split('\n')
    const m=badge.match(/^(SANGUE|MORTE|CONHECIMENTO|ENERGIA|MEDO|VARIA) ([1-4])$/)
    if(m&&lines.every(l=>/^(Execução|Alcance|Área|Alvo|Duração|Efeito|Resistência):/.test(l))){
      fields.Elemento=m[1][0]+m[1].slice(1).toLowerCase()
      fields.Círculo=m[2]
      for(const l of lines)fields[l.split(':')[0]]=l.slice(l.indexOf(':')+1).trim()
      body=rest.join('\n\n')
    }
  }
  const field=(key:string,value='',width=174,type='text',options?:string[])=>{
    const selected=fields[key]??value
    const control=options?'<select>'+[...new Set([...options,selected])].filter(Boolean).map(v=>'<option '+(v===selected?'selected':'')+'>'+clean(v)+'</option>').join('')+'</select>':
      '<input maxlength="100" type="'+type+'" value="'+clean(selected)+'">'
    return '<label style="width:'+width+'px">'+key+control.replace(/^<(input|select)/,'<$1 name="'+key+'" '+(key.endsWith('*')?'required':''))+'</label>'
  }
  const select=(key:string,values:string[],width=125,value=values[0])=>field(key,value,width,'text',values)
  const line=(...items:string[])=>'<div class="editLine">'+items.join('')+'</div>'
  const element=select('Elemento',[...elements,'Medo','Varia'])
  const range=select('Alcance',['-','Pessoal','Toque','Curto','Médio','Longo','Extremo','Ilimitado'],130,ritual?'Pessoal':'-')
  const types=['Balístico','Corte','Impacto','Perfuração','Fogo','Frio','Eletricidade','Químico','Mental',...elements,'Medo','Outro']
  const crit=item.critical.match(/^(?:(\d+)\s*\/?\s*)?(?:[x×](\d+))?$/i)
  const extra=attack?'Dano extra':''
  let html=line(field('Nome*',item.name,300),gear&&kind===4?element:'')
  if(page===0)html+='<div class="editLine abilityFields"></div>'
  if(weapon)html+=line(select('Proficiência',['Armas Simples','Armas Táticas','Armas Pesadas'],145),select('Tipo',['Corpo a Corpo','Arma de Disparo','Arma de Fogo'],150),select('Empunhadura',['Leve','Uma Mão','Duas Mãos']))
  if(attack||weapon){
    html+=line(field('Dano*',item.rolls[0]||'1d4',100),weapon?field('Dano secundário','',120):'',field('Crítico*',crit?.[1]||'20',65,'number'),field('Multiplicador*',crit?.[2]||'2',106,'number'))
    html+=line(attack?field('Ataque Bônus','0',108,'number'):'',select('Tipo de Dano',types))
    if(attack)html+=line(range,select('Perícia',[...skills,'Nenhuma'],145,'Luta'),select('Atributo Dano',['Nenhum',...attributes],130,original?'Nenhum':'Força'))
  }
  if(weapon)html+=line(field('Dano extra','',220),'<small>Separe os danos com vírgula, por exemplo 1d6, 2d4+1.</small>')
  if(ritual)html+=line(element,select('Círculo',['1','2','3','4'],65),field('Execução','Padrão'),range)+line(field('Área'),field('Alvo'),field('Duração'))+line(field('Efeito'),field('Resistência'))+line(...['Dados','Dados Discente','Dados Verdadeiro'].map((k,i)=>field(k,item.rolls[i])))
  if(gear)html+=line(weapon?range:'',kind===2?field('Defesa*',protection(item).replace('+','')||'1',82,'number'):'',select('Categoria*',categories,90,categories[item.category]),field('Espaços*',String(item.spaces),80,'number'),field('Quantidade',String(item.quantity),96,'number'),kind===3?select('Tag',['Acessórios','Explosivos','Itens Operacionais','Itens Paranormais','Outro'],165):'')
  if(weapon||gear&&kind===1){
    const types=['Balas curtas','Balas longas','Cartuchos','Flechas','Combustível','Foguete']
    const ammo=types.find(t=>norm(t)===norm(weapon?ammoType(item):item.name))
    html+=line(select('Munição',['Nenhuma',...types],155,ammo??'Nenhuma'),weapon?
      select('Disparo',['Normal','Automático'],140,automatic({...item,extras:[]})?'Automático':'Normal'):select('Calibre',['Normal','Grosso']))
  }
  if(gear&&kind===2)html+=line(select('Proteção',['Leve','Pesada','Escudo'],145,armorType(item)))
  if(gear&&kind<4)html+='<section class="improvements"></section>'
  if(gear&&(kind===3||linkedGear.includes(item.name)))html+=line(select('Perícia vinculada',['Nenhuma',...skills.filter(s=>item.name==='Manual Operacional'||(s!=='Luta'&&s!=='Pontaria'))],200))
  if(gear)html+='<details class="gearAdjust" '+(adjustmentSuffixes.some(s=>fields['Ajuste'+s])?'open':'')+'><summary>Ajustes adicionais ao equipar</summary>'+
    '<small>Use valores positivos para bônus e negativos para penalidades. Ataque e dano afetam '+(weapon?'apenas esta arma':'todos os ataques')+'.</small>'+
    adjustmentSuffixes.map(s=>line(select('Ajuste'+s,['Nenhum','Defesa','Bloqueio','Esquiva','PV','Sanidade','PE','Deslocamento','PE por turno','Ataque','Dano',...skills],200),field('Valor'+s,'0',95,'number'))).join('')+'</details>'
  if(extra)html+='<div class="extraHead">'+extra+'<button type="button" class="primary" aria-label="Adicionar '+extra.toLowerCase()+'">Adicionar</button></div><div class="extraList"></div>'
  const heading=original?'Editar '+title.split(' ').slice(1).join(' '):title
  const content='<form class="entryForm">'+html+
    '<div>Imagem</div><input hidden type="file" accept="image/png,image/jpeg,image/webp"><button type="button" class="pick" aria-label="Escolher imagem"></button><button type="button" class="clearPic">Remover imagem</button>'+
    '<div class="descriptionHost">Descrição</div></form>'
  const modal=list?inlineEditor(list,heading,content):popup(heading,content)
  modal.classList.add('entryEditor')
  modal.insertAdjacentHTML('beforeend','<div class="editFoot"><span role="alert"></span><button>Cancelar</button><button class="primary">'+(original?'Salvar':'Adicionar')+'</button></div>')
  const form=modal.querySelector('form')!,error=modal.querySelector('span[role=alert]')!
  const save=modal.querySelector<HTMLButtonElement>('.editFoot .primary')!
  modal.querySelector<HTMLButtonElement>('.editFoot button')!.onclick=()=>modal.close()
  save.onclick=()=>form.requestSubmit()
  const input=(k:string)=>form.elements.namedItem(k) as HTMLInputElement
  const readAbility=page===0?abilityFields(form.querySelector('.abilityFields')!,item,elements):undefined
  const readMods=gear&&kind<4?improvements(form,item,data):undefined
  for(const [k,min,max,step] of [...adjustmentSuffixes.map(s=>['Valor'+s,-999,999,1] as const),['Defesa*',-999,999,1],['Espaços*',0,999,.1],['Quantidade',1,999,1],['Crítico*',1,20,1],['Multiplicador*',1,100,1]] as const){
    if(input(k))Object.assign(input(k),{min,max,step,required:true})
  }
  const addExtra=(v='')=>{
    const list=form.querySelector('.extraList')!
    if(list.children.length>=30){error.textContent='Limite de 30 linhas.';return}
    const row=document.createElement('div')
    row.innerHTML='<input aria-label="'+extra+'" placeholder="'+(attack?'Ex. 1d6':'Nome da melhoria')+'" maxlength="150" value="'+clean(v)+'"><button type="button" aria-label="Remover linha">×</button>'
    row.querySelector('button')!.onclick=()=>row.remove()
    list.append(row)
    if(!v)row.querySelector('input')!.focus()
  }
  if(extra){
    form.querySelector<HTMLButtonElement>('.extraHead button')!.onclick=()=>addExtra()
    item.extras?.forEach(v=>addExtra(v))
  }
  const file=form.querySelector<HTMLInputElement>('[type=file]')!,pick=form.querySelector<HTMLButtonElement>('.pick')!,clear=form.querySelector<HTMLButtonElement>('.clearPic')!
  const picture=()=>{
    pick.innerHTML=item.image?'<img src="'+clean(item.image)+'" alt="">':icon('user')
    clear.hidden=!item.image
  }
  picture()
  clear.onclick=()=>{delete item.image;picture()}
  pick.onclick=()=>file.click()
  file.onchange=async()=>{
    const f=file.files?.[0]
    if(!f)return
    save.disabled=pick.disabled=clear.disabled=true
    try{
      const bitmap=await createImageBitmap(f)
      const canvas=document.createElement('canvas')
      const scale=Math.min(1,256/Math.max(bitmap.width,bitmap.height))
      canvas.width=Math.max(1,Math.round(bitmap.width*scale))
      canvas.height=Math.max(1,Math.round(bitmap.height*scale))
      canvas.getContext('2d')!.drawImage(bitmap,0,0,canvas.width,canvas.height)
      bitmap.close()
      const image=canvas.toDataURL('image/webp',.8)
      if(image.length>100000)throw Error()
      item.image=image
      picture()
      error.textContent=''
    }catch{error.textContent='Escolha uma imagem válida e menor.'}
    finally{file.value='';save.disabled=pick.disabled=clear.disabled=false}
  }
  const readDescription=descriptionEditor(form.querySelector('.descriptionHost')!,body)
  form.onsubmit=async ev=>{
    ev.preventDefault()
    if(save.disabled)return
    const values=Object.fromEntries(new FormData(form)) as Record<string,string>
    const take=(k:string)=>{const v=values[k]?.trim();delete values[k];return v}
    item.name=take('Nome*')
    item.description=readDescription()
    if(!item.name||item.description.length>20000){error.textContent='Confira nome e descrição.';return}
    if(weapon||attack){
      item.rolls[0]=take('Dano*')
      if(!item.rolls[0]){error.textContent='Informe o dano.';return}
      item.critical=take('Crítico*')+'/x'+take('Multiplicador*')
      if(original&&!crit&&item.critical==='20/x2')item.critical=original.critical
    }
    if(ritual)item.rolls=['Dados','Dados Discente','Dados Verdadeiro'].map(take)
    if(gear){
      item.category=categories.indexOf(take('Categoria*'))
      item.quantity=Number(take('Quantidade'))
      item.spaces=Number(take('Espaços*'))
    }
    for(const s of adjustmentSuffixes)if(values['Ajuste'+s]==='Nenhum'){delete values['Ajuste'+s];delete values['Valor'+s]}
    item.fields=readAbility?readAbility(values):values
    if(readMods){
      try{item.extras=readMods()}catch(err){error.textContent=(err as Error).message;return}
      item.modes=item.modes?.filter(key=>modesFor(item).some(([k])=>key===k))
    }
    if(extra)item.extras=Array.from(form.querySelectorAll<HTMLInputElement>('.extraList input'),el=>el.value.trim()).filter(Boolean)
    if(weapon||attack){
      try{
        const extraRolls=weapon?values['Dano extra']?.split(','):item.extras
        for(const s of [item.rolls[0],values['Dano secundário'],...extraRolls??[]])if(s?.trim())rollSum(s,1,()=>0)
      }catch(err){error.textContent=String(err);return}
    }
    save.disabled=true
    let msg
    try{msg=await commit(item)}catch(err){msg=String(err)}finally{save.disabled=false}
    if(msg)error.textContent=msg
    else modal.close()
  }
  input('Nome*').select()
}

function card(e:Entry,i:number,page:number,open:boolean,data:Records){
  const weapon=page===2&&e.kind===0
  return `<div class="record" data-index="${i}"><details ${open?'open':''}>
    <summary>${summary(e,page,data)}</summary>
    ${page===2&&conditionLabel(e)?`<label class="condition"><input data-key="activeEffect" type="checkbox" ${e.equipped?'':'disabled'} ${e.activeEffect?'checked':''}> ${clean(conditionLabel(e)!)}</label>`:''}
    ${page===2?itemControls(e):''}
    <div class="readRecord">${detailView(e,page,data)}
    <div class="recordActions">${e.autoPath?'<small>Automático · Trilha</small>':button('remove','Remover','danger')}${weapon?button('roll0',icon('dice')+' Dano'):''}${e.bookEntry&&canEditBook(e.bookEntry)?button('sourceEdit','Editar no livro','editLink'):''}${e.autoPath?'':button('edit',e.bookEntry?'Editar na ficha':'Editar','editLink')}</div></div>
    </details><div class="variants">${rolls(e,page)}</div>
    ${page===2?`<input class="equipped" type="checkbox" data-key="equipped" aria-label="Equipado" title="Equipado" ${e.equipped?'checked':''}>`:''}</div>`
}
export function mountPanels(a:Sheet,onChange:()=>void,roll:(formula:string)=>void,notify:(msg:string)=>void,library:Sheet[],powersChanged:(previous:ReturnType<typeof base>)=>void){
  const data=a.records
  const updates:Array<()=>void>=[]
  document.querySelectorAll<HTMLElement>('.collection').forEach((root,page)=>{
    const list=data.lists[page]
    const notesTitle=page===2?'Notas de inventário':'Notas de '+labels[page]
    const find=<T extends HTMLElement=HTMLElement>(selector:string)=>root.querySelector<T>(selector)!
    root.innerHTML=`<div class="row"><input type="search" placeholder="Filtrar ${labels[page]}" class="find"><button type="button" data-op="catalog" class="primary" aria-haspopup="dialog">Adicionar</button></div>
      ${page===1?`<label class="ritual">DT de rituais ${num('dt','DT de rituais',data.dt)}</label>`:''}
      ${page===2?inventory(a):button('new3',page?'Novo Ritual':'Nova Habilidade','createRecord')}
      <div class="entries"></div>
      <details class="legacy" ${a.texts[page]?'open':''}><summary>${notesTitle}</summary></details>`
    const notes=find('.legacy')
    const readNotes=descriptionEditor(notes,a.texts[page],notesTitle)
    notes.oninput=()=>{
      a.texts[page]=readNotes()
      onChange()
    }
    const filter=find<HTMLInputElement>('.find')
    let affinity=data.affinity,automatic=data.rules?.trueAffinity
    function update(){
      if(page===0&&(affinity!==data.affinity||automatic!==data.rules?.trueAffinity)){
        automatic=data.rules?.trueAffinity
        affinity=data.affinity
        root.querySelectorAll<HTMLElement>('.record').forEach((row,i)=>{
          if(!elementOf(list[i]))return
          row.querySelector('summary')!.innerHTML=summary(list[i],page,data)
          row.querySelector('.recordDetails')!.outerHTML=detailView(list[i],page,data)
        })
      }
      if(page===1){
        const dt=find<HTMLInputElement>('[data-key=dt]')
        const trail=trailEffects(a)
        dt.placeholder=String(ritualDT({...data,dt:null},a.turn,trail.stats[3])+trail.dt)
        dt.title='Automática se vazio · 10 + PE por turno + Presença + bônus de trilha'
        if(!root.querySelector('.trailDT'))dt.parentElement!.insertAdjacentHTML('beforeend','<output class="trailDT"></output>')
        find('.trailDT').textContent=trail.dt&&data.dt!=null?'Total '+(data.dt+trail.dt):''
      }
      if(page!==2)return
      const trail=trailEffects(a)
      const {grade,count,load,max,bag}=trail.inventory
      root.querySelectorAll<HTMLElement>('.record summary').forEach((el,i)=>{
        el.querySelector('.trailCategory')?.remove()
        const category=trail.category(list[i])
        if(category!==itemCategory(list[i])||category>4||list[i].kind===0&&category!==list[i].category)el.insertAdjacentHTML('beforeend','<small class="trailCategory">Categoria efetiva '+(categories[category]??(category+' · acima de IV'))+'</small>')
      })
      const rank=find<HTMLSelectElement>('[data-key=rank]')
      rank.options[0].textContent=a.rank?'Automática':grade.name
      rank.title='Automática pelo prestígio ou escolha manual'
      find('.credit').textContent=grade.credit
      const weight=find('.weight')
      weight.textContent=String(load)
      weight.classList.toggle('excess',load>max)
      const cap=find<HTMLInputElement>('[data-key=capacity]')
      cap.placeholder=String(max)
      if(!root.querySelector('.trailCapacity'))cap.parentElement!.insertAdjacentHTML('beforeend','<output class="trailCapacity"></output>')
      find('.trailCapacity').textContent=data.capacity!=null&&data.capacity!==max?'Total '+max:''
      cap.title=bag?'Mochila Militar · +2 espaços':'Apague o valor para calcular pela Força'
      root.querySelectorAll('.quota output').forEach((box,i)=>{
        box.textContent=String([...grade.limits,...count][i])
        box.classList.toggle('excess',i>=4&&count[i-4]>grade.limits[i-4])
      })
      const over=categories.slice(1).filter((c,i)=>count[i]>grade.limits[i])
      find('.alerts').textContent=[bag?'Mochila Militar · capacidade total '+max:'',over.length?'Acima do limite nas categorias '+over.join(', '):'',load>max?'Carga excedida':''].filter(Boolean).join(' · ')
    }
    updates.push(page===0?()=>{if(syncTrail(a))render();else update()}:update)
    function applyFilter(){
      const query=fold(filter.value.trim())
      root.querySelectorAll<HTMLElement>('.record').forEach((el,i)=>{
        const e=list[i]
        el.hidden=!fold(e.name+(page===0?' '+abilityLabel(e):'')).includes(query)
      })
    }
    function render(open=-1){
      find('.entries').innerHTML=list.map((e,i)=>card(e,i,page,i===open,data)).join('')
      applyFilter()
      update()
    }
    render()
    root.oninput=ev=>{
      const el=ev.target as HTMLInputElement
      if(el===filter)return applyFilter()
      const key=el.dataset.key
      if(!key)return
      const row=el.closest<HTMLElement>('.record')
      const previous=page===2?base(a):null
      if(row){
        const item=list[Number(row.dataset.index)]
        if(key==='mode'){
          const modes=new Set(item.modes)
          if(el.checked)modes.add(el.value)
          else modes.delete(el.value)
          item.modes=[...modes]
        }
        if(key==='recentDamage')item.recentDamage=Math.min(9999,Math.max(0,Math.trunc(Number(el.value))))
        if(key==='equipped'){
          item.equipped=el.checked
          const usage=row.querySelector<HTMLFieldSetElement>('.modUsage')
          if(usage)usage.disabled=!item.equipped
          if(!item.equipped){
            item.modes=[];item.recentDamage=0
            usage?.querySelectorAll<HTMLInputElement>('input').forEach(c=>{if(c.type==='checkbox')c.checked=false;else c.value='0'})
          }
          const toggle=row.querySelector<HTMLInputElement>('[data-key=activeEffect]')
          if(toggle){
            toggle.disabled=!item.equipped
            if(!item.equipped)toggle.checked=item.activeEffect=false
          }
        }
        if(key==='activeEffect'){
          item.activeEffect=el.checked
          if(el.checked&&item.name==='Manual Operacional'){
            for(const other of a.records.lists[2])if(other!==item&&other.name===item.name)other.activeEffect=false
            render()
          }
        }
      }else if(key==='rank')a.rank=el.value
      else if(key==='prestige')data.prestige=Number(el.value)
      else if(key==='dt'||key==='capacity')data[key]=el.value===''?null:Number(el.value)
      if(previous)powersChanged(previous)
      onChange()
      update()
    }
    root.onclick=ev=>{
      const b=(ev.target as Element).closest<HTMLButtonElement>('button[data-op]')
      if(!b)return
      const op=b.dataset.op!
      const n=Number(op.match(/\d+$/)?.[0])
      const index=Number(b.closest<HTMLElement>('.record')?.dataset.index)
      if(op==='effect')return roll(b.dataset.roll!)
      if(op==='sourceEdit'){
        void import('../books/admin.ts').then(m=>m.editSource(list[index].bookEntry!)).catch(err=>notify(String(err)))
      }else if(op==='catalog'){
        openCatalog(page,[a,...library],e=>{
          if(page===0){
            const previous=base(a)
            if(list.some(item=>item.autoPath&&item.name===e.name))return 'Poder já concedido pela trilha.'
            delete e.autoPath
            const error=addAbility(data,e)
            if(error)return error
            if(elementOf(e))powersChanged(previous)
          }else{
            if(list.length>=500)return 'Limite de 500 registros nesta aba.'
            const before=page===2?base(a):null
            list.unshift(e)
            if(before)powersChanged(before)
          }
          filter.value=''
          render()
          onChange()
          return page===0&&powerRank(data,e)===2?'Afinidade ativada · '+e.name:'Adicionado à ficha · '+e.name
        })
      }else if(op.startsWith('new')||op==='edit'){
        const original=op==='edit'?list[index]:undefined
        if(!original&&list.length>=500)return notify('Limite de 500 registros nesta aba.')
        editRecord(page,original?.kind??n,original,async item=>{
          const previous=page===2||page===0&&(elementOf(item)||elementOf(original??''))?base(a):null
          const size=list.length
          if(original){
            if(!original.bookEntry&&(original.templateId||!fromCatalog(original,page))){
              try{
                const templates=readLibrary()
                if(updateTemplate(templates,page,original,item)){
                  await saveLibrary(templates)
                  notify(item.name+' atualizado em Personalizados.')
                }
              }catch(err){return 'Não foi possível atualizar Personalizados. '+String(err)}
            }
            list[index]=item
            applyTemplates(a,readLibrary())
          }
          else if(page===0){
            const message=addAbility(data,item)
            if(message)return message
          }else list.unshift(item)
          if(!original&&list.length>size){
            try{
              const templates=readLibrary()
              const added=addTemplate(templates,page,item)
              list[0].templateId=findTemplate(templates[page],page,item)?.templateId
              if(added){
                await saveLibrary(templates)
                notify(item.name+' também foi salvo em Personalizados.')
              }
            }catch(err){
              notify('Adicionado à ficha, mas não foi possível salvar em Personalizados. '+String(err))
            }
          }
          if(previous)powersChanged(previous)
          filter.value=''
          render(original?index:-1)
          onChange()
          return ''
        },data)
      }else if(op==='remove'){
        const item=list[index]
        const power=page===0&&elementOf(item)
        const downgrade=power&&item.quantity>1
        if(item.name&&!confirm(downgrade?'Remover a segunda aquisição deste poder?':'Remover '+item.name+' desta ficha?'))return
        const previous=page===2||power?base(a):null
        if(downgrade)item.quantity--
        else list.splice(index,1)
        if(page===0)syncTrail(a)
        if(previous)powersChanged(previous)
        render()
        onChange()
      }else if(op.startsWith('roll'))roll(list[index].rolls[n])
    }
  })
  return ()=>updates.forEach(fn=>fn())
}
export function popup(title:string,content:string){
  const modal=document.createElement('dialog')
  modal.className='catalogModal'
  modal.setAttribute('aria-label',title)
  modal.innerHTML=`<div class="modalTitle"><h2>${title}</h2><button aria-label="Fechar">${icon('close')}</button></div><div class="modalBody">${content}</div>`
  modal.querySelector('button')!.onclick=()=>modal.close()
  modal.onclose=()=>modal.remove()
  modal.addEventListener('click',ev=>{if(ev.target===modal)modal.close()})
  document.body.append(modal)
  modal.showModal()
  return modal
}
function preview(e:Entry,page:number){
  if(page===0){
    const label=abilityLabel(e)
    return clean(e.name)+(label?'<span class="powerTag">'+clean(label)+'</span>':'')
  }
  if(page!==2)return clean(e.name)
  const parts=e.description.split('\n\n')[0].split(' · ')
  const style=parts[0].startsWith('Armas ')?parts.shift():''
  const stats=['Categoria: '+(categories[itemCategory(e)]??itemCategory(e))]
  if(protection(e))stats.unshift('Defesa: '+protection(e))
  if(e.kind===0)stats.push('Dano: '+e.rolls[0]+(parts.find(p=>p.startsWith('Dano alternativo: '))?.replace('Dano alternativo: ',' /')||''),'Crítico: '+e.critical)
  if(style)stats.push(...parts.filter(p=>/^(Alcance|Tipo):/.test(p)))
  stats.push('Espaços: '+spaces(e))
  if(style)stats.push(...parts.filter(p=>p.startsWith('Munição:')))
  return clean(e.name)+(fromHorror(e)?'<span class="powerTag">Sobrevivendo ao Horror</span>':'')+' <small>'+clean(style||'')+'</small><div class="specs">'+stats.map(s=>{
    const i=s.indexOf(':')+1
    return '<span><span class="specName">'+clean(s.slice(0,i))+'</span><span>'+clean(s.slice(i).trim())+'</span></span>'
  }).join('')+'</div>'
}
let accountLibrary:Entry[][]=[[],[],[]]
let persist:(lists:Entry[][])=>Promise<void>
export function connectLibrary(lists:Entry[][],write:(next:Entry[][])=>Promise<void>){
  accountLibrary=lists
  persist=write
}
export function replaceLibrary(lists:Entry[][]){accountLibrary=lists}
export function readLibrary(){return structuredClone(accountLibrary)}
export async function saveLibrary(lists:Entry[][]){
  if(!validRecords({...records(),lists}))throw Error('Confira os campos e o limite de 500 registros por aba.')
  for(const list of lists)for(const e of list)e.templateId??=crypto.randomUUID()
  await persist(lists)
  accountLibrary=structuredClone(lists)
}
export function customLibrary(modal:HTMLElement,page:number){
  const itemTypes=['Arma','Munição','Proteção','Item geral','Item amaldiçoado']
  modal.classList.add('catalogModal','collectionPage')
  modal.innerHTML=`
    <div class="libraryTools"><label class="lookup">${icon('search')}<input type="search" placeholder="Buscar" aria-label="Buscar personalizados"></label>
    <select aria-label="Filtrar por tipo de item"><option value="-1">Todos os tipos</option>${opts(itemTypes,-1)}</select><button class="primary"></button></div>
    <div class="itemChoices" hidden>${itemTypes.map((v,i)=>'<button data-create="'+i+'">+ '+v+'</button>').join('')}</div>
    <p>Edições atualizam todas as fichas vinculadas à sua conta. Cada ficha mantém a quantidade e o estado de uso.</p>
    <output aria-live="polite"></output><div class="results"></div>`
  let lists=readLibrary()
  const choices=modal.querySelector<HTMLElement>('.itemChoices')!
  const input=modal.querySelector('input')!,kind=modal.querySelector('select')!
  const create=modal.querySelector<HTMLButtonElement>('.libraryTools button')!
  const results=modal.querySelector<HTMLElement>('.results')!
  function render(){
    kind.hidden=page!==2
    create.textContent=['Nova habilidade','Novo ritual','Novo item'][page]
    const query=fold(input.value.trim())
    const visible=lists[page].map((e,i)=>({e,i}))
      .filter(({e})=>page!==2||kind.value==='-1'||e.kind===Number(kind.value))
      .filter(({e})=>fold(e.name+' '+e.description+' '+Object.values(e.fields??{}).join(' ')).includes(query))
      .sort((a,b)=>byName(a.e,b.e))
    modal.querySelector('output')!.textContent=visible.length+' de '+lists[page].length+' '+labels[page]
    results.innerHTML=visible.map(({e,i})=>
      `<div class="catalogItem"><details><summary><div>${preview(e,page)}</div></summary>${detailView(e,page,records())}</details>
      <div class="libraryOps"><button data-edit="${i}">Editar</button><button data-remove="${i}">Excluir</button></div></div>`).join('')||
      '<p>'+(input.value||lists[page].length?'Nenhum resultado para estes filtros.':'Você ainda não criou '+labels[page]+'.')+'</p>'
  }
  async function change(index:number,item?:Entry){
    try{
      if(JSON.stringify(readLibrary())!==JSON.stringify(lists))return 'A biblioteca mudou em outra aba. Reabra Personalizados.'
      const next=structuredClone(lists)
      if(!item)next[page].splice(index,1)
      else if(index<0){
        if(!addTemplate(next,page,item))return 'Já existe um modelo idêntico.'
      }else updateTemplate(next,page,next[page][index],item)
      await saveLibrary(next)
      lists=next
      input.value=''
      if(item)kind.value='-1'
      choices.hidden=true
      create.setAttribute('aria-expanded','false')
      render()
      return ''
    }catch(err){return 'Não foi possível salvar. '+String(err)}
  }
  kind.onchange=render
  input.oninput=render
  const open=(type:number,index=-1)=>editRecord(page,type,lists[page][index],e=>change(index,e),undefined,modal)
  if(page===2){
    create.setAttribute('aria-expanded','false')
    choices.querySelectorAll('button').forEach((b,i)=>b.onclick=()=>open(i))
    create.onclick=()=>{
      choices.hidden=!choices.hidden
      create.setAttribute('aria-expanded',String(!choices.hidden))
    }
  }else create.onclick=()=>open(3)
  results.onclick=async ev=>{
    const b=(ev.target as Element).closest('button')
    if(!b)return
    const i=Number(b.dataset.edit??b.dataset.remove),item=lists[page][i]
    if(b.dataset.edit!==undefined)open(item.kind,i)
    else if(confirm('Excluir '+item.name+' da biblioteca? As cópias nas fichas serão mantidas.')){
      const error=await change(i)
      if(error)alert(error)
    }
  }
  render()
}
function openCatalog(page:number,library:Sheet[],add:(e:Entry)=>string){
  const custom=readLibrary()[page]
  const title=['Habilidades','Rituais','Itens'][page]
  const mine=['Minhas Habilidades','Meus Rituais','Meus Itens'][page]
  const modal=popup('Adicionar '+title,`
    <div class="filters"></div>
    <label class="lookup">${icon('search')}<input type="search" placeholder="Buscar" aria-label="Buscar"></label>
    <div class="feedback" role="status"></div><div class="results"></div>`)
  const filters=modal.querySelector<HTMLElement>('.filters')!
  const input=modal.querySelector('input')!
  const results=modal.querySelector<HTMLElement>('.results')!
  const feedback=modal.querySelector('.feedback')!
  let personal=0,group=0,sub=0,source=0,statusFilter=0
  const data=library[0].records
  const elements=availableElements(data)
  const sections=[...elements,'Outros']
  const expanded=!!data.rules?.newElements
  const sourcesList=expanded&&page===1?[...bookNames,'Novos Elementos']:bookNames
  const filterGroups=expanded&&page===1?[...groups[1],...elements.slice(4)]:groups[page]
  const ritualMatches=(e:Entry)=> (!group||e.fields?.Elemento===filterGroups[group]||
    e.description.startsWith(filterGroups[group]+' · ')||group<groups[1].length&&matches(e,1,group,0))&&
    (!sub||e.fields?.Círculo===String(sub)||e.description.includes(sub+'º Círculo'))
  const paranormal=()=>page===0&&!personal&&group===4
  const bookLabel=(e:Entry)=>unionPowers.includes(e)||unionRituals.includes(e)?'<span class="powerTag">Novos Elementos · opcional</span>':!personal&&page===0&&fromHorror(e)?'<span class="powerTag">Sobrevivendo ao Horror</span>':''
  function powerRow(e:Entry,i:number,expanded=false){
    const {element,count,active,canUpgrade}=powerStatus(data,e)
    const disabled=!!(element&&count&&!canUpgrade)
    const label=active?'Afinidade ativa':canUpgrade?'Adquirido · Pode ativar afinidade':
      count>1&&element?'Adquirido × 2 · Afinidade inativa':count?'Adquirido':''
    const action=canUpgrade?'Ativar afinidade de ':disabled?'Já adquirido · ':'Adicionar '
    const hint=disabled&&!active?'Selecione '+element+' na ficha para '+(count>1?'reativar a afinidade.':'adquirir novamente.'):action+e.name
    return `<div class="catalogItem powerRow"><details ${expanded?'open':''}>
      <summary><div>${clean(e.name)}${bookLabel(e)}${label?`<span class="ownership ${canUpgrade?'available':active?'activated':''}">${label}</span>`:''}</div></summary>
      ${detailView(e,page,data,true)}
      </details><button class="primary" data-add="${i}" aria-label="${action+clean(e.name)}" title="${clean(hint)}" ${disabled?'disabled':''}>${disabled?'✓':icon('plus')}</button></div>`
  }
  function personalEntries(){
    const entries=library.flatMap(s=>s.records?.lists[page]??[]).filter(e=>e.name.trim())
    const distinct=new Map(entries.map(e=>[templateKey(e,page),e]))
    return Array.from(distinct.values())
  }
  let saved:Entry[]=[]
  let visible:Entry[]=[]
  function draw(){
    const q=fold(input.value.trim())
    const templates=personal===2||(!personal&&page===1&&source===sourcesList.length)
    const mixed=expanded&&page===1&&source===bookNames.length
    const pool=mixed?[...unionRituals,...custom.filter(e=>isUnion(e.fields?.Elemento))]:
      expanded&&paranormal()&&source===0?[...catalogs[0],...unionPowers,...custom.filter(e=>isUnion(elementOf(e)))]:catalogs[page]
    visible=(templates?[...custom,...catalogs[page].filter(e=>page===1&&e.description.startsWith('Personalizado'))]:personal?saved:pool).filter(e=>{
      if(!expanded&&page!==2&&(isUnion(e.fields?.Elemento)||isUnion(elementOf(e))||page===1&&isUnion(e.description.split(' · ')[0])))return false
      if(templates){
        if(page===0&&group&&e.fields?.Categoria!==abilityKinds[group-1])return false
        if(page===2&&e.kind!==group)return false
        if(page===1&&!ritualMatches(e))return false
        return fold(e.name+' '+e.description+' '+Object.values(e.fields??{}).join(' ')).includes(q)
      }
      if(personal&&page===2&&e.kind!==group)return false
      if(!personal){
        const book=bookMeta.get(e)?.book??Number(fromHorror(e))
        if(page===1){
          if(!mixed&&(source!==book||e.description.startsWith('Personalizado'))||!ritualMatches(e))return false
        }else if(!(paranormal()&&isUnion(elementOf(e))&&(unionPowers.includes(e)||custom.includes(e)))){
          if(source>0&&source-1!==book||!matches(e,page,group,sub))return false
        }
      }
      return fold(e.name+' '+Object.values(e.fields??{}).join(' ')+' '+description(e,page)).includes(q)
    }).sort(byName)
    if(paranormal()){
      const rows=sections.map(()=>[] as string[])
      visible.forEach((e,i)=>{
        const {element,count,canUpgrade}=powerStatus(data,e)
        const section=sections.indexOf(element??'Outros')
        if(section<0||sub&&section!==sub-1)return
        if(statusFilter===1&&!count||statusFilter===2&&!(data.rules?.trueAffinity?powerStatus(data,e).active:canUpgrade))return
        rows[section].push(powerRow(e,i))
      })
      results.innerHTML=rows.map((items,i)=>items.length?
        `<h3 class="powerSection tone${i}">${sections[i]}</h3>${items.join('')}`:'').join('')||
        '<p>'+(statusFilter===2&&!data.affinity?'Escolha uma afinidade na ficha para ativar os benefícios.':'Nenhum poder para estes filtros.')+'</p>'
      return
    }
    results.innerHTML=visible.map((e,i)=>`<div class="catalogItem"><details><summary><div>${preview(e,page)}${bookLabel(e)}</div></summary>
      ${detailView(e,page,library[0].records,true)}
      </details><button class="primary" data-add="${i}" aria-label="Adicionar ${clean(e.name)}">${icon('plus')}</button></div>`).join('')||
      '<p>'+(personal&&!saved.length?'Os registros criados nas suas fichas aparecerão aqui.':'Nenhum resultado para estes filtros.')+'</p>'
  }
  function controls(){
    const bar=(name:string,options:string[],selected:number)=>`<div class="${name}">${options.map((v,i)=>`<button data-filter="${name}" data-value="${i}" aria-pressed="${i===selected}">${clean(v)}</button>`).join('')}</div>`
    const chips=paranormal()?['Todos',...sections]:page===0?(group===3?null:paths[group]):
      page===2?null:
      page===1&&source!==sourcesList.length?['Todos','1º Círculo','2º Círculo','3º Círculo','4º Círculo']:null
    filters.innerHTML=(!personal?bar('sources',page===1?[...sourcesList,'Personalizados']:['Todos',...sourcesList],source):'')+
      bar('segments',page===1?[title,mine]:[title,mine,'Personalizados'],personal)+(!personal||page===2?bar('groups',filterGroups,group):'')+
      (personal===2&&page===0?bar('groups',['Todas',...abilityKinds],group):'')+
      (!personal&&chips?bar('chips',chips,sub):'')+
      (paranormal()?`<div class="powerTools"><span>Afinidade · ${clean(data.affinity||'Nenhuma')}</span>
        ${bar('powerFilters',['Todos os poderes','Adquiridos',data.rules?.trueAffinity?'Afinidade ativa':'Afinidade disponível'],statusFilter)}</div>`:'')
    const sources=filters.querySelector('.sources')
    if(sources&&page===1){
      const note=document.createElement('div')
      note.className='sourceNote'
      note.textContent=sourcesList[source]?'Rituais · '+sourcesList[source]:'Rituais personalizados'
      sources.append(note)
    }
    feedback.textContent=''
    draw()
  }
  filters.onclick=ev=>{
    const b=(ev.target as Element).closest('button')
    if(!b)return
    const value=Number(b.dataset.value)
    if(b.dataset.filter==='groups'||b.dataset.filter==='segments')statusFilter=0
    switch(b.dataset.filter){
      case 'powerFilters':statusFilter=value;break
      case 'segments':
        personal=value
        if(personal===1)saved=personalEntries()
        group=sub=0
        break
      case 'sources':source=value;group=sub=0;break
      case 'groups':group=value;sub=0;break
      case 'chips':sub=value
    }
    controls()
    filters.querySelector<HTMLButtonElement>('[data-filter="'+b.dataset.filter+'"][aria-pressed=true]')?.focus()
  }
  results.onclick=ev=>{
    const b=(ev.target as Element).closest('button')
    if(!b)return
    const e=visible[Number(b.dataset.add)]
    feedback.textContent=add({...structuredClone(e),description:description(e,page),quantity:custom.includes(e)?e.quantity:1,equipped:false,activeEffect:false})
    if(paranormal()){
      const row=b.closest('.catalogItem')!
      if(statusFilter===2)draw()
      else row.outerHTML=powerRow(e,Number(b.dataset.add),row.querySelector('details')!.open)
    }else if(page===0&&elementOf(e)){
      const detail=b.closest('.catalogItem')!.querySelector('.recordDetails')!
      detail.outerHTML=detailView(e,page,library[0].records,true)
    }
  }
  input.oninput=()=>{feedback.textContent='';draw()}
  controls()
  input.focus()
}

