# Singularity Portal: lacunas, soluções e novas funcionalidades

Estado em 24/12/2026. Escrito para o dono do projeto, que é o “você” do texto. Esta é a cópia pública: os números dos testes de ataque ficaram só na versão do dono. O que mudar daqui em diante entra no [HANDOFF](../HANDOFF.md).

## Resumo

**O site pode ir ao ar assim que tiver contato, chave, endereço e conteúdo.** São 20 lacunas, 10 delas de esforço pequeno e nenhuma de esforço grande. A auditoria não achou vazamento de dados nem forma de gastar além do teto diário.

- **Já resolvido:** os testes de navegador, a avaliação do LLM e os cinco defeitos que o visitante mais sentia, em 23/12/2026, e a proteção do site, em 24/12/2026.
- **Falta mais visível:** todo “Fale comigo” leva a uma seção que só oferece o link do GitHub.
- **O que mais pede cuidado no ar:** a moderação, que ainda é manual.
- **Melhor aposta:** uma página de bastidores, que mostra MLOps funcionando com os números do próprio site.

## O que falta para publicar

Faltam 7 itens, e 4 deles dependem só de você. O código em si não impede a publicação.

| Lacuna | Hoje | Solução | Esforço | Quem |
| --- | --- | --- | --- | --- |
| Contato | Todo “Fale comigo” leva a uma seção que diz “Escreva”, mas só oferece o link do GitHub. Ninguém consegue mandar uma mensagem. | Preencher e-mail e LinkedIn em `src/app/config.js`. | Pequeno | Você |
| Chave do LLM | A chave atual é do OpenCode Go, que só permite uso interno. | Chave da OpenAI no `.env` do servidor, com limite de gasto também no painel da OpenAI. | Pequeno | Você |
| Endereço e servidor | Não há domínio nem hospedagem definidos. Sem domínio, os links compartilhados saem sem imagem. | Um servidor pequeno só para o site, com Docker. O home server também serve, mas põe o site dentro da rede de casa e para junto com a internet de lá. | Médio | Juntos |
| Aviso de privacidade | O texto digitado vai para a OpenAI e o site não avisa. | Uma frase junto ao campo e uma página curta: o que é enviado, para quem e por quanto tempo fica. | Pequeno | Juntos |
| Links dos projetos | Nenhum dos 4 cards leva a algum lugar, e o do NexoLab não diz sobre o que são os artigos. | Um link ou vídeo por projeto e uma frase específica para o NexoLab. | Pequeno | Você |
| Revisão do chinês | Ninguém que fala a língua leu os textos. Parte deles nem estava na sua nota. | Revisão de `src/app/i18n.js`, com atenção aos trechos marcados como *extra*. | Pequeno | Você |
| Vitrine no GitHub | O repositório é público, mas não tem descrição, link do site nem licença. O README só existe em português, e a branch padrão ainda é a de desenvolvimento. | Preencher os campos, escolher a licença, traduzir o README e trocar a branch padrão. | Pequeno | Juntos |

Esforço: pequeno mexe em um ou dois arquivos, médio em várias partes, grande cria uma parte nova do sistema.

## Lacunas que o visitante sente

**Restam cinco lacunas, e nenhuma impede o uso do site.** A que mais custa é o texto fora do HTML: para um robô que não roda JavaScript, a página está quase vazia.

| Lacuna | Hoje | Solução | Esforço |
| --- | --- | --- | --- |
| Texto fora do HTML | Um robô que não roda JavaScript lê só 177 letras: nada sobre João Pedro nem sobre os projetos. | Gerar uma página pronta por idioma na montagem do site, com `hreflang` e mapa do site. | Médio |
| Objetos sem nome | Não dá para saber o que os outros criaram: passar o mouse ou tocar não mostra nada. | Mostrar o nome ao apontar, e uma lista em texto para leitor de tela. | Médio |
| Letras chinesas | Nenhuma fonte chinesa é indicada, e cada aparelho escolhe a sua. | Indicar as fontes que iPhone, Windows e Android já trazem. | Pequeno |
| Endereço errado | O site abre na capa, sem dizer que a página não existe. | Um aviso curto na 1ª tela. | Pequeno |
| Sem currículo | Não há PDF para baixar. | Um botão de currículo nos 4 idiomas. O conteúdo vem de você. | Pequeno |

**Corrigidos em 23/12/2026:**

- **Recusas indevidas:** espada, canhão e biquíni viram objeto. O LLM acertou sempre em 122 de 125 pedidos, feitos 5 vezes cada um, e nenhum pedido impróprio passou.
- **Tela sem cena:** se o 3D não abre ou some no meio da visita, entra a versão leve, com um aviso.
- **Menos movimento:** a cena vem parada e criar funciona. A versão leve diz o motivo certo: celular, PC, navegador sem 3D ou economia de dados.
- **Nome que pula:** “João Pedro” fica parado durante toda a saudação.
- **Alto contraste:** campo, botões, cartões e CAPTCHA têm borda, e dá para ver a escolha e o foco.

## Segurança e operação

**O gasto está contido em qualquer caso:** US$ 2 por dia, cerca de US$ 60 por mês. Numa simulação com dezenas de redes insistindo o dia inteiro, todo visitante ainda criou ao menos 1 objeto.

| Lacuna | Hoje | Solução | Esforço |
| --- | --- | --- | --- |
| Ataque de muitas redes | Como em qualquer site pequeno, um ataque muito grande atrapalha enquanto durar. O gasto não passa do teto. | Um serviço na frente do site, como o Cloudflare, que barra o ataque antes. Só compensa se acontecer. | Médio |
| Moderação às cegas | A lista traz só o nome, sem o desenho, e é preciso ir olhar. | Aviso no Telegram com a imagem e um botão de bloquear, pelo Hermes. | Médio |
| Um modelo só | Se o `gpt-6-luna` cair ou for aposentado, ninguém cria nada novo. | Modelo reserva na configuração, com troca automática após falhas seguidas. | Médio |
| Desenho ruim fica | Um desenho guardado nunca é refeito, e o banco não registra a versão das instruções que o gerou. | Gravar a versão e refazer em lote quando as instruções melhorarem. | Médio |
| Sem métricas | Não dá para saber quantas pessoas chegam, criam algo ou abrem o contato. | Contagem própria por dia, sem cookie e sem IP. | Médio |
| Publicação manual | O CI monta a imagem do Docker e a descarta. | Publicar a imagem no GitHub e atualizar o servidor com um comando. | Médio |
| Contêiner sem limites | O `compose.yaml` ainda não define limites para o contêiner. | Algumas linhas no mesmo arquivo. | Pequeno |
| Código sem checagem | Não há lint nem verificação de tipos. | ESLint e tipos em comentários (JSDoc), sem mudar de linguagem. | Médio |

**Só você pode ligar:**

- [ ] Alertas do Dependabot, que dá para ligar já: no GitHub, Settings → Advanced Security → Dependabot alerts → Enable.
- [ ] E-mail de aviso, ao publicar: cadastrar `/api/avisos` num monitor, como o UptimeRobot.
- [ ] Cópias fora do servidor, ao publicar: agendar a busca numa máquina sua, com o comando que está no README.

Duas coisas não pedem ação agora. O servidor entregou 4.834 páginas por segundo sem erro na máquina de teste, e a busca de sinônimos só pesa perto de 10 mil objetos (92 ms por pedido).

**Corrigidos em 24/12/2026:**

- **Limite de criações:** conta também o bloco de redes em volta do visitante, que vale por 8 pessoas. O teto do dia se abre aos poucos e, quando sobra pouco, cada um cria menos, até 1 por hora.
- **Cópia do banco:** uma por dia, com o site no ar, conferida e sem dados de visitantes. Ficam as 7 últimas. A cada envio, o GitHub perde o banco de propósito e o restaura.
- **Aviso de falhas:** `/api/avisos` acusa o LLM que parou, o teto esgotado, a cópia que falhou e o erro do servidor. Com a chave recusada, acusa em segundos.
- **HTTPS obrigatório:** quem abriu o site uma vez só volta pela conexão segura, durante um ano.
- **Bibliotecas:** o GitHub procura falhas conhecidas a cada envio. Hoje não há nenhuma.

## O que nunca foi testado

**Os roteiros que testaram o site estão no repositório.** São 100 testes de navegador, que rodam no GitHub a cada envio, e 125 pedidos que avaliam o LLM por cerca de 2 centavos de dólar.

| Falta testar | Por que importa | Como testar | Quem |
| --- | --- | --- | --- |
| Aparelhos reais | Os limites de 30 e 45 quadros por segundo são estimativas, não medições. | Abrir num celular barato, num iPhone e num notebook comum, e anotar a versão que cada um recebeu. | Você |
| Safari de verdade | O motor do Safari passou no fluxo todo, mas a versão para Linux não desenha o vidro fosco da 3ª tela. | Abrir a seção de projetos num iPhone ou Mac. | Você |
| Leitor de tela | A estrutura, o foco e o aviso de espera estão corretos, mas ninguém ouviu o resultado. | Criar um objeto de olhos fechados, com VoiceOver ou NVDA. | Você |
| Alto contraste real | As bordas e o foco só foram vistos na simulação dos navegadores. | Ligar um tema de contraste no Windows e percorrer o site. | Você |
| OpenAI direta | Os testes com LLM real passaram pelo OpenCode Go. Limites e comportamento podem mudar. | Rodar os 125 pedidos com a chave de produção. | Juntos |
| Link compartilhado | A imagem de prévia só aparece com o domínio definido. | Colar o link no WhatsApp e no LinkedIn. | Juntos |
| Pessoas de fora | Ninguém sem ligação com o projeto usou o site. | Pedir a 5 pessoas que criem algo e digam o que João Pedro faz. | Você |
| Vários dias no ar | Até agora o servidor só rodou em testes curtos. | Acompanhar memória, erros e banco na primeira semana. | Juntos |

Já passaram: Chromium, Firefox 155 e o motor do Safari (WebKit 26.6), no PC e em celular simulado, com os 10 CAPTCHAs em cada um. Também passaram zoom de 400% e uso só com teclado. No Firefox, a barra de arrastar de um CAPTCHA fica mais clara que nos outros.

## Novas funcionalidades

**A que mais compensa é a página de bastidores:** custo, cache, tempo de resposta e acerto do LLM, à vista de todos. Ela mostra MLOps funcionando, em vez de só citar a sigla.

As quatro ideias de maior valor pedem esforço pequeno ou médio:

| | Esforço pequeno | Esforço médio | Esforço grande |
| --- | --- | --- | --- |
| **Valor alto** | Avaliação automática | Página de bastidores<br>Como o site foi feito<br>Link com prévia do objeto | |
| **Valor médio** | Baixar o objeto | Formulário de contato<br>Refazer desenho ruim<br>Ferramenta para outras IAs<br>Artigos com RSS<br>Museu dos objetos | Ajustar o objeto |
| **Valor baixo** | | Chegada ao vivo | Chat sobre o portfólio |

Na tabela a seguir, a última coluna traz a escolha do dono, em 24/12/2026.

| Funcionalidade | O que é e por que vale | Cuidado | Decisão do dono |
| --- | --- | --- | --- |
| Página de bastidores | Números reais do site em público, com gráfico por dia. | Mostrar só até o dia anterior, para não guiar quem quer esgotar o teto. | Depois |
| Avaliação automática | Os 125 pedidos rodam a cada mudança nas instruções. Pega erros como a recusa da espada antes de irem ao ar. | A chave fica nos segredos do GitHub, com limite de gasto próprio. | Fazer |
| Como o site foi feito | Uma página com arquitetura, decisões, erros e números, como 4 segundos e US$ 0,0004 por objeto. É o que um recrutador lê com calma. | Contar que houve ajuda de IA: o histórico público só mostra o Claude como autor. | Depois |
| Link com prévia do objeto | Cada criação ganha um endereço e uma imagem para compartilhar. Um protótipo já desenha a imagem em 20 ms, sem navegador. | Só depois do aviso de moderação: a prévia leva o nome de João Pedro. | Não fazer |
| Baixar o objeto | Um arquivo SVG para usar onde quiser. | Para impressão 3D, as linhas precisariam de espessura. | Não fazer |
| Formulário de contato | A mensagem chega por Telegram ou e-mail sem a pessoa sair da página. | Guarda dados pessoais: pede aviso de privacidade e filtro de spam. | Depois |
| Refazer desenho ruim | Um botão “não ficou parecido” gera outra versão. Os casos marcados viram testes novos. | Cada clique é uma chamada paga e entra no mesmo limite. | Não fazer |
| Ferramenta para outras IAs | Um servidor MCP deixa assistentes de IA consultarem os projetos e criarem objetos. Diferencia quem trabalha com agentes. | Precisa dos mesmos limites da página. | Não fazer |
| Artigos com RSS | Os textos do NexoLab com página própria trazem visitas pela busca. | Confirmar com o NexoLab se é permitido republicar. | Não fazer |
| Museu dos objetos | Hoje cada objeto sai de órbita em 7 dias. Uma página guardaria todos, com nome e data. | Exige moderação em dia. | Fazer |
| Ajustar o objeto | Pedir “mais alto” ou “com asas” depois de criar. | Multiplica o custo por visitante. | Não fazer |
| Chegada ao vivo | Objetos de outras pessoas entram em órbita enquanto você olha. | Só aparece com várias visitas ao mesmo tempo. | Fazer |
| Chat sobre o portfólio | Um LLM responde perguntas sobre os projetos. Não compensa agora: os textos já são curtos. | Pode inventar algo em nome de João Pedro. | Depois |

![Dois cartões escuros lado a lado: "Que haja um farol." e "Que haja um bule.", cada um com o objeto desenhado em linhas roxas](previa.png)

Protótipo da prévia, com dois objetos que o LLM desenhou nos testes.

## Ordem sugerida

**Publicar vem antes de ampliar.** As etapas 1, 2 e 3 estão prontas. A etapa 4 depende de você.

1. **Salvar os testes (feito em 23/12/2026).** Os roteiros de navegador e os 125 pedidos do LLM estão no repositório.
2. **Corrigir o que o visitante sente (feito em 23/12/2026).** Recusas indevidas, tela sem cena, menos movimento, nome que pula e alto contraste.
3. **Proteger o site antes de publicar (feito em 24/12/2026).** Limite de criações mais firme, cópia automática do banco, aviso de falhas, HTTPS obrigatório e auditoria das bibliotecas.
4. **Completar o conteúdo.** Contato, links dos projetos, currículo, aviso de privacidade e revisão do chinês. Esta etapa depende de você.
5. **Publicar.** Servidor, domínio e chave da OpenAI, com o e-mail de aviso ligado, teste em aparelhos reais e a primeira semana acompanhada.
6. **Ampliar.** Avaliação automática, museu dos objetos e chegada ao vivo, que você marcou como Fazer. Bastidores, “Como o site foi feito”, formulário de contato e chat ficam para depois.

### Decisões que dependem de você

- [ ] Quais contatos publicar. Sugestão: e-mail e LinkedIn.
- [ ] Onde hospedar e com qual domínio. Sugestão: um servidor pequeno só para o site.
- [ ] Qual licença usar no repositório público. Sugestão: MIT para o código, com marca e textos reservados.
- [ ] O que mais pode ser dito sobre a GoiásFomento. Qualquer dado interno pede autorização antes.
- [ ] Se o site conta que teve ajuda de IA. Sugestão: contar, na página “Como o site foi feito”.
