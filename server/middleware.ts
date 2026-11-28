// ============================================================
// server/middleware.ts
// Security headers, dynamic CORS, rate limiters, and error handlers
// ============================================================

import helmet from 'helmet';
import cors from 'cors';
import rateLimit from 'express-rate-limit';
import type { Request, Response, NextFunction } from 'express';

const IS_PRODUCTION = process.env.NODE_ENV === 'production';
const DEV_LOCAL_ORIGINS = ['http://localhost:5173', 'http://localhost:3001', 'http://localhost:4173'];
const PERMISSIONS_POLICY = 'camera=(), microphone=(), geolocation=(), payment=(), usb=()';

function parseConfiguredOrigins(raw: string | undefined): string[] {
  if (!raw) return [];
  return raw
    .split(',')
    .map((entry) => entry.trim())
    .filter(Boolean)
    .flatMap((entry) => {
      try {
        return [new URL(entry).origin];
      } catch {
        return [];
      }
    });
}

const ALLOWED_ORIGINS = new Set<string>([
  ...(IS_PRODUCTION ? [] : DEV_LOCAL_ORIGINS),
  ...parseConfiguredOrigins(process.env.ALLOWED_ORIGIN),
]);

function isLocalhostOrigin(origin: string): boolean {
  try {
    const parsed = new URL(origin);
    return (
      parsed.protocol === 'http:' &&
      (parsed.hostname === 'localhost' || parsed.hostname === '127.0.0.1')
    );
  } catch {
    return false;
  }
}

function isAllowedOrigin(origin: string): boolean {
  if (ALLOWED_ORIGINS.has(origin)) return true;
  const vercelOrigins = [process.env.VERCEL_URL, process.env.VERCEL_PROJECT_PRODUCTION_URL]
    .filter(Boolean)
    .map((host) => `https://${host}`);
  if (vercelOrigins.includes(origin)) return true;
  return !IS_PRODUCTION && isLocalhostOrigin(origin);
}

const baseHelmetMiddleware = helmet({
  contentSecurityPolicy: {
    directives: {
      defaultSrc: ["'self'"],
      scriptSrc: ["'self'"],
      styleSrc: ["'self'", "'unsafe-inline'", 'https://fonts.googleapis.com'],
      fontSrc: ["'self'", 'https://fonts.gstatic.com'],
      imgSrc: ["'self'", 'data:'],
      connectSrc: IS_PRODUCTION ? ["'self'"] : ["'self'", 'http://localhost:*'],
      objectSrc: ["'none'"],
      frameAncestors: ["'none'"],
      upgradeInsecureRequests:
        IS_PRODUCTION && process.env.ENABLE_HTTPS_UPGRADE === 'true' ? [] : null,
    },
  },
  xFrameOptions: { action: 'deny' },
  referrerPolicy: { policy: 'strict-origin-when-cross-origin' },
});

/**
 * Helmet security-headers middleware plus explicit Permissions-Policy header.
 */
export function helmetMiddleware(req: Request, res: Response, next: NextFunction): void {
  res.setHeader('Permissions-Policy', PERMISSIONS_POLICY);
  baseHelmetMiddleware(req, res, next);
}

const BASE_CORS_OPTIONS: cors.CorsOptions = {
  methods: ['GET', 'POST'],
  allowedHeaders: ['Content-Type'],
  credentials: false,
};

function isSameHostOrigin(origin: string, hostHeader: string | undefined): boolean {
  if (!hostHeader) return false;
  try {
    const parsed = new URL(origin);
    return (
      (parsed.protocol === 'http:' || parsed.protocol === 'https:') &&
      parsed.host === hostHeader
    );
  } catch {
    return false;
  }
}

/**
 * Dynamic CORS middleware restricting cross-origin requests to allowlisted or same-host origins.
 */
export const corsMiddleware = cors((req, callback) => {
  const origin = req.headers.origin;
  if (!origin || isAllowedOrigin(origin) || isSameHostOrigin(origin, req.headers.host)) {
    return callback(null, { ...BASE_CORS_OPTIONS, origin: true });
  }
  return callback(new Error(`CORS policy violation: ${origin}`), {
    ...BASE_CORS_OPTIONS,
    origin: false,
  });
});

/**
 * Express rate limiter capping AI endpoints at 30 requests per minute per client.
 */
export const aiRateLimiter = rateLimit({
  windowMs: 60 * 1000,
  max: 30,
  standardHeaders: true,
  legacyHeaders: false,
  message: { error: 'Too many requests, please try again in a minute.' },
});

interface HttpErrorLike {
  type?: string;
  status?: number;
  statusCode?: number;
}

function isTooLargeError(err: HttpErrorLike): boolean {
  return err.type === 'entity.too.large' || err.status === 413 || err.statusCode === 413;
}

function isMalformedJsonError(err: unknown, httpErr: HttpErrorLike): boolean {
  if (httpErr.type === 'entity.parse.failed') return true;
  return err instanceof SyntaxError && (httpErr.status === 400 || httpErr.statusCode === 400);
}

function getBodyErrorResponse(err: unknown): { status: number; message: string } | null {
  if (typeof err !== 'object' || err === null) return null;
  const httpErr = err as HttpErrorLike;
  if (isTooLargeError(httpErr)) {
    return { status: 413, message: 'Payload too large' };
  }
  if (isMalformedJsonError(err, httpErr)) {
    return { status: 400, message: 'Malformed JSON request body' };
  }
  return null;
}

/**
 * Safe error-handling middleware returning 403/400/413 for client errors and 500 without stack leaks.
 */
export function safeErrorHandler(err: unknown, _req: Request, res: Response, _next: NextFunction): void {
  if (err instanceof Error && err.message.startsWith('CORS policy violation:')) {
    res.status(403).json({ error: 'Forbidden: Cross-origin request blocked' });
    return;
  }
  const bodyError = getBodyErrorResponse(err);
  if (bodyError) {
    res.status(bodyError.status).json({ error: bodyError.message });
    return;
  }
  console.error('[SECURITY AUDIT] Internal Server Error:', err);
  res.status(500).json({ error: 'Internal Server Error' });
}
