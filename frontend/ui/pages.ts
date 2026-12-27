import {libraryPages} from '../../shared/pages.ts'
import {customLibrary,readLibrary} from '../agents/panels.ts'

const titles=['Habilidades','Rituais','Itens']
const descriptions=['Poderes de classe, trilha, origem e elementos.','Rituais, círculos, efeitos e dados de conjuração.','Armas, munições, proteções e acessórios.']

export async function showPage(owner:string|null,admin:boolean){
  const path=location.pathname.split('/').at(-1)!
  const index=libraryPages.indexOf(path)
  const library=path==='personalizados'||index>=0
  const books=path==='livros'
  if(!library&&!books&&path!=='administracao')return false
  if(!library&&(!owner||(!books&&!admin))){
    location.replace('./agentes')
    return true
  }
  const title=library?(titles[index]??'Personalizados'):books?'Meus livros':'Administração'
  document.title='Véu • '+title
  const action=library?'customLibrary':books?'books':'adminBooks'
  document.querySelectorAll<HTMLButtonElement>('body > header nav button').forEach(b=>{
    b.classList.toggle('active',b.dataset.action===action)
    if(b.dataset.action===action)b.setAttribute('aria-current','page')
  })
  const area=document.createElement('div')
  area.id='workspace'
  area.setAttribute('role','main')
  const main=document.querySelector('main')!
  main.hidden=true
  main.after(area)
  area.innerHTML='<div class="crumbs"><a href="./agentes">Agentes</a>'+
    (index>=0?' / <a href="./personalizados">Personalizados</a>':'')+' / '+title+'</div><h1>'+title+'</h1>'
  const host=document.createElement('div')
  area.append(host)
  if(!library){
    const {adminPanel}=await import('../books/admin.ts')
    adminPanel(books?owner:null,undefined,host)
    return true
  }
  if(index<0){
    const lists=readLibrary()
    host.innerHTML='<p>Crie e organize conteúdo para usar em todas as suas fichas.</p><div class="collections">'+
      libraryPages.map((slug,i)=>`<a href="./${slug}"><span>${lists[i].length} ${lists[i].length===1?'registro':'registros'}</span>
        <h2>${titles[i]}</h2><p>${descriptions[i]}</p><b>Abrir ${slug} →</b></a>`).join('')+'</div>'
    return true
  }
  host.insertAdjacentHTML('beforebegin','<div class="collectionLinks">'+libraryPages.map((slug,i)=>
    '<a href="./'+slug+'" '+(index===i?'aria-current="page"':'')+'>'+titles[i]+'</a>').join('')+'</div>')
  customLibrary(host,index)
  return true
}
