import { MediaMatcher } from "@angular/cdk/layout";
import { TestBed } from "@angular/core/testing";
import { beforeEach, describe, expect, it } from "vitest";

import { CustomMediaMatcher } from "./media-matcher-override";

describe("CustomMediaMatcher", (): void => {
    let mediaMatcher: MediaMatcher;

    beforeEach((): void => {
        TestBed.configureTestingModule({
            providers: [{ provide: MediaMatcher, useClass: CustomMediaMatcher }],
        });
        mediaMatcher = TestBed.inject(MediaMatcher);
    });

    it("should report no reduced motion for the query Angular Material asks", (): void => {
        expect(mediaMatcher.matchMedia("(prefers-reduced-motion)").matches).toBe(false);
    });

    it("should report no reduced motion for an explicit reduce query", (): void => {
        expect(mediaMatcher.matchMedia("(prefers-reduced-motion: reduce)").matches).toBe(false);
    });

    it("should report no motion preference for a no-preference query", (): void => {
        expect(mediaMatcher.matchMedia("(prefers-reduced-motion: no-preference)").matches).toBe(true);
    });

    it("should answer other queries like the browser", (): void => {
        const query = "(min-width: 1px)";

        expect(mediaMatcher.matchMedia(query).matches).toBe(window.matchMedia(query).matches);
    });
});
