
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
        this.onSpeechResult = null;
        this.onSpeechStatus = null;

        this.initSpeech();
    }

    initSpeech() {
        if ('webkitSpeechRecognition' in window || 'SpeechRecognition' in window) {
            const SpeechRecognition = window.SpeechRecognition || window.webkitSpeechRecognition;
            this.recognition = new SpeechRecognition();
            this.recognition.continuous = true;
            this.recognition.lang = 'en-US';
            this.recognition.interimResults = true;
            this.recognition.maxAlternatives = 1;

            this.recognition.onresult = (event) => {
                let interimTranscript = '';
                let finalTranscript = '';

                for (let i = event.resultIndex; i < event.results.length; ++i) {
                    if (event.results[i].isFinal) {
                        finalTranscript += event.results[i][0].transcript;
                    } else {
                        interimTranscript += event.results[i][0].transcript;
                    }
                }

                const transcript = finalTranscript || interimTranscript;
                console.log('Speech result:', transcript);

                let number = transcript.match(/\d+/);
                let parsedNum = number ? number[0] : null;

                if (!parsedNum) {
                    const wordToNum = {
                        'zero': 0, 'one': 1, 'two': 2, 'three': 3, 'four': 4,
                        'five': 5, 'six': 6, 'seven': 7, 'eight': 8, 'nine': 9,
                        'ten': 10, 'eleven': 11, 'twelve': 12, 'thirteen': 13,
                        'fourteen': 14, 'fifteen': 15, 'sixteen': 16, 'seventeen': 17,
                        'eighteen': 18, 'nineteen': 19, 'twenty': 20
                    };
                    const words = transcript.toLowerCase().replace(/[^a-z\s]/g, '').split(/\s+/);
                    for (const w of words) {
                        if (wordToNum[w] !== undefined) {
                            parsedNum = wordToNum[w].toString();
                            break;
                        }
                    }
                }

                if (this.onSpeechResult) {
                    this.onSpeechResult(transcript, parsedNum);
                }
            };

            this.recognition.onerror = (event) => {
                console.error('Speech error', event.error);
                this.isListening = false;
                if (this.onSpeechStatus) this.onSpeechStatus('Error');
            };

            this.recognition.onend = () => {
                this.isListening = false;
                if (this.onSpeechStatus) this.onSpeechStatus('Idle');
            };
        }
    }

    startListening() {
        if (this.recognition && !this.isListening) {
            try {
                this.recognition.start();
                this.isListening = true;
                if (this.onSpeechStatus) this.onSpeechStatus('Listening...');
            } catch (e) {
                console.error(e);
            }
        }
    }

    stopListening() {
        if (this.recognition && this.isListening) {
            this.recognition.stop();
        }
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

    bindVoice(handler) {
        this.voiceHandler = handler;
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

            const gamepadLabels = ['A', 'B', 'X', 'Y'];
            const gamepadClasses = ['btn-a', 'btn-b', 'btn-x', 'btn-y'];
            const layoutClasses = ['layout-a', 'layout-b', 'layout-x', 'layout-y'];

            question.options.forEach((opt, index) => {
                const btn = document.createElement('button');
                btn.className = `mc-btn ${layoutClasses[index] || ''}`;

                const labelStr = gamepadLabels[index] ? `<span class="gamepad-badge ${gamepadClasses[index]}">${gamepadLabels[index]}</span>` : '';
                btn.innerHTML = `${labelStr}<span class="mc-text">${opt}</span>`;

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
            container.className = 'voice-container';

            const transcriptDisplay = document.createElement('div');
            transcriptDisplay.id = 'voice-transcript';
            transcriptDisplay.textContent = 'Hold mic to speak...';
            transcriptDisplay.className = 'voice-transcript';

            const controls = document.createElement('div');
            controls.className = 'voice-controls';

            const micBtn = document.createElement('button');
            micBtn.id = 'mic-btn';
            micBtn.className = 'primary-btn mic-btn';
            micBtn.textContent = '🎤 Hold to Speak';

            const submitBtn = document.createElement('button');
            submitBtn.id = 'voice-submit-btn';
            submitBtn.className = 'primary-btn voice-submit-btn hidden';
            submitBtn.textContent = 'Submit';

            let detectedNumber = null;

            const startRecord = (e) => {
                if (e) e.preventDefault();
                this.voiceHandler.startListening();
            };

            const stopRecord = (e) => {
                if (e) e.preventDefault();
                this.voiceHandler.stopListening();
            };

            micBtn.addEventListener('mousedown', startRecord);
            micBtn.addEventListener('mouseup', stopRecord);
            micBtn.addEventListener('mouseleave', stopRecord);
            micBtn.addEventListener('touchstart', startRecord, { passive: false });
            micBtn.addEventListener('touchend', stopRecord, { passive: false });

            submitBtn.onclick = () => {
                if (detectedNumber !== null) {
                    submitBtn.disabled = true;
                    this.inputHandler(detectedNumber);
                }
            };

            this.voiceHandler.onSpeechResult = (transcript, num) => {
                let displayHtml = `Heard: "<strong>${transcript}</strong>"`;
                if (num !== null) {
                    detectedNumber = num;
                    displayHtml += `<br><span style="color:var(--secondary-color)">Detected: ${num}</span>`;
                    submitBtn.classList.remove('hidden');
                } else {
                    displayHtml += '<br><span style="color:var(--primary-color)">No number detected</span>';
                    submitBtn.classList.add('hidden');
                }
                transcriptDisplay.innerHTML = displayHtml;
            };

            this.voiceHandler.onSpeechStatus = (status) => {
                if (status === 'Listening...') {
                    micBtn.classList.add('recording');
                    micBtn.textContent = '🎤 Listening...';
                } else {
                    micBtn.classList.remove('recording');
                    micBtn.textContent = '🎤 Hold to Speak';
                }
            };

            controls.appendChild(micBtn);
            controls.appendChild(submitBtn);

            container.appendChild(transcriptDisplay);
            container.appendChild(controls);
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
        this.ui.bindVoice(this.inputHandler);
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

// --- GamepadController.js ---
class GamepadController {
    constructor(uiManager, game) {
        this.ui = uiManager;
        this.game = game;
        this.gamepads = {};
        this.buttonStates = {};
        this.lastNavTime = 0;

        window.addEventListener("gamepadconnected", (e) => {
            console.log("Gamepad connected:", e.gamepad.id);
        });

        this.loop = this.loop.bind(this);
        requestAnimationFrame(this.loop);
    }

    loop() {
        const gamepads = navigator.getGamepads ? navigator.getGamepads() : (navigator.webkitGetGamepads ? navigator.webkitGetGamepads() : []);
        let isConnected = false;
        for (let i = 0; i < gamepads.length; i++) {
            const gp = gamepads[i];
            if (gp) {
                this.updateGamepad(gp);
                isConnected = true;
            }
        }
        if (isConnected) {
            document.body.classList.add('gamepad-active');
        } else {
            document.body.classList.remove('gamepad-active');
        }
        requestAnimationFrame(this.loop);
    }

    updateGamepad(gp) {
        if (!this.buttonStates[gp.index]) {
            this.buttonStates[gp.index] = [];
        }

        const pressed = (b) => typeof b === "object" ? b.pressed : b === 1.0;

        for (let b = 0; b < gp.buttons.length; b++) {
            const isPressed = pressed(gp.buttons[b]);
            const wasPressed = this.buttonStates[gp.index][b];

            if (isPressed && !wasPressed) {
                this.handleButtonPress(b);
            }

            this.buttonStates[gp.index][b] = isPressed;
        }

        const now = Date.now();
        if (now - this.lastNavTime > 200) {
            let moved = false;
            // Handle D-pad and Left Stick
            if ((gp.axes[1] && gp.axes[1] < -0.5) || (gp.buttons[12] && pressed(gp.buttons[12]))) { // Up
                this.navigateMenu("up"); moved = true;
            } else if ((gp.axes[1] && gp.axes[1] > 0.5) || (gp.buttons[13] && pressed(gp.buttons[13]))) { // Down
                this.navigateMenu("down"); moved = true;
            } else if ((gp.axes[0] && gp.axes[0] < -0.5) || (gp.buttons[14] && pressed(gp.buttons[14]))) { // Left
                this.navigateMenu("left"); moved = true;
            } else if ((gp.axes[0] && gp.axes[0] > 0.5) || (gp.buttons[15] && pressed(gp.buttons[15]))) { // Right
                this.navigateMenu("right"); moved = true;
            }
            if (moved) this.lastNavTime = now;
        }
    }

    handleButtonPress(buttonIndex) {
        // In Game Screen - Multiple Choice Options
        if (this.game.gameState.active && this.game.settings.inputMode === 'choice') {
            const mcButtons = document.querySelectorAll('.mc-btn');
            if (mcButtons.length > 0) {
                // Map: A->0, B->1, X->2, Y->3
                let targetIndex = -1;
                if (buttonIndex === 0) targetIndex = 0;      // Start (A)
                else if (buttonIndex === 1) targetIndex = 1; // Right (B)
                else if (buttonIndex === 2) targetIndex = 2; // Left (X)
                else if (buttonIndex === 3) targetIndex = 3; // Top (Y)

                if (targetIndex !== -1 && mcButtons[targetIndex]) {
                    mcButtons[targetIndex].click();
                    return;
                }
            }
        }

        // Global Select Action (A button = index 0)
        if (buttonIndex === 0) {
            const active = document.activeElement;
            if (active && (active.tagName === "BUTTON" || active.tagName === "SELECT")) {
                active.click();
            } else if (!this.ui.screens.landing.classList.contains('hidden')) {
                const startBtn = document.getElementById('start-btn');
                if (startBtn) startBtn.click();
            } else if (!this.ui.screens.summary.classList.contains('hidden')) {
                const restartBtn = document.getElementById('restart-btn');
                if (restartBtn) restartBtn.click();
            }
        }
    }

    navigateMenu(direction) {
        // Skip navigation if game is active and in choice mode (handled directly by A/B/X/Y)
        if (this.game.gameState.active && this.game.settings.inputMode === 'choice') return;

        const focusable = Array.from(document.querySelectorAll('button:not(:disabled), select:not(:disabled)')).filter(el => {
            return (el.offsetWidth > 0 || el.offsetHeight > 0) && !el.closest('.hidden');
        });

        if (focusable.length === 0) return;

        let currentIndex = focusable.indexOf(document.activeElement);
        if (currentIndex === -1) {
            focusable[0].focus();
            return;
        }

        // Simple sequential navigation
        if (direction === "down" || direction === "right") {
            focusable[(currentIndex + 1) % focusable.length].focus();
        } else if (direction === "up" || direction === "left") {
            focusable[(currentIndex - 1 + focusable.length) % focusable.length].focus();
        }
    }
}

// --- Main ---
document.addEventListener('DOMContentLoaded', () => {
    const ui = new UIManager();
    const game = new Game(ui);
    const gamepad = new GamepadController(ui, game);
    console.log('Math Game Initialized with Gamepad Support');
});
