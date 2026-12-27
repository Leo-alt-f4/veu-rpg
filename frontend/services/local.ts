import {installBooks,bookAccess,type BookRow} from '../../shared/books/books.ts'

export let permissions:Record<string,boolean>={}
let owner=''
export function setLocalOwner(id:string){owner=id}
export async function currentOwner(){return owner}
async function call(op:string,payload:object={}){
  const response=await fetch('/api/dev-books',{method:'POST',headers:{'Content-Type':'application/json','X-Veu-User':owner},body:JSON.stringify({op,...payload})})
  const data=await response.json()
  if(!response.ok)throw Error(String(data))
  return data
}
export const shareBook=(op:string,target?:string,person?:string)=>call(op,{target,person})
export async function loadBooks(){
  const state=await call('list')
  permissions=state.permissions
  installBooks(state.rows)
  bookAccess(owner,permissions)
  return state.admin
}
export async function revisions(ids:string[]){
  const rows:BookRow[]=(await call('list')).rows
  return {data:rows.filter(r=>ids.includes(r.id)),error:null}
}
export async function writeBook(row:BookRow|undefined,kind:number,author:string|null,data:any){
  return {data:await call('save',{id:row?.id,revision:row?.revision,kind,data}),error:null}
}
