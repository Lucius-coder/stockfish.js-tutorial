"use client";

import React, { useRef, useState } from "react";
import { Chess, Square } from "chess.js";
import { Chessboard,  SquareHandlerArgs } from "react-chessboard";
import { ChessGameState } from "./chessGameState";
import onPieceDropHandler from "./Gamefunctions/onDropPieceHandler";
import onSquareClickHandler from "./Gamefunctions/onSquareClickHandler";
const Board=()=>{
    // create a chess game using a ref to always have access to the latest game state within closures and maintain the game state across renders
    const chessGameRef = useRef(new Chess());
    const chessGame = chessGameRef.current;

    // track the current position of the chess game in state to trigger a re-render of the chessboard
    const [chessPosition, setChessPosition] = useState(chessGame.fen());
    const [moveFrom, setMoveFrom] = useState("");
    const [optionSquares, setOptionSquares] = useState({});

    // make a random "CPU" move
  
    // get the move options for a square to show valid moves
    
  

    // handle piece drop
    const gameState:ChessGameState={
        chessGame,
        chessPosition,
        setChessPosition,
        moveFrom,
        setMoveFrom,
        optionSquares,
        setOptionSquares
      }
const onPieceDrop=onPieceDropHandler(gameState)
const onSquareClick=onSquareClickHandler(gameState)
    // set the chessboard options
    const chessboardOptions = {
      onPieceDrop,
      onSquareClick,
      position: chessPosition,
      squareStyles: optionSquares,
      id: "click-or-drag-to-move",
    };

    // render the chessboard
    return <Chessboard options={chessboardOptions} />;
  
}
export default Board;