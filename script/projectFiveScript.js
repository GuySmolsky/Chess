document.addEventListener('DOMContentLoaded', () => {
    // DOM Elements
    const chessBoard = document.getElementById('chess-board');
    const statusDisplay = document.getElementById('status');
    const resetButton = document.getElementById('reset-btn');
    const undoButton = document.getElementById('undo-btn');
    const playerWhite = document.getElementById('player-white');
    const playerBlack = document.getElementById('player-black');
    const capturedByWhite = document.getElementById('captured-by-white');
    const capturedByBlack = document.getElementById('captured-by-black');
    const promotionModal = document.getElementById('promotion-modal');
    const promotionPieces = document.querySelectorAll('.promotion-piece');

    // Game state
    let gameState = {
        board: [],
        currentPlayer: 'white',
        selectedPiece: null,
        possibleMoves: [],
        moveHistory: [],
        capturedPieces: {
            white: [],
            black: []
        },
        kings: {
            white: { row: 7, col: 4 },
            black: { row: 0, col: 4 }
        },
        isCheck: {
            white: false,
            black: false
        },
        isPromoting: false,
        promotionSquare: null
    };

    // Piece unicode symbols
    const PIECES = {
        'white': {
            'pawn': '♙',
            'rook': '♖',
            'knight': '♘',
            'bishop': '♗',
            'queen': '♕',
            'king': '♔'
        },
        'black': {
            'pawn': '♟',
            'rook': '♜',
            'knight': '♞',
            'bishop': '♝',
            'queen': '♛',
            'king': '♚'
        }
    };

    // Piece values for AI evaluation
    const PIECE_VALUES = {
        'pawn': 1,
        'knight': 3,
        'bishop': 3,
        'rook': 5,
        'queen': 9,
        'king': 0
    };

    // Initialize board
    function initializeBoard() {
        gameState.board = [
            // Black pieces
            [
                { color: 'black', type: 'rook', hasMoved: false },
                { color: 'black', type: 'knight', hasMoved: false },
                { color: 'black', type: 'bishop', hasMoved: false },
                { color: 'black', type: 'queen', hasMoved: false },
                { color: 'black', type: 'king', hasMoved: false },
                { color: 'black', type: 'bishop', hasMoved: false },
                { color: 'black', type: 'knight', hasMoved: false },
                { color: 'black', type: 'rook', hasMoved: false }
            ],
            // Black pawns
            Array(8).fill().map(() => ({ color: 'black', type: 'pawn', hasMoved: false })),
            // Empty rows
            Array(8).fill(null),
            Array(8).fill(null),
            Array(8).fill(null),
            Array(8).fill(null),
            // White pawns
            Array(8).fill().map(() => ({ color: 'white', type: 'pawn', hasMoved: false })),
            // White pieces
            [
                { color: 'white', type: 'rook', hasMoved: false },
                { color: 'white', type: 'knight', hasMoved: false },
                { color: 'white', type: 'bishop', hasMoved: false },
                { color: 'white', type: 'queen', hasMoved: false },
                { color: 'white', type: 'king', hasMoved: false },
                { color: 'white', type: 'bishop', hasMoved: false },
                { color: 'white', type: 'knight', hasMoved: false },
                { color: 'white', type: 'rook', hasMoved: false }
            ]
        ];

        // Reset game state
        gameState.currentPlayer = 'white';
        gameState.selectedPiece = null;
        gameState.possibleMoves = [];
        gameState.moveHistory = [];
        gameState.capturedPieces = { white: [], black: [] };
        gameState.kings = {
            white: { row: 7, col: 4 },
            black: { row: 0, col: 4 }
        };
        gameState.isCheck = { white: false, black: false };
        gameState.isPromoting = false;
        gameState.promotionSquare = null;

        // Update UI
        createBoardUI();
        updateStatusMessage();
        updatePlayerIndicator();
        updateCapturedPieces();

        // Check for initial checks
        checkForChecks();
    }

    // Create board UI
    function createBoardUI() {
        chessBoard.innerHTML = '';

        // Create 64 squares
        for (let row = 0; row < 8; row++) {
            for (let col = 0; col < 8; col++) {
                const square = document.createElement('div');
                square.classList.add('square');

                // Add light/dark class
                const isLightSquare = (row + col) % 2 === 0;
                square.classList.add(isLightSquare ? 'light' : 'dark');

                // Add coordinates
                square.dataset.row = row;
                square.dataset.col = col;

                // Add coordinate labels
                if (col === 0) {
                    const rankCoord = document.createElement('span');
                    rankCoord.classList.add('coordinate', 'rank-coord');
                    rankCoord.textContent = 8 - row;
                    square.appendChild(rankCoord);
                }

                if (row === 7) {
                    const fileCoord = document.createElement('span');
                    fileCoord.classList.add('coordinate', 'file-coord');
                    fileCoord.textContent = String.fromCharCode(97 + col);
                    square.appendChild(fileCoord);
                }

                // Place piece if present
                const piece = gameState.board[row][col];
                if (piece) {
                    const pieceElement = document.createElement('div');
                    pieceElement.classList.add('piece', piece.color);
                    pieceElement.textContent = PIECES[piece.color][piece.type];
                    pieceElement.dataset.type = piece.type;
                    square.appendChild(pieceElement);
                }

                // Add click handler
                square.addEventListener('click', handleSquareClick);

                chessBoard.appendChild(square);
            }
        }
    }

    // Handle square click
    function handleSquareClick(event) {
        const square = event.currentTarget;
        const row = parseInt(square.dataset.row);
        const col = parseInt(square.dataset.col);

        // If currently in promotion state, ignore regular clicks
        if (gameState.isPromoting) return;

        // If no piece is selected, select a piece if it's the current player's
        if (!gameState.selectedPiece) {
            const piece = gameState.board[row][col];
            if (piece && piece.color === gameState.currentPlayer) {
                selectPiece(row, col);
            }
        }
        // If a piece is already selected
        else {
            const { row: selectedRow, col: selectedCol } = gameState.selectedPiece;

            // If clicking on the same piece, deselect it
            if (row === selectedRow && col === selectedCol) {
                deselectPiece();
            }
            // If clicking on another piece of the same color, select that piece instead
            else if (gameState.board[row][col] && gameState.board[row][col].color === gameState.currentPlayer) {
                deselectPiece();
                selectPiece(row, col);
            }
            // Otherwise, try to move the selected piece to the clicked square
            else {
                const isValidMove = gameState.possibleMoves.some(move =>
                    move.row === row && move.col === col
                );

                if (isValidMove) {
                    movePiece(selectedRow, selectedCol, row, col);
                }
            }
        }
    }

    // Select a piece and show possible moves
    function selectPiece(row, col) {
        const piece = gameState.board[row][col];
        if (!piece) return;

        gameState.selectedPiece = { row, col };

        // Highlight the selected piece
        const square = document.querySelector(`.square[data-row="${row}"][data-col="${col}"]`);
        square.classList.add('selected');

        // Find possible moves for the selected piece
        gameState.possibleMoves = getValidMovesForPiece(row, col);

        // Highlight possible moves
        gameState.possibleMoves.forEach(move => {
            const moveSquare = document.querySelector(`.square[data-row="${move.row}"][data-col="${move.col}"]`);

            if (gameState.board[move.row][move.col]) {
                moveSquare.classList.add('possible-capture');
            } else {
                moveSquare.classList.add('possible-move');
            }
        });
    }

    // Deselect the currently selected piece
    function deselectPiece() {
        if (!gameState.selectedPiece) return;

        // Remove highlighting from the selected piece
        const { row, col } = gameState.selectedPiece;
        const square = document.querySelector(`.square[data-row="${row}"][data-col="${col}"]`);
        square.classList.remove('selected');

        // Remove highlighting from possible moves
        document.querySelectorAll('.possible-move, .possible-capture').forEach(square => {
            square.classList.remove('possible-move', 'possible-capture');
        });

        gameState.selectedPiece = null;
        gameState.possibleMoves = [];
    }

    // Move a piece
    function movePiece(fromRow, fromCol, toRow, toCol) {
        const piece = gameState.board[fromRow][fromCol];
        const targetSquare = gameState.board[toRow][toCol];

        // Store move in history for undo
        const moveData = {
            fromRow,
            fromCol,
            toRow,
            toCol,
            piece: { ...piece },
            captured: targetSquare ? { ...targetSquare } : null,
            isCheck: { ...gameState.isCheck },
            kings: {
                white: { ...gameState.kings.white },
                black: { ...gameState.kings.black }
            },
            isPromotion: false,
            promotedTo: null,
            isCastling: false,
            rookMove: null,
            isEnPassant: false,
            enPassantCaptured: null
        };

        // Check for capture and update captured pieces
        if (targetSquare) {
            gameState.capturedPieces[piece.color].push(targetSquare);
        }

        // Special case: Castling
        if (piece.type === 'king' && Math.abs(fromCol - toCol) === 2) {
            moveData.isCastling = true;

            // Kingside castling
            if (toCol > fromCol) {
                const rook = gameState.board[fromRow][7];
                gameState.board[fromRow][5] = rook;
                gameState.board[fromRow][7] = null;

                moveData.rookMove = {
                    fromRow: fromRow,
                    fromCol: 7,
                    toRow: fromRow,
                    toCol: 5
                };
            }
            // Queenside castling
            else {
                const rook = gameState.board[fromRow][0];
                gameState.board[fromRow][3] = rook;
                gameState.board[fromRow][0] = null;

                moveData.rookMove = {
                    fromRow: fromRow,
                    fromCol: 0,
                    toRow: fromRow,
                    toCol: 3
                };
            }
        }

        // Special case: En passant
        if (piece.type === 'pawn' && fromCol !== toCol && !targetSquare) {
            moveData.isEnPassant = true;
            const capturedPawnRow = fromRow;
            const capturedPawnCol = toCol;
            const capturedPawn = gameState.board[capturedPawnRow][capturedPawnCol];

            // Capture the pawn
            gameState.capturedPieces[piece.color].push(capturedPawn);
            gameState.board[capturedPawnRow][capturedPawnCol] = null;

            moveData.enPassantCaptured = {
                row: capturedPawnRow,
                col: capturedPawnCol,
                piece: capturedPawn
            };
        }

        // Move the piece
        gameState.board[toRow][toCol] = piece;
        gameState.board[fromRow][fromCol] = null;

        // Update king position if king was moved
        if (piece.type === 'king') {
            gameState.kings[piece.color].row = toRow;
            gameState.kings[piece.color].col = toCol;
        }

        // Mark the piece as moved (important for pawns, kings, rooks)
        piece.hasMoved = true;

        // Special case: Pawn promotion
        if (piece.type === 'pawn' && (toRow === 0 || toRow === 7)) {
            gameState.isPromoting = true;
            gameState.promotionSquare = { row: toRow, col: toCol, color: piece.color };

            // Show promotion modal
            promotionModal.classList.add('active');

            // Store this in move history to handle it after promotion selection
            moveData.isPromotion = true;
        } else {
            // Complete the move immediately if not promoting
            finalizeTurn(moveData);
        }
    }

    // Handle pawn promotion
    function handlePromotion(pieceType) {
        if (!gameState.isPromoting) return;

        const { row, col, color } = gameState.promotionSquare;

        // Update the piece type
        gameState.board[row][col].type = pieceType;

        // Get the last move from history and update it
        const lastMove = gameState.moveHistory[gameState.moveHistory.length - 1];
        lastMove.promotedTo = pieceType;

        // Hide promotion modal
        promotionModal.classList.remove('active');

        // Reset promotion state
        gameState.isPromoting = false;
        gameState.promotionSquare = null;

        // Finalize the turn (already called in movePiece)
        // Just update the UI
        createBoardUI();
        updateCapturedPieces();

        // Check for checks and checkmate since the board has changed
        checkForChecks();
        if (isCheckmate(gameState.currentPlayer)) {
            updateStatusMessage(`Checkmate! ${gameState.currentPlayer === 'white' ? 'Black' : 'White'} wins!`);
        } else if (isStalemate(gameState.currentPlayer)) {
            updateStatusMessage('Stalemate! The game is a draw.');
        }
    }

    // Finalize a turn after moving a piece
    function finalizeTurn(moveData) {
        // Add move to history
        gameState.moveHistory.push(moveData);

        // Switch player
        gameState.currentPlayer = gameState.currentPlayer === 'white' ? 'black' : 'white';

        // Reset selected piece
        deselectPiece();

        // Update UI
        createBoardUI();
        updatePlayerIndicator();
        updateCapturedPieces();

        // Check for checks and checkmate
        checkForChecks();
        if (isCheckmate(gameState.currentPlayer)) {
            updateStatusMessage(`Checkmate! ${gameState.currentPlayer === 'white' ? 'Black' : 'White'} wins!`);
            highlightLastMove();
        } else if (isStalemate(gameState.currentPlayer)) {
            updateStatusMessage('Stalemate! The game is a draw.');
            highlightLastMove();
        } else {
            updateStatusMessage();
            highlightLastMove();
        }
    }

    // Undo the last move
    function undoMove() {
        if (gameState.moveHistory.length === 0) return;

        // If in promotion state, cancel it
        if (gameState.isPromoting) {
            promotionModal.classList.remove('active');
            gameState.isPromoting = false;
            gameState.promotionSquare = null;
        }

        // Get the last move
        const lastMove = gameState.moveHistory.pop();

        // Restore piece to original position
        gameState.board[lastMove.fromRow][lastMove.fromCol] = lastMove.piece;

        // Restore captured piece if any
        if (lastMove.captured) {
            gameState.board[lastMove.toRow][lastMove.toCol] = lastMove.captured;

            // Remove from captured pieces
            const capturingColor = lastMove.piece.color;
            const capturedPieceIndex = gameState.capturedPieces[capturingColor].findIndex(
                p => p.type === lastMove.captured.type && p.color === lastMove.captured.color
            );

            if (capturedPieceIndex !== -1) {
                gameState.capturedPieces[capturingColor].splice(capturedPieceIndex, 1);
            }
        } else {
            gameState.board[lastMove.toRow][lastMove.toCol] = null;
        }

        // Handle special castling undo
        if (lastMove.isCastling) {
            const { fromRow, fromCol, toRow, toCol } = lastMove.rookMove;
            const rook = gameState.board[toRow][toCol];
            gameState.board[fromRow][fromCol] = rook;
            gameState.board[toRow][toCol] = null;
        }

        // Handle en passant undo
        if (lastMove.isEnPassant) {
            const { row, col, piece } = lastMove.enPassantCaptured;
            gameState.board[row][col] = piece;

            // Remove from captured pieces
            const capturingColor = lastMove.piece.color;
            const capturedPieceIndex = gameState.capturedPieces[capturingColor].findIndex(
                p => p.type === piece.type && p.color === piece.color
            );

            if (capturedPieceIndex !== -1) {
                gameState.capturedPieces[capturingColor].splice(capturedPieceIndex, 1);
            }
        }

        // Restore king position if king was moved
        if (lastMove.piece.type === 'king') {
            gameState.kings[lastMove.piece.color] = {
                row: lastMove.fromRow,
                col: lastMove.fromCol
            };
        }

        // Restore piece's hasMoved status
        gameState.board[lastMove.fromRow][lastMove.fromCol].hasMoved =
            lastMove.piece.hasMoved === true ? true : false;

        // Switch back to previous player
        gameState.currentPlayer = gameState.currentPlayer === 'white' ? 'black' : 'white';

        // Restore check state
        gameState.isCheck = { ...lastMove.isCheck };

        // Update UI
        createBoardUI();
        updatePlayerIndicator();
        updateCapturedPieces();
        updateStatusMessage();
    }

    // Get valid moves for a piece
    function getValidMovesForPiece(row, col) {
        const piece = gameState.board[row][col];
        if (!piece) return [];

        let possibleMoves = [];

        switch (piece.type) {
            case 'pawn':
                possibleMoves = getPawnMoves(row, col, piece.color);
                break;
            case 'rook':
                possibleMoves = getRookMoves(row, col, piece.color);
                break;
            case 'knight':
                possibleMoves = getKnightMoves(row, col, piece.color);
                break;
            case 'bishop':
                possibleMoves = getBishopMoves(row, col, piece.color);
                break;
            case 'queen':
                possibleMoves = getQueenMoves(row, col, piece.color);
                break;
            case 'king':
                possibleMoves = getKingMoves(row, col, piece.color);
                break;
        }

        // Filter out moves that would put or leave the king in check
        return possibleMoves.filter(move => {
            return !wouldBeInCheckAfterMove(row, col, move.row, move.col, piece.color);
        });
    }

    // Get possible pawn moves
    function getPawnMoves(row, col, color) {
        const moves = [];
        const direction = color === 'white' ? -1 : 1;

        // Forward move
        if (isInBounds(row + direction, col) && !gameState.board[row + direction][col]) {
            moves.push({ row: row + direction, col });

            // Double move from starting position
            if ((color === 'white' && row === 6) || (color === 'black' && row === 1)) {
                if (!gameState.board[row + 2 * direction][col]) {
                    moves.push({ row: row + 2 * direction, col });
                }
            }
        }

        // Captures (diagonal moves)
        for (let colOffset of [-1, 1]) {
            const newCol = col + colOffset;

            if (isInBounds(row + direction, newCol)) {
                const targetPiece = gameState.board[row + direction][newCol];

                // Regular capture
                if (targetPiece && targetPiece.color !== color) {
                    moves.push({ row: row + direction, col: newCol });
                }

                // En passant
                const lastMove = gameState.moveHistory[gameState.moveHistory.length - 1];
                if (lastMove && lastMove.piece.type === 'pawn' &&
                    Math.abs(lastMove.fromRow - lastMove.toRow) === 2 &&
                    lastMove.toCol === newCol &&
                    lastMove.toRow === row &&
                    !targetPiece) {
                    moves.push({ row: row + direction, col: newCol });
                }
            }
        }

        return moves;
    }

    // Get possible rook moves
    function getRookMoves(row, col, color) {
        return getStraightLineMoves(row, col, color);
    }

    // Get possible knight moves
    function getKnightMoves(row, col, color) {
        const moves = [];
        const offsets = [
            [-2, -1], [-2, 1], [-1, -2], [-1, 2],
            [1, -2], [1, 2], [2, -1], [2, 1]
        ];

        for (const [rowOffset, colOffset] of offsets) {
            const newRow = row + rowOffset;
            const newCol = col + colOffset;

            if (isInBounds(newRow, newCol)) {
                const targetPiece = gameState.board[newRow][newCol];

                if (!targetPiece || targetPiece.color !== color) {
                    moves.push({ row: newRow, col: newCol });
                }
            }
        }

        return moves;
    }

    // Get possible bishop moves
    function getBishopMoves(row, col, color) {
        return getDiagonalMoves(row, col, color);
    }

    // Get possible queen moves
    function getQueenMoves(row, col, color) {
        return [
            ...getStraightLineMoves(row, col, color),
            ...getDiagonalMoves(row, col, color)
        ];
    }

    // Get possible king moves
    function getKingMoves(row, col, color) {
        const moves = [];

        // Regular moves in all 8 directions
        for (let rowOffset = -1; rowOffset <= 1; rowOffset++) {
            for (let colOffset = -1; colOffset <= 1; colOffset++) {
                if (rowOffset === 0 && colOffset === 0) continue;

                const newRow = row + rowOffset;
                const newCol = col + colOffset;

                if (isInBounds(newRow, newCol)) {
                    const targetPiece = gameState.board[newRow][newCol];

                    if (!targetPiece || targetPiece.color !== color) {
                        moves.push({ row: newRow, col: newCol });
                    }
                }
            }
        }

        // Castling
        const king = gameState.board[row][col];

        if (!king.hasMoved && !gameState.isCheck[color]) {
            // Kingside castling
            const kingsideRook = gameState.board[row][7];

            if (kingsideRook && kingsideRook.type === 'rook' && !kingsideRook.hasMoved) {
                if (!gameState.board[row][5] && !gameState.board[row][6]) {
                    // Check if squares are under attack
                    if (!isSquareAttacked(row, 5, color) && !isSquareAttacked(row, 6, color)) {
                        moves.push({ row, col: 6 });
                    }
                }
            }

            // Queenside castling
            const queensideRook = gameState.board[row][0];

            if (queensideRook && queensideRook.type === 'rook' && !queensideRook.hasMoved) {
                if (!gameState.board[row][1] && !gameState.board[row][2] && !gameState.board[row][3]) {
                    // Check if squares are under attack
                    if (!isSquareAttacked(row, 2, color) && !isSquareAttacked(row, 3, color)) {
                        moves.push({ row, col: 2 });
                    }
                }
            }
        }

        return moves;
    }

    // Helper function for straight line moves (rook and queen)
    function getStraightLineMoves(row, col, color) {
        const moves = [];
        const directions = [
            [-1, 0], [1, 0], [0, -1], [0, 1] // up, down, left, right
        ];

        for (const [rowDir, colDir] of directions) {
            let newRow = row + rowDir;
            let newCol = col + colDir;

            while (isInBounds(newRow, newCol)) {
                const targetPiece = gameState.board[newRow][newCol];

                if (!targetPiece) {
                    moves.push({ row: newRow, col: newCol });
                } else {
                    if (targetPiece.color !== color) {
                        moves.push({ row: newRow, col: newCol });
                    }
                    break; // Stop in this direction after encountering a piece
                }

                newRow += rowDir;
                newCol += colDir;
            }
        }

        return moves;
    }

    // Helper function for diagonal moves (bishop and queen)
    function getDiagonalMoves(row, col, color) {
        const moves = [];
        const directions = [
            [-1, -1], [-1, 1], [1, -1], [1, 1] // diagonals
        ];

        for (const [rowDir, colDir] of directions) {
            let newRow = row + rowDir;
            let newCol = col + colDir;

            while (isInBounds(newRow, newCol)) {
                const targetPiece = gameState.board[newRow][newCol];

                if (!targetPiece) {
                    moves.push({ row: newRow, col: newCol });
                } else {
                    if (targetPiece.color !== color) {
                        moves.push({ row: newRow, col: newCol });
                    }
                    break; // Stop in this direction after encountering a piece
                }

                newRow += rowDir;
                newCol += colDir;
            }
        }

        return moves;
    }

    // Check if a position is within the bounds of the board
    function isInBounds(row, col) {
        return row >= 0 && row < 8 && col >= 0 && col < 8;
    }

    // Check if making a move would leave the king in check
    function wouldBeInCheckAfterMove(fromRow, fromCol, toRow, toCol, color) {
        // Create a deep copy of the current board
        const tempBoard = JSON.parse(JSON.stringify(gameState.board));
        const piece = tempBoard[fromRow][fromCol];

        // Make the move on the temporary board
        tempBoard[toRow][toCol] = piece;
        tempBoard[fromRow][fromCol] = null;

        // Find king's position after the move
        let kingRow, kingCol;

        if (piece.type === 'king') {
            kingRow = toRow;
            kingCol = toCol;
        } else {
            // Use the current king position
            kingRow = gameState.kings[color].row;
            kingCol = gameState.kings[color].col;
        }

        // Check if any opponent's piece can attack the king's position
        const opponentColor = color === 'white' ? 'black' : 'white';

        for (let r = 0; r < 8; r++) {
            for (let c = 0; c < 8; c++) {
                const otherPiece = tempBoard[r][c];

                if (otherPiece && otherPiece.color === opponentColor) {
                    const attacks = getPieceMoves(r, c, otherPiece, tempBoard, false);

                    if (attacks.some(move => move.row === kingRow && move.col === kingCol)) {
                        return true; // King would be in check
                    }
                }
            }
        }

        return false;
    }

    // Get moves for a piece without considering check (for attack checking)
    function getPieceMoves(row, col, piece, board, includeCastling = true) {
        const color = piece.color;
        let moves = [];

        switch (piece.type) {
            case 'pawn':
                // Forward moves (not attacks)
                const direction = color === 'white' ? -1 : 1;

                // Captures only (for checking attacks)
                for (let colOffset of [-1, 1]) {
                    const newCol = col + colOffset;
                    const newRow = row + direction;

                    if (isInBounds(newRow, newCol)) {
                        moves.push({ row: newRow, col: newCol });
                    }
                }
                break;

            case 'rook':
                // Straight lines
                const rookDirections = [[-1, 0], [1, 0], [0, -1], [0, 1]];

                for (const [rowDir, colDir] of rookDirections) {
                    let newRow = row + rowDir;
                    let newCol = col + colDir;

                    while (isInBounds(newRow, newCol)) {
                        moves.push({ row: newRow, col: newCol });

                        if (board[newRow][newCol]) {
                            break; // Stop after hitting a piece
                        }

                        newRow += rowDir;
                        newCol += colDir;
                    }
                }
                break;

            case 'knight':
                // L-shaped moves
                const knightOffsets = [
                    [-2, -1], [-2, 1], [-1, -2], [-1, 2],
                    [1, -2], [1, 2], [2, -1], [2, 1]
                ];

                for (const [rowOffset, colOffset] of knightOffsets) {
                    const newRow = row + rowOffset;
                    const newCol = col + colOffset;

                    if (isInBounds(newRow, newCol)) {
                        moves.push({ row: newRow, col: newCol });
                    }
                }
                break;

            case 'bishop':
                // Diagonals
                const bishopDirections = [[-1, -1], [-1, 1], [1, -1], [1, 1]];

                for (const [rowDir, colDir] of bishopDirections) {
                    let newRow = row + rowDir;
                    let newCol = col + colDir;

                    while (isInBounds(newRow, newCol)) {
                        moves.push({ row: newRow, col: newCol });

                        if (board[newRow][newCol]) {
                            break; // Stop after hitting a piece
                        }

                        newRow += rowDir;
                        newCol += colDir;
                    }
                }
                break;

            case 'queen':
                // Combination of rook and bishop moves
                const queenDirections = [
                    [-1, 0], [1, 0], [0, -1], [0, 1], // rook
                    [-1, -1], [-1, 1], [1, -1], [1, 1] // bishop
                ];

                for (const [rowDir, colDir] of queenDirections) {
                    let newRow = row + rowDir;
                    let newCol = col + colDir;

                    while (isInBounds(newRow, newCol)) {
                        moves.push({ row: newRow, col: newCol });

                        if (board[newRow][newCol]) {
                            break; // Stop after hitting a piece
                        }

                        newRow += rowDir;
                        newCol += colDir;
                    }
                }
                break;

            case 'king':
                // All 8 directions, one square
                for (let rowOffset = -1; rowOffset <= 1; rowOffset++) {
                    for (let colOffset = -1; colOffset <= 1; colOffset++) {
                        if (rowOffset === 0 && colOffset === 0) continue;

                        const newRow = row + rowOffset;
                        const newCol = col + colOffset;

                        if (isInBounds(newRow, newCol)) {
                            moves.push({ row: newRow, col: newCol });
                        }
                    }
                }
                break;
        }

        return moves;
    }

    // Check if a square is attacked by any opponent piece
    function isSquareAttacked(row, col, color) {
        const opponentColor = color === 'white' ? 'black' : 'white';

        for (let r = 0; r < 8; r++) {
            for (let c = 0; c < 8; c++) {
                const piece = gameState.board[r][c];

                if (piece && piece.color === opponentColor) {
                    const attacks = getPieceMoves(r, c, piece, gameState.board, false);

                    if (attacks.some(move => move.row === row && move.col === col)) {
                        return true;
                    }
                }
            }
        }

        return false;
    }

    // Check for checks
    function checkForChecks() {
        // Check if white king is in check
        const whiteKing = gameState.kings.white;
        gameState.isCheck.white = isSquareAttacked(whiteKing.row, whiteKing.col, 'white');

        // Check if black king is in check
        const blackKing = gameState.kings.black;
        gameState.isCheck.black = isSquareAttacked(blackKing.row, blackKing.col, 'black');

        // Highlight kings in check
        document.querySelectorAll('.check').forEach(square => {
            square.classList.remove('check');
        });

        if (gameState.isCheck.white) {
            const whiteKingSquare = document.querySelector(
                `.square[data-row="${whiteKing.row}"][data-col="${whiteKing.col}"]`
            );
            whiteKingSquare.classList.add('check');
        }

        if (gameState.isCheck.black) {
            const blackKingSquare = document.querySelector(
                `.square[data-row="${blackKing.row}"][data-col="${blackKing.col}"]`
            );
            blackKingSquare.classList.add('check');
        }
    }

    // Check for checkmate
    function isCheckmate(color) {
        if (!gameState.isCheck[color]) return false;

        // Check if any piece can make a move that gets out of check
        for (let row = 0; row < 8; row++) {
            for (let col = 0; col < 8; col++) {
                const piece = gameState.board[row][col];

                if (piece && piece.color === color) {
                    const moves = getValidMovesForPiece(row, col);

                    if (moves.length > 0) {
                        return false; // There's at least one legal move
                    }
                }
            }
        }

        return true; // No legal moves, it's checkmate
    }

    // Check for stalemate
    function isStalemate(color) {
        if (gameState.isCheck[color]) return false;

        // Check if any piece can make a legal move
        for (let row = 0; row < 8; row++) {
            for (let col = 0; col < 8; col++) {
                const piece = gameState.board[row][col];

                if (piece && piece.color === color) {
                    const moves = getValidMovesForPiece(row, col);

                    if (moves.length > 0) {
                        return false; // There's at least one legal move
                    }
                }
            }
        }

        return true; // No legal moves but not in check, it's stalemate
    }

    // Highlight the last move made
    function highlightLastMove() {
        // Remove previous highlights
        document.querySelectorAll('.last-move').forEach(square => {
            square.classList.remove('last-move');
        });

        if (gameState.moveHistory.length > 0) {
            const lastMove = gameState.moveHistory[gameState.moveHistory.length - 1];

            // Highlight the from square
            const fromSquare = document.querySelector(
                `.square[data-row="${lastMove.fromRow}"][data-col="${lastMove.fromCol}"]`
            );
            if (fromSquare) fromSquare.classList.add('last-move');

            // Highlight the to square
            const toSquare = document.querySelector(
                `.square[data-row="${lastMove.toRow}"][data-col="${lastMove.toCol}"]`
            );
            if (toSquare) toSquare.classList.add('last-move');
        }
    }

    // Update the status message
    function updateStatusMessage(message) {
        if (message) {
            statusDisplay.textContent = message;
            return;
        }

        if (gameState.isCheck[gameState.currentPlayer]) {
            statusDisplay.textContent = `${gameState.currentPlayer === 'white' ? 'White' : 'Black'} is in check!`;
        } else {
            statusDisplay.textContent = `${gameState.currentPlayer === 'white' ? 'White' : 'Black'}'s turn`;
        }
    }

    // Update the player indicator
    function updatePlayerIndicator() {
        if (gameState.currentPlayer === 'white') {
            playerWhite.classList.add('active');
            playerBlack.classList.remove('active');
        } else {
            playerWhite.classList.remove('active');
            playerBlack.classList.add('active');
        }
    }

    // Update captured pieces display
    function updateCapturedPieces() {
        // Clear previous captured pieces
        capturedByWhite.innerHTML = '';
        capturedByBlack.innerHTML = '';

        // Add captured pieces by white
        gameState.capturedPieces.white.forEach(piece => {
            const pieceElement = document.createElement('div');
            pieceElement.classList.add('captured-piece');
            pieceElement.textContent = PIECES[piece.color][piece.type];
            capturedByWhite.appendChild(pieceElement);
        });

        // Add captured pieces by black
        gameState.capturedPieces.black.forEach(piece => {
            const pieceElement = document.createElement('div');
            pieceElement.classList.add('captured-piece');
            pieceElement.textContent = PIECES[piece.color][piece.type];
            capturedByBlack.appendChild(pieceElement);
        });
    }

    // Event listeners
    resetButton.addEventListener('click', () => {
        initializeBoard();
    });

    undoButton.addEventListener('click', () => {
        undoMove();
    });

    // Promotion piece selection
    promotionPieces.forEach(piece => {
        piece.addEventListener('click', () => {
            handlePromotion(piece.dataset.piece);
        });
    });

    // Start the game
    initializeBoard();
});