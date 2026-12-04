import { BreakpointObserver, BreakpointState } from "@angular/cdk/layout";
import { TestBed } from "@angular/core/testing";
import { MatSnackBar } from "@angular/material/snack-bar";
import { BehaviorSubject } from "rxjs";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { MediaQueryMatches } from "../common.interfaces";
import { SpinnerOverlay } from "../overlay/spinner-overlay.service";

import { UtilsService } from "./utils.service";

describe("UtilsService", (): void => {
    let service: UtilsService;
    let breakpointStates: BehaviorSubject<BreakpointState>;
    let mockBreakpointObserver: Pick<BreakpointObserver, "observe">;

    beforeEach((): void => {
        breakpointStates = new BehaviorSubject<BreakpointState>({ matches: false, breakpoints: {} });
        mockBreakpointObserver = { observe: vi.fn() };
        vi.mocked(mockBreakpointObserver.observe).mockReturnValue(breakpointStates);

        TestBed.configureTestingModule({
            providers: [
                { provide: BreakpointObserver, useValue: mockBreakpointObserver },
                { provide: MatSnackBar, useValue: { open: vi.fn() } },
                { provide: SpinnerOverlay, useValue: { open: vi.fn() } },
            ],
        });
        service = TestBed.inject(UtilsService);
    });

    describe("breakpointHelper method", (): void => {
        it("should observe each query with min width as the default", (): void => {
            service.breakpointHelper([[600], [400, "max", "height"]]).subscribe();

            expect(mockBreakpointObserver.observe).toHaveBeenLastCalledWith([
                "(min-width: 600px)",
                "(max-height: 400px)",
            ]);
        });

        it("should key each match by its direction, dimension and size", (): void => {
            const emitted: Array<MediaQueryMatches<"minW600" | "maxH400">> = [];
            service
                .breakpointHelper([[600], [400, "max", "height"]])
                .subscribe((matches: MediaQueryMatches<"minW600" | "maxH400">): void => {
                    emitted.push(matches);
                });

            breakpointStates.next({
                matches: true,
                breakpoints: { "(max-height: 400px)": false, "(min-width: 600px)": true },
            });

            expect(emitted.at(-1)).toEqual({ minW600: true, maxH400: false });
        });
    });
});
