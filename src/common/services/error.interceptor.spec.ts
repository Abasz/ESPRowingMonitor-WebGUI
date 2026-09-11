import { HttpClient, HttpErrorResponse, provideHttpClient, withInterceptors } from "@angular/common/http";
import { HttpTestingController, provideHttpClientTesting } from "@angular/common/http/testing";
import { TestBed } from "@angular/core/testing";
import { MatSnackBar } from "@angular/material/snack-bar";
import { firstValueFrom } from "rxjs";
import { afterEach, beforeEach, describe, expect, it, Mock, vi } from "vitest";

import { errorInterceptor } from "./error.interceptor";
import { UtilsService } from "./utils.service";

describe("errorInterceptor", (): void => {
    let httpClient: HttpClient;
    let httpTesting: HttpTestingController;
    let mockSnackBar: Pick<MatSnackBar, "open">;
    let closeSpinnerSpy: Mock;

    const requestUrl = "/api/test";

    const expectFailure = async (
        status: number,
        body: ArrayBuffer | object | string | null,
        responseType?: "arraybuffer",
    ): Promise<HttpErrorResponse> => {
        const response = firstValueFrom(
            responseType === undefined
                ? httpClient.get(requestUrl)
                : httpClient.get(requestUrl, { responseType }),
        );

        httpTesting.expectOne(requestUrl).flush(body, { status, statusText: "Error" });

        try {
            await response;
        } catch (error) {
            return error as HttpErrorResponse;
        }

        throw new Error("request unexpectedly succeeded");
    };

    beforeEach((): void => {
        mockSnackBar = { open: vi.fn() };
        closeSpinnerSpy = vi.fn();

        TestBed.configureTestingModule({
            providers: [
                provideHttpClient(withInterceptors([errorInterceptor])),
                provideHttpClientTesting(),
                { provide: MatSnackBar, useValue: mockSnackBar },
                {
                    provide: UtilsService,
                    useValue: {
                        mainSpinner: (): ReturnType<UtilsService["mainSpinner"]> => ({
                            close: closeSpinnerSpy,
                            open: vi.fn(),
                        }),
                    } satisfies Pick<UtilsService, "mainSpinner">,
                },
            ],
        });

        httpClient = TestBed.inject(HttpClient);
        httpTesting = TestBed.inject(HttpTestingController);
    });

    afterEach((): void => {
        httpTesting.verify();
    });

    describe("when a request succeeds", (): void => {
        it("should pass the response through untouched", async (): Promise<void> => {
            const response = firstValueFrom(httpClient.get<{ value: number }>(requestUrl));
            httpTesting.expectOne(requestUrl).flush({ value: 42 });

            expect(await response).toEqual({ value: 42 });
            expect(mockSnackBar.open).not.toHaveBeenCalled();
            expect(closeSpinnerSpy).not.toHaveBeenCalled();
        });
    });

    describe("when a request fails with an authentication or validation status", (): void => {
        it.each([401, 422])(
            "should rethrow status %i without showing a snack bar",
            async (status: number): Promise<void> => {
                const error = await expectFailure(status, { message: "Nope" });

                expect(error.status).toBe(status);
                expect(mockSnackBar.open).not.toHaveBeenCalled();
                expect(closeSpinnerSpy).toHaveBeenCalled();
            },
        );
    });

    describe("when a request fails with an error body", (): void => {
        it.each([400, 404, 500])(
            "should show the message from the body for status %i",
            async (status: number): Promise<void> => {
                await expectFailure(status, { message: "Something broke" });

                expect(mockSnackBar.open).toHaveBeenCalledWith("ERROR: Something broke", "Dismiss");
            },
        );

        it("should decode an ArrayBuffer body before reading the message", async (): Promise<void> => {
            const encodedBody = new TextEncoder().encode(JSON.stringify({ message: "Binary broke" }));

            const error = await expectFailure(400, encodedBody.buffer, "arraybuffer");

            expect(mockSnackBar.open).toHaveBeenCalledWith("ERROR: Binary broke", "Dismiss");
            expect(error).toBeInstanceOf(HttpErrorResponse);
            expect(error.status).toBe(400);
        });

        it("should fall back to the status name when an ArrayBuffer body is not JSON", async (): Promise<void> => {
            const encodedBody = new TextEncoder().encode("<!doctype html><title>404</title>");

            const error = await expectFailure(404, encodedBody.buffer, "arraybuffer");

            expect(mockSnackBar.open).toHaveBeenCalledWith("ERROR: NotFound", "Dismiss");
            expect(error).toBeInstanceOf(HttpErrorResponse);
            expect(error.status).toBe(404);
        });

        it("should fall back to the status name when an ArrayBuffer body is empty", async (): Promise<void> => {
            const error = await expectFailure(500, new ArrayBuffer(0), "arraybuffer");

            expect(mockSnackBar.open).toHaveBeenCalledWith("ERROR: InternalServerError", "Dismiss");
            expect(error).toBeInstanceOf(HttpErrorResponse);
        });
    });

    describe("when a request fails with an unhandled status", (): void => {
        it("should show the status name", async (): Promise<void> => {
            await expectFailure(503, null);

            expect(mockSnackBar.open).toHaveBeenCalledWith("ERROR: ServiceUnavailable", "Dismiss");
        });

        it("should show the status name when the body is empty", async (): Promise<void> => {
            await expectFailure(400, null);

            expect(mockSnackBar.open).toHaveBeenCalledWith("ERROR: BadRequest", "Dismiss");
        });
    });

    describe("as part of every failure", (): void => {
        it("should close the main spinner", async (): Promise<void> => {
            await expectFailure(500, { message: "Boom" });

            expect(closeSpinnerSpy).toHaveBeenCalledTimes(1);
        });
    });
});
