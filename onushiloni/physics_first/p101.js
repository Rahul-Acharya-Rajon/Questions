(function () {
    "use strict";

    var STORAGE_KEY = "p101-saved-mcqs";
    var FONT_KEY = "p101-font-scale";
    var fontSizes = [90, 100, 110, 120];
    var savedIds = readSaved();
    var explanationsOn = false;
    var answersOn = false;
    var savedOnly = false;

    function readSaved() {
        try {
            var value = JSON.parse(localStorage.getItem(STORAGE_KEY) || "[]");
            return Array.isArray(value) ? value : [];
        } catch (error) {
            return [];
        }
    }

    function writeSaved(ids) {
        try { localStorage.setItem(STORAGE_KEY, JSON.stringify(ids)); } catch (error) {}
    }

    function unique(ids) {
        return ids.filter(function (id, index) { return ids.indexOf(id) === index; });
    }

    function questionId(question) {
        var wrapper = question.closest(".qb-q");
        return wrapper ? wrapper.getAttribute("data-qid") : question.getAttribute("aria-label");
    }

    function hasGreenCorrectMark(option) {
        var computed = window.getComputedStyle(option);
        var svg = option.querySelector("svg");
        var svgComputed = svg ? window.getComputedStyle(svg) : null;
        var greenColor = /^(rgb\(.*(?:0,\s*(?:128|150|180)|rgb\(21,\s*128,\s*61)|#(?:15803d|22c55e))/i;
        return option.getAttribute("data-state") === "right" ||
            option.classList.contains("is-correct") ||
            option.classList.contains("correct") ||
            greenColor.test(computed.backgroundColor) ||
            (svgComputed && greenColor.test(svgComputed.color));
    }

    function detectCorrectOptions() {
        document.querySelectorAll(".stu-q").forEach(function (question) {
            question.querySelectorAll(".stu-opt").forEach(function (option) {
                if (hasGreenCorrectMark(option)) option.setAttribute("data-state", "right");
            });
        });
    }

    function setAnswers(on) {
        answersOn = on;
        document.querySelectorAll(".stu-q").forEach(function (question) {
            question.classList.toggle("show-answer", on);
        });
        document.getElementById("answerToggle").setAttribute("aria-pressed", String(on));
    }

    function setExplanations(on) {
        explanationsOn = on;
        document.querySelectorAll(".stu-q").forEach(function (question) {
            question.classList.toggle("show-explanation", on);
        });
        document.getElementById("explainToggle").setAttribute("aria-pressed", String(on));
    }

    function applySavedFilter() {
        document.querySelectorAll(".qb-q").forEach(function (wrapper) {
            wrapper.classList.toggle("saved-hidden", savedOnly && savedIds.indexOf(wrapper.getAttribute("data-qid")) === -1);
        });
    }

    function syncSaveButtons() {
        document.querySelectorAll(".stu-q").forEach(function (question) {
            var button = question.querySelector(".q-save");
            if (!button) return;
            var saved = savedIds.indexOf(questionId(question)) !== -1;
            button.classList.toggle("is-saved", saved);
            button.setAttribute("aria-pressed", String(saved));
            button.innerHTML = saved ? "Saved" : "Save";
        });
    }

    function setFont(size) {
        document.documentElement.style.setProperty("--mcq-font-scale", size + "%");
        document.getElementById("fontToggle").textContent = "Font: " + size + "%";
        try { localStorage.setItem(FONT_KEY, String(size)); } catch (error) {}
    }

    detectCorrectOptions();
    syncSaveButtons();

    var storedFont = parseInt(localStorage.getItem(FONT_KEY) || "100", 10);
    setFont(fontSizes.indexOf(storedFont) === -1 ? 100 : storedFont);

    document.getElementById("explainToggle").addEventListener("click", function () {
        explanationsOn = !explanationsOn;
        setExplanations(explanationsOn);
        setAnswers(explanationsOn);
    });

    document.getElementById("answerToggle").addEventListener("click", function () {
        setAnswers(!answersOn);
        if (explanationsOn) setExplanations(false);
    });

    document.getElementById("fontToggle").addEventListener("click", function () {
        var current = parseInt(document.getElementById("fontToggle").textContent.replace(/\D/g, ""), 10);
        setFont(fontSizes[(fontSizes.indexOf(current) + 1) % fontSizes.length]);
    });

    document.getElementById("savedToggle").addEventListener("click", function () {
        savedOnly = !savedOnly;
        this.setAttribute("aria-pressed", String(savedOnly));
        applySavedFilter();
    });

    document.addEventListener("click", function (event) {
        var button = event.target.closest(".q-save");
        if (!button) return;
        var question = button.closest(".stu-q");
        var id = questionId(question);
        var index = savedIds.indexOf(id);
        if (index === -1) savedIds.push(id);
        else savedIds.splice(index, 1);
        savedIds = unique(savedIds);
        writeSaved(savedIds);
        syncSaveButtons();
        applySavedFilter();
    });

    applySavedFilter();
})();
