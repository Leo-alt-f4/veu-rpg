import {autoValues} from './progression.ts'
export const bookNames=['Ordem Paranormal','Sobrevivendo ao Horror']
import {entry} from './records.ts'
import {blank,baseIndex,classes,skills,type Sheet} from './model.ts'

const rows=`Acadêmico|Ciências Investigação|Saber é Poder
Agente de Saúde|Intuição Medicina|Técnica Medicinal
Amnésico||Vislumbres do Passado
Artista|Artes Enganação|Magnum Opus
Atleta|Acrobacia Atletismo|110%
Chef|Fortitude Profissão|Ingrediente Secreto
Criminoso|Crime Furtividade|O Crime Compensa
Cultista Arrependido|Ocultismo Religião|Traços do Outro Lado
Desgarrado|Fortitude Sobrevivência|Calejado
Engenheiro|Profissão Tecnologia|Ferramenta Favorita
Executivo|Diplomacia Profissão|Processo Otimizado
Investigador|Investigação Percepção|Faro para Pistas
Lutador|Luta Reflexos|Mão Pesada
Magnata|Diplomacia Pilotagem|Patrocinador da Ordem
Mercenário|Iniciativa Intimidação|Posição de Combate
Militar|Pontaria Tática|Para Bellum
Operário|Fortitude Profissão|Ferramenta de Trabalho
Policial|Percepção Pontaria|Patrulha
Religioso|Religião Vontade|Acalentar
Servidor Público|Intuição Vontade|Espírito Cívico
Teórico da Conspiração|Investigação Ocultismo|Eu Já Sabia
T.I.|Investigação Tecnologia|Motor de Busca
Trabalhador Rural|Adestramento Sobrevivência|Desbravador
Trambiqueiro|Crime Enganação|Impostor
Universitário|Atualidades Investigação|Dedicação
Vítima|Reflexos Vontade|Cicatrizes Psicológicas
Amigo dos Animais|Adestramento Percepção|Companheiro Animal
Astronauta|Ciências Fortitude|Acostumado ao Extremo
Chef do Outro Lado|Ocultismo Profissão|Fome do Outro Lado
Colegial|Atualidades Tecnologia|Poder da Amizade
Cosplayer|Artes Vontade|Não é fantasia, é cosplay!
Diplomata|Atualidades Diplomacia|Conexões
Explorador|Fortitude Sobrevivência|Manual do Sobrevivente
Experimento|Atletismo Fortitude|Mutação
Fanático por Criaturas|Investigação Ocultismo|Conhecimento Oculto
Fotógrafo|Artes Percepção|Através da Lente
Inventor Paranormal|Profissão Vontade|Invenção Paranormal
Jovem Místico|Ocultismo Religião|A Culpa é das Estrelas
Legista do Turno da Noite|Ciências Medicina|Luto Habitual
Mateiro|Percepção Sobrevivência|Mapa Celeste
Mergulhador|Atletismo Fortitude|Fôlego de Nadador
Motorista|Pilotagem Reflexos|Mãos no Volante
Nerd Entusiasta|Ciências Tecnologia|O Inteligentão
Profetizado|Vontade|Luta ou Fuga
Psicólogo|Intuição Profissão|Terapia
Repórter Investigativo|Atualidades Investigação|Encontrar a Verdade`
const horrorOrigins:Record<string,string>={
  "AMIGO DOS ANIMAIS": "Gabriela “Louie” Arsenal Paranormal Você desenvolveu uma conexão muito forte com outros seres: os animais. Seja por nunca ter se dado muito bem com humanos ou por preferir a companhia de um melhor amigo de quatro patas, você leva sua vida ao lado de um bichano e até mesmo aprende com a natureza perceptiva deles.",
  "ASTRONAUTA": "Outrora limitada a membros de algumas agências espaciais estatais, a profissão de explorador espacial se tornou mais acessível conforme mais países, e até mesmo empresas privadas, se envolveram com viagens na fronteira final. Como um astronauta, você se acostumou à pressão de ser responsável pela vida de seus colegas e por experimentos de milhões de reais. E foi na escuridão do espaço que você descobriu que não estamos sozinhos.",
  "CHEF DO OUTRO LADO": "Julie Sathler | Ateliê Secreto Você nunca foi muito bom na culinária convencional. Depois de sobreviver ao paranormal, entretanto, descobriu um talento que é considerado um grande tabu até mesmo pelos ocultistas mais experientes: cozinhar e ingerir entidades do Outro Lado. Acreditando estar realizando algum tipo de arte gastronômica esotérica, ou simplesmente por se render a impulsos incontroláveis, você elabora pratos nunca vistos antes misturando ingredientes comuns da Realidade com aquilo que não deveria existir. Você é a prova viva do ditado popular: “tem gosto pra tudo”.",
  "COLEGIAL": "Você era um aluno do colegial e tinha uma rotina baseada nos estudos, nas amizades e nos dramas típicos de alguém da sua idade, até que um encontro com o paranormal mudou sua vida. Tendo se unido à Ordem com uma mentalidade juvenil e pouca experiência de vida, você descobriu que sua verdadeira força está nos amigos que fizer pelo caminho.",
  "COSPLAYER": "Rafael “Damnu” e Victor Moda Toca dos Monstros Você é apaixonado pela arte do cosplay e dedicou sua vida a criar a melhor fantasia possível. Constantemente questionado por pessoas que confundem seus gostos e preferências artísticas com acusações ignorantes, você se acostumou a seguir em frente. Confrontado com o paranormal, você colocou sua arte, e sua resiliência, a serviço da Ordem.",
  "DIPLOMATA": "Você atuava em uma área onde as habilidades sociais e políticas eram ferramentas indispensáveis. Talvez fosse representante comercial de uma empresa, membro de um partido político ou embaixador do governo. Em algum momento, entretanto, você teve uma experiência paranormal que revelou entidades com as quais não se é possível negociar. Agora, você usa os contatos que adquiriu para combater o Outro Lado.",
  "EXPLORADOR": "Guilherme “Guirassol” e João Vitor “Vapor” Arquivo do Medo Você é uma pessoa que se interessa muito por história ou geografia, frequentemente embarcando em trilhas e explorações para enriquecer seus estudos. Suas aventuras tornaram seu corpo mais resistente e capaz de se manter firme mesmo nas situações mais adversas. No entanto, um encontro trágico com o paranormal marcou sua jornada.",
  "EXPERIMENTO": "Você foi uma cobaia em um experimento físico. Pode ter sido um voluntário em um procedimento experimental legítimo, ou submetido a experimentos científicos ou paranormais contra sua vontade. Qualquer que seja a natureza desse evento, causou alterações permanentes em seu corpo, como um cheiro forte de químicos, cicatrizes ou manchas estranhas, ou outra metamorfose claramente antinatural. Elas concedem capacidades extraordinárias, mas trazem um estigma que provoca reações negativas em outras pessoas.",
  "FANÁTICO POR CRIATURAS": "Everson “Akkiel” e Yasmim Furtado | Grimório Paranormal Você sempre foi obcecado pelo sobrenatural. Desde que pode se lembrar, a ideia de encontrar uma criatura o fascina tanto quanto o assusta. Essa faísca fez você se tornar um “caçador de monstros”, dedicando-se a localizar as feras citadas em documentários sensacionalistas. Para você, todo rumor e crendice pode esconder um fundo de verdade. Talvez uma de suas pesquisas o tenha levado diretamente a uma criatura paranormal, ou talvez elas tenham encontrado você primeiro. Afinal, você nunca esteve se escondendo.",
  "FOTÓGRAFO": "Você é um artista visual que usa câmeras para capturar momentos e transmitir histórias através de imagens estáticas. Costumeiramente movido pela paixão de observar o mundo ao seu redor, buscando ângulos únicos e perspectivas singulares para documentar a vida e a sociedade, você não fazia ideia de que encontraria elementos paranormais através de sua lente.",
  "INVENTOR PARANORMAL": "Bruno Sargi | C.R.I.S. A curiosidade e a criatividade fizeram de você uma pessoa que busca constantemente desafiar limites e criar soluções inovadoras, sendo mais de uma vez intitulado como um “cientista louco”. Você teve contato com o paranormal por meio de seus experimentos ou foi procurado pela Ordem porque suas pesquisas chamaram atenção demais. De qualquer forma, o Outro Lado inspira você a utilizar o desconhecido em suas invenções.",
  "JOVEM MÍSTICO": "Ramon “PlayRay” e João “Portill” | A Passagem Você possui uma profunda conexão com sua espiritualidade, suas crenças ou o próprio universo. Essa conexão faz com que você veja o mundo e viva sua vida de forma diferente e peculiar, características que o tornaram mais suscetível a um encontro com o paranormal.",
  "LEGISTA DO TURNO DA NOITE": "Ivo “Eddu” e Ana Beatriz “Bix” | Arquivos Confidenciais Em um trabalho como o seu, é de se esperar que você já tenha visto muita coisa. No entanto, quando o sol se põe, seus colegas vão embora e a luz artificial deixa cantos sombrios do necrotério, talvez você veja mais do que gostaria. Os sons que poderiam ter sido fruto de sua imaginação se revelaram mais do que um truque da sua própria mente, fazendo você descobrir que nem sempre a morte é o fim de tudo.",
  "MATEIRO": "Você conhece áreas rurais e selvagens. Você pode ser um guia florestal, um biólogo de campo ou simplesmente um entusiasta da vida selvagem. Qualquer que seja sua relação com a natureza, ela foi sua porta para o contato com o Outro Lado.",
  "MERGULHADOR": "Seja por profissão ou por hobby, você é um aventureiro subaquático que explora os mistérios e maravilhas do mundo submerso. Trajando seu equipamento de mergulho, você consegue se aventurar a grandes profundidades para descobrir um mundo totalmente diferente daquele que conhecemos na superfície. Infelizmente, no dia em que você olhou para o abismo, ele encarou você de volta.",
  "MOTORISTA": "Você é um caminhoneiro, motorista de aplicativo, motoboy, piloto de corrida, motorista de ambulância ou qualquer outro tipo de condutor profissional. Você levava a vida transportando cargas ou passageiros, até o dia em que suas viagens cruzaram o caminho do Outro Lado.",
  "NERD ENTUSIASTA": "Daniel Dill e Lukas Castanho Remate Paranormal Você dedicou muito do seu tempo aprendendo sobre videogames, RPGs de mesa, ficção científica ou qualquer outro assunto considerado “nerd”. Sua obsessão em pesquisar fundo seus assuntos de interesse e sua capacidade em lidar com os mais variados temas chamou a atenção de organizações paranormais.",
  "PSICÓLOGO": "Luiz Giovane e Matheus Santana Missões Ordem Você se especializou no estudo e tratamento das questões mentais do ser humano. Em sua prática profissional, você teve contato com o paranormal e descobriu que algumas aflições mentais possuem origens sombrias e perigosas. Agora, você emprega seus conhecimentos para enfrentar o Outro Lado.",
  "PROFETIZADO": "Como qualquer pessoa, você vai morrer. Entretanto, diferente delas, você sabe como isso vai acontecer. De algum jeito, seja por pesadelos, pensamentos intrusivos ou até visões inesperadas, você tem uma premonição clara — ou misteriosa e enigmática — de como serão seus últimos momentos de vida. O mestre pode determinar essa “cena de morte” em segredo e revelar apenas os detalhes que você já premuniu ou ambos podem determinar as condições para esse inevitável falecimento. A cena pode ser bem detalhada ou conter apenas alguns sinais. Por exemplo: “você se vê pendurado em um gancho de carne, sangrando até desfalecer, no subsolo de um açougue” ou “a única coisa de que se lembra é da visão de um gancho”. Será que você é capaz de mudar seu próprio destino?",
  "REPÓRTER INVESTIGATIVO": "Você está sempre em busca de histórias significativas, investigando eventos, entrevistando fontes e analisando dados para descobrir a verdade por trás dos acontecimentos. Profissionais do seu ramo costumam ser curiosos, persistentes e, em muitos casos, éticos em sua busca pela verdade. Por outro lado, essa profissão leva pessoas ao encontro do indescritível, e com você não foi diferente."
}
export const origins=rows.split('\n').map((row,index)=>{
  const [name,list,power]=row.split('|')
  return {name,story:horrorOrigins[name.toUpperCase()]??'',trained:list?list.split(' '):[],power,book:index<26?0:1}
})
export const roles=[
  ['Você mantém a linha de frente quando uma investigação se transforma em confronto.','Escolha entre Luta e Pontaria, depois entre Fortitude e Reflexos. Pode se especializar em proteger a equipe ou causar dano.','Ataque especial','Armas simples, táticas e proteções leves'],
  ['Você resolve problemas com técnica, precisão e improviso.','A variedade de perícias permite montar um investigador, médico, infiltrador ou atirador. Decida em quais situações a equipe vai contar com você.','Eclético e Perito','Armas simples e proteções leves'],
  ['Você estuda o Outro Lado e usa rituais para intervir no mundo real.','Ocultismo e Vontade começam treinadas. Escolha seus rituais e registre-os na ficha. Fique de olho na sanidade e nos pontos de esforço.','Escolhido pelo Outro Lado','Armas simples'],
  ['Uma pessoa comum diante do paranormal.','','Empenho','Armas simples'],
  ['Uma pessoa tentando sobreviver ao primeiro contato com o horror.','','Sobrevivente','Armas simples']
]
// Com nove pontos no total, os outros quatro atributos podem somar até 12.
export const minInitial=9-4*3
export function remaining(stats:number[]){
  return 9-stats.reduce((sum,n)=>sum+n,0)
}
export function initial(stats:number[],origin:number,role:number,choices:string[]=[]){
  const o=origins[origin]
  if(!o||!roles[role]||stats.length!==5||stats.some(v=>!Number.isInteger(v)||v<minInitial||v>3)||remaining(stats)!==0)throw Error('Revise os atributos, a origem e a classe.')
  const a=blank()
  a.stats=[...stats]
  a.origin=o.name
  a.role=classes[role]
  const base=baseIndex(role)
  a.nex=base>=3?0:5
  if(base===3)a.level=0
  const int=stats[2]
  a.prof=roles[role][3]
  a.extra=o.name==='Policial'?2:0
  a.records.lists[0]=[o.power,...roles[role][2].split(' e ')].map(name=>entry(name))
  const fixed=[...o.trained,...(base===2?['Ocultismo','Vontade']:[]),...choices]
  for(const name of fixed)a.skills[skills.indexOf(name)].training=5
  autoValues(a)
  const pending=2+[3,7,5,1,1][base]+int-new Set(fixed).size
  if(pending>0)a.texts[4]='Treinos a definir com o mestre ou na ficha: '+pending+'.'
  return a
}
export const descriptionFields=['Aparência','Personalidade','Histórico','Objetivo']
export function describe(parts:string[]){
  return parts.map((value,i)=>descriptionFields[i]+'\n'+value).join('\n\n')
}
export function splitDescription(text:string){
  const parts=text.split(/\n\n(?=Personalidade\n|Histórico\n|Objetivo\n)/)
  return parts.length===4&&parts.every((s,i)=>s.startsWith(descriptionFields[i]+'\n'))?parts.map((s,i)=>s.slice(descriptionFields[i].length+1)):null
}
