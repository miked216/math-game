
// --- QuestionGenerator.js ---
class QuestionGenerator {
    constructor() {
        // No setup needed yet
    }

    generate(settings) {
        // settings: { operations: [], tables: [], inputMode: '' }
        const op = this.getRandomOperation(settings.operations);
        let question;

        switch (op) {
            case 'add':
                question = this.generateAddition();
                break;
            case 'sub':
                question = this.generateSubtraction();
                break;
            case 'mul':
                question = this.generateMultiplication(settings.tables);
                break;
            case 'div':
                question = this.generateDivision(settings.tables);
                break;
            case 'bonds10':
                question = this.generateNumberBond(10);
                break;
            case 'bonds20':
                question = this.generateNumberBond(20);
                break;
            default:
                // Fallback
                question = this.generateAddition();
        }

        return {
            ...question,
            id: Date.now(),
            options: this.generateOptions(question.answer, op)
        };
    }

    getRandomOperation(ops) {
        if (!ops || ops.length === 0) return 'add';
        return ops[Math.floor(Math.random() * ops.length)];
    }

    randomInt(min, max) {
        return Math.floor(Math.random() * (max - min + 1)) + min;
    }

    generateAddition() {
        const a = this.randomInt(1, 9);
        const b = this.randomInt(1, 9);
        return {
            text: `${a} + ${b} = ?`,
            answer: a + b,
            type: 'add',
            operands: [a, b]
        };
    }

    generateSubtraction() {
        const a = this.randomInt(1, 18);
        const b = this.randomInt(1, a); // Result always >= 0
        return {
            text: `${a} - ${b} = ?`,
            answer: a - b,
            type: 'sub',
            operands: [a, b]
        };
    }

    generateMultiplication(tables) {
        // tables is array of ints e.g. [2, 5, 10]
        // If empty, default to 1-12
        const availableTables = (tables && tables.length > 0) ? tables : [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12];
        const table = availableTables[Math.floor(Math.random() * availableTables.length)];
        const multiplier = this.randomInt(1, 12);

        return {
            text: `${table} × ${multiplier} = ?`,
            answer: table * multiplier,
            type: 'mul',
            operands: [table, multiplier]
        };
    }

    generateDivision(tables) {
        // Inverse of multiplication
        const availableTables = (tables && tables.length > 0) ? tables : [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12];
        const divisor = availableTables[Math.floor(Math.random() * availableTables.length)];
        const quotient = this.randomInt(1, 12);
        const dividend = divisor * quotient;

        return {
            text: `${dividend} ÷ ${divisor} = ?`,
            answer: quotient,
            type: 'div',
            operands: [dividend, divisor]
        };
    }

    generateNumberBond(target) {
        const a = this.randomInt(0, target);
        const answer = target - a;
        return {
            text: `${a} + ? = ${target}`,
            answer: answer,
            type: `bonds${target}`,
            operands: [a, answer]
        };
    }

    generateOptions(correctAnswer, type) {
        const options = new Set([correctAnswer]);

        // Smart distractors based on type
        while (options.size < 4) {
            let fake;
            if (type === 'mul' || type === 'div') {
                // Generate clear multiples or close numbers
                const offset = this.randomInt(-5, 5);
                fake = correctAnswer + offset;
                if (fake <= 0) fake = correctAnswer + this.randomInt(1, 10);
            } else if (type.startsWith('bonds')) {
                // Bonds to 10 or 20
                const target = type === 'bonds10' ? 10 : 20;
                fake = this.randomInt(0, target);
            } else {
                // Random close numbers for add/sub
                const offset = this.randomInt(-4, 4);
                fake = correctAnswer + offset;
                if (fake < 0) fake = 0;
            }

            if (fake !== correctAnswer) {
                options.add(fake);
            }
        }

        // Shuffle
        return Array.from(options).sort(() => Math.random() - 0.5);
    }
}

// --- InputHandler.js ---
class InputHandler {
    constructor(gameContext) {
        this.game = gameContext;
        this.recognition = null;
        this.isListening = false;

        this.initSpeech();
    }

    initSpeech() {
        if ('webkitSpeechRecognition' in window || 'SpeechRecognition' in window) {
            const SpeechRecognition = window.SpeechRecognition || window.webkitSpeechRecognition;
            this.recognition = new SpeechRecognition();
            this.recognition.continuous = false;
            this.recognition.lang = 'en-US';
            this.recognition.interimResults = false;
            this.recognition.maxAlternatives = 1;

            this.recognition.onresult = (event) => {
                const transcript = event.results[0][0].transcript;
                console.log('Speech result:', transcript);
                // Simple parsing: find the first number
                const number = transcript.match(/\d+/);
                if (number) {
                    this.game.checkAnswer(number[0]);
                } else {
                    // Maybe show "Didn't catch that"
                }
                this.isListening = false;
                this.updateSpeechStatus('Processing...');
            };

            this.recognition.onerror = (event) => {
                console.error('Speech error', event.error);
                this.isListening = false;
                this.updateSpeechStatus('Error/Retry');
            };

            this.recognition.onend = () => {
                this.isListening = false;
                this.updateSpeechStatus('Mic Off');
            };
        }
    }

    startListening() {
        if (this.recognition && !this.isListening) {
            try {
                this.recognition.start();
                this.isListening = true;
                this.updateSpeechStatus('Listening...');
            } catch (e) {
                console.error(e);
            }
        }
    }

    stopListening() {
        if (this.recognition && this.isListening) {
            this.recognition.stop();
            this.isListening = false;
            this.updateSpeechStatus('Mic Off');
        }
    }

    updateSpeechStatus(status) {
        const badge = document.getElementById('mic-status');
        if (badge) badge.textContent = status;
    }
}

// --- UIManager.js ---
class UIManager {
    constructor() {
        this.app = document.getElementById('app');
        this.screens = {
            landing: document.getElementById('landing-screen'),
            game: document.getElementById('game-screen'),
            summary: document.getElementById('summary-screen')
        };

        // Settings State (UI only)
        this.selectedOps = new Set(['add']); // Default
        this.selectedTables = new Set([2, 5, 10]); // Default
        this.selectedInput = 'choice';

        this.renderSettings();
    }

    renderSettings() {
        const ops = [
            { id: 'add', label: 'Addition (+)' },
            { id: 'sub', label: 'Subtraction (-)' },
            { id: 'mul', label: 'Multiplication (×)' },
            { id: 'div', label: 'Division (÷)' },
            { id: 'bonds10', label: 'Bonds to 10' },
            { id: 'bonds20', label: 'Bonds to 20' }
        ];
        this.renderToggleGroup('operation-options', ops, this.selectedOps, true, () => this.updateTablesVisibility());

        // Tables
        const tables = Array.from({ length: 12 }, (_, i) => ({ id: i + 1, label: `${i + 1}x` }));
        this.renderToggleGroup('tables-options', tables, this.selectedTables, true);

        this.updateTablesVisibility();

        // Input
        const inputs = [
            { id: 'choice', label: 'Multiple Choice' },
            { id: 'text', label: 'Type Answer' }
        ];

        // Check for Speech Support
        if ('webkitSpeechRecognition' in window || 'SpeechRecognition' in window) {
            inputs.push({ id: 'voice', label: 'Speak Answer' });
        }

        const inputContainer = document.getElementById('input-options');
        inputContainer.innerHTML = '';
        inputs.forEach(opt => {
            const btn = document.createElement('button');
            const isSelected = this.selectedInput === opt.id;
            btn.className = `toggle-btn ${isSelected ? 'selected' : ''}`;
            btn.textContent = opt.label;
            btn.onclick = () => {
                this.selectedInput = opt.id;
                this.renderSettings();
            };
            inputContainer.appendChild(btn);
        });
    }

    renderToggleGroup(containerId, options, selectionSet, allowMulti, onToggle) {
        const container = document.getElementById(containerId);
        container.innerHTML = '';

        options.forEach(opt => {
            const btn = document.createElement('button');
            const isSelected = selectionSet.has(opt.id);
            btn.className = `toggle-btn ${isSelected ? 'selected' : ''}`;
            btn.textContent = opt.label;

            btn.onclick = () => {
                if (selectionSet.has(opt.id)) {
                    selectionSet.delete(opt.id);
                    btn.classList.remove('selected');
                } else {
                    selectionSet.add(opt.id);
                    btn.classList.add('selected');
                }
                if (onToggle) onToggle();
            };
            container.appendChild(btn);
        });
    }

    updateTablesVisibility() {
        const section = document.getElementById('tables-section');
        if (this.selectedOps.has('mul') || this.selectedOps.has('div')) {
            section.classList.remove('hidden');
        } else {
            section.classList.add('hidden');
        }
    }

    bindStartGame(handler) {
        document.getElementById('start-btn').onclick = () => {
            handler({
                user: document.getElementById('user-select').value,
                operations: Array.from(this.selectedOps),
                tables: Array.from(this.selectedTables),
                inputMode: this.selectedInput
            });
        };
    }

    bindInput(handler) {
        this.inputHandler = handler;
    }

    bindRestart(handler) {
        document.getElementById('restart-btn').onclick = handler;
    }

    bindEndGame(handler) {
        document.getElementById('end-game-btn').onclick = handler;
    }

    bindEditGame(handler) {
        document.getElementById('edit-btn').onclick = handler;
    }

    updateStartBtnLabel(text) {
        document.getElementById('start-btn').textContent = text;
    }

    showLandingScreen() {
        this.screens.game.classList.add('hidden');
        this.screens.summary.classList.add('hidden');
        this.screens.landing.classList.remove('hidden');
    }

    showGameScreen() {
        this.screens.landing.classList.add('hidden');
        this.screens.summary.classList.add('hidden');
        this.screens.game.classList.remove('hidden');
    }

    displayQuestion(question, inputMode) {
        document.getElementById('question-area').textContent = question.text;

        const inputArea = document.getElementById('input-area');
        inputArea.innerHTML = '';

        if (inputMode === 'choice') {
            const container = document.createElement('div');
            container.className = 'mc-options';
            question.options.forEach(opt => {
                const btn = document.createElement('button');
                btn.className = 'mc-btn';
                btn.textContent = opt;
                btn.onclick = () => this.inputHandler(opt);
                container.appendChild(btn);
            });
            inputArea.appendChild(container);
        } else if (inputMode === 'text') {
            const input = document.createElement('input');
            input.type = 'number';
            input.id = 'text-answer';
            input.placeholder = '?';
            input.onkeydown = (e) => {
                if (e.key === 'Enter') {
                    this.inputHandler(input.value);
                    input.value = '';
                }
            };
            inputArea.appendChild(input);
            setTimeout(() => input.focus(), 100);
        } else if (inputMode === 'voice') {
            const container = document.createElement('div');
            container.style.textAlign = 'center';

            const badge = document.createElement('div');
            badge.id = 'mic-status';
            badge.textContent = 'Preparing Mic...';
            badge.style.fontSize = '1.5rem';
            badge.style.color = 'var(--primary-color)';
            badge.style.fontWeight = 'bold';
            badge.style.marginTop = '20px';

            container.appendChild(badge);
            inputArea.appendChild(container); // Just append wrapper
        }

        const fb = document.getElementById('feedback-area');
        fb.classList.add('hidden');
        fb.textContent = '';
        fb.className = 'hidden';
    }

    showFeedback(isCorrect, message, customClass) {
        const fb = document.getElementById('feedback-area');
        fb.classList.remove('hidden');
        fb.textContent = message;

        // Remove old classes
        fb.classList.remove('feedback-correct', 'feedback-wrong', 'feedback-slow');

        if (customClass) {
            fb.classList.add(customClass);
        } else {
            fb.classList.add(isCorrect ? 'feedback-correct' : 'feedback-wrong');
        }
    }

    updatePlayerName(name) {
        // Create or update player name display
        let el = document.getElementById('player-display');
        if (!el) {
            const header = document.querySelector('.game-header');
            el = document.createElement('div');
            el.id = 'player-display';
            el.className = 'stat-box';
            // Insert after buttons
            const btnGroup = header.querySelector('div:first-child');
            header.insertBefore(el, btnGroup.nextSibling);
        }
        el.textContent = name;
    }

    updateStats(stats) {
        document.getElementById('q-count').textContent = stats.totalQuestions;
        document.getElementById('score').textContent = stats.correctFirstTime;
    }

    updatePlayerName(name) {
        // Create or update player name display
        let el = document.getElementById('player-display');
        if (!el) {
            const header = document.querySelector('.game-header');
            el = document.createElement('div');
            el.id = 'player-display';
            el.className = 'stat-box';
            // Insert after buttons
            const btnGroup = header.querySelector('div:first-child');
            header.insertBefore(el, btnGroup.nextSibling);
        }
        el.textContent = name;
    }
}

// --- Game.js ---
class Game {
    constructor(uiManager) {
        this.ui = uiManager;
        this.qGen = new QuestionGenerator();
        this.inputHandler = new InputHandler(this);

        this.settings = {
            operations: [],
            tables: [],
            inputMode: 'choice'
        };

        this.stats = {
            totalQuestions: 0,
            correctFirstTime: 0,
            currentStreak: 0
        };

        this.gameState = {
            currentQuestion: null,
            isFirstAttempt: true,
            startTime: 0,
            active: false
        };

        this.init();
    }

    init() {
        this.ui.bindStartGame((settings) => this.startGame(settings));
        this.ui.bindInput((answer) => this.checkAnswer(answer));
        this.ui.bindRestart(() => this.resetGame());
        this.ui.bindEndGame(() => this.resetGame());
        this.ui.bindEditGame(() => this.editGame());
    }

    startGame(settings) {
        console.log("Starting game with settings:", settings);
        if (settings.operations.length === 0) {
            alert("Please select at least one operation!");
            return;
        }

        this.settings = settings;

        if (!this.gameState.active) {
            this.stats = {
                totalQuestions: 0,
                correctFirstTime: 0,
                currentStreak: 0
            };
            this.gameState.active = true;
        }

        this.ui.showGameScreen();
        this.ui.updateStats(this.stats);
        this.ui.updateStats(this.stats);
        this.nextQuestion();
    }

    editGame() {
        this.ui.updateStartBtnLabel("Resume Game");
        this.ui.showLandingScreen();
    }

    nextQuestion() {
        const q = this.qGen.generate(this.settings);
        this.gameState.currentQuestion = q;
        this.gameState.isFirstAttempt = true;
        this.gameState.startTime = Date.now();

        this.ui.displayQuestion(q, this.settings.inputMode);

        if (this.settings.inputMode === 'voice') {
            this.inputHandler.startListening();
        }

        this.stats.totalQuestions++;
        this.ui.updateStats(this.stats);
    }

    checkAnswer(userAnswer) {
        if (!this.gameState.active) return;

        const correct = this.gameState.currentQuestion.answer;
        // Parse int to handle string inputs
        const isCorrect = parseInt(userAnswer) === correct;

        if (isCorrect) {
            const timeTaken = ((Date.now() - this.gameState.startTime) / 1000);
            if (this.gameState.isFirstAttempt) {
                this.stats.correctFirstTime++;
            }

            let message = `Correct! (${timeTaken.toFixed(1)}s)`;
            let feedbackClass = 'feedback-correct';

            if (timeTaken >= 4) {
                feedbackClass = 'feedback-slow';
            }

            this.ui.showFeedback(true, message, feedbackClass);

            // Log result
            this.sendResult(correct, timeTaken);

            setTimeout(() => this.nextQuestion(), 1500);
        } else {
            this.gameState.isFirstAttempt = false;
            this.ui.showFeedback(false, "Try Again!");
        }
    }

    sendResult(answer, timeTaken) {
        // Map internal op to schema op
        const opMap = {
            'add': '+',
            'sub': '-',
            'mul': 'x',
            'div': '/',
            'bonds10': '+',
            'bonds20': '+'
        };

        const q = this.gameState.currentQuestion;
        const opSymbol = opMap[q.type] || '+';

        const payload = {
            token: "MathsToken",
            user: this.settings.user || "Unknown",
            digit1: q.operands[0],
            digit2: q.operands[1],
            operation: opSymbol,
            correct: this.gameState.isFirstAttempt,
            time: (timeTaken * 1000) // Send in ms as requested
        };

        console.log("Sending result:", payload);

        fetch("https://script.google.com/macros/s/AKfycbyWLdApeUL6Nxa_mB9FzmGeatWgQwfWl0-rIzAaJAuJwE_8O5ho6kOk6p42c6lsSPQDoA/exec", {
            method: "POST",
            redirect: "follow",
            mode: "no-cors",
            headers: {
                "Content-Type": "text/plain"
            },
            body: JSON.stringify(payload)
        }).catch(err => console.error("Logging failed:", err));
    }

    resetGame() {
        this.gameState.active = false;
        if (this.inputHandler.isListening) {
            this.inputHandler.stopListening();
        }
        this.ui.updateStartBtnLabel("Start Game!");
        this.ui.showLandingScreen();
    }
}

// --- Main ---
document.addEventListener('DOMContentLoaded', () => {
    const ui = new UIManager();
    const game = new Game(ui);
    console.log('Math Game Initialized');
});
