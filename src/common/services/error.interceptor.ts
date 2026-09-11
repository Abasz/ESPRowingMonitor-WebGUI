import {
    HttpErrorResponse,
    HttpEvent,
    HttpHandlerFn,
    HttpInterceptorFn,
    HttpRequest,
    HttpStatusCode,
} from "@angular/common/http";
import { inject } from "@angular/core";
import { MatSnackBar } from "@angular/material/snack-bar";
import { Observable, throwError } from "rxjs";
import { catchError } from "rxjs/operators";

import { UtilsService } from "./utils.service";

const parseErrorBody = (error: HttpErrorResponse): { message?: string } | undefined => {
    // arraybuffer requests deliver their error body as an ArrayBuffer; a non-JSON payload such as a proxy's HTML error page must fall through to the status name instead of throwing inside catchError
    if (!(error.error instanceof ArrayBuffer)) {
        return error.error;
    }

    try {
        return JSON.parse(new TextDecoder("utf-8").decode(new Uint8Array(error.error)));
    } catch {
        return undefined;
    }
};

export const errorInterceptor: HttpInterceptorFn = (
    request: HttpRequest<unknown>,
    next: HttpHandlerFn,
): Observable<HttpEvent<unknown>> => {
    const snackBar = inject(MatSnackBar);
    const utils = inject(UtilsService);

    return next(request).pipe(
        catchError((error: HttpErrorResponse): Observable<never> => {
            utils.mainSpinner().close();

            if (error.status === 422 || error.status === 401) {
                return throwError((): HttpErrorResponse => error);
            }

            const errorBody = parseErrorBody(error);

            if ((error.status === 400 || error.status === 404 || error.status === 500) && errorBody) {
                snackBar.open(`ERROR: ${errorBody.message}`, "Dismiss");
            } else {
                snackBar.open(`ERROR: ${HttpStatusCode[error.status]}`, "Dismiss");
            }

            return throwError((): HttpErrorResponse => error);
        }),
    );
};
