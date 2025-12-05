import React from 'react';
import { HandSide } from '../types';
import clsx from 'clsx';

interface HandProps {
  fingers: number;
  side: HandSide;
  owner: 'human' | 'computer';
  isSelected?: boolean;
  isValidTarget?: boolean;
  onClick?: () => void;
  isInteractable?: boolean;
}

const Hand: React.FC<HandProps> = ({ 
  fingers, 
  side, 
  owner, 
  isSelected, 
  isValidTarget, 
  onClick,
  isInteractable 
}) => {
  const isActive = fingers > 0;

  // Finger rendering logic
  const renderFingers = () => {
    if (!isActive) return <div className="text-zinc-500 font-bold text-lg">OUT</div>;
    
    return (
      <div className="flex gap-1 justify-center items-end h-16 w-full px-2">
        {Array.from({ length: 5 }).map((_, i) => (
          <div
            key={i}
            className={clsx(
              "w-3 rounded-full transition-all duration-300",
              i < fingers 
                ? (owner === 'human' ? "bg-cyan-400 shadow-[0_0_10px_rgba(34,211,238,0.5)]" : "bg-rose-500 shadow-[0_0_10px_rgba(244,63,94,0.5)]")
                : "bg-zinc-700/30",
              i < fingers ? "h-12" : "h-2"
            )}
          />
        ))}
      </div>
    );
  };

  return (
    <button
      onClick={isInteractable ? onClick : undefined}
      disabled={!isInteractable}
      className={clsx(
        "relative flex flex-col items-center justify-center w-28 h-36 rounded-xl border-2 transition-all duration-200",
        // Base styles
        "bg-zinc-800/80 backdrop-blur-sm",
        
        // Interaction States
        isInteractable && "cursor-pointer hover:bg-zinc-700",
        isSelected && "border-yellow-400 ring-2 ring-yellow-400/50 scale-105 bg-zinc-700",
        isValidTarget && !isSelected && "border-rose-400 ring-2 ring-rose-400/30 animate-pulse bg-rose-900/10 hover:bg-rose-900/20",
        
        // Default Borders
        !isSelected && !isValidTarget && isActive && (owner === 'human' ? "border-cyan-500/30" : "border-rose-500/30"),
        !isActive && "border-zinc-700 opacity-50 grayscale cursor-not-allowed"
      )}
    >
      <div className="absolute top-2 text-xs font-mono text-zinc-400 uppercase tracking-widest">
        {side === 'left' ? 'Left' : 'Right'}
      </div>
      
      {renderFingers()}
      
      <div className={clsx(
        "absolute bottom-2 text-2xl font-black",
        owner === 'human' ? "text-cyan-400" : "text-rose-500",
        !isActive && "text-zinc-500"
      )}>
        {fingers}
      </div>
    </button>
  );
};

export default Hand;
