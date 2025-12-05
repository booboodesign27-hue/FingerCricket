export interface HandState {
  fingers: number;
}

export interface PlayerState {
  left: number;
  right: number;
}

export type PlayerType = 'human' | 'computer';

export interface GameState {
  human: PlayerState;
  computer: PlayerState;
  turn: PlayerType;
  status: 'ongoing' | 'human_won' | 'computer_won';
  lastMoveDescription: string;
}

export type HandSide = 'left' | 'right';

export interface Move {
  type: 'attack' | 'split';
  sourceHand?: HandSide; // For attack
  targetHand?: HandSide; // For attack
}

declare global {
  interface Window {
    solana?: any;
    solflare?: any;
  }
}
