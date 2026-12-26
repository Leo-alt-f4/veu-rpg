import {shareBook} from '../services/web.ts'
import {clean} from '../agents/wizard.ts'

export async function acceptBook(email:string){
  const token=location.hash.match(/^#livro=([a-f0-9-]{36})$/i)?.[1]
  if(!token)return
  history.replaceState(null,'',location.pathname+location.search)
  if(!confirm('Adicionar o livro compartilhado à conta '+email+'? O proprietário verá seu e-mail e poderá liberar a edição.'))return
  try{
    const name=await shareBook('join',token)
    alert('Livro disponível em Meus livros e nas fichas — '+name)
  }catch(e){alert(String(e))}
}

export function sharing(root:HTMLElement,id:string,back:()=>void){
  let busy=false
  async function run(op:string,person?:string){
    if(busy)return
    busy=true
    try{
      const {token,people}=await shareBook(op,id,person)
      const url=location.origin+'/#livro='+token
      root.innerHTML='<button id="backBooks">‹ Voltar</button><h3>Compartilhar livro</h3>'+
        '<p>Quem abrir o link e aceitar com uma conta poderá usar os conteúdos nas fichas. Só você pode liberar a edição.</p>'+
        (token?'<div class="row"><input aria-label="Link de leitura" readonly><button class="primary" id="copyLink">Copiar link</button></div><button id="stopLink">Desativar link</button><p>Desativar o link mantém os acessos já concedidos.</p>':'<button class="primary" id="makeLink">Criar link de leitura</button>')+
        '<h3>Pessoas com acesso</h3>'+(people.length?'':'<p>Ninguém aceitou o convite ainda.</p>')+
        people.map((p:any)=>'<div class="row"><span style="flex:1;overflow-wrap:anywhere">'+clean(p.email||p.id)+' · '+(p.editor?'Editor':'Leitor')+'</span><button data-role>'+(p.editor?'Somente leitura':'Permitir edição')+'</button><button data-remove>Remover</button></div>').join('')+
        '<button id="reloadPeople">Atualizar lista</button><output role="alert"></output>'
      const bind=(key:string,fn:()=>void)=>{const el=root.querySelector<HTMLButtonElement>('#'+key);if(el)el.onclick=fn}
      bind('backBooks',back)
      bind('reloadPeople',()=>run('list'))
      bind('makeLink',()=>run('create'))
      bind('stopLink',()=>run('stop'))
      if(token){
        const input=root.querySelector('input')!
        input.value=url
        bind('copyLink',async()=>{
          input.select()
          try{await navigator.clipboard.writeText(url);root.querySelector('output')!.textContent='Link copiado.'}
          catch{root.querySelector('output')!.textContent='Copie o endereço selecionado.'}
        })
      }
      root.querySelectorAll<HTMLButtonElement>('[data-role]').forEach((btn,i)=>btn.onclick=()=>{
        const p=people[i]
        if(p.editor||confirm('Permitir que '+p.email+' adicione, edite e exclua conteúdos do livro original?'))void run(p.editor?'read':'edit',p.id)
      })
      root.querySelectorAll<HTMLButtonElement>('[data-remove]').forEach((btn,i)=>btn.onclick=()=>{
        if(confirm('Remover o acesso e desativar o link atual? Os demais participantes mantêm o acesso.'))void run('remove',people[i].id)
      })
    }catch(e){alert(String(e))}finally{busy=false}
  }
  void run('list')
}
