import type { IncomingMessage, ServerResponse } from "node:http";
import { createServer } from "node:http";
import { Buffer } from "node:buffer";
import { readFile } from "node:fs/promises";
import { resolve } from "node:path";

import {
    addUser,
    getAllUsers,
    updateUser,
    deleteUser,
    type User
} from "./src/model/users.js";

import { appEvents } from "./src/events.js";
import { sendJson, sendError, methodNotAllowed } from "./src/httpResponses.js";

const MAX_BODY_BYTES = 1_000_000;
const PORT = 3030;


// Send HTML or JavaScript files to the browser
async function sendPublicFile(
    response: ServerResponse,
    fileName: string,
    contentType: string
) {
    const filePath = resolve(process.cwd(), "public", fileName);
    const content = await readFile(filePath);

    response.writeHead(200, {
        "Content-Type": contentType
    });

    response.end(content);
}


// Custom error for large request bodies
class PayloadTooLargeError extends Error {}


// Read and parse JSON request body
function readJsonBody(
    request: IncomingMessage
): Promise<unknown> {
    return new Promise((resolve, reject) => {
        const chunks: Buffer[] = [];
        let totalBytes = 0;
        let bodyIsTooLarge = false;

        request.on("data", (chunk: Buffer) => {
            totalBytes += chunk.length;

            if (totalBytes > MAX_BODY_BYTES) {
                bodyIsTooLarge = true;
                return;
            }

            if (!bodyIsTooLarge) {
                chunks.push(chunk);
            }
        });

        request.on("end", () => {
            if (bodyIsTooLarge) {
                reject(new PayloadTooLargeError(
                    "Request body is too large"
                ));
                return;
            }

            try {
                const body = Buffer.concat(chunks).toString("utf8");
                resolve(JSON.parse(body));
            } catch {
                reject(new SyntaxError("Invalid JSON"));
            }
        });

        request.on("error", reject);
    });
}


// Validate new user data
function isUser(value: unknown): value is User {
    if (
        typeof value !== "object" ||
        value === null ||
        Array.isArray(value)
    ) {
        return false;
    }

    const candidate = value as Record<string, unknown>;

    return (
        typeof candidate.id === "number" &&
        Number.isSafeInteger(candidate.id) &&
        candidate.id > 0 &&
        typeof candidate.username === "string" &&
        candidate.username.trim() !== ""
    );
}


// Extract and validate user ID from URL
function getUserIdFromPath(pathname: string): number | null {
    const match = pathname.match(/^\/api\/users\/(\d+)$/);

    if (!match) {
        return null;
    }

    const id = Number(match[1]);

    return Number.isSafeInteger(id) && id > 0 ? id : null;
}


// Check JSON Content-Type
function isJsonRequest(request: IncomingMessage): boolean {
    const contentType = request.headers["content-type"] ?? "";

    return (contentType.split(";")[0] ?? "").trim().toLowerCase() ===
        "application/json";
}

// Listen to user creation event
appEvents.on("user:created", (user: User) => {
    console.log(
        `Created user ${user.username} with id ${user.id}`
    );
});


// Create HTTP server
const server = createServer(async (req, res) => {
    const url = new URL(req.url ?? "/", "http://localhost");
    const routeKey = `${req.method} ${url.pathname}`;

    try {

        // GET / - HTML page
        if (url.pathname === "/") {
            if (req.method !== "GET") {
                methodNotAllowed(res, "GET");
                return;
            }

            await sendPublicFile(
                res,
                "index.html",
                "text/html; charset=utf-8"
            );
            return;
        }


        // GET /client.js - Browser JavaScript
        if (url.pathname === "/client.js") {
            if (req.method !== "GET") {
                methodNotAllowed(res, "GET");
                return;
            }

            await sendPublicFile(
                res,
                "client.js",
                "text/javascript; charset=utf-8"
            );
            return;
        }


        // GET /api/hello
        if (url.pathname === "/api/hello") {
            if (req.method !== "GET") {
                methodNotAllowed(res, "GET");
                return;
            }

            const name = url.searchParams.get("name") ?? "guest";

            sendJson(res, 200, {
                message: `Hello ${name}!`
            });
            return;
        }


        // GET /api/time
        if (url.pathname === "/api/time") {
            if (req.method !== "GET") {
                methodNotAllowed(res, "GET");
                return;
            }

            sendJson(res, 200, {
                time: new Date().toISOString()
            });
            return;
        }


        // GET and POST /api/users
        if (url.pathname === "/api/users") {

            // GET - Return all users
            if (routeKey === "GET /api/users") {
                sendJson(res, 200, getAllUsers());
                return;
            }


            // POST - Create user
            if (req.method === "POST") {

                if (!isJsonRequest(req)) {
                    sendError(res, "UNSUPPORTED_MEDIA_TYPE");
                    return;
                }

                const body = await readJsonBody(req);

                if (!isUser(body)) {
                    sendError(res, "INVALID_USER_DATA");
                    return;
                }

                const newUser = {
                    id: body.id,
                    username: body.username.trim()
                };

                const created = addUser(newUser);

                if (!created) {
                    sendError(res, "DUPLICATE_ID");
                    return;
                }

                sendJson(res, 201, {
                    message: "User created",
                    user: newUser
                });
                return;
            }

            methodNotAllowed(res, "GET, POST");
            return;
        }


        // PUT and DELETE /api/users/:id
        if (url.pathname.startsWith("/api/users/")) {

            if (req.method !== "PUT" &&
                req.method !== "DELETE") {
                methodNotAllowed(res, "PUT, DELETE");
                return;
            }

            const id = getUserIdFromPath(url.pathname);

            if (id === null) {
                sendError(res, "INVALID_ID");
                return;
            }


            // PUT - Update user
            if (req.method === "PUT") {

                if (!isJsonRequest(req)) {
                    sendError(res, "UNSUPPORTED_MEDIA_TYPE");
                    return;
                }

                const body = await readJsonBody(req);

                if (
                    typeof body !== "object" ||
                    body === null ||
                    Array.isArray(body)
                ) {
                    sendError(res, "INVALID_BODY");
                    return;
                }

                if (
                    !("username" in body) ||
                    typeof body.username !== "string" ||
                    body.username.trim() === ""
                ) {
                    sendError(res, "INVALID_USERNAME");
                    return;
                }

                const updatedUser = updateUser(id, body.username);

                if (updatedUser) {
                    sendJson(res, 200, updatedUser);
                } else {
                    sendError(res, "USER_NOT_FOUND");
                }

                return;
            }

            // DELETE - Remove user
            if (req.method === "DELETE") {
                const deletedUser = deleteUser(id);

                if (deletedUser) {
                    sendJson(res, 200, deletedUser);
                } else {
                    sendError(res, "USER_NOT_FOUND");
                }

                return;
            }
        }

        // Unknown route
        sendError(res, "PAGE_NOT_FOUND");

    } catch (error) {
        console.error("Server error:", error);

        if (res.headersSent) {
            if (!res.writableEnded) {
                res.end();
            }
            return;
        }

        if (error instanceof PayloadTooLargeError) {
            sendError(res, "PAYLOAD_TOO_LARGE");
            return;
        }

        if (error instanceof SyntaxError) {
            sendError(res, "INVALID_JSON");
            return;
        }

        sendError(res, "INTERNAL_ERROR");
    }
});

// Start server
server.listen(PORT, "127.0.0.1", () => {
    console.log(
        `Server is running at http://127.0.0.1:${PORT}`
    );
});
