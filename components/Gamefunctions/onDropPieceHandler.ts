import { ChessGameState } from "../chessGameState";
import { PieceDropHandlerArgs } from "react-chessboard";
import { CALCULATION_TIMEOUT } from "../stockfishUtils/constants";
export default function onPieceDropHandler(gameState:ChessGameState,makeAiMove?:()=>void){
    return function onPieceDrop({
      sourceSquare,
      targetSquare,
    }: PieceDropHandlerArgs) {
        const {chessGame,setChessPosition,setMoveFrom,setOptionSquares,isAiThinking}=gameState;
        if(isAiThinking){
          return false;
        }
      // type narrow targetSquare potentially being null (e.g. if dropped off board)
      if (!targetSquare) {
        return false;
      }

      // try to make the move according to chess.js logic
      try {
        chessGame.move({
          from: sourceSquare,
          to: targetSquare,
          promotion: "q", // always promote to a queen for example simplicity
        });

        // update the position state upon successful move to trigger a re-render of the chessboard
        setChessPosition(chessGame.fen());

        // clear moveFrom and optionSquares
        setMoveFrom("");
        setOptionSquares({});

        // make random cpu move after a short delay
        if(makeAiMove){
          setTimeout(() => {
            makeAiMove();
          },CALCULATION_TIMEOUT/3);
        }
        // return true as the move was successful
        return true;
      } catch {
        // return false as the move was not successful
        return false;
      }
    };
}