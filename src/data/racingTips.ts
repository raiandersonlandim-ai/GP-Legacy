export type RacingTipCategory = 'curiosidade' | 'jogabilidade';

export interface RacingTip {
  id: string;
  category: RacingTipCategory;
  title: string;
  text: string;
  keyHint?: string;
}

export const RACING_TIPS: RacingTip[] = [
  {
    id: 'senna_monaco_6',
    category: 'curiosidade',
    title: 'Rei de Mônaco',
    text: 'Ayrton Senna detém o recorde absoluto de vitórias no Grande Prêmio de Mônaco, com 6 triunfos pelas ruas de Monte Carlo — cinco deles conquistados em sequência entre 1989 e 1993.',
  },
  {
    id: 'senna_donington_1993',
    category: 'curiosidade',
    title: 'A Volta dos Deuses',
    text: 'Em Donington Park (1993), sob chuva forte, Ayrton Senna largou em 4º, caiu para 5º e ultrapassou quatro rivais ainda na primeira volta para assumir a liderança antes da linha de chegada.',
  },
  {
    id: 'senna_interlagos_1991',
    category: 'curiosidade',
    title: 'Vitória em 6ª Marcha',
    text: 'No GP do Brasil de 1991, em Interlagos, o câmbio do carro de Senna quebrou nas voltas finais, deixando apenas a 6ª marcha engatada. Mesmo exausto pela força física exigida, ele venceu em casa pela primeira vez.',
  },
  {
    id: 'f1_downforce_upside_down',
    category: 'curiosidade',
    title: 'Força Aerodinâmica Extrema',
    text: 'Acima de 250 km/h, as asas dianteira e traseira de um Fórmula 1 geram uma pressão aerodinâmica maior que o próprio peso do carro, criando aderência equivalente a mais de 1 tonelada contra o asfalto.',
  },
  {
    id: 'spa_microclimate',
    category: 'curiosidade',
    title: 'O Microclima de Spa',
    text: 'Com 7 km de extensão nas montanhas da Bélgica, Spa-Francorchamps é famoso por ter clima diferente em cada setor: pode chover forte na subida da Eau Rouge enquanto o trecho oposto permanece seco.',
  },
  {
    id: 'tire_temp_window',
    category: 'curiosidade',
    title: 'Janela Térmica dos Pneus',
    text: 'Pneus de competição atingem o pico de aderência entre 90 °C e 105 °C. Na primeira volta após sair dos boxes, compostos frios exigem frenagens mais progressivas até ganharem temperatura.',
  },
  {
    id: 'monza_temple_speed',
    category: 'curiosidade',
    title: 'O Templo da Velocidade',
    text: 'Em Monza, na Itália, as equipes reduzem ao máximo o ângulo das asas traseiras para diminuir o arrasto nas longas retas, mantendo o acelerador cravado em mais de 75% de toda a volta.',
  },
  {
    id: 'senna_suzuka_1988',
    category: 'curiosidade',
    title: 'Primeiro Título Mundial',
    text: 'Na temporada de 1988 pela McLaren, Ayrton Senna conquistou seu primeiro campeonato mundial de Fórmula 1 em Suzuka após uma recuperação histórica de 14º lugar até a vitória na chuva.',
  },
  {
    id: 'slipstream_effect',
    category: 'curiosidade',
    title: 'Vácuo nas Retas',
    text: 'Seguir de perto a traseira de outro carro cria um corredor de baixa pressão do ar — o vácuo (slipstream) — que reduz a resistência aerodinâmica e eleva a velocidade final para preparar a ultrapassagem.',
  },
  {
    id: 'tip_trail_braking',
    category: 'jogabilidade',
    title: 'Frenagem Progressiva (Trail Braking)',
    text: 'Comece a frenagem forte com as rodas alinhadas e alivie o pedal gradualmente ao entrar na tangência da curva para evitar travamento e manter estabilidade.',
    keyHint: 'S / ↓',
  },
  {
    id: 'tip_slipstream_overtake',
    category: 'jogabilidade',
    title: 'Vácuo Aerodinâmico Puro',
    text: 'Aproxime-se da traseira do carro à frente nas retas principais para reduzir a resistência do ar, ganhar velocidade final e preparar a freada por dentro.',
  },
  {
    id: 'tip_pit_strategy',
    category: 'jogabilidade',
    title: 'Estratégia de Pit Stop',
    text: 'Monitore o desgaste dos pneus na telemetria e pressione B antes da reta dos boxes para solicitar parada, trocar compostos e recuperar rendimento.',
    keyHint: 'B',
  },
  {
    id: 'tip_wet_braking',
    category: 'jogabilidade',
    title: 'Pilotagem na Chuva',
    text: 'Em circuitos molhados ou sob neblina, antecipe o ponto de freada e evite acelerar de forma brusca sobre poças de água parada ou zebras escorregadias.',
  },
  {
    id: 'tip_camera_views',
    category: 'jogabilidade',
    title: 'Alternância de Câmeras',
    text: 'Pressione C durante a corrida para escolher entre 5 ângulos de visão, incluindo Cockpit realista, T-Cam de transmissão e câmera baixa rente ao asfalto.',
    keyHint: 'C',
  },
  {
    id: 'tip_tire_management',
    category: 'jogabilidade',
    title: 'Gestão Térmica dos Pneus',
    text: 'Evite derrapagens excessivas para não superaquecer os compostos. Se a temperatura passar de 105 °C, sua aderência em curva cai rapidamente.',
  },
  {
    id: 'tip_garage_setup',
    category: 'jogabilidade',
    title: 'Acerto Aerodinâmico na Garagem',
    text: 'Ajuste a configuração do carro antes da corrida: priorize pressão aerodinâmica em Mônaco e Hungaroring, ou velocidade máxima em Monza e Spa.',
  },
  {
    id: 'tip_respawn',
    category: 'jogabilidade',
    title: 'Reposicionamento Rápido',
    text: 'Se sair da pista ou ficar preso em uma barreira de proteção, pressione R para alinhar o carro imediatamente de volta ao traçado principal.',
    keyHint: 'R',
  },
  {
    id: 'tip_racing_line',
    category: 'jogabilidade',
    title: 'Leitura do Traçado Ideal',
    text: 'Use toda a largura da pista antes da tangência: entre aberto, toque a zebra interna no ápice da curva e aproveite a área externa na aceleração.',
  },
];

export function pickRandomRacingTip(excludeId?: string): RacingTip {
  const pool =
    excludeId && RACING_TIPS.length > 1
      ? RACING_TIPS.filter((tip) => tip.id !== excludeId)
      : RACING_TIPS;
  const idx = Math.floor(Math.random() * pool.length);
  return pool[idx] || RACING_TIPS[0];
}
