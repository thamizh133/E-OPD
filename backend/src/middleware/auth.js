import { jwtVerify } from 'jose';
import { pool } from '../config/db.js';
import { DEV_JWT_ISSUER, JWT_SECRET_KEY } from '../config/env.js';
import { hasAccess } from '../config/rbac.js';
import { verifyJwtAndResolve } from '../services/authService.js';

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
      if (actor.role === 'DEV_ADMIN') {
        void pool
          .query(
            'INSERT INTO eopd_dev_audit_logs (actor_username, action, entity_type, entity_id, details, ip_address) VALUES (?, ?, ?, ?, ?, ?)',
            [
              String(actor.username || 'devadmin').slice(0, 128),
              String(req.auditAction || req.method).slice(0, 64),
              req.originalUrl.split('?')[0].slice(0, 64),
              entityId.slice(0, 128),
              String(req.auditDetails || '').slice(0, 255),
              String(req.ip || '').slice(0, 64),
            ]
          )
          .catch(() => {});
      } else {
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
    }
  });
  next();
}

export async function requireAuth(req, res, next) {
  try {
    const authHeader = req.headers.authorization || '';
    const token = authHeader.startsWith('Bearer ') ? authHeader.slice(7).trim() : req.cookies?.eopd_jwt;
    if (!token) {
      return res.status(401).json({ error: 'Authentication required' });
    }
    req.auth = await verifyJwtAndResolve(token);
    return next();
  } catch (err) {
    return res.status(401).json({ error: `Invalid or expired session: ${err instanceof Error ? err.message : String(err)}` });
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
    const { payload } = await jwtVerify(token, JWT_SECRET_KEY, {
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
