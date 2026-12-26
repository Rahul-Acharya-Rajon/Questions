const fs = require("fs");
const path = require("path");

const root = __dirname;
const ignoredDirectories = new Set([".git", ".github", "node_modules"]);

function walk(directory) {
    const files = [];
    for (const entry of fs.readdirSync(directory, { withFileTypes: true })) {
        if (entry.name.startsWith(".") && entry.name !== ".") continue;
        if (entry.isDirectory()) {
            if (!ignoredDirectories.has(entry.name)) {
                files.push(...walk(path.join(directory, entry.name)));
            }
        } else if (entry.isFile() && path.extname(entry.name).toLowerCase() === ".html") {
            files.push(path.join(directory, entry.name));
        }
    }
    return files;
}

function countQuestions(file) {
    const html = fs.readFileSync(file, "utf8");
    const dataQuestionCount = (html.match(/data-question-id\s*=/gi) || []).length;
    if (dataQuestionCount) return dataQuestionCount;

    const qbCount = (html.match(/class=["'][^"']*\bqb-q\b[^"']*["']/gi) || []).length;
    if (qbCount) return qbCount;

    return (html.match(/<li\b[^>]*class=["'][^"']*(?:border\s+rounded-\[14px\]|rounded-\[14px\])[^"']*["']/gi) || []).length;
}

const inventory = walk(root)
    .map(file => path.relative(root, file).split(path.sep).join("/"))
    .filter(file => file !== "index.html")
    .sort((a, b) => a.localeCompare(b, undefined, { numeric: true, sensitivity: "base" }))
    .map(file => ({
        path: file,
        questionCount: countQuestions(path.join(root, file))
    }));

fs.writeFileSync(path.join(root, "inventory.json"), `${JSON.stringify(inventory, null, 2)}\n`);
console.log(`Generated inventory.json with ${inventory.length} HTML files.`);
