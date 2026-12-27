import {app} from './server.ts'
import {join} from 'node:path'
import {homedir} from 'node:os'
import {mkdirSync} from 'node:fs'

const dir=join(process.env.LOCALAPPDATA||homedir(),'veu-rpg','develop')
mkdirSync(dir,{recursive:true})
const file=join(dir,'sandbox.sqlite')
app(file,true,[],true).listen(4180,'127.0.0.1',()=>{
  console.log('Véu DEVELOP · http://127.0.0.1:4180/agentes',file)
})
