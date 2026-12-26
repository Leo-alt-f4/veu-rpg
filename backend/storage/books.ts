import {readFileSync,existsSync} from 'node:fs'
import type {BookRow} from '../../shared/books/books.ts'

export function readLocalBooks():BookRow[]{
  const file=new URL('../../data/books.json',import.meta.url)
  if(!existsSync(file))return []
  const rows=JSON.parse(readFileSync(file,'utf8'))
  if(!Array.isArray(rows)||rows.some(r=>r.owner!=null||!Number.isInteger(r.kind)||r.kind<0||r.kind>5||!r.data?.name))
    throw Error('Catálogo local inválido. Confira data/books.json.')
  return rows.map(({kind,data},i)=>({id:String(i),owner:null,revision:1,kind,data}))
}
