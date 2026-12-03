import { OverlayRef } from "@angular/cdk/overlay";
import { ComponentFixture, TestBed } from "@angular/core/testing";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { SpinnerOverlayRef } from "./spinner-overlay-ref";
import { SpinnerOverlayComponent } from "./spinner-overlay.component";

describe("SpinnerOverlayRef", (): void => {
    let overlayRef: Pick<OverlayRef, "detachBackdrop" | "dispose">;
    let spinnerRef: SpinnerOverlayRef;
    let fixture: ComponentFixture<SpinnerOverlayComponent>;
    let spinner: HTMLElement;

    const dispatch = (type: string): void => {
        spinner.dispatchEvent(new AnimationEvent(type, { bubbles: true }));
    };

    beforeEach((): void => {
        overlayRef = {
            detachBackdrop: vi.fn(),
            dispose: vi.fn(),
        };
        spinnerRef = new SpinnerOverlayRef(overlayRef as OverlayRef);
        TestBed.configureTestingModule({
            providers: [{ provide: SpinnerOverlayRef, useValue: spinnerRef }],
        });
        fixture = TestBed.createComponent(SpinnerOverlayComponent);
        fixture.detectChanges();
        spinnerRef.componentInstance = fixture.componentInstance;
        spinner = (fixture.nativeElement as HTMLElement).querySelector("mat-progress-spinner") as HTMLElement;
    });

    describe("as part of component creation", (): void => {
        it("should fade the spinner in", (): void => {
            expect(spinner.classList).toContain("enter");
        });
    });

    describe("close method", (): void => {
        it("should switch the spinner to the fade-out", async (): Promise<void> => {
            spinnerRef.close();
            await fixture.whenStable();

            expect(spinner.classList).toContain("leave");
            expect(spinner.classList).not.toContain("enter");
        });

        it("should keep the overlay through the fade-out when closing cancels the fade-in", (): void => {
            spinnerRef.close();
            dispatch("animationcancel");
            dispatch("animationstart");

            expect(overlayRef.detachBackdrop).toHaveBeenCalledTimes(1);
            expect(overlayRef.dispose).not.toHaveBeenCalled();

            dispatch("animationend");

            expect(overlayRef.dispose).toHaveBeenCalledTimes(1);
            expect(spinnerRef.componentInstance).toBeUndefined();
        });
    });
});
