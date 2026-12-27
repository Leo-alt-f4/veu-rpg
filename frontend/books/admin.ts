import {books,canEditBook,type BookRow} from '../../shared/books/books.ts'
import {descriptionEditor} from '../ui/rich-editor.ts'
import {requirement} from '../../shared/rules/trails.ts'
import {sharing} from './sharing.ts'
import {bookTable,loadBooks,permissions,shareBook} from '../services/web.ts'
import {clean} from '../agents/wizard.ts'
import {popup} from '../agents/panels.ts'
import {groups,paths} from '../../shared/books/catalog.ts'
import {classes,skills} from '../../shared/agents/model.ts'
import {entry,kinds,allElements as elements,unions,records,validRecords} from '../../shared/agents/records.ts'
import {bookNames} from '../../shared/agents/creation.ts'

import {modifications,scopes} from '../../shared/rules/modifications.ts'
const types=['Habilidades','Rituais','Itens','Origens','Classes','Trilhas','Modificações e maldições']
const single=['habilidade','ritual','item','origem','classe','trilha','livro','melhoria']
function additionalFields(form:HTMLFormElement,fields:Record<string,string>={},ritual=false){
  const host=document.createElement('div')
  host.className='bookFields'
  host.innerHTML='<b>Atributos adicionais</b><div></div><button type="button">+ Adicionar atributo</button>'
  form.append(host)
  const list=host.querySelector('div')!,add=host.querySelector('button')!
  function append(key='',value=''){
    const line=document.createElement('div')
    line.innerHTML='<label>Campo<input maxlength="150" required></label><label>Valor<input maxlength="150"></label><button type="button" aria-label="Remover atributo">×</button>'
    const [k,v]=line.querySelectorAll('input')
    k.placeholder=ritual?'Ex. Execução':'Ex. Alcance'
    v.placeholder=ritual?'Ex. Padrão':'Ex. Curto'
    k.value=key
    v.value=value
    line.querySelector('button')!.onclick=()=>{
      line.remove()
      add.disabled=false
      host.dispatchEvent(new Event('input',{bubbles:true}))
    }
    list.append(line)
    add.disabled=list.children.length>=25
    return k
  }
  for(const [key,value] of Object.entries(fields))append(key,value)
  add.onclick=()=>append().focus()
  return ()=>{
    const values=new Map<string,string>()
    for(const line of list.children){
      const [key,value]=line.querySelectorAll('input'),name=key.value.trim()
      if(!name||values.has(name))throw Error('Dê um nome diferente a cada atributo adicional.')
      values.set(name,value.value.trim())
    }
    return Object.fromEntries(values)
  }
}
const options=(list:string[],value:any)=>list.map((s,i)=>'<option value="'+i+'" '+(i===value?'selected':'')+'>'+clean(s)+'</option>').join('')
export async function editSource(id:string){
  const user=await (await import('../services/web.ts')).currentOwner()
  const row=books.find(r=>r.id===id)
  if(!row||!canEditBook(id))throw Error('Sem acesso de edição.')
  adminPanel(user,row)
}
export function adminPanel(owner:string|null=null,source?:BookRow,pageRoot?:HTMLElement){
  const modal=pageRoot?null:popup(owner?'Meus livros':'Administração','<div class="editorBooks"></div>')
  modal?.addEventListener('close',()=>window.dispatchEvent(new Event('books-refresh')),{once:true})
  const root=pageRoot??modal!.querySelector<HTMLElement>('.editorBooks')!
  root.classList.add('editorBooks')
  let book:number|string=0,kind=0,query=''
  const sources=()=>books.filter(r=>r.kind===6&&!!r.owner)
  const official=()=>typeof book==='number'
  const author=()=>official()?null:sources().find(s=>s.id===book)?.owner??owner
  const inScope=()=>books.filter(r=>r.owner===author()&&r.data.book===book)
  const error=(e:any)=>{root.querySelector('output')!.textContent=e?.message||String(e)}
  async function save(row?:BookRow,data?:any){
    const q=bookTable()
    const op=row?(data?q.update({data,revision:row.revision+1}):q.delete()).eq('id',row.id).eq('revision',row.revision)
      :q.insert({kind:data.book==null?6:kind===7?2:kind,owner:data.book==null?owner:author(),data})
    const result=await op.select('id').single()
    if(result.error)throw Error('Não foi possível salvar. Confira sua permissão e recarregue o catálogo.')
    if(data&&data.book==null)book=result.data.id
    await loadBooks()
    if(source){modal?.close();return}
    draw()
  }
  function draw(){
    if(pageRoot)window.scrollTo(0,0)
    const sourcesList=sources()
    const ids:(number|string)[]=[0,1,...(owner?sourcesList.map(s=>s.id):[])]
    if(!ids.includes(book))book=0
    const tabs=[...bookNames.slice(0,2),...(owner?sourcesList.map(s=>s.data.name):[])]
    const selected=ids.indexOf(book)
    const own=owner===author(),write=!(official()&&kind===7)&&(own||(!official()&&permissions[book]===true))
    const bar=(arr:string[],sel:number,key:string)=>'<div class="bookTabs">'+arr.map((n,i)=>'<button data-'+key+'="'+i+'" class="'+(i===sel?'primary':'')+'">'+clean(n)+'</button>').join('')+'</div>'
    root.innerHTML='<p>'+(owner?'Livros oficiais, pessoais e recebidos. Compartilhe apenas os livros que você criou.':'Livros compartilhados com todos os jogadores.')+'</p>'+
      bar(tabs,selected,'source')+(owner?'<div class="row"><button id="newBook">+ Novo livro</button>'+(official()?'<span>Livro oficial · Somente leitura</span>':own?'<button id="renameBook">Editar livro</button><button id="shareBook">Compartilhar</button>':'<span>'+(write?'Editor':'Somente leitura')+'</span><button id="leaveBook">Sair do livro</button>')+'</div>':'')+
      (selected>=0?bar(types,kind===7?6:kind,'kind')+'<div class="row"><input type="search" placeholder="Buscar" aria-label="Buscar no livro"><button class="primary" id="newEntry">+ Adicionar '+single[kind]+'</button></div><div id="resultsBooks"></div>':'<p>Crie um livro para começar.</p>')+'<output role="alert"></output>'
    root.querySelectorAll<HTMLButtonElement>('[data-source]').forEach((b,i)=>b.onclick=()=>{book=ids[i];query='';draw()})
    root.querySelectorAll<HTMLButtonElement>('[data-kind]').forEach((b,i)=>b.onclick=()=>{kind=i===6?7:i;query='';draw()})
    if(!owner){
      const download=document.createElement('button')
      download.textContent='Baixar catálogo para uso local'
      download.onclick=()=>{
        const rows=books.filter(r=>r.owner===null&&r.kind<6).map(({kind,data})=>({kind,data}))
        const link=document.createElement('a')
        link.href=URL.createObjectURL(new Blob([JSON.stringify(rows)],{type:'application/json'}))
        link.download='books.json'
        link.click()
        setTimeout(()=>URL.revokeObjectURL(link.href),1000)
      }
      root.querySelector('p')!.append(' ',download)
    }
    if(owner)root.querySelector<HTMLButtonElement>('#newBook')!.onclick=()=>edit(6)
    if(selected<0)return
    if(owner&&own){
      root.querySelector<HTMLButtonElement>('#renameBook')!.onclick=()=>edit(6,sourcesList.find(s=>s.id===book))
      root.querySelector<HTMLButtonElement>('#shareBook')!.onclick=()=>sharing(root,String(book),draw)
    }
    if(!official()&&!own)root.querySelector<HTMLButtonElement>('#leaveBook')!.onclick=async()=>{
      if(!confirm('Sair do livro? Para voltar, você precisará de um link ativo.'))return
      try{await shareBook('leave',String(book));await loadBooks();draw()}catch(e){error(e)}
    }

    if(write)root.querySelector<HTMLButtonElement>('#newEntry')!.onclick=()=>edit(kind)
    if(!write)root.querySelector('#newEntry')!.remove()
    const input=root.querySelector('input')!
    input.value=query
    function list(){
      const pool:BookRow[]=kind===7&&book===0?modifications.map(m=>({id:m.name,kind,owner:null,revision:0,data:{...m,detail:m.help}})):inScope()
      const subtitle=(d:any)=>[d.element?'Maldição · '+d.element:'Modificação',scopes.get(d.scope)].join(' · ')
      const rows=pool.filter(r=>r.kind===kind&&(r.data.name+(kind===7?' '+subtitle(r.data)+' '+r.data.detail:'')).toLowerCase().includes(query.toLowerCase())).sort((a,b)=>a.data.name.localeCompare(b.data.name,'pt-BR'))
      const target=root.querySelector('#resultsBooks')!
      if(kind===7&&book===1&&!rows.length){
        target.innerHTML='<p>As modificações e maldições do livro básico estão em Ordem Paranormal.</p>'
        return
      }
      const count=rows.length===1?'1 registro':rows.length+' registros'
      target.innerHTML='<p>'+(rows.length?count:query?'Nenhum resultado para esta busca.':'Ainda não há registros nesta categoria.')+'</p>'+rows.map(r=>'<button><b>'+clean(r.data.name)+'</b><small>'+clean(kind===7?subtitle(r.data):r.data.archived?'Arquivada':kind===2?kinds[r.data.kind]:kind<2?r.data.description.slice(0,65):write?'Editar':'Consultar')+' ›</small></button>').join('')
      target.querySelectorAll('button').forEach((b,i)=>b.onclick=()=>edit(kind,rows[i]))
    }
    input.oninput=()=>{query=input.value;list()}
    list()
  }
  function edit(page:number,row?:BookRow){
    const d=structuredClone(row?.data??(page<3?entry('',0):{}))
    const form=document.createElement('form')
    root.replaceChildren(form)
    if(pageRoot)window.scrollTo(0,0)
    form.innerHTML='<h3>'+(row?'Editar ':'Adicionar ')+single[page]+'</h3>'
    const label=(s:string)=>{const l=document.createElement('label');l.textContent=s;form.append(l);return l}
    function field(title:string,value='',long=false){
      const el=document.createElement(long?'textarea':'input')
      el.value=value
      el.maxLength=long?20000:100
      label(title).append(el)
      return el
    }
    function select(title:string,values:string[],i=0){
      const el=document.createElement('select')
      el.innerHTML=options(values,i)
      label(title).append(el)
      return el
    }
    const name=field('Nome',d.name)
    name.required=true
    if(row&&(page===4||page===5))name.readOnly=true
    const read:(()=>void)[]=[]
    if(page===7){
      const type=select('Tipo',['Modificação','Maldição'],d.element?1:0)
      const keys=[...scopes.keys()]
      const scope=select('Equipamento compatível',[...scopes.values()],Math.max(0,keys.indexOf(d.scope)))
      const choices=[...elements,'Medo','Varia']
      const el=select('Elemento',choices,Math.max(0,choices.indexOf(d.element)))
      type.onchange=()=>{el.parentElement!.hidden=!type.selectedIndex}
      el.parentElement!.hidden=!type.selectedIndex
      read.push(()=>Object.assign(d,{improvement:true,scope:keys[scope.selectedIndex],element:type.selectedIndex?choices[el.selectedIndex]:''}))
    }
    if(page===0){
      const sections=[...paths.flatMap((p,i)=>i===3?[]:p), 'Poder paranormal','Poderes Gerais','Origem','Mundano']
      const group=select('Grupo ou trilha',sections,Math.max(0,sections.indexOf(d.description.split(' · ')[0])))
      const parts=d.description.split(' · ').slice(1)
      const milestone=parts.find((p:string)=>requirement(p))
      const level=select('Nível da trilha',['Sem concessão automática',...Array.from({length:20},(_,i)=>'Nível '+(i+1)+' · NEX '+Math.min(99,(i+1)*5)+'%')],requirement(d.description)?.level??0)
      const updateLevel=()=>{level.parentElement!.hidden=![0,1,2,5].some(i=>paths[i].slice(1).includes(sections[group.selectedIndex]))}
      group.onchange=updateLevel
      updateLevel()
      const info=field('Complemento do grupo',parts.filter((p:string)=>p!==milestone).join(' · '))
      const adjustments=['Nenhum','Defesa','Bloqueio','Esquiva','PV','Sanidade','PE','Deslocamento','PE por turno','Ataque','Dano',...skills]
      const effects=document.createElement('details')
      effects.innerHTML='<summary>Ajustes automáticos da trilha</summary><p>Use números negativos para penalidades. Os ajustes se somam aos efeitos já programados.</p>'
      form.append(effects)
      for(const suffix of ['',' 2',' 3',' 4']){
        const key='Ajuste'+suffix,amount='Valor'+suffix
        const mod=select(key,adjustments,Math.max(0,adjustments.indexOf(d.fields?.[key])))
        const value=field(amount,d.fields?.[amount]??'0')
        value.type='number'
        value.min='-999'
        value.max='999'
        effects.append(mod.parentElement!,value.parentElement!)
        read.push(()=>{
          if(mod.selectedIndex>0){
            if(level.parentElement!.hidden||!level.selectedIndex)throw Error('Selecione a trilha e o nível para aplicar ajustes.')
            d.fields??={}
            d.fields[key]=adjustments[mod.selectedIndex]
            d.fields[amount]=value.value||'0'
          }else if(d.fields){
            delete d.fields[key]
            delete d.fields[amount]
          }
        })
      }
      const el=select('Elemento',['Nenhum',...elements],elements.indexOf(d.element)+1)
      read.push(()=>{
        const section=sections[group.selectedIndex]
        const n=level.selectedIndex
        const gate=level.parentElement!.hidden||!n?'':paths[5].includes(section)?'Estágio '+n:'NEX '+Math.min(n*5,99)+'%'
        const extra=info.value.trim()
        if(section!==d.description.split(' · ')[0]||n!==(requirement(d.description)?.level??0)||extra!==parts.filter((p:string)=>p!==milestone).join(' · '))
          d.description=[section,extra,gate].filter(Boolean).join(' · ')
        d.element=elements[el.selectedIndex-1]
      })
    }
    if(page===1){
      const els=[...groups[1].slice(1),...Object.keys(unions)]
      const el=select('Elemento',els,Math.max(0,els.findIndex(x=>d.description.includes(x))))
      const circle=select('Círculo',['1º','2º','3º','4º'],Number(d.description.match(/(\d)º/)?.[1]??1)-1)
      read.push(()=>{if(!row||!d.description.includes(els[el.selectedIndex])||!d.description.includes((circle.selectedIndex+1)+'º'))d.description=els[el.selectedIndex]+' · '+(circle.selectedIndex+1)+'º Círculo'})
    }
    let weaponFields:((rolls:(HTMLInputElement|HTMLTextAreaElement)[])=>void)|undefined
    if(page===2){
      const type=select('Tipo',['Arma','Munição','Proteção','Item geral','Item amaldiçoado'],d.kind),cat=select('Categoria',['0','I','II','III','IV'],d.category)
      const spaces=field('Espaços',String(d.spaces)),crit=field('Crítico',d.critical)
      Object.assign(spaces,{type:'number',min:0,max:999,step:0.1,required:true})
      crit.placeholder='Ex. 19/x3'
      weaponFields=rolls=>{
        const controls=[crit,...rolls]
        const update=()=>{
          for(const control of controls)control.parentElement!.hidden=type.selectedIndex!==0&&!control.value
        }
        type.onchange=update
        update()
      }
      const specs=field('Características do item',d.description,true)
      read.push(()=>Object.assign(d,{kind:type.selectedIndex,category:cat.selectedIndex,spaces:Number(spaces.value),critical:crit.value,description:specs.value}))
    }
    if(page===1||page===2){
      const rolls=(page===1?['Dados','Discente','Verdadeiro']:['Dano','Dano alternativo','Dano extra']).map((t,i)=>field(t,d.rolls[i]))
      weaponFields?.(rolls)
      const fields=additionalFields(form,d.fields,page===1)
      read.push(()=>{
        d.rolls=rolls.map(x=>x.value.trim())
        const values=fields()
        if(Object.keys(values).length)d.fields=values
        else delete d.fields
      })
    }
    if(page===3){
      const trained=field('Perícias treinadas separadas por vírgula',d.trained?.join(', '))
      const story=field('História',d.story,true)
      read.push(()=>{
        d.story=story.value
        d.trained=trained.value.split(',').map(v=>v.trim()).filter(Boolean)
        if(d.trained.some((v:string)=>!skills.includes(v)))throw Error('Perícias aceitas — '+skills.join(', '))
      })
    }
    if(page===4){
      const base=select('Progressão da classe',classes.slice(0,5),d.base)
      base.disabled=!!row
      const summary=field('Resumo',d.summary,true),prof=field('Proficiências',d.prof)
      read.push(()=>Object.assign(d,{base:base.selectedIndex,summary:summary.value,prof:prof.value}))
    }
    if(page===3||page===4){
      const power=field('Poder inicial',d.power)
      power.required=true
      read.push(()=>{d.power=power.value.trim()})
    }
    if(page===5){
      const idx=[0,1,2,5],group=select('Classe',idx.map(i=>groups[0][i]),Math.max(0,idx.indexOf(d.group)))
      read.push(()=>{d.group=idx[group.selectedIndex]})
    }
    if(page!==3&&page!==6){
      const host=document.createElement('div')
      host.textContent='Descrição e efeitos'
      form.append(host)
      const detail=descriptionEditor(host,d.detail??'')
      read.push(()=>{d.detail=detail()
        if(d.detail.length>20000)throw Error('A descrição deve ter até 20.000 caracteres.')})
    }
    form.insertAdjacentHTML('beforeend','<output role="alert"></output><div class="row"><button type="button">Voltar</button>'+(row?'<button type="button" id="remove">'+(page===4?d.archived?'Restaurar':'Arquivar':'Excluir')+'</button>':'')+'<button class="primary">Salvar</button></div>')
    form.querySelector<HTMLButtonElement>('.row button')!.onclick=source?()=>modal?.close():draw
    if(source){
      form.querySelector('#remove')?.remove()
      form.querySelector('h3')!.textContent='Editar no livro · Atualiza todas as fichas vinculadas'
    }
    if(page===7&&official()||page!==6&&owner&&author()!==owner&&(official()||!permissions[book])){
      form.querySelectorAll('input,select,textarea').forEach(el=>el.setAttribute('disabled',''))
      form.querySelectorAll<HTMLElement>('.richArea').forEach(el=>el.contentEditable='false')
      form.querySelectorAll('.richTools,.bookFields button').forEach(el=>el.remove())
      form.querySelector('h3')!.textContent=d.name+' · Somente leitura'
      form.querySelectorAll('#remove,.primary').forEach(el=>el.remove())
      form.onsubmit=e=>e.preventDefault()
      return
    }
    async function commit(data?:any){
      const buttons=form.querySelectorAll('button')
      buttons.forEach(b=>b.disabled=true)
      try{await save(row,data)}catch(e){error(e)}finally{buttons.forEach(b=>b.disabled=false)}
    }
    if(row&&!source)form.querySelector<HTMLButtonElement>('#remove')!.onclick=()=>{
      if(page===6&&inScope().length)return error('Remova os conteúdos antes de excluir o livro.')
      if(page===5&&books.some(r=>r.kind===0&&r.data.description.split(' · ')[0]===d.name))return error('Mova as habilidades desta trilha antes de excluir.')
      if(confirm('Confirmar a alteração de “'+d.name+'”? As fichas salvas serão mantidas.'))void commit(page===4?{...d,archived:!d.archived}:undefined)
    }
    form.onsubmit=e=>{
      e.preventDefault()
      try{
        d.name=name.value.trim()
        if(!d.name||/[<>&"]/.test(d.name))throw Error('Use um nome sem caracteres de marcação.')
        if(page!==6)d.book=book
        read.forEach(fn=>fn())
        if(page===7&&!d.detail.trim())throw Error('Descreva o efeito da melhoria.')
        if(page<3&&!validRecords({...records(),lists:[[d],[],[]]}))throw Error('Revise os dados do registro.')
        if(books.some(r=>r.id!==row?.id&&r.kind===page&&r.data.name.toLowerCase()===d.name.toLowerCase()&&(page>=4&&page<=6||r.data.book===book&&(!page?r.data.description===d.description:true))))throw Error('Este nome já está em uso.')
        void commit(d)
      }catch(err){error(err)}
    }
  }
  if(source){
    book=source.data.book
    kind=source.kind
    edit(kind,source)
  }else draw()
}
