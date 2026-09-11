import { TestBed } from "@angular/core/testing";
import { provideRouter, withComponentInputBinding } from "@angular/router";
import { RouterTestingHarness } from "@angular/router/testing";
import { of } from "rxjs";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { DataRecorderService } from "../common/services/data-recorder.service";

import { routes } from "./app.routes";
import { ISessionAnalysis } from "./session-detail/models/session-analysis.interfaces";
import { SessionAnalysisService } from "./session-detail/services/session-analysis.service";
import { SessionDetailComponent } from "./session-detail/session-detail.component";

describe("app routes", (): void => {
    let mockSessionAnalysis: Pick<SessionAnalysisService, "loadSession" | "loadFromJson">;

    const analysis: ISessionAnalysis = {
        sessionId: 1700000000000,
        deviceName: "TestDevice",
        strokes: [],
    } as unknown as ISessionAnalysis;

    beforeEach((): void => {
        mockSessionAnalysis = {
            loadSession: vi.fn().mockResolvedValue(analysis),
            loadFromJson: vi.fn(),
        };

        TestBed.configureTestingModule({
            providers: [
                provideRouter(routes, withComponentInputBinding()),
                { provide: SessionAnalysisService, useValue: mockSessionAnalysis },
                {
                    provide: DataRecorderService,
                    useValue: { getSessionSummaries$: vi.fn().mockReturnValue(of([])) },
                },
            ],
        });
    });

    describe("when navigating to a session", (): void => {
        it("should bind the route parameter to the session detail input", async (): Promise<void> => {
            const harness = await RouterTestingHarness.create();

            const component = await harness.navigateByUrl("/session/1700000000000", SessionDetailComponent);

            expect(component.sessionId()).toBe("1700000000000");
            expect(mockSessionAnalysis.loadSession).toHaveBeenCalledWith(1700000000000);
        });
    });
});
