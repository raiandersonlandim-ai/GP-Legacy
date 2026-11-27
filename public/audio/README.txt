Coloque aqui seus arquivos de áudio gravados (.mp3, .wav, .ogg, .m4a ou .webm) para tocar nos momentos principais do Modo História (não há voz sintética; quando faltar o arquivo, apenas a legenda é exibida).

Convenções aceitas pelo jogo (em ordem de prioridade):
1) Por pasta do capítulo + momento ou cena:
   public/audio/story_1988_suzuka/intro_1.mp3
   public/audio/story_1988_suzuka/abertura.mp3
   public/audio/story_1988_suzuka/largada.mp3
   public/audio/story_1988_suzuka/ultrapassagem.mp3
   public/audio/story_1988_suzuka/lideranca.mp3
   public/audio/story_1988_suzuka/erro.mp3
   public/audio/story_1988_suzuka/ultima_volta.mp3
   public/audio/story_1988_suzuka/vitoria.mp3
   public/audio/story_1988_suzuka/derrota.mp3
   public/audio/story_1988_suzuka/encerramento_1.mp3

   (Também aceita variações numeradas como largada_1.mp3, largada_2.mp3 para sorteio)

2) Prólogo e fala de vitória:
   public/audio/prologue/act_1.mp3 .. act_3.mp3 (ou prologue_1.mp3 .. prologue_3.mp3)
   public/audio/vitoria_piloto.mp3

3) Na raiz public/audio/ por número do capítulo (cap01..cap12) ou ID:
   public/audio/cap01_abertura.mp3
   public/audio/cap07_vitoria.wav
   public/audio/story_1991_interlagos_ultima_volta.mp3

4) Fallback global por momento (vale para qualquer capítulo sem arquivo específico):
   public/audio/largada.mp3
   public/audio/vitoria.mp3
   public/audio/derrota.mp3

Você também pode informar URLs diretas no campo audioUrl de NARRATION_LINES ou em NARRATOR_CONFIG.customAudioMap (src/data/storyNarration.ts).

5) Música do Menu Principal (Zé Roberto - Lotus 72D):
   Coloque o arquivo da música como:
   public/audio/lotus_72d.mp3
   (ou ze_roberto_lotus_72d.mp3 / menu_lotus_72d.mp3, em .mp3, .wav, .ogg, .m4a ou .webm)
   Enquanto o arquivo não estiver presente, o menu toca o arranjo Samba-Soul 1973 embutido ou permite selecionar o arquivo diretamente pelo botão de upload no menu/configurações.
