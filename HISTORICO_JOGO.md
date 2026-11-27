# Histórico de Mensagens e Documentação — Nitro Arcade 3D

Este documento registra **o que é o jogo** e o **histórico cronológico completo de mensagens e entregas** realizadas no desenvolvimento e refinamento visual do **Nitro Arcade 3D — Simulador de Fórmula 1**.

---

## 1. O que é o jogo

**Nitro Arcade 3D** é um simulador de Fórmula 1 e automobilismo em 3D (Web, Desktop via Electron e Mobile via Capacitor/Android) desenvolvido com **React 19 + TypeScript + Tailwind CSS + Three.js + Express**.

### Pilares do Projeto
- **Simulação e Corrida 3D**: 16 pistas internacionais recriadas com elevação, zebras, barreiras, pórticos luminosos, prédios de Mônaco e autódromos, vegetação e arquibancadas animadas.
- **Modo História (Ayrton Senna)**: 12 capítulos que acompanham a trajetória do Kart em Interlagos (1973), Mundial de Kart, Fórmula Ford e Fórmula 3 até Toleman (1984), Lotus (1985–87), McLaren (1988–93) e Williams (1994), com carros fiéis a cada época e paddock 3D interativo com NPCs.
- **Minha Carreira**: Sistema de criação de piloto em close-up 3D (formato do rosto, olhos, cabelo, capacete e macacão personalizáveis), evolução de atributos, contratos, patrocinadores, rivais e subida de categorias do Kart até a Fórmula 1.
- **Corrida Rápida, Campeonato e Carros Lendários**: Grid moderno com halo, pontões esculpidos, asas com aerofólio, composto visual dos pneus, além de garagem/showroom 360°, pódio 3D com fotógrafos/champanhe e replay.
- **Física, Estratégia e Áudio**: Desgaste e temperatura de pneus, DRS, ERS, pit stops 3D com equipe completa de mecânicos, bandeiras/Safety Car, chuva dinâmica, rádio do engenheiro de corrida e narração.

---

## 2. Histórico Cronológico de Mensagens e Alterações

### Etapa 1 — Análise Técnica do Projeto 3D (Sem alterações de código)
- **Pedido do usuário**: Analisar o projeto atual do jogo de F1 em 3D respondendo:
  1. Qual biblioteca 3D é usada e como os arquivos estão organizados.
  2. Onde são criados carros, cenários/pistas, iluminação e câmeras.
  3. Quais são os pontos visualmente mais fracos.
  4. Lista priorizada de melhorias com maior retorno visual e menor risco.
- **Resumo do diagnóstico**: Identificado uso de Three.js (`src/game/carBuilder.ts`, `trackBuilder.ts`, `sceneryArchitecture.ts`, `physicsEngine.ts`, `graphicsProfile.ts`, `raceCeremony.ts`, `paddockWorld.ts` e `App.tsx`) e mapeados ganhos prioritários em IBL/Bloom, texturas procedurais dos carros, fidelidade histórica dos carros do Modo História, dinâmica de câmeras, acabamento de cenário e humanização de pilotos/mecânicos/torcedores.

---

### Etapa 2 — Calibração Visual: Iluminação, Materiais e Bloom
- **Pedido do usuário**: Melhorar a calibração visual sem alterar física, colisões, IA ou lógica de corrida:
  1. Contraste direcional real ao IBL em `buildOutdoorEnvironmentTexture()` (`sceneryArchitecture.ts`), com sol quente forte, céu frio e piso refletivo.
  2. Calibrar `envMapIntensity` por material (lataria mais especular, asfalto seco mais fosco, carbono acetinado).
  3. Trocar `MeshBasicMaterial` de luzes de freio, faróis, LEDs, lâmpadas do pórtico e letreiros por `MeshStandardMaterial` com `emissive` e `emissiveIntensity > 1.2`.
  4. Ativar `UnrealBloomPass` suave (threshold ~0.92, intensidade ~0.25–0.38) também no perfil `"high"` em `graphicsProfile.ts`, mantendo desligado nos perfis baixos e mobile.
- **O que foi feito**: Calibração completa do mapa de ambiente, resposta especular diferenciada por superfície, conversão de emissores luminosos para PBR emissivo e ajuste do Bloom seletivo para luzes, faíscas e refletores sem estourar céu ou HUD.

---

### Etapa 3 — Acabamento Visual dos Carros (`buildCar3D` em `carBuilder.ts`)
- **Pedido do usuário**: Melhorar acabamento sem alterar geometria base nem pontos de ancoragem usados pelo `physicsEngine.ts`:
  1. Gerar por código (`CanvasTexture`) `normalMap`, `roughnessMap` e mapa de panel lines, entradas de ar, parafusos e sujeira sutil de corrida para pintura e carbono.
  2. Substituir o plano único de `contactShadow` por uma textura de sombra de contato composta (chassi + 4 pneus + asas) com recorte nítido sob o carro (visível no showroom, grid e pódio).
  3. Integrar decalques e patrocínios (`noseDecalMesh`, `sidePlate`) na textura da carenagem em vez de planos flutuantes.
- **O que foi feito**: Aplicado em 3 etapas sequenciais preservando dimensões e âncoras físicas, elevando a leitura de juntas, fibra de carbono e contato do carro com o solo.

---

### Etapa 4 — Revisão de `STORY_ERA_CARS` e `CHARACTERS` (`carBuilder.ts`)
- **Pedido do usuário**: Revisar listas sem mexer em física nem controles:
  - **Modo História (`STORY_ERA_CARS`)**: cada capítulo usa o carro da época (Toleman 1984, Lotus 1985–87, McLaren 1988–93, Williams 1994), sem halo e sem DRS, com asas, rodas e proporções de época e pinturas inspiradas nas reais.
  - **Corrida Rápida e Minha Carreira (`CHARACTERS`)**: grid moderno com halo, pontões esculpidos, asas detalhadas, pneus com cor do composto e pintura própria por equipe.
- **O que foi feito**: Reaproveitamento de `createLoftedBodyGeo`, `createSculptedSidepodGeo` e `createAirfoilWingGeo` com diferenciação histórica fiel entre eras clássicas e Fórmula 1 moderna.

---

### Etapa 5 — Câmeras de Corrida e Rim Light de Showroom (`App.tsx`)
- **Pedido do usuário**: Melhorar câmeras de corrida (~linhas 3490–3638) sem alterar física, e reforçar rim light no menu/showroom:
  - Recuo longitudinal na aceleração e avanço na freada.
  - Leve *roll* em curvas rápidas.
  - Micro-vibração proporcional à velocidade e passagem sobre zebras.
  - Efeito sutil de *motion vignette* e *speed lines* em alta velocidade, com opção de desligar nas configurações.
  - Rim light reforçada para destacar as linhas da carenagem no menu e showroom.
- **O que foi feito**: Comportamento cinematográfico de câmera acoplado apenas à leitura visual de velocidade/aceleração/direção/zebra, opção de ativar/desativar efeitos de velocidade e iluminação de recorte aprimorada na garagem.

---

### Etapa 6 — Refinamento do Cenário Próximo à Pista (`trackBuilder.ts` / `sceneryArchitecture.ts`)
- **Pedido do usuário**: Melhorar o entorno mantendo exatamente os mesmos `buildingColliders`:
  - **Arbustos**: trocar `IcosahedronGeometry(0.85, 1)` por agrupamentos orgânicos com *vertex jitter* e mais tufos de grama.
  - **Prédios de Mônaco e do autódromo**: adicionar beirais, vigas, chanfros e detalhes de fachada.
  - **Carros estacionados**: substituir blocos de `BoxGeometry` por perfil aerodinâmico com `ExtrudeGeometry` instanciada.
- **O que foi feito**: Evolução de folhagem, arquitetura urbana/autódromo e frota estacionada sem alterar nenhum colisor de pista.

---

### Etapa 7 — Pilotos, Capacete, Mecânicos e Torcedores para Close-ups (`carBuilder.ts`, `raceCeremony.ts`, `trackBuilder.ts`, `paddockWorld.ts`)
- **Pedido do usuário**: Melhorar `buildRealisticHumanHead` e `buildDriverShowcase3D` para close-ups no criador de piloto, pódio e vitória:
  - Rostos mais naturais, formas orgânicas, olhos e boca em material com iluminação (sem `MeshBasicMaterial`), cabelo e capacete mais detalhados.
  - Manter hierarquia de grupos (`headGroup`, `armL`, `armR`, etc.) e nomes usados por `updateDriverAnimation()` e `raceCeremony.ts`.
  - Torcedores e mecânicos com maior variedade de corpo e roupa.
- **O que foi feito**:
  - Escultura facial orgânica (`createSculptedHeadGeometry`, `createSculptedNoseGroup`), textura de pele/tecido/cabelo/íris, olhos em `MeshPhysicalMaterial`, bocas iluminadas (`MeshStandardMaterial`), 5 estilos de cabelo e capacete com queixeira, entradas de ar, spoiler e viseira óptica.
  - Preservação integral de `headGroup`, `armL`, `armR`, `browL`, `browR`, `mouthNeutral`, `mouthSmile`, `mouthSpeak`, `visorPivot`, `victoryFistPivot` e `curledFingersGroup`.
  - 6 perfis variados de mecânicos no pit stop, equipe de pódio/pré-corrida com portes físicos (`lean`, `athletic`, `stocky`) e roupas distintas, flash dos fotógrafos em `MeshStandardMaterial` e arquibancadas de pista/paddock com múltiplos arquétipos de torcedores (portes, posturas, camisetas, moletons, jaquetas, calças, cabelos, gorros e bonés).

---

### Etapa 8 — Registro do Histórico e Descrição do Jogo nos Arquivos
- **Pedido do usuário**: *"eu quero q você coloque o histórico de mensagens e oq e o jogo no arquivos do jogo"*
- **O que foi feito**: Atualização completa de `README.md` e criação deste arquivo `HISTORICO_JOGO.md` na raiz do projeto documentando o que é o jogo, sua arquitetura e o histórico cronológico completo de mensagens e implementações.

---

### Etapa 9 — Reconstrução Real das 16 Pistas: Interlagos, Mônaco e Donington Park
- **Mensagens do usuário**:
  - *"Pushe o histórico de mensagens nos arquivos do jogo. E estamos fazendo melhorias nas pistas, deixando igual na vida real, há 16 pistas."*
  - *"Fizemos Interlagos e Mônaco. A Próxima pista da lista: Donington Park"*
- **Status do projeto das 16 pistas reais**:
  1. **Interlagos (`interlagos`)** — ✅ Concluída com traçado real (3,44 km em escala 0.80, sentido anti-horário fiel e elevação 3D da Subida dos Boxes, S do Senna, Curva do Sol, Descida do Lago, Ferradura, Laranjinha, Pinheirinho, Bico de Pato e Junção).
  2. **Mônaco (`monaco`)** — ✅ Concluída com traçado real (3,32 km em escala 1:1 via OpenStreetMap / FIA `mc-1929.geojson`, elevação 3D de Sainte Dévote até Cassino, Hairpin Fairmont, Túnel, Piscina e Rascasse).
  3. **Donington Park (`donington`)** — ✅ Concluída nesta etapa (`src/game/trackBuilder.ts` e `src/game/sceneryArchitecture.ts`):
     - Adicionada a `REAL_LAYOUT_TRACKS` com 123 pontos de controle extraídos do traçado real oficial no OpenStreetMap (Relation `51165 — Donington Park Grand Prix`, ~4,00 km em escala 1:1, sentido horário).
     - Preserva fielmente todos os setores reais: **Wheatcroft Straight**, **Redgate**, **Hollywood**, a descida acentuada das **Craner Curves**, **Old Hairpin**, **Starkey's Bridge**, subida por **Schwantz Curve**, **McLeans** e **Coppice**, **Starkey's Straight**, chicane **Fogarty's (Foggy Esses)**, **Melbourne Loop** com o **Melbourne Hairpin** e retorno por **Goddards**.
     - Altimetria 3D fiel (~19,5 m de desnível do topo de Coppice/Wheatcroft ao vale de Old Hairpin e Starkey's Bridge) com reta principal nivelada para o grid de 20 carros e pit lane no lado real sul/externo da Wheatcroft Straight.
     - Arquibancadas posicionadas nas curvas reais (Start/Finish, Hollywood/Redgate, Craner Curves, McLeans e Melbourne Hairpin), Arco Dunlop alinhado exatamente sobre a **Starkey's Bridge** (`t = 0.305`) e Clubhouse britânico reposicionado com folga limpa na área interna de Redgate/Wheatcroft (`t = 0.045`).
     - Largura calibrada (`roadWidth: 16`) evitando qualquer pinçamento nas zebras internas do Melbourne Hairpin e de Fogarty's.
  4. **Suzuka GP (`suzuka`)** — ✅ Concluída na Etapa 10 abaixo.
  5. **Monza (`monza`)** — ✅ Concluída na Etapa 11 abaixo.
  6–16. **Próximas pistas na fila**: Silverstone, Spa-Francorchamps, Yas Marina, Red Bull Ring, COTA, Marina Bay, Hungaroring, Zandvoort, Imola, Montreal e Nürburgring.

---

### Etapa 10 — Suzuka GP Real (Cruzamento em 8) & Eliminação dos 3 Bugs de Terreno/Cenário
- **Pedidos do usuário**:
  - Avançar para a 4ª pista da lista (**Suzuka GP**) mantendo fidelidade ao traçado real.
  - Garantir que não ocorram três bugs em nenhuma das pistas atualizadas (**Interlagos, Mônaco, Donington Park e Suzuka**):
    1. Montanhas no meio da pista.
    2. O terreno entrar dentro da pista.
    3. Casas, prédios e estruturas flutuando.
- **O que foi feito (`src/game/trackBuilder.ts` e `src/game/sceneryArchitecture.ts`)**:
  - **Suzuka GP (`suzuka`) 1:1**: Adicionada a `REAL_LAYOUT_TRACKS` com 193 pontos de controle extraídos do traçado oficial no OpenStreetMap (~5,80 km, escala 1:1), contemplando Reta Principal, Curvas 1/2, Esses em subida, Dunlop, Degner 1 e 2, Hairpin, Spoon, 130R, Chicane Casio e **cruzamento real em "8"** (passagem inferior em `y = 2,0 m` e viaduto/ponte superior em `y = 12,2 m`, com viga caixão inferior e 4 pilares de concreto posicionados fora das barreiras da pista inferior).
  - **Eliminação de montanhas na pista e morros no infield**: Exportação de `isPointInTrackLoop` (suportando traçados simples e cruzamentos em "8"), anel de montanhas afastado com raio dinâmico + checagem de 9 pontos da base contra `isPointInTrackLoop` e distância mínima segura, além de contenção de morros de terreno dentro do *infield*.
  - **Eliminação de invasão do terreno na pista**: Margem de nivelamento ampliada (`flatMargin = 26 m`, `slopeGuard = 85 m`), rebaixamento sincronizado às bordas baixas de *banking*, corredor dos boxes incluído na máscara, malha de terreno com distribuição mais densa (`mapCoord` expoente `1.18`, até `200` segmentos) e supressão de saias de aterro sobre o viaduto de Suzuka.
  - **Eliminação de casas e estruturas flutuantes**: Amostragem de relevo em grade de 9 pontos (`sampleFootprintTerrainRange`), ancoragem ao nível do solo com fundações profundas (`24–48 m`) em prédios de Mônaco (mantendo portais/toldos no térreo), arquibancadas, cabines de fiscais, placas, postes, árvores, prédios de box, pódio e marcos icônicos (Roda-Gigante de Suzuka, Clubhouse de Donington, torres de Interlagos).
  - **Verificação geométrica automatizada**: Varredura 3D direta nas malhas geradas nos perfis `very_low` e `high` de Interlagos, Mônaco, Donington e Suzuka confirmando `0` invasões de terreno na pista/pit, `0` montanhas/picos no traçado, `0` estruturas flutuantes e `10,2 m` de vão livre no cruzamento de Suzuka.
  - **Próxima pista da lista (#5)**: **Monza (Templo da Velocidade)**.

---

### Etapa 11 — Monza Real 1:1 (*Templo da Velocidade*) & Blindagem Final de Terreno/Vegetação
- **Pedido do usuário**: *"Pode fazer mais vê se n deixa esses bugs acontecer"* — avançar para a 5ª pista (**Monza**) mantendo zero ocorrência dos 3 bugs (montanhas na pista, terreno invadindo a pista e casas/objetos/árvores flutuando).
- **O que foi feito (`src/game/trackBuilder.ts` e `src/game/sceneryArchitecture.ts`)**:
  - **Monza GP (`monza`) 1:1**: Adicionada a `REAL_LAYOUT_TRACKS` com 217 pontos de controle extraídos do traçado oficial no OpenStreetMap (`it-1922.geojson`, ~5.788 m em escala 1:1), contemplando **Reta Principal (Rettifilo)**, **Variante del Rettifilo (Chicane 1)**, **Curva Grande**, **Variante della Roggia**, **Curva di Lesmo 1 e 2**, **Retão do Serraglio**, **Variante Ascari** e **Curva Alboreto (Parabolica)**, além da altimetria real do Parco di Monza (`1,6 m` a `11,2 m` em Lesmo) e `roadWidth: 16` com folga mínima superior a 22 m entre trechos não adjacentes.
  - **Arquibancadas e Anel Oval Histórico (`Sopraelevata Sud`)**: Slots de arquibancadas posicionados nas curvas reais de Monza; viaduto histórico de concreto inclinado reposicionado fora da **Curva Alboreto (Parabolica)** com guardas de `isPointInTrackLoop` e distância mínima de segurança, além de pilares aprofundados (`48 m`) para ancoragem firme no relevo.
  - **Eliminação de valas de Voronoi e ancoragem exata na malha 3D (`sampleTerrainMeshHeight` / `sampleTerrainMeshFootprintRange`)**:
    - Suavização de `nearestY` em `computeTrackTerrainPointY` para eliminar descontinuidades abruptas em chicanes com inversão de *banking* (como a Variante del Rettifilo).
    - Indexação da grade do terreno diretamente em `buildTrackTerrainMesh` permitindo amostragem baricêntrica exata `O(log segs)` sobre os triângulos efetivamente renderizados (inclusive em `very_low`).
    - Ancoragem unificada de árvores, pinheiros, palmeiras, ciprestes, arbustos, prédios/paddock, cabines de fiscais, placas de distância, arquibancadas, Arco Dunlop (novos pilares tubulares de fundação em Donington) e afastamento de árvores/arbustos da borda do lago cenográfico.
  - **Verificação geométrica automatizada (5 pistas × 2 perfis)**: Varredura 3D nas malhas de **Interlagos, Mônaco, Donington Park, Suzuka e Monza** nos perfis `very_low` e `high` confirmando `roadClip = 0`, `pitClip = 0`, `mtns = 0`, `infield = 0`, `floating = 0` e `colGaps = 0`.
  - **Próxima pista da lista (#6)**: **Silverstone GP (`silverstone`)**.

---

### Etapa 12 — Silverstone GP Real 1:1 (*Home of British Motor Racing*)
- **Pedidos do usuário**:
  - *"Puxe o histórico de conversa nos arquivos do jogo. E estamos refazendo os circuitos Próxima pista da lista (#6): Silverstone GP (silverstone)."*
  - *"E para ficar igual a pista na vida real"*
- **O que foi feito (`src/game/trackBuilder.ts` e `src/game/sceneryArchitecture.ts`)**:
  - **Silverstone GP (`silverstone`) 1:1**: Adicionada a `REAL_LAYOUT_TRACKS` com **268 pontos de controle** extraídos do traçado oficial de Grande Prêmio (`Silverstone.csv` / `gb-1948.geojson`, **~5.887 m** em escala 1:1, sentido horário), iniciando na **Hamilton Straight** (`t = 0` nivelado em `y = 2,00 m` para o grid de 20 carros e pit lane completo) e percorrendo todas as 18 curvas reais: **Abbey**, **Farm Curve**, **Village**, **The Loop**, **Aintree**, **Wellington Straight**, **Brooklands**, **Luffield**, **Woodcote**, **National Pit Straight**, **Copse**, **Maggotts–Becketts–Chapel**, **Hangar Straight**, **Stowe**, **Vale** e **Club**.
  - **Altimetria e inclinação fiéis de aeródromo britânico**: Perfil 3D suave entre o vale de **Vale** (`1,25 m`) e os setores mais elevados de **Copse / Becketts / Chapel** (`9,35–11,20 m`), `roadWidth: 16` e `bankingFactor: 0.06` preservando a característica plana da pista sem inclinações exageradas na Hamilton Straight nem pinçamento interno em **The Loop**.
  - **Arquibancadas e Marcos Icônicos de Silverstone**:
    - Todas as **11 arquibancadas** posicionadas nas curvas reais (**Hamilton Straight / Start-Finish**, **Abbey**, **Village**, **Luffield**, **Woodcote**, **Copse**, **Maggotts–Becketts**, **Stowe** e **Club**).
    - **Silverstone Wing** atrás da Hamilton Straight (`t = 0.962`) orientado paralelamente à reta com cobertura dupla em asa de gaivota e fundação profunda (`28 m`).
    - **Hangares gêmeos históricos da RAF Silverstone e Torre de Controle** ao longo da **Hangar Straight** (`t = 0.730`), com portas voltadas para a reta e base ancorada no relevo.
    - **8 turbinas eólicas de horizonte** posicionadas dinamicamente fora do perímetro do circuito com checagem `isPointInTrackLoop`, distância mínima de segurança e torres ancoradas `-24 m` abaixo do solo.
  - **Verificação geométrica automatizada**: Varredura 3D direta nas malhas de Silverstone (`high`, `very_low` e era clássica `1982` do Modo História) + checagem de regressão em Interlagos, Mônaco, Donington Park, Suzuka e Monza confirmando `roadClip = 0`, `pitClip = 0`, `infieldMtns = 0`, `floatBases = 0`, `11/11` arquibancadas e `2/2` complexos principais posicionados.
  - **Próxima pista da lista (#7)**: **Spa-Francorchamps (`spa`)**.

---

### Etapa 13 — Spa-Francorchamps Real 1:1 (*Circuito das Ardenas*)
- **Pedidos do usuário**:
  - Avançar para a 7ª pista da lista (**Spa-Francorchamps / `spa`**) com traçado fiel ao circuito real.
  - Manter requisito estrito de **zero ocorrências** dos 3 bugs: sem montanhas no meio da pista/*infield*, sem terreno invadindo a pista/*pit*, e sem casas, arquibancadas ou estruturas flutuantes.
- **O que foi feito (`src/game/trackBuilder.ts` e `src/game/sceneryArchitecture.ts`)**:
  - **Spa-Francorchamps GP (`spa`) 1:1**: Adicionada a `REAL_LAYOUT_TRACKS` com **193 pontos de controle** extraídos do traçado oficial de Grande Prêmio (`Spa.csv` / `be-1925.geojson`, **~6.988 m** em escala 1:1, sentido horário), iniciando na reta dos boxes de F1 (`t = 0` nivelado em `y = 4,50 m` para o grid de 20 carros e pit lane completo) e percorrendo todas as 19 curvas reais: **La Source**, **Reta Endurance**, **Eau Rouge**, **Raidillon**, **Kemmel Straight**, **Les Combes**, **Malmedy**, **Bruxelles (Rivage)**, **Speaker's Corner**, **Pouhon**, **Fagnes**, **Campus**, **Stavelot**, **Paul Frère**, **Blanchimont** e **Chicane Bus Stop**.
  - **Altimetria real das Ardenas (~41 m de desnível)**: Perfil 3D suave e contínuo descendo da reta principal (`4,50 m`) e La Source (`6,20 m`) até o vale do riacho de **Eau Rouge** (`1,20 m`), subindo o paredão de **Raidillon** (`38,50 m`) até o platô de **Les Combes** (`42,00 m`), descendo por **Pouhon** (`22,50 m`) e **Stavelot** (`7,50 m`) e retornando por **Blanchimont** (`8,00 m`) até a **Bus Stop** (`4,50 m`). Largura calibrada (`roadWidth: 16`, `bankingFactor: 0.1`) evitando pinçamento nas curvas fechadas de La Source e Bus Stop e mantendo o setor de largada plano.
  - **Arquibancadas e Marcos Icônicos de Spa**:
    - Todas as **10 arquibancadas** posicionadas em trechos reais (**Reta Principal / Gold 1**, **La Source**, **Reta Endurance**, **Eau Rouge Gold**, **Raidillon**, **Les Combes**, **Bruxelles**, **Pouhon** e **Blanchimont**).
    - **Chalé das Ardenas** (`t = 0.235`, flanco da Kemmel Straight) com embasamento em pedra (`46 m`), **Torre Eau Rouge** (`t = 0.128`, mirante externo do Raidillon ajustado além da área de escape para garantir posicionamento limpo com fundação de `54 m`) e **Paddock Endurance Spa** (`t = 0.962`, complexo de mídia e controle de corrida com fundação de `38 m`).
  - **Blindagem contra lago genérico na reta Endurance**: Exclusão do lago procedural genérico em `(-140, 195)` para `spa` tanto na malha de água/exclusão de árvores (`trackBuilder.ts`) quanto no rebaixamento `waterSink` de terreno (`sceneryArchitecture.ts`), pois a reta Endurance passa a `24,6 m` dessa coordenada no layout 1:1.
- **Verificação geométrica automatizada**: Varredura 3D direta em **Spa-Francorchamps** (`high` e `very_low`) + checagem de regressão nas 6 pistas anteriores (**Interlagos, Mônaco, Donington Park, Suzuka, Monza e Silverstone**) confirmando `roadClip = 0`, `pitClip = 0`, `flippedRoad = 0`, `infieldMtns = 0`, `colFloats = 0`, `10/10` arquibancadas e `3/3` marcos icônicos de Spa devidamente ancorados no terreno.
- **Próxima pista da lista (#8)**: **Yas Marina (`yas_marina`)**.

---

### Etapa 14 — Yas Marina GP Real 1:1 (*Circuito Noturno de Abu Dhabi*)
- **Pedido do usuário**: Avançar para a 8ª pista da lista (**Yas Marina / `yas_marina`**) com traçado fiel ao circuito real e **zero ocorrências** dos 3 bugs (sem montanhas na pista/*infield*, sem terreno entrando na pista/*pit* e sem casas, arquibancadas ou estruturas flutuando).
- **O que foi feito (`src/game/trackBuilder.ts` e `src/game/sceneryArchitecture.ts`)**:
  - **Yas Marina GP (`yas_marina`) 1:1**: Adicionada a `REAL_LAYOUT_TRACKS` com **212 pontos de controle** extraídos do traçado moderno oficial de Grande Prêmio pós-2021 (`ae-2009.geojson`, **~5.289 m** em escala 1:1, sentido **anti-horário**, 16 curvas), iniciando na reta principal nivelada (`t = 0`, `y = 2,00 m`) com boxes no lado interno esquerdo real, passando por **Curva 1**, subida da **Abu Dhabi Hill** (`Curvas 2–4`, até `7,20 m`), **North Hairpin (Curva 5)**, **reta oposta de 1,2 km**, chicane **Curvas 6–7** (com ajuste fino do ápice garantindo `0` triângulos invertidos), **curva parabólica inclinada Marsa Corner (Curva 9)**, setor da **Marina / W Hotel (Curvas 10–15)** e retorno à reta principal pela **Curva 16**. Largura calibrada (`roadWidth: 16`, `bankingFactor: 0.08`).
  - **Arquibancadas e Marcos Icônicos de Yas Marina**:
    - Todas as **9 arquibancadas** posicionadas nos setores reais (**Main Straight Leste/Oeste**, **Curva 1/2**, **North Hairpin**, **West / Reta Oposta**, **Aproximação Marsa**, **Marsa Corner**, **Marina Harbour** e **Curva 15**).
    - **Ponte W Abu Dhabi Hotel (`t = 0.812`)** reposicionada sobre o setor do Hotel (Curvas 12–14) com 3 arcos luminosos ciano em LED e torres de vidro cilíndricas aterradas com fundação profunda (`-22 m` abaixo do solo).
    - **Torre Shams Yas** (`t = 0.992`, atrás do Paddock Principal) e **Yacht Club Yas Marina** (`t = 0.745`, voltado para o canal da Marina), ativados também no ramo noturno via `buildCircuitSignatureLandmarks` e ancorados com fundações de `36 m`.
    - **Bacia Náutica de Yas Marina** em `(165, -3.5, 425)` com folga de `132,1 m` da pista, equipada com **4 superiates** ancorados na água e proteção anti-palmeiras dentro da água/bacia (`dist < 95 m` / `palmY < -0.5`), além de anel de arranha-céus reposicionado para o perímetro externo real de `1,75 km`.
- **Verificação geométrica automatizada**: Varredura 3D direta em **Yas Marina** (`high` e `very_low`) + checagem de regressão nas pistas anteriores (**Marina Bay, Spa-Francorchamps, Silverstone e Monza**) confirmando `flippedRoad = 0`, `roadClip = 0`, `pitClip = 0`, `infieldMtns = 0`, `colFloats = 0`, `9/9` arquibancadas e `3/3` marcos principais posicionados.
- **Próxima pista da lista (#9)**: **Red Bull Ring (`red_bull_ring`)**.

---

### Etapa 15 — Red Bull Ring Real 1:1 (*Spielberg / Alpes da Estíria*)
- **Pedido do usuário**: Avançar para a 9ª pista da lista (**Red Bull Ring / `red_bull_ring`**) com traçado fiel ao circuito real na Áustria e **zero ocorrências** dos 3 bugs (sem montanhas na pista/*infield*, sem terreno entrando na pista/*pit* e sem casas, pórticos, arquibancadas ou estruturas flutuando).
- **O que foi feito (`src/game/trackBuilder.ts` e `src/game/sceneryArchitecture.ts`)**:
  - **Red Bull Ring GP (`red_bull_ring`) 1:1**: Adicionada a `REAL_LAYOUT_TRACKS` com **156 pontos de controle** extraídos do traçado oficial de Grande Prêmio (`Spielberg.csv` / `at-1969.geojson`, **~4.303 m** em escala 1:1, sentido **horário**), iniciando na reta principal dos boxes nivelada (`y = 4,00 m`) para o grid de 20 carros e percorrendo todas as curvas reais: **Curva 1 (Niki Lauda Kurve)** em forte subida, **Curva 2 (reta curva em ascensão)**, **Curva 3 (Remus Hairpin)** no ponto mais alto do circuito (`44,00 m`), longa descida pela reta para a **Curva 4 (Rauch)** (`22,50 m`), dupla sequência para a esquerda de **Curva 6** e **Curva 7 (Schlossgold)** (`19,20 m`), retorno rápido pela **Curva 9 (Wurth / Rindt)** (`14,50 m` → `6,20 m`) e entrada final na reta dos boxes (**Curva 10**). Largura calibrada (`roadWidth: 16`, `bankingFactor: 0.1`) evitando pinçamento no hairpin Remus e preservando as 10 curvas oficiais.
  - **Altimetria alpina fiel (~40 m de desnível)**: Subida contínua de `4,00 m` na largada até `44,00 m` no hairpin de Remus e descida fluida pelo setor interno dos Alpes da Estíria, com `flippedRoad = 0` em toda a extensão.
  - **Arquibancadas e Marcos Icônicos de Red Bull Ring**:
    - Todas as **8 arquibancadas** posicionadas nos setores reais (**Reta Principal / Start-Finish**, saída da **Curva 1**, **Subida / Remus**, **Schlossgold / Infield**, **Wurth Kurve** e **Rindt Kurve**).
    - **Pórtico Red Bull Ring (`t = 0.32`)** em arco tubular vermelho e dourado transpondo a pista logo após a saída de Remus, com alinhamento vertical em `rotation.y`, pilares profundos (`28 m`) e colisores de base ancorados diretamente no relevo (`terrainRange minY`).
    - **Chalé Alpino Estíria (`t = 0.58`)** na borda da pista com embasamento em pedra de `40 m` e **Escultura Monumental do Touro Metálico (`t = 0.175`)** com auréola dourada voltada para a subida entre a Curva 1 e Remus (`38 m` de fundação), ambos livres das áreas de escape e com rotação corrigida.
- **Verificação geométrica automatizada**: Varredura 3D direta em **Red Bull Ring** (`high` e `very_low`) + checagem de regressão nas 8 pistas anteriores (**Interlagos, Mônaco, Donington Park, Suzuka, Monza, Silverstone, Spa-Francorchamps e Yas Marina**) confirmando `flippedRoad = 0`, `roadClip = 0`, `pitClip = 0`, `infieldMtns = 0`, `colFloats = 0`, `8/8` arquibancadas e `3/3` marcos icônicos posicionados no relevo alpino.
- **Próxima pista da lista (#10)**: **Circuit of the Americas — COTA (`cota`)**.

---

### Etapa 16 — Circuit of the Americas — COTA Real 1:1 (*Austin / Texas*)
- **Pedido do usuário**: *"Pode fazer mais só com os requisitos"* — avançar para a 10ª pista da lista (**COTA / `cota`**) mantendo fidelidade 1:1 ao traçado real de Austin e **zero ocorrências** dos 3 bugs (sem montanhas na pista/*infield*, sem terreno entrando na pista/*pit* e sem casas, pórticos, arquibancadas, torres ou árvores flutuando).
- **O que foi feito (`src/game/trackBuilder.ts` e `src/game/sceneryArchitecture.ts`)**:
  - **COTA GP (`cota`) 1:1**: Adicionada a `REAL_LAYOUT_TRACKS` com **191 pontos de controle** extraídos do traçado oficial de Grande Prêmio (`Austin.csv` / `us-2012.geojson`, **~5.473 m** em escala 1:1, sentido **anti-horário**, 20 curvas), iniciando na reta principal nivelada (`y = 3,50 m`) com boxes no lado esquerdo interno real, subindo a icônica rampa de **+35 m até o topo cego da Curva 1 ("Big Red", `38,50 m`)**, descendo pelos **Esses (Curvas 2–6)** inspirados em Silverstone, passando pelas **Curvas 7–10** até o vale do **Hairpin da Curva 11 (`4,50 m`)**, percorrendo o **retão oposto de 1 km** até a freada da **Curva 12**, o **Setor do Estádio (Curvas 13–15)**, a **curva tripla ao redor da Torre (Curvas 16–18)** e a entrada para a reta dos boxes pelas **Curvas 19–20**. Largura calibrada (`roadWidth: 16`, `bankingFactor: 0.1`) evitando qualquer pinçamento nos hairpins.
  - **Arquibancadas e Marcos Icônicos de COTA**:
    - Todas as **10 arquibancadas** posicionadas nos setores reais (**Reta Principal**, **Topo da Curva 1 Big Red**, **Esses**, **Curva 9**, **Curva 11**, **Curva 12**, **Setor do Estádio Curva 15** e **Curva 19**).
    - **Torre de Observação COTA (`t = 0.788`)** reposicionada para o centro do *infield* (Grand Plaza entre as **Curvas 16–18**), reconstruída com agulha afilada, deck panorâmico envidraçado, véu estrutural com 4 nervuras tubulares vermelhas em `TubeGeometry` e fundação de `40 m` ancorada em `terrainRange minY`.
    - **Pórtico Texas Tricolor (`t = 0.520`)** sobre a reta oposta do DRS com alinhamento vertical em `rotation.y`, pilares profundos de `30 m` e colisores ancorados diretamente no relevo (`terrainRange minY`).
    - **Anfiteatro COTA (`t = 0.755`)** na Grand Plaza interna das Curvas 15–16 com concha acústica arqueada e embasamento de `40 m`, além da remoção do lago genérico na paisagem seca texana (`themeId !== 'cota'`).
- **Verificação geométrica automatizada**: Varredura 3D direta em **COTA** (`high` e `very_low`) + checagem de regressão nas pistas anteriores (**Red Bull Ring, Yas Marina, Spa-Francorchamps e Silverstone**) confirmando `flippedRoad = 0`, `roadClip = 0`, `pitClip = 0`, `infieldMtns = 0`, `colFloats = 0`, `treeFloats = 0`, `10/10` arquibancadas e `3/3` marcos icônicos posicionados no relevo do Texas.
- **Próxima pista da lista (#11)**: **Marina Bay — Singapura (`marina_bay`)**.

---

### Etapa 17 — Marina Bay — Singapura Real 1:1 (*Circuito Noturno de Rua*)
- **Pedido do usuário**: *"Puxe o histórico das conversas no arquivos do jogo e continua refazendo as pistas igual na vida real"* — avançar para a 11ª pista da lista (**Marina Bay / `marina_bay`**) mantendo fidelidade 1:1 ao traçado moderno de Singapura e **zero ocorrências** dos 3 bugs (sem montanhas na pista/*infield*, sem terreno entrando na pista/*pit* e sem prédios, arquibancadas, torres ou palmeiras flutuando).
- **O que foi feito (`src/game/trackBuilder.ts` e `src/game/sceneryArchitecture.ts`)**:
  - **Marina Bay GP (`marina_bay`) 1:1**: Adicionada a `REAL_LAYOUT_TRACKS` com **193 pontos de controle** extraídos do traçado oficial pós-2023 (`sg-2008.geojson`, **~4.940 m** em escala 1:1, sentido **anti-horário**, 19 curvas), iniciando na **Republic Blvd / Pit Straight** nivelada (`y = 2,00 m`) com boxes no lado esquerdo interno real, percorrendo **Sheares (Curvas 1–3)**, **Raffles Boulevard (Curva 5)**, **Memorial (Curva 7)**, **Stamford / Padang (Curvas 8–10)**, **Anderson Bridge (Curva 13)** com elevação urbana suave até `3,87 m`, o retão da **Esplanade Waterfront Drive (Curvas 14–15)** eliminando a antiga chicane do estádio e o novo trecho direto até **Bayfront / Helix Bridge (Curva 16–17)** e entrada do **Singapore Flyer / Pit Entry (Curvas 18–19)**. Largura calibrada (`roadWidth: 16`, `bankingFactor: 0.06`) com curvatura suavizada nas Curvas 8 e 16 evitando qualquer pinçamento ou triângulo invertido.
  - **Arquibancadas e Marcos Icônicos de Singapura (100% ancorados no terreno)**:
    - Todas as **11 arquibancadas** posicionadas nos setores reais (**Pit Straight / Start-Finish**, **Sheares T1–2**, **Raffles Blvd T5**, **Memorial T7**, **Padang T9–10**, **Anderson/Connaught T13**, **Esplanade T14–15**, **Bayfront/Helix T16–17** e **Flyer T18–19**).
    - **Marina Bay Sands**: 3 torres icônicas com espinhas luminosas ciano, pódio aterrado e o **SkyPark em balanço com Piscina Infinita** iluminada (`(-1024, -546)`).
    - **Singapore Flyer**: roda-gigante noturna animada (`wheelPivot.rotation.z`) com aro luminoso de 28 m de raio, 28 cápsulas emissivas, pórtico em A e terminal aterrado (`(-405, -149)`).
    - **ArtScience Museum**: flor de lótus com 10 pétalas brancas iluminadas e espelho d'água na base (`(-775, -560)`).
    - **Helix Bridge**: ponte dupla em hélice ciano/magenta atravessando o canal da baía com pilares submersos (`(-558, -427)`).
    - **The Float @ Marina Bay**: arquibancada multicolorida à beira da baía voltada para a água com cobertura, torres de refletores e balsa apoiada em estacas profundas (`-18 m`) dentro da bacia hidrográfica (`(-430, -634)`).
    - **Esplanade Theatres ("Durians")**: duas cúpulas texturizadas em champanhe com foyer iluminado (`(-264, -949)`).
  - **Bacia de Marina Bay, Skyline Noturno e Remoção de Montanhas**: Remoção das montanhas rochosas (`mountainCount = 0`), adição da função `isMarinaBayHarborWater` rebaixando a baía real (`-4,8 m`) e o canal da Helix com água em 1:1 + 4 embarcações iluminadas, 54 arranha-céus do skyline de Raffles Place / MBFC em `MeshStandardMaterial` emissivo (filtrados contra água e laço da pista) e 32 torres de iluminação noturna ancoradas ao redor do circuito.
- **Verificação geométrica automatizada**: Varredura 3D direta em **Marina Bay** (`high` e `very_low`) + checagem de regressão nas 10 pistas anteriores (**COTA, Red Bull Ring, Yas Marina, Spa-Francorchamps, Silverstone, Monza, Suzuka, Donington Park, Mônaco e Interlagos**) confirmando em Marina Bay `flippedRoad = 0`, `roadClip = 0`, `pitClip = 0`, `curbClip = 0`, `infieldMtns = 0`, `colFloats = 0`, `treeFloats = 0`, `overlaps = 0`, `11/11` arquibancadas e todos os 6 marcos icônicos ancorados.
- **Próxima pista da lista (#12)**: **Hungaroring (`hungaroring`)**.

---

### Etapa 18 — Hungaroring Real 1:1 (*Anfiteatro Natural de Budapeste / Mogyoród*)
- **Pedido do usuário**: *"Pode fazer e faça rápido"* — avançar para a 12ª pista da lista (**Hungaroring / `hungaroring`**) mantendo fidelidade 1:1 ao circuito real da Hungria e **zero ocorrências** dos 3 bugs (sem montanhas na pista/*infield*, sem terreno entrando na pista/*pit* e sem prédios, pórticos, arquibancadas ou árvores flutuando).
- **O que foi feito (`src/game/trackBuilder.ts` e `src/game/sceneryArchitecture.ts`)**:
  - **Hungaroring GP (`hungaroring`) 1:1**: Adicionada a `REAL_LAYOUT_TRACKS` com **193 pontos de controle** extraídos do traçado oficial de Grande Prêmio (`hu-1986.geojson`, **~4.359 m** em escala 1:1, sentido **horário**, 14 curvas), iniciando na reta principal nivelada (`y = 3,00 m`) para o grid de 20 carros e pit lane completo, percorrendo a freada da **Curva 1** em hairpin à direita, a descida acentuada pelo vale da **Curva 2** (`y = 0,80 m`) e **Curva 3**, a longa subida íngreme até a crista cega da **Curva 4 (Mansell, `17,80 m`)** e **Curva 5 (`21,80 m`)**, a chicane no platô superior (**Curvas 6–7**, pico em `23,60 m`), a sequência técnica de média velocidade (**Curvas 8–11**), a descida pela **Curva 12**, o gancho do estádio (**Curva 13**) e a longa **Curva 14** retornando à reta dos boxes. Largura calibrada (`roadWidth: 16`, `bankingFactor: 0.08`) com folga mínima de `71,8 m` entre trechos não adjacentes e `flippedRoad = 0`.
  - **Arquibancadas e Marcos Icônicos de Hungaroring (100% ancorados no terreno)**:
    - Todas as **10 arquibancadas** posicionadas nos setores reais (**Reta Principal Super Gold / Gold**, **Curva 1 Gold 4**, **Vale das Curvas 2–3 Silver**, **Subida Curva 4 Mansell**, **Crista da Curva 11**, **Estádio Curva 13** e **Curva 14 Silver**).
    - **Torre de Controle Hungaroring (`t = 0.024`)**: torre panorâmica de controle de corrida com fachada texturizada, friso tricolor húngaro (vermelho/branco/verde), deck envidraçado, mastro de comunicações e fundação profunda ancorada no relevo (`terrainRange minY`).
    - **Pórtico Metálico Hungaroring (`t = 0.295`)**: ponte metálica em treliça transpondo a subida entre as Curvas 3 e 4 com faixa tricolor húngara e pilares externos alinhados à área de escape (`checker.getRunoffAt`) com fundações profundas de `24 m`.
    - **Vilas Panorâmicas de Mogyoród (`t = 0.435` e `t = 0.720`)**: chalés de hospitalidade nas colinas do anfiteatro natural com cobertura em terracota, galeria envidraçada e embasamento de pedra ancorado no relevo.
- **Verificação geométrica automatizada**: Varredura 3D direta em **Hungaroring** (`high` e `very_low`) + checagem de regressão nas 11 pistas anteriores confirmando `flippedRoad = 0`, `roadClip = 0`, `pitClip = 0`, `infieldMtns = 0`, `colFlt = 0`, `treeFlt = 0`, `10/10` arquibancadas e `5/5` colisores dos marcos icônicos devidamente ancorados.
- **Próxima pista da lista (#13)**: **Zandvoort GP (`zandvoort`)**.

---

### Etapa 19 — Zandvoort GP Real 1:1 (*Dunas e Banking do Mar do Norte*)
- **Pedido do usuário**: *"Pode fazer mais com os requisitos"* — avançar para a 13ª pista da lista (**Zandvoort GP / `zandvoort`**) mantendo fidelidade 1:1 ao circuito holandês entre as dunas e o Mar do Norte e **zero ocorrências** dos 3 bugs (sem montanhas na pista/*infield*, sem terreno entrando na pista/*pit* e sem prédios, arquibancadas, farol, dunas ou árvores flutuando).
- **O que foi feito (`src/game/trackBuilder.ts` e `src/game/sceneryArchitecture.ts`)**:
  - **Zandvoort GP (`zandvoort`) 1:1**: Adicionada a `REAL_LAYOUT_TRACKS` com **181 pontos de controle** extraídos do traçado oficial de Grande Prêmio (`nl-1948.geojson`, **~4.248 m** em escala 1:1, sentido **horário**, 14 curvas), iniciando na reta principal nivelada (`y = 2,00 m`) com boxes completos, passando pelo grampo icônico de **Tarzanbocht (Curva 1)**, **Gerlachbocht (Curva 2)**, a curva inclinada em tigela de **Hugenholtzbocht (Curva 3)**, a subida nas dunas de **Hunzerug (Curva 4)** e **Rob Slotemakerbocht (Curva 5–6)** até a crista cega de **Scheivlak (`16,80 m`, Curva 7)**, o setor técnico leste de **Mastersbocht (Curva 8–10)**, a chicane **Hans Ernst Bocht (Curva 11–12)**, **Kumho (Curva 13)** e o mergulho inclinado final de **Arie Luyendykbocht (Curva 14)** de volta à reta dos boxes. Largura e inclinação calibradas (`roadWidth: 16`, `bankingFactor: 0.17`) com suavização nos ápices de Mastersbocht e Hans Ernst Bocht e sem montanhas rochosas (`mountainCount = 0`).
  - **Correção estrutural de relevo para curvas inclinadas (*banking*) (`computeTrackTerrainPointY`)**: Ajustado o teto de terreno ao redor da pista para usar o deslocamento lateral assinado (`latSigned`) em vez de estender o nível mais baixo para o lado externo elevado, evitando trincheiras artificiais sob curvas de alto *banking* como Arie Luyendykbocht e mantendo a encosta do terreno acompanhando perfeitamente o acostamento elevado.
  - **Arquibancadas, Mar do Norte e Marcos Icônicos de Zandvoort (100% ancorados no terreno)**:
    - **10 arquibancadas** posicionadas nos setores reais (**Reta Principal / Ben Pon**, **Tarzanbocht**, **Hugenholtzbocht**, **Duna de Scheivlak**, **Mastersbocht Leste**, **Arena Hans Ernst** e **Arie Luyendykbocht**).
    - **Farol de Zandvoort (`t = 0.045, side = -1`)**: farol costeiro branco e vermelho na duna norte voltada para o Mar do Norte com lanterna Fresnel emissiva em `MeshStandardMaterial` (`emissiveIntensity: 1.65`) e base ancorada em `terrainRange minY`.
    - **Pórtico Tarzanbocht / Mar do Norte (`t = 0.068`)**: pórtico metálico em laranja holandês transpondo a reta principal antes da Curva 1 com faixa LED emissiva e pilares externos com fundação profunda (`-22 m`) alinhados à área de escape (`checker.getRunoffAt`).
    - **Pavilhão Dunas Zandvoort (`t = 0.422, side = -1`)**: pavilhão costeiro no topo da crista de Scheivlak com cobertura em laranja holandês e embasamento profundo aterrado.
    - **24 Dunas Esculpidas de Areia Dourada** ao longo do perímetro costeiro (`isZandvoortNorthSeaWater` + `isPointInTrackLoop` + `checker.canPlace`) e **Mar do Norte** no horizonte norte (`wz < -175`, plano oceânico animado em `z = -875`) com filtragem de árvores sobre a faixa oceânica.
- **Verificação geométrica automatizada**: Varredura 3D direta em **Zandvoort** (`high` e `very_low`) + checagem de regressão nas 12 pistas anteriores confirmando em Zandvoort `flippedRoad = 0`, `roadClip = 0`, `pitClip = 0`, `curbClip = 0`, `infieldMtns = 0`, `colFloats = 0`, `treeFloats = 0`, `10` arquibancadas e `4/4` colisores dos marcos icônicos ancorados rentes ao terreno.
- **Próxima pista da lista (#14)**: **Imola (`imola`)**.

---

### Etapa 20 — Imola GP Real 1:1 (*Autódromo Enzo e Dino Ferrari / Fiume Santerno*)
- **Pedidos do usuário**: Avançar para a 14ª pista da lista (**Imola / `imola`**) com traçado fiel ao circuito italiano real, **zero ocorrências** dos 3 bugs (sem montanhas na pista/*infield*, sem terreno entrando na pista/*pit* e sem prédios, pórticos, arquibancadas, torres ou árvores flutuando), e concluir a verificação 3D final, registro no histórico e build/lint.
- **O que foi feito (`src/game/trackBuilder.ts` e `src/game/sceneryArchitecture.ts`)**:
  - **Imola GP (`imola`) 1:1**: Adicionada a `REAL_LAYOUT_TRACKS` com **218 pontos de controle** extraídos do traçado oficial de Grande Prêmio (`it-1953.geojson`, **~4.902 m** em escala 1:1, sentido **anti-horário**, 19 curvas), iniciando na reta do **Traguardo** nivelada (`y = 3,00 m`) com boxes completos e percorrendo todos os setores reais: **Tamburello** (`2,00 m`), **Villeneuve** (`3,20 m`), o grampo de **Tosa** (`5,20 m`), a subida dos Apeninos até **Piratella** (`26,20 m`), a descida veloz até **Acque Minerali** (`9,40 m`), a crista da **Variante Alta** (`29,40 m`), a dupla descida de **Rivazza 1 e 2** (`4,50 m` → `3,20 m`) e retorno à reta dos boxes. Largura e inclinação calibradas (`roadWidth: 16`, `bankingFactor: 0.08`) com suavização nos ápices de chicanes para manter `flippedRoad = 0`.
  - **Arquibancadas, Fiume Santerno e Marcos Icônicos de Imola (100% ancorados no terreno)**:
    - **10 arquibancadas** posicionadas nos setores reais (**Tribuna Centrale**, **Tamburello**, **Villeneuve**, **Tosa**, **Acque Minerali**, **Variante Alta** e **Rivazza**).
    - **Pórtico Tricolore de Imola (`t = 0.235`)**: pórtico verde/branco/vermelho com faixa LED emissiva sobre a aproximação de Villeneuve, com pilares externos alinhados à área de escape (`checker.getRunoffAt`) e fundações profundas (`-24 m`) ancoradas em `terrainRange minY`.
    - **Torre Acque Minerali (`t = 0.568, side = -1`)**: torre panorâmica do Parque das Águas Minerais com anel carmesim, deck envidraçado ciano emissivo, mastro e embasamento profundo ancorado no relevo.
    - **Memorial Tamburello (`t = 0.142, side = -1`)**: monumento em travertino com pedestal dourado e placa iluminada em homenagem histórica junto ao setor de Tamburello, com base profunda aterrada (`diff = 0`).
    - **Villa Parco Imola (`t = 0.445, side = -1`)**: vila clássica da Emilia-Romagna na colina entre Tosa e Piratella com cobertura em terracota e fundação de `26 m`.
    - **Fiume Santerno (`isImolaSanternoRiver`)**: leito sinuoso do rio Santerno com plano aquático animado (`1760×190` em `(110, -2.2, 258)`), exclusão do lago genérico e filtragem de árvores sobre o rio, mantendo o terreno seco externo acima de `1,0 m`.
- **Verificação geométrica automatizada**: Varredura 3D direta nas malhas de **Imola** nos perfis `high` e `very_low` confirmando `len = 4902 m`, `rFlip = 0`, `rClip = 0`, `pFlip = 0`, `pClip = 0`, `curbClip = 0`, `inMtn = 0`, `treeFlt = 0`, `10` arquibancadas, `0` edificações/estruturas flutuantes e `5/5` colisores dos marcos icônicos ancorados rentes ao terreno (`diff <= 0`).
- **Próxima pista da lista (#15)**: **Montreal — Circuito Gilles Villeneuve (`montreal`)**.

---

### Etapa 21 — Montreal GP Real 1:1 (*Circuito Gilles Villeneuve / Île Notre-Dame*)
- **Pedido do usuário**: *"Pode fazer mais com os requisitos"* — avançar para a 15ª pista da lista (**Montreal / `montreal`**) mantendo fidelidade 1:1 ao circuito real da Ilha de Notre-Dame e **zero ocorrências** dos 3 bugs (sem montanhas na pista/*infield*, sem terreno entrando na pista/*pit* e sem prédios, pórticos, arquibancadas, torres ou árvores flutuando).
- **O que foi feito (`src/game/trackBuilder.ts` e `src/game/sceneryArchitecture.ts`)**:
  - **Montreal GP (`montreal`) 1:1**: Adicionada a `REAL_LAYOUT_TRACKS` com **202 pontos de controle** extraídos do traçado oficial de Grande Prêmio (`ca-1978.geojson`, **~4.365 m** em escala 1:1, sentido **horário**, 14 curvas), iniciando na reta principal dos boxes nivelada (`y = 2,00 m`) com pit lane alinhado ao lado esquerdo real, percorrendo **Virage Senna (Curvas 1–2)**, **Curvas 3–4**, **Curvas 6–7**, a travessia pela **Ponte da Concórdia (Curvas 8–9)** até o ápice circular suavizado do grampo **L'Épingle (Curva 10)**, o longo **Droit du Casino**, a chicane final da **Curva 13–14** e a saída pelo **Muro dos Campeões**. Largura e inclinação calibradas (`roadWidth: 16`, `bankingFactor: 0.06`, `mountainCount = 0`).
  - **Rio São Lourenço e Bacia Olímpica (`isMontrealWater`)**: Modelagem hidrológica real da **Île Notre-Dame** separando o **Bassin Olympique** ao longo do paddock e o **Fleuve Saint-Laurent** no perímetro da ilha (`-4,2 m` sob plano aquático animado de `3600×2800`), mantendo o solo seco acima de `1,0 m`, excluindo o lago genérico e filtrando árvores, pinheiros, arbustos e grama para fora das áreas alagadas.
  - **Arquibancadas e Marcos Icônicos de Montreal (100% ancorados no terreno)**:
    - **12 arquibancadas** posicionadas nos setores reais (**Reta Principal**, **Virage Senna**, **Curvas 3–4**, **Curvas 6–7**, **Curvas 8–9**, **L'Épingle** e **Mur des Champions**).
    - **Biosphère de Montréal (`t = 0.545, side = -1`)**: domo geodésico metálico com núcleo envidraçado ciano emissivo e pódio ancorado em `terrainRange minY`.
    - **Pórtico Grand Prix du Canada (`t = 0.785`)**: pórtico vermelho/branco sobre o Droit du Casino com faixa LED e pilares externos alinhados à área de escape (`checker.getRunoffAt`) com fundações profundas (`-24 m`).
    - **Cassino de Montreal (`t = 0.845, side = -1`)**: pavilhão Expo 67 às margens do Bassin Olympique com fachada envidraçada iluminada e base aterrada.
    - **Torre do Bassin Olympique (`t = 0.032, side = -1`)**: torre de cronometragem/remo na saída do pit lane com deck envidraçado, topo vermelho, mastro e embasamento ancorado.
    - **Muro dos Campeões (`t = 0.942, side = +1`)**: monumento comemorativo externo na saída da Curva 14 voltado para a pista com fundação profunda ancorada no relevo.
- **Verificação geométrica automatizada**: Varredura 3D direta nas malhas de **Montreal** nos perfis `high` e `very_low` confirmando `len = 4365 m`, `rFlip = 0`, `rClip = 0`, `pClip = 0`, `curbClip = 0`, `inMtn = 0`, `bldFlt = 0`, `treeFlt = 0`, `treeWater = 0`, `12` arquibancadas e `6/6` colisores dos marcos icônicos ancorados rentes ao terreno (`diff <= 0`).
- **Próxima pista da lista (#16)**: **Nürburgring GP (`nurburgring`)**.

---

### Etapa 22 — Nürburgring GP Real 1:1 (*GP-Strecke / Montanhas de Eifel*) — 16/16 Concluídas
- **Pedido do usuário**: *"Pode fazer a última mais com os requisitos"* — concluir a 16ª e última pista da lista (**Nürburgring GP / `nurburgring`**) mantendo fidelidade 1:1 ao traçado oficial alemão nas montanhas de Eifel e **zero ocorrências** dos 3 bugs (sem montanhas na pista/*infield*, sem terreno entrando na pista/*pit* e sem prédios, pórticos, arquibancadas, castelo ou árvores flutuando).
- **O que foi feito (`src/game/trackBuilder.ts` e `src/game/sceneryArchitecture.ts`)**:
  - **Nürburgring GP (`nurburgring`) 1:1**: Adicionada a `REAL_LAYOUT_TRACKS` com **214 pontos de controle** extraídos do traçado oficial de Grande Prêmio (`de-1927.geojson`, **5.148 m** exatos em escala 1:1, sentido **horário**, 15 curvas), iniciando na reta **Zielgerade** nivelada (`y = 26,00 m`) com grid e pit lane totalmente retos ao longo de `Z = 0`, descendo pela freada da **Curva 1 (Yokohama-S)**, passando pela **Mercedes-Arena (Curvas 2–4)**, **Ford-Kurve (Curva 5)** e a descida íngreme até o vale de **Dunlop-Kehre (Curvas 6–7, `y = 2,00 m`)**, subindo por **Schumacher-S (Curvas 8–9)**, **Bit-Kurve (Curva 11)** e o retão oposto até a crista da **Chicane NGK / Veedol (`28,40 m`, Curvas 13–14)** e a **Coca-Cola-Kurve (Curva 15)** de volta aos boxes. Largura e inclinação calibradas (`roadWidth: 16`, `bankingFactor: 0.1`), suavização nos ápices de Yokohama-S e NGK (`minR = 16,78 m`) mantendo `rFlip = 0`, e exclusão do lago genérico (`themeId !== 'nurburgring'`) para não interferir na chicane NGK/Veedol.
  - **Arquibancadas e Marcos Icônicos de Eifel (100% ancorados no terreno)**:
    - **9 arquibancadas** posicionadas nos setores reais (**Haupttribüne** na Reta Principal, **Yokohama-S**, **Mercedes-Arena**, **Dunlop-Kehre**, **Schumacher-S** e **NGK / Veedol**).
    - **Castelo de Nürburg (`t = 0.720, side = -1`)**: fortaleza medieval em basalto de Eifel reconstruída com 4 torreões de canto, muralha, torre central Bergfried de 32 m, janelas iluminadas por tochas e embasamento profundo de 30 m ancorado diretamente em `terrainRange minY`.
    - **Pórtico Nürburgring GP (`t = 0.755`)**: pórtico vermelho/branco sobre a subida do retão oposto com faixa LED âmbar emissiva, alinhamento vertical em `rotation.y` e pilares externos alinhados à área de escape (`checker.getRunoffAt`) com fundações profundas (`-24 m`).
    - **Complexo ring°werk & Torre Eifel (`t = 0.032, side = -1`)**: pavilhão envidraçado do boulevard com faixa vermelha emissiva e torre de 30 m atrás do paddock principal, ancorado em `terrainRange minY`.
    - **Pavilhão Dunlop (`t = 0.375, side = -1`)**: pavilhão de hospitalidade com cobertura amarela e janelas iluminadas na descida para o vale de Dunlop, ancorado no relevo (`diff <= 0`).
- **Verificação geométrica automatizada**: Varredura 3D direta nas malhas de **Nürburgring GP** nos perfis `high` e `very_low` + checagem de regressão nas 15 pistas anteriores confirmando em Nürburgring `len = 5148 m`, `rFlip = 0`, `rClip = 0`, `pClip = 0`, `curbClip = 0`, `inMtn = 0`, `bldFlt = 0`, `treeFlt = 0`, `9` arquibancadas e `5/5` colisores dos marcos icônicos ancorados rentes ao terreno (`diff <= 0`).
- **Marco concluído**: **16/16 pistas oficiais reconstruídas em escala 1:1 com dados reais e verificação 3D limpa**.

