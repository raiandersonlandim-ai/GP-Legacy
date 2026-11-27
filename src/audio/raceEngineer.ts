import { raceNarrator } from './narrator';
import { CarState, RaceFlagStatus, TrackTheme } from '../types/game';

export type EngineerTopic =
  | 'fuel_save'
  | 'fuel_low'
  | 'fuel_critical'
  | 'gap_attack'
  | 'gap_closing'
  | 'gap_defend'
  | 'gap_lead'
  | 'lap_briefing'
  | 'tire_cold'
  | 'tire_hot'
  | 'tire_wear'
  | 'tire_critical'
  | 'weather_compound'
  | 'damage_front'
  | 'damage_rear'
  | 'damage_chassis'
  | 'flag_caution'
  | 'flag_green'
  | 'pit_requested'
  | 'pit_exit'
  | 'final_lap'
  | 'radio_check';

export interface RaceEngineerSessionContext {
  driverName?: string;
  teamName?: string;
  tierName?: string;
  sessionType?: 'race' | 'practice' | 'qualifying';
  totalLaps?: number;
}

export interface RaceEngineerTelemetryFrame {
  playerCar: CarState;
  allCars: CarState[];
  raceFlag: RaceFlagStatus;
  weather: TrackTheme['weather'];
  totalLaps: number;
  sessionType: 'race' | 'practice' | 'qualifying';
  trackLength: number;
  nowMs?: number;
}

const ENGINEER_PREWARM_LINES: string[] = [
  'Diferença para o carro da frente caiu para menos de um segundo! Use o vácuo na reta para atacar.',
  'Atenção nos espelhos, carro atrás a menos de um segundo! Feche a linha interna nas freadas.',
  'Você está tirando diferença para o carro da frente! Mantenha esse ritmo forte nas saídas de curva.',
  'Liderança sólida com mais de três segundos de vantagem! Gerencie os pneus sem arriscar nas zebras.',
  'Combustível em nível de alerta. Faça lift and coast antes das freadas e troque a marcha um pouco mais cedo.',
  'Combustível baixo! Economize combustível nas retas e prepare a entrada nos boxes.',
  'Combustível crítico! Entre nos boxes imediatamente nesta volta ou reduza o ritmo ao máximo!',
  'Pneus ainda frios! Seja progressivo no acelerador até atingir a temperatura ideal de aderência.',
  'Temperatura dos pneus subindo demais! Evite derrapar nas saídas e suavize o volante nas curvas longas.',
  'Desgaste acentuado nos pneus dianteiros. Evite travar roda nas freadas e planeje o pit stop.',
  'Desgaste acentuado nos pneus traseiros. Dosar o acelerador na saída de curva vai preservar a borracha.',
  'Pneus abaixo de cinquenta por cento de vida útil. A janela de boxes está aberta quando precisar.',
  'Pneus no limite crítico de desgaste! Aderência caindo rápido, aperte B para chamar os boxes!',
  'Pista molhada com pneus slick! Entre nos boxes para colocar pneus intermediários ou de chuva!',
  'Pista seca! Os pneus de chuva estão superaquecendo, pare nos boxes para voltar aos pneus slick!',
  'Dano na asa dianteira! O carro vai sair mais de frente nas curvas rápidas, avalie parar no box.',
  'Asa traseira avariada! Cuidado com a traseira solta nas freadas mais fortes.',
  'Danos estruturais no carro! Evite atacar as zebras altas ou entre nos boxes para reparo.',
  'Virtual Safety Car na pista! Mantenha velocidade controlada, boa janela para economizar combustível.',
  'Bandeira amarela no setor! Reduza o risco nas ultrapassagens até a pista ser liberada.',
  'Bandeira verde, pista liberada! Hora de voltar ao ritmo máximo!',
  'Box confirmado para esta volta! Alinhe na entrada do pit lane e respeite o limitador.',
  'Ótima parada da equipe! Pneus novos prontos, cuidado com a aderência na primeira curva.',
  'Última volta! Segure o traçado defensivo e proteja a linha interna até a bandeirada!',
  'Última volta! Tudo ou nada agora, use o vácuo para buscar a ultrapassagem!',
  'Tudo nominal no carro! Pneus e combustível sob controle, continue acelerando forte!',
];

function bucketGapPhrase(seconds: number): string {
  if (seconds <= 0.65) return 'meio segundo';
  if (seconds <= 1.25) return 'um segundo';
  if (seconds <= 1.75) return 'um segundo e meio';
  if (seconds <= 2.4) return 'dois segundos';
  if (seconds <= 3.5) return 'três segundos';
  if (seconds <= 4.6) return 'quatro segundos';
  if (seconds <= 6.2) return 'cinco segundos';
  if (seconds <= 8.5) return 'sete segundos';
  return 'mais de dez segundos';
}

function computeGapSeconds(
  frontCar: CarState,
  rearCar: CarState,
  trackLength: number
): number {
  const scoreDiff = Math.max(
    0,
    frontCar.currentLap + frontCar.currentSplineT - (rearCar.currentLap + rearCar.currentSplineT)
  );
  if (scoreDiff <= 0) return 0;
  const distMeters = scoreDiff * Math.max(250, trackLength);
  const avgSpeed = Math.max(
    24,
    (Math.abs(frontCar.speed) + Math.abs(rearCar.speed)) * 0.5,
    frontCar.maxSpeed * 0.58
  );
  return Math.max(0.05, distMeters / avgSpeed);
}

export class RaceEngineer {
  private enabled = true;
  private context: RaceEngineerSessionContext = {};

  private lastAnyCallMs = 0;
  private topicCooldownUntil = new Map<EngineerTopic, number>();

  // Edge-trigger / hysteresis latches reset per session or after pit service
  private prevLap = 1;
  private prevFlag: RaceFlagStatus = 'green';
  private prevPitPhase: CarState['pitPhase'] = 'none';
  private postPitWarmupUntilLapProgress = 0;

  private fuelSaveWarned = false;
  private fuelLowWarned = false;
  private fuelCriticalWarned = false;

  private tireWearWarned = false;
  private tireCriticalWarned = false;
  private frontDamageWarned = false;
  private rearDamageWarned = false;
  private chassisDamageWarned = false;
  private finalLapCalled = false;

  private lapStartFuel = 100;
  private estimatedFuelBurnPerLap = 0;

  private gapSampleMs = 0;
  private gapAheadBaseline: number | null = null;
  private prevGapAhead: number | null = null;
  private prevGapBehind: number | null = null;

  public reset(ctx?: RaceEngineerSessionContext) {
    this.context = ctx ? { ...ctx } : {};
    this.lastAnyCallMs = 0;
    this.topicCooldownUntil.clear();
    this.prevLap = 1;
    this.prevFlag = 'green';
    this.prevPitPhase = 'none';
    this.postPitWarmupUntilLapProgress = 0;

    this.fuelSaveWarned = false;
    this.fuelLowWarned = false;
    this.fuelCriticalWarned = false;

    this.tireWearWarned = false;
    this.tireCriticalWarned = false;
    this.frontDamageWarned = false;
    this.rearDamageWarned = false;
    this.chassisDamageWarned = false;
    this.finalLapCalled = false;

    this.lapStartFuel = 100;
    this.estimatedFuelBurnPerLap = 0;

    this.gapSampleMs = 0;
    this.gapAheadBaseline = null;
    this.prevGapAhead = null;
    this.prevGapBehind = null;
  }

  public setEnabled(enabled: boolean) {
    this.enabled = enabled;
  }

  public isEnabled(): boolean {
    return this.enabled;
  }

  public prewarm() {
    raceNarrator.prewarmCustomPhrases(
      ENGINEER_PREWARM_LINES.map((text) => ({
        text,
        role: 'radio',
        intensity: 'normal',
      }))
    );
  }

  private getSpeakerLabel(): string {
    const team = this.context.teamName?.trim();
    if (team) {
      return `ENGENHEIRO · ${team.toUpperCase()}`;
    }
    return 'ENGENHEIRO DE CORRIDA';
  }

  private isTopicCoolingDown(topic: EngineerTopic, nowMs: number): boolean {
    const until = this.topicCooldownUntil.get(topic) ?? 0;
    return nowMs < until;
  }

  private dispatchCall(
    topic: EngineerTopic,
    message: string,
    options: {
      nowMs: number;
      topicCooldownMs: number;
      priority: 'normal' | 'high' | 'critical';
      durationMs?: number;
      interrupt?: boolean;
      bypassChannelBusy?: boolean;
    }
  ): boolean {
    if (!this.enabled) return false;

    const minGlobalGapMs =
      options.priority === 'critical' ? 2200 : options.priority === 'high' ? 4800 : 10500;
    if (options.nowMs - this.lastAnyCallMs < minGlobalGapMs) {
      return false;
    }

    if (this.isTopicCoolingDown(topic, options.nowMs)) {
      return false;
    }

    // Never talk over active broadcast commentary or ongoing radio unless urgent/manual
    if (!options.bypassChannelBusy && options.priority === 'normal' && raceNarrator.isChannelBusy()) {
      return false;
    }

    this.lastAnyCallMs = options.nowMs;
    this.topicCooldownUntil.set(topic, options.nowMs + options.topicCooldownMs);

    raceNarrator.speak('team_radio', message, {
      role: 'radio',
      speaker: this.getSpeakerLabel(),
      priority: options.priority,
      cooldownMs: options.priority === 'critical' ? 800 : 2400,
      durationMs: options.durationMs ?? 5000,
      interrupt: options.interrupt ?? options.priority !== 'normal',
    });
    return true;
  }

  private extractNeighbors(
    playerCar: CarState,
    allCars: CarState[],
    trackLength: number
  ): {
    carAhead: CarState | null;
    carBehind: CarState | null;
    gapAheadSec: number | null;
    gapBehindSec: number | null;
  } {
    if (!allCars.length) {
      return { carAhead: null, carBehind: null, gapAheadSec: null, gapBehindSec: null };
    }
    const sorted = [...allCars].sort((a, b) => a.finishPosition - b.finishPosition);
    const pIdx = sorted.findIndex((c) => c.id === playerCar.id || c.isPlayer);
    if (pIdx < 0) {
      return { carAhead: null, carBehind: null, gapAheadSec: null, gapBehindSec: null };
    }
    const carAhead = pIdx > 0 ? sorted[pIdx - 1] : null;
    const carBehind = pIdx < sorted.length - 1 ? sorted[pIdx + 1] : null;
    const gapAheadSec = carAhead ? computeGapSeconds(carAhead, playerCar, trackLength) : null;
    const gapBehindSec = carBehind ? computeGapSeconds(playerCar, carBehind, trackLength) : null;
    return { carAhead, carBehind, gapAheadSec, gapBehindSec };
  }

  public updateTelemetry(frame: RaceEngineerTelemetryFrame) {
    if (!this.enabled) return;

    const { playerCar, allCars, raceFlag, weather, totalLaps, sessionType, trackLength } = frame;
    if (!playerCar || playerCar.finished) return;

    const nowMs = frame.nowMs ?? performance.now();
    const totalProgress = playerCar.currentLap + playerCar.currentSplineT;

    // Reset post-pit latches whenever fuel/tires/wings are serviced
    if (playerCar.fuelLevel > 68) {
      this.fuelSaveWarned = false;
      this.fuelLowWarned = false;
      this.fuelCriticalWarned = false;
    }
    if (playerCar.tireWear > 80) {
      this.tireWearWarned = false;
      this.tireCriticalWarned = false;
    }
    if (playerCar.frontWingHealth > 88) this.frontDamageWarned = false;
    if (playerCar.rearWingHealth > 88) this.rearDamageWarned = false;
    if (playerCar.chassisHealth > 85 && playerCar.suspensionHealth > 85) {
      this.chassisDamageWarned = false;
    }

    // Track pit phase transitions
    if (playerCar.pitPhase !== this.prevPitPhase) {
      const prevPhase = this.prevPitPhase;
      this.prevPitPhase = playerCar.pitPhase;

      if (playerCar.pitPhase === 'requested') {
        this.dispatchCall(
          'pit_requested',
          'Box confirmado para esta volta! Alinhe na entrada do pit lane e respeite o limitador.',
          {
            nowMs,
            topicCooldownMs: 14000,
            priority: 'high',
            interrupt: false,
          }
        );
        return;
      }

      if (prevPhase === 'servicing' && playerCar.pitPhase === 'exiting') {
        this.postPitWarmupUntilLapProgress = totalProgress + 0.35;
        this.dispatchCall(
          'pit_exit',
          'Ótima parada da equipe! Pneus novos prontos, cuidado com a aderência na primeira curva.',
          {
            nowMs,
            topicCooldownMs: 18000,
            priority: 'high',
            interrupt: false,
          }
        );
        return;
      }
    }

    // Do not distract the driver while actively jacking/servicing in the pit box
    if (
      playerCar.pitPhase === 'entering' ||
      playerCar.pitPhase === 'jacking' ||
      playerCar.pitPhase === 'servicing'
    ) {
      return;
    }

    // Track flag transitions
    if (raceFlag !== this.prevFlag) {
      const oldFlag = this.prevFlag;
      this.prevFlag = raceFlag;
      if (raceFlag === 'vsc' || raceFlag === 'sc') {
        if (
          this.dispatchCall(
            'flag_caution',
            'Virtual Safety Car na pista! Mantenha velocidade controlada, boa janela para economizar combustível.',
            {
              nowMs,
              topicCooldownMs: 26000,
              priority: 'high',
              interrupt: false,
            }
          )
        ) {
          return;
        }
      } else if (raceFlag === 'yellow') {
        if (
          this.dispatchCall(
            'flag_caution',
            'Bandeira amarela no setor! Reduza o risco nas ultrapassagens até a pista ser liberada.',
            {
              nowMs,
              topicCooldownMs: 22000,
              priority: 'normal',
            }
          )
        ) {
          return;
        }
      } else if (raceFlag === 'green' && oldFlag !== 'green') {
        if (
          this.dispatchCall(
            'flag_green',
            'Bandeira verde, pista liberada! Hora de voltar ao ritmo máximo!',
            {
              nowMs,
              topicCooldownMs: 18000,
              priority: 'high',
              interrupt: false,
            }
          )
        ) {
          return;
        }
      }
    }

    // Skip early launch chaos during the first ~4.5 seconds of the race
    if (playerCar.totalTime < 4.5) {
      this.prevLap = playerCar.currentLap;
      this.lapStartFuel = playerCar.fuelLevel;
      return;
    }

    const { carAhead, carBehind, gapAheadSec, gapBehindSec } = this.extractNeighbors(
      playerCar,
      allCars,
      trackLength
    );

    // Track lap transitions & fuel consumption per lap
    const lapChanged = playerCar.currentLap > this.prevLap;
    if (lapChanged) {
      const usedThisLap = this.lapStartFuel - playerCar.fuelLevel;
      if (usedThisLap > 1 && usedThisLap < 45 && playerCar.pitStopsCount === 0) {
        this.estimatedFuelBurnPerLap =
          this.estimatedFuelBurnPerLap > 0
            ? this.estimatedFuelBurnPerLap * 0.5 + usedThisLap * 0.5
            : usedThisLap;
      }
      this.lapStartFuel = playerCar.fuelLevel;
      this.prevLap = playerCar.currentLap;
    }

    const lapsRemaining = Math.max(0.15, totalLaps - playerCar.currentLap + (1 - playerCar.currentSplineT));
    const projectedFuelNeed =
      this.estimatedFuelBurnPerLap > 0 ? this.estimatedFuelBurnPerLap * lapsRemaining : 0;

    // 1. CRITICAL SAFETY / STRATEGY ALERTS (Highest Priority)
    if (playerCar.fuelLevel <= 11 && !this.fuelCriticalWarned) {
      this.fuelCriticalWarned = true;
      if (
        this.dispatchCall(
          'fuel_critical',
          'Combustível crítico! Entre nos boxes imediatamente nesta volta ou reduza o ritmo ao máximo!',
          {
            nowMs,
            topicCooldownMs: 24000,
            priority: 'critical',
            bypassChannelBusy: true,
          }
        )
      ) {
        return;
      }
    }

    if (playerCar.tireWear <= 27 && !this.tireCriticalWarned && playerCar.pitPhase === 'none') {
      this.tireCriticalWarned = true;
      if (
        this.dispatchCall(
          'tire_critical',
          'Pneus no limite crítico de desgaste! Aderência caindo rápido, aperte B para chamar os boxes!',
          {
            nowMs,
            topicCooldownMs: 32000,
            priority: 'high',
            interrupt: false,
          }
        )
      ) {
        return;
      }
    }

    // Weather / Compound Mismatch
    const isSlick =
      playerCar.tireCompound === 'soft' ||
      playerCar.tireCompound === 'medium' ||
      playerCar.tireCompound === 'hard';
    if (weather === 'rain' && isSlick && playerCar.totalTime > 9) {
      if (
        this.dispatchCall(
          'weather_compound',
          'Pista molhada com pneus slick! Entre nos boxes para colocar pneus intermediários ou de chuva!',
          {
            nowMs,
            topicCooldownMs: 42000,
            priority: 'high',
            interrupt: false,
          }
        )
      ) {
        return;
      }
    } else if (weather !== 'rain' && playerCar.tireCompound === 'wet' && playerCar.totalTime > 12) {
      if (
        this.dispatchCall(
          'weather_compound',
          'Pista seca! Os pneus de chuva estão superaquecendo, pare nos boxes para voltar aos pneus slick!',
          {
            nowMs,
            topicCooldownMs: 42000,
            priority: 'high',
            interrupt: false,
          }
        )
      ) {
        return;
      }
    }

    // 2. DAMAGE ALERTS
    if (playerCar.frontWingHealth < 70 && !this.frontDamageWarned) {
      this.frontDamageWarned = true;
      if (
        this.dispatchCall(
          'damage_front',
          'Dano na asa dianteira! O carro vai sair mais de frente nas curvas rápidas, avalie parar no box.',
          {
            nowMs,
            topicCooldownMs: 38000,
            priority: 'high',
            interrupt: false,
          }
        )
      ) {
        return;
      }
    }

    if (playerCar.rearWingHealth < 70 && !this.rearDamageWarned) {
      this.rearDamageWarned = true;
      if (
        this.dispatchCall(
          'damage_rear',
          'Asa traseira avariada! Cuidado com a traseira solta nas freadas mais fortes.',
          {
            nowMs,
            topicCooldownMs: 38000,
            priority: 'high',
            interrupt: false,
          }
        )
      ) {
        return;
      }
    }

    if (
      (playerCar.chassisHealth < 58 || playerCar.suspensionHealth < 58) &&
      !this.chassisDamageWarned
    ) {
      this.chassisDamageWarned = true;
      if (
        this.dispatchCall(
          'damage_chassis',
          'Danos estruturais no carro! Evite atacar as zebras altas ou entre nos boxes para reparo.',
          {
            nowMs,
            topicCooldownMs: 40000,
            priority: 'high',
            interrupt: false,
          }
        )
      ) {
        return;
      }
    }

    // 3. FUEL SAVING & LOW FUEL STRATEGY
    if (playerCar.fuelLevel <= 22 && lapsRemaining >= 0.85 && !this.fuelLowWarned) {
      this.fuelLowWarned = true;
      if (
        this.dispatchCall(
          'fuel_low',
          'Combustível baixo! Economize combustível nas retas e prepare a entrada nos boxes.',
          {
            nowMs,
            topicCooldownMs: 32000,
            priority: 'high',
            interrupt: false,
          }
        )
      ) {
        return;
      }
    }

    const fuelDeficitLikely =
      projectedFuelNeed > 0 && playerCar.fuelLevel < projectedFuelNeed + 4 && lapsRemaining >= 1;
    if ((playerCar.fuelLevel <= 36 || fuelDeficitLikely) && !this.fuelSaveWarned && lapsRemaining >= 0.9) {
      this.fuelSaveWarned = true;
      if (
        this.dispatchCall(
          'fuel_save',
          'Combustível em nível de alerta. Faça lift and coast antes das freadas e troque a marcha um pouco mais cedo.',
          {
            nowMs,
            topicCooldownMs: 45000,
            priority: 'normal',
          }
        )
      ) {
        return;
      }
    }

    // 4. TIRE WEAR & TEMPERATURE ADVICE
    if (playerCar.tireWear <= 46 && !this.tireWearWarned && lapsRemaining >= 0.8) {
      this.tireWearWarned = true;
      const wheels = playerCar.wheels;
      const frontAvg = (wheels.flWear + wheels.frWear) * 0.5;
      const rearAvg = (wheels.rlWear + wheels.rrWear) * 0.5;
      const msg =
        frontAvg + 6 < rearAvg
          ? 'Desgaste acentuado nos pneus dianteiros. Evite travar roda nas freadas e planeje o pit stop.'
          : rearAvg + 6 < frontAvg
          ? 'Desgaste acentuado nos pneus traseiros. Dosar o acelerador na saída de curva vai preservar a borracha.'
          : 'Pneus abaixo de cinquenta por cento de vida útil. A janela de boxes está aberta quando precisar.';
      if (
        this.dispatchCall('tire_wear', msg, {
          nowMs,
          topicCooldownMs: 45000,
          priority: 'normal',
        })
      ) {
        return;
      }
    }

    if (playerCar.tireTemp > 103.5) {
      if (
        this.dispatchCall(
          'tire_hot',
          'Temperatura dos pneus subindo demais! Evite derrapar nas saídas e suavize o volante nas curvas longas.',
          {
            nowMs,
            topicCooldownMs: 40000,
            priority: 'normal',
          }
        )
      ) {
        return;
      }
    } else if (
      playerCar.tireTemp < 60 &&
      (playerCar.totalTime > 10 || totalProgress < this.postPitWarmupUntilLapProgress)
    ) {
      if (
        this.dispatchCall(
          'tire_cold',
          'Pneus ainda frios! Seja progressivo no acelerador até atingir a temperatura ideal de aderência.',
          {
            nowMs,
            topicCooldownMs: 42000,
            priority: 'normal',
          }
        )
      ) {
        return;
      }
    }

    // 5. FINAL LAP TACTICAL BRIEFING (Race only)
    if (
      sessionType === 'race' &&
      totalLaps >= 2 &&
      playerCar.currentLap === totalLaps &&
      playerCar.currentSplineT > 0.08 &&
      !this.finalLapCalled
    ) {
      this.finalLapCalled = true;
      const finalMsg =
        playerCar.finishPosition === 1 && gapBehindSec !== null && gapBehindSec < 2.2
          ? 'Última volta! Segure o traçado defensivo e proteja a linha interna até a bandeirada!'
          : gapAheadSec !== null && gapAheadSec < 2.2
          ? 'Última volta! Tudo ou nada agora, use o vácuo para buscar a ultrapassagem!'
          : 'Última volta! Mantenha a concentração e leve o carro limpo até a linha de chegada!';
      if (
        this.dispatchCall('final_lap', finalMsg, {
          nowMs,
          topicCooldownMs: 60000,
          priority: 'normal',
        })
      ) {
        return;
      }
    }

    // 6. REAL-TIME GAP UPDATES & BATTLE RADIO (Race mode)
    if (sessionType === 'race' && playerCar.totalTime > 8) {
      // Attack window: entering < 1.15s behind car ahead
      if (
        gapAheadSec !== null &&
        gapAheadSec <= 1.15 &&
        (this.prevGapAhead === null || this.prevGapAhead > 1.35) &&
        !this.isTopicCoolingDown('gap_attack', nowMs)
      ) {
        const opp = carAhead?.name.replace(' (Você)', '');
        const msg = opp
          ? `Você entrou na zona de ataque atrás de ${opp}, menos de um segundo! Use o vácuo na reta.`
          : 'Diferença para o carro da frente caiu para menos de um segundo! Use o vácuo na reta para atacar.';
        if (
          this.dispatchCall('gap_attack', msg, {
            nowMs,
            topicCooldownMs: 28000,
            priority: 'normal',
          })
        ) {
          this.prevGapAhead = gapAheadSec;
          return;
        }
      }

      // Defending pressure: rival closes inside 0.95s behind
      if (
        gapBehindSec !== null &&
        gapBehindSec <= 0.95 &&
        playerCar.finishPosition <= 6 &&
        (this.prevGapBehind === null || this.prevGapBehind > 1.25) &&
        !this.isTopicCoolingDown('gap_defend', nowMs)
      ) {
        if (
          this.dispatchCall(
            'gap_defend',
            'Atenção nos espelhos, carro atrás a menos de um segundo! Feche a linha interna nas freadas.',
            {
              nowMs,
              topicCooldownMs: 28000,
              priority: 'normal',
            }
          )
        ) {
          this.prevGapBehind = gapBehindSec;
          return;
        }
      }

      // Closing rate detector (~6s window)
      if (gapAheadSec !== null) {
        if (this.gapSampleMs === 0 || nowMs - this.gapSampleMs > 7000) {
          if (
            this.gapAheadBaseline !== null &&
            this.gapAheadBaseline - gapAheadSec >= 0.85 &&
            gapAheadSec > 1.2 &&
            gapAheadSec < 6.5
          ) {
            if (
              this.dispatchCall(
                'gap_closing',
                'Você está tirando diferença para o carro da frente! Mantenha esse ritmo forte nas saídas de curva.',
                {
                  nowMs,
                  topicCooldownMs: 36000,
                  priority: 'normal',
                }
              )
            ) {
              this.gapAheadBaseline = gapAheadSec;
              this.gapSampleMs = nowMs;
              return;
            }
          }
          this.gapAheadBaseline = gapAheadSec;
          this.gapSampleMs = nowMs;
        }
      }

      // Comfortable P1 lead management
      if (
        playerCar.finishPosition === 1 &&
        playerCar.currentLap >= 2 &&
        gapBehindSec !== null &&
        gapBehindSec >= 3.2
      ) {
        if (
          this.dispatchCall(
            'gap_lead',
            'Liderança sólida com mais de três segundos de vantagem! Gerencie os pneus sem arriscar nas zebras.',
            {
              nowMs,
              topicCooldownMs: 48000,
              priority: 'normal',
            }
          )
        ) {
          return;
        }
      }

      // New lap gap & strategy briefing
      if (lapChanged && playerCar.currentLap >= 2 && playerCar.currentLap < totalLaps) {
        const msg = this.buildLapBriefing(playerCar, gapAheadSec, gapBehindSec, sessionType);
        if (msg) {
          this.dispatchCall('lap_briefing', msg, {
            nowMs,
            topicCooldownMs: 22000,
            priority: 'normal',
          });
        }
      }
    } else if (lapChanged && playerCar.currentLap >= 2) {
      // Practice / Qualifying split delta radio update
      const msg = this.buildLapBriefing(playerCar, gapAheadSec, gapBehindSec, sessionType);
      if (msg) {
        this.dispatchCall('lap_briefing', msg, {
          nowMs,
          topicCooldownMs: 18000,
          priority: 'normal',
        });
      }
    }

    this.prevGapAhead = gapAheadSec;
    this.prevGapBehind = gapBehindSec;
  }

  private buildLapBriefing(
    playerCar: CarState,
    gapAheadSec: number | null,
    gapBehindSec: number | null,
    sessionType: 'race' | 'practice' | 'qualifying'
  ): string | null {
    if (sessionType !== 'race') {
      if (typeof playerCar.splitDelta === 'number' && Number.isFinite(playerCar.splitDelta)) {
        if (playerCar.splitDelta < -0.15) {
          return 'Excelente parcial, você está baixando o seu melhor tempo! Continue atacando as tangências.';
        }
        if (playerCar.splitDelta > 0.35) {
          return 'Perdemos alguns décimos nesta volta. Foque na freada mais limpa para ganhar saída de curva.';
        }
      }
      return 'Volta consistente! Pneus e equilíbrio do carro estáveis, siga buscando o limite.';
    }

    if (playerCar.finishPosition === 1) {
      if (gapBehindSec !== null) {
        return `Você lidera a corrida com ${bucketGapPhrase(gapBehindSec)} de vantagem! Mantenha o ritmo constante.`;
      }
      return 'Liderança firme na pista! Continue limpo nas freadas.';
    }

    if (gapAheadSec !== null) {
      return `Posição P${playerCar.finishPosition}, diferença de ${bucketGapPhrase(gapAheadSec)} para o carro da frente. Mantenha o foco.`;
    }
    return null;
  }

  /**
   * Manual Radio Check (key T or HUD Radio button) — gives instant contextual Race Engineer advice.
   */
  public requestRadioUpdate(frame: RaceEngineerTelemetryFrame) {
    const nowMs = frame.nowMs ?? performance.now();
    const { playerCar, allCars, weather, totalLaps, sessionType, trackLength } = frame;
    if (!playerCar) return;

    const { carAhead, gapAheadSec, gapBehindSec } = this.extractNeighbors(
      playerCar,
      allCars,
      trackLength
    );

    const isSlick =
      playerCar.tireCompound === 'soft' ||
      playerCar.tireCompound === 'medium' ||
      playerCar.tireCompound === 'hard';

    let message: string;
    if (playerCar.fuelLevel <= 15) {
      message = 'Alerta de combustível baixo! Economize nas retas e entre nos boxes nesta volta!';
    } else if (weather === 'rain' && isSlick) {
      message = 'Pista molhada com pneus slick! Chame o box para intermediários ou pneus de chuva!';
    } else if (playerCar.tireWear <= 30) {
      message = 'Desgaste crítico nos pneus! Hora de parar nos boxes com a tecla B.';
    } else if (playerCar.frontWingHealth < 72 || playerCar.rearWingHealth < 72) {
      message = 'Temos dano aerodinâmico nas asas! Cuidado nas curvas rápidas ou pare no box para reparo.';
    } else if (playerCar.tireTemp > 103) {
      message = 'Pneus superaquecidos! Suavize a entrada de curva para baixar a temperatura.';
    } else if (playerCar.tireTemp < 60) {
      message = 'Pneus ainda frios! Ganhe temperatura progressivamente antes de atacar forte.';
    } else if (sessionType === 'race' && playerCar.finishPosition === 1) {
      message =
        gapBehindSec !== null
          ? `Você está em P1 com ${bucketGapPhrase(gapBehindSec)} sobre o segundo! Pneus e combustível sob controle.`
          : 'Liderança firme em P1! Tudo nominal no carro, mantenha a consistência.';
    } else if (sessionType === 'race' && gapAheadSec !== null) {
      const opp = carAhead?.name.replace(' (Você)', '');
      message =
        gapAheadSec <= 1.25 && opp
          ? `Em P${playerCar.finishPosition}, colado em ${opp} a ${bucketGapPhrase(gapAheadSec)}! Use o vácuo para passar.`
          : `Você está em P${playerCar.finishPosition}, a ${bucketGapPhrase(gapAheadSec)} do carro da frente. Ritmo firme!`;
    } else {
      const lapsLeft = Math.max(1, totalLaps - playerCar.currentLap + 1);
      message = `Tudo nominal no carro! Pneus saudáveis e combustível sob controle, restam ${lapsLeft} voltas.`;
    }

    // Manual player request always plays immediately even if auto-radio is turned down/cooling
    const prevEnabled = this.enabled;
    this.enabled = true;
    this.topicCooldownUntil.delete('radio_check');
    this.lastAnyCallMs = Math.min(this.lastAnyCallMs, nowMs - 6000);
    this.dispatchCall('radio_check', message, {
      nowMs,
      topicCooldownMs: 3200,
      priority: 'high',
      durationMs: 5200,
      interrupt: true,
      bypassChannelBusy: true,
    });
    this.enabled = prevEnabled;
  }
}

export const raceEngineer = new RaceEngineer();
