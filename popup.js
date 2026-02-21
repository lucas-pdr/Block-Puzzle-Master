// ===============================
// CONFIGURAÇÃO INICIAL
// ===============================
const board = document.getElementById("board");
const piecesContainer = document.getElementById("pieces-container");
const scoreElement = document.getElementById("score");
const highScoreElement = document.getElementById("highscore");
const toastEl = document.getElementById("toast");
const modalOverlay = document.getElementById("modalOverlay");
const gameOverText = document.getElementById("gameOverText");
const modalBadge = document.getElementById("modalBadge");
const finalScoreEl = document.getElementById("finalScore");
const finalHighScoreEl = document.getElementById("finalHighScore");
const soundToggleBtn = document.getElementById("soundToggleBtn");
const pixDonateBtn = document.getElementById("pixDonateBtn");
const bmacDonateBtn = document.getElementById("bmacDonateBtn");
const PIX_KEY = "lucaspdr_214@outlook.com";
const BMAC_URL = "https://buymeacoffee.com/lucaspdr";

let soundEnabled = localStorage.getItem("block_sound_enabled");

if (soundEnabled === null) {
  soundEnabled = true;
} else {
  soundEnabled = soundEnabled === "true";
}

function updateSoundUI() {
  if (!soundToggleBtn) return;

  if (soundEnabled) {
    soundToggleBtn.textContent = "🔊 Som: ON";
  } else {
    soundToggleBtn.textContent = "🔇 Som: OFF";
  }
}

updateSoundUI();

if (soundToggleBtn) {
  soundToggleBtn.addEventListener("click", () => {
    soundEnabled = !soundEnabled;
    localStorage.setItem("block_sound_enabled", soundEnabled);
    updateSoundUI();
  });
}

// SOM: colocar peça
const placeSound = new Audio("sounds/place.mp3");
placeSound.volume = 1.0;

// SOM: limpar linha/coluna
const clearSound = new Audio("sounds/clear.mp3");
clearSound.volume = 0.8;

// SOM: combo
const comboSound = new Audio("sounds/combo.mp3");
comboSound.volume = 0.8;

// SOM: game over
const gameOverSound = new Audio("sounds/gameover.mp3");
gameOverSound.volume = 0.5;

let isGameOverOpen = false;
const closeModalBtn = document.getElementById("closeModalBtn");
const restartModalBtn = document.getElementById("restartModalBtn");

let toastTimer = null;

let comboTextQueue = [];
let isShowingComboText = false;

function showToast(message, duration = 1200) {
  // garante que aparece mesmo se estiver hidden
  toastEl.classList.remove("hidden");
  toastEl.textContent = message;

  // reinicia animação
  requestAnimationFrame(() => {
    toastEl.classList.add("show");
  });

  if (toastTimer) clearTimeout(toastTimer);
  toastTimer = setTimeout(() => {
    toastEl.classList.remove("show");
    // dá um tempo pra transição antes de esconder
    setTimeout(() => toastEl.classList.add("hidden"), 200);
  }, duration);
}

function openGameOverModal(reason = "Sem jogadas") {
  if (!modalOverlay || !gameOverText) return;
  if (isGameOverOpen) return;

  isGameOverOpen = true;

  document.body.classList.add("modal-open"); // <-- aqui

  if (modalBadge) modalBadge.textContent = reason;
  if (finalScoreEl) finalScoreEl.textContent = String(score);
  if (finalHighScoreEl) finalHighScoreEl.textContent = String(highScore);

  gameOverText.textContent = "Quer tentar de novo e bater seu recorde?";
  modalOverlay.classList.remove("hidden");
  modalOverlay.setAttribute("aria-hidden", "false");
}

function closeGameOverModal() {
  if (!modalOverlay) return;

  modalOverlay.classList.add("hidden");
  modalOverlay.setAttribute("aria-hidden", "true");

  document.body.classList.remove("modal-open"); // <-- aqui

  isGameOverOpen = false;
}

const SIZE = 8;

let grid = [];
let score = 0;
let highScore = localStorage.getItem("block_highscore") || 0;
let selectedPiece = null;
let availablePieces = [];
let combo = 0;

// ===============================
// DRAG & DROP
// ===============================
let isDragging = false;
let dragPieceEl = null;
let dragPieceObj = null;
let lastHoverCell = null; // {row, col}
let grabOffset = { r: 0, c: 0 }; // qual “quadradinho” da peça foi pego


highScoreElement.textContent = highScore;

// ===============================
// PEÇAS DO JOGO
// ===============================

const pieces = [
  // 1 bloco
  { shape: [[1]], color: "#FFD166" },

  // Linhas (1x2, 1x3, 1x4)
  { shape: [[1, 1]], color: "#4CAF50" },
  { shape: [[1, 1, 1]], color: "#4CAF50" },
  { shape: [[1, 1, 1, 1]], color: "#4CAF50" },

  // Colunas (2x1, 3x1, 4x1)
  { shape: [[1],[1]], color: "#06D6A0" },
  { shape: [[1],[1],[1]], color: "#06D6A0" },
  { shape: [[1],[1],[1],[1]], color: "#06D6A0" },

  // Quadrados
  { shape: [[1,1],[1,1]], color: "#2196F3" },
  { shape: [[1,1,1],[1,1,1],[1,1,1]], color: "#8E44AD" }, // 3x3 cheio (raro)

  // L (várias)
  { shape: [[1,0],[1,0],[1,1]], color: "#FF9800" },
  { shape: [[0,1],[0,1],[1,1]], color: "#FF9800" },
  { shape: [[1,1],[1,0],[1,0]], color: "#FF9800" },
  { shape: [[1,1],[0,1],[0,1]], color: "#FF9800" },

  // T
  { shape: [[1,1,1],[0,1,0]], color: "#EF476F" },
  { shape: [[0,1],[1,1],[0,1]], color: "#EF476F" },

  // S / Z
  { shape: [[0,1,1],[1,1,0]], color: "#e60d0d" },
  { shape: [[1,1,0],[0,1,1]], color: "#e60d0d" },
  { shape: [[1,0],[1,1],[0,1]], color: "#e60d0d" },
  { shape: [[0,1],[1,1],[1,0]], color: "#e60d0d" },

  // “Canto” simples (2x2 faltando 1)
  { shape: [[1,1],[1,0]], color: "#118AB2" },
  { shape: [[1,1],[0,1]], color: "#118AB2" },
  { shape: [[1,0],[1,1]], color: "#118AB2" },
  { shape: [[0,1],[1,1]], color: "#118AB2" }
];

// ===============================
// GERAR PEÇAS
// ===============================

function getRandomPiece() {
  return JSON.parse(JSON.stringify(
    pieces[Math.floor(Math.random() * pieces.length)]
  ));
}

function generateThreePieces() {
  return [
    getRandomPiece(),
    getRandomPiece(),
    getRandomPiece()
  ];
}


// ===============================
// RENDERIZAR PEÇAS
// ===============================

function renderAvailablePieces() {
  piecesContainer.innerHTML = "";

  availablePieces.forEach((pieceObj) => {

    const pieceDiv = document.createElement("div");
    pieceDiv.classList.add("piece-preview");

    pieceDiv.style.gridTemplateColumns =
      `repeat(${pieceObj.shape[0].length}, 1fr)`;

    pieceDiv.addEventListener("click", () => {
      selectedPiece = pieceObj;
      renderAvailablePieces();
    });

    pieceDiv.addEventListener("mousedown", (e) => {
  // evita selecionar texto/arrastar imagem
  e.preventDefault();

  startDrag(pieceObj, e.clientX, e.clientY);
});

    if (selectedPiece === pieceObj) {
      pieceDiv.classList.add("selected");
    }

    const gridWrap = document.createElement("div");
    gridWrap.style.display = "grid";
    gridWrap.style.gap = "3px";
    gridWrap.style.placeItems = "center";

    const rows = pieceObj.shape.length;
    const cols = pieceObj.shape[0].length;
    const maxSide = Math.max(rows, cols);

    const slot = 72;
   const slotSize = 48; 
   let cellSize = Math.floor(slotSize / maxSide);

   cellSize = Math.max(9, Math.min(14, cellSize));

    gridWrap.style.setProperty("--cell", `${cellSize}px`);
    gridWrap.style.gridTemplateColumns = `repeat(${cols}, auto)`;

    for (let row = 0; row < pieceObj.shape.length; row++) {
      for (let col = 0; col < pieceObj.shape[row].length; col++) {

        const cell = document.createElement("div");
        cell.classList.add("preview-cell");

        if (pieceObj.shape[row][col] === 1) {
          cell.style.backgroundColor = pieceObj.color;
        }

        gridWrap.appendChild(cell);
      }
    }

    pieceDiv.appendChild(gridWrap);
    piecesContainer.appendChild(pieceDiv);
  });
}


// ===============================
// CRIAR TABULEIRO
// ===============================

for (let row = 0; row < SIZE; row++) {
  grid[row] = [];

  for (let col = 0; col < SIZE; col++) {

    const cell = document.createElement("div");
    cell.classList.add("cell");

    cell.dataset.row = row;
    cell.dataset.col = col;

cell.addEventListener("mouseenter", () => {
  if (!selectedPiece) return;

  const r = parseInt(cell.dataset.row);
  const c = parseInt(cell.dataset.col);
  const anchor = getAnchorFromCell(r, c, selectedPiece, "click");

  applyPreview(anchor.row, anchor.col, selectedPiece);
});

cell.addEventListener("mouseleave", () => {
  clearPreview();
});


    cell.addEventListener("click", () => {

let r = parseInt(cell.dataset.row);
let c = parseInt(cell.dataset.col);

if (!selectedPiece) return;

const anchor = getAnchorFromCell(r, c, selectedPiece, "click");

if (canPlacePiece(anchor.row, anchor.col, selectedPiece)) {
  placePiece(anchor.row, anchor.col, selectedPiece);
  checkLines();
  saveGame();

  availablePieces = availablePieces.filter(p => p !== selectedPiece);
  selectedPiece = null;

  if (availablePieces.length === 0) {
    availablePieces = generateThreePieces();
  }

  renderAvailablePieces();

  if (!canAnyPieceBePlaced()) gameOver();
} else {
  showToast("Não cabe aqui!");
}

    });

    board.appendChild(cell);
    grid[row][col] = cell;
  }
}

// PREVIEW DA PEÇA
function buildDragElement(pieceObj) {
  const el = document.createElement("div");
  el.className = "drag-piece";

  const rows = pieceObj.shape.length;
  const cols = pieceObj.shape[0].length;

  // tamanho do quadradinho no drag (um pouco maior que o preview)
  const maxSide = Math.max(rows, cols);
  const cellSize = Math.max(14, Math.min(22, Math.floor(70 / maxSide)));

  el.style.gridTemplateColumns = `repeat(${cols}, auto)`;
  el.style.setProperty("--cell", `${cellSize}px`);

  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      const cell = document.createElement("div");
      cell.classList.add("preview-cell");
      cell.style.width = `${cellSize}px`;
      cell.style.height = `${cellSize}px`;

      if (pieceObj.shape[r][c] === 1) {
        cell.style.backgroundColor = pieceObj.color;
      }
      el.appendChild(cell);
    }
  }

  return el;
}

function startDrag(pieceObj, clientX, clientY) {
  isDragging = true;
  dragPieceObj = pieceObj;
  selectedPiece = pieceObj;
  grabOffset = getFirstBlockOffset(pieceObj);   

  dragPieceEl = buildDragElement(pieceObj);
  document.body.appendChild(dragPieceEl);

  moveDrag(clientX, clientY);

  document.body.classList.add("dragging");

}

function moveDrag(clientX, clientY) {
  if (!isDragging || !dragPieceEl) return;
  dragPieceEl.style.left = clientX + "px";
  dragPieceEl.style.top = clientY + "px";
}

function endDrag() {
  isDragging = false;

  if (dragPieceEl) {
    dragPieceEl.remove();
    dragPieceEl = null;
  }

  dragPieceObj = null;
  lastHoverCell = null;
  clearPreview();

 document.body.classList.remove("dragging");

}

function getFirstBlockOffset(pieceObj) {
  const shape = pieceObj.shape;
  for (let r = 0; r < shape.length; r++) {
    for (let c = 0; c < shape[r].length; c++) {
      if (shape[r][c] === 1) return { r, c };
    }
  }
  return { r: 0, c: 0 };
}

function getCellFromPoint(x, y) {
  const el = document.elementFromPoint(x, y);
  if (!el) return null;
  if (!el.classList.contains("cell")) return null;

  return {
    row: parseInt(el.dataset.row),
    col: parseInt(el.dataset.col),
  };
}

function getCenterBlockOffset(pieceObj) {
  const shape = pieceObj.shape;
  const rows = shape.length;
  const cols = shape[0].length;

  const cr = (rows - 1) / 2;
  const cc = (cols - 1) / 2;

  let best = null;
  let bestDist = Infinity;

  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      if (shape[r][c] !== 1) continue;
      const d = Math.abs(r - cr) + Math.abs(c - cc);
      if (d < bestDist) {
        bestDist = d;
        best = { r, c };
      }
    }
  }

  return best || { r: 0, c: 0 };
}

function getAnchorFromCell(cellRow, cellCol, pieceObj, mode = "click") {
  // click: âncora usando “centro” da peça (mais intuitivo)
  // drag: âncora usando o bloco que o usuário “pegou”
  const offset = mode === "drag" ? grabOffset : getCenterBlockOffset(pieceObj);
  return { row: cellRow - offset.r, col: cellCol - offset.c };
}

function applyPreview(anchorRow, anchorCol, pieceObj) {
  clearPreview();

  if (!pieceObj) return;

  const ok = canPlacePiece(anchorRow, anchorCol, pieceObj);
  const previewClass = ok ? "preview-valid" : "preview-invalid";

  const shape = pieceObj.shape;

  for (let r = 0; r < shape.length; r++) {
    for (let c = 0; c < shape[r].length; c++) {
      if (shape[r][c] !== 1) continue;

      const rr = anchorRow + r;
      const cc = anchorCol + c;

      // Só marca preview dentro do tabuleiro (fora do tabuleiro não dá pra desenhar)
      if (rr < 0 || cc < 0 || rr >= SIZE || cc >= SIZE) continue;

      grid[rr][cc].classList.add(previewClass);
    }
  }

  return ok;
}

function clearPreview() {
  for (let row = 0; row < SIZE; row++) {
    for (let col = 0; col < SIZE; col++) {
      grid[row][col].classList.remove("preview-valid", "preview-invalid");
    }
  }
}

// ===============================
// VERIFICAR SE PEÇA CABE
// ===============================

function canPlacePiece(startRow, startCol, pieceObj) {
  const piece = pieceObj.shape;

  for (let row = 0; row < piece.length; row++) {
    for (let col = 0; col < piece[row].length; col++) {
      if (piece[row][col] !== 1) continue;

      const newRow = startRow + row;
      const newCol = startCol + col;

      // ✅ impede negativos e fora do tabuleiro
      if (newRow < 0 || newCol < 0 || newRow >= SIZE || newCol >= SIZE) return false;

      if (grid[newRow][newCol].classList.contains("filled")) return false;
    }
  }

  return true;
}

// ===============================
// COLOCAR PEÇA
// ===============================

function placePiece(startRow, startCol, pieceObj) {
  const piece = pieceObj.shape;

  for (let row = 0; row < piece.length; row++) {
    for (let col = 0; col < piece[row].length; col++) {

      if (piece[row][col] !== 1) continue;

      const newRow = startRow + row;
      const newCol = startCol + col;

      // ✅ BLINDAGEM ABSOLUTA
      if (
        newRow < 0 ||
        newCol < 0 ||
        newRow >= SIZE ||
        newCol >= SIZE ||
        !grid[newRow] ||
        !grid[newRow][newCol]
      ) {
        return; // aborta a colocação
      }

      const cell = grid[newRow][newCol];

      cell.classList.add("filled");
      cell.style.backgroundColor = pieceObj.color;

      cell.animate(
        [
          { transform: "scale(0.5)" },
          { transform: "scale(1.2)" },
          { transform: "scale(1)" }
        ],
        { duration: 200, easing: "ease-out" }
      );
    }
  }

  score += 10;
  scoreElement.textContent = score;
  updateHighScore();

  if (soundEnabled) {
    placeSound.currentTime = 0;
    placeSound.play().catch(() => {});
  }
}

// SISTEMA DE PARTICULAS  
function createParticles(cell, color = "white") {
  const cellRect = cell.getBoundingClientRect();
  const boardRect = board.getBoundingClientRect();

  // posição do centro da célula, mas relativa ao board
  const originX = (cellRect.left - boardRect.left) + cellRect.width / 2;
  const originY = (cellRect.top - boardRect.top) + cellRect.height / 2;

  for (let i = 0; i < 10; i++) {
    const particle = document.createElement("div");
    particle.classList.add("particle");
    particle.style.backgroundColor = color;

    const x = (Math.random() - 0.5) * 80 + "px";
    const y = (Math.random() - 0.5) * 80 + "px";

    particle.style.setProperty("--x", x);
    particle.style.setProperty("--y", y);

    // agora é dentro do board
    particle.style.left = originX + "px";
    particle.style.top = originY + "px";

    board.appendChild(particle);

    setTimeout(() => {
      particle.remove();
    }, 650);
  }
}

// SISTEMA DE COMBO
function showComboText(text) {
  comboTextQueue.push(text);
  processComboTextQueue();
}

function processComboTextQueue() {
  if (isShowingComboText) return;
  if (comboTextQueue.length === 0) return;

  isShowingComboText = true;

  const text = comboTextQueue.shift();
  const comboText = document.createElement("div");
  comboText.textContent = text;
  comboText.classList.add("combo-text");

  board.appendChild(comboText);

  setTimeout(() => {
    comboText.remove();
    isShowingComboText = false;

    // mostra o próximo da fila (se existir)
    processComboTextQueue();
  }, 900);
}

// LIMPAR LINHAS E COLUNAS
function checkLines() {

  let rowsToClear = [];
  let colsToClear = [];

  for (let row = 0; row < SIZE; row++) {
    let full = true;

    for (let col = 0; col < SIZE; col++) {
      if (!grid[row][col].classList.contains("filled")) {
        full = false;
        break;
      }
    }

    if (full) rowsToClear.push(row);
  }

  for (let col = 0; col < SIZE; col++) {
    let full = true;

    for (let row = 0; row < SIZE; row++) {
      if (!grid[row][col].classList.contains("filled")) {
        full = false;
        break;
      }
    }

    if (full) colsToClear.push(col);
  }

  rowsToClear.forEach(row => {
    for (let col = 0; col < SIZE; col++) {
      clearCell(row, col);
    }
  });

  colsToClear.forEach(col => {
    for (let row = 0; row < SIZE; row++) {
      clearCell(row, col);
    }
  });

  let cleared = rowsToClear.length + colsToClear.length;

if (cleared > 0) {
if (soundEnabled) {
  clearSound.currentTime = 0;
  clearSound.play().catch(() => {});
}
  
  combo++;

  let comboMultiplier = combo * 50;
  score += cleared * 50 + comboMultiplier;

  scoreElement.textContent = score;
  updateHighScore();

  const hasMegaText = cleared >= 2;

if (combo >= 2 && !hasMegaText) {
  showComboText("COMBO x" + combo);
}

  if (cleared >=3) {
  // 3 ou mais: só SUPER MEGA (com som)
  showComboText("ULTRA COMBO!");

  if (soundEnabled) {
  comboSound.currentTime = 0;
  comboSound.volume = 0.2;
  comboSound.play().catch(() => {});
}
} else if (cleared >= 2) {
  // exatamente 2: MEGA CLEAR (sem som, como você queria)
  showComboText("MEGA CLEAR!");
}

} else {
  combo = 0;
}
}

function clearCell(row, col) {
  const cell = grid[row][col];

  const color = cell.style.backgroundColor || "white";
createParticles(cell, color);

  cell.classList.add("clear-animation");

  setTimeout(() => {
    cell.classList.remove("filled");
    cell.style.backgroundColor = "";
    cell.classList.remove("clear-animation");
  }, 150);
}

// ===============================
// GAME OVER
// ===============================

function canAnyPieceBePlaced() {

  for (let piece of availablePieces) {
    for (let row = 0; row < SIZE; row++) {
      for (let col = 0; col < SIZE; col++) {

        if (canPlacePiece(row, col, piece)) {
          return true;
        }

      }
    }
  }

  return false;
}

function gameOver() {
  if (soundEnabled) {
  gameOverSound.currentTime = 0;
  gameOverSound.play().catch(() => {});
}

  openGameOverModal("Sem jogadas");
}

// ===============================
// HIGH SCORE
// ===============================

function updateHighScore() {
  if (score > highScore) {
    highScore = score;
    localStorage.setItem("block_highscore", highScore);
    highScoreElement.textContent = highScore;
  }
}


// ===============================
// SALVAR JOGO
// ===============================

function saveGame() {

  let boardState = [];

  for (let row = 0; row < SIZE; row++) {
    boardState[row] = [];

    for (let col = 0; col < SIZE; col++) {
      boardState[row][col] = grid[row][col].classList.contains("filled")
        ? grid[row][col].style.backgroundColor
        : null;
    }
  }

  const gameData = {
    board: boardState,
    score: score,
    highScore: highScore,
    pieces: availablePieces
  };

  localStorage.setItem("block_game_save", JSON.stringify(gameData));
}


// ===============================
// CARREGAR JOGO
// ===============================

function loadGame() {

  const savedGame = localStorage.getItem("block_game_save");

  if (!savedGame) return;

  const gameData = JSON.parse(savedGame);

  score = gameData.score || 0;
  highScore = gameData.highScore || highScore;

  scoreElement.textContent = score;
  highScoreElement.textContent = highScore;

  if (gameData.pieces) {
    availablePieces = gameData.pieces;
  }

  for (let row = 0; row < SIZE; row++) {
    for (let col = 0; col < SIZE; col++) {

      if (gameData.board[row][col]) {
        grid[row][col].classList.add("filled");
        grid[row][col].style.backgroundColor = gameData.board[row][col];
      }

    }
  }
}

function resetGame() {
  // Fecha modal se estiver aberto
  if (typeof closeGameOverModal === "function") closeGameOverModal();

  // Limpa save e estado
  localStorage.removeItem("block_game_save");

  score = 0;
  combo = 0;
  selectedPiece = null;
  availablePieces = generateThreePieces();

  scoreElement.textContent = "0";
  highScoreElement.textContent = String(highScore);

  // Limpa o tabuleiro visualmente
  for (let r = 0; r < SIZE; r++) {
    for (let c = 0; c < SIZE; c++) {
      grid[r][c].classList.remove("filled", "clear-animation", "preview-valid", "preview-invalid");
      grid[r][c].style.backgroundColor = "";
    }
  }

  clearPreview();
  renderAvailablePieces();
}

// ===============================
// INICIAR JOGO
// ===============================

loadGame();

if (availablePieces.length === 0) {
  availablePieces = generateThreePieces();
}

renderAvailablePieces();

if (!canAnyPieceBePlaced()) {
  gameOver();
}

const restartBtn = document.getElementById("restartBtn");
if (restartBtn) {
  restartBtn.addEventListener("click", () => {
    resetGame();
  });
}

if (closeModalBtn) {
  closeModalBtn.addEventListener("click", closeGameOverModal);
}

if (restartModalBtn) {
  restartModalBtn.addEventListener("click", () => {
  resetGame();
});
}

if (modalOverlay) {
  modalOverlay.addEventListener("click", (e) => {
    if (e.target === modalOverlay) closeGameOverModal();
  });
}

// Atalhos: Enter reinicia, Esc fecha
document.addEventListener("keydown", (e) => {
  if (!isGameOverOpen) return;

  if (e.key === "Escape") {
    closeGameOverModal();
  }

  if (e.key === "Enter") {
  resetGame();
}
});

// ===============================
// DOAÇÃO / APOIO AO DESENVOLVEDOR
// ===============================

if (pixDonateBtn) {
  pixDonateBtn.addEventListener("click", async () => {
    try {
      await navigator.clipboard.writeText(PIX_KEY);
      showToast("Chave Pix copiada! ✅");
    } catch (err) {
      showToast("Não consegui copiar. Pix: " + PIX_KEY, 2500);
    }
  });
}

if (bmacDonateBtn) {
  bmacDonateBtn.addEventListener("click", () => {
    window.open(BMAC_URL, "_blank", "noopener,noreferrer");
  });
}

document.addEventListener("mousemove", (e) => {
  if (!isDragging) return;

  moveDrag(e.clientX, e.clientY);

  const cell = getCellFromPoint(e.clientX, e.clientY);
  if (!cell) {
    clearPreview();
    lastHoverCell = null;
    return;
  }

// calcula a âncora real da peça com base no grabOffset
const anchor = getAnchorFromCell(cell.row, cell.col, dragPieceObj, "drag");

// guarda a âncora (não só a célula)
lastHoverCell = anchor;

// mostra preview alinhado
applyPreview(anchor.row, anchor.col, dragPieceObj);
});

document.addEventListener("mouseup", () => {
  if (!isDragging) return;

  // se soltou em cima de uma célula válida, tenta colocar
  if (lastHoverCell && dragPieceObj) {
    const row = lastHoverCell.row;
    const col = lastHoverCell.col;

if (canPlacePiece(row, col, dragPieceObj)) {
  placePiece(row, col, dragPieceObj);
  checkLines();
  saveGame();

  availablePieces = availablePieces.filter(p => p !== dragPieceObj);
  selectedPiece = null;

  if (availablePieces.length === 0) {
    availablePieces = generateThreePieces();
  }
  renderAvailablePieces();

  if (!canAnyPieceBePlaced()) gameOver();
} else {
  showToast("Não cabe aqui!");
}
  }

  endDrag();
});