export type StoryNarrationMoment =
  | 'abertura'
  | 'largada'
  | 'ultrapassagem'
  | 'lideranca'
  | 'erro'
  | 'ultima_volta'
  | 'vitoria'
  | 'derrota';

export interface StoryNarrationLineEntry {
  text: string;
  /** Caminho relativo em public/audio/ ou URL completa do áudio gravado */
  audioUrl?: string;
}

export interface StoryMomentVoiceProfile {
  rate: number;
  pitch: number;
  intensity: 'normal' | 'excited' | 'urgent';
  durationMs: number;
  priority: 'low' | 'normal' | 'high' | 'critical';
  maxQueueWaitMs: number;
}

export const NARRATOR_CONFIG = {
  provider: 'recorded_audio' as const,
  voicePreference: 'recorded_audio' as const,
  voiceName: 'Gravado' as const,
  voiceLabel: 'Áudio gravado (legendas se ausente)',
  language: 'pt-BR' as const,
  style: 'tv_esportiva_anos_80_90' as const,
  customAudioBaseUrl: '/audio',
  supportedAudioExtensions: ['.mp3', '.wav', '.ogg', '.m4a', '.webm'] as const,
  /**
   * Mapeamento opcional para áudios gravados pelo jogador (caminhos em /audio/... ou URLs).
   * Chaves aceitas: `${chapterId}:${moment}`, `${chapterId}_${moment}`,
   * `cap01_${moment}`..`cap12_${moment}` ou `${moment}`.
   */
  customAudioMap: {} as Record<string, string | string[]>,
  momentProfiles: {
    abertura: {
      rate: 0.94,
      pitch: 0.96,
      intensity: 'normal',
      durationMs: 6000,
      priority: 'high',
      maxQueueWaitMs: 12000,
    },
    largada: {
      rate: 1.11,
      pitch: 1.08,
      intensity: 'excited',
      durationMs: 4600,
      priority: 'high',
      maxQueueWaitMs: 9000,
    },
    ultrapassagem: {
      rate: 1.14,
      pitch: 1.09,
      intensity: 'excited',
      durationMs: 4000,
      priority: 'high',
      maxQueueWaitMs: 7500,
    },
    lideranca: {
      rate: 1.10,
      pitch: 1.07,
      intensity: 'excited',
      durationMs: 4400,
      priority: 'high',
      maxQueueWaitMs: 8500,
    },
    erro: {
      rate: 1.15,
      pitch: 1.11,
      intensity: 'urgent',
      durationMs: 4000,
      priority: 'normal',
      maxQueueWaitMs: 6500,
    },
    ultima_volta: {
      rate: 1.16,
      pitch: 1.12,
      intensity: 'excited',
      durationMs: 4800,
      priority: 'critical',
      maxQueueWaitMs: 14000,
    },
    vitoria: {
      rate: 1.12,
      pitch: 1.10,
      intensity: 'excited',
      durationMs: 5800,
      priority: 'critical',
      maxQueueWaitMs: 18000,
    },
    derrota: {
      rate: 0.95,
      pitch: 0.95,
      intensity: 'normal',
      durationMs: 5200,
      priority: 'high',
      maxQueueWaitMs: 14000,
    },
  } satisfies Record<StoryNarrationMoment, StoryMomentVoiceProfile>,
};

export const STORY_CHAPTER_NUMBERS: Record<string, number> = {
  story_1973_kart: 1,
  story_1979_kart_mundial: 2,
  story_1982_fford: 3,
  story_1983_f3: 4,
  story_1984_monaco: 5,
  story_1985_lotus: 6,
  story_1988_suzuka: 7,
  story_1989_prost: 8,
  story_1990_title2: 9,
  story_1991_interlagos: 10,
  story_1993_donington: 11,
  story_1994_legado: 12,
};

/**
 * Textos 100% originais inspirados na emoção das transmissões esportivas brasileiras dos anos 80 e 90.
 * Cada capítulo traz variações próprias para abertura (ano, equipe, pista), largada, ultrapassagem,
 * liderança, erro, última volta, vitória e derrota.
 */
export const NARRATION_LINES: Record<
  string,
  Record<StoryNarrationMoment, StoryNarrationLineEntry[]>
> = {
  story_1973_kart: {
    abertura: [
      {
        text: 'Julho de 1973, tarde chuvosa em São Paulo. No Kartódromo de Interlagos, o jovem Ayrton Senna alinha o kart nacional número 47 para a primeira prova oficial da vida.',
      },
      {
        text: 'Estamos ao vivo em Interlagos neste capítulo de 1973! Pista molhada, chassi tubular da equipe brasileira e o número 47 pronto para desafiar o temporal.',
      },
      {
        text: 'Ano de 1973, circuito de Interlagos debaixo de água. Com apenas o kart 100cc número 47 e nenhuma proteção eletrônica, começa a caminhada nas pistas.',
      },
    ],
    largada: [
      {
        text: 'Partida autorizada em Interlagos! Muita água no asfalto e o kart 47 já busca o traçado de fora para ganhar terreno!',
      },
      {
        text: 'Arrancada valendo na chuva paulista! Motores dois tempos gritando alto enquanto Ayrton mergulha no primeiro contorno!',
      },
      {
        text: 'Foi dada a largada em São Paulo! O garoto do kart 47 não tira o pé nem nas poças da reta principal!',
      },
    ],
    ultrapassagem: [
      {
        text: 'Passou por fora na água! Que leitura de aderência do kart número 47 em Interlagos!',
      },
      {
        text: 'Manobra corajosa no miolo molhado! Ganha a posição com o kart deslizando no limite perfeito!',
      },
      {
        text: 'Contornou por onde ninguém arriscava e superou mais um concorrente na chuva!',
      },
    ],
    lideranca: [
      {
        text: 'Assumiu a ponta em Interlagos! O kart 47 agora abre caminho na frente sob aplausos na beira da pista!',
      },
      {
        text: 'Na liderança da bateria! Ayrton impõe um ritmo próprio onde o asfalto parece um espelho!',
      },
      {
        text: 'É o líder em São Paulo! Controlando cada saída de curva com precisão impressionante para a estreia!',
      },
    ],
    erro: [
      {
        text: 'Escorregou na poça mais funda! Segura o volante com firmeza para não perder o embalo do motor!',
      },
      {
        text: 'Traseira solta na entrada do grampo! Conseguiu corrigir no braço antes de escapar da pista!',
      },
      {
        text: 'Susto no asfalto encharcado! O kart deu uma atravessada forte, mas já volta ao traçado!',
      },
    ],
    ultima_volta: [
      {
        text: 'Última volta em Interlagos! Chuva caindo firme e o kart 47 acelerando tudo rumo à primeira vitória!',
      },
      {
        text: 'Entramos na volta derradeira! Cada poça agora vale ouro para confirmar essa estreia memorável!',
      },
      {
        text: 'Sinal de última volta na reta de São Paulo! Falta muito pouco para o primeiro triunfo oficial!',
      },
    ],
    vitoria: [
      {
        text: 'Bandeirada quadriculada em Interlagos! Vitória inesquecível na estreia de 1973 debaixo de muita chuva!',
      },
      {
        text: 'Venceu em casa! Sob o temporal paulista, o pequeno kart 47 cruza na frente e anuncia um talento raro!',
      },
      {
        text: 'Final apoteótico em São Paulo! Primeiro lugar conquistado no braço e na coragem dentro da chuva!',
      },
    ],
    derrota: [
      {
        text: 'Terminou a bateria de Interlagos sem alcançar o topo desta vez. A chuva cobrou caro, mas o aprendizado na estreia fica guardado.',
      },
      {
        text: 'Não deu para fechar na frente em 1973 nesta tentativa. O ritmo na água apareceu, agora é voltar ao grid e tentar novamente.',
      },
      {
        text: 'Bandeirada no kartódromo paulista sem a vitória esperada. Hora de ajustar a tangência na chuva para buscar o primeiro troféu.',
      },
    ],
  },

  story_1979_kart_mundial: {
    abertura: [
      {
        text: 'Temporadas de 1977 a 1980, direto da pista técnica de Hungaroring. Pela equipe oficial DAP com o kart número 12, Ayrton encara os maiores especialistas do kartismo mundial.',
      },
      {
        text: 'Bem-vindos à disputa internacional de kart de 1979! Em Hungaroring, chassi DAP número 12 e motores 100cc prontos para uma batalha roda com roda.',
      },
      {
        text: 'Entre 1977 e 1980 o desafio sobe de nível! No traçado travado de Hungaroring, a equipe DAP aposta no kart 12 diante da escola europeia.',
      },
    ],
    largada: [
      {
        text: 'Partida forte no Mundial de Kart! O pelotão inteiro parte colado rumo à primeira tomada em Hungaroring!',
      },
      {
        text: 'Largada alucinante! Kart número 12 buscando vácuo imediato para escalar o grid europeu!',
      },
      {
        text: 'Vale tudo na saída da reta! Os karts da elite mundial mergulham juntos na primeira curva!',
      },
    ],
    ultrapassagem: [
      {
        text: 'Mergulho milimétrico por dentro! A DAP número 12 supera mais um rival europeu na freada!',
      },
      {
        text: 'Que duelo limpo! Colocou lado a lado na saída do S e garantiu a posição!',
      },
      {
        text: 'Aproveitou o vácuo até o último instante e deixou o concorrente para trás!',
      },
    ],
    lideranca: [
      {
        text: 'Assume a liderança do campeonato! O kart brasileiro da DAP agora dita o ritmo em Hungaroring!',
      },
      {
        text: 'Na ponta da final mundial! Vantagem curta, mas ritmo altíssimo curva após curva!',
      },
      {
        text: 'Primeiro lugar para o número 12! Defendendo a linha interna com precisão cirúrgica!',
      },
    ],
    erro: [
      {
        text: 'Pegou a zebra com força demais! O kart saltou na saída e perdeu velocidade na reta!',
      },
      {
        text: 'Freou um pouco além do ponto ideal! Espalhou na curva e precisou segurar no braço!',
      },
      {
        text: 'Quase escapa na sequência sinuosa! Giro caiu bastante na retomada do motor 100cc!',
      },
    ],
    ultima_volta: [
      {
        text: 'Última volta na decisão do kartismo! Os ponteiros vêm colados em Hungaroring até os metros finais!',
      },
      {
        text: 'Volta final aberta! Coração na ponta da chuteira do acelerador para cruzar na frente!',
      },
      {
        text: 'É a volta decisiva do Mundial! Ninguém tira o pé nesta batalha em estado puro!',
      },
    ],
    vitoria: [
      {
        text: 'Vitória gigante na pista europeia! O kart número 12 da DAP confirma a força brasileira diante do mundo!',
      },
      {
        text: 'Cruzou em primeiro! Uma exibição impecável de velocidade pura no campeonato internacional de kart!',
      },
      {
        text: 'Bandeira quadriculada para o Brasil em Hungaroring! Resultado de gala para abrir as portas dos monopostos!',
      },
    ],
    derrota: [
      {
        text: 'Escapou por pouco na chegada desta bateria internacional. Os especialistas europeus fecharam a porta no fim.',
      },
      {
        text: 'Não foi possível vencer a etapa de Hungaroring desta vez. A diferença mínima mostra que uma nova tentativa pode virar o jogo.',
      },
      {
        text: 'Bandeirada sem o primeiro lugar para a DAP número 12. Faltou um detalhe na última freada para levar o troféu.',
      },
    ],
  },

  story_1982_fford: {
    abertura: [
      {
        text: 'Anos de 1981 e 1982 no veloz circuito britânico de Silverstone. A bordo do Van Diemen número 1 da equipe Rushen Green na Fórmula Ford, a missão é provar valor longe de casa.',
      },
      {
        text: 'Transmissão direta de Silverstone para o capítulo de 1982! Sem grandes asas para segurar o carro, o monoposto Van Diemen número 1 exige controle absoluto no pé direito.',
      },
      {
        text: 'Chegamos a Silverstone na temporada 1981-1982! Pela Van Diemen, o carro número 1 encara os pilotos ingleses em seu próprio território.',
      },
    ],
    largada: [
      {
        text: 'Luz verde em Silverstone! O Van Diemen número 1 solta a embreagem com firmeza rumo à curva Copse!',
      },
      {
        text: 'Começa a prova da Fórmula Ford! Pelotão acelerando forte para pegar o vácuo na Hangar Straight!',
      },
      {
        text: 'Partida eletrizante na Grã-Bretanha! Todos os monopostos buscando espaço nas primeiras curvas rápidas!',
      },
    ],
    ultrapassagem: [
      {
        text: 'Saiu do vácuo na reta oposta e passou com elegância antes da freada de Stowe!',
      },
      {
        text: 'Que controle sem downforce! Botou por fora na curva rápida e ganhou a posição!',
      },
      {
        text: 'Freada cirúrgica do Van Diemen número 1! Mais um adversário inglês superado na pista!',
      },
    ],
    lideranca: [
      {
        text: 'Liderança confirmada em Silverstone! O carro número 1 da Van Diemen voa baixo nas curvas de alta!',
      },
      {
        text: 'Está na frente na casa dos britânicos! Ritmo avassalador na ponta da Fórmula Ford!',
      },
      {
        text: 'Ponteiro absoluto da corrida! Cada setor em Silverstone tem assinatura verde e amarela!',
      },
    ],
    erro: [
      {
        text: 'A traseira escapou na saída rápida! Sem asa de apoio, qualquer excesso cobra resposta imediata no volante!',
      },
      {
        text: 'Travou roda na aproximação da chicane! Perdeu preciosos décimos para o pelotão da frente!',
      },
      {
        text: 'Passou além da zebra em Silverstone! Conseguiu manter o carro na pista, mas perdeu velocidade!',
      },
    ],
    ultima_volta: [
      {
        text: 'Última volta em Silverstone! As arquibancadas inglesas observam o duelo final da Fórmula Ford!',
      },
      {
        text: 'Abrindo a volta derradeira na Grã-Bretanha! Vácuo e freada limpa vão decidir o vencedor!',
      },
      {
        text: 'Volta final no circuito britânico! Tudo em jogo para selar o domínio na temporada de 1982!',
      },
    ],
    vitoria: [
      {
        text: 'Vitória soberana em Silverstone! O Van Diemen número 1 domina os rivais locais e conquista a Inglaterra!',
      },
      {
        text: 'Bandeirada para o campeão da Fórmula Ford! Mais um triunfo incontestável para o currículo europeu!',
      },
      {
        text: 'Cruzou na frente em Silverstone! A imprensa britânica se rende ao talento do jovem brasileiro!',
      },
    ],
    derrota: [
      {
        text: 'Ficou atrás do vencedor nesta disputa de Fórmula Ford em Silverstone. Os ingleses seguraram bem o vácuo na reta final.',
      },
      {
        text: 'Desta vez o Van Diemen número 1 não alcançou o primeiro lugar. Hora de rever os pontos de freada para a revanche.',
      },
      {
        text: 'Prova encerrada em Silverstone sem a vitória. O equilíbrio mecânico pediu mais precisão nas curvas rápidas.',
      },
    ],
  },

  story_1983_f3: {
    abertura: [
      {
        text: 'Temporada de 1983 em Donington Park sob neblina fechada! Pela West Surrey Racing no Ralt RT3 número 1, os olhos da Fórmula 1 acompanham cada movimento.',
      },
      {
        text: 'Ano de 1983, direto das descidas de Donington Park! A equipe West Surrey coloca na pista o competitivo Ralt RT3 número 1 para decidir o campeonato da Fórmula 3 Britânica.',
      },
      {
        text: 'Clima inglês fechado em Donington Park neste capítulo de 1983. Com o Ralt RT3 da West Surrey Racing, é a última grande prova antes da elite mundial.',
      },
    ],
    largada: [
      {
        text: 'Largada dada em Donington Park! Os carros da Fórmula 3 cortam a neblina rumo às curvas de Craner!',
      },
      {
        text: 'Partiu forte o Ralt número 1! Pressão total desde os primeiros metros para chegar ao título!',
      },
      {
        text: 'Começa a decisão da Fórmula 3 Britânica! Todo mundo freando tarde na primeira descida!',
      },
    ],
    ultrapassagem: [
      {
        text: 'Entrou firme por dentro no miolo de Donington! Ultrapassagem de gente grande sob os olhares da Fórmula 1!',
      },
      {
        text: 'Que retomada na saída de curva! O Ralt da West Surrey deixou o rival para trás sem hesitar!',
      },
      {
        text: 'Ataque perfeito antes da chicane! Ganhou a posição com uma freada milimétrica na neblina!',
      },
    ],
    lideranca: [
      {
        text: 'Assumiu a liderança em Donington Park! O Ralt número 1 abre caminho rumo ao título da Fórmula 3!',
      },
      {
        text: 'Agora é líder na Inglaterra! Desenhando cada curva como se não houvesse neblina na pista!',
      },
      {
        text: 'Na frente da decisão! Os dirigentes das grandes equipes anotam cada parcial desse piloto!',
      },
    ],
    erro: [
      {
        text: 'Deu uma escapada na freada da chicane! Neblina traiçoeira diminuiu a referência visual da curva!',
      },
      {
        text: 'Patinação na saída do grampo! Perdeu tração e precisa recuperar o ritmo imediatamente!',
      },
      {
        text: 'Toque leve na zebra molhada! Segurou o Ralt RT3 no braço para evitar a caixa de brita!',
      },
    ],
    ultima_volta: [
      {
        text: 'Última volta em Donington Park! O título da Fórmula 3 Britânica e a vaga na Fórmula 1 estão a poucas curvas!',
      },
      {
        text: 'Volta final na neblina inglesa! Tensão máxima para manter o Ralt número 1 na ponta!',
      },
      {
        text: 'Entrando nos quilômetros finais em Donington! Cada troca de marcha no câmbio manual é decisiva!',
      },
    ],
    vitoria: [
      {
        text: 'Campeão em Donington Park! Vitória consagradora do Ralt RT3 da West Surrey Racing na Fórmula 3 Britânica!',
      },
      {
        text: 'Bandeira quadriculada para o fenômeno de 1983! A Fórmula 1 acaba de ganhar um novo protagonista!',
      },
      {
        text: 'Cruzou em primeiro diante dos chefes de equipe! Passaporte carimbado com ouro para o grid principal!',
      },
    ],
    derrota: [
      {
        text: 'A neblina de Donington dificultou a reação e o primeiro lugar escapou hoje. A West Surrey sabe que há potencial para tentar de novo.',
      },
      {
        text: 'Faltou pouco na volta final da Fórmula 3 Britânica. Os olheiros viram a velocidade, mas o troféu ficou para a próxima tentativa.',
      },
      {
        text: 'Bandeirada em Donington sem a vitória necessária no capítulo de 1983. Recomeçar focado é a saída.',
      },
    ],
  },

  story_1984_monaco: {
    abertura: [
      {
        text: 'Três de junho de 1984, dilúvio nas ruas de Mônaco. A bordo da modesta Toleman Motorsport TG184 número 19, o novato brasileiro encara seu primeiro grande teste entre os gigantes.',
      },
      {
        text: 'Direto do Principado de Mônaco em 1984! Sob chuva torrencial e sem nenhum auxílio eletrônico, a equipe Toleman coloca o carro número 19 na pista mais estreita do calendário.',
      },
      {
        text: 'Temporada de estreia na Fórmula 1, ano de 1984 em Monte Carlo. A Toleman TG184 tem turbo agressivo e pouco apoio, mas a tempestade iguala as forças entre os guard-rails.',
      },
    ],
    largada: [
      {
        text: 'Partida no temporal de Mônaco! Cortina de água na Sainte Dévote enquanto a Toleman número 19 ganha terreno no spray!',
      },
      {
        text: 'Luzes apagadas em Monte Carlo! Coragem absurda para acelerar no meio do nevoeiro d água logo na primeira subida!',
      },
      {
        text: 'Começa o Grande Prêmio de Mônaco de 1984! Carro número 19 freando onde outros nem enxergam a zebra!',
      },
    ],
    ultrapassagem: [
      {
        text: 'Passou entre os muros! A modesta Toleman número 19 deixa um campeão para trás na chuva de Monte Carlo!',
      },
      {
        text: 'Que ousadia na freada da Mirabeau! Ganhou mais uma posição no braço domando o soco do turbo!',
      },
      {
        text: 'Ultrapassagem histórica no circuito de rua! O público nas sacadas não acredita no ritmo desse novato!',
      },
    ],
    lideranca: [
      {
        text: 'Voando rumo à ponta em Mônaco! A Toleman número 19 tira segundos por volta na chuva e assume a dianteira da prova!',
      },
      {
        text: 'Espetáculo inacreditável nas ruas do Principado! Carro humilde na frente dos favoritos debaixo de tempestade!',
      },
      {
        text: 'Está na liderança em Monte Carlo! Uma exibição que já entra para a memória eterna da Fórmula 1!',
      },
    ],
    erro: [
      {
        text: 'Passou raspando no guard-rail molhado! O turbo entrou forte demais na saída lenta da Loews!',
      },
      {
        text: 'Aquaplanagem perigosa na saída do túnel! Segurou no reflexo puro a poucos centímetros da proteção!',
      },
      {
        text: 'Travou dianteira na descida molhada! Precisou aliviar o freio rápido para evitar o muro!',
      },
    ],
    ultima_volta: [
      {
        text: 'Última volta em Monte Carlo! A tempestade castiga o asfalto e a Toleman 19 acelera tudo até a linha!',
      },
      {
        text: 'Volta decisiva nas ruas de Mônaco! Todo o paddock está de pé observando a chegada do carro branco número 19!',
      },
      {
        text: 'Entramos nos metros finais em Mônaco 84! Emoção pura até o último metro de guard-rail!',
      },
    ],
    vitoria: [
      {
        text: 'Feito assombroso nas ruas de Mônaco! O mundo inteiro acaba de conhecer o talento de Ayrton Senna com a Toleman 19!',
      },
      {
        text: 'Bandeirada histórica em Monte Carlo! Um resultado gigantesco sob tempestade com um carro fora da ponta!',
      },
      {
        text: 'Consagração no Principado! Do meio do pelotão para o brilho absoluto na chuva de 1984!',
      },
    ],
    derrota: [
      {
        text: 'Os muros de Monte Carlo e o dilúvio de 1984 cobraram seu preço antes do pódio. Uma corrida dura de estreia que pede mais uma chance.',
      },
      {
        text: 'Não deu para alcançar o objetivo entre os dois primeiros em Mônaco desta vez. O temporal exigiu limite máximo do TG184.',
      },
      {
        text: 'Fim de prova sem o Top 2 em Monte Carlo. Domar o turbo lag no piso encharcado fica como desafio para a próxima saída.',
      },
    ],
  },

  story_1985_lotus: {
    abertura: [
      {
        text: 'Anos de 1985 a 1987, sob neblina fechada em Donington Park. Com o icônico carro preto e dourado da Team Lotus, o 97T número 12 carrega mil cavalos de força no motor Renault turbo.',
      },
      {
        text: 'Estamos em 1985 acompanhando a fase preto e ouro da Team Lotus! Na pista úmida de Donington Park, o chassis 97T número 12 busca sua consagração definitiva.',
      },
      {
        text: 'Era Lotus 1985-1987 no traçado britânico de Donington Park! Carro preto e dourado número 12 pronto para transformar potência bruta em primeira vitória na categoria.',
      },
    ],
    largada: [
      {
        text: 'Partida da Lotus número 12! O turbo Renault despeja força nas rodas traseiras enquanto o carro corta a neblina!',
      },
      {
        text: 'Largada firme do carro preto e dourado! Buscando tração limpa no asfalto frio de Donington!',
      },
      {
        text: 'Foi dada a partida! A Lotus 97T salta com agressividade para atacar os ponteiros logo na primeira descida!',
      },
    ],
    ultrapassagem: [
      {
        text: 'Deixou o adversário na poeira de água! Que passagem limpa da Lotus preto e dourada número 12!',
      },
      {
        text: 'Aceleração brutal na saída da curva! O V6 Renault empurrou a Lotus por dentro com autoridade!',
      },
      {
        text: 'Mais uma ultrapassagem cirúrgica! Carregando confiança impressionante mesmo com visibilidade curta!',
      },
    ],
    lideranca: [
      {
        text: 'A Lotus 97T está na liderança! Preto e dourado na frente impondo respeito absoluto no campeonato!',
      },
      {
        text: 'Assumiu o primeiro lugar! Controlando os mil cavalos do motor turbo sem qualquer ajuda eletrônica!',
      },
      {
        text: 'Comanda o pelotão com o carro número 12! A primeira vitória na Fórmula 1 fica cada vez mais perto!',
      },
    ],
    erro: [
      {
        text: 'Patinação violentíssima na retomada! O coice do turbo quase girou a Lotus na saída da curva!',
      },
      {
        text: 'Saiu largo na curva rápida por causa do piso frio! Precisou aliviar o pé para recuperar o equilíbrio!',
      },
      {
        text: 'Escapada na zebra úmida! Segurou o carro preto e dourado no reflexo, mas perdeu terreno!',
      },
    ],
    ultima_volta: [
      {
        text: 'Última volta para a Lotus número 12! Falta apenas completar este giro para erguer o primeiro troféu na Fórmula 1!',
      },
      {
        text: 'Volta derradeira em Donington Park! Muita tensão no box da Team Lotus esperando a bandeirada!',
      },
      {
        text: 'Abrindo a volta final com o carro preto e ouro! Cada freada precisa ser perfeita até a linha!',
      },
    ],
    vitoria: [
      {
        text: 'Primeira vitória na Fórmula 1! O carro preto e dourado da Team Lotus cruza a chegada com o piloto vibrando no cockpit!',
      },
      {
        text: 'Vitória histórica da Lotus 97T número 12! Nasce o grande especialista das pistas traiçoeiras!',
      },
      {
        text: 'Bandeirada no alto! A espera acabou: triunfo brilhante para abrir uma nova era no automobilismo!',
      },
    ],
    derrota: [
      {
        text: 'A potência selvagem do V6 turbo e o frio na pista impediram a vitória da Lotus 97T hoje.',
      },
      {
        text: 'Não veio o primeiro triunfo ainda com o carro preto e dourado. Hora de calibrar o pé direito na saída das curvas.',
      },
      {
        text: 'Fim de corrida em Donington sem o lugar mais alto do pódio. O 97T pede controle mais suave na próxima tentativa.',
      },
    ],
  },

  story_1988_suzuka: {
    abertura: [
      {
        text: 'Trinta de outubro de 1988, luz dourada de entardecer em Suzuka. Pela McLaren Honda com o lendário MP4/4 número 12, o primeiro título mundial está em jogo no Japão.',
      },
      {
        text: 'Decisão de 1988 no circuito japonês de Suzuka! A equipe McLaren Honda traz o dominante MP4/4 número 12 para uma escalada épica no campeonato.',
      },
      {
        text: 'Estamos ao vivo em Suzuka para o capítulo decisivo de 1988! A bordo da McLaren MP4/4 turbo, o desafio exige recuperar posições desde o meio do grid.',
      },
    ],
    largada: [
      {
        text: 'Partida tensa em Suzuka! A McLaren número 12 sai atrás, engata as marchas no soco e começa a caçada pelo título!',
      },
      {
        text: 'Começa o Grande Prêmio do Japão! Entardecer dramático e o MP4/4 já mergulha no pelotão rumo aos Esses!',
      },
      {
        text: 'Luzes apagadas no Japão! Sem margem para erro, a recuperação histórica acaba de começar!',
      },
    ],
    ultrapassagem: [
      {
        text: 'Mais um superado na escalada de Suzuka! A McLaren número 12 parece estar em outra categoria na freada!',
      },
      {
        text: 'Passagem fulminante na entrada da chicane! O título mundial vai ficando cada vez mais vivo!',
      },
      {
        text: 'Deixou para trás nos Esses de Suzuka! Precisão absoluta mudando de lado com o carro colado no chão!',
      },
    ],
    lideranca: [
      {
        text: 'Assumiu a liderança em Suzuka! Do meio do grid diretamente para o primeiro lugar na corrida do título!',
      },
      {
        text: 'Na ponta do Grande Prêmio do Japão! A McLaren MP4/4 número 12 agora caminha para a coroa mundial!',
      },
      {
        text: 'Líder isolado no entardecer japonês! Os engenheiros da Honda celebram cada passagem na reta!',
      },
    ],
    erro: [
      {
        text: 'Levantou poeira na saída da Spoon! Corrigiu rápido o carro para não perder o embalo na reta oposta!',
      },
      {
        text: 'Travou pneus antes da chicane! A pressão da disputa pelo título cobra foco total até o fim!',
      },
      {
        text: 'Escapou um pouco na zebra da 130R! Segurou o MP4/4 no limite para seguir na caçada!',
      },
    ],
    ultima_volta: [
      {
        text: 'Última volta no Japão! A poucos quilômetros da glória: o primeiro campeonato mundial está quase nas mãos!',
      },
      {
        text: 'Abrindo a volta final em Suzuka! Emoção indescritível neste entardecer inesquecível de 1988!',
      },
      {
        text: 'Volta derradeira para a McLaren número 12! Todo um país prende a respiração até a bandeirada!',
      },
    ],
    vitoria: [
      {
        text: 'Campeão mundial de Fórmula 1! Cruzou a linha em Suzuka após uma recuperação memorável com a McLaren Honda MP4/4!',
      },
      {
        text: 'Vitória e título mundial de 1988! O sonho de uma vida inteira se realiza diante do entardecer japonês!',
      },
      {
        text: 'Bandeira quadriculada para o novo campeão do mundo! O número 12 escreve uma página dourada no esporte!',
      },
    ],
    derrota: [
      {
        text: 'A escalada heroica em Suzuka ficou pelo caminho antes da ponta. A decisão de 1988 continua aberta para uma nova tentativa.',
      },
      {
        text: 'Não foi possível alcançar o título nesta corrida no Japão. O ritmo nos Esses precisa de mais precisão desde a largada.',
      },
      {
        text: 'Fim de prova sem a liderança em Suzuka. Reagrupe a equipe McLaren Honda para atacar outra vez.',
      },
    ],
  },

  story_1989_prost: {
    abertura: [
      {
        text: 'Temporada de 1989, de volta ao palco de Suzuka. Com o novo motor Honda V10 aspirado na McLaren MP4/5 número 1, o duelo interno contra o companheiro de equipe divide o mundo.',
      },
      {
        text: 'Grande Prêmio do Japão de 1989! Em Suzuka, a McLaren Honda MP4/5 número 1 entra na pista para o confronto direto mais tenso da década.',
      },
      {
        text: 'Ano de 1989, asfalto seco em Suzuka! Sem motores turbo, o urro agudo do V10 Honda embala a disputa roda com roda pelo número 1.',
      },
    ],
    largada: [
      {
        text: 'Partida relâmpago em Suzuka! Os dois carros da McLaren largam lado a lado com o V10 berrando forte!',
      },
      {
        text: 'Começa a batalha de 1989! Ninguém dá um centímetro na primeira curva de alta velocidade!',
      },
      {
        text: 'Luzes apagadas no Japão! Tensão elétrica no ar desde os metros iniciais da reta principal!',
      },
    ],
    ultrapassagem: [
      {
        text: 'Mergulhou por dentro na chicane! Que bote impressionante da McLaren número 1 para ganhar a posição!',
      },
      {
        text: 'Passou freando no último milésimo! Duelo de titãs levantando o público japonês!',
      },
      {
        text: 'Tomou a trajetória interna sem recuar! O MP4/5 V10 assume a dianteira no braço!',
      },
    ],
    lideranca: [
      {
        text: 'Liderando em Suzuka! O carro número 1 assume a ponta nesta guerra particular dentro da pista!',
      },
      {
        text: 'Está na frente no confronto direto! Ritmo frenético para abrir vantagem antes da chicane final!',
      },
      {
        text: 'Comanda o Grande Prêmio do Japão de 1989! Cada volta é travada como se fosse a decisão inteira!',
      },
    ],
    erro: [
      {
        text: 'Pegou a zebra interna com dureza! O V10 cortou giro por um instante na saída da curva!',
      },
      {
        text: 'Freada travada na Triangle Chicane! Perdeu trajetória limpa na tentativa de ataque!',
      },
      {
        text: 'Deu uma leve escapada na Degner! Recolocou a McLaren no traçado para não perder contato!',
      },
    ],
    ultima_volta: [
      {
        text: 'Última volta em Suzuka! Tudo ou nada na chicane final para fechar o duelo de 1989 na frente!',
      },
      {
        text: 'Entramos na volta decisiva! Tensão no limite absoluto entre os dois gigantes da McLaren!',
      },
      {
        text: 'Volta final no Japão! Os espelhos fervem e cada freada define quem vence essa queda de braço!',
      },
    ],
    vitoria: [
      {
        text: 'Venceu na pista de Suzuka! Cruzou a chegada na frente após um dos duelos mais intensos de todos os tempos!',
      },
      {
        text: 'Bandeirada em primeiro para a McLaren Honda MP4/5 número 1! Resposta contundente dentro do asfalto!',
      },
      {
        text: 'Triunfo eletrizante no Japão! A garra e a velocidade falaram mais alto na hora decisiva de 1989!',
      },
    ],
    derrota: [
      {
        text: 'Desta vez o rival levou a melhor no confronto de Suzuka. O duelo de 1989 segue aceso para a revanche.',
      },
      {
        text: 'Não deu para cruzar na frente em Suzuka nesta tentativa. Faltou achar a brecha certa na chicane.',
      },
      {
        text: 'Fim de corrida sem o primeiro lugar no Japão. Concentração renovada para voltar ao grid e vencer.',
      },
    ],
  },

  story_1990_title2: {
    abertura: [
      {
        text: 'Temporada de 1990, no templo da velocidade em Monza. Carregando o mítico número 27 na McLaren Honda MP4/5B, a meta é calar os críticos e selar o bicampeonato.',
      },
      {
        text: 'Direto da Itália neste capítulo de 1990! Em Monza, a equipe McLaren Honda prepara o carro número 27 para cortar o vento acima de 330 por hora.',
      },
      {
        text: 'Ano de 1990 no Autódromo de Monza! Asas finas na McLaren MP4/5B e freios de carbono prontos para enfrentar os carros vermelhos diante da torcida local.',
      },
    ],
    largada: [
      {
        text: 'Largada a toda velocidade em Monza! O Honda V10 da McLaren 27 empurra forte rumo à primeira variante!',
      },
      {
        text: 'Luzes apagadas na Itália! Disputa acirrada pelo vácuo na longa reta dos boxes!',
      },
      {
        text: 'Partida limpa em Monza! Freando no limite absoluto para sobreviver à primeira chicane!',
      },
    ],
    ultrapassagem: [
      {
        text: 'Engoliu no vácuo da reta! Passou por fora na freada da variante com a McLaren número 27!',
      },
      {
        text: 'Manobra perfeita antes da Parabólica! Superou o adversário italiano diante das arquibancadas!',
      },
      {
        text: 'Freou muito depois na placa de cem metros e tomou a posição com autoridade!',
      },
    ],
    lideranca: [
      {
        text: 'Lidera na casa dos rivais! A McLaren número 27 domina Monza no caminho direto ao bicampeonato!',
      },
      {
        text: 'Na ponta do Templo da Velocidade! Cortando as chicanes com precisão impecável!',
      },
      {
        text: 'Primeiro lugar confirmado na Itália! O som do V10 Honda ecoa entre as árvores do parque real!',
      },
    ],
    erro: [
      {
        text: 'Cortou forte demais na primeira variante! O carro quicou nas zebras altas de Monza!',
      },
      {
        text: 'Fumaça nos discos de carbono na freada pesada! Escapou um pouco da tangência ideal!',
      },
      {
        text: 'Susto na saída da Lesmo! Segurou a traseira no limite para não beijar a grama!',
      },
    ],
    ultima_volta: [
      {
        text: 'Última volta em Monza! Mais alguns segundos separam o número 27 de uma vitória histórica na Itália!',
      },
      {
        text: 'Abrindo a volta final a mais de 330 por hora! Só falta vencer a Parabólica rumo ao bicampeonato!',
      },
      {
        text: 'Volta derradeira em Monza! O coração bate acelerado esperando a bandeirada do Bi!',
      },
    ],
    vitoria: [
      {
        text: 'Vitória espetacular em Monza! O número 27 da McLaren Honda responde no cronômetro e confirma o bicampeonato mundial!',
      },
      {
        text: 'Bicampeão no Templo da Velocidade! Uma corrida irretocável de velocidade e controle frio!',
      },
      {
        text: 'Bandeira quadriculada na Itália! Triunfo maiúsculo para erguer o segundo título mundial na história!',
      },
    ],
    derrota: [
      {
        text: 'As retas velozes de Monza favoreceram os adversários desta vez. Ajuste a freada das variantes e tente novamente.',
      },
      {
        text: 'O primeiro lugar na Itália escapou por detalhe. A luta pelo bicampeonato em 1990 pede mais uma tentativa.',
      },
      {
        text: 'Terminou sem a vitória em Monza. O MP4/5B tem ritmo para buscar a ponta na próxima largada.',
      },
    ],
  },

  story_1991_interlagos: {
    abertura: [
      {
        text: 'Vinte e quatro de março de 1991, casa lotada em Interlagos. Com a McLaren Honda MP4/6 V12 número 1, o sonho de vencer diante do povo brasileiro enfrenta um desafio dramático.',
      },
      {
        text: 'São Paulo em festa para o capítulo de 1991! No circuito de Interlagos, a equipe McLaren Honda alinha o potente MP4/6 número 1 sob gritos de incentivo da arquibancada.',
      },
      {
        text: 'Ano de 1991 em Interlagos! Motor Honda V12 roncando alto no carro número 1, mas uma falha crítica no câmbio promete testar cada músculo do piloto até a chegada.',
      },
    ],
    largada: [
      {
        text: 'Partida em Interlagos! O público inteiro explode nas arquibancadas com o ronco do V12 da McLaren número 1!',
      },
      {
        text: 'Luzes apagadas em São Paulo! Mergulhando firme no S do Senna para defender a torcida da casa!',
      },
      {
        text: 'Começa o Grande Prêmio do Brasil de 1991! Emoção pura desde a primeira freada em Interlagos!',
      },
    ],
    ultrapassagem: [
      {
        text: 'Passou no braço! Mesmo lutando contra o câmbio pesado, a McLaren número 1 retoma espaço na pista!',
      },
      {
        text: 'Que defesa e ataque na saída da Junção! A torcida brasileira vai à loucura em Interlagos!',
      },
      {
        text: 'Aproveitou todo o embalo do miolo para superar o concorrente diante de São Paulo!',
      },
    ],
    lideranca: [
      {
        text: 'Segura a liderança em Interlagos! Preso na sexta marcha, mantendo a McLaren na frente apenas na genialidade!',
      },
      {
        text: 'Continua na ponta diante do Brasil inteiro! Cada curva exige força sobre-humana para não perder velocidade!',
      },
      {
        text: 'É o líder em São Paulo! Carregando o carro número 1 no coração para resistir à aproximação das rivais!',
      },
    ],
    erro: [
      {
        text: 'O giro caiu demais na saída lenta sem marchas baixas! Precisa remar tudo para manter o embalo!',
      },
      {
        text: 'Susto enorme na tomada do Bico de Pato! Com a caixa travada na sexta, o carro pediu mais braço!',
      },
      {
        text: 'Deu uma escorregada forte no miolo! A diferença atrás diminui perigosamente em Interlagos!',
      },
    ],
    ultima_volta: [
      {
        text: 'Última volta em Interlagos! Sem forças nos braços e só com a sexta marcha, o Brasil inteiro empurra o carro número 1!',
      },
      {
        text: 'Volta final em São Paulo! Arquibancadas de pé, bandeiras tremulando esperando a primeira vitória em casa!',
      },
      {
        text: 'Falta apenas uma volta no Brasil! Aguenta firme, coração, que o sonho do pódio em Interlagos está logo ali!',
      },
    ],
    vitoria: [
      {
        text: 'Vitória histórica em Interlagos! Só com a sexta marcha, o tricampeão entrega ao Brasil uma das conquistas mais emocionantes do esporte!',
      },
      {
        text: 'Venceu em casa! O grito preso há tantos anos finalmente explode nas arquibancadas de São Paulo!',
      },
      {
        text: 'Bandeira quadriculada em Interlagos! Superação pura para vencer diante do seu povo e rumar ao tricampeonato!',
      },
    ],
    derrota: [
      {
        text: 'O câmbio travado na sexta marcha pesou demais na subida final de Interlagos. Respire fundo e tente reconquistar essa vitória diante da torcida.',
      },
      {
        text: 'Não deu para segurar a ponta até a bandeirada em São Paulo desta vez. Carregue ainda mais velocidade nas curvas antes da reta.',
      },
      {
        text: 'Fim de corrida sem o primeiro lugar em Interlagos. O público continua apoiando para a próxima tentativa em 1991.',
      },
    ],
  },

  story_1993_donington: {
    abertura: [
      {
        text: 'Onze de abril de 1993, chuva intensa em Donington Park. Com a McLaren MP4/8 Ford número 8 contra máquinas eletrônicas muito mais fortes, só o talento pode fazer diferença.',
      },
      {
        text: 'Temporada de 1993 no circuito de Donington Park! A estreita McLaren Ford número 8 larga no meio do pelotão sob um céu carregado de água.',
      },
      {
        text: 'Estamos em 1993 na Inglaterra! Pista encharcada em Donington Park e a equipe McLaren aposta tudo no instinto puro dentro do carro número 8.',
      },
    ],
    largada: [
      {
        text: 'Largada sob temporal em Donington! A McLaren número 8 cai para o meio do bolo, mas imediatamente parte para cima na chuva!',
      },
      {
        text: 'Começa a corrida inglesa debaixo de água! Olhos atentos na descida de Craner onde o carro número 8 vai atacar tudo!',
      },
      {
        text: 'Luzes apagadas! Sem suspensão ativa, a coragem assume o comando na entrada da primeira curva molhada!',
      },
    ],
    ultrapassagem: [
      {
        text: 'Inacreditável por fora nas curvas de Craner! A McLaren número 8 passa mais um como se a pista estivesse seca!',
      },
      {
        text: 'Engoliu mais um adversário eletrônico na freada! Uma aula histórica de leitura de asfalto molhado!',
      },
      {
        text: 'Que bote fulminante na chuva de Donington! Passou limpo e já mira o carro da frente na mesma volta!',
      },
    ],
    lideranca: [
      {
        text: 'Na liderança em Donington Park! Escalada meteórica com o MP4/8 número 8 assumindo a ponta ainda no começo!',
      },
      {
        text: 'Está na frente das máquinas eletrônicas! Instinto humano superando qualquer computador na chuva inglesa!',
      },
      {
        text: 'Assumiu o primeiro lugar! Os cronômetros mostram segundos de vantagem pura sobre todo o pelotão!',
      },
    ],
    erro: [
      {
        text: 'Poça traiçoeira na saída de curva! A McLaren número 8 patinou forte, mas foi salva no contra-esterço!',
      },
      {
        text: 'Travou roda na descida encharcada! Precisou soltar o pedal no tempo exato para não sair reto!',
      },
      {
        text: 'Spray cego tirou a visão da tangência! Escapou de leve, mas já retoma a caçada!',
      },
    ],
    ultima_volta: [
      {
        text: 'Última volta em Donington Park! Uma das exibições mais brilhantes da história está perto da bandeirada!',
      },
      {
        text: 'Volta final sob chuva britânica! A McLaren Ford número 8 caminha para uma vitória antológica!',
      },
      {
        text: 'Últimos metros em Donington 93! Todo mundo aplaudindo de pé a genialidade sob tempestade!',
      },
    ],
    vitoria: [
      {
        text: 'Vitória magistral em Donington Park! Da quinta posição ao topo com a McLaren MP4/8 número 8 em uma corrida eterna!',
      },
      {
        text: 'Cruzou em primeiro na chuva inglesa! A vitória de 1993 que provou ao mundo o peso do braço atrás do volante!',
      },
      {
        text: 'Bandeira quadriculada para a obra-prima de Donington! Emoção pura nesta jornada pela McLaren!',
      },
    ],
    derrota: [
      {
        text: 'Os computadores e o dilúvio em Donington dificultaram a reação até o topo hoje. Volte com tudo na próxima largada.',
      },
      {
        text: 'Não deu para completar a escalada até o primeiro lugar nesta bateria inglesa. A descida de Craner pede ataque ainda mais cedo.',
      },
      {
        text: 'Prova encerrada sem a vitória em 1993. O ritmo na chuva está vivo, basta acertar as freadas finais.',
      },
    ],
  },

  story_1994_legado: {
    abertura: [
      {
        text: 'Temporada de 1994 no tradicional circuito de Ímola. Pela Rothmans Williams Renault com o FW16 número 2 e zero auxílios eletrônicos, inicia-se o capítulo de homenagem ao legado eterno.',
      },
      {
        text: 'Ano de 1994 em Ímola, Itália. A equipe Williams Renault coloca na pista o exigente FW16 número 2 para celebrar coragem, precisão e paixão pelo automobilismo.',
      },
      {
        text: 'Capítulo final em 1994, direto de Ímola! Sem controle de tração ou suspensão ativa, o Williams FW16 número 2 presta tributo a toda uma carreira inesquecível.',
      },
    ],
    largada: [
      {
        text: 'Partida em Ímola! O motor Renault V10 da Williams número 2 ruge alto na aceleração rumo à Tamburello!',
      },
      {
        text: 'Luzes apagadas no capítulo final! Precisão absoluta no acelerador do FW16 sem qualquer ajuda eletrônica!',
      },
      {
        text: 'Largada firme na Itália! Cada metro percorrido em Ímola carrega a história inteira do capacete amarelo!',
      },
    ],
    ultrapassagem: [
      {
        text: 'Ultrapassagem limpa na aproximação da Tosa! A Williams número 2 cresce na pista com autoridade!',
      },
      {
        text: 'Passou por dentro em Acque Minerali! Domínio técnico impressionante no cockpit do FW16!',
      },
      {
        text: 'Mais uma posição conquistada no braço! Velocidade pura do conjunto Renault V10 na Itália!',
      },
    ],
    lideranca: [
      {
        text: 'Na liderança em Ímola! O Williams FW16 número 2 abre caminho na frente honrando cada capítulo dessa trajetória!',
      },
      {
        text: 'Comanda a prova italiana! Firmeza total no volante diante dos desafios técnicos de 1994!',
      },
      {
        text: 'Ponteiro em Ímola! O capacete amarelo segue brilhando na frente como símbolo eterno de superação!',
      },
    ],
    erro: [
      {
        text: 'Ondulação forte na pista cobrou resposta imediata! O FW16 sem eletrônica exige sensibilidade total!',
      },
      {
        text: 'Susto na entrada da Variante Alta! Segurou o carro com firmeza para manter o traçado!',
      },
      {
        text: 'Traseira arisca na retomada em Ímola! Corrigido no reflexo antes de comprometer a volta!',
      },
    ],
    ultima_volta: [
      {
        text: 'Última volta em Ímola! Chegamos aos quilômetros finais desta homenagem histórica através das eras!',
      },
      {
        text: 'Volta derradeira com o Williams número 2! Emoção à flor da pele celebrando uma lenda para sempre!',
      },
      {
        text: 'Abrindo o último giro em 1994! Das pistas de kart em 1973 até a eternidade no coração da torcida!',
      },
    ],
    vitoria: [
      {
        text: 'Bandeira quadriculada em Ímola! Vitória emocionante com a Williams FW16 encerrando os doze capítulos com honra eterna!',
      },
      {
        text: 'Cruzou em primeiro no capítulo do legado! Três títulos mundiais e um exemplo de coragem que jamais será esquecido!',
      },
      {
        text: 'Consagração final em Ímola! Obrigado por reviver toda essa jornada de velocidade, garra e paixão pelo Brasil!',
      },
    ],
    derrota: [
      {
        text: 'O exigente FW16 sem auxílios cobrou atenção extra nas curvas rápidas de Ímola. Volte à pista para completar essa homenagem no topo.',
      },
      {
        text: 'Desta vez o primeiro lugar em Ímola escapou no limite. A história merece mais uma tentativa para fechar com vitória.',
      },
      {
        text: 'Corrida finalizada em 1994 fora da liderança. Ajuste o traçado em Acque Minerali e tente novamente.',
      },
    ],
  },
};

const storyBagCursor = new Map<string, number[]>();
const storyLastPickedIdx = new Map<string, number>();

export function pickNonRepeatingStoryNarration(
  chapterId: string,
  moment: StoryNarrationMoment
): StoryNarrationLineEntry | null {
  const pool = NARRATION_LINES[chapterId]?.[moment];
  if (!pool || pool.length === 0) return null;
  if (pool.length === 1) return pool[0];

  const key = `${chapterId}:${moment}`;
  let bag = storyBagCursor.get(key);
  if (!bag || bag.length === 0) {
    bag = pool.map((_, i) => i);
    for (let i = bag.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [bag[i], bag[j]] = [bag[j], bag[i]];
    }
    const lastIdx = storyLastPickedIdx.get(key);
    if (lastIdx !== undefined && bag.length > 1 && bag[bag.length - 1] === lastIdx) {
      const swapIdx = bag.length - 2;
      [bag[swapIdx], bag[bag.length - 1]] = [bag[bag.length - 1], bag[swapIdx]];
    }
    storyBagCursor.set(key, bag);
  }

  const pickedIdx = bag.pop() ?? 0;
  storyLastPickedIdx.set(key, pickedIdx);
  return pool[pickedIdx] || pool[0];
}

export function resolveStoryCustomAudioCandidates(
  chapterId: string,
  chapterNumber: number,
  moment: StoryNarrationMoment,
  entryAudioUrl?: string,
  availableManifestFiles: string[] = []
): string[] {
  const candidates: string[] = [];
  const pushUnique = (url?: string) => {
    if (!url) return;
    const trimmed = url.trim();
    if (!trimmed) return;
    if (!candidates.includes(trimmed)) {
      candidates.push(trimmed);
    }
  };

  // 1. URL / caminho definido diretamente na linha em NARRATION_LINES
  if (entryAudioUrl) {
    pushUnique(entryAudioUrl);
  }

  // 2. Entradas explícitas em NARRATOR_CONFIG.customAudioMap
  const capPad = String(chapterNumber).padStart(2, '0');
  const mapKeys = [
    `${chapterId}:${moment}`,
    `${chapterId}_${moment}`,
    `cap${capPad}:${moment}`,
    `cap${capPad}_${moment}`,
    `cap${chapterNumber}:${moment}`,
    `cap${chapterNumber}_${moment}`,
    moment,
  ];
  for (const mk of mapKeys) {
    const mapped = NARRATOR_CONFIG.customAudioMap[mk];
    if (typeof mapped === 'string') {
      pushUnique(mapped);
    } else if (Array.isArray(mapped) && mapped.length > 0) {
      const pick = mapped[Math.floor(Math.random() * mapped.length)];
      pushUnique(pick);
    }
  }

  // 3. Arquivos descobertos em public/audio/ via manifesto do servidor
  if (availableManifestFiles.length > 0) {
    const normalizedSet = new Map<string, string>();
    for (const filePath of availableManifestFiles) {
      normalizedSet.set(filePath.toLowerCase(), filePath);
    }

    const baseDirs = [`${NARRATOR_CONFIG.customAudioBaseUrl}/${chapterId}`, `${NARRATOR_CONFIG.customAudioBaseUrl}/story/${chapterId}`];
    const exts = NARRATOR_CONFIG.supportedAudioExtensions;

    // 3a. Pasta do capítulo + momento exato ou variações numeradas (_1, _2, _3)
    for (const dir of baseDirs) {
      for (const ext of exts) {
        const direct = `${dir}/${moment}${ext}`.toLowerCase();
        if (normalizedSet.has(direct)) pushUnique(normalizedSet.get(direct));
      }
      const prefix = `${dir}/${moment}_`.toLowerCase();
      const numberedMatches = availableManifestFiles.filter((f) =>
        f.toLowerCase().startsWith(prefix)
      );
      if (numberedMatches.length > 0) {
        const chosen = numberedMatches[Math.floor(Math.random() * numberedMatches.length)];
        pushUnique(chosen);
      }
    }

    // 3b. Arquivo na raiz public/audio/ com prefixo do capítulo
    const rootPrefixes = [
      `${NARRATOR_CONFIG.customAudioBaseUrl}/${chapterId}_${moment}`,
      `${NARRATOR_CONFIG.customAudioBaseUrl}/cap${capPad}_${moment}`,
      `${NARRATOR_CONFIG.customAudioBaseUrl}/cap${chapterNumber}_${moment}`,
    ];
    for (const rootPrefix of rootPrefixes) {
      for (const ext of exts) {
        const direct = `${rootPrefix}${ext}`.toLowerCase();
        if (normalizedSet.has(direct)) pushUnique(normalizedSet.get(direct));
      }
      const varPrefix = `${rootPrefix}_`.toLowerCase();
      const numbered = availableManifestFiles.filter((f) =>
        f.toLowerCase().startsWith(varPrefix)
      );
      if (numbered.length > 0) {
        pushUnique(numbered[Math.floor(Math.random() * numbered.length)]);
      }
    }

    // 3c. Fallback global em public/audio/${moment}.ext
    for (const ext of exts) {
      const globalDirect = `${NARRATOR_CONFIG.customAudioBaseUrl}/${moment}${ext}`.toLowerCase();
      if (normalizedSet.has(globalDirect)) pushUnique(normalizedSet.get(globalDirect));
    }
  }

  return candidates;
}

export function resolveStoryCutsceneAudioCandidates(
  params: {
    phase: 'prologue' | 'chapter_intro' | 'chapter_conclusion';
    chapterId?: string;
    chapterNumber?: number;
    beatId?: string;
    beatIndex: number;
  },
  availableManifestFiles: string[] = []
): string[] {
  const candidates: string[] = [];
  const pushUnique = (url?: string) => {
    if (!url) return;
    const trimmed = url.trim();
    if (!trimmed) return;
    if (!candidates.includes(trimmed)) {
      candidates.push(trimmed);
    }
  };

  const idx1 = params.beatIndex + 1;
  const idxPad = String(idx1).padStart(2, '0');
  const mapKeys: string[] = [];
  const relativeBases: string[] = [];

  if (params.phase === 'prologue') {
    if (params.beatId) mapKeys.push(`prologue:${params.beatId}`, `prologue_${params.beatId}`);
    mapKeys.push(`prologue:act_${idx1}`, `prologue_${idx1}`, `prologue_${idxPad}`);
    if (params.beatId) {
      relativeBases.push(
        `${NARRATOR_CONFIG.customAudioBaseUrl}/prologue/${params.beatId}`,
        `${NARRATOR_CONFIG.customAudioBaseUrl}/prologue_${params.beatId}`
      );
    }
    relativeBases.push(
      `${NARRATOR_CONFIG.customAudioBaseUrl}/prologue/act_${idx1}`,
      `${NARRATOR_CONFIG.customAudioBaseUrl}/prologue/act_${idxPad}`,
      `${NARRATOR_CONFIG.customAudioBaseUrl}/prologue_${idx1}`,
      `${NARRATOR_CONFIG.customAudioBaseUrl}/prologue_${idxPad}`
    );
  } else if (params.chapterId) {
    const chapNum = params.chapterNumber ?? STORY_CHAPTER_NUMBERS[params.chapterId] ?? 1;
    const capPad = String(chapNum).padStart(2, '0');
    const stage = params.phase === 'chapter_conclusion' ? 'encerramento' : 'intro';
    const altStage = params.phase === 'chapter_conclusion' ? 'conclusao' : 'abertura_cena';

    if (params.beatId) {
      mapKeys.push(`${params.chapterId}:${params.beatId}`, `${params.chapterId}_${params.beatId}`);
    }
    mapKeys.push(
      `${params.chapterId}:${stage}_${idx1}`,
      `${params.chapterId}_${stage}_${idx1}`,
      `cap${capPad}:${stage}_${idx1}`,
      `cap${capPad}_${stage}_${idx1}`,
      `cap${chapNum}_${stage}_${idx1}`
    );

    const dirs = [
      `${NARRATOR_CONFIG.customAudioBaseUrl}/${params.chapterId}`,
      `${NARRATOR_CONFIG.customAudioBaseUrl}/story/${params.chapterId}`,
    ];
    for (const dir of dirs) {
      if (params.beatId) relativeBases.push(`${dir}/${params.beatId}`);
      relativeBases.push(`${dir}/${stage}_${idx1}`, `${dir}/${altStage}_${idx1}`);
      if (params.beatIndex === 0) {
        relativeBases.push(`${dir}/${stage}`, `${dir}/${altStage}`);
      }
    }
    relativeBases.push(
      `${NARRATOR_CONFIG.customAudioBaseUrl}/${params.chapterId}_${stage}_${idx1}`,
      `${NARRATOR_CONFIG.customAudioBaseUrl}/cap${capPad}_${stage}_${idx1}`,
      `${NARRATOR_CONFIG.customAudioBaseUrl}/cap${chapNum}_${stage}_${idx1}`
    );
    if (params.beatIndex === 0) {
      relativeBases.push(
        `${NARRATOR_CONFIG.customAudioBaseUrl}/${params.chapterId}_${stage}`,
        `${NARRATOR_CONFIG.customAudioBaseUrl}/cap${capPad}_${stage}`
      );
    }
  }

  for (const mk of mapKeys) {
    const mapped = NARRATOR_CONFIG.customAudioMap[mk];
    if (typeof mapped === 'string') {
      pushUnique(mapped);
    } else if (Array.isArray(mapped) && mapped.length > 0) {
      pushUnique(mapped[0]);
    }
  }

  if (availableManifestFiles.length > 0) {
    const normalizedSet = new Map<string, string>();
    for (const filePath of availableManifestFiles) {
      normalizedSet.set(filePath.toLowerCase(), filePath);
    }
    for (const base of relativeBases) {
      for (const ext of NARRATOR_CONFIG.supportedAudioExtensions) {
        const key = `${base}${ext}`.toLowerCase();
        if (normalizedSet.has(key)) {
          pushUnique(normalizedSet.get(key));
        }
      }
    }
  }

  return candidates;
}

export function resolveGenericNarrationAudioCandidates(
  keyNames: string[],
  role: 'narrador' | 'radio' | 'piloto' = 'narrador',
  availableManifestFiles: string[] = []
): string[] {
  const candidates: string[] = [];
  const pushUnique = (url?: string) => {
    if (!url) return;
    const trimmed = url.trim();
    if (!trimmed) return;
    if (!candidates.includes(trimmed)) {
      candidates.push(trimmed);
    }
  };

  for (const name of keyNames) {
    const mapped = NARRATOR_CONFIG.customAudioMap[name];
    if (typeof mapped === 'string') {
      pushUnique(mapped);
    } else if (Array.isArray(mapped) && mapped.length > 0) {
      pushUnique(mapped[Math.floor(Math.random() * mapped.length)]);
    }
  }

  if (availableManifestFiles.length > 0) {
    const normalizedSet = new Map<string, string>();
    for (const filePath of availableManifestFiles) {
      normalizedSet.set(filePath.toLowerCase(), filePath);
    }
    const baseDirs =
      role === 'radio'
        ? [`${NARRATOR_CONFIG.customAudioBaseUrl}/radio`, NARRATOR_CONFIG.customAudioBaseUrl]
        : [NARRATOR_CONFIG.customAudioBaseUrl];

    for (const name of keyNames) {
      for (const dir of baseDirs) {
        for (const ext of NARRATOR_CONFIG.supportedAudioExtensions) {
          const direct = `${dir}/${name}${ext}`.toLowerCase();
          if (normalizedSet.has(direct)) pushUnique(normalizedSet.get(direct));
        }
        const prefix = `${dir}/${name}_`.toLowerCase();
        const numbered = availableManifestFiles.filter((f) => f.toLowerCase().startsWith(prefix));
        if (numbered.length > 0) {
          pushUnique(numbered[Math.floor(Math.random() * numbered.length)]);
        }
      }
    }
  }

  return candidates;
}

