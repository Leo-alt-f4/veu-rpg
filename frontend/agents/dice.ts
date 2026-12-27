import {testRoll,rollSum} from '../../shared/rules/progression.ts'
import {popup} from './panels.ts'
import {toast,esc} from '../ui/feedback.ts'

const historyLog:string[]=[]
export function report(text:string){
  historyLog.unshift(text)
  historyLog.length=Math.min(historyLog.length,30)
  toast(text)
}
export function roll(label:string,count:number,bonus:number){
  const result=testRoll(count,bonus)
  report(label+' · '+result.total+'\n['+result.dice.join(', ')+'] · d20 escolhido '+result.natural+' · Bônus '+bonus)
}
export function expression(s:string){
  try{
    const result=rollSum(s)
    report(s+' = '+result.total+'\n'+result.detail)
  }catch(e){toast(String(e))}
}
// A silhueta do botão é independente das faces usadas na rolagem.
export function dieShape(sides:number){
  if(sides===4)return 'polygon(50% 2%,100% 92%,0% 92%)'
  if(sides===6)return 'polygon(6% 6%,94% 6%,94% 94%,6% 94%)'
  const vertices=sides-2
  const points=Array.from({length:vertices},(_,i)=>{
    const angle=(2*i+(vertices%4===0?1:0))*Math.PI/vertices
    return (50+49*Math.sin(angle)).toFixed(3)+'% '+(50-49*Math.cos(angle)).toFixed(3)+'%'
  })
  return 'polygon('+points.join(',')+')'
}
export function dicePanel(){
  const modal=popup('Dados',`<div class="diceDesk">
    <div class="diceResult" aria-live="polite"><span>Total</span><strong>—</strong><output>Escolha os dados ou digite uma fórmula.</output></div>
    <div class="diceSet">${[4,6,8,10,12,20,100].map(n=>`<button data-sides="${n}" style="clip-path:${dieShape(n)}" aria-label="Adicionar d${n}"><b>d${n}</b></button>`).join('')}</div>
    <form><label>Fórmula<input name="formula" placeholder="2d6+1d4" maxlength="240" autocomplete="off"></label>
    <label>Modificador ±<input name="modifier" type="number" min="-9999" max="9999" value="0"></label>
    <button class="primary">Rolar</button><button type="reset">Limpar</button></form>
    <div class="row"><h3>Histórico da sessão</h3><button class="clearRolls">Apagar histórico</button></div><div class="rollLog"></div></div>`)
  modal.classList.add('diceModal')
  const form=modal.querySelector('form')!,formula=form.querySelector('input')!
  const show=()=>modal.querySelector('.rollLog')!.innerHTML=historyLog.map(s=>'<p>'+esc(s)+'</p>').join('')||'Nenhuma rolagem nesta sessão.'
  show()
  modal.querySelector<HTMLButtonElement>('.clearRolls')!.onclick=()=>{historyLog.length=0;show()}
  modal.querySelectorAll<HTMLButtonElement>('[data-sides]').forEach(b=>b.onclick=()=>{
    const die='d'+b.dataset.sides
    const terms=formula.value.trim().split('+')
    const index=terms.findIndex(t=>/^\d*d\d+$/.test(t)&&t.endsWith(die))
    if(index>=0)terms[index]=(Number(terms[index].split('d')[0]||1)+1)+die
    else terms.push('1'+die)
    formula.value=terms.filter(Boolean).join('+')
  })
  const total=modal.querySelector('strong')!,detail=modal.querySelector('output')!
  form.onreset=()=>{total.textContent='—';detail.textContent='Escolha os dados ou digite uma fórmula.'}
  form.onsubmit=e=>{
    e.preventDefault()
    const mod=Number(form.querySelectorAll('input')[1].value)
    const s=(formula.value.trim()||'1d20')+(mod>0?'+'+mod:mod||'')
    try{
      const result=rollSum(s)
      total.textContent=String(result.total)
      detail.textContent=result.detail
      historyLog.unshift(s+' = '+result.total+'\n'+result.detail)
      historyLog.splice(30)
      show()
    }catch(err){total.textContent='—';detail.textContent=String(err)}
  }
}
