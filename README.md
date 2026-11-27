# GP Legacy — Simulador de Fórmula 1

**GP Legacy** é um simulador/jogo de corrida de Fórmula 1 em 3D para navegador, desktop (Electron) e Android (Capacitor), construído com **React 19**, **TypeScript**, **Tailwind CSS** e **Three.js**.

---

## O que é o jogo

O jogo combina acessibilidade arcade com sistemas de simulação de corrida e progressão de carreira:

### Modos de Jogo
- **Corrida Rápida & Campeonato**: Grid com equipes de Fórmula 1 modernas (`CHARACTERS`), escolha de dificuldade da IA (`easy`, `medium`, `hard`, `professional`), nível de realismo (`arcade`, `balanced`, `simulator`) e 16 circuitos internacionais.
- **Modo História (Jornada de Ayrton Senna)**: 12 capítulos cronológicos interativos com prólogo narrado, paddock 3D explorável com NPCs (Engenheiro Chefe, Mecânico-Chefe, rivais e chefes de equipe), acertos de carro pré-corrida e carros fiéis às épocas:
  1. Infância e Início no Kart (Kart Brasil #47)
  2. Campeonatos de Kart e Mundial (Kart 100cc #12)
  3. Domínio na Fórmula Ford (Van Diemen FF1600/FF2000 #1)
  4. O Fenômeno da Fórmula 3 (Ralt RT3 #1)
  5. Chegada à Fórmula 1 — Mônaco 84 (Toleman TG184 #19)
  6. Anos na Lotus Preto e Ouro (Lotus 97T #12)
  7. McLaren MP4/4 & 1º Título Mundial (#12)
  8. Rivalidade com Alain Prost (McLaren MP4/5 #1)
  9. O Bicampeonato Mundial (McLaren MP4/5B #27)
  10. O Tri e o Milagre de Interlagos (McLaren MP4/6 #1)
  11. Temporadas de 1992 e 1993 (McLaren MP4/8 #8)
  12. Williams FW16 & O Legado Eterno (#2)
- **Minha Carreira (`MyCareer`)**: Criador de piloto 3D em close-up (rosto, cabelo, olhos, capacete, macacão, nacionalidade e número), evolução de atributos, contratos, patrocinadores, notícias, rivais e subida de categoria (Kart Nacional → Fórmula 4 → Fórmula 3 → Fórmula 2 → Fórmula 1).
- **Carros Lendários & Troféus**: Seleção de máquinas históricas, celebrações e galeria de conquistas.

### Circuitos Disponíveis (16 pistas)
Interlagos · Mônaco (Monte Carlo) · Donington Park (Chuva) · Suzuka GP · Monza · Silverstone GP · Spa-Francorchamps · Yas Marina (Abu Dhabi) · Red Bull Ring · Circuito das Américas (COTA) · Marina Bay (Singapura) · Hungaroring · Zandvoort GP · Imola · Circuito Gilles Villeneuve (Montreal) · Nürburgring GP.

### Mecânicas & Sistemas Técnicos
- **Física e Estratégia (`src/game/physicsEngine.ts`)**: Telemetria em tempo real, DRS, ERS/nitro, desgaste e temperatura de compostos (`soft`, `medium`, `hard`, `inter`, `wet`), consumo de combustível, clima e chuva dinâmica, bandeiras (`green`, `yellow`, `vsc`, `sc`), colisões e pit stops 3D com equipe de mecânicos animada.
- **Gráficos e Pós-Processamento (`src/game/graphicsProfile.ts`, `src/game/sceneryArchitecture.ts`)**: Perfis de qualidade (`very_low` até `ultra` e `custom`), resolução dinâmica até 4K, IBL direcional procedural, materiais PBR (`MeshStandardMaterial` / `MeshPhysicalMaterial`), `UnrealBloomPass` calibrado para luzes, faróis, faíscas e flashes, além de câmeras dinâmicas (`chase`, `low_chase`, `cockpit`, `tcam`, `far`) com vignette de velocidade e speed lines opcionais.
- **Cerimônias & Paddock 3D (`src/game/raceCeremony.ts`, `src/game/paddockWorld.ts`)**: Grid pré-corrida com mecânicos e engenheiros, pódio com troféus, fotógrafos com flash, champanhe e volta de vitória.
- **Áudio & Rádio (`src/audio/`)**: Síntese/efeitos sonoros de motor e pista (`soundManager.ts`), engenheiro de corrida (`raceEngineer.ts`) e narração (`narrator.ts`).
- **Contas & Backend (`server.ts`, `src/server/accountStore.ts`)**: Servidor Express integrado ao Vite em desenvolvimento e persistência de contas/progresso.

---

## Estrutura de Arquivos Principais

- `src/App.tsx`: Orquestração principal da UI, menus, showroom 360°, loop de renderização, câmeras de corrida e pós-processamento.
- `src/game/carBuilder.ts`: Construção 3D de carros (modernos e históricos `STORY_ERA_CARS`), texturas procedurais de pintura/carbono/pele/tecido, cabeças esculpidas, capacetes detalhados, mecânicos e animações de piloto (`updateDriverAnimation`).
- `src/game/trackBuilder.ts`: Geração dos 16 circuitos, barreiras, prédios/cenários, vegetação orgânica, carros estacionados e arquibancadas com torcedores animados.
- `src/game/sceneryArchitecture.ts`: Textura de ambiente IBL (`buildOutdoorEnvironmentTexture`), detalhes arquitetônicos, iluminação e materiais emissivos.
- `src/game/physicsEngine.ts`: Física veicular, IA dos adversários, voltas, colisões, clima e pit lane.
- `src/game/raceCeremony.ts`: Cerimônias 3D de pré-corrida e pódio.
- `src/game/paddockWorld.ts`: Ambiente 3D explorável do paddock e arquibancadas.
- `src/game/graphicsProfile.ts`: Perfis gráficos, DPR, sombras, Bloom e resolução dinâmica.
- `src/data/`: Dados de capítulos do Modo História (`storyChapters.ts`), Minha Carreira (`myCareerData.ts`) e dicas (`racingTips.ts`).
- `src/components/`: Telas de HUD, Paddock/Carreira, Criador de Piloto, Configurações, Pódio e Controles Virtuais mobile.

---

## Histórico Resumido de Mensagens e Melhorias

Consulte o arquivo [`HISTORICO_JOGO.md`](./HISTORICO_JOGO.md) para o histórico cronológico completo de mensagens desta sessão, incluindo:
1. Análise técnica inicial do projeto 3D.
2. Calibração de iluminação, IBL, materiais emissivos e `UnrealBloomPass`.
3. Acabamento procedural dos carros (normal/roughness maps, sombras de contato compostas e decalques integrados).
4. Separação visual entre carros históricos do Modo História (`STORY_ERA_CARS`) e grid moderno (`CHARACTERS`).
5. Câmeras dinâmicas de corrida (recuo/avanço longitudinal, roll em curvas, micro-vibração, motion vignette/speed lines) e rim light no showroom.
6. Refinamento de cenário próximo à pista (arbustos orgânicos, tufos de grama, fachadas de Mônaco/autódromo e carros estacionados em `ExtrudeGeometry`).
7. Rostos naturais esculpidos, olhos e bocas iluminados (sem `MeshBasicMaterial`), cabelos/capacetes detalhados e variedade de mecânicos e torcedores.
8. Reconstrução das 16 pistas com traçados reais (OpenStreetMap + altimetria 3D): concluídas **Interlagos**, **Mônaco**, **Donington Park GP**, **Suzuka GP** e **Monza GP** (eliminação verificada de montanhas na pista, terreno invadindo o asfalto e construções/árvores flutuando).

---

## Como Executar

**Pré-requisito:** Node.js

1. Instalar dependências:
   ```bash
   npm install
   ```
2. Configurar variáveis de ambiente em `.env.local` (usando `.env.example` como referência).
3. Rodar em modo de desenvolvimento (Express + Vite na porta 3000):
   ```bash
   npm run dev
   ```
4. Verificar tipagem e build de produção:
   ```bash
   npm run lint
   npm run build
   ```
5. Builds multiplataforma opcionais:
   - Android (Capacitor): `npm run build:android`
   - Windows (Electron): `npm run build:win`
