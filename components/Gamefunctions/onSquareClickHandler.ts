import { Chess } from "chess.js";
import { SquareHandlerArgs } from "react-chessboard";
import { Square } from "chess.js";
import { ChessGameState } from "../chessGameState";
import getMoveOptions from "./getMoveOptions";
export default function onSquareClickHandler(gameState:ChessGameState,makeAiMove?:()=>void){
return function onSquareClick({ square, piece }: SquareHandlerArgs) {
    const {chessGame,setChessPosition,moveFrom,setMoveFrom,setOptionSquares,isAiThinking}=gameState;
    if(isAiThinking){
      return;
    }
  // piece clicked to move
  if (!moveFrom && piece) {
    // get the move options for the square
    const hasMoveOptions = getMoveOptions(square as Square,chessGame,setOptionSquares);

    // if move options, set the moveFrom to the square
    if (hasMoveOptions) {
      setMoveFrom(square);
    }

    // return early
    return;
  }

  // square clicked to move to, check if valid move
  const moves = chessGame.moves({
    square: moveFrom as Square,
    verbose: true,
  });
  const foundMove = moves.find((m) => m.from === moveFrom && m.to === square);

  // not a valid move
  if (!foundMove) {
    // check if clicked on new piece
    const hasMoveOptions = getMoveOptions(square as Square,chessGame,setOptionSquares);

    // if new piece, setMoveFrom, otherwise clear moveFrom
    setMoveFrom(hasMoveOptions ? square : "");

    // return early
    return;
  }

  // is normal move
  try {
    chessGame.move({
      from: moveFrom,
      to: square,
      promotion: "q",
    });
  } catch {
    // if invalid, setMoveFrom and getMoveOptions
    const hasMoveOptions = getMoveOptions(square as Square,chessGame,setOptionSquares);

    // if new piece, setMoveFrom, otherwise clear moveFrom
    if (hasMoveOptions) {
      setMoveFrom(square);
    }

    // return early
    return;
  }

  // update the position state
  setChessPosition(chessGame.fen());

  

  // clear moveFrom and optionSquares
  setMoveFrom("");
  setOptionSquares({});
   if (makeAiMove) {
     setTimeout(() => {
       makeAiMove();
     }, 300);
   }
}
}