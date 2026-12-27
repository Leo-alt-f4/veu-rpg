import {createClient} from '@supabase/supabase-js'
import {syncBooks} from '../../shared/books/book-sync.ts'
import {valid} from '../../shared/agents/model.ts'
import {emptyState,change} from './web-state.ts'

const db=createClient('https://huzrpddqbrdmfbarvhvi.supabase.co','sb_publishable_Tr6UQQP-41LcRgt3TcqCSQ_SqKlIxOa')
export let permissions:Record<string,boolean>={}
export function setLocalOwner(_id:string){throw Error('Ambiente incompatível.')}
export async function shareBook(op:string,target?:string,person?:string){
  const {data,error}=await db.rpc('veu_share_book',{op,target:target??null,person:person??null})
  if(error)throw Error(error.message)
  return data
}
export async function currentOwner(){
  const user=(await db.auth.getSession()).data.session?.user
  if(!user)throw Error('Entre na sua conta.')
  return user.id
}
const bookTable=()=>db.from('veu_books')
export const revisions=(ids:string[])=>bookTable().select('id,revision').in('id',ids)
export function writeBook(row:{id:string,revision:number}|undefined,kind:number,owner:string|null,data:any){
  const q=bookTable()
  const op=row?(data?q.update({data,revision:row.revision+1}):q.delete()).eq('id',row.id).eq('revision',row.revision)
    :q.insert({kind,data,owner})
  return op.select('id').single()
}
export async function loadBooks(){
  const rows=[]
  for(let offset=0;;offset+=500){
    const {data,error}=await bookTable().select('*').order('id').range(offset,offset+499)
    if(error)throw error
    rows.push(...data)
    if(data.length<500)break
  }
  const {installBooks,bookAccess}=await import('../../shared/books/books.ts')
  permissions=await shareBook('mine')
  installBooks(rows)
  bookAccess(await currentOwner(),permissions)
  const {data}=await db.rpc('veu_is_admin')
  return data===true
}
const table=()=>db.from('veu_accounts')
export async function cloud(path:string,method:string,input:any,account:number|string){
  if(path==='logout'){
    const {error}=await db.auth.signOut({scope:'local'})
    if(error)throw error
    return true
  }
  if(path==='login'||path==='register'){
    const credentials={email:input.name.trim(),password:input.password}
    const result=path==='register'?await db.auth.signUp({...credentials,options:{emailRedirectTo:location.origin+location.pathname}}):await db.auth.signInWithPassword(credentials)
    if(result.error)throw Error(result.error.message)
    if(!result.data.session)throw Error('Confira seu e-mail para confirmar a conta e depois clique em Entrar.')
  }
  const {data:{session},error}=await db.auth.getSession()
  if(error)throw error
  if(!session&&path==='session')return {first:false}
  if(!session||account&&session.user.id!==account)throw Error('Sessão alterada. Recarregue a página.')
  const owner=session.user.id
  const read=await table().select('version,state').eq('owner',owner).maybeSingle()
  if(read.error)throw Error(read.error.message)
  const state=read.data?.state??emptyState()
  if(['session','login','register'].includes(path))return {id:owner,name:session.user.email,revision:state.revision,library:state.library}
  const reading=path==='agents'&&method==='GET'
  if(reading){
    const updated=structuredClone(state.agents)
    if(!syncBooks(updated))return state.agents
    // Uma ficha antiga incompatível não deve impedir a abertura das demais.
    state.agents=updated.map((a,i)=>valid(a)?a:state.agents[i])
  }

  const result=reading?state.agents:change(state,path,method,structuredClone(input))
  const write=read.data
    ?table().update({state,version:read.data.version+1}).eq('owner',owner).eq('version',read.data.version)
    :table().insert({owner,state})
  const saved=await write.select('version').maybeSingle()
  if(saved.error&&saved.error.code!=='23505')throw Error(saved.error.message)
  if(!saved.data)throw Error('Dados alterados em outra janela. Recarregue antes de editar.')
  return result
}
