import { jwtVerify } from 'jose';
import { pool } from '../config/db.js';
import { DEV_JWT_ISSUER, PATIENT_JWT_SECRET } from '../config/env.js';
import { hasAccess } from '../config/rbac.js';
import { setAuthCookies, tryRefreshToken, verifyJwtAndResolve } from '../services/authService.js';

export function auditAndLogMiddleware(req, res, next) {
  const start = Date.now();
  res.on('finish', () => {
    const ms = Date.now() - start;
    const actor = req.auditActor || req.auth?.user || (req.devUser ? { username: req.devUser.username, role: 'DEV_ADMIN' } : null);
    const who = actor ? ` [${actor.username}:${actor.role}]` : '';
    console.log(`${new Date().toISOString()} "${req.method} ${req.originalUrl}" ${res.statusCode} ${ms}ms${who}`);
    const isMutation = !['GET', 'HEAD', 'OPTIONS'].includes(req.method);
    const shouldLog = isMutation && actor && (res.statusCode < 400 || Boolean(req.auditAction));
    if (shouldLog) {
      const entityId = String(
        req.auditEntityId || req.body?.mrn || req.body?.saleId || req.body?.id || req.body?.staff?.id || req.params?.id || '-'
      );
      void pool
        .query(
          'INSERT INTO eopd_audit_logs (actor_username, actor_role, action, entity_type, entity_id, ip_address) VALUES (?, ?, ?, ?, ?, ?)',
          [
            String(actor.username || 'unknown').slice(0, 128),
            String(actor.role || 'UNKNOWN').slice(0, 32),
            String(req.auditAction || req.method).slice(0, 64),
            req.originalUrl.split('?')[0].slice(0, 64),
            entityId.slice(0, 128),
            String(req.ip || '').slice(0, 64),
          ]
        )
        .catch(() => {});
    }
  });
  next();
}

export async function requireAuth(req, res, next) {
  try {
    const authHeader = req.headers.authorization || '';
    let token = authHeader.startsWith('Bearer ') ? authHeader.slice(7).trim() : req.cookies?.eopd_jwt;

    if (!token && req.cookies?.eopd_refresh) {
      const refreshed = await tryRefreshToken(req.cookies.eopd_refresh);
      if (refreshed) {
        token = refreshed.access_token;
        setAuthCookies(res, refreshed.access_token, refreshed.refresh_token || req.cookies.eopd_refresh, refreshed.expires_in || 3600);
      }
    }

    if (!token) {
      return res.status(401).json({ error: 'Authentication required (missing RS256 JWT)' });
    }

    req.auth = await verifyJwtAndResolve(token);
    return next();
  } catch (err) {
    if (req.cookies?.eopd_refresh) {
      try {
        const refreshed = await tryRefreshToken(req.cookies.eopd_refresh);
        if (refreshed) {
          setAuthCookies(res, refreshed.access_token, refreshed.refresh_token || req.cookies.eopd_refresh, refreshed.expires_in || 3600);
          req.auth = await verifyJwtAndResolve(refreshed.access_token);
          return next();
        }
      } catch {
        // fall through to 401
      }
    }
    return res.status(401).json({ error: `Invalid or expired JWT: ${err instanceof Error ? err.message : String(err)}` });
  }
}

export function requirePerm(resource, action) {
  return (req, res, next) => {
    const role = req.auth?.user?.role;
    if (!role || !hasAccess(role, resource, action)) {
      return res.status(403).json({ error: `Forbidden: role ${role || 'NONE'} lacks ${action} on ${resource}` });
    }
    return next();
  };
}

export async function requireDevAuth(req, res, next) {
  try {
    const token = req.cookies?.eopd_dev_jwt;
    if (!token) {
      return res.status(401).json({ error: 'Developer authentication required' });
    }
    const { payload } = await jwtVerify(token, PATIENT_JWT_SECRET, {
      issuer: DEV_JWT_ISSUER,
      clockTolerance: 60,
    });
    if (payload.role !== 'DEV_ADMIN') {
      return res.status(403).json({ error: 'Forbidden' });
    }
    req.devUser = { username: String(payload.sub || 'devadmin') };
    return next();
  } catch {
    return res.status(401).json({ error: 'Invalid or expired developer session' });
  }
}
