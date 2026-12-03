import { MediaMatcher } from "@angular/cdk/layout";
import { Service } from "@angular/core";

/**
 * Answers `prefers-reduced-motion` queries as if the OS had no motion preference, so Angular Material always animates.
 */
@Service({ autoProvided: false })
export class CustomMediaMatcher extends MediaMatcher {
    override matchMedia(query: string): MediaQueryList {
        if (/\(\s*prefers-reduced-motion\s*:\s*no-preference\s*\)/.test(query)) {
            return super.matchMedia("all");
        }

        if (/\(\s*prefers-reduced-motion\b/.test(query)) {
            return super.matchMedia("not all");
        }

        return super.matchMedia(query);
    }
}
