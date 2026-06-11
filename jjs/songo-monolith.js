/**
 * ============================================================================
 * SONGO - ARCHITECTURE MONOLITHE (Tout-en-un)
 * Ce fichier regroupe l'ensemble des modules du jeu traditionnel camerounais.
 * ============================================================================
 */

// ============================================================================
// 1. MODULE : BOARD (Gestion du plateau)
// ============================================================================
class Board {
    constructor() {
        this.cells = new Array(14).fill(5);
    }

    reset() {
        this.cells.fill(5);
    }

    getSeeds(index) {
        return this.cells[index];
    }

    setSeeds(index, count) {
        this.cells[index] = count;
    }

    addSeeds(index, count) {
        this.cells[index] += count;
    }

    clearCell(index) {
        const count = this.cells[index];
        this.cells[index] = 0;
        return count;
    }

    getCamp(index) {
        return index < 7 ? 0 : 1; // 0 = NORD, 1 = SUD
    }

    getTraditionalLabel(index) {
        // Numérotation dans l'historique conforme au visuel du tablier
        if (index < 7) {
            return `Nord - Case ${index + 1}`;
        } else {
            return `Sud - Case ${14 - index}`;
        }
    }

    getTotalSeeds() {
        return this.cells.reduce((acc, curr) => acc + curr, 0);
    }

    isCampEmpty(camp) {
        const start = camp === 0 ? 0 : 7;
        const end = start + 7;
        return this.cells.slice(start, end).every(seeds => seeds === 0);
    }
}

// ============================================================================
// 2. MODULE : RULES (Validation des règles et fins de partie)
// ============================================================================
class Rules {
    static checkInterdiction1(board, startIndex, seedCount) {
        if (startIndex !== 0 && startIndex !== 7) return { isForbidden: false };

        const camp = board.getCamp(startIndex);
        let seedsToOpponent = seedCount - 6; 

        if (seedsToOpponent === 1 || seedsToOpponent === 2) {
            return { isForbidden: true, seedsToOpponent };
        }
        return { isForbidden: false };
    }

    static checkGameOver(board, scores, solidarityPossible) {
        if (!solidarityPossible) {
            return { over: true, reason: "Famine ! La solidarité est impossible." };
        }
        if (board.getTotalSeeds() < 10) {
            return { over: true, reason: "Moins de 10 graines restantes sur le plateau." };
        }
        if (scores[0] >= 40) return { over: true, reason: "Le Joueur 0 (NORD) a atteint 40 graines !" };
        if (scores[1] >= 40) return { over: true, reason: "Le Joueur 1 (SUD) a atteint 40 graines !" };

        return { over: false };
    }
}

// ============================================================================
// 3. MODULE : SOLIDARITY (Gestion de la famine adverse)
// ============================================================================
class Solidarity {
    static getValidMoves(board, camp) {
        const startIdx = camp === 0 ? 0 : 7;
        const endIdx = startIdx + 7;
        const opponentCamp = camp === 0 ? 1 : 0;

        const allPossibleMoves = [];
        for (let i = startIdx; i < endIdx; i++) {
            if (board.getSeeds(i) > 0) {
                allPossibleMoves.push(i);
            }
        }

        if (!board.isCampEmpty(opponentCamp)) {
            return allPossibleMoves;
        }

        const nourishingMoves = allPossibleMoves.filter(index => {
            const seeds = board.getSeeds(index);
            const distanceToOpponent = (endIdx - index); 
            return seeds >= distanceToOpponent;
        });

        return nourishingMoves.length > 0 ? nourishingMoves : allPossibleMoves; 
    }
}

// ============================================================================
// 4. MODULE : MOVES (Calcul du chemin de distribution)
// ============================================================================
class Moves {
    static getDistributionPath(board, startIndex, seedCount) {
        const path = [];
        let currentSeeds = seedCount;
        let currentIndex = startIndex;

        if (seedCount > 13) {
            const ownCamp = board.getCamp(startIndex);
            const oppStart = ownCamp === 0 ? 7 : 0;

            let steps = 14;
            while (steps > 0) {
                currentIndex = (currentIndex + 1) % 14;
                if (currentIndex !== startIndex) {
                    path.push(currentIndex);
                } else {
                    steps++;
                }
                steps--;
            }
            currentSeeds -= 13;

            let oppIndex = oppStart;
            while (currentSeeds > 0) {
                path.push(oppIndex);
                oppIndex++;
                if (oppIndex > oppStart + 6) {
                    oppIndex = oppStart;
                }
                currentSeeds--;
            }
        } else {
            while (currentSeeds > 0) {
                currentIndex = (currentIndex + 1) % 14;
                path.push(currentIndex);
                currentSeeds--;
            }
        }

        return path;
    }
}

// ============================================================================
// 5. MODULE : CAPTURE (Calcul et validation des prises)
// ============================================================================
class Capture {
    static processCapture(board, path, playerCamp, startIndex, originalSeedCount) {
        if (path.length === 0) return 0;

        const lastIndex = path[path.length - 1];
        const targetCamp = board.getCamp(lastIndex);

        if (targetCamp === playerCamp) return 0;

        const oppStart = targetCamp === 0 ? 0 : 7;
        const oppEnd = oppStart + 6;
        const case1AdverseIndex = targetCamp === 0 ? 6 : 13;

        if (originalSeedCount >= 14 && lastIndex === case1AdverseIndex) {
            board.setSeeds(case1AdverseIndex, board.getSeeds(case1AdverseIndex) - 1);
            return 1;
        }

        if (lastIndex === case1AdverseIndex) {
            return 0;
        }

        let currentCheckIndex = lastIndex;
        const capturedIndices = [];

        for (let i = path.length - 1; i >= 0; i--) {
            let idx = path[i];
            if (board.getCamp(idx) !== targetCamp) break;

            let seeds = board.getSeeds(idx);
            if (seeds === 2 || seeds === 3 || seeds === 4) {
                if (idx === case1AdverseIndex && capturedIndices.length === 0) {
                    break; 
                }
                if (!capturedIndices.includes(idx)) {
                    capturedIndices.push(idx);
                }
            } else {
                break; 
            }
        }

        if (capturedIndices.length === 0) return 0;

        let activeOpponentCells = 0;
        for (let i = oppStart; i <= oppEnd; i++) {
            if (board.getSeeds(i) > 0) activeOpponentCells++;
        }

        if (capturedIndices.length === activeOpponentCells) {
            return 0; 
        }

        let totalCaptured = 0;
        capturedIndices.forEach(idx => {
            totalCaptured += board.clearCell(idx);
        });

        return totalCaptured;
    }
}

// ============================================================================
// 6. MODULE : UI (Gestion de l'interface graphique)
// ============================================================================
class UI {
    constructor(onCellClick) {
        this.onCellClick = onCellClick;
        this.boardNord = document.getElementById('row-nord');
        this.boardSud = document.getElementById('row-sud');
        this.statusText = document.getElementById('game-status');
        this.score0 = document.querySelector('#score-player-0 .score-val');
        this.score1 = document.querySelector('#score-player-1 .score-val');
        this.panel0 = document.getElementById('score-player-0');
        this.panel1 = document.getElementById('score-player-1');
        this.logList = document.getElementById('log-list');
    }

    initBoard(board) {
        this.boardNord.innerHTML = '';
        this.boardSud.innerHTML = '';

        for (let i = 0; i <= 6; i++) {
            this.boardNord.appendChild(this.createPitDOM(i, board.getSeeds(i)));
        }

        for (let i = 7; i <= 13; i++) {
            this.boardSud.appendChild(this.createPitDOM(i, board.getSeeds(i)));
        }
    }

    createPitDOM(index, seedCount) {
        const pit = document.createElement('div');
        pit.classList.add('pit');
        pit.dataset.index = index;

        const label = document.createElement('span');
        label.classList.add('pit-label');
        
        // Attribution des étiquettes calquée sur le tablier traditionnel physique
        if (index < 7) {
            // Rangée Nord (index de 0 à 6) -> Affiche de 1 à 7 de gauche à droite
            label.textContent = `${index + 1}`;
        } else {
            // Rangée Sud (index de 7 à 13) -> Affiche de 7 à 1 de gauche à droite
            label.textContent = `${14 - index}`;
        }

        const countSpan = document.createElement('span');
        countSpan.classList.add('seed-count');
        countSpan.textContent = seedCount;

        const seedsContainer = document.createElement('div');
        seedsContainer.classList.add('seeds-container');
        this.renderPhysicalSeeds(seedsContainer, seedCount);

        pit.appendChild(label);
        pit.appendChild(countSpan);
        pit.appendChild(seedsContainer);

        pit.addEventListener('click', () => {
            if (!pit.classList.contains('disabled')) {
                this.onCellClick(parseInt(index));
            }
        });

        return pit;
    }

    renderPhysicalSeeds(container, count) {
        container.innerHTML = '';
        const renderCount = Math.min(count, 18);
        for (let i = 0; i < renderCount; i++) {
            const seed = document.createElement('div');
            seed.classList.add('seed');
            seed.style.transform = `translate(${Math.random() * 12 - 6}px, ${Math.random() * 12 - 6}px)`;
            container.appendChild(seed);
        }
    }

    updateBoard(board, validMoves = []) {
        const pits = document.querySelectorAll('.pit');
        pits.forEach(pit => {
            const idx = parseInt(pit.dataset.index);
            const count = board.getSeeds(idx);
            
            pit.querySelector('.seed-count').textContent = count;
            this.renderPhysicalSeeds(pit.querySelector('.seeds-container'), count);

            if (validMoves.includes(idx)) {
                pit.classList.remove('disabled');
            } else {
                pit.classList.add('disabled');
            }
        });
    }

    animateDistribution(path, stepDuration = 250) {
        return new Promise((resolve) => {
            let step = 0;
            if (path.length === 0) return resolve();

            const interval = setInterval(() => {
                const currentIdx = path[step];
                const pitDOM = document.querySelector(`.pit[data-index="${currentIdx}"]`);
                
                if (pitDOM) {
                    pitDOM.classList.add('distributing');
                    setTimeout(() => pitDOM.classList.remove('distributing'), stepDuration - 50);
                    
                    const countSpan = pitDOM.querySelector('.seed-count');
                    countSpan.textContent = parseInt(countSpan.textContent) + 1;
                }

                step++;
                if (step >= path.length) {
                    clearInterval(interval);
                    setTimeout(resolve, 150);
                }
            }, stepDuration);
        });
    }

    updateScores(scores, activePlayer) {
        this.score0.textContent = scores[0];
        this.score1.textContent = scores[1];

        if (activePlayer === 0) {
            this.panel0.classList.add('active');
            this.panel1.classList.remove('active');
        } else {
            this.panel1.classList.add('active');
            this.panel0.classList.remove('active');
        }
    }

    setStatus(text) {
        this.statusText.textContent = text;
    }

    logMove(message) {
        const li = document.createElement('li');
        li.textContent = `[${new Date().toLocaleTimeString()}] ${message}`;
        this.logList.insertBefore(li, this.logList.firstChild);
    }

    clearLogs() {
        this.logList.innerHTML = '';
    }
}

// ============================================================================
// 7. MODULE : GAME (Moteur principal)
// ============================================================================
class Game {
    constructor() {
        this.board = new Board();
        this.ui = new UI(this.handleCellClick.bind(this));
        this.scores = { 0: 0, 1: 0 };
        this.activePlayer = null; 
        this.isAnimating = false;
    }

    start() {
        this.board.reset();
        this.scores[0] = 0;
        this.scores[1] = 0;
        this.isAnimating = false;
        this.ui.clearLogs();
        
        this.activePlayer = Math.random() < 0.5 ? 0 : 1;
        
        this.ui.initBoard(this.board);
        this.ui.logMove(`Début du Songo. Premier joueur : Joueur ${this.activePlayer}`);
        this.nextTurn();
    }

    nextTurn() {
        const validMoves = Solidarity.getValidMoves(this.board, this.activePlayer);
        const solidarityPossible = validMoves.length > 0;
        const gameOverState = Rules.checkGameOver(this.board, this.scores, solidarityPossible);

        if (gameOverState.over) {
            this.endGame(gameOverState.reason);
            return;
        }

        this.ui.updateScores(this.scores, this.activePlayer);
        this.ui.updateBoard(this.board, validMoves);
        this.ui.setStatus(`Au tour du Joueur ${this.activePlayer} (${this.activePlayer === 0 ? 'NORD' : 'SUD'})`);
    }

    async handleCellClick(index) {
        if (this.isAnimating) return;
        this.isAnimating = true;

        const seedCount = this.board.getSeeds(index);
        this.ui.logMove(`Joueur ${this.activePlayer} joue la case ${this.board.getTraditionalLabel(index)} (${seedCount} graines)`);

        this.board.clearCell(index);
        this.ui.updateBoard(this.board, []); 

        const checkI1 = Rules.checkInterdiction1(this.board, index, seedCount);
        if (checkI1.isForbidden) {
            this.ui.logMove(`⚠️ Interdiction N°1 : Les ${checkI1.seedsToOpponent} graines distribuées chez l'adversaire lui reviennent d'office !`);
            const oppCamp = this.activePlayer === 0 ? 1 : 0;
            this.scores[oppCamp] += checkI1.seedsToOpponent;
            
            const path = Moves.getDistributionPath(this.board, index, seedCount);
            await this.ui.animateDistribution(path, 180);
            
            path.forEach(idx => this.board.addSeeds(idx, 1));
            const oppStart = oppCamp === 0 ? 0 : 7;
            for(let steps = 0; steps < checkI1.seedsToOpponent; steps++) {
                 this.board.setSeeds(oppStart + steps, this.board.getSeeds(oppStart + steps) - 1);
            }
        } else {
            const path = Moves.getDistributionPath(this.board, index, seedCount);
            await this.ui.animateDistribution(path, 200);
            path.forEach(idx => this.board.addSeeds(idx, 1));

            const captured = Capture.processCapture(this.board, path, this.activePlayer, index, seedCount);
            if (captured > 0) {
                this.scores[this.activePlayer] += captured;
                this.ui.logMove(`🎉 Joueur ${this.activePlayer} capture ${captured} graines !`);
            }
        }

        this.activePlayer = this.activePlayer === 0 ? 1 : 0;
        this.isAnimating = false;
        this.nextTurn();
    }

    endGame(reason) {
        this.ui.updateBoard(this.board, []); 
        this.ui.setStatus(`Partie Terminée ! ${reason}`);
        this.ui.logMove(`Fin du match : ${reason}`);

        let winnerMessage = "";
        if (this.scores[0] === this.scores[1]) {
            winnerMessage = "Match nul !";
        } else {
            const winner = this.scores[0] > this.scores[1] ? "Joueur 0 (NORD)" : "Joueur 1 (SUD)";
            winnerMessage = `🏆 Victoire du ${winner} avec ${Math.max(this.scores[0], this.scores[1])} graines !`;
        }
        
        this.ui.setStatus(winnerMessage);
        this.ui.logMove(winnerMessage);
    }
}

// ============================================================================
// 8. INITIALISATION (Point d'entrée de l'application)
// ============================================================================
document.addEventListener('DOMContentLoaded', () => {
    const game = new Game();
    game.start();

    document.getElementById('btn-restart').addEventListener('click', () => {
        if (confirm("Voulez-vous lancer une nouvelle partie de Songo ?")) {
            game.start();
        }
    });
});