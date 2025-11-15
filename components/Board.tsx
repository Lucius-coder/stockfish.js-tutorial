"use client";

import React, { useRef, useState,useEffect } from "react";
import { Chess, Square } from "chess.js";
import { Chessboard,  SquareHandlerArgs } from "react-chessboard";
import { ChessGameState } from "./chessGameState";
import onPieceDropHandler from "./Gamefunctions/onDropPieceHandler";
import onSquareClickHandler from "./Gamefunctions/onSquareClickHandler";
import { StockfishEngine } from "./stockfishUtils/stockfishGameState/StockfishEngine";
const Board=()=>{
  // create a chess game using a ref to always have access to the latest game state within closures and maintain the game state across renders
  const chessGameRef = useRef(new Chess());
  const chessGame = chessGameRef.current;

  // track the current position of the chess game in state to trigger a re-render of the chessboard
  const [chessPosition, setChessPosition] = useState(chessGame.fen());
  const [moveFrom, setMoveFrom] = useState("");
  const [optionSquares, setOptionSquares] = useState({});
  const [isAiThinking, setIsAiThinking] = useState(false);
  // Stockfish engine ref
  const stockfishEngineRef = useRef<StockfishEngine | null>(null);
useEffect(() => {
    const engine = new StockfishEngine();
    stockfishEngineRef.current = engine;
    engine
      .initialize()
      .then(() => {
        // Set AI difficulty (you can adjust these values)
        engine.setOptions({
          limitStrength: true,
          elo: 1500,
          skillLevel: 10,
        });
      })
      .catch((error) => {
        console.error("Failed to initialize Stockfish:", error);
      });
       return () => {
         if (stockfishEngineRef.current) {
           stockfishEngineRef.current.terminate();
         }
       };
}, []);

const makeAiMove = async () => {
    if (!stockfishEngineRef.current || isAiThinking || chessGame.isGameOver()) {
      return;
    }

    // Check if it's black's turn (AI plays as black)
    if (chessGame.turn() !== "b") {
      return;
    }

    setIsAiThinking(true)
    try {
      const bestMove = await stockfishEngineRef.current.getBestMove(
        chessGame.fen()
      );
      const from = bestMove.substring(0, 2);
      const to = bestMove.substring(2, 4);
      const promotion = bestMove.length > 4 ? bestMove[4] : undefined;
      chessGame.move({
        from: from as Square,
        to: to as Square,
        promotion: promotion as any,
      });

      setChessPosition(chessGame.fen());

    }catch(error){
      console.error("stockfish move error")
    } finally{
      setIsAiThinking(false)
    }

  }
  // handle piece drop
  const gameState: ChessGameState = {
    chessGame,
    chessPosition,
    setChessPosition,
    moveFrom,
    setMoveFrom,
    optionSquares,
    setOptionSquares,
    stockfishEngine: stockfishEngineRef.current ?? undefined,
    isAiThinking,
    setIsAiThinking,
  };
  const onPieceDrop = onPieceDropHandler(gameState,makeAiMove);
  const onSquareClick = onSquareClickHandler(gameState,makeAiMove);
  // set the chessboard options
  const chessboardOptions = {
    onPieceDrop,
    onSquareClick,
    position: chessPosition,
    squareStyles: optionSquares,
    id: "click-or-drag-to-move",
  };

  // render the chessboard
  return <div>
    <Chessboard options={chessboardOptions} />
    {isAiThinking && <div>AI is thinking...</div>}
    </div>;
}
export default Board;