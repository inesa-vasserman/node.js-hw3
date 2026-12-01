
import type { ServerResponse } from "node:http";

const ERRORS = {
    INVALID_ID: {
        status: 400,
        message: "Invalid ID"
    },
    INVALID_BODY: {
        status: 400,
        message: "Invalid request body"
    },
    INVALID_JSON: {
        status: 400,
        message: "Invalid JSON"
    },
    USER_NOT_FOUND: {
        status: 404,
        message: "User not found"
    },
    PAGE_NOT_FOUND: {
        status: 404,
        message: "Page not found"
    },
    METHOD_NOT_ALLOWED: {
        status: 405,
        message: "Method Not Allowed"
    },
    DUPLICATE_ID: {
        status: 409,
        message: "User ID already exists"
    },
    PAYLOAD_TOO_LARGE: {
        status: 413,
        message: "Payload Too Large"
    },
    UNSUPPORTED_MEDIA_TYPE: {
        status: 415,
        message: "Unsupported Media Type"
    },
    INTERNAL_ERROR: {
        status: 500,
        message: "Internal Server Error"
    },
    INVALID_USERNAME: {
        status: 400, message: "Invalid username"
    },
    INVALID_USER_DATA: {
        status: 400, message: "Invalid user data"
    },
} as const;

type ErrorCode = keyof typeof ERRORS;

export function sendJson(
    res: ServerResponse,
    statusCode: number,
    data: unknown
) {
    res.writeHead(statusCode, {
        "Content-Type": "application/json; charset=utf-8"
    });

    res.end(JSON.stringify(data));
}

export function sendError(
    res: ServerResponse,
    code: ErrorCode
) {
    const error = ERRORS[code];

    sendJson(res, error.status, {
        error: error.message
    });
}

export function methodNotAllowed(
    res: ServerResponse,
    allowed: string
) {
    res.setHeader("Allow", allowed);
    sendError(res, "METHOD_NOT_ALLOWED");
}
