import React, { useState, useEffect, useCallback } from 'react';
import { GameState, HandSide, PlayerType, Move } from './types';
import { INITIAL_STATE, applyMove, getComputerMove } from './services/gameEngine';
import { generateCommentary } from './services/geminiService';
import { connectWallet, processEntryFee } from './services/solanaService';
import Hand from './components/Hand';
import { Sword, Split, RotateCcw, Cpu, User, Wallet, Loader2, Lock } from 'lucide-react';

const App: React.FC = () => {
  // Game State
  const [gameState, setGameState] = useState<GameState>(INITIAL_STATE);
  const [selectedHand, setSelectedHand] = useState<HandSide | null>(null);
  const [commentary, setCommentary] = useState<string>("Prepare for battle!");
  const [isProcessing, setIsProcessing] = useState(false);

  // Wallet / Payment State
  const [walletAddress, setWalletAddress] = useState<string | null>(null);
  const [isPaid, setIsPaid] = useState(false);
  const [paymentStatus, setPaymentStatus] = useState<'idle' | 'processing' | 'success' | 'error'>('idle');
  const [errorMessage, setErrorMessage] = useState<string>("");

  // Check if splitting is possible for human
  const canHumanSplit = useCallback(() => {
    const { human } = gameState;
    return (
      human.left > 0 && 
      human.right > 0 && 
      (human.left + human.right) % 2 === 0 &&
      human.left !== human.right
    );
  }, [gameState]);

  // Handle Turn Progression
  useEffect(() => {
    if (!isPaid) return;

    const handleComputerTurn = async () => {
      if (gameState.status !== 'ongoing' || gameState.turn !== 'computer') return;

      setIsProcessing(true);
      
      // Artificial delay for realism
      await new Promise(resolve => setTimeout(resolve, 1500));

      try {
        const move = getComputerMove(gameState);
        const nextState = applyMove(gameState, move);
        setGameState(nextState);
        
        // Fetch AI Commentary
        const comment = await generateCommentary(nextState, gameState);
        setCommentary(comment);
      } catch (error) {
        console.error("Game Engine Error", error);
      } finally {
        setIsProcessing(false);
      }
    };

    handleComputerTurn();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [gameState.turn, gameState.status, isPaid]);

  // Handle Human Interactions
  const handleHandClick = (side: HandSide, owner: PlayerType) => {
    if (!isPaid) return;
    if (gameState.turn !== 'human' || gameState.status !== 'ongoing' || isProcessing) return;

    // Deselect if clicking same hand
    if (owner === 'human' && selectedHand === side) {
      setSelectedHand(null);
      return;
    }

    // Select Source Hand
    if (owner === 'human') {
      if (gameState.human[side] === 0) return; // Cannot select dead hand
      setSelectedHand(side);
      return;
    }

    // Select Target Hand (Attack Execution)
    if (owner === 'computer' && selectedHand) {
      if (gameState.computer[side] === 0) return; // Cannot attack dead hand
      
      setIsProcessing(true);
      try {
        const move: Move = {
          type: 'attack',
          sourceHand: selectedHand,
          targetHand: side
        };
        const nextState = applyMove(gameState, move);
        setGameState(nextState);
        setSelectedHand(null);
        
        // Quick local commentary or loading for AI
        setCommentary("Nice hit! Computer is thinking...");
      } catch (e) {
        console.error(e);
      } finally {
        setIsProcessing(false);
      }
    }
  };

  const handleSplit = () => {
    if (!isPaid) return;
    if (gameState.turn !== 'human' || isProcessing) return;
    
    setIsProcessing(true);
    try {
      const move: Move = { type: 'split' };
      const nextState = applyMove(gameState, move);
      setGameState(nextState);
      setSelectedHand(null);
      setCommentary("Splitting forces...");
    } catch (e) {
      console.error(e);
    } finally {
      setIsProcessing(false);
    }
  };

  const resetGame = () => {
    // When resetting, we keep the paid status active for the session or reset it?
    // Usually pay per game means reset isPaid. Let's assume pay per game.
    setIsPaid(false);
    setPaymentStatus('idle');
    setGameState(INITIAL_STATE);
    setCommentary("New Game Started. Good Luck!");
    setSelectedHand(null);
  };

  // --- Wallet & Payment Handlers ---

  const handleConnect = async () => {
    setErrorMessage("");
    try {
      const address = await connectWallet();
      if (address) {
        setWalletAddress(address);
      }
    } catch (e: any) {
      setErrorMessage(e.message || "Failed to connect wallet");
    }
  };

  const handlePay = async () => {
    if (!walletAddress) return;
    setPaymentStatus('processing');
    setErrorMessage("");
    try {
      await processEntryFee(walletAddress);
      setPaymentStatus('success');
      setTimeout(() => {
        setIsPaid(true);
        setCommentary("Entry Fee Paid! Fight!");
      }, 1000);
    } catch (e: any) {
      setPaymentStatus('error');
      setErrorMessage(e.message || "Payment failed");
    }
  };

  // --- RENDER ---

  if (!isPaid) {
    return (
       <div className="min-h-screen bg-slate-900 text-slate-100 flex flex-col items-center justify-center p-4 font-sans selection:bg-cyan-500/30">
          <div className="max-w-md w-full bg-slate-800/50 border border-slate-700 p-8 rounded-3xl shadow-2xl flex flex-col gap-6 items-center text-center">
            
            <div className="space-y-2">
              <h1 className="text-3xl font-black bg-clip-text text-transparent bg-gradient-to-r from-cyan-400 to-blue-500">
                FINGER CRICKET
              </h1>
              <p className="text-slate-400 font-mono text-sm">HUMAN v AI ARENA</p>
            </div>

            <div className="w-full h-[1px] bg-slate-700/50" />

            {/* Wallet Section */}
            {!walletAddress ? (
              <div className="flex flex-col gap-4 w-full">
                <p className="text-slate-300">Connect your Solana wallet to enter the arena.</p>
                <button 
                  onClick={handleConnect}
                  className="w-full py-4 bg-[#512da8] hover:bg-[#4527a0] text-white font-bold rounded-xl flex items-center justify-center gap-3 transition-all hover:scale-[1.02]"
                >
                  <Wallet className="w-6 h-6" />
                  Connect Wallet
                </button>
                {errorMessage && <p className="text-rose-400 text-xs font-mono">{errorMessage}</p>}
                <p className="text-xs text-slate-500">Supports Phantom, Solflare, Backpack, etc.</p>
              </div>
            ) : (
              <div className="flex flex-col gap-6 w-full animate-in fade-in slide-in-from-bottom-4">
                 <div className="bg-slate-900/50 p-4 rounded-xl flex items-center justify-between border border-slate-700">
                    <div className="flex items-center gap-2 text-sm text-slate-400">
                      <Wallet size={16} />
                      <span>{walletAddress.slice(0, 4)}...{walletAddress.slice(-4)}</span>
                    </div>
                    <div className="text-xs bg-green-900/30 text-green-400 px-2 py-1 rounded">Connected</div>
                 </div>

                 <div className="flex flex-col gap-2">
                    <div className="flex justify-between text-sm font-bold">
                       <span className="text-slate-400">Entry Fee</span>
                       <span className="text-cyan-400">0.002 SOL</span>
                    </div>
                    <button 
                      onClick={handlePay}
                      disabled={paymentStatus === 'processing'}
                      className={`
                        w-full py-4 rounded-xl font-bold flex items-center justify-center gap-3 transition-all
                        ${paymentStatus === 'processing' 
                          ? 'bg-slate-700 text-slate-400 cursor-wait' 
                          : 'bg-cyan-600 hover:bg-cyan-500 text-white hover:scale-[1.02] shadow-lg shadow-cyan-900/20'}
                      `}
                    >
                      {paymentStatus === 'processing' ? (
                        <>
                          <Loader2 className="animate-spin" />
                          Processing...
                        </>
                      ) : (
                        <>
                          <Lock size={18} />
                          PAY TO PLAY
                        </>
                      )}
                    </button>
                 </div>
                 {errorMessage && <p className="text-rose-400 text-xs font-mono">{errorMessage}</p>}
                 {paymentStatus === 'success' && <p className="text-green-400 text-xs font-mono">Payment Successful! Starting...</p>}
              </div>
            )}
          </div>
       </div>
    );
  }

  return (
    <div className="min-h-screen bg-slate-900 text-slate-100 flex flex-col items-center p-4 font-sans selection:bg-cyan-500/30">
      
      {/* Header */}
      <header className="w-full max-w-lg flex justify-between items-center mb-8 border-b border-slate-700 pb-4">
        <h1 className="text-xl font-bold bg-clip-text text-transparent bg-gradient-to-r from-cyan-400 to-blue-500">
          FINGER CRICKET
        </h1>
        <div className="flex flex-col items-end">
          <div className="text-xs text-slate-500 font-mono">HUMAN v AI</div>
          <div className="text-[10px] text-green-500/50 font-mono">PAID: 0.002 SOL</div>
        </div>
      </header>

      {/* Game Area */}
      <main className="w-full max-w-lg flex flex-col gap-8 relative">
        
        {/* Computer Side */}
        <div className="relative p-6 rounded-3xl bg-slate-800/50 border border-slate-700/50 shadow-xl">
          <div className="flex justify-between items-center mb-4">
            <div className="flex items-center gap-2 text-rose-400 font-bold">
              <Cpu size={20} />
              <span>COMPUTER</span>
            </div>
            {gameState.turn === 'computer' && gameState.status === 'ongoing' && (
              <span className="text-xs text-rose-500 animate-pulse font-mono">THINKING...</span>
            )}
          </div>
          <div className="flex justify-center gap-6">
            <Hand 
              side="left" 
              owner="computer" 
              fingers={gameState.computer.left}
              isInteractable={!!selectedHand && gameState.turn === 'human'}
              isValidTarget={!!selectedHand && gameState.computer.left > 0}
              onClick={() => handleHandClick('left', 'computer')}
            />
            <Hand 
              side="right" 
              owner="computer" 
              fingers={gameState.computer.right}
              isInteractable={!!selectedHand && gameState.turn === 'human'}
              isValidTarget={!!selectedHand && gameState.computer.right > 0}
              onClick={() => handleHandClick('right', 'computer')}
            />
          </div>
        </div>

        {/* Center Info / Commentary */}
        <div className="flex flex-col items-center justify-center min-h-[100px] text-center gap-2">
           <div className="bg-slate-950/50 px-6 py-3 rounded-lg border border-slate-800 w-full">
              <p className="text-slate-300 italic text-sm font-mono leading-relaxed">
                "{commentary}"
              </p>
           </div>
           
           {/* Last Move Log */}
           <div className="text-xs text-slate-500 font-mono mt-1">
             LAST: {gameState.lastMoveDescription}
           </div>
        </div>

        {/* Human Side */}
        <div className="relative p-6 rounded-3xl bg-slate-800/50 border border-slate-700/50 shadow-xl">
          <div className="flex justify-between items-center mb-4">
            <div className="flex items-center gap-2 text-cyan-400 font-bold">
              <User size={20} />
              <span>YOU</span>
            </div>
            {gameState.turn === 'human' && gameState.status === 'ongoing' && (
              <span className="text-xs text-cyan-500 animate-pulse font-mono">YOUR TURN</span>
            )}
          </div>
          <div className="flex justify-center gap-6">
            <Hand 
              side="left" 
              owner="human" 
              fingers={gameState.human.left}
              isSelected={selectedHand === 'left'}
              isInteractable={gameState.turn === 'human'}
              onClick={() => handleHandClick('left', 'human')}
            />
            <Hand 
              side="right" 
              owner="human" 
              fingers={gameState.human.right}
              isSelected={selectedHand === 'right'}
              isInteractable={gameState.turn === 'human'}
              onClick={() => handleHandClick('right', 'human')}
            />
          </div>
        </div>

        {/* Action Bar */}
        <div className="h-16 flex items-center justify-center gap-4">
          {gameState.status === 'ongoing' ? (
            <>
               <div className="text-slate-500 text-sm font-mono flex items-center gap-2">
                 {!selectedHand ? "Select your hand" : "Select target to Attack"}
                 {selectedHand && <Sword size={14} className="text-rose-400" />}
               </div>
               
               <div className="h-8 w-[1px] bg-slate-700 mx-2" />

               <button
                onClick={handleSplit}
                disabled={!canHumanSplit()}
                className={`
                  flex items-center gap-2 px-6 py-3 rounded-full font-bold transition-all
                  ${canHumanSplit() 
                    ? "bg-violet-600 hover:bg-violet-500 text-white shadow-lg shadow-violet-900/50" 
                    : "bg-slate-800 text-slate-600 cursor-not-allowed"}
                `}
               >
                 <Split size={18} />
                 <span>SPLIT</span>
               </button>
            </>
          ) : (
            <div className="flex flex-col items-center animate-in fade-in slide-in-from-bottom-4 duration-500">
               <div className={`text-2xl font-black mb-4 ${gameState.status === 'human_won' ? 'text-cyan-400' : 'text-rose-500'}`}>
                 {gameState.status === 'human_won' ? 'VICTORY!' : 'DEFEAT'}
               </div>
               <button 
                onClick={resetGame}
                className="flex items-center gap-2 px-8 py-3 bg-slate-200 text-slate-900 rounded-full font-bold hover:scale-105 transition-transform"
               >
                 <RotateCcw size={18} />
                 PLAY AGAIN
               </button>
               <div className="text-[10px] text-slate-500 mt-2 font-mono">
                 New game requires new entry fee
               </div>
            </div>
          )}
        </div>
      </main>

      {/* Rules Modal / Info (Simple Footer for now) */}
      <footer className="mt-8 text-slate-600 text-xs text-center max-w-sm">
        <p>Rules: Attack adds +2. Hand=5 is OUT (0). Over 5 wraps (e.g. 6→1). Split even totals.</p>
      </footer>
    </div>
  );
};

export default App;