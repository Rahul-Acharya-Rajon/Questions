(() => {
    const pagePath = decodeURIComponent(window.location.pathname)
        .replace(/\\/g, "/")
        .toLowerCase();
    const supportedBank = /\/c(?:101|102|103|104|105|201|202)\.html$/.test(pagePath);
    const supportedProtocol = ["file:", "http:", "https:"].includes(window.location.protocol);

    if (!supportedProtocol || !supportedBank ||
        document.documentElement.classList.contains("qb-enhanced")) {
        return;
    }

    document.documentElement.classList.add("qb-enhanced");
    if (document.body) {
        document.body.classList.add("qb-enhanced");
    }

    const correctAnswers = new WeakMap();
    const answerKeySnapshots = new WeakMap();
    const teacherByCard = new WeakMap();
    const questionCards = document.querySelectorAll(".qb-q");
    const questionList = document.querySelector(".stu-questions");
    const bankName = pagePath.substring(pagePath.lastIndexOf("/") + 1, pagePath.lastIndexOf("."));
    let revealMode = null;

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
    progressHeading.textContent = "উত্তরের অগ্রগতি";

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
    themeToggle.textContent = "লাইট মোড";
    themeToggle.setAttribute("aria-label", "লাইট মোড চালু করুন");
    themeToggle.setAttribute("aria-pressed", "false");
    themeToggle.addEventListener("click", () => {
        const isLightTheme = document.documentElement.classList.toggle("qb-light-theme");
        themeToggle.textContent = isLightTheme ? "ডার্ক মোড" : "লাইট মোড";
        themeToggle.setAttribute("aria-label", `${themeToggle.textContent} চালু করুন`);
        themeToggle.setAttribute("aria-pressed", String(isLightTheme));
    });

    const toolbarActions = document.createElement("div");
    toolbarActions.className = "qb-toolbar-actions";

    const showAllButton = document.createElement("button");
    showAllButton.type = "button";
    showAllButton.className = "qb-bulk-button qb-show-solutions";
    showAllButton.textContent = "সব উত্তর + ব্যাখ্যা";
    showAllButton.setAttribute("aria-pressed", "false");

    const showAnswersButton = document.createElement("button");
    showAnswersButton.type = "button";
    showAnswersButton.className = "qb-bulk-button qb-show-answers";
    showAnswersButton.textContent = "শুধু উত্তর";
    showAnswersButton.setAttribute("aria-pressed", "false");

    const savedToggle = document.createElement("button");
    savedToggle.type = "button";
    savedToggle.className = "qb-bulk-button qb-saved-toggle";
    savedToggle.textContent = "Saved";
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

    toolbarActions.append(showAllButton, showAnswersButton, themeToggle, savedToggle, toolbarStatus);
    toolbar.append(progress, toolbarActions);
    questionList.insertBefore(toolbar, questionList.firstElementChild);

    const teacherFilters = document.createElement("div");
    teacherFilters.className = "qb-teacher-filters";
    teacherFilters.hidden = bankName !== "c101";
    const teacherFilterLabel = document.createElement("span");
    teacherFilterLabel.className = "qb-teacher-filter-label";
    teacherFilterLabel.textContent = "স্যার অনুযায়ী:";
    const teacherFilterButtons = new Map();
    const teacherCards = new Map();

    if (bankName === "c101") {
        questionCards.forEach((card) => {
            const teacherBadge = Array.from(
                card.querySelectorAll(".q-tags .badge.info")
            ).map((badge) => (badge.innerText || badge.textContent).replace(/\s+/g, " ").trim())
                .find((tag) => /\bsir\b|স্যার/i.test(tag));

            if (!teacherBadge) {
                teacherByCard.set(card, null);
                return;
            }

            const teacherName = teacherBadge
                .split("·")[0]
                .trim()
                .replace(/\s+\d{4}(?:-\d{2})?$/, "")
                .trim();
            if (!teacherName) {
                teacherByCard.set(card, null);
                return;
            }

            teacherByCard.set(card, teacherName);
            if (!teacherCards.has(teacherName)) {
                teacherCards.set(teacherName, []);
            }
            teacherCards.get(teacherName).push(card);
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
    }

    if (teacherCards.size > 0) {
        teacherFilters.insertBefore(teacherFilterLabel, teacherFilters.firstChild);
    } else {
        teacherFilters.hidden = true;
    }

    const savedEmpty = document.createElement("p");
    savedEmpty.className = "qb-saved-empty";
    savedEmpty.textContent = "এই bank-এ কোনো প্রশ্ন Save করা নেই।";
    savedEmpty.hidden = true;
    questionList.insertBefore(teacherFilters, toolbar.nextSibling);
    questionList.insertBefore(savedEmpty, teacherFilters.nextSibling);

    const setExplanationVisibility = (card, visible) => {
        const explanation = card.querySelector(".stu-explain");
        const toggle = card.querySelector(".qb-explanation-toggle");
        if (!explanation || !toggle) {
            return;
        }

        explanation.hidden = !visible;
        toggle.setAttribute("aria-expanded", String(visible));
        toggle.textContent = visible ? "ব্যাখ্যা লুকান" : "ব্যাখ্যা দেখুন";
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
            toggle.textContent = state.toggle.text;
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
    };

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

    const applySavedFilter = () => {
        let visibleSavedCount = 0;
        questionCards.forEach((card) => {
            const id = savedIdByCard.get(card);
            const isSaved = Boolean(id && savedQuestionIds.has(id));
            const matchesTeacher = !activeTeacher || teacherByCard.get(card) === activeTeacher;
            card.hidden = (savedOnly && !isSaved) || !matchesTeacher;
            if (isSaved && matchesTeacher) {
                visibleSavedCount += 1;
            }
        });

        savedEmpty.hidden = !savedOnly || visibleSavedCount > 0;
        teacherFilterButtons.forEach((button, teacherName) => {
            const isActive = activeTeacher === teacherName;
            button.classList.toggle("is-active", isActive);
            button.setAttribute("aria-pressed", String(isActive));
        });
        savedToggle.classList.toggle("is-active", savedOnly);
        savedToggle.setAttribute("aria-pressed", String(savedOnly));
        savedToggle.setAttribute(
            "aria-label",
            savedOnly ? "Show all questions" : "Show saved questions only"
        );
    };

    teacherFilterButtons.forEach((button, teacherName) => {
        button.addEventListener("click", () => {
            activeTeacher = activeTeacher === teacherName ? null : teacherName;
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
        entry.label.textContent = isSaved ? "Saved" : "Save";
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

    questionCards.forEach((card, index) => {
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

            const questionNumber = card.querySelector(".stu-q-num")
                ?.textContent.trim().replace(/\.$/, "") || String(index + 1);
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
            toggle.textContent = "ব্যাখ্যা দেখুন";
            toggle.setAttribute("aria-expanded", "false");
            toggle.setAttribute("aria-controls", explanationId);
            if (explanationHeading) {
                explanationHeading.textContent = "ব্যাখ্যা";
            }
            explanation.id = explanationId;
            explanation.hidden = true;
            explanation.insertAdjacentElement("beforebegin", toggle);

            toggle.addEventListener("click", () => {
                explanation.hidden = !explanation.hidden;
                toggle.setAttribute("aria-expanded", String(!explanation.hidden));
                toggle.textContent = explanation.hidden ? "ব্যাখ্যা দেখুন" : "ব্যাখ্যা লুকান";
            });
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
            if (firstAttempt) {
                updateProgress();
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
    });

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
})();
