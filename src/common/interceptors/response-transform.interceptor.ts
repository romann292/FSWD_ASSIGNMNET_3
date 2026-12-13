import {
  Injectable,
  NestInterceptor,
  ExecutionContext,
  CallHandler,
} from '@nestjs/common';
import { Observable } from 'rxjs';
import { map } from 'rxjs/operators';
import { RequestWithId } from '../middleware/request-logging.middleware';

export interface ApiResponse<T> {
  success: boolean;
  data: T;
  requestId: string;
}

@Injectable()
export class ResponseTransformInterceptor<T>
  implements NestInterceptor<T, ApiResponse<T>>
{
  intercept(
    context: ExecutionContext,
    next: CallHandler,
  ): Observable<ApiResponse<T>> {
    const request = context.switchToHttp().getRequest<RequestWithId>();
    const requestId = request.requestId || 'unknown';

    return next.handle().pipe(
      map((data) => {
        // Prevent double wrapping
        if (data && typeof data === 'object' && 'success' in data && 'requestId' in data) {
          return data;
        }
        return {
          success: true,
          data,
          requestId,
        };
      }),
    );
  }
}

