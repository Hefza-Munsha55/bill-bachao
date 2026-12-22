import type { NextFunction, Request, Response } from 'express';
import { ZodError, type ZodTypeAny } from 'zod';

export function validateBody(schema: ZodTypeAny) {
  return (req: Request, res: Response, next: NextFunction): void => {
    try {
      req.body = schema.parse(req.body);
      next();
    } catch (error) {
      if (error instanceof ZodError) {
        const fieldErrors: Record<string, string> = {};
        for (const issue of error.issues) {
          const key = issue.path.join('.') || 'form';
          if (!fieldErrors[key]) {
            fieldErrors[key] = issue.message;
          }
        }
        res.status(400).json({
          error: 'Validation failed',
          fieldErrors,
          details: error.issues,
        });
        return;
      }
      next(error);
    }
  };
}
