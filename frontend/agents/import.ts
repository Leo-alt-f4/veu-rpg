import {blank,classes,skills} from '../../shared/agents/model.ts'


// Template contents stay inert. Only extracted plain values enter the form.
export function readCris(html:string){
  const template=document.createElement('template')
  template.innerHTML=html
  const root=template.content.querySelector('.sheet-wrapper')
  if(!root)throw Error('Não encontrei a ficha no HTML. Copie o HTML já carregado da página de um agente.')
  const a=blank()
  const text=(selector:string)=>root.querySelector(selector)?.textContent?.trim()||''
  const values=(selector:string)=>Array.from(root.querySelectorAll<HTMLInputElement>(selector),e=>e.value.trim())
  const [name,player,origin,role]=values('.header-info-container input')
  a.name=name||''
  a.player=player||''
  a.origin=origin||''
  if(classes.includes(role))a.role=role
  a.stats=['dex','str','int','pre','con'].map(c=>Number(text('.attr.'+c)))
  a.level=Number(text('.nex-container .dropdown-button')||1)
  const pe=values('.pe-input')
  a.nex=Number(pe[0]?.replace('%',''))||0
  a.turn=Number(pe[1])||0
  a.speed=Number(values('.desl-container input')[0])||0
  const defense=values('.defense-input input')
  a.equipment=Number(defense[0])||0
  a.extra=Number(defense[1])|| (Number(text('.defense-value'))||10+a.stats[0])-10-a.stats[0]-a.equipment
  const other=values('.other-defense-div input')
  a.block=Number(other[0])||0
  a.dodge=Number(other[1])||0
  const info=values('.info-view .info-line input')
  a.armor=info[0]||''
  a.resist=info[1]||''
  a.prof=info[2]||''
  const bars=Array.from(root.querySelectorAll<HTMLElement>('.info-bar-container'))
  const percentages=bars.map((bar,i)=>{
    const inputs=bar.querySelectorAll('input')
    a.current[i]=Number(inputs[0]?.value)||0
    a.max[i]=Number(inputs[1]?.value)||0
    return bar.querySelector('.info-bar-label')?.textContent+' '+(bar.style.cssText.match(/[\d.]+%/)?.[0]||'?')
  })
  if(bars.length!==3)throw Error('Formato de recursos desconhecido. Use uma ficha com vida, sanidade e esforço.')
  root.querySelectorAll('.skills-table tbody tr').forEach(row=>{
    const i=skills.indexOf(row.querySelector('.naked-button')?.firstChild?.textContent?.trim()||'')
    if(i<0)return
    const [attr,train]=row.querySelectorAll('.dropdown-button')
    const s=a.skills[i]
    const id=['AGI','FOR','INT','PRE','VIG'].indexOf(attr?.textContent?.trim()||'')
    if(id>=0)s.attr=id
    s.training=Number(train?.textContent)||0
    s.other=Number(row.querySelector('.skill-bonus')?.textContent?.replace(/[()\s]/g,'')) - s.training || 0
  })
  root.querySelectorAll('.sheet-tab .card').forEach(card=>{
    const [d,c]=card.querySelectorAll('.item-info span')
    if(d&&c)a.attacks.push({name:card.querySelector('.title')?.textContent||'',damage:d.textContent||'',critical:c.textContent||''})
  })
  a.texts[4]='Importação parcial. Confira todos os campos, especialmente a classe e os valores ausentes. '+percentages.join(', ')
  return a
}
