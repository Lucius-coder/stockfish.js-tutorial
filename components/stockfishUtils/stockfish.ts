import { Chess } from "chess.js";
/**
 * StockfishEngine - A wrapper class for managing the Stockfish WASM engine via Web Worker
 * Uses the lite WASM version (≈7MB) from stockfish.js package
 */
class StockfishEngine {
  private worker: Worker | null = null;
  private isReady: boolean = false;
  private pendingMessages: Array<{
    resolve: (value: string) => void;
    reject: (error: Error) => void;
  }> = [];

  /**
   * Initialize the Stockfish Web Worker
   * Loads the lite single-threaded WASM engine (no CORS required)
   */
  async initialize(): Promise<void> {
    if (this.worker && this.isReady) {
      return;
    }

    return new Promise((resolve, reject) => {
      try {
        // Load Stockfish from public folder
        // The WASM file will be loaded automatically by the JS file
        const stockfishPath = "/stockfish-17.1-lite-single-03e3232.js";

        // Create worker from the public file
        this.worker = new Worker(stockfishPath);

        this.worker.onmessage = (event: MessageEvent) => {
          const message = event.data;

          if (typeof message === "string") {
            // Engine is ready when we receive "uciok"
            if (message === "uciok") {
              this.isReady = true;
              console.log(
                "✓ Stockfish WASM engine initialized (lite single-threaded, ~7MB)"
              );
              resolve();
            }
          }
        };

        this.worker.onerror = (error: ErrorEvent) => {
          console.error("Stockfish worker error:", error);
          reject(new Error(`Stockfish worker error: ${error.message}`));
        };

        // Send UCI initialization command
        this.postMessage("uci");
      } catch (error) {
        console.error("Failed to initialize Stockfish:", error);
        reject(error);
      }
    });
  }

  /**
   * Send a message to the Stockfish engine
   */
  private postMessage(message: string): void {
    if (!this.worker) {
      console.error("Worker not initialized");
      return;
    }
    this.worker.postMessage(message);
  }

  /**
   * Set UCI options for difficulty control
   * @param options - UCI options including ELO and skill level
   */
  async setUCIOptions(options: {
    limitStrength: boolean;
    elo: number;
    skillLevel: number;
  }): Promise<void> {
    // Ensure worker is initialized
    if (!this.isReady) {
      await this.initialize();
    }

    if (!this.worker) {
      console.warn("Cannot set UCI options: worker not available");
      return;
    }

    // Send ucinewgame to reset state
    this.postMessage("ucinewgame");

    // Set UCI_LimitStrength option
    if (options.limitStrength) {
      this.postMessage("setoption name UCI_LimitStrength value true");
      this.postMessage(`setoption name UCI_Elo value ${options.elo}`);
      console.log(`✓ Set ELO limit to ${options.elo}`);
    } else {
      this.postMessage("setoption name UCI_LimitStrength value false");
      console.log("✓ Removed ELO limit (full strength)");
    }

    // Set Skill Level (0-20, where 20 is maximum)
    this.postMessage(`setoption name Skill Level value ${options.skillLevel}`);
    console.log(`✓ Set Skill Level to ${options.skillLevel}`);

    // Wait for engine to be ready after setting options
    await new Promise<void>((resolve) => {
      const readyHandler = (event: MessageEvent) => {
        if (event.data === "readyok") {
          this.worker?.removeEventListener("message", readyHandler);
          resolve();
        }
      };
      this.worker?.addEventListener("message", readyHandler);
      this.postMessage("isready");

      // Timeout after 2 seconds
      setTimeout(() => {
        this.worker?.removeEventListener("message", readyHandler);
        resolve();
      }, 2000);
    });
  }

  /**
   * Get the best move for a given position
   * @param fen - The FEN string representing the chess position
   * @param depth - Search depth (1-20, higher = stronger but slower)
   * @param uciOptions - Optional UCI options for difficulty control
   * @returns The best move in UCI format (e.g., "e2e4") or null if no move found
   */
  async getBestMove(
    fen: string,
    depth: number = 12,
    uciOptions?: {
      limitStrength: boolean;
      elo: number;
      skillLevel: number;
    }
  ): Promise<string | null> {
    // Initialize if not ready
    if (!this.isReady) {
      try {
        await this.initialize();
      } catch (error) {
        console.error("Failed to initialize Stockfish:", error);
        return null;
      }
    }

    // Set UCI options if provided
    if (uciOptions) {
      await this.setUCIOptions(uciOptions);
    }

    return new Promise((resolve) => {
      if (!this.worker) {
        resolve(null);
        return;
      }

      let bestMove: string | null = null;

      const handleMessage = (event: MessageEvent) => {
        const message = event.data;

        if (typeof message === "string") {
          // Log info messages for debugging
          if (message.startsWith("info")) {
            // Optional: parse and display search info
            // console.log(message);
          }

          // Parse the bestmove response
          // Format: "bestmove e2e4" or "bestmove e2e4 ponder e7e5"
          if (message.startsWith("bestmove")) {
            clearTimeout(timeoutId);

            // Extract the move (handles promotion with lowercase letters)
            const match = message.match(
              /bestmove ([a-h][1-8][a-h][1-8][qrbnQRBN]?)/
            );

            if (match) {
              bestMove = match[1].toLowerCase(); // Ensure lowercase for chess.js
              if (this.worker) {
                this.worker.removeEventListener("message", handleMessage);
              }
              console.log(`Stockfish engine returned: ${bestMove}`);
              resolve(bestMove);
            } else {
              // Handle special cases like "bestmove (none)" for no legal moves
              console.warn("Stockfish returned no valid move");
              if (this.worker) {
                this.worker.removeEventListener("message", handleMessage);
              }
              resolve(null);
            }
          }
        }
      };

      this.worker.addEventListener("message", handleMessage);

      // Set position and start calculation
      console.log(`Sending position to Stockfish: ${fen.substring(0, 50)}...`);
      this.postMessage(`position fen ${fen}`);
      this.postMessage(`go depth ${depth}`);

      // Timeout after 15 seconds (should be plenty for depth 12)
      const timeoutId = setTimeout(() => {
        console.warn(
          `Stockfish calculation timeout after 15s (depth: ${depth})`
        );
        if (this.worker) {
          this.worker.removeEventListener("message", handleMessage);
          // Try to stop the engine
          this.postMessage("stop");
        }
        resolve(bestMove); // Return whatever we have, if anything
      }, 15000);
    });
  }

  /**
   * Get position evaluation in centipawns
   * @param fen - The FEN string representing the chess position
   * @param depth - Search depth (1-20)
   * @returns Evaluation in centipawns (positive = white advantage) or null
   */
  async getEvaluation(fen: string, depth: number = 12): Promise<number | null> {
    if (!this.isReady) {
      try {
        await this.initialize();
      } catch (error) {
        console.error("Failed to initialize Stockfish:", error);
        return null;
      }
    }

    return new Promise((resolve) => {
      if (!this.worker) {
        resolve(null);
        return;
      }

      let evaluation: number | null = null;

      const handleMessage = (event: MessageEvent) => {
        const message = event.data;

        if (typeof message === "string") {
          // Parse info messages for evaluation
          if (message.startsWith("info") && message.includes("score")) {
            // Extract centipawn score: "info depth 12 score cp 25"
            const cpMatch = message.match(/score cp (-?\d+)/);
            if (cpMatch) {
              evaluation = parseInt(cpMatch[1], 10);
            }

            // Handle mate scores: "info depth 12 score mate 3"
            const mateMatch = message.match(/score mate (-?\d+)/);
            if (mateMatch) {
              const mateIn = parseInt(mateMatch[1], 10);
              // Convert mate to large centipawn value
              evaluation = mateIn > 0 ? 10000 : -10000;
            }
          }

          if (message.startsWith("bestmove")) {
            clearTimeout(timeoutId);
            if (this.worker) {
              this.worker.removeEventListener("message", handleMessage);
            }
            resolve(evaluation);
          }
        }
      };

      this.worker.addEventListener("message", handleMessage);

      // Set position and start calculation
      this.postMessage(`position fen ${fen}`);
      this.postMessage(`go depth ${depth}`);

      // Timeout after 10 seconds
      const timeoutId = setTimeout(() => {
        if (this.worker) {
          this.worker.removeEventListener("message", handleMessage);
        }
        resolve(evaluation);
      }, 10000);
    });
  }

  /**
   * Terminate the Web Worker and clean up resources
   */
  terminate(): void {
    if (this.worker) {
      this.worker.terminate();
      this.worker = null;
      this.isReady = false;
      console.log("✓ Stockfish engine terminated");
    }
  }
}

// Singleton instance to avoid creating multiple workers
let stockfishInstance: StockfishEngine | null = null;

/**
 * Get the best move using local Stockfish WASM engine
 * @param chessGame - The chess.js game instance
 * @param depth - Search depth (1-20)
 * @param uciOptions - Optional UCI options for difficulty control (ELO, skill level)
 * @returns The best move in UCI format or null
 */
export const getLocalStockfishMove = async (
  chessGame: Chess,
  depth: number = 12,
  uciOptions?: {
    limitStrength: boolean;
    elo: number;
    skillLevel: number;
  }
): Promise<string | null> => {
  try {
    // Create singleton instance
    if (!stockfishInstance) {
      stockfishInstance = new StockfishEngine();
      await stockfishInstance.initialize();
    }

    const fen = chessGame.fen();
    const eloInfo = uciOptions
      ? `ELO ${uciOptions.elo}, Skill ${uciOptions.skillLevel}`
      : "default";
    console.log(
      `Calculating move for: ${fen.split(" ")[0]} (depth: ${depth}, ${eloInfo})`
    );

    const bestMove = await stockfishInstance.getBestMove(
      fen,
      depth,
      uciOptions
    );

    if (bestMove) {
      console.log(`✓ Best move: ${bestMove}`);
    } else {
      console.warn("No move returned from Stockfish");
    }

    return bestMove;
  } catch (error) {
    console.error("Local Stockfish error:", error);
    return null;
  }
};
