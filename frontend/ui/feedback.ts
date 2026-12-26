export const esc=(s:string)=>s.replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('"','&quot;')
let timer:number
export function toast(message:string){
  const t=document.querySelector<HTMLElement>('#toast')!
  t.textContent=message
  t.showPopover()
  clearTimeout(timer)
  timer=window.setTimeout(()=>t.hidePopover(),5200)
}
