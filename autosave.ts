// Serialize writes so a later revision can never arrive before an earlier one.
export function autosave(write:()=>Promise<void>,status:(message:string,dirty:boolean)=>void,delay=350){
  let revision=0,saved=0,timer:ReturnType<typeof setTimeout>|undefined
  let writing:Promise<boolean>|undefined
  let retries=0,closed=false
  function change(){
    revision++
    retries=0
    status('Salvando…',true)
    clearTimeout(timer)
    timer=setTimeout(flush,delay)
  }
  async function run(){
    while(saved!==revision&&!closed){
      const next=revision
      try{
        await write()
        saved=next
        retries=0
      }catch(error){
        if(closed)return false
        if(next!==revision)continue
        const message=error instanceof Error?error.message:String(error)
        status('Não salvo · '+message,true)
        if(error instanceof TypeError&&retries<4)timer=setTimeout(flush,1000*2**retries++)
        return false
      }
    }
    if(!closed)status('Salvo',false)
    return true
  }
  function flush():Promise<boolean>{
    clearTimeout(timer)
    if(!writing)writing=run().finally(()=>{writing=undefined})
    return writing
  }
  function stop(){closed=true;clearTimeout(timer)}
  return {change,flush,stop}
}
