import {trailOptions} from './agents/trail-options.ts'
import type {Records} from '../shared/agents/records.ts'
import {syncTrail,trailsFor} from '../shared/rules/trails.ts'
import {autosave} from './services/autosave.ts'
import {hasMod} from '../shared/rules/modifications.ts'
import {attackExtras,rollSum,testRoll,criticalRange,damageRoll} from '../shared/rules/progression.ts'
import {dicePanel,roll,expression,report} from './agents/dice.ts'
import {toast,esc} from './ui/feedback.ts'
import {readLibrary,saveLibrary,connectLibrary,replaceLibrary} from './agents/panels.ts'
import {showPage} from './ui/pages.ts'
import {addTemplate,collectTemplates} from '../shared/agents/templates.ts'
import {offsets,combatAttacks,type CombatAttack,gearEffects,powerSkillBonus,determination,rulesFor,syncLevel,base,defense,manual,prepare,recalculate} from '../shared/rules/progression.ts'
import {wizard,wheel} from './agents/wizard.ts'
import {mountJournal} from './agents/journal.ts'
import {hiddenRoles,classes,blank,attributes,resources,notes,skills,valid,type Agent,type Sheet} from '../shared/agents/model.ts'
import {readCris} from './agents/import.ts'
import {entry,availableElements,unions,records,validRecords} from '../shared/agents/records.ts'
import {attackInfo,editRecord,popup,mountPanels} from './agents/panels.ts'
import {icon} from './ui/art.ts'
const $=<T extends HTMLElement=HTMLInputElement>(s:string)=>document.querySelector<T>(s)!
const dialog=$<HTMLDialogElement>('dialog')
const btn=(id:string,label:string,key='',style='')=>`<button type="button" data-action="${id}" class="${style}" title="${label}">${key?icon(key):''}${style.includes('square')?'':label}</button>`
const options=(list:(string|number)[],value:string|number='')=>list.map(v=>`<option ${v===value?'selected':''}>${v}</option>`).join('')
let agents:Agent[]=[],draft:Sheet=blank(),dirty=false
function modal(title:string,body:string,wide=false){
  dialog.className=wide?'wide':''
  dialog.innerHTML=`<div class="row head"><h2>${esc(title)}</h2>${btn('close','Fechar','close','square')}</div>${body}`
  if(!dialog.open)dialog.showModal()
  dialog.scrollTop=0
}
let saver:ReturnType<typeof autosave>|undefined
let photoPending=false,closing=false
function markChanged(){
  dirty=true
  saver?.change()
}
async function closeModal(){
  if(closing||photoPending)return
  closing=true
  try{
    if(dirty&&saver)await saver.flush()
    if(dirty&&!confirm('Há alterações não salvas. Descartar e sair?'))return
    saver?.stop()
    saver=undefined
    dirty=false
    openAgent=undefined
    dialog.close()
    delete document.documentElement.dataset.affinity
    dialog.innerHTML=''
  }finally{closing=false}
}
document.addEventListener('visibilitychange',()=>{
  if(document.hidden&&dirty)void saver?.flush()
})
dialog.oncancel=e=>{e.preventDefault();void closeModal()}
const editingPage=()=>document.querySelector('#workspace form[data-edited]')
document.addEventListener('input',ev=>{
  const form=(ev.target as Element).closest('#workspace form')
  if(form)form.setAttribute('data-edited','')
})
window.onbeforeunload=e=>{if(dirty||photoPending||editingPage()){void saver?.flush();e.preventDefault();e.returnValue=true}}
window.addEventListener('pageshow',e=>{if(e.persisted&&!editingPage()&&!dirty)location.reload()})
const dev=document.documentElement.hasAttribute('data-dev')
const online=!dev&&document.documentElement.hasAttribute('data-cloud')
const supportsBooks=online||dev
let accountId:number|string=0,libraryRevision=0
let openAgent:number|undefined
async function request(path:string,method='GET',data?:unknown){
  if(online)return (await import('./services/web.ts')).cloud(path,method,data,accountId)
  const res=await fetch('/api/'+path,{method,headers:{'Content-Type':'application/json','X-Veu-User':String(accountId)},body:JSON.stringify(data)})
  const result=await res.json()
  if(res.status===401&&accountId){
    saver?.stop()
    dirty=false
    location.reload()
  }
  if(!res.ok)throw Error(result)
  return result
}
function api(method='GET',data?:unknown,id?:number){
  return request('agents'+(id?'/'+id:''),method,data)
}
async function createAgent(a:Sheet){
  const {ids}=await api('POST',a)
  const row:Agent={...structuredClone(a),registered:a.registered??new Date().toISOString(),id:ids[0],version:1}
  agents.unshift(row)
  reset()
  return row
}
async function refresh(){
  agents=await api()
  render()
}
$('nav').innerHTML=`<strong>${icon('eye')}VÉU</strong>${btn('home','Agentes','user','active')}${btn('customLibrary','Personalizados')}${btn('dice','Dados','dice')}<span></span>${btn('backup','Backup','backup')}${btn('logout','Sair')}`
$('main').innerHTML=`<div class="agentTitle"><h1>Agentes <span id="count" aria-live="polite"></span></h1>
<div class="agentActions">${btn('import','Importar','upload')}${btn('new','+ Novo agente','','primary')}</div></div>
<div id="filters" class="row">
<label class="search">${icon('search')}<input type="search" id="search" placeholder="Buscar agente, origem ou trilha" aria-label="Buscar agente"></label>
<select id="role" aria-label="Filtrar classe"><option value="">Todas as classes</option>${options(classes)}</select>${btn('favorites','Favoritos','star','square')}<div class="switch">${btn('grid','Grade','grid','square active')}${btn('list','Lista','list','square')}</div></div>
<section class="roster"></section>`
$('#search').oninput=render
$('#role').onchange=render
function render(){
  const query=$('#search').value.trim().toLowerCase()
  const list=agents.filter(a=>(!$('#role').value||a.role===$('#role').value)&&
    (!$('[data-action=favorites]').classList.contains('active')||a.favorite)&&
    [a.name,a.player,a.campaign,a.origin,a.path].join(' ').toLowerCase().includes(query))
  $('#count').textContent=list.length===agents.length?String(list.length):list.length+'/'+agents.length
  $('section').innerHTML=list.map(a=>{
    const date=a.registered?'Registrado em '+new Date(a.registered).toLocaleDateString('pt-BR',{dateStyle:'short'}):'Registro sem data'
    const initials=a.name.trim().split(/\s+/).slice(0,2).map(s=>s.charAt(0)).join('').toUpperCase()
    const hp=Math.max(0,Math.min(100,a.current[0]*100/Math.max(1,a.max[0])))
    return `<article data-id="${a.id}" data-role="${esc(a.role)}">
      <div class="identity"><span class="agentPortrait" aria-hidden="true">${a.portrait?`<img alt="" src="${a.portrait}">`:esc(initials)}</span>
      <div><b>${esc(a.role)}</b><h2 title="${esc(a.name)}">${a.favorite?'<span>★</span> ':''}${esc(a.name)}</h2>
      <small>${esc([a.origin,a.path].filter(Boolean).join(' · ')||date)}</small></div></div>
      <div class="agentStats"><div>Nível <b>${a.level}</b></div><div>NEX <b>${a.nex}%</b></div>
      <div>Vida <b>${a.current[0]} / ${a.max[0]}</b><i style="--hp:${hp}%"></i></div></div>
      <div class="agentFoot"><small>${date}</small>${btn('edit','Abrir ficha →','','primary')}</div>
      <button type="button" data-action="more" title="Opções" aria-label="Opções de ${esc(a.name)}">•••</button></article>`
  }).join('')||'<p class="emptyRoster">'+(agents.length?'Nenhum agente encontrado. Revise a busca e os filtros.':'Crie um agente ou importe uma ficha para começar.')+'</p>'
}
function reset(){ $('#search').value=$('#role').value='';$('[data-action=favorites]').classList.remove('active');render() }
const numberField=(key:string,n:number,max=9999,min=0)=>`<input type="number" required min="${min}" max="${max}" name="${key}" value="${n}">`
const abbreviations=['AGI','FOR','INT','PRE','VIG']
const fields={name:'Personagem',player:'Jogador',origin:'Origem',path:'Trilha',campaign:'Campanha',rank:'Patente',armor:'Proteção',resist:'Resistências',prof:'Proficiências'}
const numbers={level:'Nível',nex:'NEX %',turn:'PE / turno',speed:'Deslocamento',equipment:'Equip.',extra:'Outros',block:'Bloqueio',dodge:'Esquiva'}
function editor(source:Sheet,agent?:Agent,partial=false){
  openAgent=agent?.id
  draft=structuredClone(source)
  draft.records??=records()
  const prior=draft.path?base({...draft,path:''}):undefined
  if(!draft.adjustments&&prior)draft.adjustments=offsets({...draft,path:''})
  prepare(draft)
  const a=draft
  const rules=rulesFor(a)
  const originalTotals=JSON.stringify([a.max,a.block,a.dodge,a.turn,rules.maxPD])
  if(prior)recalculate(a,false,prior)
  const pathChanged=syncTrail(a)||originalTotals!==JSON.stringify([a.max,a.block,a.dodge,a.turn,rules.maxPD])
  const textField=(k:keyof typeof fields)=>`<label>${fields[k]}<input name="${k}" maxlength="100" ${k==='name'?'required':''} value="${esc(a[k])}"></label>`
  const nums=(start:number)=>Object.keys(numbers).slice(start,start+4).map(key=>{
    const k=key as keyof typeof numbers
    return `<label>${numbers[k]}${numberField(k,a[k],9999,['equipment','extra'].includes(k)?-999:0)}</label>`
  }).join('')
  modal('',`${$('header').outerHTML}
  <form>${partial?`<p class="warn">${esc(a.texts[4])} Confira os valores antes de salvar.</p>`:''}
  <div class="identity"><button type="button" class="avatar" data-action="custom" aria-label="Escolher retrato" aria-haspopup="dialog"><img id="face" alt="Retrato" ${a.portrait?'src="'+a.portrait+'"':'hidden'}>${icon('user')}</button>
  <div class="info">${textField('name')}${textField('player')}${textField('origin')}<label>Classe<select name="role">${options(classes.filter(c=>c===a.role||!hiddenRoles.has(c)),a.role)}</select></label><label>Trilha<select name="path" aria-label="Trilha"></select></label></div>
  <div class="row actions">${btn('custom','Personalização')}${btn('snapshot','Exportar ficha','upload','square')}<output id="saveState" aria-live="polite"></output>${agent?'':'<button id="accept" type="button" class="primary">Confirmar importação</button>'}</div></div>
  <div class="trailOptions" hidden></div>
  <div class="sheet"><div class="left">
  ${btn('modify','Editar atributos','pencil','square')}${wheel(a.stats)}
  <div class="ruleOptions"><button type="button" class="edition" aria-haspopup="dialog">Regras Extras</button>
  <label>Afinidade<select name="records.affinity" aria-label="Afinidade">
    <option value="">Mundano</option>${options(availableElements(a.records),a.records.affinity)}</select></label></div>
  <div class="metrics"><label>Nível<select aria-label="Nível" name="level">${options(Array.from({length:21},(_,i)=>i),a.level)}</select></label>
  <label>NEX<div>${numberField('nex',a.nex,100)}%</div></label>
  <label><span id="turnLabel">PE / turno</span>${numberField('turn',a.turn)}</label>
  <label>Deslocamento<div>${numberField('speed',a.speed)} m / <output id="squares"></output> q</div></label></div>
  ${resources.map((r,i)=>`<div class="points"><b>${r}</b><div class="row resource m${i}">
    ${btn('less'+i,'«')}${btn('minus'+i,'‹')}<span></span>${numberField('current.'+i,a.current[i])} / ${numberField('max.'+i,a.max[i])}<span></span>${btn('plus'+i,'›')}${btn('morePoints'+i,'»')}</div></div>`).join('')}
  <div class="points"><b>Determinação</b><div class="row resource m3">
    ${btn('less3','«')}${btn('minus3','‹')}<span></span>${numberField('records.rules.pd',rules.pd)} / ${numberField('records.rules.maxPD',rules.maxPD)}<span></span>${btn('plus3','›')}${btn('morePoints3','»')}</div></div>
  <div class="defense"><strong id="def"></strong><div>Defesa<small>= 10 + AGI +</small></div>${nums(4)}</div>
  <div class="lines">${textField('armor')}${textField('resist')}${textField('prof')}</div><div id="effects" aria-live="polite"></div></div>
  <div class="middle"><h3>Perícias</h3><div class="skill"><span>Perícia</span> <span>Dados</span><span>Bônus</span><span>Treino</span><span>Outros</span></div><div class="scroll">${skills.map((r,i)=>{
    const s=a.skills[i]
    const mark=([1,2,5,6,17,19,21,23,25,26].includes(i)?'*':'')+([0,6,10].includes(i)?'+':'')
    return `<div class="skill">${btn('roll'+i,r+mark,'dice')}<select aria-label="Atributo de ${r}" name="skills.${i}.attr">${options(abbreviations,abbreviations[s.attr])}</select><b id="bonus${i}"></b><select aria-label="Treino de ${r}" name="skills.${i}.training">${options([0,5,10,15],s.training)}</select>${numberField('skills.'+i+'.other',s.other,9999,-999)}</div>`
  }).join('')}</div><small>+ Penalidade de carga. * Somente treinada.</small></div><div class="right">
  <div class="tabs">${['Combate',...notes.slice(0,3),'Descrição e notas'].map((r,i)=>btn('tab'+i,r,'',i?'':'active')).join('')}</div>
  <div class="panel"><input type="search" id="filterAttacks" placeholder="Filtrar ataques"><div class="row"><input id="expr" placeholder="Rolar dados">${btn('throw','Rolar','dice','square')}</div>${btn('add','Novo Ataque')}<div id="attacks"></div></div>
  ${notes.slice(0,3).map(()=>'<div class="panel collection" hidden></div>').join('')}
  <div class="panel journal" hidden></div>
  </div></div><footer>${btn('close','Voltar aos agentes')}</footer></form>`,true)
  dialog.querySelector('.head')!.remove()
  $('#filterAttacks').oninput=filterAttacks
  const form=$<HTMLFormElement>('form')
  mountJournal(form.querySelector('.journal')!,a.texts,markChanged)
  const updatePanels=mountPanels(a,markChanged,expression,toast,agents.filter(x=>x.id!==agent?.id),previous=>{
    recalculate(a,false,previous)
    updateView()
  })
  const status=$('#saveState')
  const showStatus=(message:string,pending:boolean)=>{
    dirty=pending
    status.textContent=message
    status.classList.toggle('warn',message.startsWith('Não salvo'))
  }
  function validate(){
    const overflow=a.texts.findIndex(text=>text.length>20000)
    if(overflow!==-1)throw Error('O texto em '+notes[overflow]+' ultrapassou 20.000 caracteres, incluindo a formatação.')
    if(!form.checkValidity())throw Error('Confira os campos numéricos e o nome.')
    if(!validRecords(a.records))throw Error('Confira nomes e quantidades nos cartões.')
    if(!valid(a))throw Error('Confira os pontos atuais e os máximos.')
  }
  function connect(row:Agent){
    saver=autosave(async()=>{
      validate()
      const snapshot={...structuredClone(a),id:row.id,version:row.version}
      await api('PUT',snapshot,row.id)
      Object.assign(row,snapshot,{version:snapshot.version+1})
      render()
    },showStatus)
    showStatus('Salvo',false)
  }
  if(agent){
    connect(agent)
    if(pathChanged)markChanged()
  }
  else{
    $('#accept').onclick=async()=>{
      try{
        validate()
        form.inert=true
        const created=await createAgent(a)
        connect(created)
        $('#accept').remove()
        form.querySelector('.warn')?.remove()
      }catch(err){toast(String(err))}finally{form.inert=false}
    }
  }
  const trail=form.querySelector<HTMLSelectElement>('[name=path]')!
  function showTrails(){
    const choices=trailsFor(a.role)
    if(a.path&&!choices.includes(a.path))choices.push(a.path)
    trail.replaceChildren(new Option('Sem trilha',''),...choices.map(p=>new Option(p,p)))
    trail.value=a.path
    trail.disabled=!choices.length
  }
  showTrails()
  const updateView=()=>{
    document.documentElement.dataset.affinity=a.records.affinity||''
    trailOptions(a,form.querySelector('.trailOptions')!,(key,v)=>{
      const before=base(a)
      const data:Records=a.records
      ;(data.trailChoices??={})[key]=v
      recalculate(a,false,before)
      updateView()
      markChanged()
    })
    attacks()
    const level=$<HTMLSelectElement>('[name=level]')
    level.value=String(a.level)
    level.parentElement!.hidden=!rules.separate
    $('.metrics').classList.toggle('linked',!rules.separate)
    $('#turnLabel').textContent=rules.noSanity?'PD / turno':'PE / turno'
    form.querySelectorAll<HTMLElement>('.points').forEach((box,i)=>{
      box.hidden=i===3?!rules.noSanity:i>0&&rules.noSanity
      box.querySelectorAll('input').forEach(input=>input.disabled=box.hidden)
    })
    $('[name="records.rules.pd"]').value=String(rules.pd)
    $('[name="records.rules.maxPD"]').value=String(rules.maxPD)
    for(const key of ['turn','block','dodge'] as const)$('[name="'+key+'"]').value=String(a[key])
    for(const key of ['current','max'] as const)a[key].forEach((v,i)=>$('[name="'+key+'.'+i+'"]').value=String(v))
    updatePanels()
    calculate()
  }
  $('.edition').onclick=()=>{
    const modal=popup('Regras Extras','')
    modal.classList.add('ruleModal')
    const body=modal.querySelector<HTMLElement>('.modalBody')!
    const toggle=(key:'separate'|'noSanity'|'trueAffinity'|'newElements',title:string,help:string)=>{
      const row=document.createElement('div')
      row.innerHTML=`<b>${title}</b><p>${help}</p><div class="segments" role="group" aria-label="${title}"><button>Desligado</button><button>Ligado</button></div>`
      body.append(row)
      const buttons=row.querySelectorAll('button')
      const paint=()=>buttons.forEach((b,i)=>b.setAttribute('aria-pressed',String(Boolean(i)===Boolean(rules[key]))))
      paint()
      buttons.forEach((b,i)=>b.onclick=()=>{
        if(Boolean(rules[key])===Boolean(i))return
        const previous=base(a)
        rules[key]=Boolean(i)
        if(key==='newElements'){
          if(!i&&a.records.affinity&&Object.hasOwn(unions,a.records.affinity))a.records.affinity=''
          form.querySelector<HTMLSelectElement>('[name="records.affinity"]')!.innerHTML='<option value="">Mundano</option>'+options(availableElements(a.records),a.records.affinity)
        }
        if(key==='trueAffinity'||key==='newElements')recalculate(a,false,previous)
        if(key==='separate'){
          if(!rules.separate)rules.independent=a.level
          else a.level=rules.independent??a.level
          syncLevel(a)
          recalculate(a)
        }
        paint()
        updateView()
        markChanged()
      })
    }
    toggle('separate','NEX & Experiência','Ligado, permite ajustar Nível e NEX separadamente. Desligado, o NEX define o nível.')
    toggle('noSanity','Jogando sem Sanidade','Substitui as barras de Sanidade e Esforço pela barra de Determinação.')
    toggle('newElements','Novos Elementos',Object.entries(unions).map(([name,pair])=>pair+' → '+name).join(' · '))
    toggle('trueAffinity','Afinidade Verdadeira','Ativa a afinidade dos poderes do elemento escolhido desde a primeira aquisição. Vale também para poderes já adquiridos.')
  }
  updateView()
  const speed=$('[name=speed]')
  speed.title='Deslocamento efetivo em metros. Clique para editar o valor-base.'
  speed.onfocus=()=>{speed.value=String(a.speed)}
  speed.onblur=()=>calculate()
  form.oninput=e=>{
    const input=e.target as HTMLInputElement
    if(!input.name)return
    markChanged()
    const path=input.name.split('.')
    const last=path.pop()!
    const obj=path.reduce((o:any,k)=>o[k],a)
    if(input.type==='number'&&!input.validity.valid)return
    if(input.name==='records.affinity'||/^stats\.\d$/.test(input.name)){
      const previous=base(a)
      obj[last]=input.type==='number'?Number(input.value):input.value
      recalculate(a,false,previous)
      updateView()
      return
    }
    obj[last]=last==='attr'?(input as unknown as HTMLSelectElement).selectedIndex:typeof obj[last]==='number'?Number(input.value):input.value
    if(input.name.startsWith('records.rules.')){
      rules.overflow=0
      if(last==='maxPD')rules.bonus=rules.maxPD-determination(a)
      calculate()
      return
    }
    if(input.name==='nex'&&!rules.separate){
      syncLevel(a)
      recalculate(a)
      updateView()
      return
    }
    if(input.name==='role'){
      if(!trailsFor(a.role).includes(a.path))a.path=''
      showTrails()
    }
    manual(a,input.name)
    if(/^(level|role|origin|path)$/.test(input.name)){
      recalculate(a)
      updateView()
    }else{
      if(/^(equipment|extra|current\.0|max\.0|skills\.(9|22)\.(training|other|attr))$/.test(input.name)){
        const b=base(a)
        for(const key of ['block','dodge'] as const){
          a[key]=Math.max(0,Math.min(9999,b[key]+a.adjustments![key]))
          $('[name="'+key+'"]').value=String(a[key])
        }
      }
      calculate()
      updatePanels()
    }
  }
  form.onchange=e=>{
    const input=e.target as HTMLInputElement
    if(input.name==='records.rules.maxPD'&&rules.pd>rules.maxPD){
      rules.pd=rules.maxPD
      updateView()
      markChanged()
    }
    if(input.name?.startsWith('max.')&&input.validity.valid){
      const i=Number(input.name.split('.')[1])
      if(a.current[i]>a.max[i]){
        a.current[i]=a.max[i]
        updateView()
        markChanged()
      }
    }
  }
  form.onsubmit=e=>e.preventDefault()
}

function choosePortrait(a:Sheet){
  const modal=popup('Retrato do agente',`
    <div class="portraitPreview">${icon('user')}<img alt="Prévia do retrato" hidden></div>
    <input type="file" accept="image/*" hidden>
    <div class="portraitActions"><button class="primary">Escolher imagem</button>
    <button class="removePhoto">Remover retrato</button></div>
    <p role="status"></p>`)
  modal.classList.add('portraitModal')
  const file=modal.querySelector('input')!
  const preview=modal.querySelector('img')!
  const choose=modal.querySelector<HTMLButtonElement>('.primary')!
  const remove=modal.querySelector<HTMLButtonElement>('.removePhoto')!
  const status=modal.querySelector('p')!
  function paint(){
    remove.hidden=preview.hidden=!a.portrait
    if(a.portrait)preview.src=a.portrait
  }
  function apply(value:string){
    a.portrait=value
    const face=$<HTMLImageElement>('#face')
    face.hidden=!value
    if(value)face.src=value
    else face.removeAttribute('src')
    paint()
    markChanged()
    status.textContent=value?'Retrato atualizado.':'Retrato removido.'
  }
  paint()
  remove.onclick=()=>apply('')
  choose.onclick=()=>file.click()
  file.onchange=async()=>{
    const image=file.files?.[0]
    if(!image)return
    photoPending=choose.disabled=remove.disabled=true
    status.textContent='Carregando imagem…'
    try{
      const img=await createImageBitmap(image)
      try{
        if(!modal.open)return
        const canvas=document.createElement('canvas')
        canvas.width=canvas.height=360
        const w=Math.min(img.width,img.height)
        canvas.getContext('2d')!.drawImage(img,(img.width-w)/2,(img.height-w)/2,w,w,0,0,360,360)
        apply(canvas.toDataURL('image/jpeg',.85))
      }finally{img.close()}
    }catch{status.textContent='Imagem inválida. Escolha outro arquivo.'}
    finally{file.value='';photoPending=choose.disabled=remove.disabled=false}
  }
}
function calculate(){
  document.querySelectorAll<HTMLElement>('.resource').forEach((row,i)=>row.style.setProperty('--pct',100*(i===3?rulesFor(draft).pd:draft.current[i])/((i===3?rulesFor(draft).maxPD:draft.max[i])||1)+'%'))
  document.querySelectorAll<HTMLElement>('.scroll .skill').forEach((row,i)=>row.style.color=['#dedbe7','#6ace90','#68baff','#f6b75d'][draft.skills[i].training/5])
  const gear=gearEffects(draft)
  updateAttackEffects(gear)
  const speed=$('[name=speed]')
  if(document.activeElement!==speed)speed.value=String(gear.speed)
  $('#def').textContent=String(defense(draft,gear))
  const signed=(n:number)=>n>0?'+'+n:String(n)
  const notes=[...gear.armor, ...gear.notes]
  if(gear.defense)notes.push('Defesa '+signed(gear.defense))
  if(gear.block)notes.push('Bloqueio '+signed(gear.block))
  if(gear.dodge)notes.push('Esquiva '+signed(gear.dodge))
  if(gear.speed!==draft.speed)notes.push('Deslocamento efetivo '+gear.speed+' m')
  for(const [type,n] of gear.resist)notes.push('RD '+type+' '+n)
  gear.bonuses.forEach((n,i)=>{if(n)notes.push(skills[i]+' '+signed(n))})
  for(const label of ['PV','Sanidade','PE','PE por turno','Ataque','Dano'])if(gear.mod(label))notes.push(label+' '+signed(gear.mod(label)))
  $('#effects').textContent=notes.length?'Efeitos · '+notes.join(' · '):''
  $('#effects').hidden=!notes.length
  gear.trail.stats.forEach((v,i)=>$('[data-action=stat'+i+']').textContent=String(v))
  $('#squares').textContent=(gear.speed/1.5).toLocaleString('pt-BR',{maximumFractionDigits:1})
  draft.skills.forEach((s,i)=>{
    const el=$('#bonus'+i)
    el.textContent=String(s.training+s.other+powerSkillBonus(draft,i)+gear.bonuses[i])
    const attr=gear.trail.attr[i]
    const selector=$<HTMLSelectElement>('[name="skills.'+i+'.attr"]')
    selector.disabled=attr!==s.attr
    selector.selectedIndex=attr
    const dice=gear.dice(attr,skills[i])
    el.title='Efeitos · '+signed(gear.bonuses[i])+' no teste e '+signed(dice)+'d20'
    el.classList.toggle('modified',!!gear.bonuses[i]||!!dice)
  })
}
let combat:CombatAttack[]=[]
function filterAttacks(){
  const q=$('#filterAttacks').value.toLowerCase()
  document.querySelectorAll<HTMLElement>('#attacks .attack').forEach((row,i)=>row.hidden=!combat[i].name.toLowerCase().includes(q))
}
function updateAttackEffects(gear:ReturnType<typeof gearEffects>){
  const signed=(n:number)=>n>0?'+'+n:String(n)
  document.querySelectorAll<HTMLElement>('#attacks summary').forEach((row,i)=>{
    const t=combat[i]
    const effects=gear.attack(t.name,t.damage,t.weapon??null)
    const bonus=effects.damageBonus+(t.trailDamage??0)+(t.weapon&&t.fields?.['Atributo Dano']==='Força'?gear.trail.stats[1]:0)
    row.querySelector('span')!.textContent=effects.damage+(bonus?signed(bonus):'')+attackExtras(t,false).map(s=>' + '+s).join('')
    const mods=[effects.dice?signed(effects.dice)+'d20':'',effects.bonus?signed(effects.bonus):''].filter(Boolean)
    row.querySelector('small')!.textContent=[t.weapon?'Equipado · '+t.fields?.['Perícia']:'',mods.length?'Ataque '+mods.join(' '):''].filter(Boolean).join(' · ')
  })
}
function attacks(){
  combat=combatAttacks(draft)
  $('#attacks').innerHTML=combat.map((t,i)=>`<div class="attack"><details ${!t.name?'open':''}><summary><div><b>${esc(t.name||'Novo ataque')}</b><div>Dano: <span>${esc(t.damage)}</span>　Crítico: <span>${esc(t.critical)}</span></div><small></small></div></summary>
    ${attackInfo(t)}<div class="recordActions">
    ${t.weapon?btn('tab3','Inventário'):btn('remove'+i,'Remover','','danger')}
    ${t.fields?.['Perícia']&&t.fields['Perícia']!=='Nenhuma'?btn('strike'+i,'Rolar ataque'):''}
    ${t.weapon?btn('critical'+i,'Dano crítico'):btn('editAttack'+i,'Editar','','editLink')}</div>
    ${t.secondary?btn('secondary'+i,'Dano alternativo') :''}${t.fields?.['Perícia']&&t.fields['Perícia']!=='Nenhuma'?btn('damage'+i,'Só dano'):''}</details>${t.fields?.['Perícia']&&t.fields['Perícia']!=='Nenhuma'?btn('strike'+i,'Rolar ataque e dano','dice','square'):btn('damage'+i,'Rolar dano','dice','square')}</div>`).join('')
  updateAttackEffects(gearEffects(draft))
  filterAttacks()
}
function download(items:Sheet[],all=false){
  const link=document.createElement('a')
  link.download='veu-'+new Date().toISOString().slice(0,10)+'.json'
  link.href=URL.createObjectURL(new Blob([JSON.stringify({format:'veu-1',agents:items,library:all?readLibrary():undefined},null,2)],{type:'application/json'}))
  link.click()
  setTimeout(()=>URL.revokeObjectURL(link.href),5000)
}
function importer(){
  modal('Importar fichas',`<p>Restaure um backup JSON do Véu ou revise uma ficha do C.R.I.S. salva em HTML com a aba Combate aberta. O HTML pode omitir campos.</p><input type="file" id="file" accept=".html,.htm,.json,.txt"><p>Ou cole o HTML da ficha carregada.</p><textarea id="html"></textarea>${btn('parse','Revisar HTML')}`)
  $('#file').onchange=async()=>{
    try{
      const file=$('#file').files?.[0]
      if(!file)return
      const raw=await file.text()
      if(!raw.trim().startsWith('{'))return editor(readCris(raw),undefined,true)
      const data=JSON.parse(raw)
      if(data.format!=='veu-1'||!Array.isArray(data.agents)||!data.agents.every(valid)||
        (data.library!==undefined&&!validRecords({...records(),lists:data.library}))||
        (!data.agents.length&&!data.library))return toast('Backup inválido.')
      if(confirm('Adicionar '+data.agents.length+' ficha(s) como novas cópias'+(data.library?' e mesclar a biblioteca de personalizados':'')+'?')){
        const merged=readLibrary()
        if(data.library){
          for(const [page,list] of data.library.entries())for(const item of list)addTemplate(merged,page,item)
        }else collectTemplates(merged,data.agents)
        await saveLibrary(merged)
        if(data.agents.length)await api('POST',data.agents)
        closeModal()
        reset()
        await refresh()
      }
    }catch(e){toast(String(e))}
  }
}
let selected:Agent
document.onclick=async e=>{
  const button=(e.target as Element).closest<HTMLButtonElement>('button[data-action]')
  if(!button)return
  if(button.closest('dialog header')&&button.dataset.action!=='dice'){
    await closeModal()
    if(dialog.open)return
  }
  const id=button.dataset.action!
  const i=Number(id.match(/\d+$/)?.[0])
  const card=button.closest<HTMLElement>('article')
  if(card)selected=agents.find(a=>a.id===Number(card.dataset.id))!
  try{
    switch(id.replace(/\d+$/,'')){
      case 'home':if(document.getElementById('workspace'))location.assign('./agentes');else reset();break
      case 'logout':
        if(editingPage()&&!confirm('Descartar as alterações e sair?'))return
        await request('logout','POST',{})
        editingPage()?.removeAttribute('data-edited')
        localStorage.setItem('veu-account-change',String(Date.now()))
        location.reload()
        break
      case 'close':closeModal();break
      case 'new':
        wizard(dialog,async a=>{
          const created=await createAgent(a)
          dirty=false
          await closeModal()
          editor(created,created)
          toast('Agente criado')
        },()=>dirty=true,toast)
        break
      case 'custom':choosePortrait(draft);break
      case 'snapshot':if(valid(draft))download([draft]);else toast('Revise os dados antes de exportar.');break
      case 'modify':
        document.querySelectorAll<HTMLElement>('.orb button,.orb input').forEach(v=>v.hidden=!v.hidden)
        button.classList.toggle('active')
        break
      case 'edit':editor(selected,selected);break
      case 'more':modal(selected.name,btn('edit','Abrir ficha')+btn('fav',selected.favorite?'Remover dos favoritos':'Favoritar')+btn('copy','Duplicar')+btn('export','Exportar JSON')+btn('delete','Excluir','','danger'));break
      case 'copy':{
        const copy=await createAgent({...selected,registered:null,name:selected.name.slice(0,90)+' (cópia)'})
        editor(copy,copy)
        break
      }
      case 'delete':
        if(confirm('Excluir permanentemente '+selected.name+'?')){
          await api('DELETE',{version:selected.version},selected.id)
          closeModal();await refresh()
        }
        break
      case 'fav':await api('PUT',{...selected,favorite:!selected.favorite},selected.id);closeModal();await refresh();break
      case 'favorites':button.classList.toggle('active');render();break
      case 'grid':case 'list':
        $('section').classList.toggle('list',id==='list')
        document.querySelectorAll('.switch button').forEach(b=>b.classList.toggle('active',b===button))
        break
      case 'backup':modal('Backup local','<p>Exporte as fichas e os personalizados da sua conta em JSON. A restauração cria cópias das fichas e mescla os modelos com sua biblioteca.</p>'+btn('all','Exportar tudo','backup','primary')+btn('import','Importar','upload'));break
      case 'all':download(await api(),true);break
      case 'export':download([selected]);break
      case 'import':importer();break
      case 'parse':editor(readCris($('#html').value),undefined,true);break
      case 'dice':dicePanel();break
      case 'customLibrary':location.assign('./personalizados');break
      case 'books':location.assign('./livros');break
      case 'adminBooks':location.assign('./administracao');break
      case 'stat':{
        const g=gearEffects(draft)
        roll(attributes[i],g.trail.stats[i]+g.dice(i),g.attribute(i));break
      }
      case 'roll':{
        const s=draft.skills[i]
        const g=gearEffects(draft)
        roll(skills[i],g.trail.stats[g.trail.attr[i]]+g.dice(g.trail.attr[i],skills[i]),s.training+s.other+powerSkillBonus(draft,i)+g.bonuses[i]);break
      }
      case 'plus':case 'minus':case 'less':case 'morePoints':
        if(i===3){
          const r=rulesFor(draft)
          r.pd=Math.min(r.maxPD,Math.max(0,r.pd+(id.startsWith('plus')?1:id.startsWith('less')?-5:id.startsWith('morePoints')?5:-1)))
          r.overflow=0
          $('[name="records.rules.pd"]').value=String(r.pd)
          markChanged();calculate();break
        }
        draft.current[i]=Math.min(draft.max[i],Math.max(0,draft.current[i]+(id.startsWith('plus')?1:id.startsWith('less')?-5:id.startsWith('morePoints')?5:-1)))
        $('[name="current.'+i+'"]').value=String(draft.current[i])
        manual(draft,'current.'+i)
        if(i===0&&draft.path==='Tropa de Choque'){
          draft.dodge=Math.max(0,Math.min(9999,base(draft).dodge+draft.adjustments!.dodge))
          $('[name=dodge]').value=String(draft.dodge)
        }
        markChanged();calculate();break
      case 'tab':
        document.querySelectorAll<HTMLElement>('.panel').forEach((p,j)=>p.hidden=i!==j)
        document.querySelectorAll<HTMLElement>('.tabs button').forEach(b=>b.classList.toggle('active',b.dataset.action===id));break
      case 'add':
      case 'editAttack':{
        const old=draft.attacks[i]
        if(!old&&draft.attacks.length>=100)return toast('Limite de 100 ataques.')
        editRecord(-1,3,old?{...entry(),...old,description:old.description??'',rolls:[old.damage,'','']}:undefined,e=>{
          const {name,description,fields,image,critical,extras}=e
          const attack={name,description,fields,image,critical,extras,damage:e.rolls[0]}
          if(old)draft.attacks[i]=attack
          else draft.attacks.push(attack)
          $('#filterAttacks').value=''
          markChanged()
          attacks()
          return ''
        })
        break
      }
      case 'remove':if(confirm('Remover este ataque?')){draft.attacks.splice(i,1);markChanged();attacks()}break
      case 'strike':
      case 'critical':
      case 'secondary':
      case 'damage':{
        const t=combat[i]
        const g=gearEffects(draft)
        const range=criticalRange(t.critical)
        let critical=id.startsWith('critical'),attack=''
        const secondary=id.startsWith('secondary')
        const {damage,damageBonus,dice,bonus:attackMod}=g.attack(t.name,secondary?t.secondary!:t.damage,t.weapon??null)
        if(id.startsWith('strike')){
          const j=skills.indexOf(t.fields!['Perícia']),s=draft.skills[j]
          if(!s)return toast('Confira a perícia do ataque.')
          const modifier=s.training+s.other+powerSkillBonus(draft,j)+g.bonuses[j]+attackMod+Number(t.fields!['Ataque Bônus']||0)
          const hit=testRoll(g.trail.stats[g.trail.attr[j]]+g.dice(g.trail.attr[j],skills[j])+dice,modifier)
          critical=hit.natural>=range.margin
          attack=' · Ataque '+hit.total+'\n['+hit.dice.join(', ')+'] · Natural '+hit.natural+' · Margem '+range.margin+' · Bônus '+modifier
        }
        const bonus=(t.trailDamage??0)+(g.trail.stats[attributes.indexOf(t.fields?.['Atributo Dano']??'')]??0)+damageBonus
        const result=damageRoll(damage,attackExtras(t,critical),bonus,critical?range.multiplier:1,critical&&t.maximumCritical?()=>1-Number.EPSILON:Math.random)
        report(t.name+attack+'\n'+(critical?'CRÍTICO ×'+range.multiplier+' · ':'')+(secondary?'Dano alternativo ':'Dano ')+result.total+'\n'+result.detail+(critical&&t.weapon&&hasMod(t.weapon,'Sanguinária')?'\nSanguinária · alvo fraco · PV temporários '+rollSum('2d10').total:''))
        break
      }
    }
  }catch(err){toast(String(err))}
}
document.onkeydown=e=>{if(e.key==='Enter'&&e.target instanceof HTMLInputElement&&e.target.closest('.collection'))e.preventDefault()}

type Account={id:number|string,name:string,revision:number,library:ReturnType<typeof readLibrary>}
async function enter(user:Account){
  let admin=false
  if(dev)(await import('./services/web.ts')).setLocalOwner(String(user.id))
  if(supportsBooks)await (await import('./books/sharing.ts')).acceptBook(user.name)
  if(supportsBooks){
    admin=await (await import('./services/web.ts')).loadBooks()
    const personal=document.createElement('button')
    personal.textContent='Meus livros'
    personal.dataset.action='books'
    $('nav [data-action=dice]').before(personal)
    $('#role').innerHTML='<option value="">Todas as classes</option>'+options(classes)
    if(admin){
      const control=document.createElement('button')
      control.textContent='Administração'
      control.dataset.action='adminBooks'
      $('nav [data-action=dice]').before(control)
    }
  }
  accountId=user.id
  if(!supportsBooks){
    const {installBooks}=await import('../shared/books/books.ts')
    installBooks(await request('books'))
  }
  if(supportsBooks)window.onhashchange=async()=>{
    if(!location.hash.startsWith('#livro='))return
    await (await import('./books/sharing.ts')).acceptBook(user.name)
    await (await import('./services/web.ts')).loadBooks()
  }
  libraryRevision=user.revision
  connectLibrary(user.library,async lists=>{
    if(saver&&dirty&&!await saver.flush())throw Error('Confira as alterações pendentes na ficha.')
    const result=await request('library','PUT',{lists,revision:libraryRevision})
    libraryRevision=result.revision
    localStorage.setItem('veu-library-'+accountId,String(libraryRevision))
    const existing=new Map(agents.map(a=>[a.id,a]))
    agents=result.agents.map((a:Agent)=>Object.assign(existing.get(a.id)??{},a))
    render()
  })
  const separatePage=await showPage(supportsBooks?String(user.id):null,admin)
  if(!separatePage)await refresh()
  $('#access').remove()
  $('[data-action=logout]').textContent='Sair · '+user.name
  $('header').hidden=false
  $('main').hidden=separatePage
}
async function start(){
  const session=await request('session')
  if(session.id)return enter(session)
  const first=session.first
  const form=$<HTMLFormElement>('#access form')
  const username=$('#username'),password=$('#password'),again=$('#again')
  if(online){
    username.type='email'
    username.maxLength=254
    username.parentElement!.firstChild!.textContent='E-mail'
  }
  const submit=$<HTMLButtonElement>('#signIn'),switchMode=$<HTMLButtonElement>('#switchMode')
  const message=$('#authMessage')
  let register=first
  function paint(){
    $('#access h1').textContent=register?'Criar conta':'Entrar'
    $('#access p').textContent=first?'A primeira conta receberá as fichas antigas deste computador e os personalizados deste navegador.':register?'A nova conta começa sem fichas ou personalizados.':'Acesse suas fichas e seus personalizados neste computador.'
    if(online)$('#access p').textContent=register?'Crie sua conta online com e-mail e senha.':'Entre com seu e-mail para acessar suas fichas e personalizados.'
    if(online&&location.hash.startsWith('#livro='))$('#access p').textContent='Entre para aceitar o livro compartilhado. Se criar uma conta, abra o link novamente após confirmar o e-mail.'
    if(dev)$('#access p').textContent=first?'Crie o administrador local. Use dados fictícios. A conta recebe três fichas de exemplo.':'Use apenas contas de teste deste computador.'
    again.parentElement!.hidden=again.disabled=!register
    password.autocomplete=register?'new-password':'current-password'
    submit.textContent=register?'Criar conta':'Entrar'
    switchMode.hidden=first
    switchMode.textContent=register?'Já tenho uma conta':'Criar nova conta'
    message.textContent=''
    password.value=again.value=''
  }
  paint()
  switchMode.onclick=()=>{register=!register;paint()}
  form.onsubmit=async ev=>{
    ev.preventDefault()
    if(register&&password.value!==again.value){message.textContent='As senhas não coincidem.';return}
    submit.disabled=switchMode.disabled=true
    message.textContent=''
    try{
      const key='veu-personalizados-v1'
      const legacy=first&&!dev?JSON.parse(localStorage.getItem(key)??'[[],[],[]]'):undefined
      const user=await request(register?'register':'login','POST',{name:username.value,password:password.value,first,
        library:legacy,migrated:first&&!dev&&!!localStorage.getItem(key+'-fichas-v1')})
      if(first&&!dev){
        localStorage.removeItem(key)
        localStorage.removeItem(key+'-fichas-v1')
      }
      localStorage.setItem('veu-account-change',String(Date.now()))
      await enter(user)
    }catch(err){message.textContent=err instanceof Error?err.message:String(err)}
    finally{submit.disabled=switchMode.disabled=false}
  }
}
window.addEventListener('storage',event=>{
  if(event.key==='veu-library-'+accountId&&Number(event.newValue)>libraryRevision){
    if(document.getElementById('workspace')||dirty||document.querySelector('dialog.catalogModal[open]')||dialog.open&&!openAgent){
      toast('Personalizados mudou em outra aba. Confira as alterações pendentes antes de recarregar.')
    }else void reloadLinked().catch(err=>toast(String(err)))
  }
  if(event.key==='veu-account-change'){
    saver?.stop()
    dirty=false
    location.reload()
  }
})
let checkingBooks=false
function busySheet(){
  return !!document.getElementById('workspace')||dirty||photoPending||!!document.querySelector('dialog.catalogModal[open]')||dialog.open&&!openAgent
}
async function refreshBooks(){
  if(!supportsBooks||!accountId||checkingBooks||document.hidden||busySheet())return
  const links=new Map<string,number>()
  for(const a of agents)for(const list of a.records?.lists??[])for(const e of list){
    if(e.bookEntry)links.set(e.bookEntry,Math.min(links.get(e.bookEntry)??Infinity,e.bookRevision??0))
  }
  if(!links.size)return
  checkingBooks=true
  try{
    const web=await import('./services/web.ts')
    const keys=[...links.keys()].filter(k=>/^[a-f0-9-]{36}$/i.test(k))
    for(let i=0;i<keys.length;i+=40){
      const {data,error}=await web.revisions(keys.slice(i,i+40))
      if(error)throw error
      if(!data.some(r=>r.revision>links.get(r.id)!))continue
      if(busySheet())return
      await web.loadBooks()
      if(busySheet())return
      const old=agents,versions=agents.map(a=>a.version)
      const rows=await api()
      if(busySheet()||old!==agents||agents.some((a,i)=>a.version!==versions[i]))return
      showLinked(rows)
      return
    }
  }catch(err){console.warn('Sincronização de livros pendente',err)}
  finally{checkingBooks=false}
}
window.addEventListener('books-refresh',refreshBooks)
window.addEventListener('focus',refreshBooks)
if(supportsBooks)window.setInterval(refreshBooks,20000)
async function reloadLinked(){
  const user=await request('session')
  if(user.id!==accountId||user.revision<=libraryRevision)return
  const rows=await api()
  if(dirty||document.querySelector('dialog.catalogModal[open]')||dialog.open&&!openAgent)return
  libraryRevision=user.revision
  replaceLibrary(user.library)
  showLinked(rows)
}
function showLinked(rows:Agent[]){
  const page=document.querySelector<HTMLElement>('.tabs .active')?.dataset.action
  const agent=rows.find((a:Agent)=>a.id===openAgent)
  agents=rows
  render()
  if(agent&&dialog.open){
    saver?.stop()
    editor(agent,agent)
    if(page)document.querySelector<HTMLButtonElement>('.tabs [data-action="'+page+'"]')?.click()
  }
}
start().catch(e=>$('#authMessage').textContent='Não foi possível abrir a sessão. '+String(e))

