import { CharacterDef, LegendaryChallenge, PaddockNpcDef, StoryChapter, StoryEraId } from '../types/game';
import { AI_RIVALS, STORY_ERA_CARS } from '../game/carBuilder';
import eraKartImg from '../assets/images/senna_era_kart_1794788162332.jpg';
import eraBaseImg from '../assets/images/senna_era_base_1794788162913.jpg';
import eraGoldenImg from '../assets/images/senna_era_golden_1794788162852.jpg';
import eraLegacyImg from '../assets/images/senna_era_legacy_1794788163098.jpg';

export interface StoryPrologueAct {
  id: string;
  yearLabel: string;
  location: string;
  headline: string;
  speaker: string;
  narration: string;
  durationSec: number;
}

export const STORY_ERA_IMAGES: Record<StoryEraId, string> = {
  kart_inicio: eraKartImg,
  kart_mundial: eraKartImg,
  formula_ford: eraBaseImg,
  formula_3: eraBaseImg,
  f1_toleman: eraGoldenImg,
  f1_lotus: eraGoldenImg,
  f1_mclaren: eraGoldenImg,
  f1_mundiais: eraLegacyImg,
  f1_ultimas: eraLegacyImg,
};

export const STORY_PROLOGUE_ACTS: StoryPrologueAct[] = [
  {
    id: 'kart_brazil',
    yearLabel: '21 DE MARÇO DE 1960 · SÃO PAULO, BRASIL',
    location: 'Infância & Kartódromo de Interlagos',
    headline: 'O Menino e o Kart de Interlagos',
    speaker: 'NARRADOR HISTÓRICO',
    narration:
      'Nascido em São Paulo em 21 de março de 1960, Ayrton Senna descobriu o limite ainda criança no pequeno kart montado pelo pai. Em 1973, estreou oficialmente em Interlagos sob chuva e transformou água no asfalto em assinatura própria.',
    durationSec: 7.2,
  },
  {
    id: 'kart_rain',
    yearLabel: '1977–1983 · KART MUNDIAL & EUROPA',
    location: 'Mundial de Kart, Fórmula Ford e F3 Britânica',
    headline: 'O Capacete Amarelo Desafia a Europa',
    speaker: 'NARRADOR HISTÓRICO',
    narration:
      'Dos títulos sul-americanos e das finais do Mundial de Kart até a Fórmula Ford e a Fórmula 3 Britânica, o capacete amarelo de faixas verde e azul empilhou vitórias históricas e chamou a atenção de toda a Fórmula 1.',
    durationSec: 7.2,
  },
  {
    id: 'f1_debut',
    yearLabel: '1984–1994 · DO LIMITE À IMORTALIDADE',
    location: 'Toleman · Lotus · McLaren · Williams',
    headline: 'A Jornada Completa na Fórmula 1',
    speaker: 'NARRADOR HISTÓRICO',
    narration:
      'Da modesta Toleman na tempestade de Mônaco ao tricampeonato mundial pela McLaren Honda e aos desafios finais na Williams, reviva cada capítulo cronológico de coragem, precisão e legado eterno.',
    durationSec: 7.2,
  },
];

function makeChapterNpcs(params: {
  engineerText: string;
  mechanicText: string;
  rivalName: string;
  rivalColor: string;
  rivalHelmet: string;
  rivalText: string;
  bossText: string;
}): PaddockNpcDef[] {
  return [
    {
      id: 'npc_engineer',
      name: 'Engenheiro Chefe de Pista',
      role: 'Telemetria & Acerto',
      zone: 'garagem',
      shirtColor: '#e2e8f0',
      position: [-3.4, 0, -1.8],
      rotationY: 0.9,
      lines: [
        {
          speaker: 'Engenheiro Chefe',
          role: 'Telemetria & Acerto',
          text: params.engineerText,
        },
        {
          speaker: 'Engenheiro Chefe',
          role: 'Escolha o Acerto do Carro',
          text: 'Como quer ajustar o balanço aerodinâmico e a resposta de direção para esta etapa?',
          choiceSetup: { label: 'Acerto Equilibrado (Padrão)', preset: 'balanced' },
        },
        {
          speaker: 'Engenheiro Chefe',
          role: 'Opção de Alta Carga',
          text: 'Podemos aumentar a carga aerodinâmica para garantir frente firme nas curvas técnicas.',
          choiceSetup: { label: 'Máximo Downforce (+Curva)', preset: 'downforce' },
        },
        {
          speaker: 'Engenheiro Chefe',
          role: 'Opção Baixo Arrasto',
          text: 'Se quiser máxima velocidade final nas retas, reduzimos o ângulo das asas.',
          choiceSetup: { label: 'Baixo Arrasto (+Vel Final)', preset: 'top_speed' },
        },
      ],
    },
    {
      id: 'npc_mechanic',
      name: 'Mecânico-Chefe de Box',
      role: 'Equipe de Pit Stop',
      zone: 'boxes',
      shirtColor: '#dc2626',
      helmetColor: '#facc15',
      position: [12.5, 0, -1.2],
      rotationY: -1.1,
      lines: [
        {
          speaker: 'Mecânico-Chefe',
          role: 'Pit Lane & Pneus',
          text: params.mechanicText,
        },
        {
          speaker: 'Mecânico-Chefe',
          role: 'Estratégia de Pneus',
          text: 'Monitore temperatura e desgaste. Entrando no pit lane no momento certo, nossa equipe faz a troca rápida e libera você em segurança.',
        },
      ],
    },
    {
      id: 'npc_rival',
      name: params.rivalName,
      role: 'Piloto Rival Histórico',
      zone: 'paddock',
      shirtColor: params.rivalColor,
      helmetColor: params.rivalHelmet,
      position: [-14.2, 0, 11.8],
      rotationY: 0.55,
      lines: [
        {
          speaker: params.rivalName,
          role: 'Adversário na Pista',
          text: params.rivalText,
        },
        {
          speaker: 'Ayrton Senna',
          role: 'Resposta no Paddock',
          text: 'Cada milésimo na freada e cada centímetro na zebra vão decidir essa disputa na pista.',
        },
      ],
    },
    {
      id: 'npc_boss',
      name: 'Diretor de Equipe',
      role: 'Sala de Briefing',
      zone: 'briefing',
      shirtColor: '#0f172a',
      position: [13.2, 0, 14.5],
      rotationY: -2.4,
      lines: [
        {
          speaker: 'Diretor de Equipe',
          role: 'Reunião Pré-Corrida',
          text: params.bossText,
        },
      ],
    },
  ];
}

export const STORY_CHAPTERS: StoryChapter[] = [
  {
    id: 'story_1973_kart',
    chapterNumber: 1,
    eraId: 'kart_inicio',
    eraLabel: 'Infância & Início no Kart',
    year: '1973',
    title: 'Infância e Início no Kart',
    subtitle: 'Kart Brasil #47 · Estreia sob Chuva em Interlagos',
    carId: 'senna_kart',
    categoryTier: 'kart',
    carDisplayLabel: 'Kart 100cc Tubular #47 (1973)',
    trackId: 'interlagos',
    weather: 'rain',
    eraRegulations:
      'Kart 100cc 2 Tempos: Chassi tubular sem suspensão nem diferencial traseiro, freio apenas nas rodas traseiras e pneus finos na chuva.',
    historicalContext:
      'Em julho de 1973, aos 13 anos, Ayrton Senna largou oficialmente pela primeira vez no Kartódromo de Interlagos debaixo de chuva forte — e venceu logo na estreia, descobrindo onde havia aderência fora do emborrachamento.',
    seasonSummary: {
      teamAndChassis: 'Kart Nacional 100cc #47',
      wins: 'Estreia Vitoriosa (1973)',
      poles: 'Pole por sorteio / ritmo na chuva',
      result: 'Primeira vitória oficial em São Paulo',
    },
    challengesList: [
      'Pista molhada sem auxílios',
      'Largada em P4 no pelotão',
      'Contornar curvas por fora buscando aderência',
    ],
    objectiveText: 'Sob chuva com o Kart #47 em Interlagos, largue em P4 e vença a bateria!',
    historicalReferenceResult: '1973 · Vitória na estreia oficial no Kartódromo de Interlagos aos 13 anos',
    storyTexts: {
      abertura: 'Julho de 1973, Kartódromo de Interlagos. Aos 13 anos e sob chuva forte, Ayrton entra na pista com o kart #47 para sua primeira corrida oficial.',
      objetivo: 'Largar em P4 na chuva de Interlagos e conquistar sua primeira vitória de kart.',
      resultado: 'Vitória histórica logo na estreia oficial sob chuva no Kartódromo de Interlagos.',
      encerramento: 'Sob a bandeirada encharcada, nascia o piloto que enxergava aderência onde todos temiam a água.',
    },
    historicalCommentary: [
      'Volta ao começo de tudo em São Paulo! O garoto Ayrton no kart 47 buscando traçado limpo por fora na chuva!',
      'Sem suspensão, sem eletrônica, apenas sensibilidade nas mãos e controle no contra-esterço!',
    ],
    historicalRadioLines: [
      'Preparador: Ayrton, evite o meio da curva onde o asfalto está escorregadio, contorne por fora!',
    ],
    introScenes: [
      {
        id: 'c1_intro_1',
        cameraCue: 'face_closeup',
        speaker: 'NARRADOR HISTÓRICO',
        speakerRole: 'narrador',
        headline: 'Interlagos, 1973 · A Primeira Chuva',
        dialogue:
          'Antes da Fórmula 1, um garoto de treze anos fechava a viseira sob a chuva fria de São Paulo no kart número 47.',
        narration:
          'Julho de 1973. Estreia oficial no Kartódromo de Interlagos: cada poça revela onde o talento nasce.',
        durationSec: 5.8,
      },
      {
        id: 'c1_intro_2',
        cameraCue: 'paddock_talk',
        speaker: 'Preparador do Kart',
        speakerRole: 'engenheiro',
        headline: 'Tudo no Braço',
        dialogue:
          'O eixo é rígido e o asfalto está um espelho. Busque aderência por fora e mantenha o giro cheio!',
        narration:
          'Objetivo da corrida: largar em P4 na chuva e conquistar a primeira vitória da vida.',
        durationSec: 5.4,
      },
    ],
    conclusionScenes: [
      {
        id: 'c1_outro_1',
        cameraCue: 'victory_lap',
        slowMo: true,
        speaker: 'NARRADOR HISTÓRICO',
        speakerRole: 'narrador',
        headline: 'A Chuva Virou Casa',
        dialogue:
          'Encharcado até a alma, Ayrton cruza a chegada na frente e descobre que a tempestade nunca seria sua inimiga.',
        narration:
          'Interlagos viu nascer um piloto que enxergava aderência onde todos temiam errar.',
        durationSec: 5.8,
      },
      {
        id: 'c1_outro_2',
        cameraCue: 'podium_salute',
        speaker: 'Ayrton Senna',
        speakerRole: 'piloto',
        headline: 'O Começo de Tudo',
        dialogue:
          'Naquele domingo eu entendi que não corria apenas por troféus — eu corria para me encontrar no limite.',
        narration:
          'Da pista de São Paulo, o capacete amarelo parte para conquistar o Brasil e o mundo do kart.',
        durationSec: 5.4,
      },
    ],
    isFictionalScenario: true,
    difficulty: 'easy',
    laps: 2,
    startPosition: 4,
    targetPosition: 1,
    rivalIds: ['rival_patrese', 'rival_alesi', 'rival_hill', 'rival_berger', 'rival_piquet', 'rival_lauda', 'rival_prost'],
    trophyId: 'trophy_story_1973',
    npcs: makeChapterNpcs({
      engineerText:
        'Ayrton, o kart não tem diferencial atrás — é eixo rígido! Entre forte na freada e solte a traseira com sutileza para apontar o bico.',
      mechanicText:
        'Calibramos os pneus de chuva para escoar água rápido. Mantenha o motor 2 tempos cheio na saída do S!',
      rivalName: 'Waltinho Travaglini',
      rivalColor: '#ef4444',
      rivalHelmet: '#38bdf8',
      rivalText:
        'Com toda essa água na pista, ninguém consegue fazer o contorno por fora sem escapar, garoto!',
      bossText:
        'Briefing Interlagos Kart: Hoje começa a jornada. Respeite o limite na freada e mostre sua velocidade na chuva.',
    }),
  },
  {
    id: 'story_1979_kart_mundial',
    chapterNumber: 2,
    eraId: 'kart_mundial',
    eraLabel: 'Campeonatos de Kart',
    year: '1977–1980',
    title: 'Campeonatos de Kart e Mundial',
    subtitle: 'Kart 100cc Internacional #12 · Elite Técnica Europeia',
    carId: 'senna_kart_mundial',
    categoryTier: 'kart',
    carDisplayLabel: 'Kart DAP 100cc Internacional #12 (1979)',
    trackId: 'hungaroring',
    weather: 'clear',
    eraRegulations:
      'Kartismo Internacional (1977–1980): Motores 100cc diretos de altíssima rotação, vácuo decisivo nas retas e disputas lado a lado a milímetros do asfalto.',
    historicalContext:
      'Depois de conquistar o Campeonato Paulista, Brasileiro e o Sul-Americano de 1977, Senna enfrentou os melhores especialistas do mundo em Estoril (1979) e Nivelles (1980), ficando a detalhes do título mundial que ele considerava o automobilismo em estado puro.',
    seasonSummary: {
      teamAndChassis: 'Equipe DAP · Chassi & Motor 100cc',
      wins: '3x Campeão Sul-Americano',
      poles: '2x Vice-Campeão Mundial (1979–80)',
      result: 'Domínio no Brasil e destaque no Mundial CIK',
    },
    challengesList: [
      'Circuito travado e técnico de alta pressão',
      'Largada em P5 atrás dos especialistas europeus',
      'Pilotagem pura sem aerodinâmica',
    ],
    objectiveText: 'Disputando a final internacional de Kart em P5, conquiste a vitória!',
    historicalReferenceResult: '1977–1980 · Tricampeão Sul-Americano · Vice-Campeão Mundial de Kart 1979 e 1980',
    storyTexts: {
      abertura: 'Após dominar o kartismo brasileiro e sul-americano, Ayrton encara os melhores kartistas europeus no Mundial de 100cc.',
      objetivo: 'Partir de P5 contra a elite europeia do kart e vencer a bateria final.',
      resultado: 'Tricampeão Sul-Americano e duas vezes Vice-Campeão Mundial de Kart (1979 e 1980).',
      encerramento: 'Sem asas nem eletrônica, o mundo do kart já sabia quem ditava o ritmo nas freadas.',
    },
    historicalCommentary: [
      'Velocidade pura roda com roda! O kart número 12 de Senna mergulha nas curvas técnicas enfrentando a elite mundial!',
      'Freou tarde no S, colou no vácuo e assumiu a ponta com precisão cirúrgica!',
    ],
    historicalRadioLines: [
      'Mecânico DAP: Ajuste o carburador na saída da reta e ataque o líder na freada da curva 1!',
    ],
    introScenes: [
      {
        id: 'c2_intro_1',
        cameraCue: 'low_tracking',
        speaker: 'NARRADOR HISTÓRICO',
        speakerRole: 'narrador',
        headline: '1977–1980 · A Elite do Mundial de Kart',
        dialogue:
          'Depois de varrer o Brasil e a América do Sul, Senna encara a fábrica europeia com seu pequeno kart número 12.',
        narration:
          'Entre 1977 e 1980, cada curva do Mundial foi travada a milímetros do chão e dos adversários.',
        durationSec: 5.8,
      },
      {
        id: 'c2_intro_2',
        cameraCue: 'rival_faceoff',
        slowMo: true,
        speaker: 'Ayrton Senna',
        speakerRole: 'piloto',
        headline: 'Corrida em Estado Puro',
        dialogue:
          'No kart não existe política nem desculpa: é só volante, coragem e o próximo milésimo na freada.',
        narration:
          'Largando em P5 contra os melhores kartistas do mundo: supere todos até a bandeirada.',
        durationSec: 5.4,
      },
    ],
    conclusionScenes: [
      {
        id: 'c2_outro_1',
        cameraCue: 'podium_salute',
        slowMo: true,
        speaker: 'NARRADOR HISTÓRICO',
        speakerRole: 'narrador',
        headline: 'O Mundo Já Conhecia o Nome',
        dialogue:
          'Mesmo escapando o título mundial por detalhes de regulamento, ninguém saía da pista duvidando de quem era o mais veloz.',
        narration:
          'O kart cumpriu sua missão. Em 1981, o horizonte chama Ayrton para os monopostos da Inglaterra.',
        durationSec: 5.8,
      },
    ],
    isFictionalScenario: true,
    difficulty: 'easy',
    laps: 2,
    startPosition: 5,
    targetPosition: 1,
    rivalIds: ['rival_patrese', 'rival_prost', 'rival_hill', 'rival_berger', 'rival_piquet', 'rival_alesi', 'rival_lauda'],
    trophyId: 'trophy_story_1979_kart',
    npcs: makeChapterNpcs({
      engineerText:
        'A relação de coroa e pinhão está curta para dar tração imediata na saída dos grampos. Não deixe o giro cair!',
      mechanicText:
        'Motor DAP afinado para a final mundial. Atenção à temperatura dos pneus nos setores sinuosos.',
      rivalName: 'Riccardo Patrese',
      rivalColor: '#0f766e',
      rivalHelmet: '#38bdf8',
      rivalText:
        'Aqui na Europa não vamos dar espaço na tangência interna, brasileiro!',
      bossText:
        'Briefing Kart Mundial: Mostre a velocidade dos seus títulos sul-americanos frente aos melhores kartistas do planeta.',
    }),
  },
  {
    id: 'story_1982_fford',
    chapterNumber: 3,
    eraId: 'formula_ford',
    eraLabel: 'Fórmula Ford',
    year: '1981–1982',
    title: 'Domínio na Fórmula Ford',
    subtitle: 'Van Diemen FF1600 & FF2000 #1 · Silverstone',
    carId: 'senna_ff1600',
    categoryTier: 'f4',
    carDisplayLabel: 'Van Diemen RF81/82 FF #1 (1982)',
    trackId: 'silverstone',
    weather: 'clear',
    eraRegulations:
      'Fórmula Ford 1600 / 2000 (1981–1982): Monopostos sem asas aerodinâmicas (FF1600) e com asas leves (FF2000), pneus estreitos e disputa intensa por vácuo em Silverstone.',
    historicalContext:
      'Estreando nos monopostos ingleses em 1981, Senna venceu o campeonato de Fórmula Ford 1600 e arrasou na FF2000 em 1982 com 21 vitórias em 27 corridas — construindo sua fama nas pistas rápidas da Grã-Bretanha.',
    seasonSummary: {
      teamAndChassis: 'Van Diemen / Rushen Green FF #1',
      wins: '33 vitórias somadas (1981–1982)',
      poles: '22 Pole Positions',
      result: 'Campeão Inglês e Europeu FF1600 & FF2000',
    },
    challengesList: [
      'Primeiro monoposto de base sem efeito-solo',
      'Retas velozes de Silverstone exigindo vácuo',
      'Largada em P4 rumo ao título inglês',
    ],
    objectiveText: 'Pilotando o Van Diemen FF #1 em Silverstone, largue em P4 e vença!',
    historicalReferenceResult: '1981–1982 · Campeão Britânico FF1600 e Europeu FF2000 (21 vitórias em 1982)',
    storyTexts: {
      abertura: 'Na Inglaterra fria de 1981 e 1982, Senna domina a Fórmula Ford ao volante do Van Diemen #1 diante dos olheiros britânicos.',
      objetivo: 'Largar em P4 em Silverstone, usar o vácuo nas retas e vencer a etapa inglesa.',
      resultado: 'Campeão Inglês da FF1600 e Europeu da FF2000, somando 33 vitórias em dois anos.',
      encerramento: 'Com 21 vitórias em 27 largadas em 1982, o capacete amarelo conquista respeito imediato no Reino Unido.',
    },
    historicalCommentary: [
      'Ayrton Senna com o monoposto de Fórmula Ford nas curvas de alta de Silverstone!',
      'Sem asa dianteira potente na FF, todo o equilíbrio vem do pé direito e da precisão no volante!',
    ],
    historicalRadioLines: [
      'Equipe Van Diemen: Ayrton, aproveite o vácuo na Hangar Straight e passe por fora antes da Stowe!',
    ],
    introScenes: [
      {
        id: 'c3_intro_1',
        cameraCue: 'grid_sweep',
        slowMo: true,
        speaker: 'NARRADOR HISTÓRICO',
        speakerRole: 'narrador',
        headline: '1981–1982 · Manhãs Geladas em Silverstone',
        dialogue:
          'Longe da família e do sol de São Paulo, Ayrton enfrenta a escola mais dura do automobilismo britânico.',
        narration:
          'Com o Van Diemen #1, trinta e três vitórias em dois anos calaram qualquer dúvida sobre o forasteiro.',
        durationSec: 5.8,
      },
      {
        id: 'c3_intro_2',
        cameraCue: 'paddock_talk',
        speaker: 'Engenheiro Inglês',
        speakerRole: 'engenheiro',
        headline: 'Equilíbrio Mecânico Puro',
        dialogue:
          'Não há efeito-solo para segurar o carro em Copse. Sinta a traseira na entrada e use o vácuo nas retas!',
        narration:
          'Objetivo em Silverstone: partir de P4 e conquistar a vitória diante das equipes inglesas.',
        durationSec: 5.4,
      },
    ],
    conclusionScenes: [
      {
        id: 'c3_outro_1',
        cameraCue: 'victory_lap',
        slowMo: true,
        speaker: 'NARRADOR HISTÓRICO',
        speakerRole: 'narrador',
        headline: 'A Inglaterra Se Curva',
        dialogue:
          'Com vinte e uma vitórias em vinte e sete largadas em 1982, o capacete amarelo já é temido em todo o Reino Unido.',
        narration:
          'O degrau da Fórmula Ford foi superado com autoridade — a Fórmula 3 Britânica espera em 1983.',
        durationSec: 5.8,
      },
    ],
    isFictionalScenario: true,
    difficulty: 'easy',
    laps: 2,
    startPosition: 4,
    targetPosition: 1,
    rivalIds: ['rival_hill', 'rival_patrese', 'rival_alesi', 'rival_berger', 'rival_piquet', 'rival_lauda', 'rival_prost'],
    trophyId: 'trophy_story_1982_ff',
    npcs: makeChapterNpcs({
      engineerText:
        'A Fórmula Ford não tem downforce de Fórmula 1. Controle a transferência de peso suavemente na freada da Stowe.',
      mechanicText:
        'Pressão dos pneus calibrada para Silverstone. Lembre-se de usar o vácuo na reta oposta!',
      rivalName: 'Tommy Byrne',
      rivalColor: '#15803d',
      rivalHelmet: '#ffffff',
      rivalText:
        'Os ingleses conhecem cada ondulação de Silverstone, Senna. Quero ver acompanhar nosso ritmo nas curvas de alta!',
      bossText:
        'Briefing Fórmula Ford: Vencer diante dos jornalistas e chefes de equipe britânicos garante seu contrato na F3.',
    }),
  },
  {
    id: 'story_1983_f3',
    chapterNumber: 4,
    eraId: 'formula_3',
    eraLabel: 'Fórmula 3 Britânica',
    year: '1983',
    title: 'O Fenômeno da Fórmula 3',
    subtitle: 'West Surrey Ralt RT3 #1 · O Caminho Direto à F1',
    carId: 'senna_f3',
    categoryTier: 'f3',
    carDisplayLabel: 'Ralt RT3 Toyota F3 #1 (1983)',
    trackId: 'donington',
    weather: 'fog',
    eraRegulations:
      'Fórmula 3 Britânica 1983: Motor 2.0L aspirado com restritor de ar, câmbio manual de 5 marchas, grande aderência mecânica e duelos ferrenhos contra Martin Brundle.',
    historicalContext:
      'Na temporada de 1983 pela West Surrey Racing, Senna venceu as nove primeiras corridas seguidas, fechou o ano com 12 vitórias na F3 Britânica e ainda venceu o prestigioso GP de Macau antes de assinar com a F1.',
    seasonSummary: {
      teamAndChassis: 'West Surrey Racing · Ralt RT3 Toyota',
      wins: '12 vitórias na F3 Britânica + Macau',
      poles: '15 Pole Positions na temporada',
      result: 'Campeão da F3 Britânica 1983',
    },
    challengesList: [
      'Neblina matinal britânica em Donington Park',
      'Disputa direta de título pela West Surrey Racing',
      'Passaporte imediato para testes de Fórmula 1',
    ],
    objectiveText: 'Com o Ralt RT3 F3 sob neblina em Donington, largue em P3 e conquiste o título!',
    historicalReferenceResult: '1983 · Campeão da F3 Britânica (12 vitórias) e Vencedor do GP de Macau',
    storyTexts: {
      abertura: 'Temporada de 1983 na F3 Britânica: após nove vitórias seguidas pela West Surrey, Senna decide o ano sob neblina em Donington.',
      objetivo: 'Superar Martin Brundle largando em P3 em Donington Park e confirmar o título.',
      resultado: 'Campeão da Fórmula 3 Britânica (12 vitórias) e vencedor do GP de Macau.',
      encerramento: 'Nenhuma categoria de base podia segurá-lo: os chefes de equipe da Fórmula 1 abriram suas portas.',
    },
    historicalCommentary: [
      'Ayrton Senna com o Ralt número 1 cortando a neblina das descidas de Donington! Que entrada de curva perfeita!',
      'Os olheiros da Williams, McLaren e Toleman observam boquiabertos a precisão do campeão da Fórmula 3!',
    ],
    historicalRadioLines: [
      'Dick Bennetts (West Surrey): Ayrton, os dirigentes da Fórmula 1 estão todos no muro assistindo. Feche este título com vitória!',
    ],
    introScenes: [
      {
        id: 'c4_intro_1',
        cameraCue: 'face_closeup',
        speaker: 'NARRADOR HISTÓRICO',
        speakerRole: 'narrador',
        headline: '1983 · Nove Vitórias Seguidas na F3',
        dialogue:
          'No cockpit da West Surrey Racing, Senna transformou a temporada de 1983 em um recado direto para a Fórmula 1.',
        narration:
          'Com doze triunfos na F3 Britânica e a conquista de Macau, todos os chefes da elite queriam testá-lo.',
        durationSec: 5.8,
      },
      {
        id: 'c4_intro_2',
        cameraCue: 'rival_faceoff',
        slowMo: true,
        speaker: 'Dick Bennetts',
        speakerRole: 'engenheiro',
        headline: 'Olheiros da F1 no Muro',
        dialogue:
          'A neblina esfriou Donington, mas Williams, McLaren e Toleman estão olhando cada freada sua hoje.',
        narration:
          'Largue em P3, supere o rival britânico e sele o passaporte definitivo para a Fórmula 1.',
        durationSec: 5.4,
      },
    ],
    conclusionScenes: [
      {
        id: 'c4_outro_1',
        cameraCue: 'podium_salute',
        slowMo: true,
        speaker: 'NARRADOR HISTÓRICO',
        speakerRole: 'narrador',
        headline: 'A Porta da F1 Se Abre',
        dialogue:
          'Campeão britânico de Fórmula 3 e rei de Macau: nenhuma categoria de base podia mais segurar Ayrton Senna.',
        narration:
          'Em 1984, o sonho ganha forma no modesto box da Toleman. A Fórmula 1 vai conhecê-lo em Monte Carlo.',
        durationSec: 5.8,
      },
    ],
    difficulty: 'medium',
    laps: 2,
    startPosition: 3,
    targetPosition: 1,
    rivalIds: ['rival_hill', 'rival_patrese', 'rival_berger', 'rival_alesi', 'rival_piquet', 'rival_lauda', 'rival_prost'],
    trophyId: 'trophy_story_1983',
    npcs: makeChapterNpcs({
      engineerText:
        'A F3 tem asas reguladas e ótima estabilidade em curva de média velocidade. Carregue velocidade mínima pelo miolo de Donington!',
      mechanicText:
        'Relação curta nas cinco marchas manuais e pneus aquecidos apesar da neblina inglesa.',
      rivalName: 'Martin Brundle',
      rivalColor: '#0284c7',
      rivalHelmet: '#0f172a',
      rivalText:
        'O título britânico vai ser decidido na freada da chicane final, Senna!',
      bossText:
        'Briefing F3 1983: As equipes da Fórmula 1 já estão com contratos na mesa. Vença hoje e garanta sua estreia na F1!',
    }),
  },
  {
    id: 'story_1984_monaco',
    chapterNumber: 5,
    eraId: 'f1_toleman',
    eraLabel: 'Chegada à Fórmula 1 · Toleman',
    year: '1984',
    title: 'Chegada à Fórmula 1 — Mônaco 84',
    subtitle: 'Toleman TG184 #19 · O Dia em que o Mundo Conheceu Senna',
    carId: 'senna_toleman',
    categoryTier: 'f1',
    carDisplayLabel: 'Toleman TG184 Hart Turbo #19 (1984)',
    trackId: 'monaco',
    weather: 'rain',
    eraRegulations:
      'Fórmula 1 1984: Motor 1.5L Hart 4-cilindros Turbo com forte turbo lag, câmbio manual em H, fundo plano sem efeito-solo e zero auxílios eletrônicos.',
    historicalContext:
      'Em 3 de junho de 1984, sob tempestade torrencial em Monte Carlo, o novato Ayrton Senna largou em 13º com a modesta Toleman, ultrapassou Niki Lauda e tirava segundos por volta de Alain Prost até a polêmica bandeira vermelha.',
    seasonSummary: {
      teamAndChassis: 'Toleman Motorsport · TG184 Hart Turbo',
      wins: '3 Pódios na temporada de estreia',
      poles: 'Melhor volta em Mônaco (1984)',
      result: '2º lugar histórico em Mônaco · 9º no Mundial',
    },
    challengesList: [
      'Turbo Lag acentuado na saída das curvas lentas',
      'Zero auxílios eletrônicos sob dilúvio em Monte Carlo',
      'Escalar do P6 até o Top 2 entre guard-rails estreitos',
    ],
    objectiveText: 'Largando em P6 na tempestade de Mônaco com a Toleman, chegue ao Top 2 ou vença!',
    historicalReferenceResult: 'Mônaco 1984 · 1º A. Prost · 2º A. Senna (Toleman #19 antes da bandeira vermelha)',
    storyTexts: {
      abertura: '3 de junho de 1984. Debaixo de dilúvio em Monte Carlo, o novato da modesta Toleman TG184 #19 parte para assombrar a Fórmula 1.',
      objetivo: 'Escalar de P6 entre os guard-rails de Mônaco sem auxílios até o Top 2.',
      resultado: '2º lugar lendário sob tempestade em Mônaco antes da bandeira vermelha.',
      encerramento: 'A bandeira interrompeu a caçada final a Prost, mas o mundo inteiro acabava de conhecer Ayrton Senna.',
    },
    historicalCommentary: [
      'Ayrton Senna com a humilde Toleman número 19 engolindo campeões mundiais na chuva de Monte Carlo!',
      'Olha a coragem do novato brasileiro freando dentro da Sainte Dévote! O mundo está descobrindo um gênio hoje!',
    ],
    historicalRadioLines: [
      'Box Toleman: Ayrton, você é dois segundos mais rápido por volta que o Prost! Cuidado com os guard-rails do túnel!',
    ],
    introScenes: [
      {
        id: 'c5_intro_1',
        cameraCue: 'grid_sweep',
        slowMo: true,
        speaker: 'NARRADOR HISTÓRICO',
        speakerRole: 'narrador',
        headline: '3 de Junho de 1984 · Dilúvio em Monte Carlo',
        dialogue:
          'Com um carro modesto e um temporal caindo entre os muros do principado, ninguém esperava o que o novato brasileiro faria.',
        narration:
          'A Toleman TG184 não tinha chances no seco — mas a chuva devolveu a corrida às mãos do piloto.',
        durationSec: 6.0,
      },
      {
        id: 'c5_intro_2',
        cameraCue: 'face_closeup',
        speaker: 'Engenheiro da Toleman',
        speakerRole: 'engenheiro',
        headline: 'Domando o Turbo Lag na Água',
        dialogue:
          'O turbo entra de soco na saída da Loews e não há nenhuma ajuda eletrônica. Respire fundo e ataque!',
        narration:
          'Objetivo histórico: escalar de P6 entre os guard-rails até o Top 2 diante de Alain Prost.',
        durationSec: 5.5,
      },
    ],
    conclusionScenes: [
      {
        id: 'c5_outro_1',
        cameraCue: 'victory_lap',
        slowMo: true,
        speaker: 'NARRADOR HISTÓRICO',
        speakerRole: 'narrador',
        headline: 'O Mundo Descobriu Senna',
        dialogue:
          'Só a bandeira vermelha impediu a ultrapassagem final — mas todo o paddock já sabia que nascia uma lenda em Monte Carlo.',
        narration:
          'O pódio impossível pela Toleman abre as portas da lendária Team Lotus para 1985.',
        durationSec: 6.0,
      },
    ],
    difficulty: 'medium',
    laps: 2,
    startPosition: 6,
    targetPosition: 2,
    turboLag: true,
    noDriverAids: true,
    rivalIds: ['rival_prost', 'rival_lauda', 'rival_mansell', 'rival_piquet', 'rival_patrese', 'rival_berger', 'rival_alesi'],
    trophyId: 'trophy_story_1984',
    npcs: makeChapterNpcs({
      engineerText:
        'O TG184 tem asas traseiras duplas para gerar carga em Mônaco, mas o turbo entrega potência de soco após 6.000 giros. Seja cirúrgico no acelerador!',
      mechanicText:
        'Montamos pneus de chuva azul. Cuidado com as poças na entrada do túnel e não trave a frente na Sainte Dévote.',
      rivalName: 'Alain Prost',
      rivalColor: '#dc2626',
      rivalHelmet: '#ffffff',
      rivalText:
        'A pista está perigosa demais hoje, garoto. Ninguém deveria estar acelerando nesse ritmo entre esses muros.',
      bossText:
        'Briefing Toleman 1984: Mostre que um carro pequeno nas mãos certas pode humilhar as grandes equipes em Monte Carlo!',
    }),
  },
  {
    id: 'story_1985_lotus',
    chapterNumber: 6,
    eraId: 'f1_lotus',
    eraLabel: 'Era Lotus (Preto e Ouro)',
    year: '1985–1987',
    title: 'Anos na Lotus Preto e Ouro',
    subtitle: 'Lotus 97T Renault Turbo #12 · O Rei da Chuva',
    carId: 'senna_lotus',
    categoryTier: 'f1',
    carDisplayLabel: 'Lotus 97T / 98T / 99T #12 (1985–87)',
    trackId: 'donington',
    weather: 'fog',
    eraRegulations:
      'Fórmula 1 1985–1987: Motor Renault V6 Turbo (~1000 cv em classificação) em chassi Lotus de fibra de carbono, exigindo controle perfeito de tração no pé direito.',
    historicalContext:
      'Em 21 de abril de 1985, no Estoril, Senna conquistou sua primeira pole e primeira vitória na F1 dando volta em quase todos os rivais sob tempestade. Na Lotus preta e dourada (1985–87), venceu 6 GPs e 16 poles.',
    seasonSummary: {
      teamAndChassis: 'Team Lotus · 97T / 98T / 99T',
      wins: '6 Vitórias na F1 pela Lotus',
      poles: '16 Pole Positions (1985–1987)',
      result: '3º no Mundial de Pilotos em 1987',
    },
    challengesList: [
      'Potência explosiva do V6 Renault Turbo',
      'Asfalto frio e neblina espessa',
      'Zero auxílios eletrônicos de tração',
    ],
    objectiveText: 'Com a Lotus 97T sob pista úmida e neblina, largue em P3 e conquiste sua 1ª vitória!',
    historicalReferenceResult: 'Estoril 1985 · 1ª Pole e 1ª Vitória na F1 · 6 vitórias na era Lotus (1985–87)',
    storyTexts: {
      abertura: 'Vestindo o clássico preto e dourado da Lotus 97T #12, Ayrton encara pista escorregadia e turbo explosivo atrás da primeira vitória.',
      objetivo: 'Largar em P3 com a Lotus #12 sob pista úmida e conquistar a 1ª vitória na F1.',
      resultado: 'Primeira pole e primeira vitória na F1 sob chuva (1985), somando 6 triunfos pela Lotus.',
      encerramento: 'Com o braço erguido dentro da Lotus preta e dourada, o Rei da Chuva tomava seu lugar na elite.',
    },
    historicalCommentary: [
      'A Lotus preta e dourada número 12 desliza com perfeição sobre o asfalto úmido! É o nascimento do Rei da Chuva!',
      'Senna abre vantagem espetacular rumo à sua primeira vitória na Fórmula 1!',
    ],
    historicalRadioLines: [
      'Peter Warr (Lotus): Ritmo fenomenal, Ayrton! Os outros carros estão aquaplanando atrás de você!',
    ],
    introScenes: [
      {
        id: 'c6_intro_1',
        cameraCue: 'hero_close',
        speaker: 'NARRADOR HISTÓRICO',
        speakerRole: 'narrador',
        headline: '1985–1987 · Preto e Dourado na Tempestade',
        dialogue:
          'Na lendária Lotus 97T, Ayrton transformou voltas de classificação em poesia pura — faltava erguer o primeiro troféu de vencedor.',
        narration:
          'Sob neblina densa e motor V6 Renault de mil cavalos, a primeira vitória na F1 está a uma largada de distância.',
        durationSec: 5.8,
      },
      {
        id: 'c6_intro_2',
        cameraCue: 'face_closeup',
        speaker: 'Ayrton Senna',
        speakerRole: 'piloto',
        headline: 'O Rei da Chuva',
        dialogue:
          'Quando o carro flutua na água, você precisa dirigir com a alma um segundo à frente do próprio volante.',
        narration:
          'Largando em P3 com a Lotus #12: controle o V6 turbo e conquiste a primeira vitória na Fórmula 1.',
        durationSec: 5.4,
      },
    ],
    conclusionScenes: [
      {
        id: 'c6_outro_1',
        cameraCue: 'podium_salute',
        slowMo: true,
        speaker: 'NARRADOR HISTÓRICO',
        speakerRole: 'narrador',
        headline: 'Braço Erguido Pela Primeira Vez',
        dialogue:
          'Desatando o cinto sob a bandeirada, Senna vibra dentro da Lotus preta e dourada: o Brasil volta ao topo da Fórmula 1.',
        narration:
          'Seis vitórias e dezesseis poles pela Lotus preparam o grande salto de 1988: vestir as cores da McLaren Honda.',
        durationSec: 6.0,
      },
    ],
    difficulty: 'medium',
    laps: 3,
    startPosition: 3,
    targetPosition: 1,
    turboLag: true,
    noDriverAids: true,
    rivalIds: ['rival_prost', 'rival_mansell', 'rival_piquet', 'rival_lauda', 'rival_patrese', 'rival_berger', 'rival_alesi'],
    trophyId: 'trophy_story_1985',
    npcs: makeChapterNpcs({
      engineerText:
        'A Lotus 97T responde com torque violento do V6 Renault nas saídas lentas. Aqueça bem os pneus antes de cravar o pé na saída das curvas.',
      mechanicText:
        'Fique atento ao consumo e desgaste. Se forçar demais sob chuva ou neblina, nossos boxes estão prontos para uma parada limpa.',
      rivalName: 'Nelson Piquet',
      rivalColor: '#ca8a04',
      rivalHelmet: '#f8fafc',
      rivalText:
        'Esse motor turbo tem coice de mula, Ayrton. Quero ver quem domina melhor o traçado escorregadio!',
      bossText:
        'Briefing Team Lotus: A pole já é nossa. Agora transforme velocidade de classificação na primeira vitória da sua carreira na F1!',
    }),
  },
  {
    id: 'story_1988_suzuka',
    chapterNumber: 7,
    eraId: 'f1_mclaren',
    eraLabel: 'Era McLaren · 1º Título Mundial',
    year: '1988',
    title: 'McLaren MP4/4 & 1º Título Mundial',
    subtitle: 'McLaren MP4/4 Honda #12 · A Recuperação Épica em Suzuka',
    carId: 'senna_mp4',
    categoryTier: 'f1',
    carDisplayLabel: 'McLaren MP4/4 Honda Turbo #12 (1988)',
    trackId: 'suzuka',
    weather: 'sunset',
    eraRegulations:
      'Regulamento 1988: Pressão do turbo limitada a 2.5 bar e combustível restrito a 150 litros. A McLaren MP4/4 venceu 15 das 16 corridas do ano.',
    historicalContext:
      'Em 30 de outubro de 1988, no GP do Japão em Suzuka, o motor de Senna quase morreu na largada caindo para 14º. Em uma recuperação sobrenatural, escalou todo o pelotão e superou Alain Prost para sagrar-se Campeão Mundial.',
    seasonSummary: {
      teamAndChassis: 'Honda Marlboro McLaren · MP4/4',
      wins: '8 Vitórias em 1988',
      poles: '13 Pole Positions (Recorde)',
      result: 'Campeão Mundial de F1 1988',
    },
    challengesList: [
      'Largada de recuperação em P6 no entardecer japonês',
      'Eficiência aerodinâmica máxima nos Esses de Suzuka',
      'Ultrapassar Alain Prost pelo 1º título mundial',
    ],
    objectiveText: 'Largando em P6 no entardecer de Suzuka, escalone o pelotão e conquiste o 1º Título!',
    historicalReferenceResult: 'Suzuka 1988 · 1º A. Senna (Campeão Mundial 1988) · 2º A. Prost · 15 vitórias da MP4/4',
    storyTexts: {
      abertura: '30 de outubro de 1988, entardecer em Suzuka. Na lendária McLaren MP4/4 #12, Senna precisa escalar o pelotão para superar Alain Prost.',
      objetivo: 'Sair de P6 nos Esses de Suzuka, ultrapassar Prost e garantir o 1º Título Mundial.',
      resultado: 'Vitória épica de recuperação no Japão e 1º Campeonato Mundial de Fórmula 1.',
      encerramento: 'Aos 28 anos, com 8 vitórias e 13 poles no ano, Ayrton Senna do Brasil conquista seu primeiro título mundial.',
    },
    historicalCommentary: [
      'Que recuperação inacreditável da McLaren número 12! Senna deixou todo o pelotão para trás nos Esses de Suzuka!',
      'Lá vai ele passando Alain Prost na reta principal! É o primeiro título mundial desenhado no braço!',
    ],
    historicalRadioLines: [
      'Engenheiro Honda: Pressão em 2.5 bar estável. Você está meio segundo por volta mais rápido que o Prost!',
    ],
    introScenes: [
      {
        id: 'c7_intro_1',
        cameraCue: 'grid_sweep',
        slowMo: true,
        speaker: 'NARRADOR HISTÓRICO',
        speakerRole: 'narrador',
        headline: '30 de Outubro de 1988 · O Entardecer de Suzuka',
        dialogue:
          'O motor falhou na largada e o sonho parecia escapar — mas bastou a MP4/4 ganhar embalo para começar a escalada mais épica da década.',
        narration:
          'Com o carro mais perfeito da história ao lado de Alain Prost, o título mundial decide-se hoje no Japão.',
        durationSec: 5.8,
      },
      {
        id: 'c7_intro_2',
        cameraCue: 'rival_faceoff',
        slowMo: true,
        speaker: 'Alain Prost',
        speakerRole: 'rival',
        headline: 'Mesmo Carro, Mesma Garagem',
        dialogue:
          'Aqui em Suzuka não há segredo entre nós: quem for mais rápido na Triangle Chicane leva a coroa mundial!',
        narration:
          'Largue em P6 na luz dourada do Japão, ultrapasse o pelotão e conquiste o 1º Campeonato Mundial.',
        durationSec: 5.4,
      },
    ],
    conclusionScenes: [
      {
        id: 'c7_outro_1',
        cameraCue: 'victory_lap',
        slowMo: true,
        speaker: 'Ayrton Senna',
        speakerRole: 'piloto',
        headline: 'Eu Vi Deus naquela Volta',
        dialogue:
          'No silêncio do capacete após cruzar a linha em Suzuka, toda uma vida de sacrifícios valeu cada segundo.',
        narration:
          'Aos 28 anos, Ayrton Senna do Brasil é Campeão Mundial de Fórmula 1 pela primeira vez.',
        durationSec: 5.8,
      },
      {
        id: 'c7_outro_2',
        cameraCue: 'podium_salute',
        speaker: 'NARRADOR HISTÓRICO',
        speakerRole: 'narrador',
        headline: 'O Trono Tem Novo Dono',
        dialogue:
          'Oito vitórias e treze poles na temporada mágica de 1988 — e o início de uma guerra aberta na garagem para 1989.',
        narration:
          'Em 1989, o carro carrega o número 1, mas a paz dentro da McLaren acabou.',
        durationSec: 5.4,
      },
    ],
    difficulty: 'medium',
    laps: 3,
    startPosition: 6,
    targetPosition: 1,
    turboLag: true,
    rivalIds: ['rival_prost', 'rival_berger', 'rival_mansell', 'rival_piquet', 'rival_patrese', 'rival_alesi', 'rival_hill'],
    trophyId: 'trophy_story_1988',
    npcs: makeChapterNpcs({
      engineerText:
        'A MP4/4 tem equilíbrio fenomenal nos Esses de alta velocidade e na curva 130R. Aproveite a frente firme para atacar!',
      mechanicText:
        'Limite de 150L de combustível exige dosagem suave nas marchas altas. Use o vácuo antes da chicane!',
      rivalName: 'Alain Prost',
      rivalColor: '#dc2626',
      rivalHelmet: '#ffffff',
      rivalText:
        'Você precisará passar por todo o grid se quiser tirar esse título das minhas mãos, Ayrton.',
      bossText:
        'Briefing Suzuka 1988: Vença diante dos engenheiros japoneses da Honda e erga o primeiro título mundial da carreira!',
    }),
  },
  {
    id: 'story_1989_prost',
    chapterNumber: 8,
    eraId: 'f1_mclaren',
    eraLabel: 'Era McLaren · Rivalidade Máxima',
    year: '1989',
    title: 'Rivalidade com Alain Prost',
    subtitle: 'McLaren MP4/5 Honda V10 #1 · Duelo Roda a Roda em Suzuka',
    carId: 'senna_mp4_5',
    categoryTier: 'f1',
    carDisplayLabel: 'McLaren MP4/5 Honda V10 #1 (1989)',
    carNumberOverride: '1',
    trackId: 'suzuka',
    weather: 'clear',
    eraRegulations:
      'Regulamento 1989: Motores turbo proibidos pela FIA! Estreia do novo Honda V10 3.5L aspirado de resposta imediata ao toque no acelerador.',
    historicalContext:
      'Com o nº 1 no bico da McLaren em 1989, o clima com Prost atingiu tensão máxima. Em Suzuka, Senna mergulhou por dentro na chicane final para tomar a ponta — cruzou a chegada em primeiro no episódio mais debatido da história.',
    seasonSummary: {
      teamAndChassis: 'McLaren Honda · MP4/5 V10',
      wins: '6 Vitórias em 1989',
      poles: '13 Pole Positions',
      result: 'Vice-Campeão Mundial em disputa polêmica',
    },
    challengesList: [
      'Novo Honda V10 aspirado de resposta instantânea',
      'Largada em P2 lado a lado com Alain Prost',
      'Freada cirúrgica na Triangle Chicane',
    ],
    objectiveText: 'Sem turbo lag e com Honda V10 #1, vença o duelo direto contra Prost em Suzuka!',
    historicalReferenceResult: 'Suzuka 1989 · Senna cruzou em 1º após duelo épico na chicane · Vice-Campeão Mundial',
    storyTexts: {
      abertura: 'Em 1989, com motores aspirados Honda V10 e o número 1 no bico da MP4/5, a guerra interna com Prost atinge o limite em Suzuka.',
      objetivo: 'Largando em P2 na primeira fila, derrotar Alain Prost no duelo roda a roda.',
      resultado: 'Cruzou em 1º após mergulho histórico na chicane; vice-campeão após desclassificação.',
      encerramento: 'Ferido fora da pista, nunca vencido nela — 1989 acendeu a chama da reconquista em 1990.',
    },
    historicalCommentary: [
      'Senna e Prost roda com roda! A maior rivalidade da história da Fórmula 1 pegando fogo em Suzuka!',
      'Mergulho impressionante por dentro na chicane! Ninguém recua um milímetro pelo número 1!',
    ],
    historicalRadioLines: [
      'Box McLaren: Prost fechando a linha interna na chicane! Prepare o bote na freada ou por fora na curva 1!',
    ],
    introScenes: [
      {
        id: 'c8_intro_1',
        cameraCue: 'rival_faceoff',
        slowMo: true,
        speaker: 'NARRADOR HISTÓRICO',
        speakerRole: 'narrador',
        headline: '1989 · Tensão Máxima em Suzuka',
        dialogue:
          'Dois gigantes dividindo o mesmo teto e o mesmo orgulho. Quando os olhos se cruzam no grid, só a vitória mantém o número 1 vivo.',
        narration:
          'Com o novo Honda V10 aspirado, a resposta ao acelerador é instantânea — e a rivalidade com Prost não aceita meio-termo.',
        durationSec: 5.8,
      },
      {
        id: 'c8_intro_2',
        cameraCue: 'face_closeup',
        speaker: 'Engenheiro Honda V10',
        speakerRole: 'engenheiro',
        headline: 'Sem Espaço para Hesitação',
        dialogue:
          'O V10 entrega potência no milissegundo em que você toca o pedal. Ataque Prost na chicane sem recuar!',
        narration:
          'Objetivo: vencer o duelo direto roda a roda em Suzuka partindo da primeira fila.',
        durationSec: 5.3,
      },
    ],
    conclusionScenes: [
      {
        id: 'c8_outro_1',
        cameraCue: 'victory_lap',
        slowMo: true,
        speaker: 'NARRADOR HISTÓRICO',
        speakerRole: 'narrador',
        headline: 'Ferido, Jamais Vencido',
        dialogue:
          'Mesmo quando os bastidores tiraram o troféu de 1989, o asfalto testemunhou quem cruzou a linha primeiro na pista.',
        narration:
          'A dor da injustiça virou combustível puro. Em 1990, Senna volta à pista com o número 27 para reconquistar o trono.',
        durationSec: 5.8,
      },
    ],
    difficulty: 'hard',
    laps: 3,
    startPosition: 2,
    targetPosition: 1,
    rivalIds: ['rival_prost', 'rival_mansell', 'rival_berger', 'rival_patrese', 'rival_piquet', 'rival_alesi', 'rival_lauda'],
    trophyId: 'trophy_story_1989',
    npcs: makeChapterNpcs({
      engineerText:
        'Com o V10 3.5L aspirado a resposta é instantânea. Controle o balanço nas zebras altas da chicane para não perder tração.',
      mechanicText:
        'Compostos macios instalados para o duelo direto desde a volta 1.',
      rivalName: 'Alain Prost',
      rivalColor: '#dc2626',
      rivalHelmet: '#ffffff',
      rivalText:
        'Desta vez não vou deixar espaço por dentro na chicane, Ayrton. Veremos quem cede primeiro.',
      bossText:
        'Briefing McLaren 1989: Vença de forma limpa e contundente diante do público de Suzuka!',
    }),
  },
  {
    id: 'story_1990_title2',
    chapterNumber: 9,
    eraId: 'f1_mundiais',
    eraLabel: 'Conquistas Mundiais · Bicampeão',
    year: '1990',
    title: 'O Bicampeonato Mundial',
    subtitle: 'McLaren MP4/5B Honda #27 · A Reconquista do Trono',
    carId: 'senna_mp4_5b',
    categoryTier: 'f1',
    carDisplayLabel: 'McLaren MP4/5B Honda V10 #27 (1990)',
    carNumberOverride: '27',
    trackId: 'monza',
    weather: 'clear',
    eraRegulations:
      'Regulamento 1990: Honda V10 RA100E girando acima de 13.500 RPM, freios de carbono de alta temperatura e velocidade acima de 330 km/h em Monza.',
    historicalContext:
      'Em 1990, carregando o mítico número 27, Senna respondeu dentro da pista à saída de Prost para a Ferrari. Venceu 6 corridas — incluindo um triunfo esmagador em Monza — e confirmou seu segundo título mundial.',
    seasonSummary: {
      teamAndChassis: 'McLaren Honda · MP4/5B #27',
      wins: '6 Vitórias em 1990',
      poles: '10 Pole Positions',
      result: 'Bicampeão Mundial de F1 1990',
    },
    challengesList: [
      'Templo da Velocidade em Monza acima de 330 km/h',
      'Freadas pesadas nas Variantes contra as Ferrari',
      'Selo do Bicampeonato Mundial',
    ],
    objectiveText: 'Com a MP4/5B #27 no Templo de Monza, conquiste a vitória para selar o Bicampeonato!',
    historicalReferenceResult: '1990 · Bicampeão Mundial (6 vitórias, 10 poles) · Vitória dominante em Monza',
    storyTexts: {
      abertura: 'Com o mítico #27 na McLaren MP4/5B e Prost agora na Ferrari, Senna enfrenta a casa italiana a mais de 330 km/h em Monza.',
      objetivo: 'Conter as Ferrari nas retas de Monza partindo de P2 e vencer para selar o Bi.',
      resultado: 'Vitória dominante em Monza e Bicampeonato Mundial (6 vitórias, 10 poles em 1990).',
      encerramento: 'No Templo da Velocidade, a resposta veio no cronômetro: Ayrton Senna é bicampeão do mundo.',
    },
    historicalCommentary: [
      'O motor Honda V10 urrando a mais de 330 por hora pelas retas de Monza! Senna no comando absoluto!',
      'Ninguém segura o carro 27 na freada da Parabolica! É o Brasil rumo ao bicampeonato mundial!',
    ],
    historicalRadioLines: [
      'Engenheiro Honda: Temperatura de óleo e freios perfeita. Ataque na freada das chicanes de Monza!',
    ],
    introScenes: [
      {
        id: 'c9_intro_1',
        cameraCue: 'low_tracking',
        speaker: 'NARRADOR HISTÓRICO',
        speakerRole: 'narrador',
        headline: '1990 · O Número 27 no Templo da Velocidade',
        dialogue:
          'Agora com Prost na Ferrari diante da Itália inteira, Ayrton responde a 330 km/h com o carro mais rápido da McLaren.',
        narration:
          'Monza exige sangue frio nas chicanes e coragem absoluta na Parabólica.',
        durationSec: 5.8,
      },
      {
        id: 'c9_intro_2',
        cameraCue: 'paddock_talk',
        speaker: 'Engenheiro de Monza',
        speakerRole: 'engenheiro',
        headline: 'Asas Finas, Freios no Limite',
        dialogue:
          'Tiramos todo o arrasto para cortar as retas. Confie nos discos de carbono na placa de cem metros!',
        narration:
          'Objetivo em Monza: derrotar as Ferrari em casa e confirmar o Bicampeonato Mundial.',
        durationSec: 5.3,
      },
    ],
    conclusionScenes: [
      {
        id: 'c9_outro_1',
        cameraCue: 'podium_salute',
        slowMo: true,
        speaker: 'NARRADOR HISTÓRICO',
        speakerRole: 'narrador',
        headline: 'Bicampeão Mundial!',
        dialogue:
          'Em 1990, a resposta veio onde Ayrton sempre preferiu falar: no cronômetro e no topo do pódio.',
        narration:
          'Dois títulos mundiais no bolso — agora falta apenas realizar o maior sonho da arquibancada brasileira: vencer em Interlagos.',
        durationSec: 5.8,
      },
    ],
    difficulty: 'hard',
    laps: 3,
    startPosition: 2,
    targetPosition: 1,
    rivalIds: ['rival_prost', 'rival_mansell', 'rival_berger', 'rival_piquet', 'rival_patrese', 'rival_alesi', 'rival_hill'],
    trophyId: 'trophy_story_1990',
    npcs: makeChapterNpcs({
      engineerText:
        'Monza exige asas magras para cortar o vento na reta principal. Não perca o ponto de freada após a placa de 100 metros!',
      mechanicText:
        'Freios de carbono aquecidos para suportar as desacelerações de 330 a 75 km/h na Variante.',
      rivalName: 'Nigel Mansell',
      rivalColor: '#1e40af',
      rivalHelmet: '#dc2626',
      rivalText:
        'As Ferrari estão rápidas demais nas retas diante dos italianos, Senna. Veremos quem freia mais fundo!',
      bossText:
        'Briefing Monza 1990: Vencer na casa dos rivais pavimenta o caminho direto ao seu segundo título mundial.',
    }),
  },
  {
    id: 'story_1991_interlagos',
    chapterNumber: 10,
    eraId: 'f1_mundiais',
    eraLabel: 'Conquistas Mundiais · Tricampeão',
    year: '1991',
    title: 'O Tri e o Milagre de Interlagos',
    subtitle: 'McLaren MP4/6 V12 #1 · Vitória Só com a 6ª Marcha',
    carId: 'senna_mp4_6',
    categoryTier: 'f1',
    carDisplayLabel: 'McLaren MP4/6 Honda V12 #1 (1991)',
    carNumberOverride: '1',
    trackId: 'interlagos',
    weather: 'clear',
    eraRegulations:
      'Regulamento 1991: Novo motor 3.5L Honda V12 acima de 13.800 RPM. Falha crítica no câmbio trava o carro apenas em 6ª marcha nas voltas finais.',
    historicalContext:
      'Em 24 de março de 1991, diante de um Autódromo de Interlagos em êxtase, o câmbio da MP4/6 perdeu todas as marchas baixas restando voltas para o fim. Sob cãibras e exaustão extrema, Senna segurou Riccardo Patrese e venceu em casa antes de confirmar o Tricampeonato.',
    seasonSummary: {
      teamAndChassis: 'McLaren Honda V12 · MP4/6 #1',
      wins: '7 Vitórias em 1991 (Incl. Brasil)',
      poles: '8 Pole Positions',
      result: 'Tricampeão Mundial de F1 1991',
    },
    challengesList: [
      'Câmbio travado em 6ª marcha (aceleração reduzida em baixa)',
      'Defender P1 contra Williams-Renault mais rápida na subida',
      'Conquistar a primeira vitória no Brasil rumo ao Tri',
    ],
    objectiveText: 'Com câmbio preso na 6ª marcha, defenda a liderança e vença em Interlagos!',
    historicalReferenceResult: 'Brasil 1991 · 1º A. Senna só em 6ª marcha · Tricampeão Mundial de F1',
    storyTexts: {
      abertura: '24 de março de 1991, Interlagos lotado. Com a MP4/6 V12 #1 perdendo as marchas baixas no fim, só resta vencer na raça diante do Brasil.',
      objetivo: 'Segurar a Williams de Riccardo Patrese em 6ª marcha até a bandeirada em casa.',
      resultado: 'Primeira vitória no Brasil só em 6ª marcha e Tricampeonato Mundial de 1991.',
      encerramento: 'Exausto e sob espasmos no pódio, Ayrton ergueu a bandeira e entregou ao país seu domingo mais emocionante.',
    },
    historicalCommentary: [
      'O câmbio quebrou! Ayrton Senna está guiando a McLaren em Interlagos apenas com a sexta marcha!',
      'A torcida brasileira levanta a arquibancada inteira! Ele vai cruzar a linha de chegada pelo Brasil!',
    ],
    historicalRadioLines: [
      'Engenheiro McLaren: Perdemos as marchas baixas, Ayrton! Só temos a sexta! Carregue velocidade mínima no miolo!',
    ],
    introScenes: [
      {
        id: 'c10_intro_1',
        cameraCue: 'face_closeup',
        speaker: 'NARRADOR HISTÓRICO',
        speakerRole: 'narrador',
        headline: '24 de Março de 1991 · O Domingo do Brasil',
        dialogue:
          'Bicampeão no mundo inteiro, ainda faltava ouvir o Hino Nacional do alto do pódio diante de São Paulo.',
        narration:
          'Mas nas voltas decisivas de Interlagos, a MP4/6 V12 cobra um preço sobre-humano do corpo e da caixa de câmbio.',
        durationSec: 5.8,
      },
      {
        id: 'c10_intro_2',
        cameraCue: 'paddock_talk',
        speaker: 'Engenheiro McLaren',
        speakerRole: 'engenheiro',
        headline: 'Preso na Sexta Marcha',
        dialogue:
          'Perdemos todas as marchas baixas — você só tem a sexta! Não deixe o embalo morrer na Junção!',
        narration:
          'Objetivo: segurar a Williams de Riccardo Patrese até a bandeirada e vencer pela primeira vez em casa.',
        durationSec: 5.4,
      },
    ],
    conclusionScenes: [
      {
        id: 'c10_outro_1',
        cameraCue: 'victory_lap',
        slowMo: true,
        speaker: 'Ayrton Senna',
        speakerRole: 'piloto',
        headline: 'O Grito Preso na Garganta',
        dialogue:
          'Quando cruzei a linha só em sexta marcha, os espasmos travaram meu braço — mas o coração explodiu junto com o Brasil inteiro!',
        narration:
          'Sem forças até para levantar o troféu sozinho, Senna entrega ao país sua vitória mais comovente.',
        durationSec: 6.0,
      },
      {
        id: 'c10_outro_2',
        cameraCue: 'podium_salute',
        speaker: 'NARRADOR HISTÓRICO',
        speakerRole: 'narrador',
        headline: 'Tricampeão do Mundo',
        dialogue:
          'Sete vitórias em 1991 consagram Ayrton Senna o mais jovem tricampeão mundial da Fórmula 1.',
        narration:
          'O Brasil celebra o Tri — e novos gigantes tecnológicos começam a desafiar a McLaren.',
        durationSec: 5.4,
      },
    ],
    difficulty: 'hard',
    laps: 3,
    startPosition: 1,
    targetPosition: 1,
    gearPenalty: true,
    rivalIds: ['rival_patrese', 'rival_berger', 'rival_prost', 'rival_mansell', 'rival_piquet', 'rival_alesi', 'rival_hill'],
    trophyId: 'trophy_story_1991',
    npcs: makeChapterNpcs({
      engineerText:
        'Atenção crítica: os garfos do câmbio vão limitar o carro à 6ª marcha! Carregue velocidade máxima no Bico de Pato e na Junção para não perder o vácuo na Subida dos Boxes.',
      mechanicText:
        'O autódromo inteiro está pulsando! Seja limpo nas freadas para não matar a inércia do carro.',
      rivalName: 'Riccardo Patrese',
      rivalColor: '#0f766e',
      rivalHelmet: '#38bdf8',
      rivalText:
        'Minha Williams está voando na Subida dos Boxes, Ayrton. Se sua caixa de câmbio falhar, eu passo antes da bandeirada!',
      bossText:
        'Briefing Interlagos 1991: O Brasil esperou oito anos por este domingo. Leve o #1 até a linha de chegada!',
    }),
  },
  {
    id: 'story_1993_donington',
    chapterNumber: 11,
    eraId: 'f1_ultimas',
    eraLabel: 'Últimas Temporadas · McLaren MP4/8',
    year: '1992–1993',
    title: 'Temporadas de 1992 e 1993',
    subtitle: 'McLaren MP4/8 Ford #8 · A Volta dos Deuses em Donington',
    carId: 'senna_mp4_8',
    categoryTier: 'f1',
    carDisplayLabel: 'McLaren MP4/8 Ford V8 #8 (1993)',
    carNumberOverride: '8',
    trackId: 'donington',
    weather: 'rain',
    eraRegulations:
      'Regulamento 1992–1993: Williams domina com suspensão ativa e eletrônica avançada. A estreita McLaren MP4/8 Ford V8 compensa menos potência com genialidade nas pistas mistas.',
    historicalContext:
      'Depois de um 1992 difícil, em 11 de abril de 1993 sob dilúvio em Donington Park, Senna caiu para 5º na largada e ultrapassou Schumacher, Wendlinger, Damon Hill e Alain Prost antes do fim da 1ª volta — a maior volta da história da F1.',
    seasonSummary: {
      teamAndChassis: 'McLaren International · MP4/8 Ford #8',
      wins: '5 Vitórias em 1993 (Incl. Interlagos & Mônaco)',
      poles: 'Recorde de 6 vitórias em Mônaco',
      result: 'Vice-Campeão em 1993 com carro inferior',
    },
    challengesList: [
      'Largada em P5 sob chuva britânica contra Williams eletrônicas',
      'Atacar imediatamente na 1ª volta nas descidas de Craner',
      'Superar desvantagem de motor nas poças',
    ],
    objectiveText: 'Largando em P5 sob temporal em Donington contra as Williams, vença a corrida!',
    historicalReferenceResult: 'Donington 1993 · 1º A. Senna (MP4/8) · 4 ultrapassagens na 1ª volta sob chuva',
    storyTexts: {
      abertura: '11 de abril de 1993, Donington Park sob temporal. Em desvantagem contra as Williams eletrônicas, a MP4/8 #8 aposta no instinto puro.',
      objetivo: 'Largar em P5 na chuva inglesa, atacar logo na 1ª volta e conquistar a vitória.',
      resultado: 'Vitória histórica em Donington com 4 ultrapassagens na 1ª volta; 5 vitórias em 1993.',
      encerramento: 'A chamada "Volta dos Deuses" coroou com alma gigante o ciclo vencedor de Senna na McLaren.',
    },
    historicalCommentary: [
      'Ayrton mergulha por fora nas Craner Curves! Passou Schumacher, passou Hill e engole Prost na primeira volta!',
      'É a volta dos deuses! Uma aula eterna de pilotagem na chuva inglesa!',
    ],
    historicalRadioLines: [
      'Box McLaren: Pista encharcada! Você está virando segundos mais rápido que as Williams com suspensão ativa!',
    ],
    introScenes: [
      {
        id: 'c11_intro_1',
        cameraCue: 'low_tracking',
        slowMo: true,
        speaker: 'NARRADOR HISTÓRICO',
        speakerRole: 'narrador',
        headline: '11 de Abril de 1993 · A Volta dos Deuses',
        dialogue:
          'Sem a potência dos rivais e contra computadores na suspensão, Senna só precisou de uma primeira volta perfeita sob a chuva inglesa.',
        narration:
          'Donington Park, P5 no grid: quatro ultrapassagens históricas separam a MP4/8 #8 da liderança.',
        durationSec: 5.8,
      },
      {
        id: 'c11_intro_2',
        cameraCue: 'rival_faceoff',
        slowMo: true,
        speaker: 'Damon Hill',
        speakerRole: 'rival',
        headline: 'Eletrônica vs. Instinto',
        dialogue:
          'Nossas Williams dominam o campeonato. Na descida molhada de Craner ninguém acompanha a suspensão ativa!',
        narration:
          'Quando a chuva cai e a viseira baixa, instinto supera qualquer computador.',
        durationSec: 5.3,
      },
    ],
    conclusionScenes: [
      {
        id: 'c11_outro_1',
        cameraCue: 'victory_lap',
        slowMo: true,
        speaker: 'NARRADOR HISTÓRICO',
        speakerRole: 'narrador',
        headline: 'Obras-Primas da Última McLaren',
        dialogue:
          'Cinco vitórias heroicas em 1993 e o recorde de seis triunfos em Mônaco encerram com alma gigante o ciclo na McLaren.',
        narration:
          'Para buscar o tetracampeonato em 1994, Ayrton assume um novo desafio na equipe Williams.',
        durationSec: 5.8,
      },
    ],
    difficulty: 'hard',
    laps: 3,
    startPosition: 5,
    targetPosition: 1,
    rivalIds: ['rival_prost', 'rival_hill', 'rival_schumacher', 'rival_berger', 'rival_alesi', 'rival_mansell', 'rival_patrese'],
    trophyId: 'trophy_story_1993',
    npcs: makeChapterNpcs({
      engineerText:
        'Prost e Hill têm suspensão ativa, mas na chuva quem sente a aderência da pista antes do carro aquaplanar decide a corrida.',
      mechanicText:
        'Pista enxarcada com poças fora da linha. Use os compostos de Chuva e monitore se a pista secar.',
      rivalName: 'Damon Hill',
      rivalColor: '#0284c7',
      rivalHelmet: '#0f172a',
      rivalText:
        'Nosso FW15C eletrônico domina o campeonato, Senna. Duvido alguém frear por fora na descida de Craner hoje!',
      bossText:
        'Briefing Donington 1993: Ataque tudo desde os primeiros metros para mostrar ao mundo do que essa MP4/8 é capaz!',
    }),
  },
  {
    id: 'story_1994_legado',
    chapterNumber: 12,
    eraId: 'f1_ultimas',
    eraLabel: 'Últimas Temporadas · O Legado Eterno',
    year: '1994',
    title: 'Williams FW16 & O Legado Eterno',
    subtitle: 'Williams FW16 Renault #2 · Sem Auxílios Eletrônicos · Homenagem Final',
    carId: 'senna_williams',
    categoryTier: 'f1',
    carDisplayLabel: 'Williams FW16 Renault V10 #2 (1994)',
    trackId: 'imola',
    weather: 'clear',
    eraRegulations:
      'Regulamento 1994: Suspensão ativa, ABS e controle de tração banidos pela FIA. O Williams FW16 de cockpit rebaixado exigia coragem e precisão extrema em alta velocidade.',
    historicalContext:
      'Em 1994 Senna juntou-se à Williams e conquistou três poles consecutivas em três corridas (Interlagos, Aida e Ímola). Em 1º de maio de 1994, partiu liderando o GP de San Marino — transformando para sempre a segurança da F1 e deixando um legado vivo no Brasil e no mundo.',
    seasonSummary: {
      teamAndChassis: 'Rothmans Williams Renault · FW16 #2',
      wins: '41 Vitórias na Carreira · 3 Títulos Mundiais',
      poles: '65 Pole Positions (3 em 1994)',
      result: 'Legado Eterno · Tricampeão Mundial (1960–1994)',
    },
    challengesList: [
      'Regulamento 1994 sem nenhum auxílio eletrônico',
      'Conduzir o FW16 #2 no limite técnico de Ímola',
      'Homenagem final aos 12 capítulos da jornada',
    ],
    objectiveText: 'Homenagem Histórica: Domine o Williams FW16 sem auxílios em Ímola e honre o legado!',
    historicalReferenceResult: '1960–1994 · Tricampeão Mundial (1988, 1990, 1991) · 41 Vitórias · 65 Poles · Para Sempre',
    storyTexts: {
      abertura: '1994, Williams FW16 #2. Sem suspensão ativa nem controle de tração, Ayrton crava três poles seguidas antes do capítulo em Ímola.',
      objetivo: 'Conduzir o Williams FW16 sem auxílios eletrônicos no limite técnico de Ímola.',
      resultado: '41 vitórias, 65 pole positions, Tricampeão Mundial e legado eterno (1960–1994).',
      encerramento: 'Sua coragem transformou para sempre a segurança da F1 e permanece viva em cada volta.',
    },
    historicalCommentary: [
      'Ayrton Senna com o Williams FW16 número 2, buscando cada milésimo no limite absoluto da física.',
      'Uma homenagem eterna ao maior ídolo do automobilismo brasileiro. Ayrton Senna do Brasil, para sempre em nossos corações.',
    ],
    historicalRadioLines: [
      'Engenheiro Williams: Carro sem controle de tração e sem suspensão ativa, Ayrton. Precisão máxima em Tamburello e Acque Minerali.',
    ],
    introScenes: [
      {
        id: 'c12_intro_1',
        cameraCue: 'face_closeup',
        slowMo: true,
        speaker: 'NARRADOR HISTÓRICO',
        speakerRole: 'narrador',
        headline: '1994 · O Capítulo da Imortalidade',
        dialogue:
          'Com os carros de 1994 despidos de toda eletrônica, Ayrton extraiu três poles consecutivas na coragem pura do Williams #2.',
        narration:
          'Ímola reúne a última homenagem a uma vida dedicada à perfeição, à coragem e ao amor pelo Brasil.',
        durationSec: 6.0,
      },
      {
        id: 'c12_intro_2',
        cameraCue: 'paddock_talk',
        speaker: 'Diretor da Campanha',
        speakerRole: 'engenheiro',
        headline: 'Do Kart de 1973 à Eternidade',
        dialogue:
          'Esta corrida celebra cada curva desde a chuva de Interlagos. Sinta o FW16 sem auxílios e honre esta história.',
        narration:
          'Objetivo final: conduzir a Williams #2 até a bandeirada em tributo eterno a Ayrton Senna.',
        durationSec: 5.5,
      },
    ],
    conclusionScenes: [
      {
        id: 'c12_outro_1',
        cameraCue: 'victory_lap',
        slowMo: true,
        speaker: 'NARRADOR HISTÓRICO',
        speakerRole: 'narrador',
        headline: 'Quarenta e Uma Vitórias · Sessenta e Cinco Poles',
        dialogue:
          'Mais do que números ou três títulos mundiais, Ayrton Senna ensinou milhões a acreditar na força de um sonho.',
        narration:
          'Sua coragem mudou a segurança da Fórmula 1 e acendeu um exemplo que o tempo jamais apaga.',
        durationSec: 6.0,
      },
      {
        id: 'c12_outro_2',
        cameraCue: 'podium_salute',
        slowMo: true,
        speaker: 'BRASIL · 1960–1994',
        speakerRole: 'narrador',
        headline: 'Ayrton Senna do Brasil · Para Sempre',
        dialogue:
          'Enquanto houver uma bandeira verde e amarela tremulando na reta de chegada, Ayrton estará correndo conosco.',
        narration:
          'Obrigado por reviver os 12 capítulos de Ayrton Senna em GP Legacy.',
        durationSec: 6.8,
      },
    ],
    difficulty: 'hard',
    laps: 3,
    startPosition: 4,
    targetPosition: 1,
    noDriverAids: true,
    rivalIds: ['rival_schumacher', 'rival_hill', 'rival_berger', 'rival_alesi'],
    trophyId: 'trophy_story_1994',
    npcs: makeChapterNpcs({
      engineerText:
        'Sem controle de tração nem suspensão ativa, o FW16 cobra sensibilidade máxima nas curvas rápidas de Ímola. Sinta o carro antes de acelerar tudo.',
      mechanicText:
        'Motor Renault V10 afinado para mais de 330 km/h. Monitore a temperatura dos pneus desde a primeira freada.',
      rivalName: 'Michael Schumacher',
      rivalColor: '#0284c7',
      rivalHelmet: '#facc15',
      rivalText:
        'O regulamento de 1994 tirou os computadores e devolveu tudo ao piloto, Senna. É uma honra dividir a primeira fila com você.',
      bossText:
        'Briefing Final — O Legado Eterno: Do pequeno kart de 1973 às maiores vitórias da Fórmula 1. Esta corrida celebra toda a trajetória de Ayrton Senna.',
    }),
  },
];

interface EraRivalSeed {
  id: string;
  name: string;
  teamName: string;
  color: string;
  secondaryColor: string;
  helmetColor: string;
  carNumber: string;
  topSpeed: number;
  acceleration: number;
  handling: number;
  carModelType?: CharacterDef['carModelType'];
  eraChassisVariant?: CharacterDef['eraChassisVariant'];
  weight?: number;
}

function buildCategoryRivalList(
  seeds: EraRivalSeed[],
  defaults: {
    storyTier: 'kart' | 'f4' | 'f3' | 'f1';
    carModelType: CharacterDef['carModelType'];
    eraChassisVariant: CharacterDef['eraChassisVariant'];
    weight: number;
    quote: string;
  }
): CharacterDef[] {
  return seeds.map((s) => ({
    id: s.id,
    name: s.name,
    teamName: s.teamName,
    quote: defaults.quote,
    color: s.color,
    secondaryColor: s.secondaryColor,
    suitColor: s.color,
    helmetColor: s.helmetColor,
    helmetStripes: false,
    carNumber: s.carNumber,
    glowColor: s.secondaryColor,
    carModelType: s.carModelType ?? defaults.carModelType,
    category: 'formula',
    storyTier: defaults.storyTier,
    eraChassisVariant: s.eraChassisVariant ?? defaults.eraChassisVariant,
    stats: {
      topSpeed: s.topSpeed,
      acceleration: s.acceleration,
      handling: s.handling,
      weight: s.weight ?? defaults.weight,
    },
    unlocked: true,
  }));
}

const KART_BR_1973_RIVALS: EraRivalSeed[] = [
  { id: 'story_k73_01', name: 'Waltinho Travaglini', teamName: 'Kart Clube Interlagos #19', color: '#ef4444', secondaryColor: '#f8fafc', helmetColor: '#38bdf8', carNumber: '19', topSpeed: 145, acceleration: 87, handling: 94 },
  { id: 'story_k73_02', name: 'Mário Sérgio', teamName: 'Equipe Paulista Kart #7', color: '#2563eb', secondaryColor: '#facc15', helmetColor: '#f8fafc', carNumber: '7', topSpeed: 144, acceleration: 86, handling: 93 },
  { id: 'story_k73_03', name: 'Maurício Gugelmin', teamName: 'Kart Sul Racing #23', color: '#16a34a', secondaryColor: '#ffffff', helmetColor: '#facc15', carNumber: '23', topSpeed: 146, acceleration: 88, handling: 95 },
  { id: 'story_k73_04', name: 'Paulo Carcasci', teamName: 'Kartódromo Vila Maria #14', color: '#f97316', secondaryColor: '#0f172a', helmetColor: '#e2e8f0', carNumber: '14', topSpeed: 143, acceleration: 85, handling: 92 },
  { id: 'story_k73_05', name: 'Roberto Pupo', teamName: 'São Paulo Kart #8', color: '#0d9488', secondaryColor: '#f8fafc', helmetColor: '#fbbf24', carNumber: '8', topSpeed: 144, acceleration: 86, handling: 92 },
  { id: 'story_k73_06', name: 'Gualter Salles', teamName: 'Equipe Bandeirantes #31', color: '#7c3aed', secondaryColor: '#f8fafc', helmetColor: '#38bdf8', carNumber: '31', topSpeed: 141, acceleration: 84, handling: 91 },
  { id: 'story_k73_07', name: 'Cláudio Girotto', teamName: 'Kart ABC #5', color: '#dc2626', secondaryColor: '#0f172a', helmetColor: '#ffffff', carNumber: '5', topSpeed: 142, acceleration: 85, handling: 91 },
  { id: 'story_k73_08', name: 'Raul Boesel', teamName: 'Paraná Kart #11', color: '#0284c7', secondaryColor: '#e2e8f0', helmetColor: '#ef4444', carNumber: '11', topSpeed: 143, acceleration: 85, handling: 93 },
  { id: 'story_k73_09', name: 'Chico Serra', teamName: 'Interlagos Júnior #22', color: '#ca8a04', secondaryColor: '#111827', helmetColor: '#ffffff', carNumber: '22', topSpeed: 142, acceleration: 84, handling: 91 },
  { id: 'story_k73_10', name: 'Ingo Hoffmann', teamName: 'Kart Paulista #9', color: '#1e293b', secondaryColor: '#22c55e', helmetColor: '#f8fafc', carNumber: '9', topSpeed: 144, acceleration: 86, handling: 92 },
  { id: 'story_k73_11', name: 'Tarso Marques', teamName: 'Curitiba Kart #17', color: '#b91c1c', secondaryColor: '#facc15', helmetColor: '#2563eb', carNumber: '17', topSpeed: 140, acceleration: 83, handling: 90 },
  { id: 'story_k73_12', name: 'Christian Fittipaldi', teamName: 'Fittipaldi Kart #4', color: '#111827', secondaryColor: '#f97316', helmetColor: '#f97316', carNumber: '4', topSpeed: 141, acceleration: 84, handling: 91 },
  { id: 'story_k73_13', name: 'Gil de Ferran', teamName: 'Brasil Kart #16', color: '#0f766e', secondaryColor: '#facc15', helmetColor: '#f8fafc', carNumber: '16', topSpeed: 140, acceleration: 84, handling: 90 },
  { id: 'story_k73_14', name: 'Tony Kanaan', teamName: 'Bahia Kart #29', color: '#15803d', secondaryColor: '#f8fafc', helmetColor: '#facc15', carNumber: '29', topSpeed: 139, acceleration: 83, handling: 90 },
  { id: 'story_k73_15', name: 'Hélio Castroneves', teamName: 'Ribeirão Kart #3', color: '#e11d48', secondaryColor: '#ffffff', helmetColor: '#38bdf8', carNumber: '3', topSpeed: 138, acceleration: 83, handling: 89 },
  { id: 'story_k73_16', name: 'Cristiano da Matta', teamName: 'Minas Kart #18', color: '#4338ca', secondaryColor: '#facc15', helmetColor: '#ffffff', carNumber: '18', topSpeed: 137, acceleration: 82, handling: 89 },
  { id: 'story_k73_17', name: 'Bruno Junqueira', teamName: 'BH Kart #25', color: '#0369a1', secondaryColor: '#f8fafc', helmetColor: '#fbbf24', carNumber: '25', topSpeed: 136, acceleration: 82, handling: 88 },
  { id: 'story_k73_18', name: 'Rubens Barrichello', teamName: 'Jardins Kart #6', color: '#be123c', secondaryColor: '#facc15', helmetColor: '#f8fafc', carNumber: '6', topSpeed: 138, acceleration: 83, handling: 90 },
  { id: 'story_k73_19', name: 'Felipe Giaffone', teamName: 'Paulistano Kart #33', color: '#475569', secondaryColor: '#22c55e', helmetColor: '#e2e8f0', carNumber: '33', topSpeed: 135, acceleration: 81, handling: 88 },
];

const KART_WORLD_1979_RIVALS: EraRivalSeed[] = [
  { id: 'story_k79_01', name: 'Terry Fullerton', teamName: 'DAP Factory Kart #1', color: '#dc2626', secondaryColor: '#ffffff', helmetColor: '#f8fafc', carNumber: '1', topSpeed: 150, acceleration: 90, handling: 97 },
  { id: 'story_k79_02', name: 'Mike Wilson', teamName: 'Birel CIK Team #4', color: '#0284c7', secondaryColor: '#f8fafc', helmetColor: '#ef4444', carNumber: '4', topSpeed: 149, acceleration: 90, handling: 96 },
  { id: 'story_k79_03', name: 'Peter Koene', teamName: 'Swiss Hutless #9', color: '#1d4ed8', secondaryColor: '#facc15', helmetColor: '#ffffff', carNumber: '9', topSpeed: 149, acceleration: 89, handling: 95 },
  { id: 'story_k79_04', name: 'Lake Speed', teamName: 'USA CIK Kart #15', color: '#b91c1c', secondaryColor: '#1e3a8a', helmetColor: '#ffffff', carNumber: '15', topSpeed: 148, acceleration: 89, handling: 95 },
  { id: 'story_k79_05', name: 'Harm Schuurman', teamName: 'Dutch Kart Works #7', color: '#ea580c', secondaryColor: '#0f172a', helmetColor: '#f8fafc', carNumber: '7', topSpeed: 147, acceleration: 88, handling: 94 },
  { id: 'story_k79_06', name: 'Lars Forsman', teamName: 'Nordic Kart #21', color: '#2563eb', secondaryColor: '#facc15', helmetColor: '#facc15', carNumber: '21', topSpeed: 146, acceleration: 88, handling: 94 },
  { id: 'story_k79_07', name: 'Guido Daccò', teamName: 'Milano Kart 100cc #8', color: '#15803d', secondaryColor: '#ffffff', helmetColor: '#ef4444', carNumber: '8', topSpeed: 146, acceleration: 87, handling: 93 },
  { id: 'story_k79_08', name: 'Corrado Fabi', teamName: 'Kali Kart Italia #14', color: '#991b1b', secondaryColor: '#facc15', helmetColor: '#e2e8f0', carNumber: '14', topSpeed: 147, acceleration: 88, handling: 94 },
  { id: 'story_k79_09', name: 'Stefano Modena', teamName: 'Parilla Works #6', color: '#0f766e', secondaryColor: '#e2e8f0', helmetColor: '#38bdf8', carNumber: '6', topSpeed: 145, acceleration: 87, handling: 93 },
  { id: 'story_k79_10', name: 'Massimo Monti', teamName: 'Tony Kart CIK #18', color: '#16a34a', secondaryColor: '#facc15', helmetColor: '#ffffff', carNumber: '18', topSpeed: 144, acceleration: 87, handling: 92 },
  { id: 'story_k79_11', name: 'François Goldstein', teamName: 'Benelux Kart #24', color: '#ca8a04', secondaryColor: '#111827', helmetColor: '#38bdf8', carNumber: '24', topSpeed: 145, acceleration: 87, handling: 93 },
  { id: 'story_k79_12', name: 'Mickey Allen', teamName: 'UK Zip Kart #11', color: '#0369a1', secondaryColor: '#ffffff', helmetColor: '#facc15', carNumber: '11', topSpeed: 144, acceleration: 86, handling: 92 },
  { id: 'story_k79_13', name: 'Gianni Morbidelli', teamName: 'Adriatico Kart #16', color: '#dc2626', secondaryColor: '#111827', helmetColor: '#f8fafc', carNumber: '16', topSpeed: 143, acceleration: 86, handling: 92 },
  { id: 'story_k79_14', name: 'Emanuele Pirro', teamName: 'Roma CIK #22', color: '#334155', secondaryColor: '#ef4444', helmetColor: '#ffffff', carNumber: '22', topSpeed: 143, acceleration: 86, handling: 91 },
  { id: 'story_k79_15', name: 'Gabriele Tarquini', teamName: 'CRG Factory #5', color: '#1e293b', secondaryColor: '#f97316', helmetColor: '#fbbf24', carNumber: '5', topSpeed: 142, acceleration: 85, handling: 91 },
  { id: 'story_k79_16', name: 'Ivan Capelli', teamName: 'Lombardia Kart #27', color: '#4f46e5', secondaryColor: '#ffffff', helmetColor: '#38bdf8', carNumber: '27', topSpeed: 141, acceleration: 85, handling: 91 },
  { id: 'story_k79_17', name: 'Alessandro Nannini', teamName: 'Siena Kart #19', color: '#be123c', secondaryColor: '#ffffff', helmetColor: '#facc15', carNumber: '19', topSpeed: 141, acceleration: 85, handling: 90 },
  { id: 'story_k79_18', name: 'Maurício Gugelmin', teamName: 'Brasil DAP #31', color: '#166534', secondaryColor: '#facc15', helmetColor: '#facc15', carNumber: '31', topSpeed: 140, acceleration: 85, handling: 90 },
  { id: 'story_k79_19', name: 'Andrea de Cesaris', teamName: 'Italia Kart #37', color: '#7c2d12', secondaryColor: '#f8fafc', helmetColor: '#ef4444', carNumber: '37', topSpeed: 139, acceleration: 84, handling: 89 },
];

const F4_1982_RIVALS: EraRivalSeed[] = [
  { id: 'story_f4_01', name: 'Rick Morris', teamName: 'Royale RP31 FF #2', color: '#0284c7', secondaryColor: '#ffffff', helmetColor: '#0f172a', carNumber: '2', topSpeed: 235, acceleration: 82, handling: 92 },
  { id: 'story_f4_02', name: 'Tommy Byrne', teamName: 'Van Diemen RF82 #4', color: '#15803d', secondaryColor: '#facc15', helmetColor: '#ffffff', carNumber: '4', topSpeed: 236, acceleration: 83, handling: 93 },
  { id: 'story_f4_03', name: 'Calvin Fish', teamName: 'Reynard FF82 #7', color: '#dc2626', secondaryColor: '#f8fafc', helmetColor: '#facc15', carNumber: '7', topSpeed: 234, acceleration: 81, handling: 91 },
  { id: 'story_f4_04', name: 'Julian Bailey', teamName: 'Lola T640E #9', color: '#1e40af', secondaryColor: '#facc15', helmetColor: '#ef4444', carNumber: '9', topSpeed: 233, acceleration: 81, handling: 91 },
  { id: 'story_f4_05', name: 'Enrique Mansilla', teamName: 'West Surrey FF #12', color: '#0f766e', secondaryColor: '#e2e8f0', helmetColor: '#38bdf8', carNumber: '12', topSpeed: 234, acceleration: 82, handling: 91 },
  { id: 'story_f4_06', name: 'David Sears', teamName: 'Rushen Green FF #14', color: '#065f46', secondaryColor: '#ffffff', helmetColor: '#f8fafc', carNumber: '14', topSpeed: 232, acceleration: 80, handling: 90 },
  { id: 'story_f4_07', name: 'Russell Spence', teamName: 'Crosslé 50F #18', color: '#b91c1c', secondaryColor: '#111827', helmetColor: '#2563eb', carNumber: '18', topSpeed: 231, acceleration: 80, handling: 90 },
  { id: 'story_f4_08', name: 'Alfonso Toledano', teamName: 'Merlyn Mk30 #21', color: '#ca8a04', secondaryColor: '#0f172a', helmetColor: '#f8fafc', carNumber: '21', topSpeed: 230, acceleration: 80, handling: 89 },
  { id: 'story_f4_09', name: 'Maurício Gugelmin', teamName: 'Van Diemen Brasil #23', color: '#16a34a', secondaryColor: '#facc15', helmetColor: '#facc15', carNumber: '23', topSpeed: 233, acceleration: 81, handling: 91 },
  { id: 'story_f4_10', name: 'Gerrit van Kouwen', teamName: 'Lola Benelux #16', color: '#ea580c', secondaryColor: '#f8fafc', helmetColor: '#0f172a', carNumber: '16', topSpeed: 231, acceleration: 80, handling: 90 },
  { id: 'story_f4_11', name: 'Cor Euser', teamName: 'Dutch FF1600 #25', color: '#1d4ed8', secondaryColor: '#f97316', helmetColor: '#ffffff', carNumber: '25', topSpeed: 229, acceleration: 79, handling: 89 },
  { id: 'story_f4_12', name: 'Andy Wallace', teamName: 'Oxford FF2000 #27', color: '#475569', secondaryColor: '#38bdf8', helmetColor: '#f8fafc', carNumber: '27', topSpeed: 229, acceleration: 79, handling: 89 },
  { id: 'story_f4_13', name: 'Martin Donnelly', teamName: 'Ulster FF #29', color: '#047857', secondaryColor: '#ffffff', helmetColor: '#facc15', carNumber: '29', topSpeed: 228, acceleration: 79, handling: 89 },
  { id: 'story_f4_14', name: 'Perry McCarthy', teamName: 'Essex FF #31', color: '#7c3aed', secondaryColor: '#f8fafc', helmetColor: '#ffffff', carNumber: '31', topSpeed: 227, acceleration: 78, handling: 88 },
  { id: 'story_f4_15', name: 'Derek Higgins', teamName: 'Dublin FF #33', color: '#1e293b', secondaryColor: '#22c55e', helmetColor: '#e2e8f0', carNumber: '33', topSpeed: 226, acceleration: 78, handling: 88 },
  { id: 'story_f4_16', name: 'Paul Warwick', teamName: 'Hampshire FF #35', color: '#0369a1', secondaryColor: '#facc15', helmetColor: '#ffffff', carNumber: '35', topSpeed: 226, acceleration: 78, handling: 88 },
  { id: 'story_f4_17', name: 'Mark Blundell', teamName: 'Barnet FF #38', color: '#be123c', secondaryColor: '#f8fafc', helmetColor: '#38bdf8', carNumber: '38', topSpeed: 225, acceleration: 78, handling: 87 },
  { id: 'story_f4_18', name: 'Johnny Herbert', teamName: 'Romford FF #40', color: '#0f172a', secondaryColor: '#ef4444', helmetColor: '#f8fafc', carNumber: '40', topSpeed: 224, acceleration: 77, handling: 87 },
  { id: 'story_f4_19', name: 'Tim Davies', teamName: 'Midlands FF #44', color: '#334155', secondaryColor: '#e2e8f0', helmetColor: '#fbbf24', carNumber: '44', topSpeed: 223, acceleration: 77, handling: 87 },
];

const F3_1983_RIVALS: EraRivalSeed[] = [
  { id: 'story_f3_01', name: 'Martin Brundle', teamName: 'Eddie Jordan Ralt RT3 #2', color: '#0284c7', secondaryColor: '#ffffff', helmetColor: '#0f172a', carNumber: '2', topSpeed: 266, acceleration: 87, handling: 96 },
  { id: 'story_f3_02', name: 'Davy Jones', teamName: 'Murray Taylor Ralt #4', color: '#dc2626', secondaryColor: '#f8fafc', helmetColor: '#facc15', carNumber: '4', topSpeed: 264, acceleration: 86, handling: 94 },
  { id: 'story_f3_03', name: 'Allen Berg', teamName: 'Neil Trundle Ralt #6', color: '#1d4ed8', secondaryColor: '#f8fafc', helmetColor: '#ef4444', carNumber: '6', topSpeed: 263, acceleration: 85, handling: 93 },
  { id: 'story_f3_04', name: 'Johnny Dumfries', teamName: 'BP Visco F3 #8', color: '#15803d', secondaryColor: '#facc15', helmetColor: '#ffffff', carNumber: '8', topSpeed: 262, acceleration: 85, handling: 93 },
  { id: 'story_f3_05', name: 'Mario Hytten', teamName: 'Anson SA4 F3 #10', color: '#ea580c', secondaryColor: '#0f172a', helmetColor: '#38bdf8', carNumber: '10', topSpeed: 261, acceleration: 84, handling: 92 },
  { id: 'story_f3_06', name: 'David Leslie', teamName: 'Robinson Ralt F3 #12', color: '#0f766e', secondaryColor: '#e2e8f0', helmetColor: '#f8fafc', carNumber: '12', topSpeed: 261, acceleration: 84, handling: 92 },
  { id: 'story_f3_07', name: 'Calvin Fish', teamName: 'March 833 F3 #15', color: '#991b1b', secondaryColor: '#facc15', helmetColor: '#e2e8f0', carNumber: '15', topSpeed: 260, acceleration: 84, handling: 92 },
  { id: 'story_f3_08', name: 'David Hunt', teamName: 'Silverstone F3 #17', color: '#1e293b', secondaryColor: '#38bdf8', helmetColor: '#ffffff', carNumber: '17', topSpeed: 259, acceleration: 83, handling: 91 },
  { id: 'story_f3_09', name: 'Enrique Mansilla', teamName: 'Pampa F3 #19', color: '#0369a1', secondaryColor: '#ffffff', helmetColor: '#facc15', carNumber: '19', topSpeed: 259, acceleration: 83, handling: 91 },
  { id: 'story_f3_10', name: 'Carlton Tingling', teamName: 'Bracknell F3 #21', color: '#7c3aed', secondaryColor: '#f8fafc', helmetColor: '#fbbf24', carNumber: '21', topSpeed: 258, acceleration: 83, handling: 90 },
  { id: 'story_f3_11', name: 'Karl Baron', teamName: 'Austro F3 #24', color: '#b91c1c', secondaryColor: '#111827', helmetColor: '#ffffff', carNumber: '24', topSpeed: 257, acceleration: 82, handling: 90 },
  { id: 'story_f3_12', name: 'Gary Evans', teamName: 'Manor F3 #26', color: '#065f46', secondaryColor: '#f8fafc', helmetColor: '#ffffff', carNumber: '26', topSpeed: 257, acceleration: 82, handling: 90 },
  { id: 'story_f3_13', name: 'Eric Lang', teamName: 'USA Ralt F3 #28', color: '#1e40af', secondaryColor: '#ef4444', helmetColor: '#f8fafc', carNumber: '28', topSpeed: 256, acceleration: 82, handling: 89 },
  { id: 'story_f3_14', name: 'Mike Blanchet', teamName: 'Surrey F3 #30', color: '#ca8a04', secondaryColor: '#0f172a', helmetColor: '#38bdf8', carNumber: '30', topSpeed: 256, acceleration: 82, handling: 89 },
  { id: 'story_f3_15', name: 'John Alcorn', teamName: 'Kent Ralt F3 #32', color: '#475569', secondaryColor: '#facc15', helmetColor: '#ffffff', carNumber: '32', topSpeed: 255, acceleration: 81, handling: 89 },
  { id: 'story_f3_16', name: 'James Weaver', teamName: 'Bucks F3 #34', color: '#be123c', secondaryColor: '#ffffff', helmetColor: '#e2e8f0', carNumber: '34', topSpeed: 255, acceleration: 81, handling: 89 },
  { id: 'story_f3_17', name: 'Tony Trevor', teamName: 'Midland Ralt #36', color: '#166534', secondaryColor: '#ffffff', helmetColor: '#facc15', carNumber: '36', topSpeed: 254, acceleration: 81, handling: 88 },
  { id: 'story_f3_18', name: 'Tim Davies', teamName: 'Welsh F3 #39', color: '#0f172a', secondaryColor: '#22c55e', helmetColor: '#f8fafc', carNumber: '39', topSpeed: 254, acceleration: 80, handling: 88 },
  { id: 'story_f3_19', name: 'Tommy Byrne', teamName: 'Ireland RT3 #41', color: '#047857', secondaryColor: '#facc15', helmetColor: '#ffffff', carNumber: '41', topSpeed: 253, acceleration: 80, handling: 88 },
];

const F1_1984_RIVALS: EraRivalSeed[] = [
  { id: 'story_84_01', name: 'Alain Prost', teamName: 'McLaren MP4/2 #7', color: '#dc2626', secondaryColor: '#f8fafc', helmetColor: '#ffffff', carNumber: '7', topSpeed: 314, acceleration: 92, handling: 94, carModelType: 'mp4', eraChassisVariant: 'mp4_4' },
  { id: 'story_84_02', name: 'Niki Lauda', teamName: 'McLaren MP4/2 #8', color: '#dc2626', secondaryColor: '#f8fafc', helmetColor: '#ef4444', carNumber: '8', topSpeed: 313, acceleration: 91, handling: 93, carModelType: 'mp4', eraChassisVariant: 'mp4_4' },
  { id: 'story_84_03', name: 'Nelson Piquet', teamName: 'Brabham BT53 #1', color: '#0f172a', secondaryColor: '#f8fafc', helmetColor: '#f8fafc', carNumber: '1', topSpeed: 312, acceleration: 90, handling: 91, carModelType: 'lotus', eraChassisVariant: 'lotus' },
  { id: 'story_84_04', name: 'Keke Rosberg', teamName: 'Williams FW09 #6', color: '#f8fafc', secondaryColor: '#16a34a', helmetColor: '#facc15', carNumber: '6', topSpeed: 310, acceleration: 89, handling: 90, carModelType: 'toleman', eraChassisVariant: 'toleman' },
  { id: 'story_84_05', name: 'Nigel Mansell', teamName: 'Lotus 95T #12', color: '#0b0f17', secondaryColor: '#eab308', helmetColor: '#dc2626', carNumber: '12', topSpeed: 311, acceleration: 90, handling: 90, carModelType: 'lotus', eraChassisVariant: 'lotus' },
  { id: 'story_84_06', name: 'Elio de Angelis', teamName: 'Lotus 95T #11', color: '#0b0f17', secondaryColor: '#eab308', helmetColor: '#38bdf8', carNumber: '11', topSpeed: 310, acceleration: 89, handling: 90, carModelType: 'lotus', eraChassisVariant: 'lotus' },
  { id: 'story_84_07', name: 'Michele Alboreto', teamName: 'Ferrari 126C4 #27', color: '#b91c1c', secondaryColor: '#facc15', helmetColor: '#facc15', carNumber: '27', topSpeed: 311, acceleration: 90, handling: 89, carModelType: 'toleman', eraChassisVariant: 'toleman' },
  { id: 'story_84_08', name: 'René Arnoux', teamName: 'Ferrari 126C4 #28', color: '#b91c1c', secondaryColor: '#facc15', helmetColor: '#ffffff', carNumber: '28', topSpeed: 309, acceleration: 89, handling: 88, carModelType: 'toleman', eraChassisVariant: 'toleman' },
  { id: 'story_84_09', name: 'Riccardo Patrese', teamName: 'Alfa Romeo 184T #22', color: '#991b1b', secondaryColor: '#f8fafc', helmetColor: '#38bdf8', carNumber: '22', topSpeed: 308, acceleration: 88, handling: 88, carModelType: 'toleman', eraChassisVariant: 'toleman' },
  { id: 'story_84_10', name: 'Patrick Tambay', teamName: 'Renault RE50 #15', color: '#eab308', secondaryColor: '#111827', helmetColor: '#2563eb', carNumber: '15', topSpeed: 308, acceleration: 88, handling: 89, carModelType: 'lotus', eraChassisVariant: 'lotus' },
  { id: 'story_84_11', name: 'Derek Warwick', teamName: 'Renault RE50 #16', color: '#eab308', secondaryColor: '#111827', helmetColor: '#f8fafc', carNumber: '16', topSpeed: 307, acceleration: 88, handling: 88, carModelType: 'lotus', eraChassisVariant: 'lotus' },
  { id: 'story_84_12', name: 'Stefan Bellof', teamName: 'Tyrrell 012 #4', color: '#0f172a', secondaryColor: '#38bdf8', helmetColor: '#facc15', carNumber: '4', topSpeed: 305, acceleration: 88, handling: 90, carModelType: 'toleman', eraChassisVariant: 'toleman' },
  { id: 'story_84_13', name: 'Martin Brundle', teamName: 'Tyrrell 012 #3', color: '#0f172a', secondaryColor: '#38bdf8', helmetColor: '#ffffff', carNumber: '3', topSpeed: 304, acceleration: 87, handling: 89, carModelType: 'toleman', eraChassisVariant: 'toleman' },
  { id: 'story_84_14', name: 'Johnny Cecotto', teamName: 'Toleman TG184 #20', color: '#f8fafc', secondaryColor: '#1d4ed8', helmetColor: '#ef4444', carNumber: '20', topSpeed: 306, acceleration: 88, handling: 88, carModelType: 'toleman', eraChassisVariant: 'toleman' },
  { id: 'story_84_15', name: 'Eddie Cheever', teamName: 'Alfa Romeo 184T #23', color: '#991b1b', secondaryColor: '#f8fafc', helmetColor: '#ffffff', carNumber: '23', topSpeed: 305, acceleration: 87, handling: 87, carModelType: 'toleman', eraChassisVariant: 'toleman' },
  { id: 'story_84_16', name: 'Jacques Laffite', teamName: 'Williams FW09 #5', color: '#f8fafc', secondaryColor: '#16a34a', helmetColor: '#2563eb', carNumber: '5', topSpeed: 305, acceleration: 87, handling: 88, carModelType: 'toleman', eraChassisVariant: 'toleman' },
  { id: 'story_84_17', name: 'Thierry Boutsen', teamName: 'Arrows A7 #18', color: '#f8fafc', secondaryColor: '#ea580c', helmetColor: '#1e293b', carNumber: '18', topSpeed: 304, acceleration: 86, handling: 87, carModelType: 'toleman', eraChassisVariant: 'toleman' },
  { id: 'story_84_18', name: 'Teo Fabi', teamName: 'Brabham BT53 #2', color: '#0f172a', secondaryColor: '#f8fafc', helmetColor: '#ef4444', carNumber: '2', topSpeed: 306, acceleration: 87, handling: 87, carModelType: 'lotus', eraChassisVariant: 'lotus' },
  { id: 'story_84_19', name: 'Marc Surer', teamName: 'Arrows A7 #17', color: '#f8fafc', secondaryColor: '#ea580c', helmetColor: '#dc2626', carNumber: '17', topSpeed: 302, acceleration: 85, handling: 86, carModelType: 'toleman', eraChassisVariant: 'toleman' },
];

const F1_1985_RIVALS: EraRivalSeed[] = [
  { id: 'story_85_01', name: 'Alain Prost', teamName: 'McLaren MP4/2B #2', color: '#dc2626', secondaryColor: '#f8fafc', helmetColor: '#ffffff', carNumber: '2', topSpeed: 320, acceleration: 94, handling: 94, carModelType: 'mp4', eraChassisVariant: 'mp4_4' },
  { id: 'story_85_02', name: 'Niki Lauda', teamName: 'McLaren MP4/2B #1', color: '#dc2626', secondaryColor: '#f8fafc', helmetColor: '#ef4444', carNumber: '1', topSpeed: 318, acceleration: 93, handling: 93, carModelType: 'mp4', eraChassisVariant: 'mp4_4' },
  { id: 'story_85_03', name: 'Nelson Piquet', teamName: 'Brabham / Williams #6', color: '#1e40af', secondaryColor: '#facc15', helmetColor: '#f8fafc', carNumber: '6', topSpeed: 320, acceleration: 93, handling: 93, carModelType: 'lotus', eraChassisVariant: 'lotus' },
  { id: 'story_85_04', name: 'Nigel Mansell', teamName: 'Williams FW10/11 #5', color: '#1e40af', secondaryColor: '#facc15', helmetColor: '#dc2626', carNumber: '5', topSpeed: 321, acceleration: 94, handling: 92, carModelType: 'lotus', eraChassisVariant: 'lotus' },
  { id: 'story_85_05', name: 'Elio de Angelis', teamName: 'Lotus 97T #11', color: '#0b0f17', secondaryColor: '#eab308', helmetColor: '#38bdf8', carNumber: '11', topSpeed: 317, acceleration: 93, handling: 92, carModelType: 'lotus', eraChassisVariant: 'lotus' },
  { id: 'story_85_06', name: 'Michele Alboreto', teamName: 'Ferrari 156/85 #27', color: '#b91c1c', secondaryColor: '#f8fafc', helmetColor: '#facc15', carNumber: '27', topSpeed: 318, acceleration: 92, handling: 91, carModelType: 'toleman', eraChassisVariant: 'toleman' },
  { id: 'story_85_07', name: 'Gerhard Berger', teamName: 'Ferrari / Benetton #28', color: '#b91c1c', secondaryColor: '#111827', helmetColor: '#2563eb', carNumber: '28', topSpeed: 317, acceleration: 92, handling: 90, carModelType: 'toleman', eraChassisVariant: 'toleman' },
  { id: 'story_85_08', name: 'Keke Rosberg', teamName: 'Williams / McLaren #3', color: '#f8fafc', secondaryColor: '#1d4ed8', helmetColor: '#facc15', carNumber: '3', topSpeed: 317, acceleration: 92, handling: 91, carModelType: 'mp4', eraChassisVariant: 'mp4_4' },
  { id: 'story_85_09', name: 'Stefan Johansson', teamName: 'Ferrari F1/86 #28', color: '#991b1b', secondaryColor: '#f8fafc', helmetColor: '#38bdf8', carNumber: '29', topSpeed: 315, acceleration: 91, handling: 90, carModelType: 'toleman', eraChassisVariant: 'toleman' },
  { id: 'story_85_10', name: 'Riccardo Patrese', teamName: 'Brabham BT55 #7', color: '#0f172a', secondaryColor: '#e2e8f0', helmetColor: '#38bdf8', carNumber: '7', topSpeed: 315, acceleration: 90, handling: 90, carModelType: 'lotus', eraChassisVariant: 'lotus' },
  { id: 'story_85_11', name: 'Patrick Tambay', teamName: 'Renault RE60 #15', color: '#eab308', secondaryColor: '#111827', helmetColor: '#2563eb', carNumber: '15', topSpeed: 314, acceleration: 90, handling: 89, carModelType: 'lotus', eraChassisVariant: 'lotus' },
  { id: 'story_85_12', name: 'Derek Warwick', teamName: 'Renault RE60 #16', color: '#eab308', secondaryColor: '#111827', helmetColor: '#f8fafc', carNumber: '16', topSpeed: 313, acceleration: 90, handling: 89, carModelType: 'lotus', eraChassisVariant: 'lotus' },
  { id: 'story_85_13', name: 'Thierry Boutsen', teamName: 'Arrows A8 #18', color: '#f8fafc', secondaryColor: '#ea580c', helmetColor: '#1e293b', carNumber: '18', topSpeed: 313, acceleration: 89, handling: 89, carModelType: 'toleman', eraChassisVariant: 'toleman' },
  { id: 'story_85_14', name: 'Jacques Laffite', teamName: 'Ligier JS25 #26', color: '#1d4ed8', secondaryColor: '#f8fafc', helmetColor: '#2563eb', carNumber: '26', topSpeed: 312, acceleration: 89, handling: 89, carModelType: 'toleman', eraChassisVariant: 'toleman' },
  { id: 'story_85_15', name: 'Teo Fabi', teamName: 'Benetton B186 #19', color: '#16a34a', secondaryColor: '#facc15', helmetColor: '#ef4444', carNumber: '19', topSpeed: 314, acceleration: 91, handling: 88, carModelType: 'toleman', eraChassisVariant: 'toleman' },
  { id: 'story_85_16', name: 'Martin Brundle', teamName: 'Tyrrell 014 #4', color: '#065f46', secondaryColor: '#f8fafc', helmetColor: '#ffffff', carNumber: '4', topSpeed: 311, acceleration: 88, handling: 88, carModelType: 'toleman', eraChassisVariant: 'toleman' },
  { id: 'story_85_17', name: 'René Arnoux', teamName: 'Ligier JS27 #25', color: '#1d4ed8', secondaryColor: '#ffffff', helmetColor: '#ffffff', carNumber: '25', topSpeed: 312, acceleration: 89, handling: 88, carModelType: 'toleman', eraChassisVariant: 'toleman' },
  { id: 'story_85_18', name: 'Satoru Nakajima', teamName: 'Lotus 99T #11', color: '#eab308', secondaryColor: '#1d4ed8', helmetColor: '#ffffff', carNumber: '14', topSpeed: 311, acceleration: 89, handling: 88, carModelType: 'lotus', eraChassisVariant: 'lotus' },
  { id: 'story_85_19', name: 'Philippe Streiff', teamName: 'Tyrrell 015 #3', color: '#0f172a', secondaryColor: '#38bdf8', helmetColor: '#facc15', carNumber: '20', topSpeed: 310, acceleration: 88, handling: 87, carModelType: 'toleman', eraChassisVariant: 'toleman' },
];

const F1_1988_RIVALS: EraRivalSeed[] = [
  { id: 'story_88_01', name: 'Alain Prost', teamName: 'McLaren Honda MP4/4 #11', color: '#dc2626', secondaryColor: '#f8fafc', helmetColor: '#ffffff', carNumber: '11', topSpeed: 325, acceleration: 95, handling: 95, carModelType: 'mp4', eraChassisVariant: 'mp4_4' },
  { id: 'story_88_02', name: 'Gerhard Berger', teamName: 'Ferrari F1/87-88C #28', color: '#b91c1c', secondaryColor: '#111827', helmetColor: '#2563eb', carNumber: '28', topSpeed: 323, acceleration: 93, handling: 91, carModelType: 'mp4', eraChassisVariant: 'mp4_4' },
  { id: 'story_88_03', name: 'Michele Alboreto', teamName: 'Ferrari F1/87-88C #27', color: '#b91c1c', secondaryColor: '#facc15', helmetColor: '#facc15', carNumber: '27', topSpeed: 322, acceleration: 93, handling: 91, carModelType: 'mp4', eraChassisVariant: 'mp4_4' },
  { id: 'story_88_04', name: 'Nelson Piquet', teamName: 'Lotus Honda 100T #1', color: '#eab308', secondaryColor: '#1d4ed8', helmetColor: '#f8fafc', carNumber: '1', topSpeed: 321, acceleration: 92, handling: 92, carModelType: 'lotus', eraChassisVariant: 'lotus' },
  { id: 'story_88_05', name: 'Nigel Mansell', teamName: 'Williams Judd FW12 #5', color: '#1e40af', secondaryColor: '#facc15', helmetColor: '#dc2626', carNumber: '5', topSpeed: 321, acceleration: 92, handling: 92, carModelType: 'williams', eraChassisVariant: 'williams' },
  { id: 'story_88_06', name: 'Riccardo Patrese', teamName: 'Williams Judd FW12 #6', color: '#1e40af', secondaryColor: '#f8fafc', helmetColor: '#38bdf8', carNumber: '6', topSpeed: 319, acceleration: 91, handling: 91, carModelType: 'williams', eraChassisVariant: 'williams' },
  { id: 'story_88_07', name: 'Thierry Boutsen', teamName: 'Benetton Ford B188 #20', color: '#16a34a', secondaryColor: '#facc15', helmetColor: '#1e293b', carNumber: '20', topSpeed: 320, acceleration: 91, handling: 91, carModelType: 'mp4', eraChassisVariant: 'mp4_4' },
  { id: 'story_88_08', name: 'Alessandro Nannini', teamName: 'Benetton Ford B188 #19', color: '#15803d', secondaryColor: '#f8fafc', helmetColor: '#facc15', carNumber: '19', topSpeed: 319, acceleration: 91, handling: 90, carModelType: 'mp4', eraChassisVariant: 'mp4_4' },
  { id: 'story_88_09', name: 'Ivan Capelli', teamName: 'March Judd 881 #16', color: '#0d9488', secondaryColor: '#ffffff', helmetColor: '#38bdf8', carNumber: '16', topSpeed: 318, acceleration: 90, handling: 91, carModelType: 'mp4', eraChassisVariant: 'mp4_4' },
  { id: 'story_88_10', name: 'Maurício Gugelmin', teamName: 'March Judd 881 #15', color: '#0d9488', secondaryColor: '#facc15', helmetColor: '#facc15', carNumber: '15', topSpeed: 317, acceleration: 90, handling: 90, carModelType: 'mp4', eraChassisVariant: 'mp4_4' },
  { id: 'story_88_11', name: 'Derek Warwick', teamName: 'Arrows Megatron A10B #17', color: '#f8fafc', secondaryColor: '#ea580c', helmetColor: '#f8fafc', carNumber: '17', topSpeed: 317, acceleration: 90, handling: 89, carModelType: 'mp4', eraChassisVariant: 'mp4_4' },
  { id: 'story_88_12', name: 'Eddie Cheever', teamName: 'Arrows Megatron A10B #18', color: '#f8fafc', secondaryColor: '#dc2626', helmetColor: '#ffffff', carNumber: '18', topSpeed: 316, acceleration: 89, handling: 89, carModelType: 'mp4', eraChassisVariant: 'mp4_4' },
  { id: 'story_88_13', name: 'Satoru Nakajima', teamName: 'Lotus Honda 100T #2', color: '#eab308', secondaryColor: '#1d4ed8', helmetColor: '#ffffff', carNumber: '2', topSpeed: 316, acceleration: 89, handling: 89, carModelType: 'lotus', eraChassisVariant: 'lotus' },
  { id: 'story_88_14', name: 'Jonathan Palmer', teamName: 'Tyrrell Ford 017 #3', color: '#0f172a', secondaryColor: '#38bdf8', helmetColor: '#ffffff', carNumber: '3', topSpeed: 314, acceleration: 88, handling: 88, carModelType: 'mp4', eraChassisVariant: 'mp4_4' },
  { id: 'story_88_15', name: 'René Arnoux', teamName: 'Ligier Judd JS31 #25', color: '#1d4ed8', secondaryColor: '#ffffff', helmetColor: '#ffffff', carNumber: '25', topSpeed: 314, acceleration: 88, handling: 88, carModelType: 'mp4', eraChassisVariant: 'mp4_4' },
  { id: 'story_88_16', name: 'Stefan Johansson', teamName: 'Ligier Judd JS31 #26', color: '#1d4ed8', secondaryColor: '#f8fafc', helmetColor: '#38bdf8', carNumber: '26', topSpeed: 314, acceleration: 88, handling: 88, carModelType: 'mp4', eraChassisVariant: 'mp4_4' },
  { id: 'story_88_17', name: 'Andrea de Cesaris', teamName: 'Rial Ford ARC1 #22', color: '#0284c7', secondaryColor: '#f8fafc', helmetColor: '#ef4444', carNumber: '22', topSpeed: 313, acceleration: 88, handling: 88, carModelType: 'mp4', eraChassisVariant: 'mp4_4' },
  { id: 'story_88_18', name: 'Pierluigi Martini', teamName: 'Minardi Ford M188 #23', color: '#1e293b', secondaryColor: '#facc15', helmetColor: '#38bdf8', carNumber: '23', topSpeed: 313, acceleration: 88, handling: 88, carModelType: 'mp4', eraChassisVariant: 'mp4_4' },
  { id: 'story_88_19', name: 'Alex Caffi', teamName: 'Dallara Ford BMS188 #36', color: '#991b1b', secondaryColor: '#f8fafc', helmetColor: '#facc15', carNumber: '36', topSpeed: 312, acceleration: 87, handling: 87, carModelType: 'mp4', eraChassisVariant: 'mp4_4' },
];

const F1_1989_RIVALS: EraRivalSeed[] = [
  { id: 'story_89_01', name: 'Alain Prost', teamName: 'McLaren Honda MP4/5 #2', color: '#dc2626', secondaryColor: '#f8fafc', helmetColor: '#ffffff', carNumber: '2', topSpeed: 326, acceleration: 95, handling: 95, carModelType: 'mp4', eraChassisVariant: 'mp4_5' },
  { id: 'story_89_02', name: 'Nigel Mansell', teamName: 'Ferrari 640 #27', color: '#b91c1c', secondaryColor: '#facc15', helmetColor: '#dc2626', carNumber: '27', topSpeed: 325, acceleration: 94, handling: 93, carModelType: 'mp4', eraChassisVariant: 'mp4_5' },
  { id: 'story_89_03', name: 'Gerhard Berger', teamName: 'Ferrari 640 #28', color: '#b91c1c', secondaryColor: '#111827', helmetColor: '#2563eb', carNumber: '28', topSpeed: 324, acceleration: 94, handling: 92, carModelType: 'mp4', eraChassisVariant: 'mp4_5' },
  { id: 'story_89_04', name: 'Thierry Boutsen', teamName: 'Williams Renault FW12C #5', color: '#1e40af', secondaryColor: '#facc15', helmetColor: '#1e293b', carNumber: '5', topSpeed: 324, acceleration: 93, handling: 93, carModelType: 'williams', eraChassisVariant: 'williams' },
  { id: 'story_89_05', name: 'Riccardo Patrese', teamName: 'Williams Renault FW12C #6', color: '#1e40af', secondaryColor: '#f8fafc', helmetColor: '#38bdf8', carNumber: '6', topSpeed: 324, acceleration: 93, handling: 93, carModelType: 'williams', eraChassisVariant: 'williams' },
  { id: 'story_89_06', name: 'Alessandro Nannini', teamName: 'Benetton Ford B189 #19', color: '#16a34a', secondaryColor: '#facc15', helmetColor: '#facc15', carNumber: '19', topSpeed: 322, acceleration: 92, handling: 92, carModelType: 'mp4', eraChassisVariant: 'mp4_5' },
  { id: 'story_89_07', name: 'Nelson Piquet', teamName: 'Lotus Judd 101 #11', color: '#eab308', secondaryColor: '#1d4ed8', helmetColor: '#f8fafc', carNumber: '11', topSpeed: 320, acceleration: 91, handling: 91, carModelType: 'lotus', eraChassisVariant: 'lotus' },
  { id: 'story_89_08', name: 'Jean Alesi', teamName: 'Tyrrell Ford 018 #4', color: '#0284c7', secondaryColor: '#ffffff', helmetColor: '#e2e8f0', carNumber: '4', topSpeed: 320, acceleration: 91, handling: 91, carModelType: 'mp4', eraChassisVariant: 'mp4_5' },
  { id: 'story_89_09', name: 'Emanuele Pirro', teamName: 'Benetton Ford B189 #20', color: '#15803d', secondaryColor: '#f8fafc', helmetColor: '#ffffff', carNumber: '20', topSpeed: 319, acceleration: 90, handling: 90, carModelType: 'mp4', eraChassisVariant: 'mp4_5' },
  { id: 'story_89_10', name: 'Maurício Gugelmin', teamName: 'March Judd CG891 #15', color: '#0d9488', secondaryColor: '#facc15', helmetColor: '#facc15', carNumber: '15', topSpeed: 318, acceleration: 90, handling: 90, carModelType: 'mp4', eraChassisVariant: 'mp4_5' },
  { id: 'story_89_11', name: 'Ivan Capelli', teamName: 'March Judd CG891 #16', color: '#0d9488', secondaryColor: '#ffffff', helmetColor: '#38bdf8', carNumber: '16', topSpeed: 318, acceleration: 90, handling: 90, carModelType: 'mp4', eraChassisVariant: 'mp4_5' },
  { id: 'story_89_12', name: 'Derek Warwick', teamName: 'Arrows Ford A11 #9', color: '#f8fafc', secondaryColor: '#ea580c', helmetColor: '#f8fafc', carNumber: '9', topSpeed: 317, acceleration: 90, handling: 89, carModelType: 'mp4', eraChassisVariant: 'mp4_5' },
  { id: 'story_89_13', name: 'Eddie Cheever', teamName: 'Arrows Ford A11 #10', color: '#f8fafc', secondaryColor: '#dc2626', helmetColor: '#ffffff', carNumber: '10', topSpeed: 316, acceleration: 89, handling: 89, carModelType: 'mp4', eraChassisVariant: 'mp4_5' },
  { id: 'story_89_14', name: 'Stefano Modena', teamName: 'Brabham Judd BT58 #8', color: '#0f172a', secondaryColor: '#f8fafc', helmetColor: '#38bdf8', carNumber: '8', topSpeed: 317, acceleration: 89, handling: 89, carModelType: 'mp4', eraChassisVariant: 'mp4_5' },
  { id: 'story_89_15', name: 'Martin Brundle', teamName: 'Brabham Judd BT58 #7', color: '#0f172a', secondaryColor: '#22c55e', helmetColor: '#ffffff', carNumber: '7', topSpeed: 317, acceleration: 89, handling: 90, carModelType: 'mp4', eraChassisVariant: 'mp4_5' },
  { id: 'story_89_16', name: 'Andrea de Cesaris', teamName: 'Dallara Ford BMS189 #22', color: '#991b1b', secondaryColor: '#ffffff', helmetColor: '#ef4444', carNumber: '22', topSpeed: 316, acceleration: 89, handling: 89, carModelType: 'mp4', eraChassisVariant: 'mp4_5' },
  { id: 'story_89_17', name: 'Pierluigi Martini', teamName: 'Minardi Ford M189 #23', color: '#1e293b', secondaryColor: '#facc15', helmetColor: '#38bdf8', carNumber: '23', topSpeed: 316, acceleration: 89, handling: 89, carModelType: 'mp4', eraChassisVariant: 'mp4_5' },
  { id: 'story_89_18', name: 'Satoru Nakajima', teamName: 'Lotus Judd 101 #12', color: '#eab308', secondaryColor: '#1d4ed8', helmetColor: '#ffffff', carNumber: '12', topSpeed: 315, acceleration: 89, handling: 88, carModelType: 'lotus', eraChassisVariant: 'lotus' },
  { id: 'story_89_19', name: 'Jonathan Palmer', teamName: 'Tyrrell Ford 018 #3', color: '#0284c7', secondaryColor: '#0f172a', helmetColor: '#ffffff', carNumber: '3', topSpeed: 315, acceleration: 88, handling: 88, carModelType: 'mp4', eraChassisVariant: 'mp4_5' },
];

const F1_1990_RIVALS: EraRivalSeed[] = [
  { id: 'story_90_01', name: 'Alain Prost', teamName: 'Ferrari 641 #1', color: '#dc2626', secondaryColor: '#facc15', helmetColor: '#ffffff', carNumber: '1', topSpeed: 329, acceleration: 96, handling: 95, carModelType: 'mp4', eraChassisVariant: 'mp4_5' },
  { id: 'story_90_02', name: 'Nigel Mansell', teamName: 'Ferrari 641 #2', color: '#b91c1c', secondaryColor: '#f8fafc', helmetColor: '#dc2626', carNumber: '2', topSpeed: 328, acceleration: 95, handling: 94, carModelType: 'mp4', eraChassisVariant: 'mp4_5' },
  { id: 'story_90_03', name: 'Gerhard Berger', teamName: 'McLaren Honda MP4/5B #28', color: '#dc2626', secondaryColor: '#f8fafc', helmetColor: '#2563eb', carNumber: '28', topSpeed: 327, acceleration: 95, handling: 94, carModelType: 'mp4', eraChassisVariant: 'mp4_5' },
  { id: 'story_90_04', name: 'Nelson Piquet', teamName: 'Benetton Ford B190 #20', color: '#ca8a04', secondaryColor: '#16a34a', helmetColor: '#f8fafc', carNumber: '20', topSpeed: 326, acceleration: 94, handling: 94, carModelType: 'mp4', eraChassisVariant: 'mp4_5' },
  { id: 'story_90_05', name: 'Thierry Boutsen', teamName: 'Williams Renault FW13B #5', color: '#1e40af', secondaryColor: '#facc15', helmetColor: '#1e293b', carNumber: '5', topSpeed: 326, acceleration: 94, handling: 93, carModelType: 'williams', eraChassisVariant: 'williams' },
  { id: 'story_90_06', name: 'Riccardo Patrese', teamName: 'Williams Renault FW13B #6', color: '#1e40af', secondaryColor: '#f8fafc', helmetColor: '#38bdf8', carNumber: '6', topSpeed: 326, acceleration: 94, handling: 93, carModelType: 'williams', eraChassisVariant: 'williams' },
  { id: 'story_90_07', name: 'Alessandro Nannini', teamName: 'Benetton Ford B190 #19', color: '#16a34a', secondaryColor: '#facc15', helmetColor: '#facc15', carNumber: '19', topSpeed: 324, acceleration: 93, handling: 92, carModelType: 'mp4', eraChassisVariant: 'mp4_5' },
  { id: 'story_90_08', name: 'Jean Alesi', teamName: 'Tyrrell Ford 019 #4', color: '#0284c7', secondaryColor: '#ffffff', helmetColor: '#e2e8f0', carNumber: '4', topSpeed: 323, acceleration: 92, handling: 92, carModelType: 'mp4', eraChassisVariant: 'mp4_5' },
  { id: 'story_90_09', name: 'Ivan Capelli', teamName: 'Leyton House Judd CG901 #16', color: '#0d9488', secondaryColor: '#ffffff', helmetColor: '#38bdf8', carNumber: '16', topSpeed: 322, acceleration: 92, handling: 92, carModelType: 'mp4', eraChassisVariant: 'mp4_5' },
  { id: 'story_90_10', name: 'Maurício Gugelmin', teamName: 'Leyton House Judd CG901 #15', color: '#0d9488', secondaryColor: '#facc15', helmetColor: '#facc15', carNumber: '15', topSpeed: 321, acceleration: 91, handling: 91, carModelType: 'mp4', eraChassisVariant: 'mp4_5' },
  { id: 'story_90_11', name: 'Satoru Nakajima', teamName: 'Tyrrell Ford 019 #3', color: '#0284c7', secondaryColor: '#0f172a', helmetColor: '#ffffff', carNumber: '3', topSpeed: 320, acceleration: 91, handling: 90, carModelType: 'mp4', eraChassisVariant: 'mp4_5' },
  { id: 'story_90_12', name: 'Derek Warwick', teamName: 'Lotus Lamborghini 102 #11', color: '#eab308', secondaryColor: '#16a34a', helmetColor: '#f8fafc', carNumber: '11', topSpeed: 320, acceleration: 91, handling: 90, carModelType: 'lotus', eraChassisVariant: 'lotus' },
  { id: 'story_90_13', name: 'Aguri Suzuki', teamName: 'Lola Lamborghini LC90 #30', color: '#1e3a8a', secondaryColor: '#ef4444', helmetColor: '#f8fafc', carNumber: '30', topSpeed: 319, acceleration: 90, handling: 90, carModelType: 'mp4', eraChassisVariant: 'mp4_5' },
  { id: 'story_90_14', name: 'Éric Bernard', teamName: 'Lola Lamborghini LC90 #29', color: '#1e3a8a', secondaryColor: '#f8fafc', helmetColor: '#38bdf8', carNumber: '29', topSpeed: 319, acceleration: 90, handling: 90, carModelType: 'mp4', eraChassisVariant: 'mp4_5' },
  { id: 'story_90_15', name: 'Michele Alboreto', teamName: 'Arrows Ford A11B #9', color: '#f8fafc', secondaryColor: '#ea580c', helmetColor: '#facc15', carNumber: '9', topSpeed: 318, acceleration: 90, handling: 89, carModelType: 'mp4', eraChassisVariant: 'mp4_5' },
  { id: 'story_90_16', name: 'Stefano Modena', teamName: 'Brabham Judd BT59 #8', color: '#0f172a', secondaryColor: '#f8fafc', helmetColor: '#38bdf8', carNumber: '8', topSpeed: 318, acceleration: 90, handling: 89, carModelType: 'mp4', eraChassisVariant: 'mp4_5' },
  { id: 'story_90_17', name: 'Roberto Moreno', teamName: 'Benetton Ford B190 #31', color: '#15803d', secondaryColor: '#facc15', helmetColor: '#facc15', carNumber: '31', topSpeed: 320, acceleration: 91, handling: 90, carModelType: 'mp4', eraChassisVariant: 'mp4_5' },
  { id: 'story_90_18', name: 'Pierluigi Martini', teamName: 'Minardi Ford M190 #23', color: '#1e293b', secondaryColor: '#facc15', helmetColor: '#38bdf8', carNumber: '23', topSpeed: 317, acceleration: 89, handling: 89, carModelType: 'mp4', eraChassisVariant: 'mp4_5' },
  { id: 'story_90_19', name: 'Nicola Larini', teamName: 'Ligier Ford JS33B #25', color: '#1d4ed8', secondaryColor: '#ffffff', helmetColor: '#ef4444', carNumber: '25', topSpeed: 316, acceleration: 89, handling: 88, carModelType: 'mp4', eraChassisVariant: 'mp4_5' },
];

const F1_1991_RIVALS: EraRivalSeed[] = [
  { id: 'story_91_01', name: 'Nigel Mansell', teamName: 'Williams Renault FW14 #5', color: '#1e40af', secondaryColor: '#facc15', helmetColor: '#dc2626', carNumber: '5', topSpeed: 330, acceleration: 96, handling: 95, carModelType: 'williams', eraChassisVariant: 'williams' },
  { id: 'story_91_02', name: 'Riccardo Patrese', teamName: 'Williams Renault FW14 #6', color: '#1e40af', secondaryColor: '#f8fafc', helmetColor: '#38bdf8', carNumber: '6', topSpeed: 329, acceleration: 95, handling: 94, carModelType: 'williams', eraChassisVariant: 'williams' },
  { id: 'story_91_03', name: 'Gerhard Berger', teamName: 'McLaren Honda MP4/6 #2', color: '#dc2626', secondaryColor: '#f8fafc', helmetColor: '#2563eb', carNumber: '2', topSpeed: 328, acceleration: 95, handling: 94, carModelType: 'mp4', eraChassisVariant: 'mp4_6' },
  { id: 'story_91_04', name: 'Alain Prost', teamName: 'Ferrari 642/643 #27', color: '#b91c1c', secondaryColor: '#facc15', helmetColor: '#ffffff', carNumber: '27', topSpeed: 328, acceleration: 95, handling: 94, carModelType: 'mp4', eraChassisVariant: 'mp4_6' },
  { id: 'story_91_05', name: 'Jean Alesi', teamName: 'Ferrari 642/643 #28', color: '#991b1b', secondaryColor: '#f8fafc', helmetColor: '#e2e8f0', carNumber: '28', topSpeed: 327, acceleration: 94, handling: 93, carModelType: 'mp4', eraChassisVariant: 'mp4_6' },
  { id: 'story_91_06', name: 'Nelson Piquet', teamName: 'Benetton Ford B191 #20', color: '#ca8a04', secondaryColor: '#16a34a', helmetColor: '#f8fafc', carNumber: '20', topSpeed: 326, acceleration: 93, handling: 93, carModelType: 'mp4', eraChassisVariant: 'mp4_6' },
  { id: 'story_91_07', name: 'Michael Schumacher', teamName: 'Benetton Ford B191 #19', color: '#16a34a', secondaryColor: '#facc15', helmetColor: '#facc15', carNumber: '19', topSpeed: 326, acceleration: 94, handling: 93, carModelType: 'mp4', eraChassisVariant: 'mp4_6' },
  { id: 'story_91_08', name: 'Roberto Moreno', teamName: 'Benetton / Jordan #32', color: '#15803d', secondaryColor: '#facc15', helmetColor: '#facc15', carNumber: '32', topSpeed: 324, acceleration: 92, handling: 92, carModelType: 'mp4', eraChassisVariant: 'mp4_6' },
  { id: 'story_91_09', name: 'Stefano Modena', teamName: 'Tyrrell Honda 020 #4', color: '#0284c7', secondaryColor: '#ffffff', helmetColor: '#38bdf8', carNumber: '4', topSpeed: 323, acceleration: 92, handling: 91, carModelType: 'mp4', eraChassisVariant: 'mp4_6' },
  { id: 'story_91_10', name: 'Andrea de Cesaris', teamName: 'Jordan Ford 191 #33', color: '#16a34a', secondaryColor: '#1d4ed8', helmetColor: '#ef4444', carNumber: '33', topSpeed: 323, acceleration: 92, handling: 91, carModelType: 'mp4', eraChassisVariant: 'mp4_6' },
  { id: 'story_91_11', name: 'Mika Häkkinen', teamName: 'Lotus Judd 102B #11', color: '#eab308', secondaryColor: '#16a34a', helmetColor: '#2563eb', carNumber: '11', topSpeed: 322, acceleration: 92, handling: 91, carModelType: 'lotus', eraChassisVariant: 'lotus' },
  { id: 'story_91_12', name: 'Satoru Nakajima', teamName: 'Tyrrell Honda 020 #3', color: '#0284c7', secondaryColor: '#0f172a', helmetColor: '#ffffff', carNumber: '3', topSpeed: 321, acceleration: 91, handling: 90, carModelType: 'mp4', eraChassisVariant: 'mp4_6' },
  { id: 'story_91_13', name: 'JJ Lehto', teamName: 'Dallara Judd BMS191 #22', color: '#991b1b', secondaryColor: '#f8fafc', helmetColor: '#ffffff', carNumber: '22', topSpeed: 321, acceleration: 91, handling: 90, carModelType: 'mp4', eraChassisVariant: 'mp4_6' },
  { id: 'story_91_14', name: 'Pierluigi Martini', teamName: 'Minardi Ferrari M191 #23', color: '#1e293b', secondaryColor: '#facc15', helmetColor: '#38bdf8', carNumber: '23', topSpeed: 321, acceleration: 91, handling: 90, carModelType: 'mp4', eraChassisVariant: 'mp4_6' },
  { id: 'story_91_15', name: 'Ivan Capelli', teamName: 'Leyton House Ilmor CG911 #16', color: '#0d9488', secondaryColor: '#ffffff', helmetColor: '#38bdf8', carNumber: '16', topSpeed: 320, acceleration: 91, handling: 90, carModelType: 'mp4', eraChassisVariant: 'mp4_6' },
  { id: 'story_91_16', name: 'Maurício Gugelmin', teamName: 'Leyton House Ilmor CG911 #15', color: '#0d9488', secondaryColor: '#facc15', helmetColor: '#facc15', carNumber: '15', topSpeed: 320, acceleration: 90, handling: 90, carModelType: 'mp4', eraChassisVariant: 'mp4_6' },
  { id: 'story_91_17', name: 'Martin Brundle', teamName: 'Brabham Yamaha BT60Y #7', color: '#065f46', secondaryColor: '#f8fafc', helmetColor: '#ffffff', carNumber: '7', topSpeed: 320, acceleration: 90, handling: 90, carModelType: 'mp4', eraChassisVariant: 'mp4_6' },
  { id: 'story_91_18', name: 'Gianni Morbidelli', teamName: 'Minardi Ferrari M191 #24', color: '#1e293b', secondaryColor: '#dc2626', helmetColor: '#f8fafc', carNumber: '24', topSpeed: 319, acceleration: 90, handling: 89, carModelType: 'mp4', eraChassisVariant: 'mp4_6' },
  { id: 'story_91_19', name: 'Thierry Boutsen', teamName: 'Ligier Lamborghini JS35 #25', color: '#1d4ed8', secondaryColor: '#ffffff', helmetColor: '#1e293b', carNumber: '25', topSpeed: 319, acceleration: 90, handling: 89, carModelType: 'mp4', eraChassisVariant: 'mp4_6' },
];

const F1_1993_RIVALS: EraRivalSeed[] = [
  { id: 'story_93_01', name: 'Alain Prost', teamName: 'Williams Renault FW15C #2', color: '#1d4ed8', secondaryColor: '#facc15', helmetColor: '#ffffff', carNumber: '2', topSpeed: 328, acceleration: 95, handling: 95, carModelType: 'williams', eraChassisVariant: 'williams' },
  { id: 'story_93_02', name: 'Damon Hill', teamName: 'Williams Renault FW15C #0', color: '#0284c7', secondaryColor: '#ffffff', helmetColor: '#0f172a', carNumber: '0', topSpeed: 327, acceleration: 94, handling: 94, carModelType: 'williams', eraChassisVariant: 'williams' },
  { id: 'story_93_03', name: 'Michael Schumacher', teamName: 'Benetton Ford B193B #5', color: '#0284c7', secondaryColor: '#22c55e', helmetColor: '#facc15', carNumber: '5', topSpeed: 327, acceleration: 94, handling: 94, carModelType: 'mp4', eraChassisVariant: 'mp4_8' },
  { id: 'story_93_04', name: 'Riccardo Patrese', teamName: 'Benetton Ford B193B #6', color: '#15803d', secondaryColor: '#facc15', helmetColor: '#38bdf8', carNumber: '6', topSpeed: 324, acceleration: 92, handling: 92, carModelType: 'mp4', eraChassisVariant: 'mp4_8' },
  { id: 'story_93_05', name: 'Jean Alesi', teamName: 'Ferrari F93A #27', color: '#991b1b', secondaryColor: '#facc15', helmetColor: '#e2e8f0', carNumber: '27', topSpeed: 324, acceleration: 93, handling: 92, carModelType: 'mp4', eraChassisVariant: 'mp4_8' },
  { id: 'story_93_06', name: 'Gerhard Berger', teamName: 'Ferrari F93A #28', color: '#b91c1c', secondaryColor: '#111827', helmetColor: '#2563eb', carNumber: '28', topSpeed: 324, acceleration: 92, handling: 91, carModelType: 'mp4', eraChassisVariant: 'mp4_8' },
  { id: 'story_93_07', name: 'Martin Brundle', teamName: 'Ligier Renault JS39 #25', color: '#1d4ed8', secondaryColor: '#f8fafc', helmetColor: '#ffffff', carNumber: '25', topSpeed: 322, acceleration: 91, handling: 91, carModelType: 'williams', eraChassisVariant: 'williams' },
  { id: 'story_93_08', name: 'Mark Blundell', teamName: 'Ligier Renault JS39 #26', color: '#1d4ed8', secondaryColor: '#ffffff', helmetColor: '#38bdf8', carNumber: '26', topSpeed: 321, acceleration: 91, handling: 90, carModelType: 'williams', eraChassisVariant: 'williams' },
  { id: 'story_93_09', name: 'Michael Andretti', teamName: 'McLaren Ford MP4/8 #7', color: '#dc2626', secondaryColor: '#f8fafc', helmetColor: '#ffffff', carNumber: '7', topSpeed: 322, acceleration: 91, handling: 91, carModelType: 'mp4', eraChassisVariant: 'mp4_8' },
  { id: 'story_93_10', name: 'Johnny Herbert', teamName: 'Lotus Ford 107B #12', color: '#166534', secondaryColor: '#facc15', helmetColor: '#f8fafc', carNumber: '12', topSpeed: 320, acceleration: 90, handling: 90, carModelType: 'lotus', eraChassisVariant: 'lotus' },
  { id: 'story_93_11', name: 'Karl Wendlinger', teamName: 'Sauber Ilmor C12 #29', color: '#0f172a', secondaryColor: '#e2e8f0', helmetColor: '#ef4444', carNumber: '29', topSpeed: 321, acceleration: 91, handling: 90, carModelType: 'mp4', eraChassisVariant: 'mp4_8' },
  { id: 'story_93_12', name: 'JJ Lehto', teamName: 'Sauber Ilmor C12 #30', color: '#0f172a', secondaryColor: '#38bdf8', helmetColor: '#ffffff', carNumber: '30', topSpeed: 320, acceleration: 90, handling: 90, carModelType: 'mp4', eraChassisVariant: 'mp4_8' },
  { id: 'story_93_13', name: 'Rubens Barrichello', teamName: 'Jordan Hart 193 #14', color: '#16a34a', secondaryColor: '#f8fafc', helmetColor: '#facc15', carNumber: '14', topSpeed: 321, acceleration: 91, handling: 91, carModelType: 'mp4', eraChassisVariant: 'mp4_8' },
  { id: 'story_93_14', name: 'Derek Warwick', teamName: 'Footwork Mugen FA14 #9', color: '#f8fafc', secondaryColor: '#dc2626', helmetColor: '#f8fafc', carNumber: '9', topSpeed: 319, acceleration: 89, handling: 89, carModelType: 'mp4', eraChassisVariant: 'mp4_8' },
  { id: 'story_93_15', name: 'Aguri Suzuki', teamName: 'Footwork Mugen FA14 #10', color: '#f8fafc', secondaryColor: '#dc2626', helmetColor: '#ef4444', carNumber: '10', topSpeed: 318, acceleration: 89, handling: 89, carModelType: 'mp4', eraChassisVariant: 'mp4_8' },
  { id: 'story_93_16', name: 'Christian Fittipaldi', teamName: 'Minardi Ford M193 #23', color: '#1e293b', secondaryColor: '#f97316', helmetColor: '#f97316', carNumber: '23', topSpeed: 318, acceleration: 89, handling: 89, carModelType: 'mp4', eraChassisVariant: 'mp4_8' },
  { id: 'story_93_17', name: 'Alex Zanardi', teamName: 'Lotus Ford 107B #11', color: '#166534', secondaryColor: '#f8fafc', helmetColor: '#38bdf8', carNumber: '11', topSpeed: 319, acceleration: 90, handling: 89, carModelType: 'lotus', eraChassisVariant: 'lotus' },
  { id: 'story_93_18', name: 'Ukyo Katayama', teamName: 'Tyrrell Yamaha 021 #3', color: '#1e40af', secondaryColor: '#f8fafc', helmetColor: '#ef4444', carNumber: '3', topSpeed: 317, acceleration: 89, handling: 88, carModelType: 'mp4', eraChassisVariant: 'mp4_8' },
  { id: 'story_93_19', name: 'Andrea de Cesaris', teamName: 'Tyrrell Yamaha 021 #4', color: '#1e40af', secondaryColor: '#0f172a', helmetColor: '#ef4444', carNumber: '4', topSpeed: 317, acceleration: 89, handling: 88, carModelType: 'mp4', eraChassisVariant: 'mp4_8' },
];

// Temporada oficial de 1994 (sem Alain Prost, Riccardo Patrese ou Derek Warwick, aposentados ao fim de 1993)
const F1_1994_RIVALS: EraRivalSeed[] = [
  { id: 'story_94_01', name: 'Michael Schumacher', teamName: 'Benetton Ford B194 #5', color: '#0284c7', secondaryColor: '#22c55e', helmetColor: '#facc15', carNumber: '5', topSpeed: 335, acceleration: 96, handling: 95, carModelType: 'mp4', eraChassisVariant: 'mp4_8' },
  { id: 'story_94_02', name: 'Damon Hill', teamName: 'Williams Renault FW16 #0', color: '#1d4ed8', secondaryColor: '#f8fafc', helmetColor: '#0f172a', carNumber: '0', topSpeed: 334, acceleration: 95, handling: 94, carModelType: 'williams', eraChassisVariant: 'williams' },
  { id: 'story_94_03', name: 'Gerhard Berger', teamName: 'Ferrari 412T1 #28', color: '#b91c1c', secondaryColor: '#111827', helmetColor: '#2563eb', carNumber: '28', topSpeed: 332, acceleration: 94, handling: 92, carModelType: 'mp4', eraChassisVariant: 'mp4_8' },
  { id: 'story_94_04', name: 'Jean Alesi', teamName: 'Ferrari 412T1 #27', color: '#991b1b', secondaryColor: '#facc15', helmetColor: '#e2e8f0', carNumber: '27', topSpeed: 331, acceleration: 94, handling: 92, carModelType: 'mp4', eraChassisVariant: 'mp4_8' },
  { id: 'story_94_05', name: 'Mika Häkkinen', teamName: 'McLaren Peugeot MP4/9 #7', color: '#dc2626', secondaryColor: '#f8fafc', helmetColor: '#2563eb', carNumber: '7', topSpeed: 331, acceleration: 94, handling: 93, carModelType: 'mp4', eraChassisVariant: 'mp4_8' },
  { id: 'story_94_06', name: 'Martin Brundle', teamName: 'McLaren Peugeot MP4/9 #8', color: '#dc2626', secondaryColor: '#0f172a', helmetColor: '#ffffff', carNumber: '8', topSpeed: 329, acceleration: 92, handling: 92, carModelType: 'mp4', eraChassisVariant: 'mp4_8' },
  { id: 'story_94_07', name: 'Rubens Barrichello', teamName: 'Jordan Hart 194 #14', color: '#16a34a', secondaryColor: '#f8fafc', helmetColor: '#facc15', carNumber: '14', topSpeed: 328, acceleration: 92, handling: 92, carModelType: 'mp4', eraChassisVariant: 'mp4_8' },
  { id: 'story_94_08', name: 'Eddie Irvine', teamName: 'Jordan Hart 194 #15', color: '#16a34a', secondaryColor: '#0f172a', helmetColor: '#ef4444', carNumber: '15', topSpeed: 327, acceleration: 91, handling: 91, carModelType: 'mp4', eraChassisVariant: 'mp4_8' },
  { id: 'story_94_09', name: 'Jos Verstappen', teamName: 'Benetton Ford B194 #6', color: '#0ea5e9', secondaryColor: '#22c55e', helmetColor: '#f8fafc', carNumber: '6', topSpeed: 328, acceleration: 92, handling: 90, carModelType: 'mp4', eraChassisVariant: 'mp4_8' },
  { id: 'story_94_10', name: 'Heinz-Harald Frentzen', teamName: 'Sauber Mercedes C13 #30', color: '#0f172a', secondaryColor: '#38bdf8', helmetColor: '#facc15', carNumber: '30', topSpeed: 327, acceleration: 92, handling: 91, carModelType: 'mp4', eraChassisVariant: 'mp4_8' },
  { id: 'story_94_11', name: 'Karl Wendlinger', teamName: 'Sauber Mercedes C13 #29', color: '#0f172a', secondaryColor: '#e2e8f0', helmetColor: '#ef4444', carNumber: '29', topSpeed: 326, acceleration: 91, handling: 91, carModelType: 'mp4', eraChassisVariant: 'mp4_8' },
  { id: 'story_94_12', name: 'Mark Blundell', teamName: 'Tyrrell Yamaha 022 #4', color: '#1e40af', secondaryColor: '#ffffff', helmetColor: '#38bdf8', carNumber: '4', topSpeed: 325, acceleration: 91, handling: 90, carModelType: 'mp4', eraChassisVariant: 'mp4_8' },
  { id: 'story_94_13', name: 'Ukyo Katayama', teamName: 'Tyrrell Yamaha 022 #3', color: '#1e40af', secondaryColor: '#f8fafc', helmetColor: '#ef4444', carNumber: '3', topSpeed: 325, acceleration: 91, handling: 90, carModelType: 'mp4', eraChassisVariant: 'mp4_8' },
  { id: 'story_94_14', name: 'Olivier Panis', teamName: 'Ligier Renault JS39B #26', color: '#2563eb', secondaryColor: '#f8fafc', helmetColor: '#ffffff', carNumber: '26', topSpeed: 325, acceleration: 91, handling: 90, carModelType: 'williams', eraChassisVariant: 'williams' },
  { id: 'story_94_15', name: 'Éric Bernard', teamName: 'Ligier Renault JS39B #25', color: '#2563eb', secondaryColor: '#0f172a', helmetColor: '#38bdf8', carNumber: '25', topSpeed: 324, acceleration: 90, handling: 90, carModelType: 'williams', eraChassisVariant: 'williams' },
  { id: 'story_94_16', name: 'Christian Fittipaldi', teamName: 'Footwork Ford FA15 #9', color: '#f8fafc', secondaryColor: '#f97316', helmetColor: '#f97316', carNumber: '9', topSpeed: 324, acceleration: 90, handling: 90, carModelType: 'mp4', eraChassisVariant: 'mp4_8' },
  { id: 'story_94_17', name: 'Gianni Morbidelli', teamName: 'Footwork Ford FA15 #10', color: '#f8fafc', secondaryColor: '#dc2626', helmetColor: '#f8fafc', carNumber: '10', topSpeed: 323, acceleration: 90, handling: 89, carModelType: 'mp4', eraChassisVariant: 'mp4_8' },
  { id: 'story_94_18', name: 'Johnny Herbert', teamName: 'Lotus Mugen 107C #12', color: '#166534', secondaryColor: '#facc15', helmetColor: '#f8fafc', carNumber: '12', topSpeed: 323, acceleration: 90, handling: 90, carModelType: 'lotus', eraChassisVariant: 'lotus' },
  { id: 'story_94_19', name: 'Pierluigi Martini', teamName: 'Minardi Ford M193B #23', color: '#1e293b', secondaryColor: '#facc15', helmetColor: '#38bdf8', carNumber: '23', topSpeed: 322, acceleration: 89, handling: 89, carModelType: 'mp4', eraChassisVariant: 'mp4_8' },
];

export function buildStoryChapterRivals(chapter: StoryChapter, gridSize = 20): CharacterDef[] {
  const playerEraCar =
    STORY_ERA_CARS.find((c) => c.id === chapter.carId) || STORY_ERA_CARS[0];
  const eraTier = playerEraCar.storyTier || chapter.categoryTier;
  const playerNumber = chapter.carNumberOverride || playerEraCar.carNumber;
  const maxRivals = Math.max(7, Math.min(19, gridSize - 1));

  let list: CharacterDef[];

  if (eraTier === 'kart') {
    const seeds =
      chapter.eraId === 'kart_mundial' ? KART_WORLD_1979_RIVALS : KART_BR_1973_RIVALS;
    list = buildCategoryRivalList(seeds, {
      storyTier: 'kart',
      carModelType: 'kart',
      eraChassisVariant: 'kart',
      weight: playerEraCar.stats.weight,
      quote: 'Disputa pura roda com roda no kartismo 100cc.',
    });
  } else if (eraTier === 'f4') {
    list = buildCategoryRivalList(F4_1982_RIVALS, {
      storyTier: 'f4',
      carModelType: playerEraCar.carModelType,
      eraChassisVariant: 'ff1600',
      weight: playerEraCar.stats.weight,
      quote: 'Batalhas clássicas na Fórmula Ford britânica.',
    });
  } else if (eraTier === 'f3') {
    list = buildCategoryRivalList(F3_1983_RIVALS, {
      storyTier: 'f3',
      carModelType: playerEraCar.carModelType,
      eraChassisVariant: 'f3',
      weight: playerEraCar.stats.weight,
      quote: 'Ritmo decisivo na Fórmula 3 rumo à elite.',
    });
  } else if (chapter.eraId === 'f1_toleman') {
    list = buildCategoryRivalList(F1_1984_RIVALS, {
      storyTier: 'f1',
      carModelType: 'toleman',
      eraChassisVariant: 'toleman',
      weight: playerEraCar.stats.weight,
      quote: 'Temporada de 1984 da Fórmula 1 Turbo.',
    });
  } else if (chapter.eraId === 'f1_lotus') {
    list = buildCategoryRivalList(F1_1985_RIVALS, {
      storyTier: 'f1',
      carModelType: 'lotus',
      eraChassisVariant: 'lotus',
      weight: playerEraCar.stats.weight,
      quote: 'Era turbo da Fórmula 1 entre 1985 e 1987.',
    });
  } else if (chapter.eraId === 'f1_mclaren' || chapter.eraId === 'f1_mundiais') {
    const is1988 = chapter.id === 'story_1988_suzuka';
    const is1989 = chapter.id === 'story_1989_prost';
    const is1990 = chapter.id === 'story_1990_title2';
    const yearSeeds = is1988
      ? F1_1988_RIVALS
      : is1989
      ? F1_1989_RIVALS
      : is1990
      ? F1_1990_RIVALS
      : F1_1991_RIVALS;
    const chassisVariant: CharacterDef['eraChassisVariant'] = is1988
      ? 'mp4_4'
      : is1989 || is1990
      ? 'mp4_5'
      : 'mp4_6';
    list = buildCategoryRivalList(yearSeeds, {
      storyTier: 'f1',
      carModelType: 'mp4',
      eraChassisVariant: chassisVariant,
      weight: playerEraCar.stats.weight,
      quote: 'Duelo de campeões na era dourada da Fórmula 1.',
    });
  } else {
    const is1993 = chapter.id === 'story_1993_donington';
    const yearSeeds = is1993 ? F1_1993_RIVALS : F1_1994_RIVALS;
    list = buildCategoryRivalList(yearSeeds, {
      storyTier: 'f1',
      carModelType: is1993 ? 'mp4' : 'williams',
      eraChassisVariant: is1993 ? 'mp4_8' : 'williams',
      weight: playerEraCar.stats.weight,
      quote: 'Alta velocidade e técnica pura no limite da Fórmula 1.',
    });
  }

  // Ensure no rival collides with the player's car number in the chapter
  return list.slice(0, maxRivals).map((r, idx) =>
    r.carNumber === playerNumber
      ? { ...r, carNumber: String(51 + idx) }
      : r
  );
}

export function buildLegendaryChallengeRivals(
  challenge: LegendaryChallenge,
  gridSize = 20
): CharacterDef[] {
  const playerEraCar =
    STORY_ERA_CARS.find((c) => c.id === challenge.carId) ||
    STORY_ERA_CARS.find((c) => c.id === 'senna_mp4_6') ||
    STORY_ERA_CARS[0];
  const playerNumber = playerEraCar.carNumber;
  const maxRivals = Math.max(7, Math.min(19, gridSize - 1));
  const is1993 = challenge.id === 'donington_93' || challenge.year === '1993';
  const chassisVariant: CharacterDef['eraChassisVariant'] = is1993
    ? 'mp4_8'
    : challenge.year === '1988'
    ? 'mp4_4'
    : challenge.year === '1990'
    ? 'mp4_5'
    : 'mp4_6';

  let eraBaseRivals: CharacterDef[];
  if (is1993) {
    eraBaseRivals = buildCategoryRivalList(F1_1993_RIVALS, {
      storyTier: 'f1',
      carModelType: 'mp4',
      eraChassisVariant: 'mp4_8',
      weight: playerEraCar.stats.weight,
      quote: 'Temporada histórica de 1993 da Fórmula 1.',
    });
  } else {
    const yearSeeds =
      challenge.year === '1988'
        ? F1_1988_RIVALS
        : challenge.year === '1990'
        ? F1_1990_RIVALS
        : F1_1991_RIVALS;
    eraBaseRivals = buildCategoryRivalList(yearSeeds, {
      storyTier: 'f1',
      carModelType: 'mp4',
      eraChassisVariant: chassisVariant,
      weight: playerEraCar.stats.weight,
      quote: 'Duelo de campeões na era dourada da Fórmula 1.',
    });
  }

  const refTopSpeed = playerEraCar.stats.topSpeed;
  const minEraSpeed = Math.max(295, refTopSpeed - 12);
  const maxEraSpeed = refTopSpeed + 2;
  const usedNames = new Set<string>();
  const prioritizedRivals: CharacterDef[] = [];

  for (const rivalId of challenge.rivalIds || []) {
    const aiDef = AI_RIVALS.find((r) => r.id === rivalId);
    if (!aiDef) continue;
    const normName = aiDef.name.toLowerCase();
    if (usedNames.has(normName)) continue;
    usedNames.add(normName);

    const eraMatch = eraBaseRivals.find((r) => r.name.toLowerCase() === normName);
    if (eraMatch) {
      prioritizedRivals.push({
        ...eraMatch,
        id: aiDef.id,
        shortCode: aiDef.shortCode || eraMatch.shortCode,
      });
    } else {
      const historicModel: CharacterDef['carModelType'] =
        aiDef.carModelType === 'modern' ? 'mp4' : aiDef.carModelType;
      const clampedSpeed = Math.max(
        minEraSpeed,
        Math.min(maxEraSpeed, aiDef.stats.topSpeed)
      );
      prioritizedRivals.push({
        ...aiDef,
        carModelType: historicModel,
        storyTier: 'f1',
        eraChassisVariant:
          historicModel === 'williams'
            ? 'williams'
            : historicModel === 'lotus'
            ? 'lotus'
            : historicModel === 'toleman'
            ? 'toleman'
            : chassisVariant,
        stats: {
          ...aiDef.stats,
          topSpeed: clampedSpeed,
          weight: playerEraCar.stats.weight,
        },
      });
    }
  }

  for (const eraRival of eraBaseRivals) {
    if (prioritizedRivals.length >= maxRivals) break;
    const normName = eraRival.name.toLowerCase();
    if (usedNames.has(normName)) continue;
    usedNames.add(normName);
    prioritizedRivals.push(eraRival);
  }

  return prioritizedRivals.slice(0, maxRivals).map((r, idx) =>
    r.carNumber === playerNumber
      ? { ...r, carNumber: String(51 + idx) }
      : r
  );
}
