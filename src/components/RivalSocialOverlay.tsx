import React, { useEffect, useMemo, useState } from 'react';
import {
  ArrowRight,
  AtSign,
  Check,
  Flame,
  Heart,
  MessageCircle,
  MessageSquare,
  Repeat2,
  Send,
  Shield,
  TrendingUp,
  X,
} from 'lucide-react';
import {
  CareerRivalState,
  MyCareerSave,
  RivalDialogueTone,
  RivalMessageChannel,
  RivalMessageThread,
} from '../types/game';
import { getDriverFullName } from '../data/myCareerData';

interface RivalSocialOverlayProps {
  save: MyCareerSave;
  onSelectDialogue: (threadId: string, choiceId: string) => void;
  onClose: () => void;
}

const TONE_META: Record<
  RivalDialogueTone,
  { label: string; accentClass: string; buttonBorderClass: string }
> = {
  respectful: {
    label: 'Respeito',
    accentClass: 'text-emerald-400',
    buttonBorderClass: 'hover:border-emerald-400/70',
  },
  provocative: {
    label: 'Provocar',
    accentClass: 'text-rose-400',
    buttonBorderClass: 'hover:border-rose-400/70',
  },
  analytical: {
    label: 'Telemetria',
    accentClass: 'text-cyan-400',
    buttonBorderClass: 'hover:border-cyan-400/70',
  },
};

function formatSignedDelta(val: number, unit: string): string {
  const sign = val > 0 ? '+' : '';
  return `${sign}${val} ${unit}`;
}

export const RivalSocialOverlay: React.FC<RivalSocialOverlayProps> = ({
  save,
  onSelectDialogue,
  onClose,
}) => {
  const threads: RivalMessageThread[] = save.rivalMessages || [];
  const [channelFilter, setChannelFilter] = useState<'all' | RivalMessageChannel>('all');
  const [selectedThreadId, setSelectedThreadId] = useState<string>(() => {
    const firstUnread = threads.find((t) => !t.answered);
    return firstUnread?.id || threads[0]?.id || '';
  });

  const filteredThreads = useMemo(() => {
    if (channelFilter === 'all') return threads;
    return threads.filter((t) => t.channel === channelFilter);
  }, [threads, channelFilter]);

  useEffect(() => {
    if (
      filteredThreads.length > 0 &&
      !filteredThreads.some((t) => t.id === selectedThreadId)
    ) {
      const nextUnread = filteredThreads.find((t) => !t.answered);
      setSelectedThreadId(nextUnread?.id || filteredThreads[0].id);
    }
  }, [filteredThreads, selectedThreadId]);

  const activeThread =
    filteredThreads.find((t) => t.id === selectedThreadId) || filteredThreads[0] || null;

  const activeRival: CareerRivalState | undefined = activeThread
    ? save.rivalries.find((r) => r.rivalId === activeThread.rivalId)
    : undefined;

  const unansweredCount = threads.filter((t) => !t.answered).length;
  const nextUnansweredThread = threads.find(
    (t) => !t.answered && t.id !== activeThread?.id
  );
  const playerFullName = getDriverFullName(save.driver);
  const playerHandle = `@${(save.driver.firstName || 'piloto')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '')}${save.driver.carNumber}`;

  const selectedChoice = activeThread?.selectedChoiceId
    ? activeThread.choices.find((c) => c.id === activeThread.selectedChoiceId)
    : undefined;

  return (
    <div
      data-testid="rival-social-overlay"
      className="fixed inset-0 z-50 bg-[#04070f]/88 backdrop-blur-sm flex items-center justify-center p-3 sm:p-5 mobile-land:p-2 pointer-events-auto select-none"
    >
      <div className="gt-enter w-full max-w-4xl h-[min(86dvh,640px)] mobile-land:h-[94dvh] bg-[#080c15] border border-white/15 rounded-2xl shadow-2xl flex flex-col overflow-hidden">
        {/* Header */}
        <div className="shrink-0 px-4 sm:px-5 py-3 mobile-land:py-2 border-b border-white/10 flex flex-wrap items-center justify-between gap-2 bg-[#0b101b]">
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-9 h-9 mobile-land:w-8 mobile-land:h-8 rounded-xl bg-cyan-400/15 border border-cyan-400/40 flex items-center justify-center shrink-0">
              <MessageCircle className="w-4 h-4 text-cyan-400" />
            </div>
            <div className="min-w-0">
              <div className="flex items-center gap-2 text-[11px] font-mono uppercase tracking-wider text-cyan-400">
                <span>PaddockGrid &amp; DMs</span>
                <span className="text-slate-600">·</span>
                <span className="tabular-nums text-slate-300">
                  {unansweredCount > 0
                    ? `${unansweredCount} pendente${unansweredCount > 1 ? 's' : ''}`
                    : 'Tudo respondido'}
                </span>
              </div>
              <h2 className="font-display text-base sm:text-lg mobile-land:text-sm font-black text-white uppercase truncate">
                Mensagens de Rivais Pós-Corrida
              </h2>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            {/* Channel Filter Tabs */}
            <div className="flex items-center gap-1 bg-[#080c15] border border-white/10 p-1 rounded-xl">
              {(
                [
                  { id: 'all', label: 'Todos' },
                  { id: 'dm', label: 'DMs' },
                  { id: 'social', label: 'Social' },
                ] as const
              ).map((tab) => (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setChannelFilter(tab.id)}
                  className={`min-h-[34px] mobile-land:min-h-[30px] px-2.5 py-1 rounded-lg text-xs font-bold whitespace-nowrap transition-colors ${
                    channelFilter === tab.id
                      ? 'bg-cyan-400 text-slate-950'
                      : 'text-slate-300 hover:text-white'
                  }`}
                >
                  {tab.label}
                </button>
              ))}
            </div>

            <button
              type="button"
              onClick={onClose}
              aria-label="Fechar painel de mensagens de rivais"
              data-testid="close-rival-social-btn"
              className="min-h-[44px] min-w-[44px] mobile-land:min-h-[36px] mobile-land:min-w-[36px] px-3 rounded-xl bg-slate-900 hover:bg-slate-800 border border-white/15 text-slate-200 text-xs font-bold flex items-center justify-center gap-1.5 whitespace-nowrap"
            >
              <X className="w-4 h-4" />
              <span className="hidden sm:inline">Fechar</span>
            </button>
          </div>
        </div>

        {/* Body */}
        {threads.length === 0 ? (
          <div className="flex-1 flex flex-col items-center justify-center p-8 text-center max-w-md mx-auto">
            <MessageSquare className="w-10 h-10 text-slate-500 mb-3" />
            <h3 className="font-display text-lg font-black text-white uppercase">
              Nenhuma mensagem pós-corrida ainda
            </h3>
            <p className="text-xs sm:text-sm text-slate-400 mt-1.5 leading-relaxed">
              Complete uma corrida oficial do fim de semana na Carreira para receber mensagens diretas privadas e menções na rede social dos seus rivais e companheiro de equipe.
            </p>
            <button
              type="button"
              onClick={onClose}
              className="mt-5 min-h-[44px] px-5 py-2.5 bg-cyan-400 hover:bg-cyan-300 text-slate-950 font-display font-black text-xs uppercase rounded-xl"
            >
              Voltar ao Paddock
            </button>
          </div>
        ) : (
          <div className="flex-1 min-h-0 flex flex-col sm:flex-row mobile-land:flex-row">
            {/* Left Thread List */}
            <div className="w-full sm:w-64 md:w-72 mobile-land:w-[235px] shrink-0 border-b sm:border-b-0 sm:border-r mobile-land:border-b-0 mobile-land:border-r border-white/10 bg-[#0b101b]/70 overflow-x-auto sm:overflow-x-hidden sm:overflow-y-auto mobile-land:overflow-y-auto flex sm:flex-col mobile-land:flex-col gap-1.5 p-2.5 mobile-land:p-2">
              {filteredThreads.length === 0 ? (
                <div className="p-3 text-xs text-slate-400">
                  Nenhuma conversa neste canal.
                </div>
              ) : (
                filteredThreads.map((thread) => {
                  const isSelected = activeThread?.id === thread.id;
                  const rivState = save.rivalries.find((r) => r.rivalId === thread.rivalId);
                  return (
                    <button
                      key={thread.id}
                      type="button"
                      data-testid={`rival-thread-btn-${thread.rivalId}`}
                      onClick={() => setSelectedThreadId(thread.id)}
                      className={`min-h-[48px] min-w-[205px] sm:min-w-0 mobile-land:min-w-0 text-left p-2.5 mobile-land:p-2 rounded-xl border transition-colors flex items-start gap-2.5 shrink-0 ${
                        isSelected
                          ? 'bg-slate-900 border-cyan-400/70 text-white'
                          : 'bg-[#080c15]/80 border-white/10 text-slate-300 hover:border-white/25'
                      }`}
                    >
                      <div
                        className="w-9 h-9 rounded-lg flex items-center justify-center font-mono text-xs font-black text-slate-950 shrink-0 border border-white/20"
                        style={{ backgroundColor: thread.carColor || '#38bdf8' }}
                      >
                        #{thread.carNumber}
                      </div>
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center justify-between gap-1.5">
                          <span className="text-xs font-black truncate text-white">
                            {thread.rivalName}
                          </span>
                          {!thread.answered ? (
                            <span
                              className="w-2 h-2 rounded-full bg-amber-400 shrink-0"
                              title="Não respondida"
                            />
                          ) : (
                            <Check className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
                          )}
                        </div>
                        <div className="text-[10px] font-mono text-slate-400 truncate mt-0.5">
                          {thread.channel === 'dm' ? 'DM Privada' : 'PaddockFeed'} · {thread.trackName}
                        </div>
                        <div className="text-[10px] font-mono text-rose-400 tabular-nums mt-0.5">
                          Tensão {rivState?.tension ?? 50}% · {thread.isTeammate ? 'Equipe' : thread.personalityLabel}
                        </div>
                      </div>
                    </button>
                  );
                })
              )}
            </div>

            {/* Right Active Thread & Dialogue Panel */}
            {activeThread && (
              <div className="flex-1 min-w-0 min-h-0 flex flex-col bg-[#080c15]">
                {/* Rival Telemetry & Tension Strip */}
                <div className="shrink-0 px-4 sm:px-5 py-3 mobile-land:py-2 border-b border-white/10 bg-[#0b101b]/50 flex flex-wrap items-center justify-between gap-3 mobile-land:gap-2">
                  <div className="flex items-center gap-3 min-w-0">
                    <div
                      className="w-10 h-10 mobile-land:w-8 mobile-land:h-8 rounded-xl flex items-center justify-center font-mono text-sm mobile-land:text-xs font-black text-slate-950 shrink-0 border border-white/25"
                      style={{ backgroundColor: activeThread.carColor || '#38bdf8' }}
                    >
                      #{activeThread.carNumber}
                    </div>
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <span className="font-display text-sm sm:text-base mobile-land:text-xs font-black text-white truncate">
                          {activeThread.rivalName}
                        </span>
                        <span className="text-[11px] font-mono text-cyan-400 truncate">
                          {activeThread.handle}
                        </span>
                      </div>
                      <div className="text-[11px] mobile-land:text-[10px] text-slate-400 truncate">
                        {activeThread.teamName} · {activeThread.isTeammate ? 'Companheiro de Equipe' : activeThread.personalityLabel} · {activeRival?.relationLabel || 'Disputa Direta'}
                      </div>
                    </div>
                  </div>

                  {/* Tension & Respect Bars */}
                  <div className="flex items-center gap-4 mobile-land:gap-3 tabular-nums shrink-0 ml-auto">
                    <div className="w-28 sm:w-32 mobile-land:w-24">
                      <div className="flex items-center justify-between text-[10px] font-mono mb-1">
                        <span className="text-slate-400 flex items-center gap-1">
                          <Flame className="w-3 h-3 text-rose-400" /> Tensão
                        </span>
                        <span
                          data-testid="active-rival-tension"
                          className="font-black text-rose-400"
                        >
                          {activeRival?.tension ?? 50}%
                          {activeThread.appliedTensionDelta !== undefined &&
                            activeThread.appliedTensionDelta !== 0 && (
                              <span className="ml-1 text-amber-300">
                                ({activeThread.appliedTensionDelta > 0 ? '+' : ''}
                                {activeThread.appliedTensionDelta})
                              </span>
                            )}
                        </span>
                      </div>
                      <div className="h-1.5 bg-slate-950 rounded-full overflow-hidden border border-white/10">
                        <div
                          className="h-full bg-rose-500 transition-all duration-300"
                          style={{ width: `${activeRival?.tension ?? 50}%` }}
                        />
                      </div>
                    </div>

                    <div className="w-24 sm:w-28 mobile-land:w-20">
                      <div className="flex items-center justify-between text-[10px] font-mono mb-1">
                        <span className="text-slate-400 flex items-center gap-1">
                          <Shield className="w-3 h-3 text-emerald-400" /> Respeito
                        </span>
                        <span
                          data-testid="active-rival-respect"
                          className="font-black text-emerald-400"
                        >
                          {activeRival?.respect ?? 50}%
                        </span>
                      </div>
                      <div className="h-1.5 bg-slate-950 rounded-full overflow-hidden border border-white/10">
                        <div
                          className="h-full bg-emerald-400 transition-all duration-300"
                          style={{ width: `${activeRival?.respect ?? 50}%` }}
                        />
                      </div>
                    </div>
                  </div>
                </div>

                {/* Conversation / Post Feed Stream */}
                <div className="flex-1 min-h-0 overflow-y-auto p-4 sm:p-5 mobile-land:p-3 space-y-3 mobile-land:space-y-2">
                  {/* Context Header */}
                  <div className="text-[11px] font-mono text-amber-300/90 flex items-center justify-between gap-2 pb-2 border-b border-white/10">
                    <span>{activeThread.raceContext}</span>
                    <span className="text-slate-500 shrink-0">{activeThread.timestampLabel}</span>
                  </div>

                  {/* Rival Initial Message / Social Post */}
                  {activeThread.channel === 'social' ? (
                    <div className="bg-[#0b101b] border border-white/10 rounded-2xl p-4 mobile-land:p-3 space-y-2.5">
                      <div className="flex items-center justify-between gap-2 text-xs">
                        <div className="flex items-center gap-2 font-bold text-white">
                          <AtSign className="w-3.5 h-3.5 text-cyan-400" />
                          <span>{activeThread.rivalName}</span>
                          <span className="font-mono text-[11px] text-slate-400 font-normal">
                            {activeThread.handle}
                          </span>
                        </div>
                        <span className="text-[10px] font-mono text-cyan-300 uppercase">
                          Rede Social PaddockFeed
                        </span>
                      </div>
                      <p className="text-sm mobile-land:text-xs text-slate-100 leading-relaxed">
                        {activeThread.initialMessage}
                      </p>
                      <div className="flex items-center gap-5 pt-1 text-[11px] font-mono text-slate-400 tabular-nums">
                        <span className="flex items-center gap-1">
                          <Heart className="w-3.5 h-3.5 text-rose-400" />
                          {(activeThread.socialLikes || 180) + (activeThread.answered ? 47 : 0)} curtidas
                        </span>
                        <span className="flex items-center gap-1">
                          <Repeat2 className="w-3.5 h-3.5 text-cyan-400" />
                          {(activeThread.socialReposts || 24) + (activeThread.answered ? 12 : 0)} reposts
                        </span>
                      </div>
                    </div>
                  ) : (
                    <div className="flex flex-col items-start max-w-[92%]">
                      <div className="text-[10px] font-mono text-slate-400 mb-1">
                        {activeThread.rivalName} · Mensagem Direta Privada
                      </div>
                      <div className="bg-[#0b101b] border border-white/15 rounded-2xl rounded-tl-sm px-4 py-3 mobile-land:px-3 mobile-land:py-2 text-sm mobile-land:text-xs text-slate-100 leading-relaxed">
                        {activeThread.initialMessage}
                      </div>
                    </div>
                  )}

                  {/* Answered Dialogue Exchange */}
                  {activeThread.answered && selectedChoice && (
                    <>
                      <div className="flex flex-col items-end ml-auto max-w-[92%]">
                        <div className="text-[10px] font-mono text-cyan-400 mb-1">
                          {playerFullName} ({playerHandle}) · Sua resposta
                        </div>
                        <div className="bg-cyan-950/50 border border-cyan-400/40 rounded-2xl rounded-tr-sm px-4 py-3 mobile-land:px-3 mobile-land:py-2 text-sm mobile-land:text-xs text-white leading-relaxed">
                          {selectedChoice.playerText}
                        </div>
                      </div>

                      <div className="flex flex-col items-start max-w-[92%]">
                        <div className="text-[10px] font-mono text-amber-300 mb-1">
                          {activeThread.rivalName} respondeu
                        </div>
                        <div className="bg-[#0b101b] border border-amber-400/35 rounded-2xl rounded-tl-sm px-4 py-3 mobile-land:px-3 mobile-land:py-2 text-sm mobile-land:text-xs text-slate-100 leading-relaxed">
                          &ldquo;{selectedChoice.rivalCounterReply}&rdquo;
                        </div>
                        <div className="mt-2 text-[11px] font-mono text-slate-300 tabular-nums flex flex-wrap items-center gap-3">
                          <span className="text-amber-300 font-bold flex items-center gap-1">
                            <TrendingUp className="w-3.5 h-3.5" /> Impacto aplicado:
                          </span>
                          <span
                            className={
                              (activeThread.appliedTensionDelta ?? 0) > 0
                                ? 'text-rose-400 font-bold'
                                : 'text-emerald-400 font-bold'
                            }
                          >
                            {formatSignedDelta(activeThread.appliedTensionDelta ?? selectedChoice.tensionDelta, 'Tensão')}
                          </span>
                          <span className="text-slate-600">·</span>
                          <span
                            className={
                              (activeThread.appliedRespectDelta ?? 0) >= 0
                                ? 'text-emerald-400 font-bold'
                                : 'text-rose-400 font-bold'
                            }
                          >
                            {formatSignedDelta(activeThread.appliedRespectDelta ?? selectedChoice.respectDelta, 'Respeito')}
                          </span>
                          {selectedChoice.reputationDelta ? (
                            <>
                              <span className="text-slate-600">·</span>
                              <span className="text-cyan-300 font-bold">
                                +{selectedChoice.reputationDelta} Rep
                              </span>
                            </>
                          ) : null}
                        </div>
                      </div>
                    </>
                  )}
                </div>

                {/* Footer: Dynamic Dialogue Choices OR Next / Finish Action */}
                <div className="shrink-0 p-3.5 sm:p-4 mobile-land:p-2.5 border-t border-white/10 bg-[#0b101b]">
                  {!activeThread.answered ? (
                    <div className="space-y-2 mobile-land:space-y-1.5">
                      <div className="text-[10px] font-mono uppercase tracking-wider text-slate-400 flex items-center gap-1.5">
                        <Send className="w-3 h-3 text-cyan-400" />
                        Escolha sua resposta ({activeThread.channel === 'dm' ? 'DM' : 'Comentário Público'}):
                      </div>
                      <div className="grid grid-cols-1 gap-1.5 mobile-land:gap-1 max-h-[195px] mobile-land:max-h-[128px] overflow-y-auto pr-0.5">
                        {activeThread.choices.map((choice) => {
                          const meta = TONE_META[choice.tone];
                          return (
                            <button
                              key={choice.id}
                              type="button"
                              data-testid={`rival-choice-${choice.tone}`}
                              onClick={() => onSelectDialogue(activeThread.id, choice.id)}
                              className={`min-h-[44px] mobile-land:min-h-[38px] w-full text-left px-3.5 py-2 mobile-land:py-1.5 bg-[#080c15] hover:bg-slate-900 border border-white/15 ${meta.buttonBorderClass} rounded-xl transition-colors flex flex-col sm:flex-row sm:items-center justify-between gap-1.5 sm:gap-3`}
                            >
                              <div className="min-w-0">
                                <span className={`text-[10px] font-mono font-bold uppercase ${meta.accentClass}`}>
                                  {choice.toneLabel}
                                </span>
                                <div className="text-xs mobile-land:text-[11px] font-semibold text-slate-100 leading-snug">
                                  {choice.playerText}
                                </div>
                              </div>
                              <div className="text-[10px] font-mono tabular-nums text-slate-300 shrink-0 whitespace-nowrap flex items-center gap-1.5">
                                <span
                                  className={
                                    choice.tensionDelta > 0
                                      ? 'text-rose-400 font-bold'
                                      : 'text-emerald-400 font-bold'
                                  }
                                >
                                  {formatSignedDelta(choice.tensionDelta, 'Tensão')}
                                </span>
                                <span className="text-slate-600">·</span>
                                <span
                                  className={
                                    choice.respectDelta >= 0
                                      ? 'text-emerald-400'
                                      : 'text-rose-400'
                                  }
                                >
                                  {formatSignedDelta(choice.respectDelta, 'Resp.')}
                                </span>
                              </div>
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  ) : (
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="text-xs text-emerald-400 font-bold flex items-center gap-1.5">
                        <Check className="w-4 h-4" /> Resposta registrada na tabela de rivalidade.
                      </div>
                      <div className="flex items-center gap-2 ml-auto">
                        {nextUnansweredThread && (
                          <button
                            type="button"
                            onClick={() => setSelectedThreadId(nextUnansweredThread.id)}
                            className="min-h-[44px] mobile-land:min-h-[36px] px-4 py-2 bg-cyan-400 hover:bg-cyan-300 text-slate-950 font-display font-black text-xs uppercase rounded-xl flex items-center gap-1.5 whitespace-nowrap"
                          >
                            <span>Próxima Mensagem</span>
                            <ArrowRight className="w-3.5 h-3.5" />
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={onClose}
                          className="min-h-[44px] mobile-land:min-h-[36px] px-4 py-2 bg-slate-900 hover:bg-slate-800 border border-white/15 text-white font-display font-bold text-xs uppercase rounded-xl whitespace-nowrap"
                        >
                          Concluir
                        </button>
                      </div>
                    </div>
                  )}
                </div>
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
};
