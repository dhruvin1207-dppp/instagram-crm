export class AppError extends Error {
  public statusCode: number;
  public isOperational: boolean;
  public details?: any;

  constructor(message: string, statusCode = 500, details?: any) {
    super(message);
    this.statusCode = statusCode;
    this.isOperational = true;
    this.details = details;
    Object.setPrototypeOf(this, new.target.prototype);
    Error.captureStackTrace(this, this.constructor);
  }
}

export class BadRequestError extends AppError {
  constructor(message = 'Bad Request', details?: any) {
    super(message, 400, details);
  }
}

export class UnauthorizedError extends AppError {
  constructor(message = 'Unauthorized') {
    super(message, 401);
  }
}

export class ForbiddenError extends AppError {
  constructor(message = 'Forbidden access to this workspace or resource') {
    super(message, 403);
  }
}

export class NotFoundError extends AppError {
  constructor(message = 'Resource not found') {
    super(message, 404);
  }
}

export class ConflictError extends AppError {
  constructor(message = 'Resource conflict or already exists') {
    super(message, 409);
  }
}

export class MetaApiError extends AppError {
  public metaCode?: number;
  public metaSubcode?: number;
  public metaType?: string;

  constructor(message: string, statusCode = 400, metaError?: any) {
    super(message, statusCode, metaError);
    if (metaError) {
      this.metaCode = metaError.code;
      this.metaSubcode = metaError.error_subcode;
      this.metaType = metaError.type;
    }
  }
}

