(() => {
    const loaderScript = document.currentScript;
    if (!loaderScript) return;

    const loaderUrl = new URL(loaderScript.src);
    const folderUrl = new URL("./", loaderUrl);
    const enhancerFolderUrl = new URL("./question-bank-enhancer/", loaderUrl);
    const standaloneCssUrl = new URL("./question-bank.css", loaderUrl).href;
    const existingCssUrl = new URL("./question-bank-enhancer/question-bank.css", loaderUrl).href;
    const existingJsUrl = new URL("./question-bank-enhancer/question-bank.js", loaderUrl).href;

    const linkedStyles = Array.from(document.querySelectorAll('link[rel~="stylesheet"][href]'));
    const hasQuestionBankCss = linkedStyles.some((link) => {
        try {
            const href = new URL(link.getAttribute("href"), document.baseURI).href;
            return href === standaloneCssUrl || href === existingCssUrl;
        } catch (error) {
            return false;
        }
    });

    if (!hasQuestionBankCss) {
        const styleLink = document.createElement("link");
        styleLink.rel = "stylesheet";
        styleLink.href = standaloneCssUrl;
        document.head.appendChild(styleLink);
    }

    const enhancerLoaded = Array.from(document.scripts).some((script) => {
        if (!script.src) return false;
        try {
            return new URL(script.src).href === existingJsUrl;
        } catch (error) {
            return false;
        }
    });

    if (enhancerLoaded) return;

    const loadEnhancer = () => {
        if (Array.from(document.scripts).some((script) => {
            if (!script.src) return false;
            try {
                return new URL(script.src).href === existingJsUrl;
            } catch (error) {
                return false;
            }
        })) return;

        const enhancerScript = document.createElement("script");
        enhancerScript.src = existingJsUrl;
        document.body ? document.body.appendChild(enhancerScript) : document.head.appendChild(enhancerScript);
    };

    if (document.readyState === "loading") {
        document.addEventListener("DOMContentLoaded", loadEnhancer, { once: true });
    } else {
        loadEnhancer();
    }
})();
