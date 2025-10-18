import { Chess } from "chess.js";
import React from "react";
export interface ChessGameState {
  chessGame: Chess;
  chessPosition:string;
  setChessPosition:React.Dispatch<React.SetStateAction<string>>;
  moveFrom:string;
  setMoveFrom:React.Dispatch<React.SetStateAction<string>>;
    optionSquares:Record<string, React.CSSProperties>;
    setOptionSquares:React.Dispatch<React.SetStateAction<Record<string, React.CSSProperties>>>;
}
//implement this interface in Board.tsx