# Véu RPG

Este projeto é feito por um fã de RPGs, com o intuito de ajudar outras pessoas a terem um programa simples para suas mesas. O projeto ainda está em produção, podendo haver problemas que serão ajustados no futuro.

## Ambiente de testes da develop

Com Node.js 24 ou superior, execute `npm run dev` na raiz e abra [Agentes](http://127.0.0.1:4180/agentes). Confira a faixa **DEVELOP**. O mesmo processo serve o frontend e a API em loopback. Atualize a página após alterar o frontend e reinicie o processo ao alterar o backend.

Crie um usuário fictício com senha exclusiva. O primeiro cadastro recebe três fichas de exemplo e administra o catálogo sintético. Outras contas começam vazias. Para testar compartilhamento, abra o link local em outro perfil do navegador com uma segunda conta. Os links funcionam apenas nesta máquina.

O banco persiste em `%LOCALAPPDATA%\veu-rpg\develop\sandbox.sqlite` no Windows ou em `~/veu-rpg/develop/sandbox.sqlite` quando LOCALAPPDATA não está definido. Para começar do zero, pare o processo e renomeie o arquivo, preservando a cópia anterior. Não é necessário importar dados de produção nem baixar os livros oficiais.

Este ambiente usa autenticação e permissões locais. E-mail, políticas do Postgres e infraestrutura da Vercel ficam fora dos testes. O comando `npm start` continua sendo a versão local tradicional. Prévias antigas da Vercel continuam apontando para a nuvem.

## Estrutura do projeto

| Pasta | Responsabilidade |
| --- | --- |
| `frontend/` | Entrada da aplicação em `client.ts` e página em `index.html` |
| `frontend/agents/` | Criação de fichas, painéis, trilhas, dados, anotações e importação |
| `frontend/books/` | Administração e compartilhamento de livros |
| `frontend/ui/` e `frontend/styles/` | Componentes visuais, editor, mensagens e CSS |
| `frontend/services/` | Salvamento automático, cliente Supabase e sincronização |
| `backend/` | Servidor e API local em `server.ts`, arquivos públicos em `http/` e SQLite em `storage/` |
| `supabase/` | Backend online com esquema SQL, permissões e funções de compartilhamento |
| `shared/agents/` | Modelo, validação, criação de personagens e personalizados |
| `shared/books/` | Catálogo, livros e origens |
| `shared/rules/` | Progressão, combate, equipamentos e efeitos de trilha |
| `scripts/` | Build da versão web |
| `tests/` | Testes de regras, interface, persistência e sincronização |

Mantenha as regras em `shared/` independentes do navegador e do servidor. O servidor local entrega apenas o HTML, os estilos e os módulos de `frontend/` e `shared/`. A versão web usa o Supabase diretamente.

## O projeto

O [Véu](https://veu-rpg-six.vercel.app) está vinculado ao repositório `Leo-alt-f4/veu-rpg` na Vercel. Cada envio à branch `main` inicia uma publicação. A configuração em `vercel.json` usa `npm ci` e `npm run build` e publica apenas a pasta `dist/`. Confira o resultado em [Deployments](https://vercel.com/leocunhacabral-1622/veu-rpg/deployments).

Com Node.js 24.2 ou superior, execute `npm ci`, `npm test` e `npm run build`. Publique somente `dist/` em uma hospedagem estática com HTTPS. A página inicial usa caminhos relativos e pode ficar em uma subpasta.

O arquivo `frontend/services/web.ts` contém a URL e a chave publicável do projeto Supabase. No painel de autenticação, configure **Site URL** e **Redirect URLs** com o endereço final do site. Em um projeto novo, execute `supabase/schema.sql` uma vez e substitua a URL e a chave publicável antes do build. Nunca use a chave de serviço no navegador.

Cada conta web usa e-mail e senha. Confirme o e-mail quando solicitado. Para migrar do computador, use **Backup → Exportar tudo** no modo local e **Backup → Importar** na conta online vazia. Importe uma vez, pois cada restauração cria cópias das fichas. Guarde o JSON fora do site.

As fichas e a biblioteca de cada usuário ficam juntas em uma linha protegida por RLS, limitada a 50 MB. Cada salvamento transfere o conjunto da conta. Em caso de edição simultânea, o sistema rejeita gravações desatualizadas.

## Versão local

O site carrega o catálogo do Supabase após o login. O conteúdo dos livros fica fora do Git e do pacote web. Para preparar ou atualizar uma instalação offline, entre no site como administrador, abra **Administração** e clique em **Baixar catálogo para uso local**. Salve o arquivo como `data/books.json` na pasta do projeto e reinicie o servidor local. O arquivo contém apenas o catálogo oficial. As contas, fichas e bibliotecas pessoais ficam separadas.

Os testes que conferem o conteúdo dos livros usam essa cópia local. Sem ela, `npm test` usa exemplos fictícios para os testes gerais e sinaliza os testes específicos como ignorados.

Gerenciador local de fichas com contas individuais. Requer Node.js 24.2 ou superior. Testado com 25.9. Não precisa de npm install. O Node executa o TypeScript e remove os tipos dos módulos entregues ao navegador. Isso não faz verificação estática de tipos.

## Iniciar

Abra Iniciar.cmd ou rode `npm start` na pasta do projeto. Entre em [Meus agentes](http://127.0.0.1:4173/agentes). Para encerrar, pressione Ctrl+C no terminal. O banco fica em `%LOCALAPPDATA%\veu-rpg.sqlite` no Windows. As três fichas de exemplo aparecem somente ao criar o banco. Mantenha o servidor restrito a este computador.

## Contas e personalizados

Faça o primeiro cadastro no navegador e no endereço que você já usava. Essa conta recebe as fichas antigas do banco local e os modelos de Personalizados disponíveis nesse navegador. As próximas contas começam vazias. Use **Sair** antes de trocar de pessoa. A sessão dura até 24 horas e é compartilhada pelas abas do mesmo navegador. O aplicativo não oferece recuperação de senha.

Os modelos passam a ficar no banco local de cada conta. Editar uma habilidade, ritual ou item pela ficha ou por Personalizados atualiza os registros vinculados em todas as fichas da conta. A quantidade e o estado de equipamento são individuais. Excluir o modelo mantém as cópias nas fichas. O backup completo inclui apenas as fichas e os modelos da conta ativa. O login não impede o acesso direto aos arquivos do computador por quem tem permissão para lê-los.

## Como usar

Em Novo agente, distribua os quatro pontos no diagrama e escolha a origem, a classe e os detalhes finais. Clique no título de uma etapa para voltar. O catálogo tem 26 origens do livro básico e 20 de Sobrevivendo ao Horror. Os treinos fixos, recursos iniciais e nomes dos poderes entram na ficha. Confira as escolhas pendentes em Anotações. Aplique manualmente efeitos específicos de poderes, escolhas de progressão e regras opcionais.

Na ficha, clique no lápis para editar os atributos ou no número para rolar. As setas simples alteram um ponto e as duplas alteram cinco. O cálculo de quadrados usa 1,5 m por quadrado. Clique no título de um ataque para editar os valores. Personalização mostra campanha, trilha e ajustes de progressão. A patente fica no Inventário.

O nível vai de 0 a 20 e o NEX é independente. O nível 0 utiliza os recursos de Mundano com limite de 0 PE por turno. Mundano mantém esses recursos até mudar de classe. Sobrevivente usa até cinco estágios e limite básico de 1 PE por turno. As outras classes usam a progressão do livro básico a partir do nível 1. O cálculo considera Vigor, Presença e os efeitos de Desgarrado, Vítima, Universitário, Cultista Arrependido e Mergulhador. O valor de defesa não recebe um bônus por nível. Bloqueio usa Fortitude treinada e esquiva usa defesa mais Reflexos treinados.

Alterar o nível conserva o total gasto em cada barra, inclusive ao reduzir temporariamente o máximo abaixo do gasto. Editar a barra manualmente redefine o gasto. Máximos, PE por turno, bloqueio e esquiva editados manualmente são preservados como diferenças em relação à base. Em Personalização, Usar valores-base remove esses ajustes. Nas fichas antigas, os ajustes são inferidos pelos totais anteriores. Os valores de demonstração originais são substituídos pelo cálculo ao mudar de nível.

Clique em Abrir ficha ou Novo agente. Para agrupar personagens, escreva o mesmo nome de campanha em cada ficha. A ficha salva automaticamente após uma pausa de 350 ms e ao voltar para a lista. Aguarde “Salvo” antes de fechar o navegador. Se aparecer “Não salvo”, confira os campos indicados e a conexão. A criação e a importação ainda precisam ser finalizadas uma vez. Se duas janelas alterarem a mesma ficha, o servidor rejeita a segunda gravação. Copie as alterações pendentes antes de recarregar.

Os botões dos atributos e perícias rolam d20. Para valores positivos vale o maior dado. Para zero ou negativos vale o menor de 2 mais o módulo do atributo. As perícias somam treino e outros. Informe manualmente modificadores circunstanciais e restrições da mesa. Defesa soma 10, agilidade, equipamento e outros. O botão de cada ataque rola o dano informado, por exemplo 3d10+4. Crítico é um lembrete manual.

Em Habilidades, Rituais e Inventário, use Adicionar para pesquisar modelos ou crie um cartão próprio. Abra a seta para editar a descrição e os dados. Concluir recolhe o cartão. O salvamento automático inclui os cartões. Textos anteriores ficam em Notas na aba correspondente. O catálogo é parcial. Os modelos não incluem descrições completas e as fórmulas de dano precisam ser preenchidas quando ausentes.

A DT sugerida soma 10, PE por turno e Presença. A capacidade sugerida usa cinco espaços por ponto de Força, ou dois com Força zero. Apague o ajuste para restaurar o cálculo. A patente automática usa prestígio. A quantidade multiplica espaços e contagem por categoria. Itens de categoria zero ocupam espaços sem consumir cota. Equipar uma arma adiciona seu ataque ao combate. Equipamentos alteram os valores da ficha conforme os efeitos configurados. Os alertas de excesso não impedem salvar.

## Sistema de Backup

- Em Backup, use Exportar tudo e guarde o JSON em outro dispositivo. O menu de cada agente exporta uma ficha. Os arquivos contêm dados sem criptografia.
- Importar lê backups do Véu e cria novas cópias, mesmo se os nomes coincidirem. Aktar.veu.json é uma cópia inicial independente. Importe apenas se precisar recuperar a ficha.
- Os PDFs ficam fora do projeto.

## Desenvolvimento

Rode `npm test` para conferir validação, persistência e restauração num SQLite temporário. O teste de publicação usa o esbuild instalado por `npm ci`.
