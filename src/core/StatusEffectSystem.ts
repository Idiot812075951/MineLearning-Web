import { GAME_CONFIG } from '../config/gameConfig';
import { applyDamageToDeposit } from './FieldResourceSystem';
import type { SimulationState } from './types';

export const applyFireEffect = (state: SimulationState, depositId: string): boolean => {
  const deposit = state.deposits.find((candidate) => candidate.id === depositId && candidate.health > 0);
  if (deposit === undefined) return false;
  deposit.effects.fireRemainingSeconds = GAME_CONFIG.statusEffects.fireDurationSeconds;
  deposit.effects.fireTickAccumulatorSeconds = 0;
  return true;
};

export const applyIceEffect = (state: SimulationState, depositId: string): boolean => {
  const deposit = state.deposits.find((candidate) => candidate.id === depositId && candidate.health > 0);
  if (deposit === undefined) return false;
  deposit.effects.iceRemainingSeconds = GAME_CONFIG.statusEffects.iceDurationSeconds;
  return true;
};

export const updateStatusEffects = (state: SimulationState, seconds: number): void => {
  for (const deposit of state.deposits) {
    if (deposit.health <= 0) continue;
    if (deposit.effects.fireRemainingSeconds > 0) {
      const activeSeconds = Math.min(seconds, deposit.effects.fireRemainingSeconds);
      deposit.effects.fireRemainingSeconds = Math.max(0, deposit.effects.fireRemainingSeconds - seconds);
      deposit.effects.fireTickAccumulatorSeconds += activeSeconds;
      applyDamageToDeposit(
        state,
        deposit.id,
        GAME_CONFIG.statusEffects.fireDamagePerSecond * activeSeconds,
      );
    }
    if (deposit.effects.iceRemainingSeconds > 0) {
      deposit.effects.iceRemainingSeconds = Math.max(0, deposit.effects.iceRemainingSeconds - seconds);
    }
  }
};
