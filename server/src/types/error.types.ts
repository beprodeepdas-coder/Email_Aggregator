export class CustomError extends Error {
    httpCode: number;
    errors?: any;
  
    constructor(message: string, httpCode = 500, errors?: any) {
      super(message);
      this.name = this.constructor.name;
      this.httpCode = httpCode;
      this.errors = errors;
      Error.captureStackTrace(this, this.constructor);
    }
  }
  
  export class BadRequest extends CustomError {
    constructor(message = 'Bad request.', errors?: any) {
      super(message, 400, errors);
    }
  }
  
  export class NotFound extends CustomError {
    constructor(message = 'Not found.') {
      super(message, 404);
    }
  }
  
  export class Forbidden extends CustomError {
    constructor(message = 'Access forbidden.') {
      super(message, 403);
    }
  }
  
  export class TooManyRequests extends CustomError {
    constructor(message = 'Too many requests.') {
      super(message, 429);
    }
  }
  
  export class RequestTimeout extends CustomError {
    constructor(message = 'Request timeout.') {
      super(message, 408);
    }
  }
  
  export class InternalServerError extends CustomError {
    constructor(message = 'An unexpected error occurred.') {
      super(message, 500);
    }
  }
  