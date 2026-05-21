// ========== ГЛОБАЛЬНОЕ СОСТОЯНИЕ ==========
const state = {
    authors: {
        'Bobomurod': null,
        'Xaitboy': null,
        'Yulduz': null
    },
    currentAuthor: null,
    currentModuleIndex: null,
    currentQuestionIndex: null,
    testsSessions: {}, // Сохранение сессий тестов
    currentScreen: 'authors', // 'authors', 'modules', 'test', 'result', 'final'
    currentShuffledAnswers: [] // Перемешанные ответы для текущего вопроса
};

// ========== ЗАГРУЗКА ДАННЫХ ==========
async function loadAuthorsData() {
    // Соответствие авторов и реальных имен файлов
    const authorFileMapping = {
        'Bobomurod': 'bobomurot',
        'Xaitboy': 'xaitboy',
        'Yulduz': 'yulduz'
    };
    
    for (const [author, filename] of Object.entries(authorFileMapping)) {
        try {
            // Пытаемся загрузить через fetch (для сервера)
            const response = await fetch(`data/${filename}.json`);
            if (response.ok) {
                const data = await response.json();
                state.authors[author] = Array.isArray(data) ? data : [];
                console.log(`Загружено ${state.authors[author].length} тестов для ${author} (файл: ${filename}.json)`);
                continue;
            }
        } catch (error) {
            console.warn(`Fetch не сработал для ${author}, используем встроенные данные:`, error);
        }
        
        // Если fetch не сработал, используем встроенные данные
        try {
            const embeddedData = await loadEmbeddedData(author);
            state.authors[author] = embeddedData;
            console.log(`Загружено ${state.authors[author].length} тестов для ${author} (встроенные данные)`);
        } catch (error) {
            console.error(`Ошибка загрузки данных для ${author}:`, error);
            state.authors[author] = [];
        }
    }
}

/**
 * Загружает встроенные данные авторов
 * Это временное решение для работы при открытии файла через file://
 */
async function loadEmbeddedData(author) {
    // Вместо реальных данных, берем sample
    // В продакшене эти данные будут загружены через fetch
    if (author === 'Bobomurod') {
        return embeddedBobomurod;
    } else if (author === 'Xaitboy') {
        return embeddedXaitboy;
    } else if (author === 'Yulduz') {
        return embeddedYulduz;
    }
    return [];
}

// ========== УТИЛИТЫ ==========
/**
 * Перемешивает массив ответов, сохраняя правильность привязанной ответа
 */
function shuffleAnswers(answers) {
    const copied = [...answers];
    for (let i = copied.length - 1; i > 0; i--) {
        const j = Math.floor(Math.random() * (i + 1));
        [copied[i], copied[j]] = [copied[j], copied[i]];
    }
    return copied;
}

/**
 * Разбивает тесты на модули по 30 тестов
 */
function createModules(tests) {
    const modules = [];
    const testsPerModule = 30;
    
    for (let i = 0; i < tests.length; i += testsPerModule) {
        modules.push(tests.slice(i, i + testsPerModule));
    }
    
    return modules;
}

/**
 * Получает текущий модуль
 */
function getCurrentModule() {
    if (state.currentAuthor === null || state.currentModuleIndex === null) {
        return null;
    }
    
    const modules = createModules(state.authors[state.currentAuthor]);
    return modules[state.currentModuleIndex];
}

/**
 * Получает текущий вопрос
 */
function getCurrentQuestion() {
    const module = getCurrentModule();
    if (!module || state.currentQuestionIndex === null) {
        return null;
    }
    return module[state.currentQuestionIndex];
}

// ========== РЕНДЕРИНГ ==========
function render() {
    const app = document.getElementById('app');
    
    if (state.currentScreen === 'authors') {
        renderAuthorsScreen();
    } else if (state.currentScreen === 'modules') {
        renderModulesScreen();
    } else if (state.currentScreen === 'test') {
        renderTestScreen();
    } else if (state.currentScreen === 'final') {
        renderFinalScreen();
    }
}

/**
 * Рендеринг экрана выбора авторов
 */
function renderAuthorsScreen() {
    const app = document.getElementById('app');
    
    let html = '<div class="authors-screen">';
    html += '<h1 class="screen-title">Выберите автора тестов</h1>';
    html += '<div class="authors-grid">';
    
    for (const author in state.authors) {
        const testCount = state.authors[author] ? state.authors[author].length : 0;
        html += `
            <div class="author-card" onclick="selectAuthor('${author}')">
                <div class="author-name">${author}</div>
                <div class="test-count">
                    <span class="test-count-number">${testCount}</span>
                    <span>тестов</span>
                </div>
            </div>
        `;
    }
    
    html += '</div></div>';
    app.innerHTML = html;
}

/**
 * Рендеринг экрана выбора модулей
 */
function renderModulesScreen() {
    const app = document.getElementById('app');
    const modules = createModules(state.authors[state.currentAuthor]);
    
    let html = '<div class="modules-screen">';
    html += `<button class="back-button" onclick="goBack()">← Назад</button>`;
    html += `<h1 class="screen-title">Модули - ${state.currentAuthor}</h1>`;
    html += `<p class="screen-subtitle">Всего тестов: ${state.authors[state.currentAuthor].length} | Модулей: ${modules.length}</p>`;
    html += '<div class="modules-grid">';
    
    modules.forEach((module, index) => {
        const startNum = index * 30 + 1;
        const endNum = Math.min((index + 1) * 30, state.authors[state.currentAuthor].length);
        
        html += `
            <div class="module-card" onclick="selectModule(${index})">
                <div class="module-number">Модуль ${index + 1}</div>
                <div class="module-tests">Тесты ${startNum}-${endNum}</div>
                <div class="module-tests">(${module.length} вопросов)</div>
            </div>
        `;
    });
    
    html += '</div></div>';
    app.innerHTML = html;
}

/**
 * Рендеринг экрана с тестом
 */
function renderTestScreen() {
    const app = document.getElementById('app');
    const question = getCurrentQuestion();
    const module = getCurrentModule();
    const questionNum = state.currentQuestionIndex + 1;
    const totalQuestions = module.length;
    const progress = (state.currentQuestionIndex / totalQuestions) * 100;
    
    // Сохраняем перемешанные ответы в состояние для использования в selectAnswer
    state.currentShuffledAnswers = shuffleAnswers(question.answers);
    
    let html = '<div class="test-screen">';
    html += '<div class="test-header">';
    html += `<div class="test-progress">Вопрос ${questionNum} из ${totalQuestions}</div>`;
    html += '<div>';
    html += '<div class="progress-bar"><div class="progress-fill" style="width: ' + progress + '%"></div></div>';
    html += '</div>';
    html += '</div>';
    
    html += `<div class="test-question">${question.question}</div>`;
    html += '<div class="answers-list">';
    
    state.currentShuffledAnswers.forEach((answer, index) => {
        html += `
            <button class="answer-option" onclick="selectAnswer(${index})">
                ${answer.answer}
            </button>
        `;
    });
    
    html += '</div></div>';
    app.innerHTML = html;
}

/**
 * Рендеринг финального экрана с результатами
 */
function renderFinalScreen() {
    const app = document.getElementById('app');
    const sessionKey = `${state.currentAuthor}_${state.currentModuleIndex}`;
    const session = state.testsSessions[sessionKey];
    
    const correct = session.results.filter(r => r.isCorrect).length;
    const total = session.results.length;
    const percentage = Math.round((correct / total) * 100);
    
    let message = '';
    if (percentage === 100) {
        message = '🎉 Отлично! Вы ответили на все вопросы правильно!';
    } else if (percentage >= 80) {
        message = '👏 Отличный результат!';
    } else if (percentage >= 60) {
        message = '✓ Хороший результат. Продолжайте учиться!';
    } else if (percentage >= 40) {
        message = 'Неплохо. Рекомендуем повторить материал.';
    } else {
        message = 'Нужно больше практики. Попробуйте еще раз!';
    }
    
    let html = '<div class="final-result-screen">';
    html += '<h2 class="final-message">Модуль завершен!</h2>';
    html += `<div class="final-score">${percentage}%</div>`;
    html += `<div class="final-message">${message}</div>`;
    
    html += '<div class="final-stats">';
    html += '<div class="stat-row">';
    html += '<span class="stat-label">Правильно:</span>';
    html += `<span class="stat-value">${correct} / ${total}</span>`;
    html += '</div>';
    html += '</div>';
    
    // Показываем все вопросы и ответы
    html += '<div class="answers-review">';
    html += '<h3 class="review-title">Проверка ответов:</h3>';
    
    session.results.forEach((result, index) => {
        const isCorrect = result.isCorrect;
        html += `<div class="review-item ${isCorrect ? 'correct-answer' : 'incorrect-answer'}">`;
        html += `<div class="review-question"><strong>Вопрос ${index + 1}:</strong> ${result.question}</div>`;
        html += `<div class="review-answer-row">`;
        html += `<div class="review-answer"><span class="answer-label">Ваш ответ:</span> <span class="${isCorrect ? 'answer-correct' : 'answer-incorrect'}">${result.userAnswer}</span></div>`;
        if (!isCorrect) {
            html += `<div class="review-answer"><span class="answer-label">Правильный ответ:</span> <span class="answer-correct">${result.correctAnswer}</span></div>`;
        }
        html += `</div>`;
        html += `</div>`;
    });
    
    html += '</div>';
    
    html += '<button class="finish-button" onclick="goToModules()">Вернуться к модулям</button>';
    html += '</div>';
    
    app.innerHTML = html;
}

// ========== ОБРАБОТЧИКИ СОБЫТИЙ ==========
function selectAuthor(author) {
    state.currentAuthor = author;
    state.currentModuleIndex = null;
    state.currentQuestionIndex = null;
    state.currentScreen = 'modules';
    render();
}

function selectModule(moduleIndex) {
    state.currentModuleIndex = moduleIndex;
    state.currentQuestionIndex = 0;
    state.currentScreen = 'test';
    state.currentShuffledAnswers = []; // Очищаем перемешанные ответы
    
    // Инициализируем сессию для этого модуля
    const sessionKey = `${state.currentAuthor}_${moduleIndex}`;
    if (!state.testsSessions[sessionKey]) {
        state.testsSessions[sessionKey] = {
            results: [],
            moduleIndex: moduleIndex,
            author: state.currentAuthor
        };
    }
    
    render();
}

function selectAnswer(answerIndex) {
    const question = getCurrentQuestion();
    // Используем сохраненные перемешанные ответы вместо повторного перемешивания
    const shuffledAnswers = state.currentShuffledAnswers;
    const selectedAnswer = shuffledAnswers[answerIndex];
    const userAnswer = selectedAnswer.answer;
    const isCorrect = selectedAnswer.correct;
    const correctAnswer = question.answers.find(a => a.correct).answer;
    
    // Сохраняем результат в сессию
    const sessionKey = `${state.currentAuthor}_${state.currentModuleIndex}`;
    const session = state.testsSessions[sessionKey];
    
    // Сохраняем ответ пользователя
    session.results.push({
        isCorrect: isCorrect,
        question: question.question,
        userAnswer: userAnswer,
        correctAnswer: correctAnswer
    });
    
    // Переходим к следующему вопросу или завершаем модуль
    const module = getCurrentModule();
    if (state.currentQuestionIndex < module.length - 1) {
        state.currentQuestionIndex++;
        state.currentScreen = 'test';
    } else {
        // Модуль завершен
        state.currentScreen = 'final';
    }
    render();
}

function goToModules() {
    state.currentModuleIndex = null;
    state.currentQuestionIndex = null;
    state.currentShuffledAnswers = [];
    state.currentScreen = 'modules';
    render();
}

function goBack() {
    if (state.currentScreen === 'modules') {
        state.currentAuthor = null;
        state.currentShuffledAnswers = [];
        state.currentScreen = 'authors';
        render();
    } else if (state.currentScreen === 'test' || state.currentScreen === 'result') {
        // Очищаем сессию и возвращаемся к модулям
        const sessionKey = `${state.currentAuthor}_${state.currentModuleIndex}`;
        delete state.testsSessions[sessionKey];
        state.currentModuleIndex = null;
        state.currentQuestionIndex = null;
        state.currentShuffledAnswers = [];
        state.currentScreen = 'modules';
        render();
    }
}

// ========== ИНИЦИАЛИЗАЦИЯ ==========
async function init() {
    console.log('Инициализация приложения...');
    await loadAuthorsData();
    state.currentScreen = 'authors';
    render();
    console.log('Приложение готово!');
}

// Запускаем приложение при загрузке страницы
document.addEventListener('DOMContentLoaded', init);
