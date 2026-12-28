(() => {
    const script = document.createElement('script');
    script.src = new URL('../jsonbin-sync.js', document.currentScript.src).href;
    document.head.appendChild(script);

    const sharedQuestionStyle = document.createElement('link');
    sharedQuestionStyle.rel = 'stylesheet';
    sharedQuestionStyle.href = new URL('../shared/question-bank.css', document.currentScript.src).href;
    document.head.appendChild(sharedQuestionStyle);

    const adapterOverrides = document.createElement('style');
    adapterOverrides.textContent = `
        body.qb-enhanced > ul.stu-questions {
            width: min(100%, 1280px) !important;
            max-width: 1280px !important;
            margin: 0 auto !important;
            padding: 22px 24px 40px !important;
        }
        body.qb-enhanced > ul.stu-questions > li.stu-q {
            border-radius: 16px;
        }
        @media (max-width: 680px) {
            body.qb-enhanced > ul.stu-questions {
                padding: 12px 10px 28px !important;
            }
            body.qb-enhanced > ul.stu-questions > li.stu-q {
                border-radius: 13px !important;
            }
        }
    `;
    document.head.appendChild(adapterOverrides);
})();

function adaptEnglishCardsToOnushiloniStyle() {
    document.documentElement.classList.add('qb-enhanced');
    document.body.classList.add('qb-enhanced');

    const list = document.querySelector('body > ul');
    if (!list) return;
    list.classList.add('stu-questions');

    Array.from(list.children).forEach((card, index) => {
        if (card.tagName !== 'LI') return;
        card.classList.add('qb-q', 'panel', 'stu-q', 'q-card');
        card.dataset.mode = 'practice';
        card.dataset.englishNumber = String(index + 1);
        card.setAttribute('aria-label', `Question ${index + 1}`);

        const header = card.querySelector(':scope > div');
        if (header) {
            card.dataset.englishNumber = String(index + 1);
            header.className = 'q-head';
            header.innerHTML = '<div class="q-status"></div>';
        }

        const questionContainer = Array.from(card.children).find((child) =>
            child !== header && child.querySelector(':scope > .changeWidthQuestion')
        );
        if (questionContainer) {
            const heading = document.createElement('h3');
            heading.innerHTML = questionContainer.innerHTML;
            heading.insertAdjacentHTML('afterbegin', `<span class="stu-q-num">${card.dataset.englishNumber}.</span> `);
            questionContainer.replaceWith(heading);
        }

        const options = card.querySelector(':scope > ul');
        if (options) {
            options.classList.add('stu-options');
            Array.from(options.children).forEach((option) => {
                if (option.tagName !== 'LI') return;
                option.classList.add('stu-opt');
                const badge = option.querySelector(':scope > span');
                if (badge) badge.classList.add('stu-opt-letter');
                const text = option.querySelector(':scope > div');
                if (text) text.classList.add('grow');
            });
        }

        const explanation = card.querySelector(':scope > details.rp-explain');
        if (explanation) {
            explanation.classList.add('stu-explain');
            explanation.open = false;
        }
    });
}

function initExamEnhancements() {
    adaptEnglishCardsToOnushiloniStyle();
    const savedEnglishTheme = (() => {
        try {
            return localStorage.getItem('english-theme');
        } catch (error) {
            return null;
        }
    })();
    document.documentElement.classList.toggle('qb-light-theme', savedEnglishTheme === 'light');
    const cards = Array.from(document.querySelectorAll('body > ul > li'));
    let pageFileName = '';
    try {
        pageFileName = decodeURIComponent(window.location.pathname.split('/').pop() || '');
    } catch (error) {
        pageFileName = window.location.pathname.split('/').pop() || '';
    }
    if (!pageFileName) pageFileName = (document.title || 'page').trim();
    const savedStorageKey = 'examSavedQuestionIds:' + pageFileName.toLowerCase();
    const progressStorageKey = 'examProgress:' + pageFileName.toLowerCase();
    let savedIds = new Set();
    let progressAnswers = {};

    try {
        const storedIds = JSON.parse(localStorage.getItem(savedStorageKey) || '[]');
        if (Array.isArray(storedIds)) savedIds = new Set(storedIds.map(String));
    } catch (error) {
        savedIds = new Set();
    }

    try {
        const storedProgress = JSON.parse(localStorage.getItem(progressStorageKey) || '{}');
        if (storedProgress && typeof storedProgress === 'object' && !Array.isArray(storedProgress)) {
            progressAnswers = storedProgress;
        }
    } catch (error) {
        progressAnswers = {};
    }

    const persistSavedIds = () => {
        try {
            localStorage.setItem(savedStorageKey, JSON.stringify(Array.from(savedIds)));
        } catch (error) {
            // Saving should still work for the current page if storage is unavailable.
        }
    };

    cards.forEach((card, index) => {
        card.dataset.examId = String(index + 1);

        const header = card.querySelector(':scope > div');
        if (header) {
            const numberCandidates = Array.from(header.querySelectorAll('span'))
                .filter((span) => /^\d{1,3}$/.test(span.textContent.trim()));
            if (numberCandidates.length) {
                numberCandidates[0].textContent = String(index + 1).padStart(2, '0');
            }
            Array.from(header.children).forEach((child) => {
                if (/^[0-9০-৯]{1,3}$/.test(child.textContent.trim())) {
                    child.textContent = String(index + 1).padStart(2, '0');
                }
            });
        }

        const blankLabels = Array.from(card.querySelectorAll('span')).filter((span) =>
            span.textContent.trim() === 'ব্ল্যাংক'
        );
        blankLabels.forEach((label) => {
            label.textContent = '© Rahul Acharya Rajon';
        });

        const questionBlock = card.querySelector('.changeWidthQuestion');
        if (questionBlock && !card.querySelector('.exam-source')) {
            const textCandidates = [
                ...Array.from(questionBlock.querySelectorAll('span')),
                ...Array.from(questionBlock.querySelectorAll('p'))
            ];

            let source = '';
            let sourceOwner = null;
            for (const candidate of textCandidates) {
                const bracketMatches = Array.from(candidate.textContent.matchAll(/\[([^\[\]]+)\]/g));
                const meaningfulMatches = bracketMatches.filter((match) =>
                    match[1].trim() &&
                    !/^SABAS$/i.test(match[1].trim()) &&
                    match[1].trim() !== ' '
                );
                if (meaningfulMatches.length) {
                    source = meaningfulMatches[meaningfulMatches.length - 1][1].trim();
                    sourceOwner = candidate;
                    break;
                }
            }

            if (sourceOwner && source) {
                sourceOwner.textContent = sourceOwner.textContent.replace(/\s*\[([^\[\]]+)\]\s*$/, '').trimEnd();

                const sourceBadge = document.createElement('div');
                sourceBadge.className = 'exam-source';
                sourceBadge.textContent = source.replace(/[\[\]]/g, '').trim();
                const questionContainer = questionBlock.parentElement;
                if (questionContainer) {
                    questionContainer.insertAdjacentElement('afterend', sourceBadge);
                }
            }
        }
    });

    const bookmarkIconMarkup = '<svg xmlns="http://www.w3.org/2000/svg" width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" data-icon="bookmark"><path d="M4.5 18.212V8.23515C4.5 5.53157 4.5 4.17979 5.32376 3.33989C6.14752 2.5 7.47335 2.5 10.125 2.5H13.875C16.5267 2.5 17.8525 2.5 18.6762 3.33989C19.5 4.17979 19.5 5.53158 19.5 8.23515V18.212C19.5 20.1274 19.5 21.0852 18.8987 21.4076C18.2975 21.7301 17.5234 21.1875 15.9753 20.1024L14.1245 18.805C13.0964 18.0843 12.5824 17.724 12 17.724C11.4176 17.724 10.9036 18.0843 9.87552 18.805L8.02469 20.1024C6.47657 21.1875 5.70252 21.7301 5.10126 21.4076C4.5 21.0852 4.5 20.1274 4.5 18.212Z"/></svg>';

    const savedNavButton = document.createElement('button');
    savedNavButton.className = 'exam-nav-action';
    savedNavButton.id = 'examSavedToggle';
    savedNavButton.type = 'button';
    savedNavButton.innerHTML = `${bookmarkIconMarkup}<span>Saved</span>`;
    savedNavButton.setAttribute('aria-pressed', 'false');

    const derivePageTitle = () => {
        let fileName = '';
        try {
            fileName = decodeURIComponent(window.location.pathname.split('/').pop() || '');
        } catch (error) {
            fileName = window.location.pathname.split('/').pop() || '';
        }

        if (!fileName || /^index(?:\.[^.]+)?$/i.test(fileName)) {
            fileName = document.title || 'Question Bank';
        }
        fileName = fileName.replace(/\.[^.]+$/, '');
        if (!fileName.trim()) fileName = 'Question Bank';

        const words = fileName
            .replace(/[_-]+/g, ' ')
            .replace(/([a-z])([A-Z])/g, '$1 $2')
            .replace(/\s+/g, ' ')
            .trim();

        const title = words
            .split(' ')
            .map((word) => word ? word.charAt(0).toUpperCase() + word.slice(1) : '')
            .join(' ');

        if (/^index$/i.test(fileName) || /question\s*bank/i.test(title)) return title;
        return title + ' Question Bank';
    };

    const nav = document.createElement('div');
    nav.className = 'qb-toolbar';
    nav.setAttribute('aria-label', 'Question tools');
    nav.innerHTML = `
        <div class="exam-brand qb-brand">${derivePageTitle()}</div>
        <div class="qb-progress" id="examProgress" aria-label="Question progress">
            <div class="qb-progress-heading">Answer Progress</div>
            <strong class="qb-progress-count" id="examProgressCount">0 / ${cards.length}</strong>
            <div class="qb-progress-track" role="progressbar" aria-valuemin="0" aria-valuemax="${cards.length}" aria-valuenow="0">
                <div class="qb-progress-fill" id="examProgressFill"></div>
            </div>
        </div>
        <div class="qb-toolbar-actions">
            <button class="qb-bulk-button qb-show-solutions" id="examExplainToggle" type="button" aria-pressed="false"><span aria-hidden="true">☷</span><span>All</span></button>
            <button class="qb-bulk-button qb-show-answers" id="examAnswersToggle" type="button" aria-pressed="false"><span aria-hidden="true">✓</span><span>Answers</span></button>
            <button class="qb-bulk-button exam-font-toggle" id="examFontsToggle" type="button" aria-expanded="false"><span aria-hidden="true">⚙</span><span>Settings</span></button>
            <button class="qb-bulk-button exam-reset-progress" id="examResetProgress" type="button"><span class="exam-reset-icon" aria-hidden="true">↻</span><span>Reset</span></button>
        </div>
        <div class="exam-font-panel qb-font-panel" id="examFontPanel">
            <div class="qb-font-modal-header">
                <strong>Settings</strong>
                <button type="button" class="qb-font-close" id="examFontClose" aria-label="Close settings">×</button>
            </div>
            <div class="qb-settings-section">
                <span class="qb-settings-label">Theme</span>
                <div class="qb-theme-options" role="group" aria-label="Website theme">
                    <button type="button" class="qb-theme-option" data-theme="dark">Dark Mode</button>
                    <button type="button" class="qb-theme-option" data-theme="light">Light Mode</button>
                </div>
            </div>
            <div class="qb-settings-section qb-font-settings">
                <label class="qb-settings-label" for="examFontInput">Font</label>
                <div class="qb-font-controls">
                    <input id="examFontInput" type="text" list="examGoogleFonts" placeholder="Google font name (e.g. Poppins)" aria-label="Google font name">
                    <datalist id="examGoogleFonts">
                        <option value="Poppins"></option>
                        <option value="Roboto"></option>
                        <option value="Noto Sans Bengali"></option>
                        <option value="Hind Siliguri"></option>
                        <option value="Noto Serif Bengali"></option>
                        <option value="Merriweather"></option>
                    </datalist>
                    <button id="examFontApply" type="button">Apply</button>
                </div>
            </div>
        </div>`;
    document.body.insertBefore(nav, document.body.firstChild);
    const fontBackdrop = document.createElement('div');
    fontBackdrop.className = 'qb-font-backdrop';
    fontBackdrop.setAttribute('aria-hidden', 'true');
    document.body.appendChild(fontBackdrop);
    document.body.appendChild(document.getElementById('examFontPanel'));
    savedNavButton.className = 'qb-bulk-button qb-saved-toggle';
    savedNavButton.innerHTML = `${bookmarkIconMarkup}<span>Saved</span>`;
    nav.querySelector('.qb-toolbar-actions').appendChild(savedNavButton);

    [
        ['examExplainToggle', 'Show all answers and explanations'],
        ['examAnswersToggle', 'Show answers only'],
        ['examFontsToggle', 'Settings'],
        ['examResetProgress', 'Reset progress'],
        ['examSavedToggle', 'Saved questions']
    ].forEach(([id, label]) => {
        const button = document.getElementById(id);
        if (!button) return;
        button.title = label;
        button.setAttribute('aria-label', label);
    });

    const progressCount = document.getElementById('examProgressCount');
    const progressFill = document.getElementById('examProgressFill');
    const progressTrack = nav.querySelector('.qb-progress-track');

    const persistProgress = () => {
        try {
            localStorage.setItem(progressStorageKey, JSON.stringify(progressAnswers));
        } catch (error) {
            // Progress should still update for the current page if storage is unavailable.
        }
    };

    const updateProgress = () => {
        const solvedCount = cards.filter((card) => Object.prototype.hasOwnProperty.call(progressAnswers, card.dataset.examId)).length;
        const percent = cards.length ? Math.round((solvedCount / cards.length) * 100) : 0;
        progressCount.textContent = `${solvedCount} / ${cards.length} (${percent}%)`;
        progressFill.style.width = `${percent}%`;
        progressTrack.setAttribute('aria-valuemax', String(cards.length));
        progressTrack.setAttribute('aria-valuenow', String(solvedCount));
        progressTrack.setAttribute('aria-valuetext', `${solvedCount} of ${cards.length} questions solved`);
    };

    updateProgress();

    const resetProgressButton = document.getElementById('examResetProgress');
    resetProgressButton.addEventListener('click', () => {
        const confirmed = window.confirm('Reset saved progress for this page?');
        if (!confirmed) return;

        progressAnswers = {};
        try {
            localStorage.removeItem(progressStorageKey);
        } catch (error) {
            // Reset should still update for the current page if storage is unavailable.
        }

        cards.forEach((card) => {
            const options = card.querySelectorAll('.exam-option-item');
            options.forEach((option) => {
                option.classList.remove(
                    'exam-option-selected',
                    'exam-user-correct',
                    'exam-user-wrong',
                    'exam-revealed-correct',
                    'exam-revealed-wrong'
                );
                option.setAttribute('aria-pressed', 'false');
            });
        });
        updateProgress();
    });

    const explainButton = document.getElementById('examExplainToggle');
    const answersButton = document.getElementById('examAnswersToggle');
    const fontsButton = document.getElementById('examFontsToggle');
    const fontPanel = document.getElementById('examFontPanel');
    const fontInput = document.getElementById('examFontInput');
    const fontApply = document.getElementById('examFontApply');
    const fontClose = document.getElementById('examFontClose');
    const themeOptions = Array.from(fontPanel.querySelectorAll('.qb-theme-option'));

    const syncThemeOptions = () => {
        const isLight = document.documentElement.classList.contains('qb-light-theme');
        themeOptions.forEach((option) => {
            const active = (option.dataset.theme === 'light') === isLight;
            option.classList.toggle('active', active);
            option.setAttribute('aria-pressed', String(active));
        });
    };

    themeOptions.forEach((option) => {
        option.addEventListener('click', () => {
            document.body.classList.add('qb-theme-changing');
            const isLight = option.dataset.theme === 'light';
            document.documentElement.classList.toggle('qb-light-theme', isLight);
            try {
                localStorage.setItem('english-theme', isLight ? 'light' : 'dark');
            } catch (error) {
                // Theme should still apply for the current page if storage is unavailable.
            }
            syncThemeOptions();
            requestAnimationFrame(() => {
                requestAnimationFrame(() => {
                    document.body.classList.remove('qb-theme-changing');
                });
            });
        });
    });
    syncThemeOptions();

    const closeFontModal = () => {
        fontPanel.classList.remove('open');
        fontBackdrop.classList.remove('open');
        fontsButton.setAttribute('aria-expanded', 'false');
        fontsButton.classList.remove('active');
    };

    fontClose.addEventListener('click', closeFontModal);
    fontBackdrop.addEventListener('click', closeFontModal);
    document.addEventListener('keydown', (event) => {
        if (event.key === 'Escape' && fontPanel.classList.contains('open')) closeFontModal();
    });

    const updateSavedNavButton = () => {
        savedNavButton.innerHTML = savedIds.size
            ? `${bookmarkIconMarkup}<span>Saved (${savedIds.size})</span>`
            : `${bookmarkIconMarkup}<span>Saved</span>`;
        const isOn = savedNavButton.getAttribute('aria-pressed') === 'true';
        savedNavButton.classList.toggle('active', isOn);
        savedNavButton.classList.toggle('is-active', isOn);
    };

    const applySavedFilter = () => {
        const showSavedOnly = savedNavButton.getAttribute('aria-pressed') === 'true';
        cards.forEach((card) => {
            card.hidden = showSavedOnly && !savedIds.has(card.dataset.examId);
        });
    };

    const setupSaveButton = (card) => {
        if (card.dataset.examSaveReady) return;
        card.dataset.examSaveReady = 'true';

        const placeholders = Array.from(card.querySelectorAll('p')).filter((paragraph) =>
            paragraph.textContent.trim() === '[]'
        );
        placeholders.forEach((placeholder) => placeholder.remove());

        const saveButton = document.createElement('button');
        saveButton.type = 'button';
        saveButton.className = 'exam-save-button';

        const syncSaveButton = () => {
            const isSaved = savedIds.has(card.dataset.examId);
            saveButton.innerHTML = '<svg xmlns="http://www.w3.org/2000/svg" width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" data-icon="bookmark"><path d="M4.5 18.212V8.23515C4.5 5.53157 4.5 4.17979 5.32376 3.33989C6.14752 2.5 7.47335 2.5 10.125 2.5H13.875C16.5267 2.5 17.8525 2.5 18.6762 3.33989C19.5 4.17979 19.5 5.53158 19.5 8.23515V18.212C19.5 20.1274 19.5 21.0852 18.8987 21.4076C18.2975 21.7301 17.5234 21.1875 15.9753 20.1024L14.1245 18.805C13.0964 18.0843 12.5824 17.724 12 17.724C11.4176 17.724 10.9036 18.0843 9.87552 18.805L8.02469 20.1024C6.47657 21.1875 5.70252 21.7301 5.10126 21.4076C4.5 21.0852 4.5 20.1274 4.5 18.212Z"/></svg>';
            saveButton.classList.toggle('saved', isSaved);
            saveButton.querySelector('svg').setAttribute('fill', isSaved ? 'currentColor' : 'none');
            saveButton.setAttribute('aria-pressed', String(isSaved));
            saveButton.setAttribute('aria-label', isSaved ? 'Remove saved question' : 'Save question');
            saveButton.title = isSaved ? 'Save removed' : 'Save question';
        };

        saveButton.addEventListener('click', () => {
            const isSaved = savedIds.has(card.dataset.examId);
            if (isSaved) savedIds.delete(card.dataset.examId);
            else savedIds.add(card.dataset.examId);
            persistSavedIds();
            syncSaveButton();
            updateSavedNavButton();
            applySavedFilter();
        });

        const saveRow = document.createElement('div');
        saveRow.className = 'exam-save-row';
        saveRow.appendChild(saveButton);

        const status = card.querySelector(':scope > .q-head > .q-status');
        if (status) status.appendChild(saveRow);
        else card.insertBefore(saveRow, card.querySelector(':scope > h3') || card.firstElementChild.nextElementSibling);
        syncSaveButton();
    };

    cards.forEach(setupSaveButton);
    updateSavedNavButton();

    savedNavButton.addEventListener('click', () => {
        const showSavedOnly = savedNavButton.getAttribute('aria-pressed') !== 'true';
        savedNavButton.setAttribute('aria-pressed', String(showSavedOnly));
        updateSavedNavButton();
        applySavedFilter();
    });

    function processCard(card) {
        if (card.dataset.examEnhanced) return;
        card.dataset.examEnhanced = 'true';

        const optionList = Array.from(card.children).find((child) => child.tagName === 'UL');
        if (optionList) {
            optionList.classList.add('exam-mcq-options');
            const optionItems = Array.from(optionList.children).filter((option) => option.tagName === 'LI');
            optionItems.forEach((option, optionIndex) => {
                option.classList.add('exam-option-item');
                option.setAttribute('role', 'button');
                option.setAttribute('tabindex', '0');
                const badge = option.querySelector(':scope > span');
                if (badge) {
                    badge.classList.add('exam-option-badge');
                    badge.textContent = ['A', 'B', 'C', 'D'][optionIndex] || String(optionIndex + 1);
                }

                const optionText = option.querySelector(':scope > div');
                if (optionText) {
                    const nestedText = optionText.querySelector('.changeWidthOption');
                    if (nestedText) {
                        nestedText.textContent = nestedText.textContent
                            .replace(/^\s*[কখগঘ]\)\s*/, '')
                            .trim();
                    } else {
                        optionText.textContent = optionText.textContent
                            .replace(/^\s*[কখগঘ]\)\s*/, '')
                            .trim();
                    }
                }

                if (option.className.includes('bg-green-50') ||
                    option.querySelector('.bg-green-600')) {
                    option.dataset.examCorrectOption = 'true';
                }
                option.classList.remove('bg-green-50', 'border-green-600');
                const greenBadge = option.querySelector('.bg-green-600');
                if (greenBadge) greenBadge.classList.remove('bg-green-600', 'border-green-600');

                const selectOption = () => {
                    Array.from(optionList.children).forEach((sibling) => {
                        if (sibling.tagName === 'LI') {
                            sibling.classList.remove('exam-option-selected');
                            sibling.setAttribute('aria-pressed', 'false');
                            sibling.classList.remove(
                                'exam-user-correct',
                                'exam-user-wrong',
                                'exam-revealed-correct',
                                'exam-revealed-wrong'
                            );
                        }
                    });
                    option.classList.add('exam-option-selected');
                    option.setAttribute('aria-pressed', 'true');

                    if (option.dataset.examCorrectOption === 'true') {
                        option.classList.add('exam-user-correct');
                    } else {
                        option.classList.add('exam-user-wrong');
                    }
                    progressAnswers[card.dataset.examId] = optionIndex;
                    persistProgress();
                    updateProgress();
                };
                option.addEventListener('click', selectOption);
                option.addEventListener('keydown', (event) => {
                    if (event.key === 'Enter' || event.key === ' ') {
                        event.preventDefault();
                        selectOption();
                    }
                });
            });

            const savedAnswerIndex = Number(progressAnswers[card.dataset.examId]);
            if (Number.isInteger(savedAnswerIndex) && optionItems[savedAnswerIndex]) {
                optionItems[savedAnswerIndex].click();
            }

            const solutionButton = document.createElement('button');
            solutionButton.type = 'button';
            solutionButton.className = 'exam-solution-toggle qb-explanation-toggle';
            solutionButton.innerHTML = '<span aria-hidden="true" class="exam-action-icon"><svg viewBox="0 0 24 24"><path class="exam-bulb-glass" d="M8.5 14.5A7 7 0 1 1 15.5 14.5c-.9.7-1.5 1.5-1.5 2.5h-4c0-1-.6-1.8-1.5-2.5Z"/><path d="M9 18h6M10 22h4"/></svg></span>';
            solutionButton.setAttribute('aria-expanded', 'false');
            solutionButton.title = 'Show explanation';
            solutionButton.setAttribute('aria-label', 'Show explanation');

            const status = card.querySelector(':scope > .q-head > .q-status');
            if (status) status.append(solutionButton);

            let solutionActionOpen = false;
            solutionButton.addEventListener('click', () => {
                const revealed = solutionButton.getAttribute('aria-expanded') === 'true';
                const shouldReveal = !revealed;
                const explanation = card.querySelector('details.rp-explain');
                if (explanation) explanation.open = shouldReveal;
                solutionActionOpen = shouldReveal;
                revealSolution(card, false);
                solutionButton.setAttribute('aria-expanded', String(shouldReveal));
                solutionButton.title = shouldReveal ? 'Hide explanation' : 'Show explanation';
                solutionButton.setAttribute('aria-label', shouldReveal ? 'Hide explanation' : 'Show explanation');
                solutionButton.classList.toggle('is-active', shouldReveal);
            });

            const explanation = card.querySelector('details.rp-explain');
            if (explanation) {
                const summary = explanation.querySelector('summary');
                if (summary) {
                    summary.innerHTML = '<span aria-hidden="true" class="exam-explanation-icon"><svg viewBox="0 0 24 24"><path d="M5 4h14v12H8l-4 4V4Z"/><path d="M8 8h8M8 12h6"/></svg></span>';
                    summary.title = 'Show explanation';
                    summary.setAttribute('aria-label', 'Show explanation');
                    summary.addEventListener('click', () => {
                        solutionActionOpen = false;
                        solutionButton.setAttribute('aria-expanded', 'false');
                        solutionButton.classList.remove('is-active');
                        setTimeout(() => {
                            revealSolution(card, explanation.open);
                        }, 0);
                    });
                }
                explanation.addEventListener('toggle', () => {
                    if (!explanation.open) {
                        solutionActionOpen = false;
                        solutionButton.setAttribute('aria-expanded', 'false');
                        solutionButton.classList.remove('is-active');
                    }
                    if (summary) {
                        summary.innerHTML = explanation.open
                            ? '<span aria-hidden="true" class="exam-explanation-icon"><svg viewBox="0 0 24 24"><path d="M5 4h14v12H8l-4 4V4Z"/><path d="m8 11 2 2 5-5"/></svg></span>'
                            : '<span aria-hidden="true" class="exam-explanation-icon"><svg viewBox="0 0 24 24"><path d="M5 4h14v12H8l-4 4V4Z"/><path d="M8 8h8M8 12h6"/></svg></span>';
                        summary.title = explanation.open ? 'Hide explanation' : 'Show explanation';
                        summary.setAttribute('aria-label', explanation.open ? 'Hide explanation' : 'Show explanation');
                    }
                });
            }
        }

        card.querySelectorAll('details.rp-explain').forEach((detail) => {
            detail.open = false;
        });
    }

    function revealSolution(card, reveal) {
        if (!card.dataset.examEnhanced) processCard(card);
        const options = Array.from(card.querySelectorAll(':scope > ul.exam-mcq-options > li'));
        options.forEach((option) => {
            option.classList.remove(
                'exam-revealed-correct',
                'exam-revealed-wrong',
                'exam-user-correct',
                'exam-user-wrong'
            );
        });
        if (reveal) {
            options.forEach((option) => {
                if (option.dataset.examCorrectOption === 'true') {
                    option.classList.add('exam-revealed-correct');
                }
            });
        } else {
            const selected = options.find((option) => option.classList.contains('exam-option-selected'));
            if (selected) {
                selected.classList.add(selected.dataset.examCorrectOption === 'true'
                    ? 'exam-user-correct'
                    : 'exam-user-wrong');
            }
        }
    }

    let cardIndex = 0;
    const processBatch = () => {
        const end = Math.min(cardIndex + 12, cards.length);
        for (; cardIndex < end; cardIndex++) processCard(cards[cardIndex]);
        if (cardIndex < cards.length) {
            if ('requestIdleCallback' in window) requestIdleCallback(processBatch, { timeout: 500 });
            else requestAnimationFrame(processBatch);
        }
    };
    processBatch();

    explainButton.addEventListener('click', () => {
        const shouldOpen = explainButton.getAttribute('aria-pressed') !== 'true';
        cards.forEach((card) => {
            card.querySelectorAll('details.rp-explain').forEach((detail) => {
                detail.open = shouldOpen;
            });
            revealSolution(card, shouldOpen);
        });
        explainButton.setAttribute('aria-pressed', String(shouldOpen));
        explainButton.classList.toggle('active', shouldOpen);
        if (shouldOpen) {
            const first = cards.find((card) => card.querySelector('details.rp-explain'));
            if (first) first.scrollIntoView({ behavior: 'smooth', block: 'start' });
        }
    });

    answersButton.addEventListener('click', () => {
        const shouldReveal = answersButton.getAttribute('aria-pressed') !== 'true';
        cards.forEach((card) => {
            revealSolution(card, shouldReveal);
            const button = card.querySelector('.exam-solution-toggle');
            if (button) {
                button.setAttribute('aria-expanded', String(shouldReveal));
                button.title = shouldReveal ? 'Hide explanation' : 'Show explanation';
                button.setAttribute('aria-label', shouldReveal ? 'Hide explanation' : 'Show explanation');
            }
        });
        answersButton.setAttribute('aria-pressed', String(shouldReveal));
        answersButton.classList.toggle('active', shouldReveal);
    });

    fontsButton.addEventListener('click', () => {
        const open = !fontPanel.classList.contains('open');
        fontPanel.classList.toggle('open', open);
        fontBackdrop.classList.toggle('open', open);
        fontsButton.setAttribute('aria-expanded', String(open));
        fontsButton.classList.toggle('active', open);
        if (open) fontInput.focus();
    });

    let fontLink = null;
    const applyFont = () => {
        const name = fontInput.value.trim();
        if (!name) return;
        if (fontLink) fontLink.remove();
        fontLink = document.createElement('link');
        fontLink.rel = 'stylesheet';
        fontLink.href = 'https://fonts.googleapis.com/css2?family=' +
            encodeURIComponent(name).replace(/%20/g, '+') + '&display=swap';
        document.head.appendChild(fontLink);
        document.body.style.fontFamily =
            '"' + name.replace(/"/g, '') + '", "Noto Sans Bengali", "Segoe UI", sans-serif';
    };
    fontApply.addEventListener('click', () => {
        applyFont();
        closeFontModal();
    });
    fontInput.addEventListener('keydown', (event) => {
        if (event.key === 'Enter') {
            applyFont();
            closeFontModal();
        }
    });
}

if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', initExamEnhancements, { once: true });
} else {
    initExamEnhancements();
}
