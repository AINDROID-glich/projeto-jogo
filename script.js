
function createsFork(index, player) {
  const test = cells.slice();
  test[index] = player;
  let threats = 0;

  for (const line of wins) {
    const values = line.map(i => test[i]);
    if (
      values.filter(v => v === player).length === 2 &&
      values.filter(v => v === "").length === 1
    ) threats++;
  }
  return threats >= 2;
}

function evaluateBoard(board) {
  if (won("O", board)) return 100;
  if (won("X", board)) return -100;

  let score = 0;

  for (const line of wins) {
    const values = line.map(i => board[i]);
    const os = values.filter(v => v === "O").length;
    const xs = values.filter(v => v === "X").length;

    if (os && !xs) score += [0, 2, 18, 100][os];
    if (xs && !os) score -= [0, 2, 22, 100][xs];
  }

  if (board[4] === "O") score += 4;
  if (board[4] === "X") score -= 4;

  return score;
}

function minimax(board, player, depth, alpha, beta) {
  if (won("O", board)) return { score: 100 - depth };
  if (won("X", board)) return { score: depth - 100 };

  const free = board
    .map((v, i) => v === "" && !blocked[i] ? i : -1)
    .filter(i => i >= 0);

  if (!free.length) return { score: evaluateBoard(board) };

  let best = {
    score: player === "O" ? -Infinity : Infinity,
    index: free[0]
  };

  const order = [4, 0, 2, 6, 8, 1, 3, 5, 7]
    .filter(i => free.includes(i));

  for (const i of order) {
    board[i] = player;

    const result = minimax(
      board,
      player === "O" ? "X" : "O",
      depth + 1,
      alpha,
      beta
    );

    board[i] = "";

    if (player === "O") {
      if (result.score > best.score) {
        best = { score: result.score, index: i };
      }
      alpha = Math.max(alpha, best.score);
    } else {
      if (result.score < best.score) {
        best = { score: result.score, index: i };
      }
      beta = Math.min(beta, best.score);
    }

    if (beta <= alpha) break;
  }

  return best;
}

function chooseBotMove() {
  const opts = available();
  if (!opts.length) return null;

  if (difficulty === "easy") {
    return opts[Math.floor(Math.random() * opts.length)];
  }

  let move = findWinningMove("O");
  if (move !== null) return move;

  move = findWinningMove("X");
  if (move !== null) return move;

  if (difficulty === "hard") {
    return minimax(
      cells.slice(), "O", 0, -Infinity, Infinity
    ).index;
  }

  const fork = opts.find(i => createsFork(i, "O"));
  if (fork !== undefined) return fork;

  const blockFork = opts.find(i => createsFork(i, "X"));
  if (blockFork !== undefined) return blockFork;

  return minimax(
    cells.slice(), "O", 0, -Infinity, Infinity
  ).index;
}

function botChoosePower() {
  if (difficulty === "easy") return null;

  const opts = available();
  if (!opts.length) return null;

  if (!used.O.includes("block") &&
      findWinningMove("X") !== null) {
    return "block";
  }

  if (!used.O.includes("teleport")) {
    let bestFrom = -1;
    let bestTo = -1;
    let bestScore = -Infinity;

    for (let from = 0; from < 9; from++) {
      if (cells[from] !== "O") continue;

      for (const to of opts) {
        const test = cells.slice();
        test[from] = "";
        test[to] = "O";

        const score = won("O", test)
          ? 1000
          : evaluateBoard(test);

        if (score > bestScore) {
          bestScore = score;
          bestFrom = from;
          bestTo = to;
        }
      }
    }

    if (bestFrom >= 0 &&
        bestScore >= evaluateBoard(cells) + 8) {
      cells[bestFrom] = "";
      cells[bestTo] = "O";
      used.O.push("teleport");
      powerTip.textContent = "O bot usou Teleporte!";
      return "teleport-used";
    }
  }

  if (!used.O.includes("double") && opts.length >= 3) {
    const bestMove = chooseBotMove();

    if (bestMove !== null) {
      const test = cells.slice();
      test[bestMove] = "O";

      const threat = wins.some(line => {
        const values = line.map(i => test[i]);

        return values.filter(v => v === "O").length === 2 &&
               values.filter(v => v === "").length === 1;
      });

      if (threat) return "double";
    }
  }

  return null;
}

function botUsePower(power) {
  if (!power || used.O.includes(power)) return false;

  if (power === "double") {
    used.O.push("double");
    extraMove = true;
    powerTip.textContent = "O bot ativou Jogada dupla!";
    return true;
  }

  if (power === "block") {
    const threat = findWinningMove("X");

    if (threat !== null) {
      blocked[threat] = true;
      blockExpiresFor = "X";
      used.O.push("block");
      powerTip.textContent = "O bot usou Bloqueio!";
      return true;
    }
  }

  return false;
}

function botTurn() {
  if (finished || !vsBot || current !== "O") return;

  botThinking = true;
  render();

  const power = botChoosePower();

  if (power === "teleport-used") {
    if (endCheck()) {
      botThinking = false;
      render();
      return;
    }
  } else if (power) {
    botUsePower(power);
  }

  const move = chooseBotMove();

  if (move === null || move === undefined) {
    botThinking = false;
    endCheck();
    render();
    return;
  }

  cells[move] = "O";

  if (endCheck()) {
    botThinking = false;
    render();
    return;
  }

  botThinking = false;
  switchTurn();
  render();

function switchTurn() {
  if (extraMove) {
    extraMove = false;

    statusEl.textContent = current === "X"
      ? "Você ganhou uma jogada extra!"
      : "O bot ganhou uma jogada extra!";

    if (vsBot && current === "O") {
      setTimeout(botTurn, 500);
    }

    return;
  }

  // Mantém o bloqueio durante todo o turno adversário.
  if (blockExpiresFor === current) {
    blocked = Array(9).fill(false);
    blockExpiresFor = null;
  }

  current = current === "X" ? "O" : "X";

  if (vsBot && current === "O") {
    statusEl.textContent = "O bot está pensando...";
    setTimeout(botTurn, 500);
  } else {
    statusEl.textContent = vsBot
      ? "Sua vez! Você é X."
      : `Vez do jogador ${current}.`;
  }

  render();
}

