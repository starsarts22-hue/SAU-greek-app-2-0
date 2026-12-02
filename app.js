'use strict';
// 01. DOM HELPERS AND SAVED STATE
const $ = s => document.querySelector(s), screen = $('#screen'), nav = $('#nav');
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
let saved = {};
try {
    saved = JSON.parse(localStorage.getItem('logos-v1') || '{}');
}
catch (e) { }
;
let state = { name: '', chapter: 4, known: [], completed: [], attempts: 0, correct: 0, strict: false, ...saved };
let page = state.name ? 'home' : 'login', idx = 0, flip = false, reverse = false, review = false, queue = [], notice = '';
// 02. STUDY STATE AND NAVIGATION
function save() { try {
    localStorage.setItem('logos-v1', JSON.stringify(state));
}
catch (e) {
    notice = 'Progress could not be saved in this browser.';
} }
const chapter = () => chapters.find(c => c.ch === state.chapter) || chapters[0];
const vocab = () => lexemes.filter(w => w.merkle_chapter === state.chapter);
const due = () => lexemes.filter(w => !state.known.includes(w.id));
const prompts = () => entries.filter(e => e[0] === state.chapter);
const btn = (label, go, cls = '') => `<button class="${cls}" data-go="${go}">${label}</button>`;
function go(p) {
    if (p === 'reference' && page !== 'reference') {
        referenceReturn = ['parsing', 'progress', 'practice', 'chapter'].includes(page) ? page : 'chapter';
        // Preserve selected answers and feedback when opening a chart from parsing.
        if (page === 'parsing') {
            const form = $('#parse');
            parseSnapshot = form ? {
                values: Array.from(form.querySelectorAll('select')).map(el => [el.name, el.value, el.disabled]),
                graded: form.querySelector('button').disabled,
                feedback: $('#feedback').innerHTML,
                nextHidden: $('[data-action="next-parse"]').hidden,
                scroll: screen.scrollTop
            } : null;
            grammarCategory = parseKind === 'noun' ? 'nouns' : 'verbs';
            grammarId = parseKind === 'noun' ? (currentParse().lemma === 'τέκνον' ? 'neuter' : 'masculine') : (currentParse().answer.Tense === 'Aorist' ? 'aorist-active' : 'present-active');
        } else { parseSnapshot = null; }
        grammarMode = 'reference';
        resetGrammarPractice();
    }
    page = p;
    render();
    screen.scrollTop = 0;
    screen.focus({ preventScroll: true });
}
function startCards(all = false) { review = all; queue = (all ? due() : vocab()).map(w => w.id); flip = false; vocabMode = 'cards'; go('cards'); }
function complete(key) { if (!state.completed.includes(key))
    state.completed.push(key); save(); }
// 03. BRANDING — reusable welcome-screen emblem
function fishSymbol() {
    return `<svg class="fish" xmlns="http://www.w3.org/2000/svg"
        viewBox="0 0 120 120" role="img" aria-label="Christian Ichthys symbol">
        <circle cx="60" cy="60" r="54" fill="#194b3e" />
        <path d="M94 39 Q58 91 24 60 Q58 29 94 81"
            fill="none" stroke="#f2d17e" stroke-width="3.5"
            stroke-linecap="round" stroke-linejoin="round" />
    </svg>`;
}
// 04. SCREEN RENDERING
function render() {
    nav.hidden = ['login', 'signup'].includes(page);
    nav.querySelectorAll('button').forEach(b => { let active = b.dataset.go === ({ advanced: 'practice', cards: 'practice', translation: 'practice', parsing: 'practice', chapter: 'learn', reference: 'learn' }[page] || page); b.classList.toggle('active', active); if (active)
        b.setAttribute('aria-current', 'page');
    else
        b.removeAttribute('aria-current'); });
    let html = '';
    if (page === 'login' || page === 'signup') {
        html = `<div class="eyebrow">Your daily rhythm</div><div class="auth center">${fishSymbol()}<h1>Grow in the language<br>of Scripture.</h1><p class="muted">${page === 'login' ? 'Welcome!' : 'Begin your journey.'}<br>Set up a local study profile.</p><form id="profile" class="panel dark"><label for="name">Your name</label><input id="name" name="name" required maxlength="50" autocomplete="given-name" placeholder="Name"><button class="gold wide" style="margin-top:12px">${page === 'login' ? 'Let’s go!' : 'Create local profile'}</button></form>${btn(page === 'login' ? 'Create a profile' : 'Back to welcome', page === 'login' ? 'signup' : 'login', 'link')}<button class="link" data-action="guest">Continue as guest</button><p class="muted">Local preview only — no online account or password required.</p><svg width="110" viewBox="0 0 100 100" aria-hidden="true"><circle cx="50" cy="50" r="48" fill="#ffc51e"/><rect x="31" y="24" width="46" height="55" rx="5" fill="#fff4d4"/><rect x="24" y="24" width="46" height="55" rx="5" fill="#a51c0b"/><path d="M46 33v29M36 43h20" stroke="#f2d17e" stroke-width="5"/></svg></div>`;
    }

    else if (page === 'home') {
        html = `<div class="eyebrow">Your daily rhythm</div><h1>Grow in the language<br>of Scripture.</h1><p class="muted">Welcome back, ${esc(state.name)}. A little practice goes a long way.</p><section class="panel dark"><div class="eyebrow">Pick up where you left off</div><h2>Chapter ${chapter().ch} · ${esc(chapter().title)}</h2><p class="muted">${state.completed.filter(k => k.startsWith(state.chapter + ':')).length} activities completed</p>${btn('Continue chapter →', 'chapter', 'gold wide')}</section><button class="panel path" data-go="learn"><h2>Learn</h2><small>Build your foundation</small><p>Chapter lessons · Vocabulary lists<br>Grammar charts · Chapter exercises</p><strong>Choose a chapter →</strong></button><button class="panel path" data-go="practice"><h2 class="wine">Practice</h2><small>Put your knowledge to work</small><p>Flashcards · Translation<br>Parsing lab · Grammar drills</p><strong class="wine">Start practice →</strong></button><button class="panel path review" data-action="review"><h2>Review</h2><small>Strengthen what you know</small><p>Unmastered vocabulary</p><strong>Review ${due().length} words →</strong></button>`;
    }

    else if (page === 'learn') {
        html = `<h1>One chapter at a time.</h1><p class="muted">Choose a chapter to study.</p>${chapters.map(c => `<button class="chapter" data-ch="${c.ch}">${c.ch}. ${esc(c.title)}<small>${state.completed.filter(k => k.startsWith(c.ch + ':')).length} activities completed</small></button>`).join('')}`;
    }

    else if (page === 'chapter' || page === 'practice') {
        html = `<div class="eyebrow">Chapter ${state.chapter}</div><h1>${page === 'chapter' ? esc(chapter().title) : 'Put your knowledge to work.'}</h1><p class="muted">${esc(chapter().drillNote)}</p>${btn('Change chapter', 'learn', 'secondary wide')}<div class="panel"><h2>Vocabulary</h2><p>${vocab().length} words in this chapter</p><button class="wide" data-action="cards">Study flashcards</button></div><div class="panel"><h2>Translation</h2><p>Greek ↔ English</p><button class="wide" data-action="translation">Start translation</button></div><div class="panel"><h2>Parsing lab</h2>${btn('Practice grammar', 'parsing', 'wide')}</div><div class="panel"><h2>Grammar reference</h2>${btn('Open grammar library', 'reference', 'wide')}</div>`;
    }

    else if (page === 'cards') {
        html = renderVocabulary();
    }

    else if (page === 'translation') {
        html = renderTranslation();
    }
    else if (page === 'parsing') {
        html = renderParsing();
    }
    else if (page === 'reference') {
        html = renderReference();
    }

    else if (page === 'progress') {
        html = renderProgress();
    }

    else if (page === 'settings') {
        html = `<h1>Build a study rhythm that fits.</h1><div class="panel"><form id="settings"><label for="name">Display name</label><input id="name" name="name" required maxlength="50" value="${esc(state.name)}"><label><input style="width:auto" type="checkbox" name="strict" ${state.strict ? 'checked' : ''}> Require Greek accents</label><button class="wide">Save preferences</button></form></div><button class="secondary wide" data-action="logout">Return to welcome</button><p class="muted">Progress is stored on this device only.</p>`;
    }
    if (page === 'home') html = dailyPanel() + html;
    if (page === 'practice' || page === 'chapter') html += advancedPanel();
    if (page === 'progress') html += advancedPanel();
    if (page === 'advanced') html = renderAdvanced();
    screen.innerHTML = html + (notice ? `<p role="status">${esc(notice)}</p>` : '');
}
// 04A. TRANSLATION SCREEN
function renderTranslation() {
    const exercises = prompts();
    const exercise = exercises[idx];
    if (!exercise) return `<h1>No exercises available</h1>${btn('Return to chapter', 'chapter')}`;

    const keys = Array.from('αβγδεζηθικλμνξοπρσςτυφχψω')
        .concat(['́', '̀', '͂', '̓', '̔', 'ͅ', ' ']);
    return `
        <div class="study-top">${btn('← Practice', 'practice', 'link')}<span>Chapter ${state.chapter}</span></div>
        <div class="eyebrow">Translation practice</div>
        <h1>From Greek to understanding.</h1>
        <div class="study-meta"><span>Exercise ${idx + 1} of ${exercises.length}</span><span>${reverse ? 'English → Greek' : 'Greek → English'}</span></div>
        <progress value="${idx}" max="${exercises.length}" aria-label="Exercises completed"></progress>
        <div class="direction-tabs" aria-label="Translation direction">
            <button data-action="set-ge" aria-pressed="${!reverse}" class="${!reverse ? 'selected' : ''}">Greek → English</button>
            <button data-action="set-eg" aria-pressed="${reverse}" class="${reverse ? 'selected' : ''}">English → Greek</button>
        </div>
        <section class="panel dark study-prompt">
            <div class="eyebrow">Translate into ${reverse ? 'Greek' : 'English'}</div>
            <div class="${reverse ? 'english-prompt' : 'greek'}">${esc(reverse ? exercise[2][0] : exercise[1])}</div>
        </section>
        <form id="translate" class="panel study-form">
            <label for="answer">Your translation</label>
            <textarea id="answer" required placeholder="Type your answer here…" ${reverse ? 'lang="grc"' : ''}></textarea>
            ${reverse ? `<details class="keyboard-wrap" open><summary>Greek keyboard</summary><div class="keyboard">${keys.map(k => `<button type="button" data-key="${esc(k)}">${k === ' ' ? 'Space' : esc(k)}</button>`).join('')}<button type="button" data-action="erase-key">⌫</button></div></details>` : ''}
            <div class="row"><button type="button" class="secondary" data-action="hint">Show hint</button><button>Check answer</button></div>
        </form>
        <div id="feedback" aria-live="polite"></div>
        <button class="gold wide" data-action="next" hidden>${idx + 1 === exercises.length ? 'Finish session' : 'Next exercise →'}</button>`;
}

// 04B. PARSING LAB — original sample exercises
const parsingSamples = [
    { kind: 'verb', word: 'ἐλύσαμεν', lemma: 'λύω', meaning: 'We released', answer: {Tense:'Aorist', Voice:'Active', Mood:'Indicative', Person:'First', Number:'Plural'}, note:'The augment ἐ-, aorist marker -σα- and ending -μεν identify this form.' },
    { kind: 'verb', word: 'λύεις', lemma: 'λύω', meaning: 'You release', answer: {Tense:'Present', Voice:'Active', Mood:'Indicative', Person:'Second', Number:'Singular'}, note:'The ending -εις marks second person singular.' },
    { kind: 'noun', word: 'τοῦ λόγου', lemma: 'λόγος', meaning: 'Of the word', answer: {Case:'Genitive', Number:'Singular', Gender:'Masculine'}, note:'The article τοῦ and ending -ου indicate genitive singular here.' },
    { kind: 'noun', word: 'τὰ τέκνα', lemma: 'τέκνον', meaning: 'The children', answer: {Case:'Nominative or accusative', Number:'Plural', Gender:'Neuter'}, note:'Neuter nominative and accusative plural forms are identical without context.' }
];
let parseKind = 'verb';
let parseIndex = 0;
const parseDeck = () => parsingSamples.filter(p => p.kind === parseKind);
const currentParse = () => parseDeck()[parseIndex];
const parseOptions = {
    Tense:['Present','Imperfect','Aorist','Future','Perfect'],
    Voice:['Active','Middle','Passive'], Mood:['Indicative','Imperative','Subjunctive'],
    Person:['First','Second','Third'], Number:['Singular','Plural'],
    Case:['Nominative','Genitive','Dative','Accusative','Nominative or accusative'],
    Gender:['Masculine','Feminine','Neuter']
};
function renderParsing() {
    const p = currentParse();
    return `
        <div class="study-top">${btn('← Practice','practice','link')}<span>Sample drills</span></div>
        <div class="eyebrow">Parsing lab</div>
        <h1>See how the language works.</h1>
        <div class="direction-tabs">
            <button data-action="parse-verb" aria-pressed="${parseKind === 'verb'}" class="${parseKind === 'verb' ? 'selected' : ''}">Verbs</button>
            <button data-action="parse-noun" aria-pressed="${parseKind === 'noun'}" class="${parseKind === 'noun' ? 'selected' : ''}">Nouns</button>
        </div>
        <div class="study-meta">Exercise ${parseIndex+1} of ${parseDeck().length}</div>
        <section class="panel dark study-prompt"><div class="eyebrow">Identify the form</div><div class="greek">${p.word}</div><small>Lexical form: ${p.lemma}</small></section>
        <form id="parse" class="panel study-form">
            <div class="parse-grid">${Object.keys(p.answer).map(n => `<div><label for="${n}">${n}</label><select required id="${n}" name="${n}"><option value="">Choose</option>${parseOptions[n].map(x => `<option>${x}</option>`).join('')}</select></div>`).join('')}</div>
            <button class="wide" style="margin-top:16px">Check parsing</button>
        </form>
        <div id="feedback" aria-live="polite"></div>
        <div class="row"><button class="secondary" data-go="reference">Grammar chart</button><button class="gold" data-action="next-parse" hidden>${parseIndex+1 === parseDeck().length ? 'Finish session' : 'Next exercise →'}</button></div>`;
}

// ==================================================
// 04C. INTERACTIVE GRAMMAR LIBRARY
// Standard Koine Greek forms and original study notes.
// Keep chart content here, separate from screen logic.
// ==================================================

const cases = ['Nominative', 'Genitive', 'Dative', 'Accusative'];
const persons = ['First person', 'Second person', 'Third person'];

function nounChart(id, title, lemma, note, singular, plural) {
    return { id, category: 'nouns', title, lemma, note,
        columns: ['Case', 'Singular', 'Plural'],
        rows: cases.map((c, i) => [c, singular[i], plural[i]]) };
}

function verbChart(id, title, note, singular, plural, labels = persons) {
    return { id, category: 'verbs', title, lemma: 'λύω · release', note,
        columns: ['Person', 'Singular', 'Plural'],
        rows: labels.map((c, i) => [c, singular[i], plural[i]]) };
}

const grammarCharts = [
    nounChart('eta', 'First declension · Eta', 'φωνή · voice',
        'The singular endings follow the eta pattern. Articles help identify case and number.',
        ['ἡ φωνή', 'τῆς φωνῆς', 'τῇ φωνῇ', 'τὴν φωνήν'],
        ['αἱ φωναί', 'τῶν φωνῶν', 'ταῖς φωναῖς', 'τὰς φωνάς']),
    nounChart('alpha', 'First declension · Alpha', 'καρδία · heart',
        'After a vowel or rho, many first-declension nouns retain alpha in the singular.',
        ['ἡ καρδία', 'τῆς καρδίας', 'τῇ καρδίᾳ', 'τὴν καρδίαν'],
        ['αἱ καρδίαι', 'τῶν καρδιῶν', 'ταῖς καρδίαις', 'τὰς καρδίας']),
    nounChart('masculine', 'Second declension · Masculine', 'λόγος · word',
        'Notice the nominative singular -ος, genitive -ου and accusative -ον.',
        ['ὁ λόγος', 'τοῦ λόγου', 'τῷ λόγῳ', 'τὸν λόγον'],
        ['οἱ λόγοι', 'τῶν λόγων', 'τοῖς λόγοις', 'τοὺς λόγους']),
    nounChart('neuter', 'Second declension · Neuter', 'τέκνον · child',
        'Neuter nominative and accusative forms match, in both numbers.',
        ['τὸ τέκνον', 'τοῦ τέκνου', 'τῷ τέκνῳ', 'τὸ τέκνον'],
        ['τὰ τέκνα', 'τῶν τέκνων', 'τοῖς τέκνοις', 'τὰ τέκνα']),
    nounChart('third', 'Third declension · Feminine', 'σάρξ · flesh',
        'The stem σαρκ- appears in the genitive. The plural is included for pattern practice; its use is uncommon.',
        ['ἡ σάρξ', 'τῆς σαρκός', 'τῇ σαρκί', 'τὴν σάρκα'],
        ['αἱ σάρκες', 'τῶν σαρκῶν', 'ταῖς σαρξί(ν)', 'τὰς σάρκας']),
    verbChart('present-active', 'Present active indicative',
        'The present stem λυ- takes primary active endings.',
        ['λύω', 'λύεις', 'λύει'], ['λύομεν', 'λύετε', 'λύουσι(ν)']),
    verbChart('present-mp', 'Present middle/passive indicative',
        'Middle and passive forms share endings in the present. Context helps distinguish their meanings.',
        ['λύομαι', 'λύῃ', 'λύεται'], ['λυόμεθα', 'λύεσθε', 'λύονται']),
    verbChart('imperfect-active', 'Imperfect active indicative',
        'The augment ἐ- and secondary endings mark this past-tense form.',
        ['ἔλυον', 'ἔλυες', 'ἔλυε(ν)'], ['ἐλύομεν', 'ἐλύετε', 'ἔλυον']),
    verbChart('future-active', 'Future active indicative',
        'The future stem λυσ- takes primary active endings.',
        ['λύσω', 'λύσεις', 'λύσει'], ['λύσομεν', 'λύσετε', 'λύσουσι(ν)']),
    verbChart('aorist-active', 'First aorist active indicative',
        'The augment and -σα- pattern are useful clues to the first aorist.',
        ['ἔλυσα', 'ἔλυσας', 'ἔλυσε(ν)'], ['ἐλύσαμεν', 'ἐλύσατε', 'ἔλυσαν']),
    verbChart('perfect-active', 'Perfect active indicative',
        'Reduplication and the -κα- pattern are characteristic of this perfect form.',
        ['λέλυκα', 'λέλυκας', 'λέλυκε(ν)'], ['λελύκαμεν', 'λελύκατε', 'λελύκασι(ν)']),
    verbChart('present-imperative', 'Present active imperative',
        'These second- and third-person forms express commands.',
        ['λῦε', 'λυέτω'], ['λύετε', 'λυέτωσαν'], persons.slice(1)),
    verbChart('present-mp-imperative', 'Present middle/passive imperative',
        'Middle and passive imperatives share these present-tense forms.',
        ['λύου', 'λυέσθω'], ['λύεσθε', 'λυέσθωσαν'], persons.slice(1)),
    verbChart('aorist-imperative', 'First aorist active imperative',
        'The first aorist imperative has no indicative augment.',
        ['λῦσον', 'λυσάτω'], ['λύσατε', 'λυσάτωσαν'], persons.slice(1)),
    { id:'prepositions', category:'prepositions', title:'Common prepositions',
        lemma:'Preposition + case',
        note:'These are common glosses, not exhaustive definitions. The context determines the best translation.',
        columns:['Greek', 'Case', 'Common meaning'], fixedColumns:2,
        rows:[['ἀπό','Genitive','from, away from'],['ἐκ / ἐξ','Genitive','out of, from'],
            ['ἐν','Dative','in, by, with'],['σύν','Dative','with'],['εἰς','Accusative','into, toward'],
            ['διά','Genitive','through'],['διά','Accusative','because of'],
            ['μετά','Genitive','with'],['μετά','Accusative','after'],
            ['περί','Genitive','about, concerning'],['περί','Accusative','around'],
            ['πρός','Accusative','to, toward'],['ὑπό','Genitive','by (agent)'],['ὑπό','Accusative','under']] }
];

let grammarCategory = 'nouns';
let grammarId = 'masculine';
let grammarMode = 'reference';
let referenceReturn = 'chapter';
let parseSnapshot = null;
const currentChart = () => grammarCharts.find(c => c.id === grammarId);

// Each answer cell becomes a separate question in both practice modes.
let grammarReverse = false;
let grammarDeck = [], grammarQueue = [], grammarFlipped = false;
let grammarResults = null, grammarTarget = null, grammarMissed = new Set();
function resetGrammarPractice() {
    const chart = currentChart();
    grammarDeck = chart.rows.flatMap((row, r) => row.slice(chart.fixedColumns || 1).map((answer, i) => {
        const c = i + (chart.fixedColumns || 1);
        return { id: r + ':' + c, prompt: row.slice(0, chart.fixedColumns || 1).join(' · ') + ' · ' + chart.columns[c], answer };
    }));
    // Shuffle flashcards without changing the reference chart order.
    grammarQueue = [...grammarDeck];
    for (let i = grammarQueue.length - 1; i > 0; i--) {
        const j = Math.floor(Math.random() * (i + 1));
        [grammarQueue[i], grammarQueue[j]] = [grammarQueue[j], grammarQueue[i]];
    }
    grammarFlipped = false;
    grammarResults = null;
    grammarTarget = null;
    grammarMissed = new Set();
}

// Accept optional movable nu, and individual listed English glosses.
// Greek spelling and iota subscript are retained even in relaxed mode.
function grammarMatches(input, answer, greek) {
    const clean = value => {
        let text = value.normalize('NFD').toLowerCase();
        if (greek && !state.strict) text = text.replace(/[\u0300\u0301\u0342\u0313\u0314\u0308\u0304\u0306]/g, '');
        return text.normalize('NFC').replace(/ς/g, 'σ').trim().replace(/\s+/g, ' ');
    };
    let variants = greek ? [answer.replace(' (ν)', '(ν)').replace('(ν)', ''), answer.replace(' (ν)', '(ν)').replace('(ν)', 'ν')] : [answer, ...answer.split(',').map(x => x.trim())];
    if (!greek && answer === 'by (agent)') variants.push('by');
    return variants.some(v => clean(input) === clean(v));
}

function finishGrammarSession() {
    recordActivity('grammar');
    complete('reference:' + grammarId);
}

// English cues are illustrative glosses, not exhaustive translations.
function grammarEnglish(chart, card) {
    const [r,c] = card.id.split(':').map(Number);
    if (chart.category === 'prepositions') return card.answer;
    if (chart.category === 'nouns') {
        const word = {eta:['voice','voices'],alpha:['heart','hearts'],masculine:['word','words'],neuter:['child','children'],third:['flesh','fleshes']}[chart.id] || ['flesh','fleshes'];
        return ['the ','of the ','to/for the ','the '][r] + word[c-1];
    }
    const person = chart.rows[r][0];
    const subject = c === 1 ? ['I','you','he/she'][persons.indexOf(person)] : ['we','you (plural)','they'][persons.indexOf(person)];
    const third = person === 'Third person' && c === 1;
    if (chart.id.includes('imperative')) return (person === 'Third person' ? 'Let '+(c===1?'him/her':'them')+' ' : '') + (chart.id.includes('-mp-') ? 'be released' : 'release') + (person === 'Second person' ? '!' : '');
    if (chart.id === 'present-mp') return subject + (c===1 && person==='First person'?' am':third?' is':' are') + ' being released';
    if (chart.id === 'imperfect-active') return subject + (c===1 && person!=='Second person'?' was':' were') + ' releasing';
    if (chart.id === 'future-active') return subject + ' will release';
    if (chart.id === 'aorist-active') return subject + ' released';
    if (chart.id === 'perfect-active') return subject + (third?' has':' have') + ' released';
    return subject + (third?' releases':' release');
}
function renderGrammarCards() {
    const card = grammarQueue[0];
    if (!card) return `<section class="panel"><h2>Flashcards complete!</h2><p>${grammarDeck.length} forms reviewed · ${grammarMissed.size} needed another look.</p><button class="gold wide" data-action="grammar-reset">Study again</button></section>`;
    const chart = currentChart();
    const english = grammarEnglish(chart, card);
    const preposition = chart.category === 'prepositions';
    const greek = preposition ? chart.rows[Number(card.id.split(':')[0])][0] : card.answer;
    const clue = preposition ? chart.rows[Number(card.id.split(':')[0])][1] : card.prompt;
    const showGreek = grammarReverse !== grammarFlipped;
    return `<div class="direction-tabs">${[[false,'English → Greek'],[true,'Greek → English']].map(([v,label]) => `<button data-action="grammar-direction" data-value="${v}" class="${grammarReverse === v ? 'selected' : ''}" aria-pressed="${grammarReverse === v}">${label}</button>`).join('')}</div><div class="study-meta"><span>${grammarQueue.length} remaining</span><span>${grammarDeck.length - grammarQueue.length} / ${grammarDeck.length} marked known</span></div>
        <progress max="${grammarDeck.length}" value="${grammarDeck.length - grammarQueue.length}"></progress>
        <button class="panel dark wide grammar-flashcard" data-action="grammar-flip" aria-label="${grammarFlipped ? 'Show question' : 'Reveal answer'}">
            <span class="eyebrow">${grammarFlipped ? 'Answer' : grammarReverse ? 'Translate into English' : 'Translate into Greek'}</span>
            <span class="${showGreek ? 'greek' : 'grammar-card-question'}">${esc(showGreek ? greek : english)}</span><small>${esc(clue)}</small>${grammarFlipped && !preposition ? `<small>Lexical form: ${esc(chart.lemma)}</small>` : ''}
            <small>${grammarFlipped ? 'Tap to flip back' : 'Think of the answer, then tap to flip'}</small>
        </button>
        <div class="row"><button class="secondary" data-action="grammar-again" ${grammarFlipped ? '' : 'disabled'}>Study again</button><button class="gold" data-action="grammar-known" ${grammarFlipped ? '' : 'disabled'}>Got it</button></div>
        <p class="muted">Self-rated flashcards. Missed forms return to the end of the deck.</p>`;
}

function renderGrammarTable(chart, testing) {
    const fixed = chart.fixedColumns || 1;
    return `<div class="grammar-scroll"><table class="grammar-table ${testing ? 'grammar-test-table' : ''}">
        <caption class="sr-only">${esc(chart.title)}</caption><thead><tr>${chart.columns.map(c => `<th scope="col">${esc(c)}</th>`).join('')}</tr></thead>
        <tbody>${chart.rows.map((row,r) => `<tr>${row.map((value,c) => {
            if (c === 0) return `<th scope="row">${esc(value)}</th>`;
            if (c < fixed) return `<td>${esc(value)}</td>`;
            if (!testing) return `<td class="chart-answer" ${chart.category !== 'prepositions' ? 'lang="grc"' : ''}>${esc(value)}</td>`;
            const id = r + ':' + c, result = grammarResults?.[id];
            return `<td><input class="grammar-blank" name="${id}" aria-label="${esc(row.slice(0,fixed).join(' ') + ' ' + chart.columns[c])}" placeholder="…" autocomplete="off" autocapitalize="off" spellcheck="false" required ${chart.category !== 'prepositions' ? 'lang="grc"' : ''} ${result ? `readonly value="${esc(result.input)}"` : ''}>
                ${result ? `<small class="grammar-cell-result ${result.ok ? 'grammar-right' : 'grammar-wrong'}">${result.ok ? '✓ Correct' : '✗ ' + esc(value)}</small>` : ''}</td>`;
        }).join('')}</tr>`).join('')}</tbody></table></div>`;
}

function renderGrammarTest(chart) {
    const score = grammarResults ? Object.values(grammarResults).filter(r => r.ok).length : 0;
    const keys = Array.from('αβγδεζηθικλμνξοπρσςτυφχψω').concat(['́','̀','͂','̓','̔','ͅ','̈',' ']);
    return `<p class="muted">Fill every blank, including the article for nouns. ${chart.category === 'prepositions' ? 'Enter a listed common meaning.' : state.strict ? 'Accents and breathing marks required.' : 'Accents optional; iota subscript required.'}</p>
        <form id="grammar-test" class="panel grammar-panel">
            ${renderGrammarTable(chart,true)}
            ${!grammarResults && chart.category !== 'prepositions' ? `<details class="keyboard-wrap grammar-keys"><summary>Greek keyboard</summary><p class="muted">Select a blank before using the keys.</p><div class="keyboard">${keys.map(k => `<button type="button" data-action="grammar-key" data-value="${esc(k)}">${k === ' ' ? 'Space' : esc(k)}</button>`).join('')}<button type="button" data-action="grammar-erase">⌫</button></div></details>` : ''}
            <button class="wide" ${grammarResults ? 'disabled' : ''}>Check chart</button>
        </form>
        ${grammarResults ? `<div class="feedback ${score === grammarDeck.length ? 'is-correct' : 'needs-review'}" role="status"><h2>${score} / ${grammarDeck.length} correct</h2><p>${score === grammarDeck.length ? 'Excellent work!' : 'Review the correct forms under the missed answers.'}</p><p>${esc(chart.note)}</p></div><button class="gold wide" data-action="grammar-reset">Try again</button>` : ''}`;
}

function renderReference() {
    const chart = currentChart();
    return `
        <div class="study-top"><button class="link" data-action="leave-reference">← ${referenceReturn === 'parsing' ? 'Parsing' : referenceReturn === 'progress' ? 'Progress' : referenceReturn === 'practice' ? 'Practice' : 'Chapter'}</button><span>Grammar library</span></div>
        <div class="eyebrow">Learn · Grammar</div>
        <h1>Understand the patterns.</h1>
        <p class="muted">Study the chart, practice with cards, or test yourself.</p>
        <div class="direction-tabs" aria-label="Grammar category">
            ${[['nouns','Nouns'],['verbs','Verbs'],['prepositions','Prepositions']].map(([id,label]) => `<button data-action="grammar-category" data-value="${id}" class="${grammarCategory === id ? 'selected' : ''}" aria-pressed="${grammarCategory === id}">${label}</button>`).join('')}
        </div>
        <label for="grammar-chart">Choose a chart</label>
        <select id="grammar-chart">${grammarCharts.filter(c => c.category === grammarCategory).map(c => `<option value="${c.id}" ${c.id === grammarId ? 'selected' : ''}>${esc(c.title)}</option>`).join('')}</select>
        <div class="direction-tabs" aria-label="Chart mode">
            ${[['reference','Reference'],['flashcards','Flashcards'],['test','Fill in the blank']].map(([id,label]) => `<button data-action="grammar-mode" data-value="${id}" class="${grammarMode === id ? 'selected' : ''}" aria-pressed="${grammarMode === id}">${label}</button>`).join('')}
        </div>
        <section class="panel dark study-prompt"><div class="eyebrow">${esc(chart.title)}</div><div class="greek">${esc(grammarMode === 'flashcards' && !grammarReverse ? chart.lemma.split(' · ').pop() : chart.lemma)}</div></section>
        ${grammarMode === 'flashcards' ? renderGrammarCards() : grammarMode === 'test' ? renderGrammarTest(chart) : `<section class="panel grammar-panel">${renderGrammarTable(chart,false)}</section><div class="panel grammar-note"><h2>Remember the pattern</h2><p>${esc(chart.note)}</p></div><div class="row"><button data-action="grammar-mode" data-value="flashcards">Study flashcards</button><button class="gold" data-action="grammar-mode" data-value="test">Test yourself</button></div>`}
        <p class="muted grammar-disclaimer">Sample grammar library · standard forms and original explanations.</p>`;
}

// Track the selected blank for the optional on-screen Greek keyboard.
document.addEventListener('focusin', e => {
    if (e.target.matches('.grammar-blank')) grammarTarget = e.target;
});

// ==================================================
// 04D. STUDY ACTIVITY AND PROGRESS DASHBOARD
// Existing lifetime totals are retained. New daily data
// starts with this release; earlier dates are unknown.
// ==================================================

function dayKey(date = new Date()) {
    return [date.getFullYear(), String(date.getMonth() + 1).padStart(2,'0'), String(date.getDate()).padStart(2,'0')].join('-');
}
const trackingToday = dayKey();
if (!state.trackingStart) state.trackingStart = trackingToday;
if (!state.activityLog || typeof state.activityLog !== 'object' || Array.isArray(state.activityLog)) state.activityLog = {};
save();

function recordActivity(skill, correct = null) {
    const day = dayKey();
    const record = state.activityLog[day] || (state.activityLog[day] = {});
    const item = record[skill] || (record[skill] = { count:0, correct:0 });
    item.count++;
    if (correct === true) item.correct++;
}

function skillTotals(skill) {
    return Object.values(state.activityLog).reduce((total, day) => ({
        count: total.count + (day[skill]?.count || 0),
        correct: total.correct + (day[skill]?.correct || 0)
    }), {count:0, correct:0});
}
function dayTotal(day) {
    return Object.values(state.activityLog[day] || {}).reduce((n, item) => n + item.count, 0);
}
function recentDays() {
    return Array.from({length:7}, (_,i) => {
        const date = new Date();
        date.setDate(date.getDate() - (6-i));
        const key = dayKey(date);
        return { key, label:date.toLocaleDateString('en-US',{weekday:'short'}), count:key < state.trackingStart ? null : dayTotal(key) };
    });
}
function renderProgress() {
    const known = lexemes.filter(w => state.known.includes(w.id)).length;
    const total = lexemes.length;
    const unknown = total-known;
    const percent = total ? Math.round(known/total*100) : 0;
    const accuracy = state.attempts ? Math.round(state.correct/state.attempts*100) : null;
    const days = recentDays();
    const peak = Math.max(1, ...days.map(d => d.count || 0));
    const weekCount = days.reduce((n,d) => n + (d.count || 0),0);
    const skills = [['translation','Translation','translation'],['parsing','Parsing','parsing'],['grammar-test','Grammar blanks','reference'],['vocab-quiz','Vocabulary quiz','practice'],['spelling','Greek spelling','spelling']];
    const chaptersStarted = chapters.filter(c => state.completed.some(k => k.startsWith(c.ch+':')) || lexemes.some(w => w.merkle_chapter === c.ch && state.known.includes(w.id)));
    return `
        <div class="eyebrow">Your study journey</div>
        <h1>A clearer picture of your growth.</h1>
        <p class="muted">Small steps add up. Here is your progress on this device.</p>
        <div class="metric-grid">
            <div class="panel metric"><small>Words marked known</small><strong>${known}<span> / ${total}</span></strong><progress value="${known}" max="${Math.max(total,1)}" aria-label="Words marked known"></progress><small>${percent}% of available words</small></div>
            <div class="panel metric"><small>Lifetime answer accuracy</small><strong>${accuracy === null ? '—' : accuracy+'%'}</strong><small>${state.attempts} graded ${state.attempts === 1 ? 'attempt' : 'attempts'}</small></div>
            <div class="panel metric"><small>Activities completed</small><strong>${state.completed.length}</strong><small>Distinct activities</small></div>
            <div class="panel metric"><small>Chapters with recorded progress</small><strong>${chaptersStarted.length}<span> / ${chapters.length}</span></strong></div>
        </div>
        <section class="panel"><div class="study-meta"><h2>A little, every day</h2><span>Last 7 days</span></div><p class="muted">${weekCount} recorded study actions</p>
            <div class="week-chart" role="group" aria-label="Daily study actions in the last seven days">${days.map(d => `<div class="day-column" aria-label="${d.key}: ${d.count === null ? 'Not tracked' : d.count+' actions'}"><span class="day-count">${d.count === null ? '—' : d.count}</span><div class="day-track"><div class="day-bar ${d.count === null ? 'untracked' : ''}" style="height:${d.count === null ? 100 : d.count === 0 ? 0 : d.count/peak*100}%"></div></div><small>${d.label}</small></div>`).join('')}</div>
            <p class="muted grammar-disclaimer">Counts flashcard ratings, graded answers and completed chart reviews. — means not tracked before this update.</p>
        </section>
        <section class="panel"><h2>Practice accuracy</h2><p class="muted">By skill, since this update</p>
            ${skills.map(([id,label,target]) => { const s = skillTotals(id); const p = s.count ? Math.round(s.correct/s.count*100) : 0; return `<div class="skill-row"><div class="study-meta"><strong>${label}</strong><span>${s.count ? p+'% · '+s.count+(s.count === 1 ? ' attempt' : ' attempts') : 'Not yet practiced'}</span></div><progress max="100" value="${p}" aria-label="${label} accuracy"></progress>${id === 'vocab-quiz' ? '<button class="link" data-action="start-quiz">Practice vocabulary →</button>' : target === 'spelling' ? '<button class="link" data-action="smart-config" data-value="spelling">Practice spelling →</button>' : target === 'translation' ? '<button class="link" data-action="translation">Practice translation →</button>' : target === 'reference' ? btn('Practice grammar charts →','reference','link') : btn('Practice parsing →','parsing','link')}</div>`; }).join('')}
            <div class="skill-row"><strong>Grammar practice sessions</strong><p>${skillTotals('grammar').count} ${skillTotals('grammar').count === 1 ? 'session' : 'sessions'} completed</p><button class="link" data-go="reference">Open grammar library →</button></div>
        </section>
        <section class="panel"><h2>Chapter breakdown</h2><p class="muted">Vocabulary marked known in each chapter</p><div class="chapter-breakdown">${chapters.map(c => { const words = lexemes.filter(w => w.merkle_chapter === c.ch); const mastered = words.filter(w => state.known.includes(w.id)).length; return `<button class="chapter chapter-progress" data-ch="${c.ch}"><span>Chapter ${c.ch} · ${esc(c.title)}</span><small>${mastered} / ${words.length} words</small><progress max="${Math.max(1,words.length)}" value="${mastered}" aria-label="Chapter ${c.ch} words known"></progress></button>`; }).join('')}</div></section>
        <section class="panel review"><h2>Strengthen what you know</h2><p>${unknown ? unknown+' words are not yet marked known.' : 'Every available word is marked known.'}</p><button class="wide" data-action="review" ${unknown ? '' : 'disabled'}>Review ${unknown} words →</button></section>`;
}

// 04E. VOCABULARY — flashcards and four-choice quiz
let vocabMode = 'cards', vocabReverse = false;
let quizQueue = [], quizOptions = [], quizSelected = null, quizScore = 0, quizTotal = 0, quizMissed = [];
function shuffled(items) {
    const copy = [...items];
    for (let i = copy.length - 1; i > 0; i--) {
        const j = Math.floor(Math.random() * (i + 1));
        [copy[i], copy[j]] = [copy[j], copy[i]];
    }
    return copy;
}
function quizText(word) { return vocabReverse ? word.greek : word.gloss; }
function glossParts(word) { return word.gloss.toLowerCase().split(/[,;/]/).map(x => x.trim()); }
function greekHead(word) { return normalize(word.greek.split(',')[0], true); }
function prepareQuiz() {
    quizSelected = null;
    const word = lexemes.find(w => w.id === quizQueue[0]);
    if (!word) { quizOptions = []; return; }
    const seen = new Set([normalize(quizText(word), vocabReverse)]);
    const heads = new Set([greekHead(word)]);
    const meanings = new Set(glossParts(word));
    const distractors = [];
    // Prefer chapter vocabulary; use other chapters only to fill the four choices.
    for (const candidate of [...shuffled(vocab()), ...shuffled(lexemes)]) {
        const key = normalize(quizText(candidate), vocabReverse);
        const head = greekHead(candidate);
        const parts = glossParts(candidate);
        if (seen.has(key) || heads.has(head) || parts.some(x => meanings.has(x))) continue;
        seen.add(key); heads.add(head); parts.forEach(x => meanings.add(x));
        distractors.push(candidate);
        if (distractors.length === 3) break;
    }
    quizOptions = distractors.length === 3 ? shuffled([word, ...distractors]) : [];
}
function startQuiz(ids = (review ? due() : vocab()).map(w => w.id)) {
    quizQueue = shuffled(ids); quizTotal = quizQueue.length;
    quizScore = 0; quizMissed = []; prepareQuiz();
}
function renderVocabulary() {
    const tabs = `<div class="direction-tabs" aria-label="Vocabulary mode"><button data-action="vocab-mode" data-value="cards" aria-pressed="${vocabMode === 'cards'}" class="${vocabMode === 'cards' ? 'selected' : ''}">Flashcards</button><button data-action="vocab-mode" data-value="quiz" aria-pressed="${vocabMode === 'quiz'}" class="${vocabMode === 'quiz' ? 'selected' : ''}">Four-choice quiz</button></div>`;
    const direction = `<div class="direction-tabs" aria-label="Vocabulary direction">${[[false,'Greek → English'],[true,'English → Greek']].map(([v,label]) => `<button data-action="vocab-direction" data-value="${v}" class="${vocabReverse === v ? 'selected' : ''}" aria-pressed="${vocabReverse === v}">${label}</button>`).join('')}</div>`;
    return `<div class="eyebrow">Vocabulary · ${review ? 'Review' : 'Chapter ' + state.chapter}</div><h1>Make the words your own.</h1>${tabs}${direction}${vocabMode === 'quiz' ? renderVocabularyQuiz() : renderVocabularyCards()}`;
}
function renderVocabularyCards() {
    let w = lexemes.find(x => x.id === queue[0]);
    return `<p>${review ? 'Review deck' : 'Chapter ' + state.chapter} · ${queue.length} remaining</p>${w ? `<button class="panel dark wide greek" style="min-height:190px" data-action="flip">${esc((vocabReverse !== flip) ? w.gloss : w.greek)}<small style="display:block;font:14px system-ui">${flip ? esc(w.note || w.pos) : 'Tap to reveal'}</small></button><div class="row"><button data-action="again" ${flip ? '' : 'disabled'}>Study again</button><button class="gold" data-action="known" ${flip ? '' : 'disabled'}>Got it</button></div>` : `<div class="panel">Session complete. ${btn('Return to practice', 'practice')}</div>`}`;
}
function renderVocabularyQuiz() {
    const word = lexemes.find(w => w.id === quizQueue[0]);
    if (!word) return `<section class="panel"><h2>${quizTotal ? 'Quiz complete!' : 'No words available'}</h2><p>${quizScore} / ${quizTotal} correct</p>${quizMissed.length ? '<button class="gold wide" data-action="quiz-retry">Retry missed words</button>' : ''}<button class="secondary wide" data-action="quiz-restart">Start again</button></section>`;
    if (!quizOptions.length) return `<div class="panel">Not enough distinct choices for this word.<button class="wide" data-action="quiz-skip">Skip word</button></div>`;
    return `<div class="study-meta"><span>Question ${quizTotal - quizQueue.length + 1} of ${quizTotal}</span><span>${quizScore} correct</span></div><progress max="${quizTotal}" value="${quizTotal - quizQueue.length}"></progress>
    <div class="panel dark study-prompt"><div class="eyebrow">${vocabReverse ? 'Choose the Greek word' : 'Choose the English meaning'}</div><div class="${vocabReverse ? '' : 'greek'}">${esc(vocabReverse ? word.gloss : word.greek)}</div></div>
    <div class="quiz-options">${quizOptions.map((option,i) => `<button class="quiz-choice ${quizSelected !== null && option.id === word.id ? 'quiz-correct' : quizSelected === i ? 'quiz-wrong' : ''}" data-action="quiz-answer" data-value="${i}" ${quizSelected !== null ? 'disabled' : ''}><small>${'ABCD'[i]}</small><span ${vocabReverse ? 'lang="grc" class="quiz-greek"' : ''}>${esc(quizText(option))}</span></button>`).join('')}</div>
    ${quizSelected === null ? '' : `<div class="feedback" role="status"><strong>${quizOptions[quizSelected].id === word.id ? 'Correct!' : 'Not quite — correct answer:'}</strong><p>${esc(word.greek)} · ${esc(word.gloss)}</p></div><button class="gold wide" data-action="quiz-next">Next question →</button>`}`;
}

// 05. TRANSLATION ANSWER NORMALIZATION
function normalize(s, greek = false) { let v = s.normalize('NFD').toLowerCase(); if (greek && !state.strict)
    v = v.replace(/\p{M}/gu, ''); return v.normalize('NFC').replace(/[.,!?;··:’']/gu, '').replace(/ς/g, 'σ').replace(/\s+/g, ' ').trim(); }
// 06. BUTTON AND NAVIGATION EVENTS
document.addEventListener('click', e => { let b = e.target.closest('button'); if (!b || b.disabled)
    return; if (b.dataset.go) {
    go(b.dataset.go);
    return;
} if (b.dataset.ch) {
    state.chapter = Number(b.dataset.ch);
    save();
    go('chapter');
    return;
} if (b.dataset.key !== undefined) {
    let a = $('#answer');
    if (!a || a.readOnly) return;
    a.setRangeText(b.dataset.key, a.selectionStart, a.selectionEnd, 'end');
    a.focus();
    return;
} switch (b.dataset.action) {
    case 'start-quiz':
        startCards(); vocabMode = 'quiz'; startQuiz(); render(); break;
    case 'vocab-mode':
        if (vocabMode !== b.dataset.value) {
            vocabMode = b.dataset.value; flip = false;
            if (vocabMode === 'quiz') startQuiz();
        }
        render(); break;
    case 'vocab-direction':
        if (vocabReverse !== (b.dataset.value === 'true')) {
            vocabReverse = b.dataset.value === 'true'; flip = false;
            if (vocabMode === 'quiz') startQuiz();
        }
        render(); break;
    case 'quiz-answer': {
        if (page !== 'cards' || vocabMode !== 'quiz' || quizSelected !== null) break;
        const index = Number(b.dataset.value), option = quizOptions[index];
        if (!option) break;
        quizSelected = index;
        const ok = option.id === quizQueue[0];
        if (ok) quizScore++; else quizMissed.push(quizQueue[0]);
        state.attempts++; state.correct += Number(ok);
        trackQuestion(vocabReviewQuestion(lexemes.find(w => w.id === quizQueue[0]),vocabReverse,quizOptions), ok); recordActivity('vocab-quiz', ok); save(); render(); break;
    }
    case 'quiz-next':
        if (quizSelected === null) break;
        quizQueue.shift();
        if (!quizQueue.length && !review) complete(state.chapter + ':vocab-quiz');
        prepareQuiz(); render(); break;
    case 'quiz-skip':
        if (quizOptions.length) break;
        quizQueue.shift(); quizTotal--; prepareQuiz(); render(); break;
    case 'quiz-retry': startQuiz(quizMissed); render(); break;
    case 'quiz-restart': startQuiz(); render(); break;
    case 'grammar-direction':
        grammarReverse = b.dataset.value === 'true'; grammarFlipped = false; render(); break;
    case 'leave-reference': {
        const snapshot = referenceReturn === 'parsing' ? parseSnapshot : null;
        go(referenceReturn);
        if (snapshot) {
            const form = $('#parse');
            snapshot.values.forEach(([name,value,disabled]) => {
                const el = form.elements.namedItem(name);
                el.value = value;
                el.disabled = disabled;
            });
            form.querySelector('button').disabled = snapshot.graded;
            $('#feedback').innerHTML = snapshot.feedback;
            $('[data-action="next-parse"]').hidden = snapshot.nextHidden;
            screen.scrollTop = snapshot.scroll;
        }
        parseSnapshot = null;
        break;
    }
    case 'grammar-category':
        grammarCategory = b.dataset.value;
        grammarId = grammarCharts.find(c => c.category === grammarCategory).id;
        resetGrammarPractice();
        render();
        break;
    case 'grammar-mode':
        if (grammarMode !== b.dataset.value) {
            grammarMode = b.dataset.value;
            resetGrammarPractice();
            render();
        }
        break;
    case 'grammar-flip':
        if (grammarMode !== 'flashcards' || !grammarQueue.length) break;
        grammarFlipped = !grammarFlipped;
        render();
        break;
    case 'grammar-again':
    case 'grammar-known':
        if (grammarMode !== 'flashcards' || !grammarFlipped || !grammarQueue.length) break;
        if (b.dataset.action === 'grammar-again') {
            trackQuestion(grammarQuestion(currentChart(),grammarQueue[0]),false); save(); grammarMissed.add(grammarQueue[0].id);
            grammarQueue.push(grammarQueue.shift());
        } else {
            trackQuestion(grammarQuestion(currentChart(),grammarQueue[0]),true); save(); grammarQueue.shift();
        }
        grammarFlipped = false;
        if (!grammarQueue.length) finishGrammarSession();
        render();
        break;
    case 'grammar-key':
    case 'grammar-erase': {
        const input = grammarTarget;
        if (!input || !input.isConnected || input.readOnly) break;
        const start = input.selectionStart, end = input.selectionEnd;
        const erase = b.dataset.action === 'grammar-erase';
        input.setRangeText(erase ? '' : b.dataset.value, erase && start === end ? Math.max(0,start-1) : start, end, 'end');
        input.focus();
        break;
    }
    case 'grammar-reset':
        resetGrammarPractice();
        render();
        break;
    case 'set-ge':
    case 'set-eg':
        if (reverse !== (b.dataset.action === 'set-eg')) {
            reverse = b.dataset.action === 'set-eg';
            render();
        }
        break;
    case 'erase-key': {
        const a = $('#answer');
        if (!a || a.readOnly) break;
        const start = a.selectionStart, end = a.selectionEnd;
        a.setRangeText('', start === end ? Math.max(0, start - 1) : start, end, 'end');
        a.focus();
        break;
    }
    case 'parse-verb':
    case 'parse-noun':
        parseKind = b.dataset.action === 'parse-verb' ? 'verb' : 'noun';
        parseIndex = 0;
        render();
        break;
    case 'next-parse':
        if (++parseIndex >= parseDeck().length) {
            complete('sample:parsing-' + parseKind);
            parseIndex = 0;
            go('practice');
        } else { render(); screen.scrollTop = 0; }
        break;
    case 'retry-parse':
        render();
        break;
    case 'guest':
        state.name = 'Guest';
        save();
        go('home');
        break;
    case 'logout':
        state.name = '';
        save();
        go('login');
        break;
    case 'cards':
        startCards();
        break;
    case 'review':
        startCards(true);
        break;
    case 'flip':
        flip = !flip;
        render();
        break;
    case 'again':
        if (!flip || !queue.length) break;
        recordActivity('cards'); trackQuestion(vocabReviewQuestion(lexemes.find(w=>w.id===queue[0]),vocabReverse), false);
        save();
        queue.push(queue.shift());
        flip = false;
        render();
        break;
    case 'known': {
        if (!flip || !queue.length) break;
        recordActivity('cards');
        let id = queue.shift(); trackQuestion(vocabReviewQuestion(lexemes.find(w=>w.id===id),vocabReverse), true);
        if (!state.known.includes(id))
            state.known.push(id);
        flip = false;
        if (!queue.length && !review)
            complete(state.chapter + ':cards');
        save();
        render();
        break;
    }
    case 'direction':
        reverse = !reverse;
        flip = false;
        render();
        break;
    case 'translation':
        idx = 0;
        go('translation');
        break;
    case 'hint':
        if (!$('#answer').readOnly)
            $('#feedback').textContent = prompts()[idx][3];
        break;
    case 'next':
        if (++idx >= prompts().length) {
            complete(state.chapter + ':translation');
            go('chapter');
        }
        else
            render();
        break;
} });
// Chart selector — use delegation because screen content is rendered dynamically.
document.addEventListener('change', e => {
    if (e.target.id !== 'grammar-chart') return;
    const chart = grammarCharts.find(c => c.id === e.target.value && c.category === grammarCategory);
    if (!chart) return;
    grammarId = chart.id;
    resetGrammarPractice();
    render();
    $('#grammar-chart').focus({preventScroll:true});
});
// 07. FORM SUBMISSION AND GRADING
document.addEventListener('submit', e => { e.preventDefault(); let f = e.target, d = new FormData(f); if (f.id === 'grammar-test') {
    if (grammarMode !== 'test' || grammarResults) return;
    if (grammarDeck.some(card => !String(d.get(card.id) || '').trim())) return;
    grammarResults = {};
    for (const card of grammarDeck) {
        const input = String(d.get(card.id));
        const ok = grammarMatches(input, card.answer, currentChart().category !== 'prepositions');
        grammarResults[card.id] = {input, ok};
        state.attempts++;
        state.correct += Number(ok);
        trackQuestion(grammarQuestion(currentChart(),card),ok); recordActivity('grammar-test', ok);
    }
    finishGrammarSession();
    render();
    $('.grammar-test-table').scrollIntoView({block:'nearest'});
    return;
} if (f.id === 'profile' || f.id === 'settings') {
    state.name = String(d.get('name')).trim() || 'Guest';
    if (f.id === 'settings')
        state.strict = d.has('strict');
    save();
    go(f.id === 'profile' ? 'home' : 'settings');
} if (f.id === 'translate') {
    if ($('#answer').readOnly)
        return;
    let p = prompts()[idx], answers = reverse ? [p[1]] : p[2], ok = answers.some(a => normalize(a, reverse) === normalize($('#answer').value, reverse));
    state.attempts++;
    state.correct += Number(ok);
    trackQuestion(translationQuestion(p,reverse),ok); recordActivity('translation', ok);
    save();
    $('#feedback').innerHTML = `<div class="feedback ${ok ? 'is-correct' : 'needs-review'}"><strong>${ok ? 'Correct!' : 'Compare with the model answer'}</strong><p>${esc(answers.join(' / '))}</p>${esc(p[3])}</div>`;
    f.querySelector('button:not([type])').disabled = true;
    f.querySelector('textarea').readOnly = true;
    f.querySelectorAll('[data-key], [data-action=erase-key], [data-action=hint]').forEach(b => b.disabled = true);
    $('[data-action="next"]').hidden = false;
} if (f.id === 'parse') {
    if (f.querySelector('button').disabled)
        return;
    const p = currentParse();
    const expected = Object.entries(p.answer);
    const score = expected.filter(([k,v]) => d.get(k) === v).length;
    state.attempts++;
    state.correct += Number(score === expected.length);
    trackQuestion(parseQuestion(p),score === expected.length); recordActivity('parsing', score === expected.length);
    save();
    $('#feedback').innerHTML = `
        <div class="feedback ${score === expected.length ? 'is-correct' : 'needs-review'}">
            <strong>${score}/${expected.length} correct</strong>
            ${expected.map(([k,v]) => `<div class="grade-line"><span>${d.get(k) === v ? '✓' : '✗'} ${k}</span><strong>${esc(v)}</strong></div>`).join('')}
            <p><strong>${p.meaning}</strong></p><p>${p.note}</p>
            <button type="button" class="secondary wide" data-action="retry-parse">Try again</button>
        </div>`;
    f.querySelectorAll('button, select').forEach(el => el.disabled = true);
    $('[data-action="next-parse"]').hidden = false;
} });
// 08. SMART STUDY — sample curriculum, review schedule and mixed exams
const chartChapter = {eta:2,alpha:2,masculine:3,neuter:3,third:14,'present-active':5,'present-mp':5,'imperfect-active':6,'future-active':10,'aorist-active':11,'perfect-active':15,'present-imperative':23,'present-mp-imperative':23,'aorist-imperative':23,prepositions:8};
if (!state.smart || typeof state.smart !== 'object') state.smart = {};
const intervals = [1,3,7,14,30];
function vocabQuestion(w) {
    if (!w) return null;
    const head = w.greek.split(',')[0].trim();
    return {id:'word:'+w.id,skill:'spelling',chapter:w.merkle_chapter,prompt:w.gloss+' · '+w.pos,answers:head.split(/\s*\/\s*/).filter(Boolean),greek:true,note:w.note||''};
}
function vocabReviewQuestion(w,rev=false,options=null) {
    if (!w) return null;
    const text=x=>rev?x.greek:x.gloss;
    return {id:'recognition:'+w.id+':'+rev,skill:'vocab-quiz',chapter:w.merkle_chapter,prompt:rev?w.gloss:w.greek,answers:[text(w)],greek:rev,note:w.note||'',...(options?.length===4?{choices:shuffled(options.map(text))}:{})};
}
function translationQuestion(p, rev=false) {return {id:'translation:'+p[0]+':'+p[1]+':'+rev,skill:'translation',chapter:p[0],prompt:rev?p[2][0]:p[1],answers:rev?[p[1]]:p[2],greek:rev,note:p[3]};}
function grammarQuestion(chart,card) {return {id:'grammar:'+chart.id+':'+card.id,skill:'grammar-test',chapter:chartChapter[chart.id],prompt:chart.title+' · '+chart.lemma+' · '+card.prompt,answers:[card.answer],greek:chart.category!=='prepositions',note:chart.note};}
function parseQuestion(p) {return {id:'parse:'+p.word,skill:'parsing',chapter:({'ἐλύσαμεν':11,'λύεις':5,'τοῦ λόγου':3,'τὰ τέκνα':3})[p.word],prompt:p.word+' · '+p.lemma,fields:p.answer,answers:[Object.entries(p.answer).map(([k,v])=>k+': '+v).join('; ')],greek:false,note:p.note};}
function trackQuestion(q,ok) {
    if (!q) return;
    const old=state.smart[q.id]||{streak:0,misses:0,attempts:0};
    const streak=ok?old.streak+1:0;
    const next=new Date(); next.setDate(next.getDate()+(ok?intervals[Math.min(streak-1,intervals.length-1)]:0));
    state.smart[q.id]={q,streak,misses:old.misses+Number(!ok),attempts:old.attempts+1,lastCorrect:ok,due:dayKey(next)};
}
function smartRecords(missed=false) {return Object.values(state.smart).filter(r=>r.q && (missed ? r.lastCorrect===false : r.due<=dayKey())).sort((a,b)=>a.due.localeCompare(b.due)||b.misses-a.misses);}
function dailyPanel(){const n=smartRecords().length;return `<section class="panel dark"><div class="eyebrow">Your daily rhythm</div><h2>Today's study plan</h2><p>${n?`${n} items due for review. Start with the material you struggled with.`:'No scheduled reviews due. Learn new words or take a practice exam.'}</p><button class="gold wide" data-action="smart-daily">${n?'Start due review':'Start spelling practice'} →</button></section>`;}
function advancedPanel(){return `<section class="panel"><h2>Smart study</h2><p>${smartRecords().length} due · ${smartRecords(true).length} unresolved mistakes</p><button class="wide" data-action="smart-config" data-value="spelling">Spelling / multi-chapter practice</button><button class="secondary wide" data-action="smart-config" data-value="exam">Build a practice exam</button><button class="secondary wide" data-action="smart-config" data-value="review">Mistake bank & scheduled reviews</button></section>`;}
let advancedMode='spelling', advancedSession=null, advancedMessage='';
const skillNames={'spelling':'Greek spelling','translation':'Translation','parsing':'Parsing','grammar-test':'Grammar forms','vocab-quiz':'Vocabulary recognition'};
function questionPool(lo,hi,skills){
    const within=q=>q&&q.chapter>=lo&&q.chapter<=hi;
    const result=[];
    if(skills.includes('spelling')) result.push(...lexemes.filter(w=>w.pos!=='article'&&/^[\p{Script=Greek}\p{M}]+$/u.test(w.greek.split(',')[0].trim())).map(vocabQuestion));
    if(skills.includes('translation')) result.push(...entries.map(p=>translationQuestion(p)));
    if(skills.includes('parsing')) result.push(...parsingSamples.map(parseQuestion));
    if(skills.includes('grammar-test')) for(const c of grammarCharts) c.rows.forEach((r,i)=>r.slice(c.fixedColumns||1).forEach((a,j)=>{const col=j+(c.fixedColumns||1);result.push(grammarQuestion(c,{id:i+':'+col,prompt:r.slice(0,c.fixedColumns||1).join(' · ')+' · '+c.columns[col],answer:a}));}));
    if(skills.includes('vocab-quiz')) for(const w of lexemes){
        const distractors=shuffled(lexemes.filter(x=>x.id!==w.id&&x.greek!==w.greek&&!glossParts(x).some(g=>glossParts(w).includes(g))));
        const options=[w.gloss]; for(const x of distractors){if(!options.includes(x.gloss)) options.push(x.gloss);if(options.length===4)break;}
        if(options.length===4)result.push({id:'recognition:'+w.id+':false',skill:'vocab-quiz',chapter:w.merkle_chapter,prompt:w.greek,answers:[w.gloss],choices:shuffled(options),greek:false,note:w.note||''});
    }
    return result.filter(within);
}
function startAdvanced(items,exam=false,minutes=0){advancedSession={items,index:0,results:[],exam,deadline:minutes?Date.now()+minutes*60000:0,finished:false}; advancedMessage='';go('advanced');}
function answerMatches(q,value){return q.choices?q.answers.includes(value):q.skill==='translation'?q.answers.some(a=>normalize(a,q.greek)===normalize(value,q.greek)):q.answers.some(a=>grammarMatches(value,a,q.greek));}
function advancedKeyboard(){return `<details class="keyboard-wrap" open><summary>Greek keyboard</summary><div class="keyboard">${Array.from('αβγδεζηθικλμνξοπρσςτυφχψω').concat(['́','̀','͂','̓','̔','ͅ',' ']).map(k=>`<button type="button" data-key="${esc(k)}">${k===' '?'Space':esc(k)}</button>`).join('')}<button type="button" data-action="erase-key">⌫</button></div></details>`;}
function renderAdvanced(){
    const s=advancedSession;
    if(!s){
        if(advancedMode==='review'){const due=smartRecords(), missed=smartRecords(true);return `<h1>Review what matters.</h1><section class="panel"><h2>Scheduled review</h2><p>${due.length} items due today.</p><button class="wide" data-action="smart-due" ${due.length?'':'disabled'}>Review due items</button></section><section class="panel"><h2>Mistake bank</h2><p>${missed.length} unresolved mistakes.</p><button class="gold wide" data-action="smart-missed" ${missed.length?'':'disabled'}>Practice mistakes</button>${missed.map(r=>`<p class="smart-mistake">${esc(r.q.prompt)} <small>· ${r.misses} missed</small></p>`).join('')}</section>${btn('Back to practice','practice','secondary wide')}`;}
        const opts=chapters.map(c=>`<option value="${c.ch}">${c.ch} · ${esc(c.title)}</option>`).join('');
        return `<div class="eyebrow">${advancedMode==='exam'?'Exam preparation':'Vocabulary practice'}</div><h1>${advancedMode==='exam'?'Build your practice exam.':'Recall the Greek word.'}</h1><form id="smart-setup" class="panel"><div class="smart-grid"><label>From chapter<select name="lo">${opts}</select></label><label>Through chapter<select name="hi">${opts.replace('value="'+state.chapter+'"','value="'+state.chapter+'" selected')}</select></label></div>${advancedMode==='exam'?Object.entries(skillNames).map(([k,v])=>`<label class="smart-check"><input type="checkbox" name="skill" value="${k}" checked> ${v}</label>`).join(''):''}<label>Question limit<select name="count"><option>10</option><option>25</option><option>50</option></select></label>${advancedMode==='exam'?'<label>Time limit<select name="minutes"><option value="0">Untimed</option><option value="10">10 minutes</option><option value="25">25 minutes</option><option value="50">50 minutes</option></select></label>':''}<p class="muted">Only available sample questions are used; shorter sessions are possible.</p><button class="wide">Begin ${advancedMode==='exam'?'exam':'practice'}</button><p role="alert">${esc(advancedMessage)}</p></form>`;
    }
    if(s.finished||s.index>=s.items.length){const correct=s.results.filter(r=>r.ok).length;return `<h1>Session complete.</h1><section class="panel dark"><h2>${correct} / ${s.items.length} correct</h2><p>${Math.round(correct/Math.max(1,s.items.length)*100)}% · ${s.results.length} answered</p></section><section class="panel"><h2>Review your answers</h2>${s.items.map((q,i)=>{const r=s.results[i];return `<div class="smart-mistake"><strong>${r?.ok?'✓':'✗'} ${esc(q.prompt)}</strong><p>Your answer: ${esc(r?.value||'Unanswered')}</p><p>Expected: ${esc(q.answers.join(' / '))}</p></div>`;}).join('')}</section><button class="gold wide" data-action="smart-retry" ${correct===s.items.length?'disabled':''}>Retry missed questions</button><button class="secondary wide" data-action="smart-exit">New session</button>`;}
    const q=s.items[s.index], r=s.results[s.index];
    const inputs=q.fields?Object.keys(q.fields).map(k=>`<label>${esc(k)}<select name="field-${esc(k)}" required ${r?'disabled':''}><option value="">Choose…</option>${[...new Set([...parseOptions[k]||[],q.fields[k]])].map(v=>`<option ${r?.fields?.[k]===v?'selected':''}>${esc(v)}</option>`).join('')}</select></label>`).join(''):q.choices?q.choices.map(v=>`<label class="smart-check"><input type="radio" name="response" value="${esc(v)}" required ${r?'disabled':''} ${r?.value===v?'checked':''}> ${esc(v)}</label>`).join(''):`<label for="answer">Your answer</label><textarea id="answer" name="response" required ${r?'readonly':''}>${esc(r?.value||'')}</textarea>${q.greek&&!r?advancedKeyboard():''}`;
    return `<div class="eyebrow">${s.exam?'Practice exam':skillNames[q.skill]||'Smart review'}</div><div class="study-meta"><span>${s.index+1} / ${s.items.length}</span><span id="smart-clock" aria-live="off"></span></div><progress max="${s.items.length}" value="${s.index}"></progress><section class="panel dark study-prompt"><h2>${esc(q.prompt)}</h2></section><form id="smart-answer" class="panel">${inputs}${r?'':`<button class="wide">${s.exam?'Submit & continue':'Check answer'}</button>`}</form>${r?`<div class="feedback ${r.ok?'is-correct':'needs-review'}"><strong>${r.ok?'Correct!':'Review this answer'}</strong><p>${esc(q.answers.join(' / '))}</p><p>${esc(q.note)}</p></div><button class="gold wide" data-action="smart-next">Next →</button>`:''}<button class="secondary wide" data-action="smart-finish">Finish session</button>`;
}
function finishAdvanced(){if(!advancedSession||advancedSession.finished)return;advancedSession.finished=true;if(advancedSession.results.length===advancedSession.items.length && advancedSession.items.length) complete('smart:'+(advancedSession.exam?'exam':'practice'));save();render();}
document.addEventListener('click',e=>{const b=e.target.closest('button');if(!b||b.disabled)return;const a=b.dataset.action;if(!a?.startsWith('smart-'))return;
    if(a==='smart-config'){advancedMode=b.dataset.value;advancedSession=null;advancedMessage='';go('advanced');}
    if(a==='smart-daily'){const due=smartRecords();if(due.length)startAdvanced(due.slice(0,15).map(r=>r.q));else {const pool=shuffled(questionPool(state.chapter,state.chapter,['spelling']));if(pool.length)startAdvanced(pool.slice(0,10));else {advancedSession=null;advancedMode='spelling';advancedMessage='No spelling items in this chapter; choose a broader range.';go('advanced');}}}
    if(a==='smart-due'||a==='smart-missed')startAdvanced(smartRecords(a==='smart-missed').map(r=>r.q));
    if(a==='smart-next'&&advancedSession?.results[advancedSession.index]){advancedSession.index++;if(advancedSession.index>=advancedSession.items.length)finishAdvanced();else render();}
    if(a==='smart-finish')finishAdvanced();
    if(a==='smart-exit'){advancedSession=null;render();}
    if(a==='smart-retry'){const s=advancedSession;startAdvanced(s.items.filter((q,i)=>!s.results[i]?.ok));}
});
document.addEventListener('submit',e=>{const f=e.target;if(!['smart-setup','smart-answer'].includes(f.id))return;e.preventDefault();const d=new FormData(f);
    if(f.id==='smart-setup'){const lo=Number(d.get('lo')),hi=Number(d.get('hi')),skills=advancedMode==='exam'?d.getAll('skill'):['spelling'];const pool=shuffled(questionPool(lo,hi,skills));if(lo>hi||!pool.length){advancedMessage='Choose a valid chapter range and at least one available skill.';render();return;}startAdvanced(pool.slice(0,Number(d.get('count'))),advancedMode==='exam',Number(d.get('minutes')||0));return;}
    const s=advancedSession;if(!s||s.finished||s.results[s.index])return;if(s.deadline&&Date.now()>=s.deadline){finishAdvanced();return;}
    const q=s.items[s.index],fields=q.fields?Object.fromEntries(Object.keys(q.fields).map(k=>[k,String(d.get('field-'+k)||'')])):null;
    const value=fields?Object.entries(fields).map(([k,v])=>k+': '+v).join('; '):String(d.get('response')||'');if(!value.trim())return;
    const ok=fields?Object.entries(q.fields).every(([k,v])=>fields[k]===v):answerMatches(q,value);s.results.push({value,ok,fields});trackQuestion(q,ok);state.attempts++;state.correct+=Number(ok);recordActivity(q.skill,ok);save();if(s.exam){s.index++;if(s.index>=s.items.length)finishAdvanced();else render();}else render();
});
setInterval(()=>{const s=advancedSession;if(page!=='advanced'||!s||s.finished||!s.deadline)return;const seconds=Math.max(0,Math.ceil((s.deadline-Date.now())/1000));const clock=$('#smart-clock');if(clock)clock.textContent=Math.floor(seconds/60)+':'+String(seconds%60).padStart(2,'0');if(!seconds)finishAdvanced();},250);

render();
