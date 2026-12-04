import { BreakpointObserver, Breakpoints, BreakpointState, MediaMatcher } from "@angular/cdk/layout";
import { DestroyRef, inject, Service } from "@angular/core";
import { takeUntilDestroyed } from "@angular/core/rxjs-interop";
import { MatSnackBar } from "@angular/material/snack-bar";
import NoSleep from "@zakj/no-sleep";
import { fromEvent, Observable } from "rxjs";
import { filter, map, startWith, take, tap } from "rxjs/operators";

import { IMediaQuery, MediaQueryMatches, MediaQueryName } from "../common.interfaces";
import { SpinnerOverlayRef } from "../overlay/spinner-overlay-ref";
import { SpinnerOverlay } from "../overlay/spinner-overlay.service";

@Service()
export class UtilsService {
    private readonly snack: MatSnackBar = inject(MatSnackBar);
    private readonly spinner: SpinnerOverlay = inject(SpinnerOverlay);
    private readonly mediaMatcher: MediaMatcher = inject(MediaMatcher);
    private readonly breakpointObserver: BreakpointObserver = inject(BreakpointObserver);
    private readonly destroyRef: DestroyRef = inject(DestroyRef);

    readonly isHandset$: Observable<boolean> = this.breakpointObserver
        .observe([Breakpoints.Handset, Breakpoints.TabletPortrait])
        .pipe(map((result: BreakpointState): boolean => result.matches));

    private mainSpinnerRef: SpinnerOverlayRef | undefined;
    private wakeLock: InstanceType<typeof NoSleep> = new NoSleep();

    breakpointHelper<const TQueries extends ReadonlyArray<IMediaQuery>>(
        queries: TQueries,
    ): Observable<MediaQueryMatches<MediaQueryName<TQueries[number]>>> {
        const normalisedQueries: Array<Required<IMediaQuery>> = queries.map(
            (query: IMediaQuery): Required<IMediaQuery> => [query[0], query[1] ?? "min", query[2] ?? "width"],
        );
        const mediaQueries: Array<string> = normalisedQueries.map(
            (query: Required<IMediaQuery>): string => `(${query[1]}-${query[2]}: ${query[0]}px)`,
        );

        return this.breakpointObserver
            .observe(mediaQueries)
            .pipe(
                map(
                    (result: BreakpointState): MediaQueryMatches<MediaQueryName<TQueries[number]>> =>
                        Object.fromEntries(
                            normalisedQueries.map(
                                (query: Required<IMediaQuery>, index: number): [string, boolean] => [
                                    `${query[1]}${query[2] === "height" ? "H" : "W"}${query[0]}`,
                                    result.breakpoints[mediaQueries[index]],
                                ],
                            ),
                        ) as MediaQueryMatches<MediaQueryName<TQueries[number]>>,
                ),
            );
    }

    disableWakeLock(): void {
        this.wakeLock.disable();
    }

    enableWakeLock(): void {
        fromEvent(document, "visibilitychange")
            .pipe(
                startWith(document.visibilityState),
                filter((): boolean => document.visibilityState === "visible" && !this.wakeLock.enabled),
                tap((): void => {
                    try {
                        fromEvent(document, "click")
                            .pipe(take(1), takeUntilDestroyed(this.destroyRef))
                            .subscribe((): void => {
                                this.wakeLock.enable();
                            });
                    } catch (error: unknown) {
                        if (error instanceof Error) {
                            setTimeout((): void => {
                                this.snack.open(
                                    `Failed to request wake lock: ${(error as Error).message}`,
                                    "Dismiss",
                                );
                            }, 5000);
                        }
                    }
                }),
                take(1),
                takeUntilDestroyed(this.destroyRef),
            )
            .subscribe();
    }

    mainSpinner(): { close(): void; open(): void } {
        return {
            open: (): void => {
                if (!this.mainSpinnerRef) {
                    this.mainSpinnerRef = this.spinner.open();
                }
            },
            close: (): void => {
                if (this.mainSpinnerRef) {
                    this.mainSpinnerRef.close();
                    this.mainSpinnerRef = undefined;
                }
            },
        };
    }

    mediaQuery(match: "min" | "max", width: number): boolean {
        return this.mediaMatcher.matchMedia(`(${match}-width: ${width}px)`).matches;
    }
}
