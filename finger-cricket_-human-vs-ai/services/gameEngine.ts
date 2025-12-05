import { GameState, PlayerState, Move, HandSide } from '../types';

export const INITIAL_STATE: GameState = {
  human: { left: 2, right: 2 },
  computer: { left: 2, right: 2 },
  turn: 'human',
  status: 'ongoing',
  lastMoveDescription: 'Game Start',
};

// Attack always adds 2
const ATTACK_VALUE = 2;

// Rule: 5 -> 0, >5 -> val - 5
const calculateFingerCount = (current: number, add: number): number => {
  const total = current + add;
  if (total === 5) return 0;
  if (total > 5) return total - 5;
  return total;
};

const isHandActive = (fingers: number) => fingers > 0;

const isPlayerOut = (player: PlayerState) => player.left === 0 && player.right === 0;

const canSplit = (player: PlayerState): boolean => {
  // Rule 4: Both hands active, Total even, Split must be equal.
  // Implicit: Split must actually change state (e.g. 2 & 2 -> 2 & 2 is pointless, but 1 & 3 -> 2 & 2 is valid)
  if (!isHandActive(player.left) || !isHandActive(player.right)) return false;
  const total = player.left + player.right;
  if (total % 2 !== 0) return false;
  
  // Prevent splitting if hands are already equal (useless move)
  if (player.left === player.right) return false;

  return true;
};

export const applyMove = (currentState: GameState, move: Move): GameState => {
  const newState = JSON.parse(JSON.stringify(currentState)); // Deep copy
  const activePlayerKey = newState.turn;
  const opponentKey = activePlayerKey === 'human' ? 'computer' : 'human';
  
  const activePlayer = newState[activePlayerKey];
  const opponentPlayer = newState[opponentKey];

  if (move.type === 'attack') {
    if (!move.sourceHand || !move.targetHand) throw new Error("Invalid attack parameters");
    
    // Validate active hands
    if (activePlayer[move.sourceHand] === 0) throw new Error("Cannot attack with empty hand");
    if (opponentPlayer[move.targetHand] === 0) throw new Error("Cannot attack empty hand");

    // Apply Attack Rule (+2)
    const currentFingers = opponentPlayer[move.targetHand];
    opponentPlayer[move.targetHand] = calculateFingerCount(currentFingers, ATTACK_VALUE);
    
    newState.lastMoveDescription = `${activePlayerKey === 'human' ? 'Human' : 'Computer'} attacked ${move.targetHand === 'left' ? 'L' : 'R'} (+2)`;
  
  } else if (move.type === 'split') {
    if (!canSplit(activePlayer)) throw new Error("Invalid split move");
    
    const total = activePlayer.left + activePlayer.right;
    const splitVal = total / 2;
    activePlayer.left = splitVal;
    activePlayer.right = splitVal;
    
    newState.lastMoveDescription = `${activePlayerKey === 'human' ? 'Human' : 'Computer'} split fingers (${splitVal} & ${splitVal})`;
  }

  // Check Win Condition
  if (isPlayerOut(opponentPlayer)) {
    newState.status = activePlayerKey === 'human' ? 'human_won' : 'computer_won';
  } else {
    newState.turn = opponentKey;
  }

  return newState;
};

export const getComputerMove = (state: GameState): Move => {
  const cpu = state.computer;
  const human = state.human;

  // Helper to simulate attack result
  const simulateAttack = (targetVal: number) => calculateFingerCount(targetVal, ATTACK_VALUE);

  // Priority 1: Try to knock out Human
  // Knockout condition: hand becomes 0.
  // Target needed: Human hand needs to be 3 (3+2=5->0).
  const targetForKill = 3;
  
  // Check Human Left
  if (isHandActive(human.left) && human.left === targetForKill) {
    // Attack with first available hand
    const source: HandSide = isHandActive(cpu.left) ? 'left' : 'right';
    return { type: 'attack', sourceHand: source, targetHand: 'left' };
  }
  // Check Human Right
  if (isHandActive(human.right) && human.right === targetForKill) {
    const source: HandSide = isHandActive(cpu.left) ? 'left' : 'right';
    return { type: 'attack', sourceHand: source, targetHand: 'right' };
  }

  // Priority 2: Prevent Human Split
  // If Human can split (both active, even total), attack to make total odd.
  // Attack always adds 2, so it keeps parity (Even + 2 = Even, Odd + 2 = Odd). 
  // Wait... 
  // If Human has 1 & 3 (Total 4, Even). Attack 1 -> 1+2=3. New State: 3 & 3 (Total 6, Even). Parity doesn't change with +2!
  // Let's check wrap around. 
  // 4 + 2 = 6 -> 1. 
  // If Human has 4 (Left) & 2 (Right) = Total 6 (Even).
  // Attack Left (4): 4+2 = 6 -> 1. New State: 1 & 2 = Total 3 (Odd).
  // So attacking a hand with 4 flips parity? 
  // 4 + 2 = 1 (Odd). (Old val 4 was Even). Parity flip!
  // Attacking a hand with 1: 1+2=3. (Odd -> Odd). No flip.
  // Attacking a hand with 2: 2+2=4. (Even -> Even). No flip.
  // Attacking a hand with 3: 3+2=5->0. (Odd -> Zero/Even). Parity flip!
  // So to break an even total, we must attack a hand that is 4 or 3.
  
  if (canSplit(human)) {
    // Try to attack a '4' or '3' to change parity or kill.
    // (Killing 3 is already covered by Priority 1, so look for 4)
    if (human.left === 4 && isHandActive(cpu.left)) return { type: 'attack', sourceHand: 'left', targetHand: 'left' };
    if (human.left === 4 && isHandActive(cpu.right)) return { type: 'attack', sourceHand: 'right', targetHand: 'left' };
    if (human.right === 4 && isHandActive(cpu.left)) return { type: 'attack', sourceHand: 'left', targetHand: 'right' };
    if (human.right === 4 && isHandActive(cpu.right)) return { type: 'attack', sourceHand: 'right', targetHand: 'right' };
  }

  // Priority 3: Improve Computer Position (Split)
  if (canSplit(cpu)) {
    // Simple heuristic: If splitting balances hands or saves a hand from being 3 (vulnerable to kill), do it.
    // Or just follow priority blindly as "may split".
    // Let's split if we have uneven hands (e.g. 1 & 3) to becoming 2 & 2 (safer from kill? No 2 is safe, 3 is dangerous).
    // If we have 4 & 0... wait we can't split if one is 0.
    // If we have 1 & 3 -> 2 & 2. 
    // 3 is vulnerable. 2 is safe. So splitting 1 & 3 is good.
    return { type: 'split' };
  }

  // Priority 4: Otherwise, perform any valid attack.
  // Prefer using a hand that is 'safe' or random?
  // Let's just pick valid source and target.
  const source: HandSide = isHandActive(cpu.left) ? 'left' : 'right';
  const target: HandSide = isHandActive(human.left) ? 'left' : 'right';
  
  return { type: 'attack', sourceHand: source, targetHand: target };
};
