// Only the three formatting commands can produce markup. Stored text is never HTML.
export function rich(s:string){
  return s.replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('"','&quot;')
    .replace(/\*\*(.+?)\*\*/g,'<b>$1</b>').replace(/__(.+?)__/g,'<u>$1</u>').replace(/\*(.+?)\*/g,'<i>$1</i>')
    .replace(/\[(\/?[biu])\]/g,'<$1>')
}

const marks={b:'**',i:'*',u:'__'}
type Mark=keyof typeof marks
function serialize(root:HTMLElement){
  function read(node:Node,explicit:boolean):string{
    if(node.nodeType===Node.TEXT_NODE)return (node.textContent||'').replaceAll('\u00a0',' ')
    if(node.nodeName==='BR')return '\n'
    let text='',block=false
    for(const [i,child] of Array.from(node.childNodes).entries()){
      const next=/^(DIV|P|LI)$/.test(child.nodeName)
      if(i&&(block||next))text+='\n'
      if(child.nodeName!=='BR'||child.nextSibling)text+=read(child,explicit)
      block=next
    }
    const tag=({B:'b',STRONG:'b',I:'i',EM:'i',U:'u'} as Record<string,Mark>)[node.nodeName]
    if(!tag)return text
    const start=explicit?'['+tag+']':marks[tag],end=explicit?'[/'+tag+']':marks[tag]
    return text.split('\n').map(line=>line?start+line+end:'').join('\n')
  }
  const simple=read(root,false),explicit=read(root,true)
  return rich(simple)===rich(explicit)?simple:explicit
}

export function descriptionEditor(parent:HTMLElement,initial:string,label='Descrição'){
  const toolbar=document.createElement('div'),area=document.createElement('div')
  toolbar.className='richTools'
  area.className='richArea'
  area.contentEditable='true'
  area.setAttribute('role','textbox')
  area.setAttribute('aria-label',label)
  area.setAttribute('aria-multiline','true')
  area.innerHTML=rich(initial)
  parent.append(toolbar,area)
  let changed=false
  const commands=['bold','italic','underline']
  const buttons=commands.map((cmd,i)=>{
    const b=document.createElement('button')
    b.type='button'
    b.title=['Negrito','Itálico','Sublinhado'][i]
    b.setAttribute('aria-label',b.title)
    b.innerHTML=['<b>B</b>','<i>I</i>','<u>U</u>'][i]
    b.onmousedown=e=>e.preventDefault()
    b.onclick=()=>{
      area.focus()
      document.execCommand('styleWithCSS',false,'false')
      document.execCommand(cmd)
      update()
    }
    toolbar.append(b)
    return b
  })
  function update(){
    buttons.forEach((b,i)=>b.setAttribute('aria-pressed',String(document.activeElement===area&&document.queryCommandState(commands[i]))))
  }
  area.oninput=()=>{changed=true;update()}
  area.onfocus=area.onkeyup=area.onmouseup=area.onblur=update
  area.onpaste=e=>{
    e.preventDefault()
    const text=e.clipboardData?.getData('text/plain')??''
    if(/\*|__/.test(text))document.execCommand('insertHTML',false,rich(text).replace(/\r?\n/g,'<br>'))
    else document.execCommand('insertText',false,text)
  }
  area.ondrop=e=>e.preventDefault()
  area.onbeforeinput=e=>{
    if(e.inputType==='insertParagraph'){
      e.preventDefault()
      document.execCommand('insertLineBreak')
    }
  }
  return ()=>changed?serialize(area):initial
}
