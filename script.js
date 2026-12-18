/* ==================================================
   FSM SIMULATOR
   Modern DFA & NFA Visualization Engine
================================================== */

// ==================================================
// 1. GLOBAL VARIABLES
// ==================================================

const $ = (id) => document.getElementById(id);

const SVG_NS = "http://www.w3.org/2000/svg";

const SVG_WIDTH = 800;
const SVG_HEIGHT = 450;

let machine = null;
let history = [];
let currentStep = 0;
let simulationStarted = false;
let nodeElements = {};

// ==================================================
// 2. LOAD EXAMPLE
// ==================================================

$("loadExample").addEventListener("click", () => {
    $("machineType").value = "DFA";

    $("states").value = "q0, q1, q2";
    $("alphabet").value = "a, b";
    $("startState").value = "q0";
    $("finalStates").value = "q2";

    $("transitions").value = `q0,a,q0
q0,b,q1
q1,a,q2
q1,b,q1
q2,a,q2
q2,b,q2`;

    $("inputString").value = "ba";

    buildMachine();
});

// ==================================================
// 3. BUILD MACHINE
// ==================================================

$("buildMachine").addEventListener("click", buildMachine);

function buildMachine() {
    try {
        const type = $("machineType").value;

        const states = parseList($("states").value);
        const alphabet = parseList($("alphabet").value);

        const startState = $("startState").value.trim();

        const finalStates = parseList(
            $("finalStates").value
        );

        const transitionText = $("transitions").value.trim();

        // Basic validation
        if (!states.length) {
            throw new Error("States wajib diisi.");
        }

        if (!alphabet.length) {
            throw new Error("Alphabet wajib diisi.");
        }

        if (!startState || !states.includes(startState)) {
            throw new Error(
                "Initial State harus termasuk dalam States."
            );
        }

        if (!finalStates.length) {
            throw new Error(
                "Minimal harus ada satu Final State."
            );
        }

        if (finalStates.some(state => !states.includes(state))) {
            throw new Error(
                "Final State tidak ditemukan dalam States."
            );
        }

        if (new Set(states).size !== states.length) {
            throw new Error("Terdapat nama state duplikat.");
        }

        if (new Set(alphabet).size !== alphabet.length) {
            throw new Error("Terdapat simbol alphabet duplikat.");
        }

        if (!transitionText) {
            throw new Error(
                "Transition Function wajib diisi."
            );
        }

        const transitions = [];

        const lines = transitionText.split("\n");

        lines.forEach((line, index) => {
            const cleaned = line.trim();

            if (!cleaned) return;

            const parts = cleaned
                .replace(/->/g, ",")
                .split(",")
                .map(value => value.trim());

            if (
                parts.length !== 3 ||
                parts.some(value => !value)
            ) {
                throw new Error(
                    `Format transisi baris ${index + 1} salah.`
                );
            }

            const [from, symbol, to] = parts;

            if (
                !states.includes(from) ||
                !states.includes(to)
            ) {
                throw new Error(
                    `State pada baris ${index + 1} tidak ditemukan.`
                );
            }

            const isEpsilon = [
                "ε", "epsilon", "eps", "λ"
            ].includes(symbol.toLowerCase());

            if (
                !isEpsilon &&
                !alphabet.includes(symbol)
            ) {
                throw new Error(
                    `Simbol ${symbol} tidak terdapat dalam Alphabet.`
                );
            }

            if (type === "DFA" && isEpsilon) {
                throw new Error(
                    "DFA tidak mendukung transisi epsilon."
                );
            }

            if (type === "DFA") {
                const duplicate = transitions.some(t =>
                    t.from === from &&
                    t.symbol === symbol
                );

                if (duplicate) {
                    throw new Error(
                        `Transisi DFA dari ${from} dengan simbol ${symbol} duplikat.`
                    );
                }
            }

            transitions.push({
                from,
                symbol: isEpsilon ? "ε" : symbol,
                to
            });
        });

        // Save machine definition
        machine = {
            type,
            states,
            alphabet,
            startState,
            finalStates,
            transitions
        };

        resetSimulation();

        $("emptyGraph").style.display = "none";

        drawGraph();

        showMessage(
            "Machine Built Successfully",
            `${type} berhasil dibuat dengan ${states.length} state.`,
            "accepted"
        );

    } catch (error) {
        alert(error.message);
    }
}

// ==================================================
// 4. HELPER FUNCTIONS
// ==================================================

function parseList(value) {
    return value
        .split(",")
        .map(item => item.trim())
        .filter(Boolean);
}

function getSymbols(value) {
    const input = value.trim();

    if (!input) return [];

    // Comma-separated input supports multi-character symbols.
    if (input.includes(",")) {
        return input
            .split(",")
            .map(symbol => symbol.trim())
            .filter(Boolean);
    }

    // Without commas, each character is one symbol.
    return Array.from(input);
}

function getTransitions(state, symbol) {
    if (!machine) return [];

    return machine.transitions
        .filter(t =>
            t.from === state &&
            t.symbol === symbol
        )
        .map(t => t.to);
}

// ==================================================
// 5. EPSILON CLOSURE
// ==================================================

function epsilonClosure(states) {
    const result = new Set(states);
    const stack = [...states];

    while (stack.length > 0) {
        const current = stack.pop();

        const nextStates = getTransitions(
            current,
            "ε"
        );

        nextStates.forEach(next => {
            if (!result.has(next)) {
                result.add(next);
                stack.push(next);
            }
        });
    }

    return [...result];
}

// ==================================================
// 6. DFA & NFA PROCESSING
// ==================================================

function processSymbol(activeStates, symbol) {
    const nextStates = new Set();

    activeStates.forEach(state => {
        getTransitions(state, symbol).forEach(next => {
            nextStates.add(next);
        });
    });

    let result = [...nextStates];

    if (machine.type === "NFA") {
        result = epsilonClosure(result);
    }

    return result;
}

function isAccepted(activeStates) {
    return activeStates.some(state =>
        machine.finalStates.includes(state)
    );
}

// ==================================================
// 7. SVG HELPERS
// ==================================================

function createSVG(tag, attributes = {}) {
    const element = document.createElementNS(
        SVG_NS,
        tag
    );

    Object.entries(attributes).forEach(([key, value]) => {
        element.setAttribute(key, value);
    });

    return element;
}

function addSVGText(
    parent,
    x,
    y,
    text,
    attributes = {}
) {
    const element = createSVG("text", {
        x,
        y,
        "text-anchor": "middle",
        "dominant-baseline": "middle",
        ...attributes
    });

    element.textContent = text;

    parent.appendChild(element);

    return element;
}

// ==================================================
// 8. STATE POSITION CALCULATION
// ==================================================

function calculatePositions(states) {
    const positions = {};

    if (states.length === 1) {
        positions[states[0]] = {
            x: 400,
            y: 225
        };

        return positions;
    }

    if (states.length === 2) {
        positions[states[0]] = {
            x: 280,
            y: 225
        };

        positions[states[1]] = {
            x: 520,
            y: 225
        };

        return positions;
    }

    const radius = states.length > 8 ? 135 : 125;

    states.forEach((state, index) => {
        const angle =
            (2 * Math.PI * index / states.length) -
            Math.PI / 2;

        positions[state] = {
            x: 400 + radius * Math.cos(angle),
            y: 225 + radius * Math.sin(angle)
        };
    });

    return positions;
}

// ==================================================
// 9. DRAW SVG ARROW MARKER
// ==================================================

function drawArrowMarker(svg) {
    const defs = createSVG("defs");

    const marker = createSVG("marker", {
        id: "fsm-arrow",
        markerWidth: 10,
        markerHeight: 10,
        refX: 8,
        refY: 3,
        orient: "auto",
        markerUnits: "userSpaceOnUse"
    });

    const arrow = createSVG("path", {
        d: "M0,0 L0,6 L9,3 z",
        fill: "#64748b"
    });

    marker.appendChild(arrow);
    defs.appendChild(marker);

    svg.appendChild(defs);
}

// ==================================================
// 10. GROUP TRANSITIONS
// ==================================================

function groupTransitions(transitions) {
    const groups = {};

    transitions.forEach(t => {
        const key = `${t.from}|${t.to}`;

        if (!groups[key]) {
            groups[key] = {
                from: t.from,
                to: t.to,
                symbols: []
            };
        }

        if (!groups[key].symbols.includes(t.symbol)) {
            groups[key].symbols.push(t.symbol);
        }
    });

    return Object.values(groups);
}

// ==================================================
// 11. DRAW TRANSITION EDGES
// ==================================================

function drawTransitions(svg, positions) {
    const groups = groupTransitions(
        machine.transitions
    );

    groups.forEach(group => {
        const start = positions[group.from];
        const end = positions[group.to];

        if (!start || !end) return;

        const path = createSVG("path", {
            fill: "none",
            stroke: "#64748b",
            "stroke-width": 2,
            "stroke-linecap": "round",
            "marker-end": "url(#fsm-arrow)"
        });

        let labelX;
        let labelY;

        // Self-loop
        if (group.from === group.to) {
            path.setAttribute(
                "d",
                `M ${start.x - 13} ${start.y - 28}
                 C ${start.x - 65} ${start.y - 82},
                   ${start.x + 65} ${start.y - 82},
                   ${start.x + 13} ${start.y - 28}`
            );

            labelX = start.x;
            labelY = start.y - 72;

        } else {
            const dx = end.x - start.x;
            const dy = end.y - start.y;

            const distance = Math.hypot(dx, dy);

            if (!distance) return;

            const ux = dx / distance;
            const uy = dy / distance;

            const sx = start.x + ux * 34;
            const sy = start.y + uy * 34;

            const ex = end.x - ux * 34;
            const ey = end.y - uy * 34;

            const reverseExists = groups.some(other =>
                other.from === group.to &&
                other.to === group.from
            );

            const direction =
                group.from.localeCompare(group.to) < 0
                    ? 1
                    : -1;

            const offset = reverseExists
                ? direction * 28
                : 0;

            const mx = (sx + ex) / 2 - uy * offset;
            const my = (sy + ey) / 2 + ux * offset;

            path.setAttribute(
                "d",
                `M ${sx} ${sy} Q ${mx} ${my} ${ex} ${ey}`
            );

            labelX = 0.25 * sx + 0.5 * mx + 0.25 * ex;
            labelY = 0.25 * sy + 0.5 * my + 0.25 * ey - 11;
        }

        svg.appendChild(path);

        // Transition label background
        const label = addSVGText(
            svg,
            labelX,
            labelY,
            group.symbols.join(", "),
            {
                fill: "#315bdc",
                "font-size": 13,
                "font-weight": 700,
                stroke: "#fbfcff",
                "stroke-width": 5,
                "paint-order": "stroke"
            }
        );

        label.setAttribute("pointer-events", "none");
    });
}

// ==================================================
// 12. DRAW INITIAL STATE ARROW
// ==================================================

function drawInitialArrow(svg, positions) {
    const initial = positions[machine.startState];

    const path = createSVG("path", {
        d: `M ${initial.x - 88} ${initial.y}
            L ${initial.x - 38} ${initial.y}`,
        fill: "none",
        stroke: "#64748b",
        "stroke-width": 2.2,
        "stroke-linecap": "round",
        "marker-end": "url(#fsm-arrow)"
    });

    svg.appendChild(path);
}

// ==================================================
// 13. DRAW STATE NODES
// ==================================================

function drawNodes(svg, positions) {
    nodeElements = {};

    machine.states.forEach(state => {
        const position = positions[state];

        const x = position.x;
        const y = position.y;

        const isFinal = machine.finalStates.includes(state);

        const group = createSVG("g", {
            class: "fsm-node",
            "data-state": state
        });

        // Main circle
        const outerCircle = createSVG("circle", {
            cx: x,
            cy: y,
            r: 32,
            fill: "#ffffff",
            stroke: "#64748b",
            "stroke-width": 2.5
        });

        group.appendChild(outerCircle);

        // Double circle for final state
        if (isFinal) {
            group.appendChild(
                createSVG("circle", {
                    cx: x,
                    cy: y,
                    r: 25,
                    fill: "none",
                    stroke: "#64748b",
                    "stroke-width": 1.8
                })
            );
        }

        // State label
        addSVGText(
            group,
            x,
            y + 1,
            state,
            {
                fill: "#172033",
                "font-size": 14,
                "font-weight": 800
            }
        );

        svg.appendChild(group);

        nodeElements[state] = group;
    });
}

// ==================================================
// 14. DRAW COMPLETE STATE DIAGRAM
// ==================================================

function drawGraph() {
    const svg = $("fsmGraph");

    svg.innerHTML = "";

    nodeElements = {};

    if (!machine) return;

    svg.setAttribute(
        "viewBox",
        `0 0 ${SVG_WIDTH} ${SVG_HEIGHT}`
    );

    svg.setAttribute(
        "preserveAspectRatio",
        "xMidYMid meet"
    );

    const positions = calculatePositions(
        machine.states
    );

    // Draw in correct layering order
    drawArrowMarker(svg);

    drawTransitions(svg, positions);

    drawInitialArrow(svg, positions);

    drawNodes(svg, positions);

    highlightStates([]);
}

// ==================================================
// 15. HIGHLIGHT ACTIVE STATES
// ==================================================

function highlightStates(activeStates) {
    if (!machine) return;

    machine.states.forEach(state => {
        const node = nodeElements[state];

        if (!node) return;

        const circles = node.querySelectorAll("circle");

        const active = activeStates.includes(state);

        const color = active
            ? "#16a36a"
            : "#64748b";

        circles[0].setAttribute(
            "fill",
            active ? "#bbf7d0" : "#ffffff"
        );

        circles[0].setAttribute(
            "stroke",
            color
        );

        circles[0].setAttribute(
            "stroke-width",
            active ? 4 : 2.5
        );

        if (circles[1]) {
            circles[1].setAttribute(
                "stroke",
                color
            );
        }

        const text = node.querySelector("text");

        if (text) {
            text.setAttribute(
                "fill",
                active ? "#166534" : "#172033"
            );
        }
    });
}

// ==================================================
// 16. START / RESET SIMULATION
// ==================================================

$("startSimulation").addEventListener(
    "click",
    startSimulation
);

function startSimulation() {
    if (!machine) {
        alert("Silakan Build Machine terlebih dahulu.");
        return;
    }

    const symbols = getSymbols(
        $("inputString").value
    );

    const invalidSymbol = symbols.find(symbol =>
        !machine.alphabet.includes(symbol)
    );

    if (invalidSymbol) {
        alert(
            `Simbol "${invalidSymbol}" tidak terdapat dalam Alphabet.`
        );

        return;
    }

    const initialStates = machine.type === "NFA"
        ? epsilonClosure([machine.startState])
        : [machine.startState];

    history = [{
        step: 0,
        activeStates: initialStates,
        consumed: ""
    }];

    currentStep = 0;
    simulationStarted = true;

    renderSimulation();

    if (symbols.length === 0) {
        finishSimulation();
    }
}

// ==================================================
// 17. STEP FORWARD
// ==================================================

$("stepForward").addEventListener("click", () => {
    if (!simulationStarted) {
        alert(
            "Tekan Start / Reset terlebih dahulu."
        );

        return;
    }

    const symbols = getSymbols(
        $("inputString").value
    );

    if (currentStep >= symbols.length) return;

    const symbol = symbols[currentStep];

    const previous = history[currentStep];

    const nextStates = processSymbol(
        previous.activeStates,
        symbol
    );

    history.push({
        step: currentStep + 1,
        activeStates: nextStates,
        consumed: symbol
    });

    currentStep++;

    renderSimulation();

    if (currentStep === symbols.length) {
        finishSimulation();
    }
});

// ==================================================
// 18. STEP BACKWARD
// ==================================================

$("stepBackward").addEventListener("click", () => {
    if (!simulationStarted) return;

    if (currentStep <= 0) return;

    currentStep--;

    renderSimulation();
});

// ==================================================
// 19. RUN ALL
// ==================================================

$("runAll").addEventListener("click", () => {
    if (!simulationStarted) {
        startSimulation();
    }

    if (!simulationStarted) return;

    const symbols = getSymbols(
        $("inputString").value
    );

    while (currentStep < symbols.length) {
        const symbol = symbols[currentStep];

        const previous = history[currentStep];

        const nextStates = processSymbol(
            previous.activeStates,
            symbol
        );

        history.push({
            step: currentStep + 1,
            activeStates: nextStates,
            consumed: symbol
        });

        currentStep++;
    }

    renderSimulation();

    finishSimulation();
});

// ==================================================
// 20. RENDER SIMULATION
// ==================================================

function renderSimulation() {
    if (!history.length) return;

    const snapshot = history[currentStep];

    const symbols = getSymbols(
        $("inputString").value
    );

    const activeStates = snapshot.activeStates;

    // Highlight graph
    highlightStates(activeStates);

    // Update progress
    $("progressText").textContent =
        `${currentStep} / ${symbols.length}`;

    const percentage = symbols.length === 0
        ? 100
        : (currentStep / symbols.length) * 100;

    $("progressFill").style.width =
        `${percentage}%`;

    // Update current states
    $("currentState").textContent =
        activeStates.length
            ? activeStates.join(", ")
            : "∅ (No Active State)";

    // Update trace
    renderTrace();

    // Show running status
    if (currentStep < symbols.length) {
        showMessage(
            "Simulation Running",
            "Mesin sedang memproses input string.",
            ""
        );
    }
}

// ==================================================
// 21. FINISH SIMULATION
// ==================================================

function finishSimulation() {
    if (!machine || !history.length) return;

    const finalSnapshot = history[currentStep];

    const accepted = isAccepted(
        finalSnapshot.activeStates
    );

    if (accepted) {
        showMessage(
            "ACCEPTED",
            "String diterima oleh finite state machine.",
            "accepted"
        );
    } else {
        showMessage(
            "REJECTED",
            "String tidak diterima oleh finite state machine.",
            "rejected"
        );
    }
}

// ==================================================
// 22. RESULT MESSAGE
// ==================================================

function showMessage(title, description, status) {
    const box = $("resultBox");

    box.className = "result-box";

    if (status) {
        box.classList.add(status);
    }

    $("resultText").textContent = title;

    $("resultDescription").textContent =
        description;
}

// ==================================================
// 23. EXECUTION TRACE
// ==================================================

function renderTrace() {
    const container = $("traceContainer");

    container.innerHTML = "";

    history.forEach((item, index) => {
        if (index > 0) {
            const arrow = document.createElement("span");

            arrow.className = "trace-arrow";
            arrow.textContent = "→";

            container.appendChild(arrow);
        }

        const element = document.createElement("div");

        element.className = "trace-item";

        if (index === currentStep) {
            element.classList.add("active");
        }

        const stateText = item.activeStates.length
            ? item.activeStates.join(", ")
            : "∅";

        element.textContent = index === 0
            ? `START: ${stateText}`
            : `${item.consumed}: ${stateText}`;

        container.appendChild(element);
    });
}

// ==================================================
// 24. RESET SIMULATION DATA
// ==================================================

function resetSimulation() {
    history = [];

    currentStep = 0;

    simulationStarted = false;

    $("progressText").textContent = "0 / 0";

    $("progressFill").style.width = "0%";

    $("currentState").textContent = "—";

    $("traceContainer").innerHTML =
        '<p class="trace-empty">Belum ada aktivitas simulasi.</p>';

    $("resultBox").className = "result-box";

    $("resultText").textContent =
        "Waiting for Input";

    $("resultDescription").textContent =
        "Jalankan simulasi untuk melihat hasilnya.";
}