import { ValidationError } from '../errors/AppError.js';

export function formatZodIssues(issues, prefix = '') {
  return issues.map((issue) => {
    const pathParts = prefix ? [prefix, ...issue.path] : issue.path;
    return {
      field: pathParts.join('.') || 'request',
      message: issue.message,
    };
  });
}

/**
 * Validate req.params, req.query, and req.body against Zod schemas.
 * Stores sanitized values on req.validated (Express 5 req.query is read-only).
 */
export function validate(schemas = {}) {
  return (req, _res, next) => {
    const validated = {
      params: req.params ?? {},
      query: req.query ?? {},
      body: req.body ?? {},
    };
    const details = [];

    for (const part of ['params', 'query', 'body']) {
      const schema = schemas[part];
      if (!schema) continue;

      const parsed = schema.safeParse(req[part] ?? {});
      if (!parsed.success) {
        details.push(...formatZodIssues(parsed.error.issues));
      } else {
        validated[part] = parsed.data;
      }
    }

    if (details.length > 0) {
      return next(new ValidationError('Request validation failed', details));
    }

    req.validated = validated;
    if (schemas.body) req.body = validated.body;
    if (schemas.params) req.params = validated.params;
    return next();
  };
}
