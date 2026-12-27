import {entry,unions,type Entry} from '../agents/records.ts'

// Conteúdo opcional original. Não altera os catálogos dos livros.
const ideas:Record<keyof typeof unions,[string,string,string,string,string,string]>={
  Sacrilégio:['Pulso profano','Após sofrer dano, gaste 1 PE para receber +2 no próximo ataque até o fim do seu próximo turno.','O bônus passa a +5.','Faísca visceral','Uma descarga causa 2d6 de Sacrilégio a um ser em alcance curto. Reflexos reduz à metade.','2d6'],
  Assombração:['Eco espectral','Uma vez por cena, gaste 1 PE para repetir um teste de Percepção para localizar um ser oculto. Use o segundo resultado.','Escolha qual resultado usar.','Passos no vazio','Por uma rodada, reproduza seus passos em um ponto em alcance curto. Um ouvinte que passar em Vontade reconhece a ilusão.',''],
  Transmissão:['Frequência oculta','Por 1 PE, receba +2 em Tecnologia para decifrar um sinal.','O bônus passa a +5.','Canal fechado','Envie uma frase mental a um aliado visível em alcance médio. Ele pode responder com outra frase.',''],
  Intenção:['Leitura do pulso','Por 1 PE, receba +2 em Intuição para avaliar uma mentira.','O bônus passa a +5.','Impulso comum','Um aliado em alcance curto recebe +2 no próximo teste de resistência até o início do seu próximo turno.',''],
  Tinta:['Marca persistente','Por 1 PE, receba +2 em Sobrevivência para rastrear um ser ferido.','O bônus passa a +5.','Mancha voraz','Uma mancha atinge um ser em alcance curto e causa 2d6 de Tinta. Fortitude reduz à metade.','2d6'],
  Sintropia:['Vestígio ordenado','Por 1 PE, receba +2 em Investigação para reconstituir a ordem de acontecimentos.','O bônus passa a +5.','Recompor vestígio','Ao tocar um objeto quebrado, projete por uma rodada uma imagem de como era antes de quebrar. A imagem não restaura sua função.','']
}
export const unionPowers:Entry[]=[],unionRituals:Entry[]=[]
for(const [element,[power,base,bonus,ritual,effect,formula]] of Object.entries(ideas)){
  unionPowers.push({...entry(power),fields:{Categoria:'Poder paranormal',Elemento:element,Fonte:'Novos Elementos'},description:base+'\n\nAfinidade: '+bonus})
  unionRituals.push({...entry(ritual),fields:{Elemento:element,Círculo:'1',Execução:'Padrão',Fonte:'Novos Elementos'},description:effect,rolls:[formula,'','']})
}
export const isUnion=(el?:string)=>!!el&&Object.hasOwn(unions,el)
export function isUnionEntry(e:Entry,page:number){
  return e.fields?.Fonte==='Novos Elementos'&&(page===0?unionPowers:unionRituals).some(v=>v.name===e.name&&v.description===e.description)
}
