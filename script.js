'use strict';

const $ = id => document.getElementById(id);
const rnd = n => Math.floor(Math.random() * n);
const pick = a => a[rnd(a.length)];
const shuffle = a => {
    for (let i = a.length - 1; i > 0; i--) {
        const j = rnd(i + 1);
        [a[i], a[j]] = [a[j], a[i]];
    }
    return a;
};

const THEMES = { grammar: 'Грамматики', regex: 'Регулярные выражения', automata: 'Конечные автоматы' };

/* Параметры генератора */
const CFG = { difficultyLevel: 1, words: 6, maxLen: 6, mult: 2 };
const alphabetOptions = [['a', 'b'], ['0', '1']];
const epsilon = 'ε';

/* ========== ГЕНЕРАТОРЫ СТРУКТУР ========== */

/* Алгоритм генерации всех слов языка грамматики через BFS. */
function language(rules, maxLen) {
    const validWords = new Set();
    const queue = ['S'];
    const visited = new Set(['S']); // защита от циклов

    function canStillFit(str) {
        let nonTerminals = 0;
        for (const ch of str) {
            if (rules[ch]) nonTerminals++;
        }
        return (str.length - nonTerminals) <= maxLen;
    }

    while (queue.length > 0) {
        const current = queue.shift();

        if (!canStillFit(current)) continue;

        let isTerminal = true;

        for (let i = 0; i < current.length; i++) {
            const ch = current[i];
            if (rules[ch]) {
                isTerminal = false;
                for (const rhs of rules[ch]) {
                    const replacement = (rhs === epsilon) ? '' : rhs;
                    const next = current.slice(0, i) + replacement + current.slice(i + 1);
                    if (!visited.has(next) && canStillFit(next)) {
                        visited.add(next);
                        queue.push(next);
                    }
                }
                break;
            }
        }

        if (isTerminal) {
                validWords.add(current);
            }
    }

    return validWords;
}

/* Случайная линейная грамматика */
function genGrammar(cfg) {
    const alphabet = pick(alphabetOptions);
    const names = ['S', 'A', 'B'].slice(0, cfg.difficultyLevel === 0 ? 2 : 3);
    const t = () => pick(alphabet);
    const rules = {};

    names.forEach((name, i) => {
        const next = names[(i + 1) % names.length];
        const set = new Set([t() + next]);
        if (cfg.difficultyLevel === 2 && Math.random() < 0.6) set.add(t() + pick(names) + t());
        else if (Math.random() < 0.5) set.add(t() + pick(names));
        if (i === names.length - 1 || Math.random() < 0.4) set.add(pick([t(), t() + t(), '']));
        rules[name] = [...set].map(r => r === '' ? epsilon : r);
    });

    const html = `<div>G = ({${names.join(', ')}}, {${alphabet.join(', ')}}, P, S)</div>` +
        names.map(n => `<div class="rule">${n} → ${rules[n].join(' | ')}</div>`).join('');
    const lang = language(rules, cfg.maxLen);

    return { 
        title: 'Выберите слова, соответствующие грамматике: ', 
        alphabet, 
        html, 
        test: w => lang.has(w) 
    };
}

/* Случайное регулярное выражение */
function genRegex(cfg) {
    const alphabet = ['a', 'b'];
    const x = () => pick(alphabet);
    
    const blocks = [
        () => x(),
        () => x() + '*',
        () => x() + '+',
        () => x() + '?',
        () => '(a|b)',
        () => '(a|b)*',
        () => `(${x()}${x()})*`,
        () => `(${x()}|${x()}${x()})+`
    ];
    
    const numBlocks = cfg.difficultyLevel + 2;
    
    let source = '';
    for (let i = 0; i < numBlocks; i++) {
        const idx = rnd(blocks.length);
        source += blocks[idx]();
        blocks.splice(idx, 1); 
    }
    
    const re = new RegExp(`^(?:${source})$`);

    return {
        title: 'Выберите слова, соответствующие регулярному выражению: ',
        alphabet,
        html: `<div class="regex">${source}</div>`,
        test: w => re.test(w)
    };
}

/* SVG-диаграмма переходов ДКА: состояния расположены по кругу */
function dfaDiagram(alphabet, table, finals) {
    const n = table.length;
    const R = 110;  // радиус расположения состояний
    const r = 22;   // радиус состояния
    const bend = 40; // изгиб дуг

    const polar = (x, y, dist, angle) => [x + dist * Math.cos(angle), y + dist * Math.sin(angle)];
    const xy = p => p.map(v => v.toFixed(1)).join(' ');
    const angles = table.map((_, q) => Math.PI + 2 * Math.PI * q / n);
    const pos = angles.map(a => polar(0, 0, R, a));

    const text = ([x, y], value) =>
        `<text x="${x.toFixed(1)}" y="${y.toFixed(1)}" text-anchor="middle" dominant-baseline="central">${value}</text>`;
    const arrow = d => `<path d="${d}" fill="none" stroke="currentColor" stroke-width="1.5" marker-end="url(#dfa-arrow)"/>`;

    const edges = table.map((row, q) => {
        // объединяем символы с одинаковым переходом в одну дугу: «a, b»
        const labels = new Map();
        row.forEach((p, i) => labels.set(p, [...(labels.get(p) || []), alphabet[i]]));

        return [...labels].map(([p, chars]) => {
            const label = chars.join(', ');
            const [x, y] = pos[q];

            if (p === q) {
                // петля смотрит наружу; у q0 повёрнута, чтобы не пересечься со стрелкой начала
                const a = q === 0 ? -Math.PI * 11 / 18 : angles[q];
                const from = polar(x, y, r, a - 0.45), to = polar(x, y, r, a + 0.45);
                const c1 = polar(x, y, 75, a - 0.45), c2 = polar(x, y, 75, a + 0.45);
                return arrow(`M ${xy(from)} C ${xy(c1)} ${xy(c2)} ${xy(to)}`) + text(polar(x, y, 74, a), label);
            }

            // дуга всегда изгибается влево по ходу движения, поэтому встречные дуги не совпадают
            const [tx, ty] = pos[p];
            const len = Math.hypot(tx - x, ty - y);
            const nx = (ty - y) / len, ny = -(tx - x) / len;
            const mx = (x + tx) / 2, my = (y + ty) / 2;
            const cx = mx + nx * bend, cy = my + ny * bend;
            const from = polar(x, y, r, Math.atan2(cy - y, cx - x));
            const to = polar(tx, ty, r, Math.atan2(cy - ty, cx - tx));
            const at = bend / 2 + 12;
            return arrow(`M ${xy(from)} Q ${xy([cx, cy])} ${xy(to)}`) + text([mx + nx * at, my + ny * at], label);
        }).join('');
    }).join('');

    const states = pos.map(([x, y], q) =>
        `<circle cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" r="${r}" fill="none" stroke="currentColor" stroke-width="1.5"/>` +
        (finals.has(q) ? `<circle cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" r="${r - 4}" fill="none" stroke="currentColor" stroke-width="1.5"/>` : '') +
        text([x, y], 'q' + q)).join('');

    const [sx, sy] = pos[0];
    const start = arrow(`M ${xy([sx - r - 36, sy])} L ${xy([sx - r, sy])}`);
    const viewBox = n === 2 ? '-200 -95 400 160' : '-200 -200 400 400';

    return `<svg class="dfa-diagram" viewBox="${viewBox}" role="img" aria-label="Диаграмма переходов ДКА" ` +
        'style="display:block;width:100%;max-width:360px;height:auto;margin:8px auto;font-size:15px" fill="currentColor">' +
        '<defs><marker id="dfa-arrow" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="9" markerHeight="9" ' +
        'markerUnits="userSpaceOnUse" orient="auto"><path d="M0 0L10 5L0 10z" fill="currentColor"/></marker></defs>' +
        start + edges + states + '</svg>';
}

/* Вкладки для представлений ДКА; первая открыта по умолчанию */
const DFA_TAB_STYLE = 'background:none;border:0;border-bottom:2px solid transparent;' +
    'color:inherit;font:inherit;padding:4px 16px;cursor:pointer';

function dfaTabs(tabs) {
    const buttons = tabs.map(([title], i) =>
        `<button type="button" class="dfa-tab" role="tab" aria-selected="${i === 0}" data-tab="${i}" ` +
        `style="${DFA_TAB_STYLE};${i === 0 ? 'border-bottom-color:currentColor;font-weight:bold' : 'opacity:0.6'}">${title}</button>`).join('');
    const panels = tabs.map(([, content], i) =>
        `<div class="dfa-panel" role="tabpanel"${i === 0 ? '' : ' hidden'}>${content}</div>`).join('');
    return `<div role="tablist" style="display:flex;justify-content:center;margin-bottom:8px">${buttons}</div>${panels}`;
}

function selectDfaTab(index) {
    document.querySelectorAll('.dfa-tab').forEach((tab, i) => {
        const active = i === index;
        tab.setAttribute('aria-selected', active);
        tab.style.borderBottomColor = active ? 'currentColor' : 'transparent';
        tab.style.fontWeight = active ? 'bold' : '';
        tab.style.opacity = active ? '' : '0.6';
    });
    document.querySelectorAll('.dfa-panel').forEach((panel, i) => panel.hidden = i !== index);
}

/* Случайный ДКА с таблицей и диаграммой переходов */
function genAutomaton(cfg) {
    const alphabet = pick(alphabetOptions);
    const n = cfg.difficultyLevel + 2;
    let table, finals, seen;

    do {
        table = Array.from({ length: n }, () => alphabet.map(() => rnd(n)));
        seen = new Set([0]);
        for (const q of seen) table[q].forEach(p => seen.add(p));
        finals = new Set(shuffle([...Array(n).keys()]).slice(0, 1 + rnd(n - 1)));
    } while (seen.size < n);

    const rows = table.map((row, q) =>
        `<tr><th>${q === 0 ? '→ ' : ''}${finals.has(q) ? '* ' : ''}q${q}</th>` +
        row.map(p => `<td>q${p}</td>`).join('') + '</tr>').join('');

    return {
        title: 'Выберите слова, которые распознает конечный автомат: ',
        alphabet,
        html: dfaTabs([
            ['Граф', dfaDiagram(alphabet, table, finals) +
                '<small>Стрелка без подписи указывает на начальное состояние, "двойной круг" — на допускающее</small>'],
            ['Таблица', `<table class="dfa"><tr><th>δ</th>${alphabet.map(c => `<th>${c}</th>`).join('')}</tr>${rows}</table>` +
                '<small>→ начальное состояние, * допускающее (конечное)</small>']
        ]),
        test: w => finals.has([...w].reduce((q, c) => table[q][alphabet.indexOf(c)], 0))
    };
}

const GENERATORS = { grammar: genGrammar, regex: genRegex, automata: genAutomaton };

/* Генератор заданий */
function generateTask(theme, cfg) {
    for (;;) {
        const task = GENERATORS[theme](cfg);
        let all = [''], layer = [''];
        for (let len = 1; len <= cfg.maxLen; len++) {
            layer = layer.flatMap(w => task.alphabet.map(c => w + c));
            all = all.concat(layer);
        }
        const yes = shuffle(all.filter(w => task.test(w)));
        const no = shuffle(all.filter(w => !task.test(w)));
        const half = cfg.words / 2;
        if (yes.length < half + 1 || no.length < half + 1) continue;

        const isNear = w => [...w].some((c, i) =>
            task.alphabet.some(d => d !== c && task.test(w.slice(0, i) + d + w.slice(i + 1))));
        no.sort((a, b) => isNear(b) - isNear(a));

        const yesCount = half - 1 + rnd(3);
        task.words = shuffle([...yes.slice(0, yesCount), ...no.slice(0, cfg.words - yesCount)]);
        return task;
    }
}

/* ========== СОСТОЯНИЕ, ХРАНИЛИЩЕ, ЗВУК ========== */

let theme = 'grammar';
let game = null;
let timerId = null;

const store = {
    get(key) {
        try { return JSON.parse(localStorage.getItem(key)) || []; } catch { return []; }
    },
    set(key, value) {
        try { localStorage.setItem(key, JSON.stringify(value)); } catch { /* хранилище недоступно */ }
    }
};

let audio;
let volume = 0.5;          
let soundEnabled = true;   

function beep(freq, duration = 0.15) {
    if (!soundEnabled || volume <= 0) return;
    try {
        audio = audio || new (window.AudioContext || window.webkitAudioContext)();
        if (audio.state === 'suspended') audio.resume();
        const osc = audio.createOscillator();
        const gain = audio.createGain();
        const peak = Math.min(volume * 0.2, 0.2);
        gain.gain.setValueAtTime(peak, audio.currentTime);
        gain.gain.exponentialRampToValueAtTime(0.0001, audio.currentTime + duration);
        osc.frequency.value = freq;
        osc.connect(gain).connect(audio.destination);
        osc.start();
        osc.stop(audio.currentTime + duration);
    } catch { /* звук недоступен */ }
}

/* ========== ИНТЕРФЕЙС ========== */

function toggle(id, on) {
    const el = $(id);
    if (!el) return;
    ['active', 'show'].forEach(c => el.classList.toggle(c, on));
    if (el.classList.contains('modal') || el.id === 'settings-popover') {
        el.classList.toggle('open', on);
    }
}

function showScreen(name) {
    document.querySelectorAll('.screen').forEach(s => s.classList.toggle('active', s.id === 'screen-' + name));
}

let toastId;
function toast(text) {
    $('toast').textContent = text;
    toggle('toast', true);
    clearTimeout(toastId);
    toastId = setTimeout(() => toggle('toast', false), 2500);
}

function updateHud() {
    $('hud-score').textContent = game.score;
    $('hud-round').textContent = game.round;
    $('hud-lives').textContent = '❤'.repeat(game.lives) || '—';
    $('hud-timer').textContent = game.time + 'с';
    $('streak-text').textContent = 'Streak: ' + game.streak;
    $('streak-fill').style.width = Math.min(game.streak * 20, 100) + '%';
}

/* ========== ИГРОВОЙ ПРОЦЕСС ========== */

function startGame() {
    game = { score: 0, round: 1, lives: 3, streak: 0, maxStreak: 0, time: 0, cfg: CFG };
    toggle('modal-pause', false);
    showScreen('game');
    newRound();
}

function newRound() {
    game.task = generateTask(theme, game.cfg);
    game.time = 0;              
    game.checked = false;

    $('level-badge').textContent = THEMES[theme];
    $('task-type').textContent = game.task.title;
    $('task-text').innerHTML = game.task.html;
    ['words-tray', 'zone-accept-content', 'zone-reject-content'].forEach(id => $(id).innerHTML = '');
    game.task.words.forEach(word => $('words-tray').appendChild(createCard(word)));

    // Показываем нужную кнопку подсказки в зависимости от темы
    const helpGrammar = $('btn-help-grammar');
    const helpRegex = $('btn-help-regex');
    const helpAutomata = $('btn-help-automata');

    if (helpGrammar) helpGrammar.style.display = (theme === 'grammar') ? 'flex' : 'none';
    if (helpRegex) helpRegex.style.display = (theme === 'regex') ? 'flex' : 'none';
    if (helpAutomata) helpAutomata.style.display = (theme === 'automata') ? 'flex' : 'none';

    $('btn-check').textContent = 'ПРОВЕРИТЬ';
    $('btn-check').disabled = true;
    $('btn-skip').disabled = false;
    updateHud();
    startTimer();
}

function startTimer() {
    clearInterval(timerId);
    timerId = setInterval(() => {
        game.time++;            
        updateHud();
    }, 1000);
}

function moveCard(card, targetId) {
    $(targetId).appendChild(card);
    $('btn-check').disabled = $('words-tray').children.length > 0;
    beep(440, 0.05);            
}

function createCard(word) {
    const card = document.createElement('button');
    card.type = 'button';
    card.className = 'word-card';
    card.textContent = word === '' ? epsilon : word;
    card.dataset.word = word;

    const order = ['words-tray', 'zone-accept-content', 'zone-reject-content'];
    const cycle = () => moveCard(card, order[(order.indexOf(card.parentElement.id) + 1) % 3]);
    let start = null, dragged = false;

    card.addEventListener('pointerdown', e => {
        if (game.checked) return;
        start = { x: e.clientX, y: e.clientY };
        dragged = false;
        card.setPointerCapture(e.pointerId);
    });
    card.addEventListener('pointermove', e => {
        if (!start) return;
        const dx = e.clientX - start.x, dy = e.clientY - start.y;
        if (Math.hypot(dx, dy) > 6) dragged = true;
        if (dragged) {
            card.style.transform = `translate(${dx}px, ${dy}px)`;
            card.style.zIndex = 1000;
        }
    });
    const release = e => {
        if (!start) return;
        start = null;
        card.style.transform = card.style.zIndex = '';
        if (e.type === 'pointercancel' || game.checked) return;
        if (!dragged) return cycle();
        card.style.pointerEvents = 'none';
        const under = document.elementFromPoint(e.clientX, e.clientY);
        card.style.pointerEvents = '';
        const zone = under && under.closest('.zone, #words-tray');
        if (zone) moveCard(card, zone.id === 'words-tray' ? zone.id : zone.id + '-content');
    };
    card.addEventListener('pointerup', release);
    card.addEventListener('pointercancel', release);
    card.addEventListener('click', e => { if (e.detail === 0 && !game.checked) cycle(); });
    return card;
}

function check() {
    clearInterval(timerId);
    game.checked = true;

    let errors = 0;
    document.querySelectorAll('.word-card').forEach(card => {
        const right = game.task.test(card.dataset.word);
        const zone = card.parentElement.id;
        const ok = zone === (right ? 'zone-accept-content' : 'zone-reject-content');
        if (!ok) errors++;
        card.classList.add(ok ? 'correct' : 'wrong');
        card.title = right ? 'Подходит' : 'Не подходит';
        if (!ok) {
            card.textContent = (card.dataset.word === '' ? epsilon : card.dataset.word) + (right ? ' ✓' : ' ✗');
        }
    });

    if (errors === 0) {
        game.streak++;
        game.maxStreak = Math.max(game.maxStreak, game.streak);
        
        const speedBonus = Math.max(0, 60 - game.time) * game.cfg.mult;
        const points = game.cfg.words * 10 * game.cfg.mult + speedBonus + (game.streak - 1) * 20;
        game.score += points;
        
        toast(`Всё верно! +${points}`);
        beep(880);

        unlock('first');
        if (game.streak >= 3) unlock('streak3');
        if (game.streak >= 5) unlock('streak5');
        if (game.streak >= 10) unlock('streak10');
        if (game.time <= 10) unlock('fast');
        if (game.time <= 3) unlock('lucky');
        if (game.lives === 1) unlock('survivor');
        if (game.round >= 3) unlock('perfect');
        if (game.score >= 500) unlock('score500');
        if (game.score >= 1000) unlock('score1000');
        if (game.score >= 5000) unlock('score5000');

    } else {
        game.lives--;
        game.streak = 0;
        toast(`Ошибок: ${errors}. ✓ — слово подходит, ✗ — не подходит`);
        beep(180, 0.35);
    }

    updateHud();
    $('btn-check').textContent = game.lives > 0 ? 'ДАЛЬШЕ' : 'ИТОГИ';
    $('btn-check').disabled = false;
    $('btn-skip').disabled = true;
}

function next() {
    if (!game.checked) return check();
    if (game.lives <= 0) return gameOver();
    game.round++;
    newRound();
}

function gameOver() {
    $('final-score').textContent = game.score;
    $('final-round').textContent = game.round;
    $('final-streak').textContent = game.maxStreak;
    showScreen('gameover');
}

function toMenu() {
    clearInterval(timerId);
    toggle('modal-pause', false);
    showScreen('start');
}

/* ========== РЕКОРДЫ И ДОСТИЖЕНИЯ ========== */

const ACHIEVEMENTS = {
    first: ['Первый шаг', 'Пройти первый раунд без ошибок'],
    streak3: ['Серия', '3 верных раунда подряд'],
    streak5: ['Индукция', '5 верных раундов подряд'],
    streak10: ['Дедукция', '10 верных раундов подряд'],
    fast: ['Скорость света', 'Решить раунд быстрее чем за 10 секунд'],
    perfect: ['Идеально', 'Пройти 3 раунда подряд без ошибок'],
    score500: ['Пятисотка', 'Набрать 500 очков'],
    score1000: ['Тысячник', 'Набрать 1000 очков'],
    score5000: ['Легенда', 'Набрать 5000 очков'],
    survivor: ['Живучий', 'Пройти 5 раундов с 1 жизнью'],
    lucky: ['Счастливчик', 'Пройти раунд за 3 секунды или быстрее']
};

function unlock(id) {
    const done = store.get('mlta-achievements');
    if (done.includes(id)) return;
    store.set('mlta-achievements', [...done, id]);
    toast('Достижение: ' + ACHIEVEMENTS[id][0]);
}

const escapeHtml = s => String(s).replace(/[&<>"]/g, c => `&#${c.charCodeAt(0)};`);

function showAchievements() {
    const done = store.get('mlta-achievements');
    $('achievements-list').innerHTML = Object.entries(ACHIEVEMENTS).map(([id, [title, text]]) =>
        `<div class="list-row">${done.includes(id) ? '★' : '☆'} <b>${title}</b>: ${text}</div>`).join('');
    toggle('modal-achievements', true);
}

/* ========== ОБРАБОТЧИКИ ========== */

const on = (id, handler) => { const el = $(id); if (el) el.addEventListener('click', handler); };

function choose(selector, callback) {
    const buttons = document.querySelectorAll(selector);
    buttons.forEach(btn => btn.addEventListener('click', () => {
        buttons.forEach(b => b.classList.toggle('active', b === btn));
        callback(btn.dataset);
    }));
}
choose('.theme-btn', d => theme = d.theme);

$('task-text').addEventListener('click', e => {
    const tab = e.target.closest('.dfa-tab');
    if (tab) selectDfaTab(Number(tab.dataset.tab));
});

on('btn-start', startGame);
on('btn-play-again', startGame);
on('btn-restart', startGame);
on('btn-check', next);
on('btn-skip', () => {
    game.streak = 0;
    game.score = Math.max(0, game.score - 30);
    newRound();
});
on('btn-pause', () => { clearInterval(timerId); toggle('modal-pause', true); });
on('btn-resume', () => { toggle('modal-pause', false); if (!game.checked) startTimer(); });
['btn-quit', 'btn-quit-game', 'btn-to-menu'].forEach(id => on(id, toMenu));

on('btn-settings', () => {
    const el = $('settings-popover');
    toggle('settings-popover', !el.classList.contains('open'));
});
on('btn-achievements-start', showAchievements);
on('btn-howto-start', () => toggle('modal-howto', true));

// Подсказки
on('btn-help-grammar', () => toggle('modal-grammar-help', true));
on('grammar-help-close', () => toggle('modal-grammar-help', false));

on('btn-help-regex', () => toggle('modal-regex-help', true));
on('regex-help-close', () => toggle('modal-regex-help', false));

on('btn-help-automata', () => toggle('modal-automata-help', true));
on('automata-help-close', () => toggle('modal-automata-help', false));

on('achievements-close', () => toggle('modal-achievements', false));
on('howto-close', () => toggle('modal-howto', false));
on('achievements-clear', () => { store.set('mlta-achievements', []); showAchievements(); });

/* Настройки звука */
$('sound-toggle').addEventListener('change', e => {
    soundEnabled = e.target.checked;
});
$('volume-slider').addEventListener('input', e => {
    volume = e.target.value / 100;
    $('volume-value').textContent = e.target.value + '%';
});

document.addEventListener('click', e => {
    const pop = $('settings-popover');
    if (!pop.classList.contains('open')) return;
    if (e.target.closest('#settings-popover') || e.target.closest('#btn-settings')) return;
    toggle('settings-popover', false);
});
