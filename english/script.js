(() => {
    const script = document.createElement('script');
    script.src = new URL('../jsonbin-sync.js', document.currentScript.src).href;
    document.head.appendChild(script);
})();

function initExamEnhancements() {
    const cards = Array.from(document.querySelectorAll('body > ul > li'));
    let pageFileName = '';
    try {
        pageFileName = decodeURIComponent(window.location.pathname.split('/').pop() || '');
    } catch (error) {
        pageFileName = window.location.pathname.split('/').pop() || '';
    }
    if (!pageFileName) pageFileName = (document.title || 'page').trim();
    const savedStorageKey = 'examSavedQuestionIds:' + pageFileName.toLowerCase();
    let savedIds = new Set();

    try {
        const storedIds = JSON.parse(localStorage.getItem(savedStorageKey) || '[]');
        if (Array.isArray(storedIds)) savedIds = new Set(storedIds.map(String));
    } catch (error) {
        savedIds = new Set();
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

    const savedNavButton = document.createElement('button');
    savedNavButton.className = 'exam-nav-action';
    savedNavButton.id = 'examSavedToggle';
    savedNavButton.type = 'button';
    savedNavButton.textContent = 'Saved';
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

    const nav = document.createElement('nav');
    nav.className = 'exam-nav';
    nav.setAttribute('aria-label', 'Question tools');
    nav.innerHTML = `
        <div class="exam-nav-inner">
            <div class="exam-brand"></div>
            <button class="exam-nav-action" id="examExplainToggle" type="button" aria-pressed="false">Explain</button>
            <button class="exam-nav-action" id="examAnswersToggle" type="button" aria-pressed="false">Answers</button>
            <button class="exam-nav-action" id="examFontsToggle" type="button" aria-expanded="false">Fonts</button>
        </div>
        <div class="exam-font-panel" id="examFontPanel">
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
        </div>`;
    document.body.insertBefore(nav, document.body.firstChild);
    nav.querySelector('.exam-brand').textContent = derivePageTitle();
    nav.querySelector('.exam-nav-inner').appendChild(savedNavButton);

    const explainButton = document.getElementById('examExplainToggle');
    const answersButton = document.getElementById('examAnswersToggle');
    const fontsButton = document.getElementById('examFontsToggle');
    const fontPanel = document.getElementById('examFontPanel');
    const fontInput = document.getElementById('examFontInput');
    const fontApply = document.getElementById('examFontApply');

    const updateSavedNavButton = () => {
        savedNavButton.textContent = savedIds.size ? `Saved (${savedIds.size})` : 'Saved';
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
            saveButton.textContent = isSaved ? 'Saved' : 'Save';
            saveButton.classList.toggle('saved', isSaved);
            saveButton.setAttribute('aria-pressed', String(isSaved));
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

        const sourceBadge = card.querySelector(':scope > .exam-source');
        const questionContainer = card.querySelector(':scope > div:nth-child(2)');
        if (sourceBadge) {
            sourceBadge.insertAdjacentElement('afterend', saveRow);
        } else if (questionContainer) {
            questionContainer.insertAdjacentElement('afterend', saveRow);
        } else {
            card.insertBefore(saveRow, card.firstElementChild.nextElementSibling);
        }
        syncSaveButton();
    };

    cards.forEach(setupSaveButton);
    updateSavedNavButton();

    savedNavButton.addEventListener('click', () => {
        const showSavedOnly = savedNavButton.getAttribute('aria-pressed') !== 'true';
        savedNavButton.setAttribute('aria-pressed', String(showSavedOnly));
        savedNavButton.classList.toggle('active', showSavedOnly);
        applySavedFilter();
    });

    function processCard(card) {
        if (card.dataset.examEnhanced) return;
        card.dataset.examEnhanced = 'true';

        const optionList = Array.from(card.children).find((child) => child.tagName === 'UL');
        if (optionList) {
            optionList.classList.add('exam-mcq-options');
            Array.from(optionList.children).forEach((option) => {
                if (option.tagName !== 'LI') return;
                option.classList.add('exam-option-item');
                option.setAttribute('role', 'button');
                option.setAttribute('tabindex', '0');
                const badge = option.querySelector(':scope > span');
                if (badge) badge.classList.add('exam-option-badge');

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
                };
                option.addEventListener('click', selectOption);
                option.addEventListener('keydown', (event) => {
                    if (event.key === 'Enter' || event.key === ' ') {
                        event.preventDefault();
                        selectOption();
                    }
                });
            });

            const actionRow = document.createElement('div');
            actionRow.className = 'exam-solution-actions';
            const solutionButton = document.createElement('button');
            solutionButton.type = 'button';
            solutionButton.className = 'exam-solution-toggle';
            solutionButton.textContent = 'সমাধান দেখুন';
            solutionButton.setAttribute('aria-expanded', 'false');
            actionRow.appendChild(solutionButton);

            const explanation = card.querySelector('details.rp-explain');
            if (explanation) card.insertBefore(actionRow, explanation);
            else card.appendChild(actionRow);

            solutionButton.addEventListener('click', () => {
                const revealed = solutionButton.getAttribute('aria-expanded') === 'true';
                revealSolution(card, !revealed);
                solutionButton.setAttribute('aria-expanded', String(!revealed));
                solutionButton.textContent = revealed ? 'সমাধান দেখুন' : 'সমাধান লুকান';
            });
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
                button.textContent = shouldReveal ? 'সমাধান লুকান' : 'সমাধান দেখুন';
            }
        });
        answersButton.setAttribute('aria-pressed', String(shouldReveal));
        answersButton.classList.toggle('active', shouldReveal);
    });

    fontsButton.addEventListener('click', () => {
        const open = !fontPanel.classList.contains('open');
        fontPanel.classList.toggle('open', open);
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
    fontApply.addEventListener('click', applyFont);
    fontInput.addEventListener('keydown', (event) => {
        if (event.key === 'Enter') applyFont();
    });
}

if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', initExamEnhancements, { once: true });
} else {
    initExamEnhancements();
}
