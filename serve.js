const http = require("http");
const fs = require("fs");
const path = require("path");
const crypto = require("crypto");

const root = __dirname;
const dataDirectory = path.join(root, "data");
const accountsFile = path.join(dataDirectory, "accounts.json");
const sessions = new Map();
const mimeTypes = {
    ".html": "text/html; charset=utf-8",
    ".js": "text/javascript; charset=utf-8",
    ".css": "text/css; charset=utf-8",
    ".json": "application/json; charset=utf-8",
    ".svg": "image/svg+xml",
    ".png": "image/png",
    ".jpg": "image/jpeg",
    ".jpeg": "image/jpeg"
};

function walk(directory) {
    let files = [];
    for (const entry of fs.readdirSync(directory, { withFileTypes: true })) {
        if (entry.name.startsWith(".") || entry.name === "node_modules") continue;
        const fullPath = path.join(directory, entry.name);
        if (entry.isDirectory()) files = files.concat(walk(fullPath));
        else if (entry.isFile() && path.extname(entry.name).toLowerCase() === ".html") files.push(fullPath);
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

const server = http.createServer((request, response) => {
    const pathname = decodeURIComponent(new URL(request.url, "http://localhost").pathname);

    if (pathname.startsWith("/api/auth/") || pathname === "/api/sync") {
        handleApi(request, response, pathname);
        return;
    }

    if (pathname === "/api/question-banks") {
        let files;
        try {
            const inventory = JSON.parse(fs.readFileSync(path.join(root, "inventory.json"), "utf8"));
            if (Array.isArray(inventory) && inventory.length) {
                files = inventory
                    .map(item => typeof item === "string"
                        ? { path: item, questionCount: null }
                        : item)
                    .filter(item => item.path && item.path !== "index.html")
                    .sort((a, b) => a.path.localeCompare(b.path, undefined, { numeric: true }));
            }
        } catch (_) { }

        if (!files) {
            files = walk(root)
                .map(file => ({
                    path: path.relative(root, file).split(path.sep).join("/"),
                    questionCount: null
                }))
                .filter(file => file.path !== "index.html")
                .sort((a, b) => a.path.localeCompare(b.path, undefined, { numeric: true }));
        }
        response.writeHead(200, {
            "Content-Type": "application/json; charset=utf-8",
            "Cache-Control": "no-store"
        });
        response.end(JSON.stringify(files));
        return;
    }

    if (pathname === "/data" || pathname.startsWith("/data/")) {
        response.writeHead(403);
        response.end("Forbidden");
        return;
    }

    const requestedPath = pathname === "/" ? "index.html" : pathname.replace(/^\/+/, "");
    const filePath = path.resolve(root, requestedPath);
    if (filePath !== root && !filePath.startsWith(root + path.sep)) {
        response.writeHead(403);
        response.end("Forbidden");
        return;
    }

    fs.readFile(filePath, (error, content) => {
        if (error) {
            response.writeHead(error.code === "ENOENT" ? 404 : 500);
            response.end(error.code === "ENOENT" ? "Not found" : "Server error");
            return;
        }
        let output = content;
        if (path.extname(filePath).toLowerCase() === ".html") {
            const html = content.toString("utf8");
            if (!/jsonbin-sync\.js/i.test(html)) {
                const tag = '<script src="/jsonbin-sync.js"></script>';
                output = /<\/head>/i.test(html)
                    ? html.replace(/<\/head>/i, `${tag}</head>`)
                    : tag + html;
            } else {
                output = html;
            }
        }
        response.writeHead(200, {
            "Content-Type": mimeTypes[path.extname(filePath).toLowerCase()] || "application/octet-stream",
            "Cache-Control": "no-store"
        });
        response.end(output);
    });
});

function ensureDataDirectory() {
    fs.mkdirSync(dataDirectory, { recursive: true });
    if (!fs.existsSync(accountsFile)) fs.writeFileSync(accountsFile, "{}");
}

function readAccounts() {
    ensureDataDirectory();
    try {
        return JSON.parse(fs.readFileSync(accountsFile, "utf8"));
    } catch {
        return {};
    }
}

function writeAccounts(accounts) {
    ensureDataDirectory();
    fs.writeFileSync(accountsFile, JSON.stringify(accounts, null, 2));
}

function json(response, status, value) {
    response.writeHead(status, {
        "Content-Type": "application/json; charset=utf-8",
        "Cache-Control": "no-store"
    });
    response.end(JSON.stringify(value));
}

function readJson(request, callback) {
    let body = "";
    request.on("data", chunk => {
        body += chunk;
        if (body.length > 2e6) request.destroy();
    });
    request.on("end", () => {
        try {
            callback(null, body ? JSON.parse(body) : {});
        } catch {
            callback(new Error("Invalid JSON"));
        }
    });
}

function hashPassword(password, salt) {
    return crypto.scryptSync(password, salt, 64).toString("hex");
}

function cookieToken(request) {
    const cookie = request.headers.cookie || "";
    const match = cookie.match(/(?:^|;\s*)exam_session=([^;]+)/);
    return match ? decodeURIComponent(match[1]) : null;
}

function currentUser(request) {
    const token = cookieToken(request);
    if (!token) return null;
    const username = sessions.get(token);
    if (!username) return null;
    return readAccounts()[username] ? username : null;
}

function setSession(response, username) {
    const token = crypto.randomBytes(32).toString("hex");
    sessions.set(token, username);
    response.setHeader("Set-Cookie", `exam_session=${token}; HttpOnly; Path=/; SameSite=Lax`);
}

function handleApi(request, response, pathname) {
    if (request.method === "GET" && pathname === "/api/auth/me") {
        const username = currentUser(request);
        json(response, 200, { authenticated: Boolean(username), username: username || null });
        return;
    }

    if (request.method === "POST" && pathname === "/api/auth/logout") {
        const token = cookieToken(request);
        if (token) sessions.delete(token);
        response.setHeader("Set-Cookie", "exam_session=; HttpOnly; Path=/; Max-Age=0; SameSite=Lax");
        json(response, 200, { ok: true });
        return;
    }

    if (request.method === "POST" && (pathname === "/api/auth/register" || pathname === "/api/auth/login")) {
        readJson(request, (error, body) => {
            if (error) return json(response, 400, { error: "Invalid request" });
            const username = String(body.username || "").trim().toLowerCase();
            const password = String(body.password || "");
            if (!/^[a-z0-9_.-]{3,40}$/.test(username) || password.length < 6) {
                return json(response, 400, { error: "Username 3-40 characters and password at least 6 characters required." });
            }
            const accounts = readAccounts();
            if (pathname === "/api/auth/register") {
                if (accounts[username]) return json(response, 409, { error: "Account already exists." });
                const salt = crypto.randomBytes(16).toString("hex");
                accounts[username] = { salt, passwordHash: hashPassword(password, salt), sync: null };
                writeAccounts(accounts);
                setSession(response, username);
                json(response, 201, { ok: true, username });
                return;
            }
            const account = accounts[username];
            if (!account || hashPassword(password, account.salt) !== account.passwordHash) {
                return json(response, 401, { error: "Wrong username or password." });
            }
            setSession(response, username);
            json(response, 200, { ok: true, username });
        });
        return;
    }

    if (pathname === "/api/sync") {
        const username = currentUser(request);
        if (!username) return json(response, 401, { error: "Login required." });
        if (request.method === "GET") {
            const accounts = readAccounts();
            json(response, 200, { data: accounts[username].sync || null });
            return;
        }
        if (request.method === "POST") {
            readJson(request, (error, body) => {
                if (error || !body.data || typeof body.data !== "object") return json(response, 400, { error: "Invalid sync data." });
                const accounts = readAccounts();
                accounts[username].sync = body.data;
                writeAccounts(accounts);
                json(response, 200, { ok: true });
            });
            return;
        }
    }

    json(response, 404, { error: "Not found." });
}

server.on("error", (error) => {
    if (error.code === "EADDRINUSE") {
        console.error("Port 8000 is already in use.");
        console.error("Close the other terminal/process running node serve.js, or stop the process using port 8000.");
    } else {
        console.error(error);
    }
    process.exitCode = 1;
});

server.listen(8000, "0.0.0.0", () => {
    console.log("Question Library running at http://localhost:8000");
    console.log("Other devices on the same network: http://<this-PC-LAN-IP>:8000");
    console.log("Press Ctrl+C to stop.");
});
