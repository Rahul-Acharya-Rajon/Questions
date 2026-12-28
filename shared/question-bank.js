(() => {
    const syncUrl = new URL("../jsonbin-sync.js", document.currentScript.src).href;
    if (!Array.from(document.scripts).some((script) => script.src === syncUrl)) {
        const syncScript = document.createElement("script");
        syncScript.src = syncUrl;
        document.head.appendChild(syncScript);
    }

    const pagePath = decodeURIComponent(window.location.pathname)
        .replace(/\\/g, "/")
        .toLowerCase();
    const bankScope = pagePath.includes("/onushiloni/")
        ? "onushiloni"
        : pagePath.includes("/question_bank/med/")
            ? "med"
            : pagePath.includes("/question_bank/varsity/")
                ? "varsity"
                : null;
    const supportedBank = bankScope
        && (pagePath.includes("/onushiloni/")
            || pagePath.includes("/question_bank/med/")
            || pagePath.includes("/question_bank/varsity/"))
        && !pagePath.includes("/question-bank-enhancer/")
        && /\.html$/.test(pagePath);
    const supportedProtocol = ["file:", "http:", "https:"].includes(window.location.protocol);

    if (!supportedProtocol || !supportedBank ||
        document.documentElement.classList.contains("qb-enhanced")) {
        return;
    }

    document.documentElement.classList.add("qb-enhanced");
    if (document.body) {
        document.body.classList.add("qb-enhanced");
    }

    document.querySelectorAll(".qbv-lock").forEach((element) => element.remove());
    document.querySelectorAll(".qb-more").forEach((element) => {
        element.remove();
    });

    if (!document.querySelector(".qb-site-footer")) {
        const footer = document.createElement("footer");
        footer.className = "qb-site-footer";
        footer.textContent = "© Rahul Acharya Rajon";
        document.body.appendChild(footer);
    }

    const lazyRenderStyle = document.createElement("style");
    lazyRenderStyle.textContent =
        ".stu-questions > .qb-q { content-visibility: auto; contain-intrinsic-size: auto 420px; }";
    document.head.append(lazyRenderStyle);

    const correctAnswers = new WeakMap();
    const answerKeySnapshots = new WeakMap();
    const reportSnapshots = new WeakMap();
    const teacherByCard = new WeakMap();
    const questionCards = document.querySelectorAll(".qb-q");
    questionCards.forEach((card, index) => {
        const serial = card.querySelector(".stu-q-num");
        if (serial) {
            serial.textContent = `${index + 1}.`;
        }
    });
    const questionList = document.querySelector(".stu-questions");
    const bankName = pagePath.substring(pagePath.lastIndexOf("/") + 1, pagePath.lastIndexOf("."));
    let revealMode = null;
    const legacyProgressStorageKey = `allin1exam:progress:${bankName}`;
    const progressStorageKey = `allin1exam:progress:${bankScope}:${bankName}`;
    const answerStateStorageKey = `${progressStorageKey}:answers`;
    let persistedAnsweredIds = new Set();
    let persistedAnswerStates = {};
    try {
        const storedProgress = JSON.parse(
            window.localStorage.getItem(progressStorageKey)
            || window.localStorage.getItem(legacyProgressStorageKey)
            || "[]"
        );
        if (Array.isArray(storedProgress)) {
            persistedAnsweredIds = new Set(storedProgress.filter((id) => typeof id === "string"));
        }
        const storedAnswerStates = JSON.parse(window.localStorage.getItem(answerStateStorageKey) || "{}");
        if (storedAnswerStates && typeof storedAnswerStates === "object" && !Array.isArray(storedAnswerStates)) {
            persistedAnswerStates = storedAnswerStates;
        }
    } catch (error) {
        persistedAnsweredIds = new Set();
        persistedAnswerStates = {};
    }

    const persistProgress = () => {
        const answerStates = {};
        const answeredIds = Array.from(questionCards)
            .filter((card) => card.classList.contains("qb-answered"))
            .map((card, index) => {
                const questionNumber = card.querySelector(".stu-q-num")
                    ?.textContent.trim().replace(/\.$/, "") || String(index + 1);
                const id = card.dataset.qid || questionNumber;
                if (card.dataset.qbSelectedIndex !== undefined) {
                    answerStates[id] = {
                        selectedIndex: Number(card.dataset.qbSelectedIndex),
                        answerCorrect: card.classList.contains("qb-answer-correct")
                    };
                }
                return id;
            });
        try {
            window.localStorage.setItem(progressStorageKey, JSON.stringify(answeredIds));
            window.localStorage.setItem(answerStateStorageKey, JSON.stringify(answerStates));
        } catch (error) {
            console.error("[Question Bank Enhancer] Could not save progress.", error);
        }
    };

    if (!questionList || questionCards.length === 0) {
        console.error("[Question Bank Enhancer] No question bank was found on the supported page.");
        return;
    }

    const toolbar = document.createElement("div");
    toolbar.className = "qb-toolbar";

    const progress = document.createElement("div");
    progress.className = "qb-progress";

    const progressHeading = document.createElement("div");
    progressHeading.className = "qb-progress-heading";
    progressHeading.textContent = "Answer Progress";

    const progressCount = document.createElement("span");
    progressCount.className = "qb-progress-count";
    progressCount.textContent = `0 / ${questionCards.length}`;

    const progressTrack = document.createElement("div");
    progressTrack.className = "qb-progress-track";
    progressTrack.setAttribute("role", "progressbar");
    progressTrack.setAttribute("aria-label", "উত্তরের অগ্রগতি");
    progressTrack.setAttribute("aria-valuemin", "0");
    progressTrack.setAttribute("aria-valuemax", String(questionCards.length));
    progressTrack.setAttribute("aria-valuenow", "0");

    const progressFill = document.createElement("div");
    progressFill.className = "qb-progress-fill";
    progressTrack.append(progressFill);
    progress.append(progressHeading, progressCount, progressTrack);

    const themeToggle = document.createElement("button");
    themeToggle.type = "button";
    themeToggle.className = "qb-theme-toggle";
    themeToggle.textContent = "Light Mode";
    themeToggle.setAttribute("aria-label", "Enable light mode");
    themeToggle.setAttribute("aria-pressed", "false");
    themeToggle.addEventListener("click", () => {
        const isLightTheme = document.documentElement.classList.toggle("qb-light-theme");
        themeToggle.textContent = isLightTheme ? "Dark Mode" : "Light Mode";
        themeToggle.setAttribute("aria-label", isLightTheme ? "Enable dark mode" : "Enable light mode");
        themeToggle.setAttribute("aria-pressed", String(isLightTheme));
    });

    const toolbarActions = document.createElement("div");
    toolbarActions.className = "qb-toolbar-actions";

    const showAllButton = document.createElement("button");
    showAllButton.type = "button";
    showAllButton.className = "qb-bulk-button qb-show-solutions";
    showAllButton.textContent = "All Answers + Explanations";
    showAllButton.setAttribute("aria-pressed", "false");

    const showAnswersButton = document.createElement("button");
    showAnswersButton.type = "button";
    showAnswersButton.className = "qb-bulk-button qb-show-answers";
    showAnswersButton.textContent = "Answers Only";
    showAnswersButton.setAttribute("aria-pressed", "false");

    const resetProgressButton = document.createElement("button");
    resetProgressButton.type = "button";
    resetProgressButton.className = "qb-bulk-button qb-reset-progress";
    resetProgressButton.innerHTML = '<span class="qb-reset-icon" aria-hidden="true">↻</span><span>Reset Progress</span>';
    resetProgressButton.setAttribute("aria-label", "Reset progress");

    const savedToggle = document.createElement("button");
    savedToggle.type = "button";
    savedToggle.className = "qb-bulk-button qb-saved-toggle";
    savedToggle.innerHTML =
        '<svg class="qb-saved-icon aio-icon" xmlns="http://www.w3.org/2000/svg" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" aria-hidden="true">' +
        '<path d="M4.5 18.212V8.23515C4.5 5.53157 4.5 4.17979 5.32376 3.33989C6.14752 2.5 7.47335 2.5 10.125 2.5H13.875C16.5267 2.5 17.8525 2.5 18.6762 3.33989C19.5 4.17979 19.5 5.53158 19.5 8.23515V18.212C19.5 20.1274 19.5 21.0852 18.8987 21.4076C18.2975 21.7301 17.5234 21.1875 15.9753 20.1024L14.1245 18.805C13.0964 18.0843 12.5824 17.724 12 17.724C11.4176 17.724 10.9036 18.0843 9.87552 18.805L8.02469 20.1024C6.47657 21.1875 5.70252 21.7301 5.10126 21.4076C4.5 21.0852 4.5 20.1274 4.5 18.212Z" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round"/>' +
        '</svg><span class="qb-saved-count">Saved (0)</span>';
    savedToggle.setAttribute("aria-label", "Show saved questions only");
    savedToggle.setAttribute("aria-expanded", "false");
    savedToggle.setAttribute("aria-pressed", "false");
    savedToggle.disabled = true;
    savedToggle.setAttribute("aria-disabled", "true");

    const toolbarStatus = document.createElement("span");
    toolbarStatus.className = "qb-toolbar-status";
    toolbarStatus.setAttribute("role", "status");
    toolbarStatus.setAttribute("aria-live", "polite");
    toolbarStatus.hidden = true;

    toolbarActions.append(showAllButton, showAnswersButton, themeToggle, resetProgressButton, savedToggle, toolbarStatus);
    toolbar.append(progress, toolbarActions);
    questionList.insertBefore(toolbar, questionList.firstElementChild);

    const teacherFilters = document.createElement("div");
    teacherFilters.className = "qb-teacher-filters";
    const teacherFilterLabel = document.createElement("span");
    teacherFilterLabel.className = "qb-teacher-filter-label";
    teacherFilterLabel.textContent = "স্যার অনুযায়ী:";
    const teacherFilterButtons = new Map();
    const teacherCards = new Map();

    const topicFilters = document.createElement("div");
    topicFilters.className = "qb-teacher-filters";
    const topicFilterLabel = document.createElement("span");
    topicFilterLabel.className = "qb-teacher-filter-label";
    topicFilterLabel.textContent = "টপিক অনুযায়ী:";
    const topicFilterButtons = new Map();
    const topicCards = new Map();

    const examFilters = document.createElement("div");
    examFilters.className = "qb-teacher-filters";
    const examFilterLabel = document.createElement("span");
    examFilterLabel.className = "qb-teacher-filter-label";
    examFilterLabel.textContent = "পরীক্ষা অনুযায়ী:";
    const examFilterButtons = new Map();
    const examCards = new Map();

    questionCards.forEach((card) => {
        const badges = Array.from(card.querySelectorAll(".q-tags .badge")).map((badge) => ({
            element: badge,
            text: (badge.innerText || badge.textContent).replace(/\s+/g, " ").trim()
        }));

        const teacherBadge = badges.find(({ text }) => /\bsir\b|স্যার/i.test(text));
        const teacherName = teacherBadge
            ? teacherBadge.text.split("·")[0].trim().replace(/\s+\d{4}(?:-\d{2})?$/, "").trim()
            : null;
        teacherByCard.set(card, teacherName);
        if (teacherName) {
            if (!teacherCards.has(teacherName)) teacherCards.set(teacherName, []);
            teacherCards.get(teacherName).push(card);
        }

        const topics = Array.from(new Set(badges
            .filter(({ element }) => element.classList.contains("neutral"))
            .map(({ text }) => text)
            .filter(Boolean)));
        card._qbTopics = topics;
        topics.forEach((topic) => {
            if (!topicCards.has(topic)) topicCards.set(topic, []);
            topicCards.get(topic).push(card);
        });

        const exams = badges
            .filter(({ element, text }) =>
                element.classList.contains("info") &&
                !/\bsir\b|স্যার|সম্ভাব্য অনুশীলনীর প্রশ্ন|likely practice/i.test(text))
            .map(({ text }) => text)
            .filter(Boolean);
        card._qbExams = exams;
        exams.forEach((exam) => {
            if (!examCards.has(exam)) examCards.set(exam, []);
            examCards.get(exam).push(card);
        });
    });

    Array.from(teacherCards.keys())
        .sort((left, right) => left.localeCompare(right))
        .forEach((teacherName) => {
            const button = document.createElement("button");
            button.type = "button";
            button.className = "qb-teacher-chip";
            button.textContent = teacherName;
            button.setAttribute("aria-pressed", "false");
            teacherFilterButtons.set(teacherName, button);
            teacherFilters.append(button);
        });

    Array.from(topicCards.keys())
        .sort((left, right) => left.localeCompare(right))
        .forEach((topic) => {
            const button = document.createElement("button");
            button.type = "button";
            button.className = "qb-teacher-chip";
            button.textContent = topic;
            button.setAttribute("aria-pressed", "false");
            topicFilterButtons.set(topic, button);
            topicFilters.append(button);
        });

    Array.from(examCards.keys())
        .sort((left, right) => left.localeCompare(right, undefined, { numeric: true }))
        .forEach((exam) => {
            const button = document.createElement("button");
            button.type = "button";
            button.className = "qb-teacher-chip";
            button.textContent = exam;
            button.setAttribute("aria-pressed", "false");
            examFilterButtons.set(exam, button);
            examFilters.append(button);
        });

    if (teacherCards.size > 0) {
        teacherFilters.insertBefore(teacherFilterLabel, teacherFilters.firstChild);
    } else {
        teacherFilters.hidden = true;
    }
    if (topicCards.size > 0) {
        topicFilters.insertBefore(topicFilterLabel, topicFilters.firstChild);
    } else {
        topicFilters.hidden = true;
    }
    if (examCards.size > 0) {
        examFilters.insertBefore(examFilterLabel, examFilters.firstChild);
    } else {
        examFilters.hidden = true;
    }

    const savedEmpty = document.createElement("p");
    savedEmpty.className = "qb-saved-empty";
    savedEmpty.textContent = "এই bank-এ কোনো প্রশ্ন Save করা নেই।";
    savedEmpty.hidden = true;
    questionList.insertBefore(teacherFilters, toolbar.nextSibling);
    questionList.insertBefore(topicFilters, teacherFilters.nextSibling);
    questionList.insertBefore(examFilters, topicFilters.nextSibling);
    questionList.insertBefore(savedEmpty, examFilters.nextSibling);

    const explanationIconMarkup = '<span aria-hidden="true" class="qb-explanation-icon"><svg viewBox="0 0 24 24"><path class="qb-bulb-glass" d="M8.5 14.5A7 7 0 1 1 15.5 14.5c-.9.7-1.5 1.5-1.5 2.5h-4c0-1-.6-1.8-1.5-2.5Z"/><path d="M9 18h6M10 22h4"/></svg></span>';

    const setExplanationVisibility = (card, visible) => {
        const explanation = card.querySelector(".stu-explain");
        const toggle = card.querySelector(".qb-explanation-toggle");
        if (!explanation || !toggle) {
            return;
        }

        explanation.hidden = !visible;
        toggle.setAttribute("aria-expanded", String(visible));
        toggle.innerHTML = explanationIconMarkup;
        toggle.title = visible ? "Hide explanation" : "Show explanation";
        toggle.setAttribute("aria-label", visible ? "Hide explanation" : "Show explanation");
        toggle.classList.toggle("is-active", visible);
    };

    const captureQuestionState = (card) => {
        const feedback = card.querySelector(".qb-feedback");
        const explanation = card.querySelector(".stu-explain");
        const toggle = card.querySelector(".qb-explanation-toggle");

        return {
            options: Array.from(card.querySelectorAll(".stu-opt")).map((option) => ({
                correct: option.classList.contains("is-correct"),
                wrong: option.classList.contains("is-wrong"),
                ariaChecked: option.getAttribute("aria-checked")
            })),
            keyRevealed: card.classList.contains("qb-key-revealed"),
            answerCorrect: card.classList.contains("qb-answer-correct"),
            feedback: feedback
                ? {
                    hidden: feedback.hidden,
                    correct: feedback.classList.contains("is-correct"),
                    wrong: feedback.classList.contains("is-wrong"),
                    text: feedback.textContent
                }
                : null,
            explanation: explanation ? { hidden: explanation.hidden } : null,
            toggle: toggle
                ? {
                    expanded: toggle.getAttribute("aria-expanded"),
                    text: toggle.textContent
                }
                : null
        };
    };

    const restoreQuestionState = (card, state) => {
        const options = card.querySelectorAll(".stu-opt");
        state.options.forEach((optionState, index) => {
            const option = options[index];
            if (!option) {
                return;
            }

            option.classList.toggle("is-correct", optionState.correct);
            option.classList.toggle("is-wrong", optionState.wrong);
            if (optionState.ariaChecked === null) {
                option.removeAttribute("aria-checked");
            } else {
                option.setAttribute("aria-checked", optionState.ariaChecked);
            }
        });

        card.classList.toggle("qb-key-revealed", state.keyRevealed);
        card.classList.toggle("qb-answer-correct", state.answerCorrect);

        const feedback = card.querySelector(".qb-feedback");
        if (feedback && state.feedback) {
            feedback.hidden = state.feedback.hidden;
            feedback.classList.toggle("is-correct", state.feedback.correct);
            feedback.classList.toggle("is-wrong", state.feedback.wrong);
            feedback.textContent = state.feedback.text;
        }

        const explanation = card.querySelector(".stu-explain");
        if (explanation && state.explanation) {
            explanation.hidden = state.explanation.hidden;
        }

        const toggle = card.querySelector(".qb-explanation-toggle");
        if (toggle && state.toggle) {
            toggle.setAttribute("aria-expanded", state.toggle.expanded);
            toggle.innerHTML = explanationIconMarkup;
            const visible = state.toggle.expanded === "true";
            toggle.title = visible ? "Hide explanation" : "Show explanation";
            toggle.setAttribute("aria-label", visible ? "Hide explanation" : "Show explanation");
            toggle.classList.toggle("is-active", visible);
        }
    };

    const resetAnswerKey = () => {
        questionCards.forEach((card) => {
            const previousState = answerKeySnapshots.get(card);
            if (previousState) {
                restoreQuestionState(card, previousState);
                answerKeySnapshots.delete(card);
            }
        });

        revealMode = null;
        showAllButton.classList.remove("is-active");
        showAllButton.setAttribute("aria-pressed", "false");
        showAnswersButton.classList.remove("is-active");
        showAnswersButton.setAttribute("aria-pressed", "false");
    };

    const revealAnswerKey = (mode) => {
        if (revealMode === mode) {
            resetAnswerKey();
            return;
        }

        if (Array.from(questionCards).some((card) =>
            card.dataset.qbInitialized !== "true")) {
            const initializeRemaining = () => {
                const chunkStart = nextCardIndex;
                while (nextCardIndex < questionCards.length &&
                    nextCardIndex - chunkStart < 8) {
                    initializeCard(questionCards[nextCardIndex], nextCardIndex);
                    nextCardIndex += 1;
                }

                if (nextCardIndex < questionCards.length) {
                    window.setTimeout(initializeRemaining, 0);
                } else {
                    revealAnswerKey(mode);
                }
            };
            window.setTimeout(initializeRemaining, 0);
            return;
        }

        if (revealMode === null) {
            questionCards.forEach((card) => {
                answerKeySnapshots.set(card, captureQuestionState(card));
            });
        }

        revealMode = mode;
        const includeExplanations = mode === "all";
        questionCards.forEach((card) => {
            const correctOption = correctAnswers.get(card);
            if (!correctOption) {
                return;
            }

            card.querySelectorAll(".stu-opt").forEach((option) => {
                option.classList.remove("is-correct", "is-wrong");
                option.setAttribute("aria-checked", "false");
            });
            correctOption.classList.add("is-correct");
            card.classList.add("qb-key-revealed");
            card.classList.remove("qb-answer-correct");

            const feedback = card.querySelector(".qb-feedback");
            if (feedback) {
                feedback.hidden = true;
                feedback.classList.remove("is-correct", "is-wrong");
            }

            setExplanationVisibility(card, includeExplanations);
        });

        showAllButton.classList.toggle("is-active", includeExplanations);
        showAllButton.setAttribute("aria-pressed", String(includeExplanations));
        showAnswersButton.classList.toggle("is-active", !includeExplanations);
        showAnswersButton.setAttribute("aria-pressed", String(!includeExplanations));
    };

    showAllButton.addEventListener("click", () => revealAnswerKey("all"));
    showAnswersButton.addEventListener("click", () => revealAnswerKey("answers"));

    const updateTopicProgress = () => {
        topicFilterButtons.forEach((button, topic) => {
            const topicCardsForTopic = topicCards.get(topic) || [];
            const total = topicCardsForTopic.length;
            const answered = topicCardsForTopic.filter((card) =>
                card.classList.contains("qb-answered")).length;
            const percentage = total > 0 ? Math.round((answered / total) * 100) : 0;
            button.textContent = `${topic} · ${total}টি প্রশ্ন · ${answered}/${total} (${percentage}%)`;
            button.title = `${topic}: ${total}টি প্রশ্ন, ${answered}টি উত্তর দেওয়া হয়েছে (${percentage}%)`;
            button.setAttribute(
                "aria-label",
                `${topic}, ${total}টি প্রশ্ন, ${answered}টি উত্তর দেওয়া হয়েছে, ${percentage}% সম্পন্ন`
            );
        });
    };

    const updateProgress = () => {
        const answeredCount = Array.from(questionCards)
            .filter((card) => card.classList.contains("qb-answered"))
            .length;
        const progressText = `${answeredCount} / ${questionCards.length}`;
        progressCount.textContent = progressText;
        progressTrack.setAttribute("aria-valuenow", String(answeredCount));
        progressTrack.setAttribute(
            "aria-valuetext",
            `${progressText} প্রশ্নের উত্তর দেওয়া হয়েছে`
        );
        progressFill.style.width = `${(answeredCount / questionCards.length) * 100}%`;
        updateTopicProgress();
    };

    updateProgress();

    resetProgressButton.addEventListener("click", () => {
        questionCards.forEach((card) => {
            card.classList.remove("qb-answered", "qb-answer-correct", "qb-key-revealed");
            card.querySelectorAll(".stu-opt").forEach((option) => {
                option.classList.remove("is-correct", "is-wrong");
                option.setAttribute("aria-checked", "false");
            });
            const feedback = card.querySelector(".qb-feedback");
            if (feedback) {
                feedback.hidden = true;
                feedback.classList.remove("is-correct", "is-wrong");
            }
        });
        try {
            window.localStorage.removeItem(progressStorageKey);
            window.localStorage.removeItem(answerStateStorageKey);
            window.localStorage.removeItem(legacyProgressStorageKey);
        } catch (error) {
            console.error("[Question Bank Enhancer] Could not reset progress.", error);
        }
        persistedAnsweredIds = new Set();
        updateProgress();
    });

    const savedButtons = [];
    const savedQuestionIds = new Set();
    const savedIdByCard = new WeakMap();
    const savedQuestionsStorageKey = "allin1exam:savedQuestionIds";
    const storageArea = typeof chrome !== "undefined" && chrome.storage && chrome.storage.local
        ? chrome.storage.local
        : null;
    let storageReady = false;
    let saveInProgress = false;
    let savedOnly = false;
    let activeTeacher = null;
    let activeTopic = null;
    let activeExam = null;

    const applySavedFilter = () => {
        let visibleSavedCount = 0;
        const savedCount = savedQuestionIds.size;
        const savedCountLabel = savedToggle.querySelector(".qb-saved-count");
        if (savedCountLabel) savedCountLabel.textContent = `Saved (${savedCount})`;
        questionCards.forEach((card) => {
            const id = savedIdByCard.get(card);
            const isSaved = Boolean(id && savedQuestionIds.has(id));
            const matchesTeacher = !activeTeacher || teacherByCard.get(card) === activeTeacher;
            const matchesTopic = !activeTopic || (card._qbTopics || []).includes(activeTopic);
            const matchesExam = !activeExam || (card._qbExams || []).includes(activeExam);
            const matchesFilters = matchesTeacher && matchesTopic && matchesExam;
            card.hidden = (savedOnly && !isSaved) || !matchesFilters;
            if (isSaved && matchesFilters) {
                visibleSavedCount += 1;
            }
        });

        savedEmpty.hidden = !savedOnly || visibleSavedCount > 0;
        teacherFilterButtons.forEach((button, teacherName) => {
            const isActive = activeTeacher === teacherName;
            button.classList.toggle("is-active", isActive);
            button.setAttribute("aria-pressed", String(isActive));
        });
        topicFilterButtons.forEach((button, topic) => {
            const isActive = activeTopic === topic;
            button.classList.toggle("is-active", isActive);
            button.setAttribute("aria-pressed", String(isActive));
        });
        examFilterButtons.forEach((button, exam) => {
            const isActive = activeExam === exam;
            button.classList.toggle("is-active", isActive);
            button.setAttribute("aria-pressed", String(isActive));
        });
        savedToggle.classList.toggle("is-active", savedOnly);
        savedToggle.setAttribute("aria-pressed", String(savedOnly));
        savedToggle.setAttribute(
            "aria-label",
            savedOnly
                ? `Show all questions (${savedCount} saved)`
                : `Show saved questions only (${savedCount} saved)`
        );
    };

    teacherFilterButtons.forEach((button, teacherName) => {
        button.addEventListener("click", () => {
            activeTeacher = activeTeacher === teacherName ? null : teacherName;
            applySavedFilter();
        });
    });

    topicFilterButtons.forEach((button, topic) => {
        button.addEventListener("click", () => {
            activeTopic = activeTopic === topic ? null : topic;
            applySavedFilter();
        });
    });

    examFilterButtons.forEach((button, exam) => {
        button.addEventListener("click", () => {
            activeExam = activeExam === exam ? null : exam;
            applySavedFilter();
        });
    });

    savedToggle.addEventListener("click", () => {
        if (!storageReady) {
            return;
        }

        savedOnly = !savedOnly;
        applySavedFilter();
    });

    const setSaveButtonState = (entry, isSaved) => {
        entry.button.classList.toggle("is-saved", isSaved);
        entry.button.setAttribute("aria-pressed", String(isSaved));
        entry.button.setAttribute(
            "aria-label",
            isSaved
                ? `Remove saved question ${entry.questionNumber}`
                : `Save question ${entry.questionNumber}`
        );
        entry.label.textContent = "";
        entry.button.dataset.saved = String(isSaved);
        entry.button.title = isSaved
            ? `Unsave question ${entry.questionNumber}`
            : `Save question ${entry.questionNumber}`;
    };

    const setSaveButtonsDisabled = (disabled) => {
        savedButtons.forEach(({ button }) => {
            button.disabled = disabled;
            button.setAttribute("aria-disabled", String(disabled));
        });
    };

    const showStorageError = (detail) => {
        console.error("[Question Bank Enhancer] Could not access saved questions.", detail);
        toolbarStatus.textContent = "Save করা যায়নি। Browser-এর site storage চালু আছে কি না দেখুন।";
        toolbarStatus.hidden = false;
    };

    const readSavedQuestions = (callback) => {
        if (storageArea) {
            storageArea.get({ savedQuestionIds: [] }, (result) => {
                const storageError = chrome.runtime.lastError;
                if (storageError) {
                    callback(storageError);
                    return;
                }

                if (!result ||
                    !Array.isArray(result.savedQuestionIds) ||
                    result.savedQuestionIds.some((id) => typeof id !== "string")) {
                    callback(new Error("Saved question data has an invalid format."));
                    return;
                }

                callback(null, result.savedQuestionIds);
            });
            return;
        }

        try {
            const serializedIds = window.localStorage.getItem(savedQuestionsStorageKey);
            const ids = serializedIds === null ? [] : JSON.parse(serializedIds);
            if (!Array.isArray(ids) || ids.some((id) => typeof id !== "string")) {
                throw new Error("Saved question data has an invalid format.");
            }
            callback(null, ids);
        } catch (error) {
            callback(error);
        }
    };

    const writeSavedQuestions = (callback) => {
        const ids = Array.from(savedQuestionIds);
        if (storageArea) {
            storageArea.set({ savedQuestionIds: ids }, () => {
                callback(chrome.runtime.lastError || null);
            });
            return;
        }

        try {
            window.localStorage.setItem(savedQuestionsStorageKey, JSON.stringify(ids));
            callback(null);
        } catch (error) {
            callback(error);
        }
    };

    const persistSavedQuestions = (entry) => {
        if (!storageReady || saveInProgress) {
            return;
        }

        const wasSaved = savedQuestionIds.has(entry.id);
        if (wasSaved) {
            savedQuestionIds.delete(entry.id);
        } else {
            savedQuestionIds.add(entry.id);
        }
        setSaveButtonState(entry, !wasSaved);
        applySavedFilter();

        saveInProgress = true;
        setSaveButtonsDisabled(true);
        writeSavedQuestions((storageError) => {
            if (storageError) {
                if (wasSaved) {
                    savedQuestionIds.add(entry.id);
                } else {
                    savedQuestionIds.delete(entry.id);
                }
                setSaveButtonState(entry, wasSaved);
                applySavedFilter();
                showStorageError(storageError.message);
            }

            saveInProgress = false;
            setSaveButtonsDisabled(false);
        });
    };

    const initializeCard = (card, index) => {
        if (card.dataset.qbInitialized === "true") {
            return;
        }
        card.dataset.qbInitialized = "true";
        const serial = card.querySelector(".stu-q-num");
        if (serial) {
            serial.textContent = `${index + 1}.`;
        }
        const storedQuestionNumber = String(index + 1);
        const storedQuestionId = card.dataset.qid || storedQuestionNumber;
        if (persistedAnsweredIds.has(storedQuestionId)) {
            card.classList.add("qb-answered");
        }

        const optionGroup = card.querySelector(".stu-options");
        const explanation = card.querySelector(".stu-explain");
        const options = optionGroup
            ? Array.from(optionGroup.querySelectorAll(".stu-opt"))
            : [];
        const correctOption = options.find((option) =>
            option.getAttribute("data-state") === "right" ||
            Boolean(option.querySelector(".sr-only")?.textContent.toLowerCase().includes("correct answer"))
        );

        if (!optionGroup || options.length === 0) {
            console.error("[Question Bank Enhancer] Question has no answer options.", card);
            return;
        }

        if (!correctOption) {
            console.error("[Question Bank Enhancer] Could not identify the correct answer.", card);
            return;
        }

        const saveButton = card.querySelector(".q-save");
        if (saveButton) {
            const saveIcon = saveButton.querySelector("svg");
            const saveLabel = document.createElement("span");
            saveLabel.className = "qb-save-label";
            if (saveIcon) {
                saveButton.replaceChildren(saveIcon, saveLabel);
            } else {
                saveButton.replaceChildren(saveLabel);
            }
            saveLabel.setAttribute("aria-hidden", "true");

            const questionNumber = String(index + 1);
            const id = `${bankName}:${card.dataset.qid || questionNumber}`;
            const entry = { button: saveButton, id, label: saveLabel, questionNumber };
            savedButtons.push(entry);
            savedIdByCard.set(card, id);
            saveButton.disabled = true;
            saveButton.setAttribute("aria-disabled", "true");
            setSaveButtonState(entry, false);
            saveButton.addEventListener("click", () => persistSavedQuestions(entry));
        }

        correctAnswers.set(card, correctOption);
        correctOption.removeAttribute("data-state");

        options.forEach((option) => {
            option.disabled = false;
            option.setAttribute("aria-disabled", "false");
            option.setAttribute("aria-checked", "false");
        });

        const reportButton = card.querySelector(".q-report");
        if (reportButton) {
            reportButton.setAttribute("aria-pressed", "false");
            reportButton.setAttribute("aria-label", "উত্তর ও ব্যাখ্যা দেখান");
            reportButton.addEventListener("click", () => {
                const isRevealed = reportButton.classList.contains("is-revealed");
                if (isRevealed) {
                    const previousState = reportSnapshots.get(card);
                    if (previousState) {
                        restoreQuestionState(card, previousState);
                        reportSnapshots.delete(card);
                    }
                    reportButton.classList.remove("is-revealed");
                    reportButton.setAttribute("aria-pressed", "false");
                    reportButton.setAttribute("aria-label", "উত্তর ও ব্যাখ্যা দেখান");
                    return;
                }

                reportSnapshots.set(card, captureQuestionState(card));
                options.forEach((option) => {
                    option.classList.remove("is-correct", "is-wrong");
                    option.setAttribute("aria-checked", "false");
                });
                correctOption.classList.add("is-correct");
                card.classList.add("qb-key-revealed");
                setExplanationVisibility(card, true);

                const feedback = card.querySelector(".qb-feedback");
                if (feedback) {
                    feedback.hidden = true;
                    feedback.classList.remove("is-correct", "is-wrong");
                }

                reportButton.classList.add("is-revealed");
                reportButton.setAttribute("aria-pressed", "true");
                reportButton.setAttribute("aria-label", "উত্তর ও ব্যাখ্যা লুকান");
            });
        }

        const feedback = document.createElement("p");
        feedback.className = "qb-feedback";
        feedback.setAttribute("aria-live", "polite");
        feedback.hidden = true;
        optionGroup.insertAdjacentElement("afterend", feedback);

        if (explanation) {
            const toggle = document.createElement("button");
            const explanationId = `qb-explanation-${index + 1}`;
            const explanationHeading = explanation.querySelector("strong");
            toggle.type = "button";
            toggle.className = "qb-explanation-toggle";
            toggle.innerHTML = explanationIconMarkup;
            toggle.setAttribute("aria-expanded", "false");
            toggle.setAttribute("aria-controls", explanationId);
            toggle.title = "Show explanation";
            toggle.setAttribute("aria-label", "Show explanation");
            if (explanationHeading) {
                explanationHeading.textContent = "ব্যাখ্যা";
            }
            explanation.id = explanationId;
            explanation.hidden = true;
            const status = card.querySelector(".q-status");
            if (status) {
                status.append(toggle);
            } else {
                explanation.insertAdjacentElement("beforebegin", toggle);
            }

            toggle.addEventListener("click", () => {
                explanation.hidden = !explanation.hidden;
                toggle.setAttribute("aria-expanded", String(!explanation.hidden));
                toggle.innerHTML = explanationIconMarkup;
                toggle.title = explanation.hidden ? "Show explanation" : "Hide explanation";
                toggle.setAttribute("aria-label", explanation.hidden ? "Show explanation" : "Hide explanation");
                toggle.classList.toggle("is-active", !explanation.hidden);
            });
        }

        const persistedAnswer = persistedAnswerStates[storedQuestionId];
        if (persistedAnswer && Number.isInteger(persistedAnswer.selectedIndex) && options[persistedAnswer.selectedIndex]) {
            const persistedOption = options[persistedAnswer.selectedIndex];
            options.forEach((option) => {
                option.classList.remove("is-correct", "is-wrong");
                option.setAttribute("aria-checked", String(option === persistedOption));
            });
            correctOption.classList.add("is-correct");
            if (persistedOption !== correctOption) {
                persistedOption.classList.add("is-wrong");
            }
            card.dataset.qbSelectedIndex = String(persistedAnswer.selectedIndex);
            card.classList.add("qb-answered");
            card.classList.toggle("qb-answer-correct", persistedOption === correctOption);
            feedback.hidden = false;
            feedback.classList.toggle("is-correct", persistedOption === correctOption);
            feedback.classList.toggle("is-wrong", persistedOption !== correctOption);
            feedback.textContent = persistedOption === correctOption ? "সঠিক!" : "ভুল!";
        }

        optionGroup.addEventListener("click", (event) => {
            const target = event.target;
            if (!(target instanceof Element)) {
                return;
            }

            const selectedOption = target.closest(".stu-opt");
            if (!selectedOption || !optionGroup.contains(selectedOption)) {
                return;
            }

            card.classList.remove("qb-key-revealed");
            options.forEach((option) => {
                option.classList.remove("is-correct", "is-wrong");
                option.setAttribute("aria-checked", String(option === selectedOption));
            });

            const answerIsCorrect = selectedOption === correctAnswers.get(card);
            correctAnswers.get(card).classList.add("is-correct");
            if (!answerIsCorrect) {
                selectedOption.classList.add("is-wrong");
            }

            const firstAttempt = !card.classList.contains("qb-answered");
            card.classList.add("qb-answered");
            card.classList.toggle("qb-answer-correct", answerIsCorrect);
            card.dataset.qbSelectedIndex = String(options.indexOf(selectedOption));
            if (firstAttempt) {
                updateProgress();
                persistProgress();
            } else {
                persistProgress();
            }
            feedback.hidden = false;
            feedback.classList.toggle("is-correct", answerIsCorrect);
            feedback.classList.toggle("is-wrong", !answerIsCorrect);
            feedback.textContent = answerIsCorrect
                ? "সঠিক!"
                : "ভুল!";

            const previousState = answerKeySnapshots.get(card);
            if (previousState) {
                const updatedState = captureQuestionState(card);
                updatedState.explanation = previousState.explanation;
                updatedState.toggle = previousState.toggle;
                answerKeySnapshots.set(card, updatedState);
            }
        });
    };

    const scheduleIdle = (callback) => {
        if ("requestIdleCallback" in window) {
            window.requestIdleCallback(callback, { timeout: 500 });
        } else {
            window.setTimeout(callback, 0);
        }
    };

    let nextCardIndex = 0;
    const initializeCardChunk = () => {
        const chunkStart = nextCardIndex;
        while (nextCardIndex < questionCards.length &&
            nextCardIndex - chunkStart < 8) {
            initializeCard(questionCards[nextCardIndex], nextCardIndex);
            nextCardIndex += 1;
        }

        if (nextCardIndex < questionCards.length) {
            scheduleIdle(initializeCardChunk);
            return;
        }

        updateProgress();
        readSavedQuestions((storageError, savedIds) => {
            if (storageError) {
                showStorageError(storageError.message);
                return;
            }

            savedIds.forEach((id) => savedQuestionIds.add(id));
            savedButtons.forEach((entry) => {
                setSaveButtonState(entry, savedQuestionIds.has(entry.id));
            });
            storageReady = true;
            setSaveButtonsDisabled(false);
            savedToggle.disabled = false;
            savedToggle.setAttribute("aria-disabled", "false");
            applySavedFilter();
        });
    };

    scheduleIdle(initializeCardChunk);
})();
