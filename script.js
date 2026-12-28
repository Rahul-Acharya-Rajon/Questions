(() => {
    const script = document.createElement("script");
    script.src = new URL("./jsonbin-sync.js", document.currentScript.src).href;
    document.head.appendChild(script);
})();

var savedTheme = null;
try {
    savedTheme = localStorage.getItem("mcq-theme");
} catch (error) {
    console.warn("Could not read the saved theme preference.", error);
}

var savedBackgroundTheme = null;
try {
    savedBackgroundTheme = localStorage.getItem("mcq-background-theme");
} catch (error) {
    console.warn("Could not read the saved background preference.", error);
}

var savedFontTheme = null;
try {
    savedFontTheme = localStorage.getItem("mcq-font-theme");
} catch (error) {
    console.warn("Could not read the saved font preference.", error);
}

// The question HTML already contains KaTeX's MathML fallback and HTML rendering.
// If KaTeX's stylesheet is not loaded, MathML is displayed in addition to the
// HTML expression. Hide only that fallback while preserving it for assistive
// technologies; this also prevents the expression from appearing twice.
(function ensureKatexFallbackStyles() {
    if (!document.getElementById("mcq-katex-stylesheet")) {
        var katexStylesheet = document.createElement("link");
        katexStylesheet.id = "mcq-katex-stylesheet";
        katexStylesheet.rel = "stylesheet";
        katexStylesheet.href = "https://cdn.jsdelivr.net/npm/katex@0.16.11/dist/katex.min.css";
        (document.head || document.documentElement).appendChild(katexStylesheet);
    }

    if (document.getElementById("mcq-katex-fallback-style")) {
        return;
    }

    var style = document.createElement("style");
    style.id = "mcq-katex-fallback-style";
    style.textContent =
        ".katex { display: inline-block; text-indent: 0; }" +
        ".katex-mathml { position: absolute !important; width: 1px !important; height: 1px !important;" +
        "padding: 0 !important; border: 0 !important; overflow: hidden !important;" +
        "clip: rect(1px, 1px, 1px, 1px) !important; clip-path: inset(50%) !important;" +
        "white-space: nowrap !important; }" +
        ".katex-html { display: inline-block; }";
    (document.head || document.documentElement).appendChild(style);
})();

var initialTheme = savedTheme === "light" || savedTheme === "dark"
    ? savedTheme
    : window.matchMedia && window.matchMedia("(prefers-color-scheme: light)").matches
        ? "light"
        : "dark";
document.documentElement.setAttribute("data-theme", initialTheme);

document.addEventListener("DOMContentLoaded", function () {
    var questions = Array.from(document.querySelectorAll("[data-question-id]"));
    var questionStates = [];
    var mcqProgressStorageKey;
    try {
        mcqProgressStorageKey = "mcqAnswers:" + decodeURIComponent(window.location.pathname).toLowerCase();
    } catch (error) {
        mcqProgressStorageKey = "mcqAnswers:" + window.location.pathname.toLowerCase();
    }
    var persistedMcqAnswers = {};
    try {
        var storedMcqAnswers = JSON.parse(localStorage.getItem(mcqProgressStorageKey) || "{}");
        if (storedMcqAnswers && typeof storedMcqAnswers === "object" && !Array.isArray(storedMcqAnswers)) {
            persistedMcqAnswers = storedMcqAnswers;
        }
    } catch (error) {
        persistedMcqAnswers = {};
    }

    function persistMcqAnswers() {
        var answers = {};
        questionStates.forEach(function (state, index) {
            if (!state.answered) return;
            answers[index] = {
                selectedIndex: state.options.indexOf(state.selectedOption),
                answerCorrect: state.answerCorrect
            };
        });
        try {
            localStorage.setItem(mcqProgressStorageKey, JSON.stringify(answers));
        } catch (error) {
            console.warn("Could not save MCQ answers.", error);
        }
    }
    var performanceCharts = [];
    var performancePanel = null;
    var timeMode = false;
    var timerRunning = false;
    var timerElapsed = 0;
    var timerStartedAt = 0;
    var timerInterval = null;
    var timerDisplay = null;
    var timerStatus = null;
    var timerStartButton = null;
    var timerResetButton = null;
    var timerPanel = null;
    var questionContainer = questions.length > 0 ? questions[0].parentElement : null;
    var backgroundThemes = [
        { id: "default", name: "Default · আগের wallpaper", colors: [] },
        { id: "aurora", name: "Aurora · অরোরা", colors: [[88, 190, 255], [83, 224, 180], [150, 128, 255]] },
        { id: "ocean", name: "Ocean · নীল সাগর", colors: [[54, 169, 235], [42, 116, 196], [98, 222, 225]] },
        { id: "sunset", name: "Sunset · সূর্যাস্ত", colors: [[255, 139, 93], [255, 198, 112], [220, 100, 160]] },
        { id: "lavender", name: "Lavender · ল্যাভেন্ডার", colors: [[165, 133, 255], [216, 166, 255], [116, 161, 255]] },
        { id: "emerald", name: "Emerald · পান্না", colors: [[28, 180, 125], [140, 220, 155], [40, 145, 130]] },
        { id: "rose", name: "Rose Quartz · গোলাপি", colors: [[255, 140, 180], [255, 198, 210], [180, 135, 225]] },
        { id: "golden-hour", name: "Golden Hour · সোনালি", colors: [[255, 184, 77], [255, 218, 125], [235, 145, 83]] },
        { id: "arctic", name: "Arctic · হিমশীতল", colors: [[113, 210, 255], [201, 239, 255], [132, 178, 255]] },
        { id: "midnight", name: "Midnight · মধ্যরাত", colors: [[76, 80, 170], [137, 95, 205], [35, 44, 99]] },
        { id: "desert", name: "Desert · মরুভূমি", colors: [[218, 169, 112], [244, 213, 162], [192, 132, 88]] },
        { id: "sakura", name: "Sakura · সাকুরা", colors: [[255, 162, 193], [255, 215, 225], [194, 165, 231]] },
        { id: "forest", name: "Forest · বনভূমি", colors: [[39, 139, 92], [110, 183, 117], [28, 96, 103]] },
        { id: "nebula", name: "Nebula · নীহারিকা", colors: [[145, 83, 220], [72, 115, 220], [231, 91, 178]] },
        { id: "peach", name: "Peach · পিচ", colors: [[255, 174, 135], [255, 215, 180], [244, 140, 145]] },
        { id: "glacier", name: "Glacier · হিমবাহ", colors: [[62, 195, 205], [140, 231, 236], [91, 164, 232]] },
        { id: "deep-teal", name: "Deep Teal · টিল", colors: [[0, 153, 160], [55, 207, 184], [28, 103, 128]] },
        { id: "ruby", name: "Ruby · চুনি", colors: [[211, 55, 91], [249, 118, 124], [119, 53, 114]] },
        { id: "sandstone", name: "Sandstone · বেলেপাথর", colors: [[190, 148, 99], [232, 201, 146], [160, 120, 87]] },
        { id: "cobalt", name: "Cobalt · কোবাল্ট", colors: [[49, 97, 223], [65, 177, 255], [126, 120, 255]] },
        { id: "monochrome", name: "Monochrome · ধূসর", colors: [[150, 164, 182], [211, 219, 229], [101, 113, 132]] },
        { id: "mint", name: "Mint · পুদিনা", colors: [[86, 208, 156], [168, 239, 204], [100, 183, 188]] },
        { id: "crimson", name: "Crimson · গাঢ় লাল", colors: [[178, 36, 82], [235, 94, 105], [102, 39, 82]] },
        { id: "meadow", name: "Meadow · বসন্ত", colors: [[111, 197, 91], [221, 231, 141], [59, 161, 130]] },
        { id: "holographic", name: "Holographic · রঙধনু", colors: [[75, 213, 219], [204, 111, 255], [255, 180, 118]] },
        { id: "bengal-evening", name: "Bengal Evening · বাংলার সন্ধ্যা", colors: [[245, 133, 72], [235, 82, 105], [32, 136, 104]] }
    ];
    var fontThemes = [
        { id: "atma", name: "Atma", stack: '"Atma", "Nirmala UI", sans-serif' },
        { id: "baloo-da-2", name: "Baloo Da 2", stack: '"Baloo Da 2", "Nirmala UI", sans-serif' },
        { id: "anek-bangla", name: "Anek Bangla", stack: '"Anek Bangla", "Nirmala UI", sans-serif' },
        { id: "galada", name: "Galada", stack: '"Galada", "Nirmala UI", sans-serif' },
        { id: "hind-siliguri", name: "Hind Siliguri", stack: '"Hind Siliguri", "Nirmala UI", sans-serif' },
        { id: "mina", name: "Mina", stack: '"Mina", "Nirmala UI", sans-serif' },
        { id: "mukta", name: "Mukta", stack: '"Mukta", "Nirmala UI", sans-serif' },
        { id: "noto-sans-bengali", name: "Noto Sans Bengali", stack: '"Noto Sans Bengali", "Nirmala UI", sans-serif' },
        { id: "noto-serif-bengali", name: "Noto Serif Bengali", stack: '"Noto Serif Bengali", "Nirmala UI", serif' },
        { id: "tiro-bangla", name: "Tiro Bangla", stack: '"Tiro Bangla", "Nirmala UI", serif' },
        { id: "nirmala-ui", name: "Nirmala UI", stack: '"Nirmala UI", sans-serif' },
        { id: "siyam-rupali", name: "Siyam Rupali", stack: '"Siyam Rupali", "Nirmala UI", sans-serif' },
        { id: "kalpurush", name: "Kalpurush", stack: '"Kalpurush", "Nirmala UI", sans-serif' },
        { id: "sutonny-omj", name: "Sutonny OMJ", stack: '"SutonnyOMJ", "Nirmala UI", sans-serif' },
        { id: "kalindi-mj", name: "Kalindi MJ", stack: '"KalindiMJ", "Nirmala UI", sans-serif' },
        { id: "borak-omj", name: "Borak OMJ", stack: '"BorakOMJ", "Nirmala UI", sans-serif' },
        { id: "chengi-mj", name: "Chengi MJ", stack: '"ChengiMJ", "Nirmala UI", sans-serif' },
        { id: "dhorola-mj", name: "Dhorola MJ", stack: '"DhorolaMJ", "Nirmala UI", sans-serif' },
        { id: "ganga-omj", name: "Ganga OMJ", stack: '"GangaOMJ", "Nirmala UI", sans-serif' },
        { id: "gorai-omj", name: "Gorai OMJ", stack: '"GoraiOMJ", "Nirmala UI", sans-serif' },
        { id: "halda-omj", name: "Halda OMJ", stack: '"HaldaOMJ", "Nirmala UI", sans-serif' },
        { id: "iraboti-mj", name: "Iraboti MJ", stack: '"IrabotiMJ", "Nirmala UI", sans-serif' },
        { id: "ganga-mj", name: "Ganga MJ", stack: '"GangaMJ", "Nirmala UI", sans-serif' },
        { id: "monoo-omj", name: "Monoo OMJ", stack: '"MonooOMJ", "Nirmala UI", sans-serif' },
        { id: "samakal-mj", name: "Samakal MJ", stack: '"SamakalMJ", "Nirmala UI", sans-serif' }
    ];
    var googleFontStylesheet = document.createElement("link");
    googleFontStylesheet.rel = "stylesheet";
    googleFontStylesheet.href = "https://fonts.googleapis.com/css2?family=Anek+Bangla:wght@300;400;500;600;700&family=Atma:wght@300;400;500;600;700&family=Baloo+Da+2:wght@400;500;600;700&family=Galada&family=Hind+Siliguri:wght@300;400;500;600;700&family=Mina:wght@400;700&family=Mukta:wght@300;400;500;600;700&family=Noto+Sans+Bengali:wght@300;400;500;600;700&family=Noto+Serif+Bengali:wght@300;400;500;600;700&family=Tiro+Bangla:ital@0;1&display=swap";
    googleFontStylesheet.onerror = function (error) {
        fontStatus.textContent = "Online font load হয়নি; local Bengali fonts ব্যবহার করুন।";
        console.warn("Online Bengali fonts could not be loaded.", error);
    };
    document.head.appendChild(googleFontStylesheet);
    var savedBackgroundExists = backgroundThemes.some(function (theme) {
        return theme.id === savedBackgroundTheme;
    });
    var appliedBackgroundThemeId = savedBackgroundExists ? savedBackgroundTheme : "aurora";
    var selectedBackgroundThemeId = appliedBackgroundThemeId;
    var savedFontExists = fontThemes.some(function (font) {
        return font.id === savedFontTheme;
    });
    var appliedFontThemeId = savedFontExists ? savedFontTheme : "noto-sans-bengali";
    var selectedFontThemeId = appliedFontThemeId;

    function makeWallpaper(theme, mode) {
        var isDark = mode === "dark";
        if (theme.id === "default") {
            return isDark
                ? "linear-gradient(145deg, #12121b, #12121b)"
                : [
                    "radial-gradient(ellipse at 12% 8%, rgba(196, 224, 255, 0.62), transparent 42%)",
                    "radial-gradient(ellipse at 88% 18%, rgba(212, 245, 231, 0.7), transparent 40%)",
                    "linear-gradient(145deg, #f7f9fd, #edf2f8)"
                ].join(", ");
        }
        var opacity = isDark ? 0.3 : 0.42;
        var colors = theme.colors;
        return [
            "radial-gradient(ellipse at 14% 12%, rgba(" + colors[0].join(",") + "," + opacity + "), transparent 42%)",
            "radial-gradient(ellipse at 86% 20%, rgba(" + colors[1].join(",") + "," + opacity + "), transparent 40%)",
            "radial-gradient(ellipse at 48% 92%, rgba(" + colors[2].join(",") + "," + (opacity * 0.82) + "), transparent 44%)",
            "linear-gradient(145deg, " + (isDark ? "#0b1020, #111827" : "#f8fafc, #edf2f8") + ")"
        ].join(", ");
    }

    var themeButton = document.createElement("button");
    themeButton.type = "button";
    themeButton.className = "theme-toggle";

    var languagePicker = document.createElement("div");
    languagePicker.className = "language-picker notranslate";

    var languageModeButton = document.createElement("button");
    languageModeButton.type = "button";
    languageModeButton.className = "language-mode-button";
    languageModeButton.textContent = "";
    languageModeButton.setAttribute("aria-label", "ভাষা খুঁজুন");
    languageModeButton.title = "ভাষা খুঁজুন";

    var languageInput = document.createElement("input");
    languageInput.type = "search";
    languageInput.className = "language-search";
    languageInput.placeholder = "ভাষা খুঁজুন";
    languageInput.setAttribute("role", "combobox");
    languageInput.setAttribute("aria-label", "অনুবাদের ভাষা খুঁজুন");
    languageInput.setAttribute("aria-autocomplete", "list");
    languageInput.setAttribute("aria-expanded", "false");
    languageInput.setAttribute("aria-controls", "language-suggestions");
    languageInput.autocomplete = "off";
    languageInput.disabled = true;

    var languageCloseButton = document.createElement("button");
    languageCloseButton.type = "button";
    languageCloseButton.className = "language-close-button";
    languageCloseButton.textContent = "×";
    languageCloseButton.setAttribute("aria-label", "সার্চ বন্ধ করুন");
    languageCloseButton.title = "সার্চ বন্ধ করুন";

    var languageSearchBackdrop = document.createElement("div");
    languageSearchBackdrop.className = "language-search-backdrop";
    languageSearchBackdrop.setAttribute("aria-hidden", "true");

    var languageSuggestions = document.createElement("div");
    languageSuggestions.className = "language-suggestions";
    languageSuggestions.id = "language-suggestions";
    languageSuggestions.setAttribute("role", "listbox");
    languageSuggestions.hidden = true;

    var languageStatus = document.createElement("div");
    languageStatus.className = "language-status";
    languageStatus.setAttribute("role", "status");
    languageStatus.setAttribute("aria-live", "polite");
    languageStatus.textContent = "Google Translate-এর ভাষা লোড হচ্ছে...";

    var languageDisclosure = document.createElement("div");
    languageDisclosure.className = "language-disclosure";
    languageDisclosure.textContent = "অনুবাদের জন্য পৃষ্ঠার লেখা Google-এ পাঠানো হবে";

    var languageSearchModal = document.createElement("div");
    languageSearchModal.className = "language-search-modal";
    languageSearchModal.setAttribute("role", "dialog");
    languageSearchModal.setAttribute("aria-modal", "true");
    languageSearchModal.setAttribute("aria-label", "ভাষা খুঁজুন");
    languageSearchModal.append(languageInput, languageCloseButton, languageSuggestions, languageStatus, languageDisclosure);
    languagePicker.append(languageModeButton, languageSearchModal);
    document.body.appendChild(languageSearchBackdrop);

    var translateHost = document.createElement("div");
    translateHost.className = "google-translate-host";
    translateHost.id = "google-translate-widget";
    translateHost.setAttribute("aria-hidden", "true");

    var backgroundPicker = document.createElement("div");
    backgroundPicker.className = "background-picker";

    var backgroundPickerButton = document.createElement("button");
    backgroundPickerButton.type = "button";
    backgroundPickerButton.className = "background-picker-button";
    backgroundPickerButton.setAttribute("aria-expanded", "false");
    backgroundPickerButton.setAttribute("aria-haspopup", "dialog");

    var backgroundGallery = document.createElement("div");
    backgroundGallery.className = "background-gallery";
    backgroundGallery.setAttribute("role", "dialog");
    backgroundGallery.setAttribute("aria-label", "Background theme selection");
    backgroundGallery.hidden = true;

    var backgroundGalleryTitle = document.createElement("strong");
    backgroundGalleryTitle.className = "background-gallery-title";
    backgroundGalleryTitle.textContent = "পছন্দের background theme বেছে নিন";

    var backgroundGalleryHint = document.createElement("div");
    backgroundGalleryHint.className = "background-gallery-hint";
    backgroundGalleryHint.textContent = "একটি preview বাছলেই background বদলে যাবে";

    var backgroundGrid = document.createElement("div");
    backgroundGrid.className = "background-grid";
    backgroundGrid.setAttribute("role", "group");
    backgroundGrid.setAttribute("aria-label", "26 background theme previews");

    var backgroundStatus = document.createElement("div");
    backgroundStatus.className = "background-status";
    backgroundStatus.setAttribute("role", "status");
    backgroundStatus.setAttribute("aria-live", "polite");

    backgroundGallery.append(backgroundGalleryTitle, backgroundGalleryHint, backgroundGrid, backgroundStatus);
    backgroundPicker.append(backgroundPickerButton);
    document.body.appendChild(backgroundGallery);

    var fontPicker = document.createElement("div");
    fontPicker.className = "font-picker";

    var fontPickerButton = document.createElement("button");
    fontPickerButton.type = "button";
    fontPickerButton.className = "background-picker-button font-picker-button";
    fontPickerButton.setAttribute("aria-expanded", "false");
    fontPickerButton.setAttribute("aria-haspopup", "dialog");

    var fontGallery = document.createElement("div");
    fontGallery.className = "background-gallery font-gallery";
    fontGallery.setAttribute("role", "dialog");
    fontGallery.setAttribute("aria-label", "Font selection");
    fontGallery.hidden = true;

    var fontGalleryTitle = document.createElement("strong");
    fontGalleryTitle.className = "background-gallery-title";
    fontGalleryTitle.textContent = "পছন্দের font বেছে নিন";

    var fontGalleryHint = document.createElement("div");
    fontGalleryHint.className = "background-gallery-hint";
    fontGalleryHint.textContent = "একটি font বাছলেই সঙ্গে সঙ্গে বদলে যাবে";

    var fontGrid = document.createElement("div");
    fontGrid.className = "font-grid";
    fontGrid.setAttribute("role", "group");
    fontGrid.setAttribute("aria-label", "25 font previews");

    var fontStatus = document.createElement("div");
    fontStatus.className = "font-status";
    fontStatus.setAttribute("role", "status");
    fontStatus.setAttribute("aria-live", "polite");

    fontGallery.append(fontGalleryTitle, fontGalleryHint, fontGrid, fontStatus);
    fontPicker.append(fontPickerButton);
    document.body.appendChild(fontGallery);

    var galleryBackdrop = document.createElement("div");
    galleryBackdrop.className = "gallery-backdrop";
    galleryBackdrop.setAttribute("aria-hidden", "true");
    document.body.appendChild(galleryBackdrop);

    function setGalleryModalState(open) {
        galleryBackdrop.classList.toggle("is-open", open);
        document.body.classList.toggle("gallery-modal-open", open);
    }

    var applyButton = document.createElement("button");
    applyButton.type = "button";
    applyButton.className = "apply-changes";
    applyButton.textContent = "Apply";
    applyButton.dataset.icon = "✓";
    applyButton.setAttribute("aria-label", "Apply changes");
    applyButton.title = "Apply changes";

    var applyStatus = document.createElement("div");
    applyStatus.className = "apply-status";
    applyStatus.setAttribute("role", "status");
    applyStatus.setAttribute("aria-live", "polite");

    var applyArea = document.createElement("div");
    applyArea.className = "apply-area";
    applyArea.append(applyButton, applyStatus);

    var actionGroup = document.createElement("div");
    actionGroup.className = "mcq-actions";

    var timeButton = document.createElement("button");
    timeButton.type = "button";
    timeButton.className = "time-toggle";
    timeButton.textContent = "Time";
    timeButton.dataset.icon = "◷";
    timeButton.setAttribute("aria-expanded", "false");
    timeButton.setAttribute("aria-label", "Show stopwatch panel");
    timeButton.title = "Show stopwatch panel";

    var availableLanguages = [];
    var visibleLanguages = [];
    var activeLanguageIndex = -1;
    var selectedLanguage = null;
    var googleLanguageSelect = null;
    var backgroundCards = [];
    var fontCards = [];

    function updateBackgroundPickerButton() {
        var selectedTheme = backgroundThemes.find(function (theme) {
            return theme.id === selectedBackgroundThemeId;
        });
        backgroundPickerButton.textContent = "Background";
        backgroundPickerButton.dataset.icon = "◆";
        backgroundPickerButton.setAttribute("aria-label", selectedTheme
            ? "Choose background; selected " + selectedTheme.name
            : "Choose background");
        backgroundPickerButton.title = backgroundPickerButton.getAttribute("aria-label");
    }

    function updateBackgroundCards() {
        var mode = document.documentElement.getAttribute("data-theme") || "dark";
        backgroundCards.forEach(function (item) {
            item.preview.style.backgroundImage = makeWallpaper(item.theme, mode);
            item.button.setAttribute("aria-pressed", String(item.theme.id === selectedBackgroundThemeId));
        });
    }

    function updateFontPickerButton() {
        var selectedFont = fontThemes.find(function (font) {
            return font.id === selectedFontThemeId;
        });
        fontPickerButton.textContent = "Font";
        fontPickerButton.dataset.icon = "A";
        fontPickerButton.setAttribute("aria-label", selectedFont
            ? "Change font; selected " + selectedFont.name
            : "Change font");
        fontPickerButton.title = fontPickerButton.getAttribute("aria-label");
    }

    function updateFontCards() {
        fontCards.forEach(function (item) {
            item.button.setAttribute("aria-pressed", String(item.font.id === selectedFontThemeId));
        });
    }

    function applyBackgroundTheme(themeId, persist) {
        var theme = backgroundThemes.find(function (item) {
            return item.id === themeId;
        });
        if (!theme) {
            console.error("Background theme was not found.", themeId);
            return false;
        }

        document.documentElement.style.setProperty("--wallpaper-light", makeWallpaper(theme, "light"));
        document.documentElement.style.setProperty("--wallpaper-dark", makeWallpaper(theme, "dark"));
        document.documentElement.setAttribute("data-background-theme", theme.id);
        appliedBackgroundThemeId = theme.id;
        updateBackgroundPickerButton();
        updateBackgroundCards();

        if (persist) {
            try {
                localStorage.setItem("mcq-background-theme", theme.id);
            } catch (error) {
                console.warn("Could not save the background preference.", error);
            }
        }
        return true;
    }

    function applyFontTheme(fontId, persist) {
        var font = fontThemes.find(function (item) {
            return item.id === fontId;
        });
        if (!font) {
            console.error("Font theme was not found.", fontId);
            return false;
        }

        document.documentElement.style.setProperty("--mcq-font-family", font.stack);
        document.documentElement.setAttribute("data-font-theme", font.id);
        appliedFontThemeId = font.id;
        updateFontPickerButton();
        updateFontCards();

        if (persist) {
            try {
                localStorage.setItem("mcq-font-theme", font.id);
            } catch (error) {
                console.warn("Could not save the font preference.", error);
            }
        }
        return true;
    }

    backgroundThemes.forEach(function (theme) {
        var option = document.createElement("button");
        option.type = "button";
        option.className = "background-choice";
        option.setAttribute("aria-pressed", "false");

        var preview = document.createElement("span");
        preview.className = "background-preview";

        var name = document.createElement("span");
        name.className = "background-name";
        name.textContent = theme.name;

        option.append(preview, name);
        option.addEventListener("click", function () {
            selectedBackgroundThemeId = theme.id;
            updateBackgroundPickerButton();
            updateBackgroundCards();
            applyBackgroundTheme(theme.id, true);
            backgroundStatus.textContent = theme.name + " background প্রয়োগ হয়েছে।";
            backgroundGallery.hidden = true;
            backgroundPickerButton.setAttribute("aria-expanded", "false");
            setGalleryModalState(false);
        });
        backgroundGrid.appendChild(option);
        backgroundCards.push({ theme: theme, button: option, preview: preview });
    });

    fontThemes.forEach(function (font) {
        var option = document.createElement("button");
        option.type = "button";
        option.className = "font-choice";
        option.style.fontFamily = font.stack;
        option.setAttribute("aria-pressed", "false");

        var name = document.createElement("span");
        name.className = "font-name";
        name.textContent = font.name;

        var sample = document.createElement("span");
        sample.className = "font-sample";
        sample.textContent = "প্রশ্নের উত্তর · Aa 123";

        option.append(name, sample);
        option.addEventListener("click", function () {
            selectedFontThemeId = font.id;
            updateFontPickerButton();
            updateFontCards();
            applyFontTheme(font.id, true);
            fontStatus.textContent = font.name + " font প্রয়োগ হয়েছে।";
            fontGallery.hidden = true;
            fontPickerButton.setAttribute("aria-expanded", "false");
            setGalleryModalState(false);
        });
        fontGrid.appendChild(option);
        fontCards.push({ font: font, button: option });
    });

    backgroundPickerButton.addEventListener("click", function () {
        var isOpen = backgroundPickerButton.getAttribute("aria-expanded") === "true";
        var openNext = !isOpen;
        fontPickerButton.setAttribute("aria-expanded", "false");
        fontGallery.hidden = true;
        backgroundPickerButton.setAttribute("aria-expanded", String(openNext));
        backgroundGallery.hidden = !openNext;
        setGalleryModalState(openNext);
        if (openNext) {
            updateBackgroundCards();
        }
    });

    backgroundPicker.addEventListener("keydown", function (event) {
        if (event.key === "Escape") {
            backgroundPickerButton.setAttribute("aria-expanded", "false");
            backgroundGallery.hidden = true;
            setGalleryModalState(false);
            backgroundPickerButton.focus();
        }
    });

    fontPickerButton.addEventListener("click", function () {
        var isOpen = fontPickerButton.getAttribute("aria-expanded") === "true";
        var openNext = !isOpen;
        backgroundPickerButton.setAttribute("aria-expanded", "false");
        backgroundGallery.hidden = true;
        fontPickerButton.setAttribute("aria-expanded", String(openNext));
        fontGallery.hidden = !openNext;
        setGalleryModalState(openNext);
        if (openNext) {
            updateFontCards();
        }
    });

    galleryBackdrop.addEventListener("click", function () {
        backgroundPickerButton.setAttribute("aria-expanded", "false");
        backgroundGallery.hidden = true;
        fontPickerButton.setAttribute("aria-expanded", "false");
        fontGallery.hidden = true;
        setGalleryModalState(false);
    });

    fontPicker.addEventListener("keydown", function (event) {
        if (event.key === "Escape") {
            fontPickerButton.setAttribute("aria-expanded", "false");
            fontGallery.hidden = true;
            setGalleryModalState(false);
            fontPickerButton.focus();
        }
    });


    updateBackgroundPickerButton();
    applyBackgroundTheme(appliedBackgroundThemeId, false);
    updateFontPickerButton();
    applyFontTheme(appliedFontThemeId, false);

    function normalizeLanguageText(value) {
        var normalized = String(value || "").toLocaleLowerCase();
        if (typeof normalized.normalize === "function") {
            normalized = normalized.normalize("NFD").replace(/[\u0300-\u036f]/g, "");
        }
        return normalized.trim();
    }

    function getEnglishLanguageName(code) {
        if (!code || !window.Intl || !Intl.DisplayNames) {
            return "";
        }

        try {
            return new Intl.DisplayNames(["en"], { type: "language" }).of(code) || "";
        } catch (error) {
            return "";
        }
    }

    function getLanguageSuggestions(query) {
        var normalizedQuery = normalizeLanguageText(query);
        if (!normalizedQuery) {
            var popularCodes = ["bn", "en", "hi", "es", "ar", "zh-CN", "fr", "ur", "de", "ja"];
            return popularCodes.map(function (code) {
                return availableLanguages.find(function (language) {
                    return language.code === code;
                });
            }).filter(Boolean).slice(0, 8);
        }

        return availableLanguages.map(function (language) {
            var exact = language.searchTerms.some(function (term) {
                return term === normalizedQuery;
            });
            var prefix = language.searchTerms.some(function (term) {
                return term.indexOf(normalizedQuery) === 0;
            });
            var contains = language.searchTerms.some(function (term) {
                return term.indexOf(normalizedQuery) !== -1;
            });

            return {
                language: language,
                score: exact ? 0 : prefix ? 1 : contains ? 2 : 3
            };
        }).filter(function (match) {
            return match.score < 3;
        }).sort(function (first, second) {
            return first.score - second.score ||
                first.language.displayName.localeCompare(second.language.displayName);
        }).slice(0, 10).map(function (match) {
            return match.language;
        });
    }

    function closeLanguageSuggestions() {
        languageSuggestions.hidden = true;
        languageInput.setAttribute("aria-expanded", "false");
        languageInput.removeAttribute("aria-activedescendant");
        activeLanguageIndex = -1;
    }

    function showLanguageSuggestions(query) {
        visibleLanguages = getLanguageSuggestions(query);
        languageSuggestions.replaceChildren();
        activeLanguageIndex = -1;

        if (!visibleLanguages.length) {
            closeLanguageSuggestions();
            languageStatus.textContent = "কোনো মিল পাওয়া যায়নি। ভাষার নাম বা code দিয়ে খুঁজুন।";
            return;
        }

        visibleLanguages.forEach(function (language, index) {
            var option = document.createElement("button");
            option.type = "button";
            option.className = "language-suggestion";
            option.id = "language-suggestion-" + index;
            option.setAttribute("role", "option");
            option.setAttribute("aria-selected", "false");
            option.textContent = language.displayName;
            option.addEventListener("pointerdown", function (event) {
                event.preventDefault();
            });
            option.addEventListener("click", function () {
                selectedLanguage = language;
                languageInput.value = language.displayName;
                closeLanguageSuggestions();
                selectedLanguage = null;
                translateToLanguage(language);
                closeLanguageSearchMode();
                languageInput.focus();
            });
            languageSuggestions.appendChild(option);
        });

        languageSuggestions.hidden = false;
        languageInput.setAttribute("aria-expanded", "true");
        languageStatus.textContent = visibleLanguages.length + "টি ভাষার পরামর্শ দেখানো হচ্ছে।";
    }

    function findLanguageFromInput() {
        var query = normalizeLanguageText(languageInput.value);
        if (selectedLanguage && normalizeLanguageText(selectedLanguage.displayName) === query) {
            return selectedLanguage;
        }

        if (!query) {
            return null;
        }

        var matches = getLanguageSuggestions(query);
        return matches.length ? matches[0] : null;
    }

    function translateToLanguage(language) {
        if (!googleLanguageSelect) {
            languageStatus.textContent = "Google Translate এখনো প্রস্তুত নয়। কিছুক্ষণ পরে আবার চেষ্টা করুন।";
            return false;
        }

        googleLanguageSelect.value = language.code;
        if (googleLanguageSelect.value !== language.code) {
            languageStatus.textContent = "এই ভাষাটি Google Translate widget-এ পাওয়া যায়নি।";
            console.error("Selected language is missing from the Google Translate widget.", language.code);
            return false;
        }

        googleLanguageSelect.dispatchEvent(new Event("change", { bubbles: true }));
        languageStatus.textContent = language.code === "bn"
            ? "মূল বাংলা ভাষায় ফেরার অনুরোধ পাঠানো হয়েছে।"
            : "Google Translate-এ অনুবাদের অনুরোধ পাঠানো হয়েছে: " + language.displayName;
        selectedLanguage = null;
        languageInput.value = language.displayName;
        closeLanguageSuggestions();
        return true;
    }

    var languageAutoTranslateTimer = null;
    languageInput.addEventListener("input", function () {
        selectedLanguage = null;
        showLanguageSuggestions(languageInput.value);
        window.clearTimeout(languageAutoTranslateTimer);
        var query = normalizeLanguageText(languageInput.value);
        if (!query) {
            return;
        }
        languageAutoTranslateTimer = window.setTimeout(function () {
            var suggestions = getLanguageSuggestions(languageInput.value);
            var exactMatch = suggestions.find(function (language) {
                return language.searchTerms.some(function (term) {
                    return term === query;
                });
            });
            var match = exactMatch || (suggestions.length === 1 ? suggestions[0] : null);
            if (match) {
                selectedLanguage = match;
                languageInput.value = match.displayName;
                closeLanguageSuggestions();
                translateToLanguage(match);
                closeLanguageSearchMode();
            }
        }, 650);
    });

    languageInput.addEventListener("focus", function () {
        if (!languageSuggestions.hidden) {
            return;
        }
        showLanguageSuggestions(languageInput.value);
    });

    languageInput.addEventListener("keydown", function (event) {
        if (event.key === "ArrowDown" || event.key === "ArrowUp") {
            event.preventDefault();
            if (languageSuggestions.hidden) {
                showLanguageSuggestions(languageInput.value);
            }
            if (!visibleLanguages.length) {
                return;
            }

            var direction = event.key === "ArrowDown" ? 1 : -1;
            activeLanguageIndex = activeLanguageIndex === -1
                ? (direction > 0 ? 0 : visibleLanguages.length - 1)
                : (activeLanguageIndex + direction + visibleLanguages.length) % visibleLanguages.length;
            selectedLanguage = visibleLanguages[activeLanguageIndex];
            languageInput.value = selectedLanguage.displayName;
            Array.from(languageSuggestions.children).forEach(function (option, index) {
                var isActive = index === activeLanguageIndex;
                option.setAttribute("aria-selected", String(isActive));
                if (isActive) {
                    languageInput.setAttribute("aria-activedescendant", option.id);
                    option.scrollIntoView({ block: "nearest" });
                }
            });
            return;
        }

        if (event.key === "Escape") {
            closeLanguageSuggestions();
            return;
        }

        if (event.key === "Enter") {
            event.preventDefault();
            var language = activeLanguageIndex >= 0
                ? visibleLanguages[activeLanguageIndex]
                : findLanguageFromInput();
            if (language) {
                selectedLanguage = language;
                languageInput.value = language.displayName;
                closeLanguageSuggestions();
                translateToLanguage(language);
                closeLanguageSearchMode();
            } else {
                languageStatus.textContent = "মিল পাওয়া ভাষাটি বেছে নিন, অথবা অন্য নাম দিয়ে খুঁজুন।";
                showLanguageSuggestions(languageInput.value);
            }
        }
    });

    languageInput.addEventListener("blur", function () {
        window.setTimeout(closeLanguageSuggestions, 120);
    });

    function readGoogleLanguages() {
        var select = translateHost.querySelector("select.goog-te-combo") ||
            translateHost.querySelector("select");
        if (!select || select.options.length < 2) {
            return false;
        }

        googleLanguageSelect = select;
        availableLanguages = [];
        if (!Array.from(select.options).some(function (option) {
            return option.value === "bn";
        })) {
            select.add(new Option("বাংলা", "bn"), 1);
        }

        Array.from(select.options).forEach(function (option) {
            var code = option.value;
            var label = option.textContent.trim();
            if (!code || !label) {
                return;
            }

            var englishName = getEnglishLanguageName(code);
            var isSourceLanguage = code === "bn";
            var displayName = isSourceLanguage
                ? "বাংলা (মূল ভাষা)"
                : englishName && normalizeLanguageText(englishName) !== normalizeLanguageText(label)
                    ? label + " · " + englishName
                    : label;
            var searchTerms = [label, englishName, code];
            if (isSourceLanguage) {
                searchTerms.push("বাংলা", "bangla", "bengali", "মূল", "original");
            }
            var language = {
                code: code,
                label: label,
                englishName: englishName,
                displayName: displayName,
                searchTerms: searchTerms.map(normalizeLanguageText).filter(Boolean)
            };
            availableLanguages.push(language);
        });

        languageInput.disabled = false;
        var targetLanguageCount = availableLanguages.filter(function (language) {
            return language.code !== "bn";
        }).length;
        languageStatus.textContent = targetLanguageCount +
            "টি Google Translate-এর লক্ষ্য ভাষা পাওয়া গেছে। সার্চ করলেই অনুবাদ হবে।";
        return true;
    }

    function failGoogleTranslate(message, error) {
        languageInput.disabled = true;
        languageStatus.textContent = message;
        if (error) {
            console.error(message, error);
        } else {
            console.error(message);
        }
    }

    function loadGoogleTranslate() {
        if (window.google && google.translate && google.translate.TranslateElement) {
            initializeGoogleWidget();
            return;
        }

        window.googleTranslateElementInit = initializeGoogleWidget;
        var script = document.createElement("script");
        script.src = "https://translate.google.com/translate_a/element.js?cb=googleTranslateElementInit";
        script.async = true;
        script.onerror = function (error) {
            failGoogleTranslate("Google Translate লোড হয়নি। ইন্টারনেট সংযোগ পরীক্ষা করে পৃষ্ঠা reload করুন।", error);
        };
        document.head.appendChild(script);
    }

    var googleWidgetObserver = null;

    function initializeGoogleWidget() {
        try {
            new google.translate.TranslateElement({
                pageLanguage: "bn",
                autoDisplay: false
            }, translateHost.id);
        } catch (error) {
            failGoogleTranslate("Google Translate widget শুরু করা যায়নি।", error);
            return;
        }

        if (readGoogleLanguages()) {
            return;
        }

        googleWidgetObserver = new MutationObserver(function () {
            if (readGoogleLanguages() && googleWidgetObserver) {
                googleWidgetObserver.disconnect();
                googleWidgetObserver = null;
            }
        });
        googleWidgetObserver.observe(translateHost, { childList: true, subtree: true });

        window.setTimeout(function () {
            if (!googleLanguageSelect) {
                failGoogleTranslate("Google Translate-এর ভাষার তালিকা পাওয়া যায়নি। পৃষ্ঠা reload করে আবার চেষ্টা করুন।");
            }
        }, 15000);
    }

    function applyTheme(theme, persist) {
        document.documentElement.setAttribute("data-theme", theme);
        var nextTheme = theme === "dark" ? "light" : "dark";
        themeButton.textContent = "Theme";
        themeButton.dataset.icon = theme === "dark" ? "☀" : "☾";
        themeButton.setAttribute("aria-label", "Switch to " + nextTheme + " theme");
        themeButton.setAttribute("aria-pressed", String(theme === "light"));
        themeButton.title = themeButton.getAttribute("aria-label");

        if (persist) {
            try {
                localStorage.setItem("mcq-theme", theme);
            } catch (error) {
                console.warn("Could not save the theme preference.", error);
            }
        }
    }

    applyTheme(initialTheme, false);

    function updateQuestionFeedback(state) {
        state.options.forEach(function (option) {
            option.classList.remove("is-wrong", "is-correct");
        });
        if (state.answered && !state.answerCorrect && state.selectedOption) {
            state.selectedOption.classList.add("is-wrong");
        }
        if (state.solutionVisible || state.answered) {
            state.correctAnswer.classList.add("is-correct");
        }
        if (state.solutionButton) {
            state.solutionButton.textContent = state.solutionVisible
                ? "সমাধান লুকান"
                : "সমাধান দেখুন";
            state.solutionButton.setAttribute("aria-expanded", String(state.solutionVisible));
        }
    }

    function scrollToNextQuestion(state) {
        var stateIndex = questionStates.indexOf(state);
        var nextState = questionStates[stateIndex + 1];
        if (!nextState) {
            return;
        }

        var reduceMotion = window.matchMedia &&
            window.matchMedia("(prefers-reduced-motion: reduce)").matches;
        nextState.question.scrollIntoView({
            behavior: reduceMotion ? "auto" : "smooth",
            block: "start"
        });
    }

    function updateToggleButton(button) {
        var allAnswersVisible = questionStates.length > 0 && questionStates.every(function (state) {
            return state.solutionVisible;
        });

        button.textContent = "Answers";
        button.dataset.icon = allAnswersVisible ? "✓" : "✓";
        button.setAttribute("aria-pressed", String(allAnswersVisible));
        button.setAttribute("aria-label", allAnswersVisible ? "Hide all answers" : "Show all answers");
        button.title = button.getAttribute("aria-label");
    }

    function updatePerformanceCharts() {
        if (performanceCharts.length === 0) {
            return;
        }

        var total = questionStates.length;
        var answeredStates = questionStates.filter(function (state) {
            return state.answered;
        });
        var correctCount = answeredStates.filter(function (state) {
            return state.answerCorrect;
        }).length;
        var wrongCount = answeredStates.length - correctCount;
        var solutionViewedCount = questionStates.filter(function (state) {
            return state.solutionViewed;
        }).length;
        var explanationViewedCount = questionStates.filter(function (state) {
            return state.explanationViewed;
        }).length;
        var bothViewedCount = questionStates.filter(function (state) {
            return state.solutionViewed && state.explanationViewed;
        }).length;
        var chartData = [
            { first: correctCount, second: wrongCount, denominator: answeredStates.length },
            { first: answeredStates.length, second: total - answeredStates.length, denominator: total },
            { first: solutionViewedCount, second: total - solutionViewedCount, denominator: total },
            { first: explanationViewedCount, second: total - explanationViewedCount, denominator: total },
            { first: bothViewedCount, second: total - bothViewedCount, denominator: total }
        ];

        performanceCharts.forEach(function (chart, index) {
            var data = chartData[index];
            var hasData = data.denominator > 0;
            var firstPercent = hasData ? Math.round(data.first / data.denominator * 100) : 0;
            var secondPercent = hasData ? Math.round(data.second / data.denominator * 100) : 0;
            chart.center.textContent = hasData ? firstPercent + "%" : "—";
            chart.firstValue.textContent = hasData
                ? data.first + "টি · " + firstPercent + "%"
                : data.first + "টি · —";
            chart.secondValue.textContent = hasData
                ? data.second + "টি · " + secondPercent + "%"
                : data.second + "টি · —";
            chart.svg.setAttribute(
                "aria-label",
                chart.title + ": " + chart.firstLabel + " " + data.first + ", " +
                chart.secondLabel + " " + data.second
            );

            if (performancePanel && !performancePanel.hidden) {
                chart.arc.style.strokeDasharray = firstPercent + " 100";
            } else {
                chart.arc.style.strokeDasharray = "0 100";
            }
        });
    }

    var explanationToggleButton = document.createElement("button");
    explanationToggleButton.type = "button";
    explanationToggleButton.className = "explanation-toggle";
    explanationToggleButton.textContent = "সব ব্যাখ্যা দেখাও";
    explanationToggleButton.setAttribute("aria-pressed", "false");

    var explanationControls = [];
    var activeSpeechControl = null;
    var activeSpeechUtterance = null;

    function controlPanelIsExpanded(control) {
        return typeof control.expanded === "boolean"
            ? control.expanded
            : control.toggle.getAttribute("aria-expanded") === "true";
    }

    function setExplanationExpanded(control, expanded) {
        control.toggle.setAttribute("aria-expanded", String(expanded));
        control.expanded = Boolean(expanded);
        control.panel.style.setProperty("display", expanded ? "block" : "none", "important");
        control.panel.setAttribute("data-mcq-explanation-open", String(expanded));
        if (expanded && control.questionState) {
            control.questionState.explanationViewed = true;
            updatePerformanceCharts();
        }
        if (!expanded && activeSpeechControl === control) {
            activeSpeechControl = null;
            activeSpeechUtterance = null;
            resetSpeechControl(control, "পড়া বন্ধ করা হয়েছে।");
            window.speechSynthesis.cancel();
        }
    }

    function resetSpeechControl(control, message) {
        control.speechButton.textContent = "🔊 Speech · শুনুন";
        control.speechButton.setAttribute("aria-pressed", "false");
        control.speechStatus.textContent = message || "";
    }

    function speakExplanation(control) {
        if (!window.speechSynthesis || typeof window.SpeechSynthesisUtterance !== "function") {
            control.speechStatus.textContent = "এই browser-এ speech playback সমর্থিত নয়।";
            return;
        }

        if (activeSpeechControl === control) {
            var previousControl = activeSpeechControl;
            activeSpeechControl = null;
            activeSpeechUtterance = null;
            resetSpeechControl(previousControl, "পড়া বন্ধ করা হয়েছে।");
            window.speechSynthesis.cancel();
            return;
        }

        if (activeSpeechControl) {
            var previousActiveControl = activeSpeechControl;
            activeSpeechControl = null;
            activeSpeechUtterance = null;
            resetSpeechControl(previousActiveControl, "");
            window.speechSynthesis.cancel();
        }

        var explanationCopy = control.panel.cloneNode(true);
        var speechControls = explanationCopy.querySelector(".explanation-speech-controls");
        if (speechControls) {
            speechControls.remove();
        }
        var text = explanationCopy.textContent.replace(/\s+/g, " ").trim();
        if (!text) {
            control.speechStatus.textContent = "এই ব্যাখ্যায় পড়ার মতো লেখা নেই।";
            return;
        }

        var utterance = new window.SpeechSynthesisUtterance(text);
        utterance.lang = /[\u0980-\u09FF]/.test(text)
            ? "bn-BD"
            : document.documentElement.lang || "en-US";
        utterance.onend = function () {
            if (activeSpeechUtterance !== utterance) {
                return;
            }
            activeSpeechControl = null;
            activeSpeechUtterance = null;
            resetSpeechControl(control, "পড়া শেষ।");
        };
        utterance.onerror = function (event) {
            if (activeSpeechUtterance !== utterance) {
                return;
            }
            activeSpeechControl = null;
            activeSpeechUtterance = null;
            resetSpeechControl(control, "Speech playback শুরু করা যায়নি। আবার চেষ্টা করুন।");
            console.error("Speech synthesis failed.", event.error);
        };

        activeSpeechControl = control;
        activeSpeechUtterance = utterance;
        control.speechButton.textContent = "⏹ শোনা বন্ধ করুন";
        control.speechButton.setAttribute("aria-pressed", "true");
        control.speechStatus.textContent = "ব্যাখ্যা পড়ে শোনানো হচ্ছে...";
        try {
            window.speechSynthesis.speak(utterance);
        } catch (error) {
            activeSpeechControl = null;
            activeSpeechUtterance = null;
            resetSpeechControl(control, "Speech playback শুরু করা যায়নি। আবার চেষ্টা করুন।");
            console.error("Speech synthesis could not start.", error);
        }
    }

    function updateExplanationToggleButton() {
        var allExpanded = explanationControls.length > 0 && explanationControls.every(function (control) {
            return control.toggle.getAttribute("aria-expanded") === "true";
        });
        explanationToggleButton.textContent = "Explain";
        explanationToggleButton.dataset.icon = allExpanded ? "≡" : "≡";
        explanationToggleButton.setAttribute("aria-pressed", String(allExpanded));
        explanationToggleButton.setAttribute("aria-label", allExpanded ? "Hide all explanations" : "Show all explanations");
        explanationToggleButton.title = explanationToggleButton.getAttribute("aria-label");
    }

    var toggleButton = document.createElement("button");
    toggleButton.type = "button";
    toggleButton.className = "answer-toggle";
    toggleButton.textContent = "Answers";
    toggleButton.setAttribute("aria-label", "Show all answers");
    toggleButton.setAttribute("aria-pressed", "false");
    if (questions.length > 0) {
        actionGroup.append(themeButton, fontPicker, toggleButton, explanationToggleButton, backgroundPicker, timeButton);
        var toolbar = document.createElement("div");
        toolbar.className = "mcq-toolbar";
        toolbar.append(languagePicker, actionGroup, translateHost);
        questions[0].parentElement.insertBefore(toolbar, questions[0]);
        loadGoogleTranslate();
    }

    function setPerformanceMode(enabled) {
        if (!toolbar) {
            return;
        }

        if (enabled) {
            toolbar.classList.add("performance-mode");
            languagePicker.classList.remove("is-expanded");
            languageModeButton.setAttribute("aria-expanded", "false");
            languageModeButton.setAttribute("aria-label", "ভাষা খুঁজুন");
            languageModeButton.title = "ভাষা খুঁজুন";
            applyButton.setAttribute("aria-label", "Apply changes");
            applyButton.title = "Apply changes";
            timeButton.setAttribute("aria-label", timeMode ? "Hide stopwatch panel" : "Show stopwatch panel");
            timeButton.title = timeButton.getAttribute("aria-label");
            performanceButton.setAttribute("aria-label", "Hide performance");
            performanceButton.title = "Hide performance";
            updateToggleButton(toggleButton);
            updateExplanationToggleButton();
            return;
        }

        toolbar.classList.remove("performance-mode");
        languagePicker.classList.remove("is-expanded");
        languageModeButton.setAttribute("aria-expanded", "false");
        [
            applyButton,
            themeButton,
            toggleButton,
            explanationToggleButton,
            backgroundPickerButton,
            fontPickerButton,
            timeButton,
            performanceButton
        ].forEach(function (button) {
            button.removeAttribute("aria-label");
            button.removeAttribute("title");
        });
        applyTheme(document.documentElement.getAttribute("data-theme") || initialTheme, false);
        updateToggleButton(toggleButton);
        updateExplanationToggleButton();
        updateBackgroundPickerButton();
        updateFontPickerButton();
        if (timeMode) {
            timeButton.setAttribute("aria-label", "Hide stopwatch panel");
            timeButton.title = timeButton.getAttribute("aria-label");
        }
    }

    function closeLanguageSearchMode() {
        languagePicker.classList.remove("is-expanded");
        languageModeButton.setAttribute("aria-expanded", "false");
        languageSearchBackdrop.classList.remove("is-open");
        languageSearchBackdrop.setAttribute("aria-hidden", "true");
        languageSearchModal.classList.remove("is-open");
        document.body.classList.remove("language-search-open");
        closeLanguageSuggestions();
        if (languageSearchModal.parentElement === document.body) {
            languagePicker.append(languageModeButton, languageSearchModal);
        }
    }

    languageModeButton.addEventListener("click", function () {
        var expanded = !languagePicker.classList.contains("is-expanded");
        if (expanded) {
            languagePicker.classList.add("is-expanded");
            document.body.appendChild(languageSearchModal);
            languageSearchModal.classList.add("is-open");
        }
        languageModeButton.setAttribute("aria-expanded", String(expanded));
        languageSearchBackdrop.classList.toggle("is-open", expanded);
        languageSearchBackdrop.setAttribute("aria-hidden", String(!expanded));
        document.body.classList.toggle("language-search-open", expanded);
        if (expanded && !languageInput.disabled) {
            window.setTimeout(function () {
                languageInput.focus();
                showLanguageSuggestions(languageInput.value);
            }, 80);
        } else {
            closeLanguageSearchMode();
        }
    });

    languageCloseButton.addEventListener("click", function () {
        closeLanguageSearchMode();
        languageModeButton.focus();
    });

    languageSearchBackdrop.addEventListener("click", closeLanguageSearchMode);

    document.addEventListener("keydown", function (event) {
        if (event.key === "Escape" && languagePicker.classList.contains("is-expanded")) {
            closeLanguageSearchMode();
            languageModeButton.focus();
        }
    });

    document.addEventListener("pointerdown", function (event) {
        if (toolbar && toolbar.classList.contains("performance-mode") &&
            !languagePicker.contains(event.target) && !languageSearchModal.contains(event.target)) {
            closeLanguageSearchMode();
        }
    });

    themeButton.addEventListener("click", function () {
        var activeTheme = document.documentElement.getAttribute("data-theme");
        applyTheme(activeTheme === "dark" ? "light" : "dark", true);
        updateBackgroundCards();
    });

    applyButton.addEventListener("click", function () {
        var themeChanged = selectedBackgroundThemeId !== appliedBackgroundThemeId;
        var fontChanged = selectedFontThemeId !== appliedFontThemeId;
        var languageToApply = selectedLanguage;
        if (!themeChanged && !fontChanged && !languageToApply) {
            applyStatus.textContent = "Apply করার মতো কোনো পরিবর্তন নেই।";
            return;
        }

        var backgroundApplied = true;
        if (themeChanged) {
            backgroundApplied = applyBackgroundTheme(selectedBackgroundThemeId, true);
            if (backgroundApplied) {
                var appliedTheme = backgroundThemes.find(function (theme) {
                    return theme.id === appliedBackgroundThemeId;
                });
                backgroundStatus.textContent = appliedTheme.name + " background প্রয়োগ হয়েছে।";
            }
        }

        var fontApplied = true;
        if (fontChanged) {
            fontApplied = applyFontTheme(selectedFontThemeId, true);
            if (fontApplied) {
                var appliedFont = fontThemes.find(function (font) {
                    return font.id === appliedFontThemeId;
                });
                fontStatus.textContent = appliedFont.name + " font প্রয়োগ হয়েছে।";
            }
        }

        var languageApplied = true;
        if (languageToApply) {
            languageApplied = translateToLanguage(languageToApply);
        }

        applyStatus.textContent = backgroundApplied && fontApplied && languageApplied
            ? "পরিবর্তনগুলো প্রয়োগ হয়েছে।"
            : "কিছু পরিবর্তন প্রয়োগ হয়নি। বার্তা দেখে আবার চেষ্টা করুন।";
        if (backgroundApplied && fontApplied && languageApplied) {
            backgroundGallery.hidden = true;
            backgroundPickerButton.setAttribute("aria-expanded", "false");
            fontGallery.hidden = true;
            fontPickerButton.setAttribute("aria-expanded", "false");
        }
    });

    toggleButton.addEventListener("click", function () {
        var showAnswers = !questionStates.every(function (state) {
            return state.solutionVisible;
        });
        questionStates.forEach(function (state) {
            state.solutionVisible = showAnswers;
            if (showAnswers) {
                state.solutionViewed = true;
            }
            updateQuestionFeedback(state);
        });
        updateToggleButton(toggleButton);
        updatePerformanceCharts();
    });

    explanationToggleButton.addEventListener("click", function () {
        ensureAllExplanationControls();
        var expandAll = explanationControls.some(function (control) {
            return control.toggle.getAttribute("aria-expanded") !== "true";
        });
        explanationControls.forEach(function (control) {
            setExplanationExpanded(control, expandAll);
        });
        updateExplanationToggleButton();
    });

    questions.forEach(function (question) {
        var optionContainer = question.querySelector(".mt-3.grid");
        if (!optionContainer) {
            console.error("Question options are missing.", question);
            return;
        }

        var options = Array.from(optionContainer.querySelectorAll(":scope > button"));
        var correctAnswer = options.find(function (option) {
            return option.dataset.correctAnswer === "true"
                || option.className.indexOf("bg-[#017A471A]") !== -1;
        });

        if (!correctAnswer) {
            // Some source questions may not contain a marked correct option.
            // Keep the rest of the question usable without emitting a console error.
            question.dataset.mcqAnswerUnavailable = "true";
            return;
        }

        correctAnswer.dataset.correctAnswer = "true";
        correctAnswer.classList.remove("bg-[#017A471A]", "border-[#017A47]");
        var correctLabel = correctAnswer.querySelector(":scope > span");
        if (correctLabel) {
            correctLabel.classList.remove("bg-[#017A47]", "text-white", "border-[#017A47]");
        }

        var state = {
            question: question,
            options: options,
            correctAnswer: correctAnswer,
            answered: false,
            answerCorrect: false,
            selectedOption: null,
            solutionViewed: false,
            solutionVisible: false,
            explanationViewed: false,
            solutionButton: null
        };
        questionStates.push(state);

        var solutionControls = document.createElement("div");
        solutionControls.className = "question-solution-controls";

        var solutionButton = document.createElement("button");
        solutionButton.type = "button";
        solutionButton.className = "question-solution-button";
        solutionButton.textContent = "সমাধান দেখুন";
        solutionButton.setAttribute("aria-expanded", "false");
        state.solutionButton = solutionButton;
        solutionControls.appendChild(solutionButton);
        optionContainer.insertAdjacentElement("afterend", solutionControls);

        solutionButton.addEventListener("click", function () {
            state.solutionVisible = !state.solutionVisible;
            state.solutionViewed = true;
            updateQuestionFeedback(state);
            updateToggleButton(toggleButton);
            updatePerformanceCharts();
        });

        options.forEach(function (option) {
            option.disabled = false;
            option.addEventListener("click", function () {
                state.answered = true;
                state.answerCorrect = option === correctAnswer;
                state.selectedOption = option;
                updateQuestionFeedback(state);
                updateToggleButton(toggleButton);
                updatePerformanceCharts();
                persistMcqAnswers();
                scrollToNextQuestion(state);
            });
        });
    });

    questionStates.forEach(function (state, index) {
        var savedAnswer = persistedMcqAnswers[index];
        if (!savedAnswer || !Number.isInteger(savedAnswer.selectedIndex)) return;
        var selectedOption = state.options[savedAnswer.selectedIndex];
        if (!selectedOption) return;
        state.answered = true;
        state.selectedOption = selectedOption;
        state.answerCorrect = selectedOption === state.correctAnswer;
        updateQuestionFeedback(state);
    });
    updatePerformanceCharts();

    function setupExplanationControls(questionList) {
        questionList.forEach(function (question) {
            question.querySelectorAll("section.overflow-hidden.rounded-xl").forEach(function (section) {
                if (section.dataset.mcqExplanationInitialized === "true") {
                    return;
                }

                var toggle = section.querySelector(":scope > button[aria-expanded]");
                if (!toggle) {
                    return;
                }

                var panel = toggle.nextElementSibling;
                if (!panel || !panel.matches || !panel.matches(".whitespace-pre-line")) {
                    panel = Array.from(section.children).find(function (candidate) {
                        return candidate !== toggle
                            && candidate.matches
                            && candidate.matches(".whitespace-pre-line");
                    }) || section.querySelector(".whitespace-pre-line");
                }

                if (!panel) {
                    // Some questions legitimately have no explanation content.
                    // Keep those controls out of the global explanation setup
                    // instead of emitting an error or trying to toggle a missing panel.
                    section.dataset.mcqExplanationUnavailable = "true";
                    toggle.disabled = true;
                    toggle.setAttribute("aria-disabled", "true");
                    return;
                }

                section.dataset.mcqExplanationInitialized = "true";
                var speechControls = document.createElement("div");
                speechControls.className = "explanation-speech-controls";

                var speechButton = document.createElement("button");
                speechButton.type = "button";
                speechButton.className = "explanation-speech";
                speechButton.textContent = "🔊 Speech · শুনুন";
                speechButton.setAttribute("aria-label", "ব্যাখ্যা পড়ে শুনুন");
                speechButton.setAttribute("aria-pressed", "false");

                var speechStatus = document.createElement("span");
                speechStatus.className = "speech-status";
                speechStatus.setAttribute("role", "status");
                speechStatus.setAttribute("aria-live", "polite");

                speechControls.append(speechButton, speechStatus);
                panel.appendChild(speechControls);
                var explanationControl = {
                    toggle: toggle,
                    panel: panel,
                    speechButton: speechButton,
                    speechStatus: speechStatus,
                    questionState: questionStates.find(function (state) {
                        return state.question === question;
                    })
                };
                speechButton.addEventListener("click", function () {
                    speakExplanation(explanationControl);
                });

                toggle.addEventListener("click", function (event) {
                    event.preventDefault();
                    setExplanationExpanded(
                        explanationControl,
                        !controlPanelIsExpanded(explanationControl)
                    );
                    updateExplanationToggleButton();
                });
                setExplanationExpanded(explanationControl, toggle.getAttribute("aria-expanded") === "true");
                explanationControls.push(explanationControl);
            });
        });
    }

    function ensureAllExplanationControls() {
        setupExplanationControls(questions);
    }

    var mcqBatchSize = 25;
    var mcqLoadedCount = 0;

    function revealNextQuestionBatch() {
        var nextCount = Math.min(mcqLoadedCount + mcqBatchSize, questions.length);
        if (nextCount === mcqLoadedCount) {
            return;
        }
        for (var index = mcqLoadedCount; index < nextCount; index += 1) {
            questions[index].style.removeProperty("display");
        }
        setupExplanationControls(questions.slice(mcqLoadedCount, nextCount));
        mcqLoadedCount = nextCount;
        updatePaginationControls();
    }

    var paginationContainer = document.createElement("div");
    paginationContainer.className = "mcq-pagination";
    var loadMoreButton = document.createElement("button");
    loadMoreButton.type = "button";
    loadMoreButton.className = "mcq-load-more";
    loadMoreButton.textContent = "আরও প্রশ্ন দেখুন";
    paginationContainer.appendChild(loadMoreButton);

    if (questionContainer) {
        questionContainer.appendChild(paginationContainer);
    }

    function updatePaginationControls() {
        loadMoreButton.hidden = mcqLoadedCount >= questions.length;
        loadMoreButton.textContent = mcqLoadedCount >= questions.length
            ? ""
            : "আরও প্রশ্ন দেখুন (" + (questions.length - mcqLoadedCount) + ")";
    }

    loadMoreButton.addEventListener("click", revealNextQuestionBatch);
    if ("IntersectionObserver" in window) {
        var mcqPaginationObserver = new IntersectionObserver(function (entries) {
            if (entries[0].isIntersecting && mcqLoadedCount < questions.length) {
                revealNextQuestionBatch();
            }
        }, { rootMargin: "600px 0px" });
        mcqPaginationObserver.observe(paginationContainer);
    }

    questions.forEach(function (question, index) {
        if (index >= mcqBatchSize) {
            question.style.setProperty("display", "none", "important");
        }
    });
    mcqLoadedCount = 0;
    revealNextQuestionBatch();
    setupExplanationControls(questions.slice(0, mcqLoadedCount));

    explanationToggleButton.disabled = false;
    updateExplanationToggleButton();

    if (questionStates.length > 0) {
        var performanceButton = document.createElement("button");
        performanceButton.type = "button";
        performanceButton.className = "performance-toggle";
        performanceButton.textContent = "Stats";
        performanceButton.dataset.icon = "◔";
        performanceButton.setAttribute("aria-expanded", "false");
        performanceButton.setAttribute("aria-label", "Check performance");
        performanceButton.title = "Check performance";

        performancePanel = document.createElement("div");
        performancePanel.className = "performance-panel";
        performancePanel.hidden = true;
        performancePanel.setAttribute("aria-label", "আপনার পারফরম্যান্স");

        var performanceHeading = document.createElement("h2");
        performanceHeading.className = "performance-heading";
        performanceHeading.textContent = "আপনার পারফরম্যান্স";

        var performanceHint = document.createElement("p");
        performanceHint.className = "performance-hint";
        performanceHint.textContent = "আপনার উত্তর এবং সমাধান/ব্যাখ্যা দেখার হিসাব";

        var performanceGrid = document.createElement("div");
        performanceGrid.className = "performance-grid";

        function addPerformanceChart(title, description, firstLabel, secondLabel, firstColor, secondColor) {
            var card = document.createElement("article");
            card.className = "performance-card";

            var chartTitle = document.createElement("h3");
            chartTitle.className = "performance-card-title";
            chartTitle.textContent = title;

            var chartDescription = document.createElement("p");
            chartDescription.className = "performance-card-description";
            chartDescription.textContent = description;

            var chartContent = document.createElement("div");
            chartContent.className = "performance-chart-content";

            var visual = document.createElement("div");
            visual.className = "performance-pie-visual";

            var svg = document.createElementNS("http://www.w3.org/2000/svg", "svg");
            svg.setAttribute("viewBox", "0 0 36 36");
            svg.setAttribute("role", "img");
            svg.setAttribute("aria-label", title);
            svg.classList.add("performance-pie");

            var track = document.createElementNS("http://www.w3.org/2000/svg", "circle");
            track.setAttribute("cx", "18");
            track.setAttribute("cy", "18");
            track.setAttribute("r", "15.9155");
            track.setAttribute("fill", "none");
            track.setAttribute("stroke", secondColor);
            track.setAttribute("stroke-width", "4.5");

            var arc = document.createElementNS("http://www.w3.org/2000/svg", "circle");
            arc.setAttribute("cx", "18");
            arc.setAttribute("cy", "18");
            arc.setAttribute("r", "15.9155");
            arc.setAttribute("fill", "none");
            arc.setAttribute("stroke", firstColor);
            arc.setAttribute("stroke-width", "4.5");
            arc.setAttribute("stroke-dasharray", "0 100");
            arc.setAttribute("stroke-linecap", "butt");
            arc.classList.add("performance-pie-arc");

            var pieGroup = document.createElementNS("http://www.w3.org/2000/svg", "g");
            pieGroup.setAttribute("transform", "rotate(-90 18 18)");
            pieGroup.append(track, arc);
            svg.appendChild(pieGroup);

            var center = document.createElement("span");
            center.className = "performance-pie-center";
            center.textContent = "—";
            visual.append(svg, center);

            var legend = document.createElement("div");
            legend.className = "performance-legend";

            var firstRow = document.createElement("div");
            firstRow.className = "performance-legend-row";
            var firstSwatch = document.createElement("span");
            firstSwatch.className = "performance-legend-swatch";
            firstSwatch.style.backgroundColor = firstColor;
            var firstText = document.createElement("span");
            firstText.className = "performance-legend-label";
            firstText.textContent = firstLabel;
            var firstValue = document.createElement("strong");
            firstValue.className = "performance-legend-value";
            firstValue.textContent = "0টি · —";
            firstRow.append(firstSwatch, firstText, firstValue);

            var secondRow = document.createElement("div");
            secondRow.className = "performance-legend-row";
            var secondSwatch = document.createElement("span");
            secondSwatch.className = "performance-legend-swatch";
            secondSwatch.style.backgroundColor = secondColor;
            var secondText = document.createElement("span");
            secondText.className = "performance-legend-label";
            secondText.textContent = secondLabel;
            var secondValue = document.createElement("strong");
            secondValue.className = "performance-legend-value";
            secondValue.textContent = "0টি · —";
            secondRow.append(secondSwatch, secondText, secondValue);

            legend.append(firstRow, secondRow);
            chartContent.append(visual, legend);
            card.append(chartTitle, chartDescription, chartContent);
            performanceGrid.appendChild(card);
            performanceCharts.push({
                title: title,
                firstLabel: firstLabel,
                secondLabel: secondLabel,
                center: center,
                firstValue: firstValue,
                secondValue: secondValue,
                svg: svg,
                arc: arc
            });
        }

        addPerformanceChart(
            "সঠিক ও ভুল উত্তর",
            "উত্তর দেওয়া প্রশ্নের মধ্যে",
            "সঠিক",
            "ভুল",
            "#10b981",
            "#ef4444"
        );
        addPerformanceChart(
            "উত্তরের অগ্রগতি",
            "সব প্রশ্নের মধ্যে",
            "উত্তর দেওয়া",
            "উত্তর বাকি",
            "#10b981",
            "#ef4444"
        );
        addPerformanceChart(
            "সমাধান দেখা",
            "যেকোনো সময় সমাধান খুললে দেখা হিসেবে গণ্য",
            "সমাধান দেখেছেন",
            "দেখেননি",
            "#ef4444",
            "#10b981"
        );
        addPerformanceChart(
            "ব্যাখ্যা দেখা",
            "বর্তমান ব্যাখ্যা button খুললে দেখা হিসেবে গণ্য",
            "ব্যাখ্যা দেখেছেন",
            "দেখেননি",
            "#ef4444",
            "#10b981"
        );
        addPerformanceChart(
            "সমাধান ও ব্যাখ্যা",
            "দুটোই দেখা বনাম দুটোই একসাথে না দেখা",
            "দুটোই দেখেছেন",
            "দুটো একসাথে দেখেননি",
            "#ef4444",
            "#10b981"
        );

        performancePanel.append(performanceHeading, performanceHint, performanceGrid);
        actionGroup.insertBefore(performanceButton, timeButton);
        questions[0].parentElement.insertBefore(performancePanel, questions[0]);

        performanceButton.addEventListener("click", function () {
            var isExpanded = performanceButton.getAttribute("aria-expanded") === "true";
            var expand = !isExpanded;
            performanceButton.setAttribute("aria-expanded", String(expand));
            performanceButton.textContent = "Stats";
            performanceButton.dataset.icon = expand ? "×" : "◔";
            performanceButton.setAttribute("aria-label", expand ? "Hide performance" : "Check performance");
            performanceButton.title = performanceButton.getAttribute("aria-label");
            performancePanel.hidden = !expand;
            setPerformanceMode(expand);
            updatePerformanceCharts();
        });

        timerPanel = document.createElement("aside");
        timerPanel.className = "time-panel";
        timerPanel.hidden = true;
        timerPanel.setAttribute("aria-label", "পরীক্ষার stopwatch");

        var timerHeading = document.createElement("h2");
        timerHeading.className = "time-heading";
        timerHeading.textContent = "Time";

        timerDisplay = document.createElement("div");
        timerDisplay.className = "time-display";
        timerDisplay.setAttribute("role", "timer");
        timerDisplay.setAttribute("aria-live", "off");
        timerDisplay.textContent = "00:00";

        timerStatus = document.createElement("div");
        timerStatus.className = "time-status";
        timerStatus.setAttribute("role", "status");
        timerStatus.setAttribute("aria-live", "polite");
        timerStatus.textContent = "সময় শুরু হয়নি";

        var timerControls = document.createElement("div");
        timerControls.className = "time-controls";

        timerStartButton = document.createElement("button");
        timerStartButton.type = "button";
        timerStartButton.className = "time-start";
        timerStartButton.textContent = "Start";

        timerResetButton = document.createElement("button");
        timerResetButton.type = "button";
        timerResetButton.className = "time-reset";
        timerResetButton.textContent = "Reset";
        timerResetButton.disabled = true;

        timerControls.append(timerStartButton, timerResetButton);
        timerPanel.append(timerHeading, timerDisplay, timerStatus, timerControls);
        questionContainer.insertBefore(timerPanel, performancePanel || questions[0]);

        function renderStopwatch() {
            var elapsed = timerElapsed + (timerRunning ? Date.now() - timerStartedAt : 0);
            var totalSeconds = Math.floor(elapsed / 1000);
            var seconds = totalSeconds % 60;
            var totalMinutes = Math.floor(totalSeconds / 60);
            var minutes = totalMinutes % 60;
            var hours = Math.floor(totalMinutes / 60);
            var pad = function (value) {
                return String(value).padStart(2, "0");
            };
            timerDisplay.textContent = hours > 0
                ? pad(hours) + ":" + pad(minutes) + ":" + pad(seconds)
                : pad(totalMinutes) + ":" + pad(seconds);
        }

        timerStartButton.addEventListener("click", function () {
            if (timerRunning) {
                timerElapsed += Date.now() - timerStartedAt;
                timerRunning = false;
                window.clearInterval(timerInterval);
                timerInterval = null;
                timerStartButton.textContent = "Resume";
                timerStatus.textContent = "সময় বিরতিতে";
            } else {
                timerStartedAt = Date.now();
                timerRunning = true;
                timerInterval = window.setInterval(renderStopwatch, 250);
                timerStartButton.textContent = "Pause";
                timerStatus.textContent = "সময় চলছে";
            }
            timerResetButton.disabled = false;
            renderStopwatch();
        });

        timerResetButton.addEventListener("click", function () {
            timerElapsed = 0;
            timerRunning = false;
            if (timerInterval !== null) {
                window.clearInterval(timerInterval);
                timerInterval = null;
            }
            timerStartButton.textContent = "Start";
            timerResetButton.disabled = true;
            timerStatus.textContent = "সময় শুরু হয়নি";
            renderStopwatch();
        });

        timeButton.addEventListener("click", function () {
            var activate = !timeMode;
            timeMode = activate;
            timerPanel.hidden = !timeMode;
            timeButton.textContent = "Time";
            timeButton.setAttribute("aria-expanded", String(timeMode));
            timeButton.setAttribute("aria-label", timeMode ? "Hide stopwatch panel" : "Show stopwatch panel");
            timeButton.title = timeButton.getAttribute("aria-label");
        });

        updatePerformanceCharts();
    }
});
