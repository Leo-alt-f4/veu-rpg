import {attributes,classes,type Sheet} from '../../shared/agents/model.ts'
import {hiddenRoles,baseIndex} from '../../shared/agents/model.ts'
import {origins,roles,remaining,minInitial,initial,descriptionFields,describe} from '../../shared/agents/creation.ts'
import {icon} from '../ui/art.ts'

const steps=['Atributos','Origem','Classe','Toques Finais']
import {bookNames as books} from '../../shared/agents/creation.ts'
const fold=(s:string)=>s.normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase()
export const clean=(s:string)=>s.replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('"','&quot;')
export function wheel(stats:number[],create=false){
  return `<div class="wheel">${stats.map((n,i)=>`<div class="orb o${i}">${create?
    `<button type="button" data-change="-1" aria-label="Reduzir ${attributes[i]}">−</button><strong>${n}</strong><button type="button" data-change="1" aria-label="Aumentar ${attributes[i]}">+</button>`:
    `<button type="button" data-action="stat${i}" title="Rolar ${attributes[i]}">${n}</button><input hidden required type="number" min="-20" max="20" name="stats.${i}" aria-label="${attributes[i]}" value="${n}">`}</div>`).join('')}</div>`
}
export function bio(parts:string[]){
  return descriptionFields.map((name,i)=>`<label>${name}<textarea data-part="${i}" maxlength="4900" placeholder="${['Nome, gênero, idade, descrição física…','Traços marcantes, opiniões, ideais…','Infância, família e contato com o paranormal…','O que leva seu personagem a enfrentar o Outro Lado?'][i]}">${clean(parts[i])}</textarea></label>`).join('')
}

export function wizard(dialog:HTMLDialogElement,save:(a:Sheet)=>Promise<void>,changed:()=>void,notify:(s:string)=>void){
  const stats=[1,1,1,1,1],parts=['','','','']
  let step=0,origin=-1,role=-1,book=0,query='',name='',player='',combat=['Luta','Fortitude']
  const view=document.createElement('div')
  dialog.className='wide creating'
  dialog.replaceChildren(view)
  const act=(key:string,title:string,style='')=>`<button type="button" class="${style}" data-wiz="${key}">${title}</button>`
  function points(){
    const left=remaining(stats)
    view.querySelectorAll('.orb').forEach((orb,i)=>{
      orb.querySelector('strong')!.textContent=String(stats[i])
      const [minus,plus]=orb.querySelectorAll('button')
      minus.disabled=stats[i]<=minInitial
      plus.disabled=stats[i]===3||left===0
    })
    view.querySelector('output')!.textContent=left+' ponto'+(left===1?' disponível':'s disponíveis')
    view.querySelector<HTMLButtonElement>('[data-wiz=next]')!.disabled=left!==0
  }
  function originList(){
    const list=origins.map((o,i)=>{
      if(o.book!==book||!fold(o.name+' '+o.trained.join(' ')+' '+o.power).includes(fold(query)))return ''
      return `<div class="choice ${origin===i?'chosen':''}"><details><summary>${clean(o.name)}</summary>${o.story?`<p>${clean(o.story)}</p>`:""}<p>Treino em ${o.trained.join(' e ')||'duas perícias definidas pelo mestre'}${o.trained.length===1?' e uma à escolha':''}.</p><p>Poder de origem · ${clean(o.power)}</p></details>${act('origin'+i,'Escolher','primary')}</div>`
    }).join('')
    view.querySelector('#origins')!.innerHTML=list||'<p>Nenhuma origem encontrada neste livro.</p>'
  }
  function content(){
    if(step===0)return `<div class="intro"><div><p>Todos os atributos começam em 1. Distribua mais 4 pontos entre eles. Cada redução devolve 1 ponto, mesmo abaixo de zero. Os valores iniciais vão de ${minInitial} a 3 e devem somar 9.</p><div class="row"><output></output>${act('next','Continuar','primary')}</div></div>${wheel(stats,true)}</div>`
    if(step===1)return `<div class="narrow"><p>O que seu personagem fazia antes de entrar para a Ordem da Realidade? Escolha a origem que melhor representa essa parte da sua história.</p><p><b>Cada origem concede duas perícias treinadas e um poder.</b></p><p>Os treinos fixos entram na ficha automaticamente. Complete as escolhas opcionais depois da criação.</p><div class="books">${books.map((b,i)=>act('book'+i,clean(b),book===i?'active':'')).join('')}</div><label class="search">${icon('search')}<input id="findOrigin" type="search" aria-label="Buscar origem" placeholder="Buscar" value="${clean(query)}"></label><div id="origins"></div></div>`
    if(step===2)return `<div class="classIntro"><p>Sua classe define o treinamento recebido na Ordem e o papel que você ocupa na equipe.</p><p><b>As perícias fixas serão adicionadas automaticamente. Escolha as demais na ficha.</b></p>Para começar sem treinamento da Ordem, escolha ${[3,4].filter(i=>!hiddenRoles.has(classes[i])).map(i=>act("role"+i,classes[i],"primary")).join(" ")}</div><div class="classes">${roles.map(([summary,detail,power,prof],i)=>{
      if(i===3||i===4||hiddenRoles.has(classes[i]))return ''
      const a=initial(stats,origin,i)
      return `<div class="classCard"><h2>${classes[i]}</h2><div><p><b>${clean(summary)}</b></p><p>${clean(detail)}</p><h3>Recursos iniciais</h3><p>${a.max[0]} PV · ${a.max[1]} SAN · ${a.max[2]} PE</p><h3>Proficiências</h3><p>${clean(prof)}</p><h3>Habilidades</h3><p>${clean(power)}</p><p>Escolha ${[1,7,3,1,1][baseIndex(i)]+stats[2]} perícias adicionais.</p></div>${act('role'+i,'Escolher','primary')}</div>`
    }).join('')}</div>`
    return `<form class="narrow finish"><p>Agora que você escolheu a origem e a classe, dê vida ao seu personagem. Descreva como ele se apresenta, o que o trouxe até aqui e por que enfrenta o paranormal.</p>
    <div class="row"><span>${clean(origins[origin].name)} · ${classes[role]}</span><button class="primary">Finalizar</button></div>
    <div class="names"><label>Personagem<input required maxlength="100" id="character" placeholder="Nome do personagem" value="${clean(name)}"></label><label>Jogador<input maxlength="100" id="playerName" placeholder="Nome do jogador" value="${clean(player)}"></label>
    ${baseIndex(role)===0?[['Luta','Pontaria'],['Fortitude','Reflexos']].map((pair,i)=>`<label>Treino ${i+1}<select data-train="${i}">${pair.map(v=>`<option ${combat[i]===v?'selected':''}>${v}</option>`).join('')}</select></label>`).join(''):''}</div>${bio(parts)}</form>`
  }
  function show(){
    view.innerHTML=`${document.querySelector('header')!.outerHTML}<div class="wizard"><div class="steps">${steps.map((s,i)=>act('step'+i,s,i===step?'active':'')).join('')}</div>${content()}</div>`
    if(step===0)points()
    if(step===1)originList()
    if(step===3)view.querySelector('form')!.onsubmit=async e=>{
      e.preventDefault()
      if(!name.trim())return notify('Informe o nome do personagem.')
      const a=initial(stats,origin,role,baseIndex(role)===0?combat:[])
      a.name=name.trim()
      a.player=player.trim()
      a.texts[3]=describe(parts)
      const submit=view.querySelector<HTMLButtonElement>('form button')!
      submit.disabled=true
      try{await save(a)}catch(err){notify(String(err))}finally{submit.disabled=false}
    }
    if(!dialog.open)dialog.showModal()
    dialog.scrollTop=0
  }
  view.oninput=e=>{
    const el=e.target as HTMLInputElement
    if(el.id==='findOrigin'){query=el.value;originList();return}
    if(el.id==='character')name=el.value
    if(el.id==='playerName')player=el.value
    if(el.dataset.part)parts[+el.dataset.part]=el.value
    if(el.dataset.train)combat[+el.dataset.train]=el.value
    changed()
  }
  view.onclick=e=>{
    const button=(e.target as Element).closest('button')
    if(!button)return
    if(button.dataset.change){
      const i=Array.from(view.querySelectorAll('.orb')).indexOf(button.parentElement!)
      stats[i]+=Number(button.dataset.change)
      changed();points();return
    }
    const key=button.dataset.wiz
    if(!key)return
    const i=Number(key.match(/\d+/)?.[0])
    if(key.startsWith('step')){
      if(i>0&&remaining(stats))return notify('Distribua os pontos restantes.')
      if(i>1&&origin<0)return notify('Escolha uma origem.')
      if(i>2&&role<0)return notify('Escolha uma classe.')
      step=i
    }else if(key==='next')step=1
    else if(key.startsWith('book')){book=i;query=''}
    else if(key.startsWith('origin')){origin=i;step=2;changed()}
    else if(key.startsWith('role')){
      role=i;step=3;changed()
      if(baseIndex(i)===0)combat=[['Luta','Pontaria'],['Fortitude','Reflexos']].map(pair=>pair.find(v=>!origins[origin].trained.includes(v))||pair[0])
    }
    show()
  }
  show()
}
