const size = 15;
const starterPairs = [
  ["APPLE", "DOG"],
  ["RIVER", "MOON"],
  ["BREAD", "CHAIR"],
  ["PLANT", "STONE"],
  ["LIGHT", "CLOUD"]
];

const boardEl = document.querySelector("#board");
const statusEl = document.querySelector("#status");
const startWordEl = document.querySelector("#startWord");
const endWordEl = document.querySelector("#endWord");
const usedWordsEl = document.querySelector("#usedWords");
const form = document.querySelector("#placeForm");
const wordInput = document.querySelector("#wordInput");
const rowInput = document.querySelector("#rowInput");
const colInput = document.querySelector("#colInput");
const newGameButton = document.querySelector("#newGameButton");

let board;
let words;
let selectedCell = { row: 0, col: 0 };
let anchors;
let gameWon = false;

function emptyBoard() {
  return Array.from({ length: size }, () =>
    Array.from({ length: size }, () => ({ letter: "", words: new Set() }))
  );
}

function randomItem(items) {
  return items[Math.floor(Math.random() * items.length)];
}

function cellsFor(word, row, col, direction) {
  return [...word].map((letter, index) => ({
    row: direction === "down" ? row + index : row,
    col: direction === "across" ? col + index : col,
    letter
  }));
}

function fits(cells) {
  return cells.every(({ row, col }) => row >= 0 && row < size && col >= 0 && col < size);
}

function randomStarterEntry(word, direction) {
  const maxRow = direction === "down" ? size - word.length : size - 1;
  const maxCol = direction === "across" ? size - word.length : size - 1;
  return {
    word,
    row: Math.floor(Math.random() * (maxRow + 1)),
    col: Math.floor(Math.random() * (maxCol + 1)),
    direction
  };
}

function touchesExisting(entry) {
  return cellsFor(entry.word, entry.row, entry.col, entry.direction).some((cell) => board[cell.row][cell.col].letter);
}

function distanceBetween(first, second) {
  return Math.abs(first.row - second.row) + Math.abs(first.col - second.col);
}

function distantStarterEntry(word, direction, startEntry) {
  const candidates = [];
  const maxRow = direction === "down" ? size - word.length : size - 1;
  const maxCol = direction === "across" ? size - word.length : size - 1;

  for (let row = 0; row <= maxRow; row += 1) {
    for (let col = 0; col <= maxCol; col += 1) {
      const entry = { word, row, col, direction };
      if (!touchesExisting(entry) && distanceBetween(startEntry, entry) >= 8) {
        candidates.push(entry);
      }
    }
  }

  return randomItem(candidates) || randomStarterEntry(word, direction);
}

function writeWord(entry) {
  for (const cell of cellsFor(entry.word, entry.row, entry.col, entry.direction)) {
    board[cell.row][cell.col].letter = cell.letter;
    board[cell.row][cell.col].words.add(entry.word);
  }
  words.set(entry.word, entry);
}

function placeStarterWords() {
  const [start, end] = randomItem(starterPairs);
  const startDirection = Math.random() > 0.5 ? "across" : "down";
  const endDirection = startDirection === "across" ? "down" : "across";
  const startEntry = randomStarterEntry(start, startDirection);
  let endEntry = randomStarterEntry(end, endDirection);

  startEntry.anchor = "start";
  writeWord(startEntry);

  endEntry = distantStarterEntry(end, endDirection, startEntry);

  endEntry.anchor = "end";
  writeWord(endEntry);
  anchors = { start, end };
  startWordEl.textContent = start;
  endWordEl.textContent = end;
}

function connectedWords() {
  const graph = new Map();
  for (const word of words.keys()) graph.set(word, new Set());

  for (const row of board) {
    for (const cell of row) {
      const occupants = [...cell.words];
      for (const word of occupants) {
        for (const other of occupants) {
          if (word !== other) graph.get(word).add(other);
        }
      }
    }
  }

  const seen = new Set([anchors.start]);
  const stack = [anchors.start];
  while (stack.length) {
    const current = stack.pop();
    for (const next of graph.get(current) || []) {
      if (!seen.has(next)) {
        seen.add(next);
        stack.push(next);
      }
    }
  }
  return seen;
}

function setStatus(message, type = "") {
  statusEl.textContent = message;
  statusEl.className = `status ${type}`.trim();
}

function render() {
  const connected = connectedWords();
  boardEl.innerHTML = "";

  for (let row = 0; row < size; row += 1) {
    for (let col = 0; col < size; col += 1) {
      const data = board[row][col];
      const cell = document.createElement("button");
      cell.type = "button";
      cell.className = "cell";
      cell.textContent = data.letter;
      cell.setAttribute("aria-label", `Row ${row + 1}, column ${col + 1}${data.letter ? `, ${data.letter}` : ""}`);
      cell.dataset.row = row;
      cell.dataset.col = col;

      if (data.letter) cell.classList.add("filled");
      if ([...data.words].some((word) => words.get(word)?.anchor)) cell.classList.add("anchor");
      if ([...data.words].some((word) => connected.has(word))) cell.classList.add("connected");
      if (selectedCell.row === row && selectedCell.col === col) cell.classList.add("selected");

      boardEl.append(cell);
    }
  }

  usedWordsEl.innerHTML = "";
  for (const word of words.keys()) {
    const item = document.createElement("li");
    item.textContent = word;
    usedWordsEl.append(item);
  }
}

function validatePlacement(word, row, col, direction) {
  if (!/^[A-Z]{2,12}$/.test(word)) return "Use letters only, between 2 and 12 characters.";
  if (!Number.isInteger(row) || !Number.isInteger(col)) return "Choose a row and column from 1 to 15.";
  if (words.has(word)) return `${word} has already been used.`;

  const cells = cellsFor(word, row, col, direction);
  if (!fits(cells)) return "That word does not fit on the board.";

  let intersects = false;
  for (const cell of cells) {
    const boardCell = board[cell.row][cell.col];
    if (boardCell.letter && boardCell.letter !== cell.letter) {
      return `The letter at row ${cell.row + 1}, column ${cell.col + 1} does not match.`;
    }
    if (boardCell.letter === cell.letter) intersects = true;
  }

  if (!intersects) return "A new word must cross at least one existing letter.";
  return "";
}

function placePlayerWord(event) {
  event.preventDefault();

  if (gameWon) {
    setStatus(`You already connected ${anchors.start} to ${anchors.end}. Start a new game to play again.`, "win");
    return;
  }

  const word = wordInput.value.trim().toUpperCase();
  const row = Number(rowInput.value) - 1;
  const col = Number(colInput.value) - 1;
  const direction = new FormData(form).get("direction");
  const error = validatePlacement(word, row, col, direction);

  if (error) {
    setStatus(error, "error");
    return;
  }

  writeWord({ word, row, col, direction });
  wordInput.value = "";
  selectedCell = { row, col };

  const connected = connectedWords();
  if (connected.has(anchors.end)) {
    gameWon = true;
    setStatus(`Connected. ${anchors.start} now links to ${anchors.end}.`, "win");
  } else {
    setStatus(`${word} placed. Keep building toward ${anchors.end}.`);
  }
  render();
}

function startNewGame() {
  board = emptyBoard();
  words = new Map();
  selectedCell = { row: 0, col: 0 };
  gameWon = false;
  placeStarterWords();
  setStatus(`Connect ${anchors.start} to ${anchors.end} by crossing words.`);
  render();
}

boardEl.addEventListener("click", (event) => {
  const cell = event.target.closest(".cell");
  if (!cell) return;
  selectedCell = { row: Number(cell.dataset.row), col: Number(cell.dataset.col) };
  rowInput.value = selectedCell.row + 1;
  colInput.value = selectedCell.col + 1;
  render();
});

form.addEventListener("submit", placePlayerWord);
newGameButton.addEventListener("click", startNewGame);
startNewGame();
