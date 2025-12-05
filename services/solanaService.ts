import { 
    Connection, 
    PublicKey, 
    Transaction, 
    SystemProgram, 
    LAMPORTS_PER_SOL, 
    clusterApiUrl 
  } from "@solana/web3.js";
  
  const RECIPIENT_ADDRESS = "Es7H1uiDyCF2M61iHKSPF79vkhg1r7GqTLo4yoUyACDn";
  const ENTRY_FEE_SOL = 0.002;
  
  // Use mainnet-beta for real value transfers
  const NETWORK = clusterApiUrl("mainnet-beta");

  // Keep track of the active provider to ensure we use the same one for signing
  let activeProvider: any = null;
  
  export const connectWallet = async (): Promise<string | null> => {
    // 1. Try generic window.solana (Phantom, Backpack, Glow, etc.)
    if ("solana" in window) {
      const provider = window.solana;
      try {
        // connect() returns { publicKey } in most adapters
        const response = await provider.connect();
        activeProvider = provider;
        return response.publicKey.toString();
      } catch (err) {
        // If connection fails or is rejected, we might try other providers or just fail
        console.warn("window.solana connection failed", err);
      }
    }

    // 2. Try window.solflare specifically if window.solana didn't work or isn't present
    if ("solflare" in window) {
      const provider = window.solflare;
      try {
        await provider.connect();
        activeProvider = provider;
        return provider.publicKey.toString();
      } catch (err) {
        console.warn("window.solflare connection failed", err);
      }
    }
    
    // If we reach here, no wallet connected successfully
    if (!("solana" in window) && !("solflare" in window)) {
       throw new Error("No Solana wallet detected. Please install Phantom, Solflare, or Backpack.");
    }

    throw new Error("Connection rejected or failed.");
  };
  
  export const processEntryFee = async (payerPublicKeyString: string): Promise<string> => {
    if (!activeProvider) {
      // Try to re-detect if global state was lost (unlikely in SPA but safe)
      if ("solana" in window && window.solana.isConnected) {
         activeProvider = window.solana;
      } else if ("solflare" in window && window.solflare.isConnected) {
         activeProvider = window.solflare;
      } else {
         throw new Error("Wallet not connected. Please connect again.");
      }
    }
  
    const connection = new Connection(NETWORK, "confirmed");
    const payer = new PublicKey(payerPublicKeyString);
    const recipient = new PublicKey(RECIPIENT_ADDRESS);
  
    // Check balance
    const balance = await connection.getBalance(payer);
    const requiredLamports = ENTRY_FEE_SOL * LAMPORTS_PER_SOL;
    
    if (balance < requiredLamports) {
      throw new Error(`Insufficient funds. You need ${ENTRY_FEE_SOL} SOL.`);
    }
  
    // Create Transaction
    const transaction = new Transaction();
    
    // Add transfer instruction
    transaction.add(
      SystemProgram.transfer({
        fromPubkey: payer,
        toPubkey: recipient,
        lamports: requiredLamports,
      })
    );
  
    // Get latest blockhash
    const { blockhash } = await connection.getLatestBlockhash();
    transaction.recentBlockhash = blockhash;
    transaction.feePayer = payer;
  
    try {
      const { signature } = await activeProvider.signAndSendTransaction(transaction);
      
      // Wait for confirmation
      const confirmation = await connection.confirmTransaction(signature, "confirmed");
      
      if (confirmation.value.err) {
        throw new Error("Transaction failed on chain");
      }
  
      return signature;
    } catch (err: any) {
      console.error("Transaction Error:", err);
      throw new Error(err.message || "Payment failed");
    }
  };
