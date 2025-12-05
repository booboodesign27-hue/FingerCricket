import { GoogleGenAI } from "@google/genai";
import { GameState } from "../types";

// Initialize Gemini
// Note: We use process.env.API_KEY as per instructions.
const getClient = () => {
  const apiKey = process.env.API_KEY;
  if (!apiKey) return null;
  return new GoogleGenAI({ apiKey });
};

export const generateCommentary = async (
  gameState: GameState, 
  previousState: GameState | null
): Promise<string> => {
  const ai = getClient();
  if (!ai) return "Let's play!";

  const winner = gameState.status === 'human_won' ? 'Human' : gameState.status === 'computer_won' ? 'Computer' : null;
  
  const context = `
    You are a witty, slightly sarcastic sports commentator for a game of "Finger Cricket".
    
    Current State:
    Human Hands: L=${gameState.human.left}, R=${gameState.human.right}
    Computer Hands: L=${gameState.computer.left}, R=${gameState.computer.right}
    Last Move: ${gameState.lastMoveDescription}
    Status: ${gameState.status}
    
    Rules Context:
    - 2 fingers per hand start.
    - Attack adds 2.
    - 5 fingers = Knockout (0).
    - >5 wraps around (e.g., 6 becomes 1).
    - Split allowed on even totals.
  `;

  let prompt = "Provide a very short (max 15 words) commentary on the last move.";

  if (winner) {
    prompt = `The game is over. ${winner} won. Give a short, funny 10-word victory or defeat remark.`;
  } else if (gameState.turn === 'human') {
    prompt += " It is now the Human's turn. Taunt them slightly or give advice.";
  }

  try {
    const response = await ai.models.generateContent({
      model: 'gemini-2.5-flash',
      contents: [
        { text: context },
        { text: prompt }
      ],
      config: {
        maxOutputTokens: 50,
        temperature: 0.8,
      }
    });
    
    return response.text?.trim() || "What a move!";
  } catch (error) {
    console.error("Gemini commentary failed", error);
    return "Calculated move...";
  }
};
