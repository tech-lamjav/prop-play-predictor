import type { DocumentoLegal } from './tipos';

/**
 * Termos de Uso e Política de Privacidade — VERSÃO ORIGINAL, em português.
 *
 * Transcrito de "Termos_de_Uso_e_Privacidade_SMARTBETTING_INTERNACIONAL_FINAL"
 * (recebido em 10/12/2026), com três ajustes aprovados pelo usuário para o
 * texto bater com o produto:
 *   · teste grátis do Futebol: "48 horas" → "3 dias" (o teste é de 3 dias
 *     desde o #586);
 *   · idiomas: "PT-BR, EN e ES" → "PT-BR e ES" (o site não tem inglês);
 *   · data da última atualização: a da publicação (VERSAO_DOS_TERMOS), e não
 *     28/09/2026.
 *
 * E com a revisão de 10/12/2026, também aprovada pelo usuário, que alinhou o
 * texto ao produto e cobriu lacunas para a Colômbia:
 *   · teste grátis COM cartão e cobrança automática (nova seção 3.7);
 *   · telefone deixou de ser obrigatório (o cadastro com Google não pede);
 *   · sem "blockchain" (não é usado) e sem "também denominada BETINHO";
 *   · Betinho só pelo Telegram (sem WhatsApp);
 *   · prazos de aviso de mudança alinhados (seções 15, 17, 23 e 24);
 *   · marketing com consentimento separado e revogável (seções 23 e 25);
 *   · Lei 1.581/2012 da Colômbia, direitos perante a SIC e transferência
 *     internacional (seções 5, 6, 10 e 13);
 *   · direito de retracto (Lei 1.480/2011) e reembolso (seção 3.6);
 *   · foro de Londrina – PR, ressalvado o foro do consumidor (seção 25);
 *   · preços em R$ como referência, cobrança na moeda local (seção 3).
 * ⚠️ As partes jurídicas foram redigidas pelo assistente: precisam da
 * revisão de um advogado.
 *
 * ⚠️ Mudou o texto, muda VERSAO_DOS_TERMOS (src/lib/aceite-dos-termos.ts) e
 * a versão em espanhol (es.ts) — que é tradução desta.
 */
export const DOCUMENTO_PT: DocumentoLegal = {
  locale: 'pt-BR',
  voltar: '← Voltar ao início',
  titulo: 'Termos de Uso e Política de Privacidade',
  empresa: 'LAMJAV TECNOLOGIA E INOVAÇÃO LTDA · CNPJ 62.004.595/0001-00',
  ultimaAtualizacao: 'Última atualização',
  avisoTitulo: 'Leia com atenção antes de usar a plataforma',
  avisoTexto:
    'Ao acessar ou utilizar qualquer recurso da plataforma smartbetting.app, você confirma que leu, entendeu e concorda integralmente com todos os termos e condições descritos neste documento. Caso não concorde, por favor não utilize a plataforma.',
  rodape: 'Documento elaborado em conformidade com a Lei nº 13.709/2018 (LGPD) e, no que couber, com a Lei Estatutária nº 1.581 de 2012 da Colômbia. Última atualização',
  secoes: [
    {
      n: '1',
      titulo: 'Informações Importantes acerca da SMARTBETTING',
      blocos: [
        { p: 'A SMARTBETTING é uma plataforma digital de análise de dados esportivos cuja missão é tornar as apostas esportivas mais inteligentes e acessíveis, transformando dados complexos em informações claras e acionáveis.' },
        { p: 'Tudo que a SMARTBETTING oferece é construído sobre dados reais e históricos, com total transparência. A plataforma não faz promessas de ganho garantido e não indica apostas específicas — seu papel é fornecer análises objetivas para que o próprio usuário tome decisões mais informadas.' },
        { p: 'Os serviços estão disponíveis em português (PT-BR) e espanhol (ES), e são destinados exclusivamente a maiores de 18 anos. O acesso se dá pelo site smartbetting.app.' },
        { p: 'Os serviços da SMARTBETTING destinados ao mercado internacional são disponibilizados exclusivamente a Usuários localizados fora do território brasileiro, nos países em que a plataforma estiver disponível. O acesso, cadastro, contratação e utilização dos serviços a partir do Brasil serão bloqueados ou restringidos por critérios técnicos de localização, nos termos deste documento.' },
        { p: 'A SMARTBETTING é uma plataforma de análise estatística e suporte informacional, não constituindo, em hipótese alguma, casa de apostas, operadora de jogos ou qualquer modalidade de agente intermediário em transações de apostas esportivas. Todos os dados, análises, projeções e recomendações disponibilizados pela plataforma — incluindo aqueles gerados pelo assistente Betinho — têm caráter exclusivamente informativo e educacional, destinando-se a subsidiar a tomada de decisão autônoma do Usuário. A SMARTBETTING não realiza apostas em nome do Usuário, não gerencia recursos financeiros de terceiros, não garante resultados e não possui qualquer vínculo com as plataformas de apostas eventualmente utilizadas pelo Usuário. A responsabilidade pela decisão de apostar, pela escolha da plataforma de apostas, pelo gerenciamento do capital investido e pelas consequências financeiras decorrentes é integralmente do Usuário, que declara ciência de que o uso das informações fornecidas pela SMARTBETTING não elimina os riscos inerentes à atividade de apostas esportivas. O contrato firmado entre as partes tem por objeto exclusivo o acesso a dados e ferramentas analíticas, não configurando qualquer forma de assessoria financeira, de investimento ou de gestão de ativos.' },
      ],
    },
    {
      n: '2',
      titulo: 'Produtos Disponíveis',
      blocos: [
        { p: 'A SMARTBETTING oferece três produtos integrados entre si, com modalidades de acesso gratuito, período de teste e acessos premium de acordo com o plano contratado.' },
        { sub: '2.1 NBA - Plataforma de Análises — smartbetting.app/home-nba' },
        { p: 'A Plataforma de Análises é um dashboard web com foco atual em prop bets da NBA. Utilizando modelos e critérios proprietários baseados em dados históricos, contexto das partidas e informações atualizadas sobre jogadores e equipes, a plataforma organiza análises de forma rápida e objetiva, sem que o usuário precise coletar e cruzar os dados manualmente.' },
        { p: 'Entre as funcionalidades disponibilizadas estão as oportunidades do dia classificadas por Score, análises de desempenho de jogadores em relação às linhas de mercado, filtros por diferentes contextos de jogo, histórico recente, taxa de acerto e zonas de arremesso. A plataforma também disponibiliza agenda de partidas, informações sobre lesões e relatórios relacionados aos jogos e jogadores analisados.' },
        { p: 'A funcionalidade Análise 360° permite avaliar o impacto da ausência ou alteração de status de determinados jogadores sobre o desempenho de seus companheiros, identificando variações históricas em estatísticas como pontos, assistências, rebotes e outras métricas disponibilizadas pela plataforma. As oportunidades decorrentes dessas análises podem ser organizadas e comparadas por critérios como Score, gatilho, estatística e diferença em relação à linha de mercado.' },
        { p: 'As análises, Scores, projeções e demais indicadores disponibilizados possuem caráter exclusivamente informativo e são baseados nos dados disponíveis no momento da análise, não representando garantia de resultado ou recomendação de aposta.' },
        { sub: '2.2 Betinho — Assistente de Apostas por IA — smartbetting.app/betinho' },
        { p: 'O Betinho é um assistente inteligente acessível via Telegram que usa inteligência artificial para registrar e organizar as apostas do usuário de forma automática. O fluxo é simples: o usuário envia uma mensagem de texto ou um print da aposta pelo Telegram, e o Betinho processa as informações e sincroniza tudo no dashboard.' },
        { p: 'O bot possui reconhecimento ótico de caracteres (OCR) para extrair odds, valor apostado e jogo diretamente de prints. Também entende mensagens de texto com múltiplas linhas, odds e stakes, calcula odds combinadas automaticamente e permite registrar o resultado da aposta — ganhou, perdeu ou cashout — pelo próprio chat.' },
        { p: 'Todas as apostas registradas aparecem no dashboard com métricas completas: taxa de acerto, ROI, lucro total e evolução da banca. O Betinho suporta apostas de NBA, futebol (Brasileirão, Serie A e outros) e demais esportes. Não requer instalação adicional e o acesso básico é gratuito.' },
        { sub: '2.3 Futebol — Plataforma de Análises — smartbetting.app/futebol' },
        { p: 'A Plataforma de Análises de Futebol é um dashboard web que reúne dados e análises pré-jogo de partidas de diferentes campeonatos. A plataforma organiza os jogos disponíveis e apresenta leituras para diferentes mercados, permitindo ao usuário consultar as informações utilizadas em cada análise.' },
        { p: 'Entre as funcionalidades disponibilizadas estão oportunidades classificadas por Score e faixa de confiança, chance estimada, odds e indicador de valor, além das premissas estatísticas que sustentam cada leitura. São analisados mercados como resultado, gols, ambos marcam, handicap e dupla chance. O usuário também pode consultar agenda de jogos, informações dos campeonatos, classificação, rodadas, artilheiros e demais estatísticas disponíveis.' },
        { p: 'O Score indica o quanto os dados analisados sustentam determinado cenário e não representa garantia de acerto. O indicador de valor compara a chance estimada pela plataforma com a odd disponível no mercado. As análises possuem caráter exclusivamente informativo e não constituem recomendação de aposta.' },
        { p: 'A ferramenta contempla campeonatos nacionais e internacionais disponibilizados na plataforma, incluindo competições brasileiras, sul-americanas e ligas internacionais. A relação de campeonatos, jogos e mercados disponíveis pode variar conforme o calendário esportivo e a disponibilidade dos dados.' },
        { p: 'O usuário poderá experimentar gratuitamente as funcionalidades completas da Plataforma de Análises de Futebol durante um período de 3 dias (free trial), nas condições descritas na seção 3.7.' },
      ],
    },
    {
      n: '3',
      titulo: 'Planos e Preços',
      blocos: [
        { p: 'A SMARTBETTING adota modelo de negócio Freemium, disponibilizando diferentes níveis de acesso às suas ferramentas e análises. Atualmente, os planos são classificados como Gratuito, Entrada, Essencial e Completo, cada um com funcionalidades e limites próprios.' },
        { p: 'Os valores em reais (R$) indicados nesta seção são valores de referência. Para Usuários localizados fora do Brasil, a cobrança é feita na moeda local informada no checkout — por exemplo, em pesos colombianos (COP) para Usuários na Colômbia —, acrescida dos tributos aplicáveis no país do Usuário, conforme a seção 3.5.' },
        { p: 'As funcionalidades disponíveis poderão variar conforme evolução dos produtos, esportes e competições suportados pela plataforma, respeitadas as condições aplicáveis ao plano contratado pelo Usuário.' },
        { sub: '3.1 Plano Gratuito - R$ 0' },
        { p: 'O Plano Gratuito permite ao Usuário utilizar determinadas funcionalidades da SMARTBETTING sem cobrança recorrente. Atualmente, estão incluídos:' },
        { itens: ['acesso a 2 picks de NBA por dia;', 'utilização do Betinho para registro de até 3 apostas por dia.'] },
        { p: 'Adicionalmente, novos usuários elegíveis poderão ativar um período gratuito de 3 dias (free trial) de um plano pago, nas condições descritas na seção 3.7.' },
        { p: 'O Plano Gratuito não exige assinatura paga nem meio de pagamento e poderá possuir limitações de uso em relação aos planos contratados.' },
        { sub: '3.2 Plano Entrada - R$ 14,90 por mês' },
        { p: 'O Plano Entrada é destinado principalmente aos Usuários que desejam utilizar as funcionalidades de gestão e acompanhamento de apostas por meio do Betinho. O plano inclui:' },
        { itens: ['Betinho ilimitado, sem o limite diário de registros existente no Plano Gratuito;', 'registro e atualização dos resultados das apostas;', 'acesso ao histórico de apostas e acompanhamento de lucro e desempenho;', 'resumo periódico da banca.'] },
        { p: 'O Plano Entrada não contempla o acesso completo às ferramentas de análise de Futebol ou NBA.' },
        { p: 'Quando disponível para contratação, o Plano Entrada anual terá valor equivalente a R$ 11,90 por mês, com cobrança única de aproximadamente R$ 143,00 por ano, correspondente ao desconto apresentado na plataforma no momento da contratação.' },
        { sub: '3.3 Plano Essencial - R$ 39,90 por mês' },
        { p: 'O Plano Essencial reúne as ferramentas de análise de Futebol e gestão de apostas. Atualmente, estão incluídos:' },
        { itens: ['acesso completo às análises e oportunidades de Futebol, incluindo os Scores disponibilizados pela plataforma;', 'Betinho ilimitado;', 'histórico e acompanhamento da banca;', 'resumo periódico da banca;', 'suporte prioritário;', 'acesso a 2 picks de NBA por dia.'] },
        { p: 'O acesso completo às ferramentas e análises de NBA não está incluído neste plano.' },
        { p: 'Quando disponível para contratação, o Plano Essencial anual terá valor equivalente a R$ 31,90 por mês, com cobrança única de aproximadamente R$ 383,00 por ano.' },
        { sub: '3.4 Plano Completo - R$ 89,90 por mês' },
        { p: 'O Plano Completo reúne as principais ferramentas de análise e gestão disponibilizadas pela SMARTBETTING. Além de todas as funcionalidades do Plano Essencial, o Plano Completo inclui:' },
        { itens: ['acesso completo às análises de NBA;', 'acesso às análises de prop bets;', 'acesso às funcionalidades da Análise 360°;', 'acesso aos diferentes esportes e competições disponibilizados pela SMARTBETTING dentro deste plano;', 'suporte prioritário.'] },
        { p: 'Quando disponível para contratação, o Plano Completo anual terá valor equivalente a R$ 71,90 por mês, com cobrança única de aproximadamente R$ 863,00 por ano.' },
        { sub: '3.5 Assinaturas Mensais e Anuais' },
        { p: 'Nos planos mensais, o valor da assinatura é cobrado de acordo com o ciclo mensal contratado.' },
        { p: 'Nos planos anuais, quando disponíveis, o valor mensal eventualmente apresentado na plataforma representa apenas o valor equivalente por mês para fins comparativos. A cobrança é realizada pelo valor total correspondente ao período anual no momento da contratação.' },
        { p: 'As modalidades anuais poderão ser disponibilizadas gradualmente. Enquanto determinada opção estiver identificada na plataforma como “em breve”, ela ainda não estará disponível para contratação.' },
        { p: 'Os valores, descontos e condições comerciais válidos serão aqueles apresentados ao Usuário no momento da contratação.' },
        { p: 'Para Usuários localizados fora do Brasil, os preços, moedas, tributos e formas de pagamento poderão variar conforme o país de residência ou de contratação e serão informados no momento da contratação. Em caso de divergência entre valores de referência apresentados neste documento e o checkout, prevalecerão as condições comerciais exibidas ao Usuário antes da confirmação da compra.' },
        { sub: '3.6 Renovação e Cancelamento' },
        { p: 'As assinaturas pagas são renovadas automaticamente conforme a periodicidade escolhida pelo Usuário - mensal ou anual - até que seja solicitado o cancelamento.' },
        { p: 'O Usuário poderá cancelar a renovação da assinatura por meio das opções disponibilizadas em sua conta. Após o cancelamento, o acesso às funcionalidades contratadas permanecerá disponível até o término do período já pago.' },
        { p: 'Nos países em que a legislação de proteção ao consumidor assegurar ao Usuário o direito de arrependimento em contratações feitas a distância — como o direito de retracto previsto na Lei nº 1.480 de 2011 da Colômbia (Estatuto do Consumidor) —, o Usuário poderá exercê-lo nos prazos e nas condições dessa legislação, por solicitação ao e-mail tecnologia@smartbetting.app. Nesses casos, o reembolso é feito pelo mesmo meio de pagamento utilizado na contratação.' },
        { p: 'Fora das hipóteses previstas em lei, o cancelamento interrompe as renovações futuras e não gera reembolso proporcional do período já iniciado.' },
        { p: 'O processamento dos pagamentos poderá ser realizado por empresas terceiras especializadas em pagamentos, de acordo com os meios disponibilizados pela SMARTBETTING.' },
        { sub: '3.7 Período de Teste Gratuito (free trial)' },
        { p: 'O período de teste gratuito tem duração de 3 dias, é oferecido uma única vez por Usuário e depende de elegibilidade. Para ativá-lo, é necessário cadastrar um meio de pagamento válido.' },
        { p: 'Ao final dos 3 dias, a assinatura do plano escolhido na ativação começa automaticamente e a primeira cobrança é realizada no meio de pagamento cadastrado, salvo se o Usuário cancelar antes do término do teste, pelas opções disponibilizadas em sua conta. A data da primeira cobrança e o valor são informados ao Usuário no momento da ativação.' },
        { p: 'O cancelamento durante o período de teste não gera nenhuma cobrança, e o acesso às funcionalidades do plano permanece disponível até o fim do teste.' },
      ],
    },
    {
      n: '4',
      titulo: 'Disponibilidade dos Serviços',
      blocos: [
        { p: 'Os serviços da SMARTBETTING destinados ao público internacional poderão ser adquiridos e utilizados exclusivamente por Usuários localizados fora do território brasileiro, nos países em que a plataforma estiver disponível.' },
        { p: 'O acesso, cadastro, contratação e utilização dos serviços a partir do Brasil serão bloqueados ou restringidos com base em endereço IP, geolocalização e/ou outros elementos técnicos de localização. A SMARTBETTING poderá também restringir a disponibilidade dos serviços em outros países, territórios ou regiões por razões legais, regulatórias, comerciais ou técnicas.' },
        { p: 'As análises esportivas disponibilizadas pela SMARTBETTING estão vinculadas ao calendário oficial das ligas e competições cobertas e permanecem disponíveis conforme a realização dos respectivos campeonatos. O Betinho, por sua vez, funciona de forma contínua, independentemente do calendário esportivo.' },
        { p: 'A lista de jogadores, campeonatos, clubes e ligas disponíveis na plataforma pode ser alterada a qualquer momento, a critério da SMARTBETTING ou por decisão das entidades organizadoras, sem necessidade de aviso prévio. Em períodos de alto volume de acessos simultâneos, podem ocorrer pequenos atrasos na atualização de dados e métricas.' },
      ],
    },
    {
      divisor: 'Política de Privacidade',
      n: '5',
      titulo: 'Identificação do Controlador',
      blocos: [
        { p: 'A SMARTBETTING é operada por LAMJAV TECNOLOGIA E INOVAÇÃO LTDA, inscrita no CNPJ sob o nº 62.004.595/0001-00, com sede na cidade de Londrina – PR. Nos termos da Lei nº 13.709/2018 (Lei Geral de Proteção de Dados — LGPD), a SMARTBETTING é considerada Controladora dos dados pessoais de seus usuários, sendo responsável pelas decisões sobre o tratamento dessas informações. Para os fins da legislação colombiana de proteção de dados, a SMARTBETTING é a Responsável pelo Tratamento.' },
        { p: 'Os usuários são considerados titulares dos dados e consumidores da plataforma. Dúvidas, solicitações e requerimentos relacionados a dados pessoais podem ser direcionados pelo e-mail tecnologia@smartbetting.app.' },
      ],
    },
    {
      n: '6',
      titulo: 'Objetivo desta Política',
      blocos: [
        { p: 'Esta Política de Privacidade tem como objetivo esclarecer, de forma clara e transparente, como a SMARTBETTING coleta, utiliza, armazena, compartilha e trata os dados pessoais de seus usuários. Ela se aplica a todo tratamento de dados pessoais realizado pela SMARTBETTING, qualquer que seja o país em que o Usuário esteja localizado, e foi elaborada em conformidade com a LGPD e, no que couber, com a legislação de proteção de dados do país de residência do Usuário — incluindo, para Usuários na Colômbia, a Lei Estatutária nº 1.581 de 2012 e o Decreto nº 1.377 de 2013 (compilado no Decreto nº 1.074 de 2015).' },
        { p: 'Ao aceitar esta Política — por meio do clique em “Aceito” no momento do cadastro ou assinatura —, o usuário autoriza expressamente o tratamento de seus dados pessoais para as finalidades aqui descritas.' },
      ],
    },
    {
      n: '7',
      titulo: 'Dados Coletados',
      blocos: [
        { p: 'Para que a SMARTBETTING possa prestar seus serviços de forma adequada, são coletados e tratados os seguintes dados pessoais, sempre com base em autorização do titular ou em outra base legal prevista na LGPD.' },
        { p: 'Dados fornecidos pelo usuário: nome completo, e-mail, país e, quando informado, telefone.' },
        { p: 'Dados coletados automaticamente: endereço IP, país ou região de acesso inferidos a partir de informações técnicas, registros de data e hora de acesso, dados de navegação e uso da plataforma, informações técnicas do dispositivo (URL, conexão, provedor, sistema operacional, modelo), cookies e, caso autorizado pelo usuário, dados de geolocalização.' },
        { p: 'Dados de terceiros: dados de perfil de redes sociais quando o usuário realiza login por essa via, e dados compartilhados por parceiros de publicidade.' },
        { p: 'Dados produzidos pelo uso da plataforma: histórico de atendimento, dados de contratação de produtos e serviços, interações com a SMARTBETTING em redes sociais, dados agrupados e anonimizados para fins estatísticos, e preferências de uso.' },
      ],
    },
    {
      n: '8',
      titulo: 'Links e Conteúdo de Terceiros',
      blocos: [
        { p: 'A plataforma pode conter links para sites, aplicativos, plug-ins e anúncios de terceiros. Ao acessar esses conteúdos, o usuário pode permitir que terceiros coletem ou compartilhem seus dados. A SMARTBETTING não controla esses serviços externos e não se responsabiliza por suas práticas de privacidade. Recomendamos a leitura das políticas de privacidade de cada serviço externo visitado.' },
      ],
    },
    {
      n: '9',
      titulo: 'Como Usamos seus Dados',
      blocos: [
        { p: 'Os dados pessoais dos usuários são utilizados exclusivamente quando a lei autoriza e para as seguintes finalidades: execução do contrato de assinatura celebrado; gerenciamento do relacionamento com o usuário e comunicação sobre alterações nos serviços, funcionalidades ou preços; envio de conteúdo de marketing e promoções, desde que o usuário tenha dado consentimento; prestação de suporte ao cliente; verificação da elegibilidade territorial do Usuário; aplicação de restrições geográficas de acesso; prevenção de tentativas de contornar essas restrições; manutenção de registros técnicos relativos ao acesso e utilização internacional da plataforma; e cumprimento de obrigações legais e regulatórias.' },
      ],
    },
    {
      n: '10',
      titulo: 'Compartilhamento de Dados',
      blocos: [
        { p: 'Os dados dos usuários podem ser compartilhados com empresas do grupo SMARTBETTING e com terceiros parceiros que prestam serviços necessários à operação da plataforma, mediante autorização do usuário. Também podem ser compartilhados com autoridades e órgãos reguladores quando exigido por lei. Todo compartilhamento observa os limites e propósitos estabelecidos pela LGPD.' },
        { p: 'Os dados dos usuários são armazenados e tratados em servidores localizados fora do país de residência do Usuário, incluindo o Brasil e outros países onde estão os fornecedores contratados pela SMARTBETTING (por exemplo, de armazenamento em nuvem e de processamento de pagamentos). Ao aceitar esta Política, o Usuário autoriza essa transferência internacional, que é realizada com as medidas de segurança exigidas pela legislação aplicável e apenas para as finalidades aqui descritas.' },
      ],
    },
    {
      n: '11',
      titulo: 'Retenção e Exclusão dos Dados',
      blocos: [
        { p: 'Enquanto o usuário estiver ativo na plataforma, seus dados são mantidos em ambiente seguro e controlado. Mesmo após o cancelamento da conta ou da assinatura, a SMARTBETTING poderá reter dados pelo tempo necessário para cumprir obrigações legais ou regulatórias, atender exigências da Receita Federal do Brasil e preservar direitos em eventuais processos judiciais ou administrativos.' },
      ],
    },
    {
      n: '12',
      titulo: 'Medidas de Segurança',
      blocos: [
        { p: 'A SMARTBETTING adota padrões de segurança reconhecidos pela indústria, como armazenamento em nuvem com controle de acesso e transmissão criptografada dos dados, para armazenar e proteger os dados dos usuários. Recomendamos que os usuários nunca compartilhem sua senha de acesso, evitem acessar a plataforma em redes Wi-Fi públicas ou desconhecidas e zelem pela segurança de suas credenciais. Login e senha são pessoais e intransferíveis.' },
      ],
    },
    {
      n: '13',
      titulo: 'Seus Direitos como Titular de Dados',
      blocos: [
        { p: 'A LGPD garante ao usuário um conjunto de direitos que podem ser exercidos a qualquer momento mediante solicitação à SMARTBETTING. São eles: confirmar se seus dados estão sendo tratados; acessar os dados que mantemos sobre você; corrigir dados incompletos, inexatos ou desatualizados; solicitar a anonimização, bloqueio ou exclusão de dados desnecessários ou tratados em desconformidade com a lei; solicitar a portabilidade dos dados a outro prestador de serviços, quando regulamentado pela Autoridade Nacional de Proteção de Dados (ANPD); saber com quais empresas seus dados foram compartilhados; revogar o consentimento para o tratamento de dados específicos; e peticionar perante a ANPD.' },
        { p: 'Usuários localizados na Colômbia têm, além disso, os direitos previstos na Lei Estatutária nº 1.581 de 2012: conhecer, atualizar e retificar seus dados pessoais; solicitar prova da autorização concedida para o tratamento; ser informados sobre o uso dado aos seus dados; revogar a autorização e solicitar a supressão dos dados quando não houver dever legal ou contratual de mantê-los; acessar gratuitamente seus dados; e apresentar reclamações perante a Superintendência de Indústria e Comércio (SIC), depois de esgotar o trâmite de consulta ou reclamação perante a SMARTBETTING.' },
        { p: 'A revogação do consentimento pode resultar na impossibilidade de uso parcial ou total de algumas funcionalidades da plataforma. Para exercer qualquer um desses direitos, entre em contato conosco pelo e-mail tecnologia@smartbetting.app. Por medida de segurança, poderemos solicitar comprovante de identidade. As consultas serão respondidas em até 10 dias úteis e as reclamações em até 15 dias úteis, ou nos prazos menores que a legislação aplicável ao Usuário exigir.' },
      ],
    },
    {
      n: '14',
      titulo: 'Consentimento',
      blocos: [
        { p: 'Alguns dados pessoais somente serão coletados com o consentimento expresso do usuário. No momento do cadastro ou assinatura, os documentos necessários e esta Política de Privacidade serão apresentados para leitura antes da conclusão do processo. O tratamento de dados é condição necessária para que a SMARTBETTING possa prestar seus serviços com qualidade.' },
      ],
    },
    {
      n: '15',
      titulo: 'Alterações desta Política',
      blocos: [
        { p: 'A SMARTBETTING pode atualizar esta Política a qualquer momento. Alterações serão comunicadas por notificação no aplicativo ou outros canais cadastrados pelo usuário, com a antecedência prevista na seção 23, e entram em vigor ao fim desse prazo. A continuidade do uso dos serviços após a entrada em vigor implica aceite tácito. O usuário pode manifestar discordância a qualquer momento pelos canais de atendimento e, se não concordar, poderá cancelar sua conta ou assinatura.' },
      ],
    },
    {
      divisor: 'Termos de Uso',
      blocos: [
        { p: 'Este Termo de Uso rege as condições de utilização da plataforma SMARTBETTING e de todos os seus produtos, incluindo o assistente Betinho, operada por LAMJAV TECNOLOGIA E INOVAÇÃO LTDA, CNPJ 62.004.595/0001-00, com sede cidade de Londrina – PR. Ao utilizar qualquer serviço da plataforma, o usuário — doravante denominado Você — concorda integralmente com as regras a seguir.' },
      ],
    },
    {
      n: '16',
      titulo: 'Requisitos para Uso',
      blocos: [
        { p: 'Para contratar e utilizar os serviços da SMARTBETTING, você precisa ter 18 anos ou mais (ou estar devidamente representado conforme a lei), estar localizado fora do território brasileiro e em país no qual os serviços estejam disponíveis, realizar o cadastro completo com login e senha pessoais e intransferíveis, preencher corretamente os campos obrigatórios do cadastro — como nome completo e e-mail —, ter acesso à internet e arcar com seus custos e, quando aplicável à modalidade contratada, manter uma forma de pagamento válida e a assinatura em dia.' },
        { p: 'Você é inteiramente responsável pelo sigilo e pela segurança da sua conta. Não compartilhe seus dados de acesso com terceiros e não utilize contas alheias. Em caso de suspeita de acesso não autorizado, entre em contato imediatamente com a SMARTBETTING. Ao contratar via terceiros autorizados, você consente que esses terceiros compartilhem suas informações de cadastro com a SMARTBETTING.' },
      ],
    },
    {
      n: '17',
      titulo: 'Aceitação e Vigência',
      blocos: [
        { p: 'Ao utilizar os serviços, você confirma que leu e concorda com esta Política de Privacidade, com este Termo de Uso e com o contrato da assinatura escolhida. A utilização dos serviços após a entrada em vigor de qualquer alteração deste Termo, comunicada conforme a seção 23, será considerada como aceite das novas condições.' },
      ],
    },
    {
      n: '18',
      titulo: 'Funcionamento dos Serviços',
      blocos: [
        { p: 'Os serviços da SMARTBETTING contemplam análises esportivas, sintetização de notícias e dados sobre times, jogadores, técnicos e campeonatos. As métricas e parametrizações disponíveis variam conforme o plano contratado e as características de cada campeonato ou jogo. Em períodos de alto volume de acessos simultâneos, podem ocorrer pequenos atrasos na atualização das informações, o que não configura falha de serviço.' },
        { p: 'Caso você tenha se cadastrado por meio de redes sociais, autoriza a importação da sua foto de perfil para identificá-lo na plataforma. A SMARTBETTING reserva-se o direito de remover imagens consideradas impróprias conforme suas políticas.' },
      ],
    },
    {
      n: '19',
      titulo: 'Usos Proibidos',
      blocos: [
        { p: 'Para garantir um ambiente seguro para todos os usuários, é expressamente vedado utilizar a plataforma para fins ilegais, fraudulentos ou contrários à moral; compartilhar conteúdo pornográfico, discriminatório, ofensivo ou ilegal; realizar scraping, mineração de dados ou extração automatizada; aplicar engenharia reversa a qualquer software da plataforma; transmitir vírus ou códigos maliciosos; utilizar VPN, proxy, ferramentas de mascaramento de IP, falsificação de geolocalização ou qualquer outro mecanismo destinado a contornar as restrições territoriais impostas pela SMARTBETTING; copiar ou redistribuir conteúdo sem autorização; e sobrecarregar ou comprometer os servidores da SMARTBETTING.' },
        { p: 'A identificação de tentativa de contornar restrições territoriais poderá resultar no bloqueio ou encerramento da conta, sem prejuízo das demais medidas previstas nestes Termos.' },
      ],
    },
    {
      n: '20',
      titulo: 'Propriedade Intelectual e Licença',
      blocos: [
        { p: 'Todo o conteúdo da plataforma — textos, análises, imagens, gráficos, softwares, marcas e logotipos — é propriedade da SMARTBETTING ou está licenciado a ela, protegido pela legislação de direitos autorais e propriedade intelectual.' },
        { p: 'A SMARTBETTING concede ao usuário uma licença de uso pessoal, não exclusiva, intransferível e limitada, apenas para uso privado e não comercial. Essa licença não transfere qualquer propriedade ou titularidade sobre a plataforma.' },
        { p: 'Ao utilizar os serviços, o usuário cede à SMARTBETTING, de forma gratuita e universal, os direitos patrimoniais sobre o material por ele criado a partir da plataforma, incluindo a possibilidade de uso em promoção, distribuição, transmissão e comercialização em qualquer mídia. Violações a esses direitos poderão resultar em bloqueio imediato do acesso e nas medidas legais cabíveis.' },
      ],
    },
    {
      n: '21',
      titulo: 'Limitação de Responsabilidade',
      blocos: [
        { p: 'Os serviços são disponibilizados no estado em que se encontram. A SMARTBETTING não garante que a plataforma estará sempre livre de erros, interrupções ou imprecisões. Não nos responsabilizamos por interrupções causadas por manutenção, falhas de operadoras de telecomunicações, ataques de terceiros ou casos de força maior, tampouco pela qualidade da conexão à internet do usuário, por conteúdo de terceiros anunciado na plataforma, nem por eventuais perdas financeiras decorrentes de apostas realizadas com base nas informações disponibilizadas.' },
      ],
    },
    {
      n: '22',
      titulo: 'Indenização',
      blocos: [
        { p: 'O usuário concorda em indenizar a SMARTBETTING por quaisquer prejuízos, custos e honorários advocatícios decorrentes de violações a este Termo, à Política de Privacidade ou ao contrato de assinatura, sejam essas violações cometidas pelo próprio usuário ou por qualquer pessoa utilizando sua conta.' },
      ],
    },
    {
      n: '23',
      titulo: 'Notificações',
      blocos: [
        { p: 'A SMARTBETTING se comunicará com o usuário pelo e-mail cadastrado ou pelos canais online da plataforma. Alterações deste Termo ou da Política de Privacidade que impliquem ônus financeiro ao Usuário, como aumento de preço de assinatura em curso, serão comunicadas com 30 dias de antecedência; as demais, com 7 dias. As alterações só entram em vigor ao fim desses prazos.' },
        { p: 'Mensagens operacionais — sobre a conta, a assinatura, cobranças e segurança — fazem parte da prestação do serviço. Mensagens de marketing e promoções dependem de consentimento específico, conforme a seção 25.' },
      ],
    },
    {
      n: '24',
      titulo: 'Alterações nos Serviços e neste Termo',
      blocos: [
        { p: 'A SMARTBETTING pode, a qualquer momento, modificar características, funcionalidades, atletas e campeonatos disponíveis na plataforma, sem aviso prévio, desde que isso não reduza as condições essenciais do plano já contratado durante o período em curso. Este Termo também pode ser alterado periodicamente, sempre com comunicação prévia ao usuário, nos prazos da seção 23. Caso o usuário discorde de qualquer alteração, poderá cancelar a assinatura. A SMARTBETTING pode ainda ceder ou transferir este Termo a terceiros, inclusive em operações de fusão ou venda de ativos, sem notificação prévia.' },
      ],
    },
    {
      n: '25',
      titulo: 'Disposições Gerais',
      blocos: [
        { p: 'A SMARTBETTING não aceita materiais ou ideias enviados sem solicitação prévia e não se responsabiliza por eventuais semelhanças com eles. Se qualquer cláusula deste Termo for considerada inválida, o restante permanece em pleno vigor. Deixar de aplicar uma cláusula em um caso específico não representa renúncia ao direito correspondente.' },
        { p: 'O envio de mensagens de marketing e promoções da SMARTBETTING ou de seus parceiros depende de consentimento específico do usuário, separado do aceite deste Termo. Esse consentimento é opcional, não condiciona o uso da plataforma e pode ser revogado a qualquer momento, pelo link de descadastro das mensagens ou pelo e-mail tecnologia@smartbetting.app.' },
        { p: 'Este Termo é regido pela legislação brasileira. Fica eleito o foro da comarca de Londrina – PR, Brasil, para dirimir quaisquer controvérsias decorrentes deste Termo, ressalvado o direito do Usuário consumidor de demandar no foro de seu domicílio ou perante as autoridades de proteção ao consumidor e de dados de seu país, quando a legislação aplicável assim lhe garantir.' },
      ],
    },
  ],
};
