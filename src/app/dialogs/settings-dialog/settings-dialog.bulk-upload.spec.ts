import { MatDialog } from "@angular/material/dialog";
import { MatSnackBarRef, TextOnlySnackBar } from "@angular/material/snack-bar";
import { EMPTY, of, Subject } from "rxjs";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { LogLevel } from "../../../common/ble.interfaces";
import { BulkUploadProgressDialogComponent } from "../bulk-upload-dialog/bulk-upload-progress-dialog.component";
import {
    BulkUploadPromptDialogComponent,
    BulkUploadPromptResult,
} from "../bulk-upload-dialog/bulk-upload-prompt-dialog.component";

import { SettingsDialogComponent } from "./settings-dialog.component";
import {
    createSettingsDialogTestBed,
    ISettingsDialogTestBedResult,
    markFieldDirty,
    markGeneralFormDirty,
    setupMockChildComponents,
} from "./settings-dialog.test.helpers";

describe("SettingsDialogComponent bulk upload flow", (): void => {
    let component: SettingsDialogComponent;
    let mockMatDialogRef: ISettingsDialogTestBedResult["mockMatDialogRef"];
    let mockSnackBar: ISettingsDialogTestBedResult["mockSnackBar"];
    let mockDataRecorderService: ISettingsDialogTestBedResult["mockDataRecorderService"];
    let mockDialog: Pick<MatDialog, "open">;
    let afterClosedSubject: Subject<void>;

    const setupGeneralSettingsWithKeyChange = (apiKey: string = "test-api-key"): void => {
        markGeneralFormDirty(component);
        markFieldDirty(component.settingsForm.general.intervalsApiKey, apiKey);
    };

    const mockPromptDialogResult = (result: BulkUploadPromptResult | undefined): void => {
        vi.mocked(mockDialog.open).mockReturnValueOnce({
            afterClosed: vi.fn().mockReturnValue(of(result)),
        } as unknown as ReturnType<MatDialog["open"]>);
    };

    // the stored key decides whether a save counts as a first-time setup, and the dialog reads it once while building its model
    const setupTestBed = async (storedApiKey: string): Promise<void> => {
        mockDialog = { open: vi.fn() };
        afterClosedSubject = new Subject<void>();

        // eslint-disable-next-line @typescript-eslint/typedef -- There is a bug in ESLint wanting type annotation on this but that results in invalid TS syntax
        ({ component, mockMatDialogRef, mockSnackBar, mockDataRecorderService } =
            await createSettingsDialogTestBed({
                extraProviders: [{ provide: MatDialog, useValue: mockDialog }],
                config: { general: { intervalsIcu: { apiKey: storedApiKey } } },
            }));

        vi.mocked(mockMatDialogRef.close).mockImplementation((): void => {
            afterClosedSubject.next();
        });
        vi.mocked(mockMatDialogRef.afterClosed).mockReturnValue(afterClosedSubject.asObservable());

        setupMockChildComponents(component);
        component.currentTabIndex.set(0);
    };

    afterEach((): void => {
        vi.restoreAllMocks();
    });

    describe("when no API key is stored", (): void => {
        beforeEach(async (): Promise<void> => {
            await setupTestBed("");
        });

        describe("and the general settings are saved without touching the API key", (): void => {
            it("should not open prompt dialog", async (): Promise<void> => {
                await component.saveSettings();

                expect(mockDialog.open).not.toHaveBeenCalled();
            });
        });

        describe("and the API key has changed but there are no sessions in the logbook", (): void => {
            it("should not open prompt dialog", async (): Promise<void> => {
                setupGeneralSettingsWithKeyChange();
                vi.mocked(mockDataRecorderService.hasSessions).mockResolvedValue(false);

                await component.saveSettings();

                expect(mockDialog.open).not.toHaveBeenCalled();
            });
        });

        describe("and the API key is still empty after the change", (): void => {
            it("should not open prompt dialog", async (): Promise<void> => {
                setupGeneralSettingsWithKeyChange("");

                await component.saveSettings();

                expect(mockDialog.open).not.toHaveBeenCalled();
            });
        });

        describe("and the general settings are dirty but invalid", (): void => {
            it("should not offer them for a cross-tab save, so no prompt dialog opens", async (): Promise<void> => {
                setupGeneralSettingsWithKeyChange();
                markFieldDirty(component.settingsForm.general.logLevel, 10 as LogLevel);
                component.currentTabIndex.set(1);

                await component.saveSettings();

                expect(mockDialog.open).not.toHaveBeenCalled();
            });
        });

        describe("and the API key is set for the first time", (): void => {
            beforeEach((): void => {
                setupGeneralSettingsWithKeyChange();
            });

            it("should open prompt dialog with isFirstSetup true", async (): Promise<void> => {
                mockPromptDialogResult("skip");

                await component.saveSettings();

                expect(mockDialog.open).toHaveBeenCalledWith(BulkUploadPromptDialogComponent, {
                    data: { isFirstSetup: true },
                    disableClose: true,
                });
            });

            it("should not open progress dialog when user selects skip", async (): Promise<void> => {
                mockPromptDialogResult("skip");

                await component.saveSettings();

                expect(mockDialog.open).toHaveBeenCalledTimes(1);
            });

            it("should not open progress dialog when prompt dialog is dismissed", async (): Promise<void> => {
                mockPromptDialogResult(undefined);

                await component.saveSettings();

                expect(mockDialog.open).toHaveBeenCalledTimes(1);
            });

            it("should open progress dialog with resetTracking false when upload-all selected", async (): Promise<void> => {
                mockPromptDialogResult("upload-all");
                vi.mocked(mockDialog.open).mockReturnValue({
                    afterClosed: vi.fn().mockReturnValue(EMPTY),
                } as unknown as ReturnType<MatDialog["open"]>);

                await component.saveSettings();

                expect(mockDialog.open).toHaveBeenCalledWith(BulkUploadProgressDialogComponent, {
                    data: { resetTracking: false },
                    disableClose: true,
                });
            });
        });

        describe("and a cross-tab save includes the General tab", (): void => {
            it("should open prompt dialog after saving all tabs when API key changed", async (): Promise<void> => {
                setupGeneralSettingsWithKeyChange();
                component.currentTabIndex.set(2);

                component.onRowingFormValidityChange(true);

                const mockSnackBarRef = { onAction: vi.fn().mockReturnValue(of(true)) };
                vi.mocked(mockSnackBar.openFromComponent).mockReturnValue(
                    mockSnackBarRef as unknown as MatSnackBarRef<TextOnlySnackBar>,
                );

                mockPromptDialogResult("skip");

                await component.saveSettings();

                expect(mockDialog.open).toHaveBeenCalledWith(BulkUploadPromptDialogComponent, {
                    data: { isFirstSetup: true },
                    disableClose: true,
                });
            });

            it("should not open prompt dialog when user cancels cross-tab save", async (): Promise<void> => {
                setupGeneralSettingsWithKeyChange();
                component.currentTabIndex.set(2);

                component.onRowingFormValidityChange(true);

                const mockSnackBarRef = { onAction: vi.fn().mockReturnValue(EMPTY) };
                vi.mocked(mockSnackBar.openFromComponent).mockReturnValue(
                    mockSnackBarRef as unknown as MatSnackBarRef<TextOnlySnackBar>,
                );

                await component.saveSettings();

                expect(mockDialog.open).not.toHaveBeenCalled();
            });
        });

        describe("and the dialog closes around the prompt", (): void => {
            it("should call dialogRef.close before opening prompt dialog", async (): Promise<void> => {
                setupGeneralSettingsWithKeyChange();
                const callOrder: Array<string> = [];

                vi.mocked(mockMatDialogRef.close).mockImplementation((): void => {
                    callOrder.push("close");
                    afterClosedSubject.next();
                });
                vi.mocked(mockDialog.open).mockImplementation((): ReturnType<MatDialog["open"]> => {
                    callOrder.push("open");

                    return {
                        afterClosed: vi.fn().mockReturnValue(of("skip" satisfies BulkUploadPromptResult)),
                    } as unknown as ReturnType<MatDialog["open"]>;
                });

                await component.saveSettings();

                expect(callOrder).toEqual(["close", "open"]);
            });
        });

        describe("and saveSettings is called concurrently", (): void => {
            it("should only open prompt dialog once on concurrent save calls", async (): Promise<void> => {
                setupGeneralSettingsWithKeyChange();
                mockPromptDialogResult("skip");

                const firstSave = component.saveSettings();
                const secondSave = component.saveSettings();
                await Promise.all([firstSave, secondSave]);

                expect(mockDialog.open).toHaveBeenCalledTimes(1);
            });
        });
    });

    describe("when an API key is stored", (): void => {
        beforeEach(async (): Promise<void> => {
            await setupTestBed("previous-api-key");
        });

        describe("and the intervals settings change but the API key does not", (): void => {
            it("should not open prompt dialog", async (): Promise<void> => {
                markFieldDirty(component.settingsForm.general.intervalsAthleteId, "athlete");

                await component.saveSettings();

                expect(mockDialog.open).not.toHaveBeenCalled();
            });
        });

        describe("and the API key has changed", (): void => {
            beforeEach((): void => {
                setupGeneralSettingsWithKeyChange();
            });

            it("should open prompt dialog with isFirstSetup false", async (): Promise<void> => {
                mockPromptDialogResult("keep-existing");

                await component.saveSettings();

                expect(mockDialog.open).toHaveBeenCalledWith(BulkUploadPromptDialogComponent, {
                    data: { isFirstSetup: false },
                    disableClose: true,
                });
            });

            it("should open progress dialog with resetTracking true when upload-all-reset selected", async (): Promise<void> => {
                mockPromptDialogResult("upload-all-reset");
                vi.mocked(mockDialog.open).mockReturnValue({
                    afterClosed: vi.fn().mockReturnValue(EMPTY),
                } as unknown as ReturnType<MatDialog["open"]>);

                await component.saveSettings();

                expect(mockDialog.open).toHaveBeenCalledWith(BulkUploadProgressDialogComponent, {
                    data: { resetTracking: true },
                    disableClose: true,
                });
            });

            it("should open progress dialog with resetTracking false when keep-existing selected", async (): Promise<void> => {
                mockPromptDialogResult("keep-existing");
                vi.mocked(mockDialog.open).mockReturnValue({
                    afterClosed: vi.fn().mockReturnValue(EMPTY),
                } as unknown as ReturnType<MatDialog["open"]>);

                await component.saveSettings();

                expect(mockDialog.open).toHaveBeenCalledWith(BulkUploadProgressDialogComponent, {
                    data: { resetTracking: false },
                    disableClose: true,
                });
            });
        });
    });
});
