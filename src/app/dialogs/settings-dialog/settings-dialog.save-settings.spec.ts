import { ComponentFixture } from "@angular/core/testing";
import { MatSnackBarRef, TextOnlySnackBar } from "@angular/material/snack-bar";
import { By } from "@angular/platform-browser";
import { EMPTY, of } from "rxjs";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { IDisplayLayoutConfig } from "../../../common/common.interfaces";
import {
    DEFAULT_LANDSCAPE_LAYOUT,
    DEFAULT_PORTRAIT_LAYOUT,
} from "../../dashboard/dashboard-tile-definitions";

import { RowingSettingsComponent } from "./rower-settings/rowing-settings.component";
import { SettingsDialogComponent } from "./settings-dialog.component";
import {
    createMockRowerSettings,
    createSettingsDialogTestBed,
    getStoredGroup,
    ISettingsDialogTestBedOptions,
    ISettingsDialogTestBedResult,
    markFieldDirty,
    markRowingFormDirty,
    setCoupledRowingValues,
} from "./settings-dialog.test.helpers";

describe("SettingsDialogComponent saveSettings method", (): void => {
    let component: SettingsDialogComponent;
    let fixture: ComponentFixture<SettingsDialogComponent>;
    let mockMatDialogRef: ISettingsDialogTestBedResult["mockMatDialogRef"];
    let mockConfigManagerService: ISettingsDialogTestBedResult["mockConfigManagerService"];
    let mockErgSettingsService: ISettingsDialogTestBedResult["mockErgSettingsService"];
    let mockErgConnectionService: ISettingsDialogTestBedResult["mockErgConnectionService"];
    let mockRowingProfileService: ISettingsDialogTestBedResult["mockRowingProfileService"];
    let mockSnackBar: ISettingsDialogTestBedResult["mockSnackBar"];

    // stored config and dialog data are read when the dialog builds its form, so each group gets its own module
    const setupTestBed = async (options: ISettingsDialogTestBedOptions = {}): Promise<void> => {
        // eslint-disable-next-line @typescript-eslint/typedef -- There is a bug in ESLint wanting type annotation on this but that results in invalid TS syntax
        ({
            fixture,
            component,
            mockMatDialogRef,
            mockConfigManagerService,
            mockErgSettingsService,
            mockErgConnectionService,
            mockRowingProfileService,
            mockSnackBar,
        } = await createSettingsDialogTestBed(options));
    };

    const getRowingSettings = async (): Promise<RowingSettingsComponent> => {
        component.currentTabIndex.set(2);
        fixture.detectChanges();
        await fixture.whenStable();

        return fixture.debugElement
            .query(By.directive(RowingSettingsComponent))
            .injector.get(RowingSettingsComponent);
    };

    const editEveryRowingGroup = (): void => {
        const rowing = component.settingsForm.rowing;

        markFieldDirty(rowing.machineSettings.flywheelInertia, 0.06);
        markFieldDirty(rowing.dragFactorSettings.goodnessOfFitThreshold, 0.95);
        markFieldDirty(rowing.sensorSignalSettings.rotationDebounceTime, 30);
        markFieldDirty(rowing.strokeDetectionSettings.minimumPoweredTorque, 0.02);
    };

    afterEach((): void => {
        vi.restoreAllMocks();
    });

    describe("when no intervals API key is stored", (): void => {
        beforeEach(async (): Promise<void> => {
            await setupTestBed();
        });

        it("should save general settings", async (): Promise<void> => {
            const general = component.settingsForm.general;
            markFieldDirty(general.logLevel, 2);
            markFieldDirty(general.deltaTimeLogging, true);
            markFieldDirty(general.logToSdCard, true);
            markFieldDirty(general.bleMode, 1);
            markFieldDirty(general.heartRateMonitor, "ant");
            markFieldDirty(general.autoSession, "off");

            component.currentTabIndex.set(0);

            await component.saveSettings();

            expect(mockErgSettingsService.changeLogLevel).toHaveBeenCalledWith(2);
            expect(mockErgSettingsService.changeDeltaTimeLogging).toHaveBeenCalledWith(true);
            expect(mockErgSettingsService.changeLogToSdCard).toHaveBeenCalledWith(true);
            expect(mockErgSettingsService.changeBleServiceType).toHaveBeenCalledWith(1);
            expect(mockConfigManagerService.setGroup).toHaveBeenCalledWith(
                "general",
                expect.objectContaining({
                    device: expect.objectContaining({ heartRateMonitor: "ant" }),
                }),
            );
            expect(mockConfigManagerService.setGroup).toHaveBeenCalledWith(
                "general",
                expect.objectContaining({
                    session: expect.objectContaining({ autoSession: "off" }),
                }),
            );
            expect(mockMatDialogRef.close).toHaveBeenCalled();
        });

        it("should save autoLap settings when autoLap or autoLapValue is dirty", async (): Promise<void> => {
            markFieldDirty(component.settingsForm.general.autoLap, "distance");
            markFieldDirty(component.settingsForm.general.autoLapValue, 1000);

            component.currentTabIndex.set(0);

            await component.saveSettings();

            expect(mockConfigManagerService.setGroup).toHaveBeenCalledWith("general", {
                session: expect.objectContaining({
                    autoLap: "distance",
                    autoLapValue: 1000,
                }),
            });
            expect(mockMatDialogRef.close).toHaveBeenCalled();
        });

        it("should not push any general setting when nothing on the tab changed", async (): Promise<void> => {
            component.currentTabIndex.set(0);

            await component.saveSettings();

            expect(mockErgSettingsService.changeLogLevel).not.toHaveBeenCalled();
            expect(mockErgSettingsService.changeDeltaTimeLogging).not.toHaveBeenCalled();
            expect(mockErgSettingsService.changeLogToSdCard).not.toHaveBeenCalled();
            expect(mockErgSettingsService.changeBleServiceType).not.toHaveBeenCalled();
            expect(mockConfigManagerService.setGroup).not.toHaveBeenCalledWith("general", expect.anything());
        });

        it("should save display settings when form is dirty", async (): Promise<void> => {
            markFieldDirty(component.settingsForm.display.general.unitSystem, "imperial");
            markFieldDirty(component.settingsForm.display.general.clockFormat, "24h");
            markFieldDirty(component.settingsForm.display.averaging.windowSize, 5);
            markFieldDirty(component.settingsForm.display.averaging.mode, "off");

            component.currentTabIndex.set(1);

            await component.saveSettings();

            expect(getStoredGroup(mockConfigManagerService, "display")).toEqual({
                general: { unitSystem: "imperial", clockFormat: "24h" },
                forceCurve: {
                    showPeakForceInTitle: true,
                    showGridLines: true,
                    showAxisLabels: true,
                },
                layout: {
                    landscape: DEFAULT_LANDSCAPE_LAYOUT,
                    portrait: DEFAULT_PORTRAIT_LAYOUT,
                    orientationLock: "auto",
                },
                // a disabled field still has to be persisted, otherwise the window size is lost whenever averaging is switched off
                averaging: { mode: "off", windowSize: 5 },
            });
            expect(mockMatDialogRef.close).toHaveBeenCalled();
        });

        it("should save display settings when only layout is dirty", async (): Promise<void> => {
            const customLayout: IDisplayLayoutConfig = {
                landscape: {
                    tiles: [
                        {
                            id: "distance",
                            position: { rowStart: 1, columnStart: 1, rowSpan: 1, columnSpan: 2 },
                        },
                    ],
                },
                portrait: DEFAULT_PORTRAIT_LAYOUT,
                orientationLock: "auto",
            };

            // signal forms tags the array items it is given in place, so the form gets a copy and the original stays the expected value
            markFieldDirty(
                component.settingsForm.display.layout.landscape,
                structuredClone(customLayout.landscape),
            );

            component.currentTabIndex.set(1);

            await component.saveSettings();

            expect(getStoredGroup(mockConfigManagerService, "display")).toEqual({
                general: { unitSystem: "metric", clockFormat: "auto" },
                forceCurve: {
                    showPeakForceInTitle: true,
                    showGridLines: true,
                    showAxisLabels: true,
                },
                layout: customLayout,
                averaging: { mode: "off", windowSize: 3 },
            });
            expect(mockMatDialogRef.close).toHaveBeenCalled();
        });

        it("should not save display settings when form and layout are both clean", async (): Promise<void> => {
            markFieldDirty(component.settingsForm.general.logLevel, 2);

            component.currentTabIndex.set(0);

            await component.saveSettings();

            expect(mockConfigManagerService.setGroup).not.toHaveBeenCalledWith("display", expect.anything());
        });

        it("should discard an unsaved clock format without persisting it", async (): Promise<void> => {
            markFieldDirty(component.settingsForm.display.general.clockFormat, "24h");
            const mockSnackBarRef = {
                onAction: vi.fn().mockReturnValue(of(true)),
            };
            vi.mocked(mockSnackBar.openFromComponent).mockReturnValue(
                mockSnackBarRef as unknown as MatSnackBarRef<TextOnlySnackBar>,
            );

            await component.handleDialogClose();

            expect(mockMatDialogRef.close).toHaveBeenCalled();
            expect(mockConfigManagerService.setGroup).not.toHaveBeenCalledWith("display", expect.anything());
        });

        describe("should save rowing settings", (): void => {
            beforeEach((): void => {
                component.currentTabIndex.set(2);
            });

            it("when both debounce and max drag period decrease first drag factor settings then sensor settings", async (): Promise<void> => {
                setCoupledRowingValues(component, 20, 7);

                await component.saveSettings();

                expect(vi.mocked(mockErgSettingsService.changeDragFactorSettings)).toHaveBeenCalledBefore(
                    vi.mocked(mockErgSettingsService.changeSensorSignalSettings),
                );
            });

            it("when both debounce and max drag period increase first sensor settings then drag factor settings", async (): Promise<void> => {
                setCoupledRowingValues(component, 30, 9);

                await component.saveSettings();

                expect(vi.mocked(mockErgSettingsService.changeSensorSignalSettings)).toHaveBeenCalledBefore(
                    vi.mocked(mockErgSettingsService.changeDragFactorSettings),
                );
            });

            it("when debounce and drag period value change direction is opposite first drag factor settings then sensor settings", async (): Promise<void> => {
                setCoupledRowingValues(component, 20, 9);

                await component.saveSettings();

                expect(vi.mocked(mockErgSettingsService.changeDragFactorSettings)).toHaveBeenCalledBefore(
                    vi.mocked(mockErgSettingsService.changeSensorSignalSettings),
                );
            });

            it("and save drag factor settings drag factor form when drag factor form is dirty", async (): Promise<void> => {
                markFieldDirty(
                    component.settingsForm.rowing.dragFactorSettings.maxDragFactorRecoveryPeriod,
                    9,
                );

                await component.saveSettings();

                expect(mockErgSettingsService.changeDragFactorSettings).toHaveBeenCalled();
                expect(mockErgSettingsService.changeSensorSignalSettings).not.toHaveBeenCalled();
            });

            it("and save sensor settings when sensor settings form is dirty", async (): Promise<void> => {
                markFieldDirty(component.settingsForm.rowing.sensorSignalSettings.rotationDebounceTime, 30);

                await component.saveSettings();

                expect(mockErgSettingsService.changeSensorSignalSettings).toHaveBeenCalled();
                expect(mockErgSettingsService.changeDragFactorSettings).not.toHaveBeenCalled();
            });

            it("without sensor settings or drag factor settings when neither is dirty", async (): Promise<void> => {
                await component.saveSettings();

                expect(mockErgSettingsService.changeSensorSignalSettings).not.toHaveBeenCalled();
                expect(mockErgSettingsService.changeDragFactorSettings).not.toHaveBeenCalled();
            });

            it("with all settings when all forms are dirty", async (): Promise<void> => {
                editEveryRowingGroup();

                await component.saveSettings();

                expect(mockErgSettingsService.changeMachineSettings).toHaveBeenCalledWith(
                    expect.objectContaining({
                        flywheelInertia: 0.06,
                    }),
                );
                expect(mockErgSettingsService.changeDragFactorSettings).toHaveBeenCalledWith(
                    expect.objectContaining({
                        goodnessOfFitThreshold: 0.95,
                    }),
                );
                expect(mockErgSettingsService.changeSensorSignalSettings).toHaveBeenCalledWith(
                    expect.objectContaining({
                        rotationDebounceTime: 30,
                    }),
                );
                expect(mockErgSettingsService.changeStrokeSettings).toHaveBeenCalledWith(
                    expect.objectContaining({
                        minimumPoweredTorque: 0.02,
                    }),
                );
                expect(mockMatDialogRef.close).toHaveBeenCalled();
            });

            it("and store the edited values as the custom profile", async (): Promise<void> => {
                editEveryRowingGroup();

                await component.saveSettings();

                expect(mockRowingProfileService.saveAsCustomProfile).toHaveBeenCalledWith(
                    expect.objectContaining({
                        machineSettings: expect.objectContaining({ flywheelInertia: 0.06 }),
                        strokeDetectionSettings: expect.objectContaining({ minimumPoweredTorque: 0.02 }),
                    }),
                );
            });

            it("and store the disabled minimumRecoverySlope in the custom profile", async (): Promise<void> => {
                expect(
                    component.settingsForm.rowing.strokeDetectionSettings.minimumRecoverySlope().disabled(),
                ).toBe(true);

                editEveryRowingGroup();

                await component.saveSettings();

                expect(mockRowingProfileService.saveAsCustomProfile).toHaveBeenCalledWith(
                    expect.objectContaining({
                        strokeDetectionSettings: expect.objectContaining({ minimumRecoverySlope: 0.1 }),
                    }),
                );
            });

            it("without storing a custom profile when a device write fails", async (): Promise<void> => {
                vi.mocked(mockErgSettingsService.changeDragFactorSettings).mockRejectedValue(
                    new Error("write failed"),
                );
                editEveryRowingGroup();

                await expect(component.saveSettings()).rejects.toThrow("write failed");

                expect(mockRowingProfileService.saveAsCustomProfile).not.toHaveBeenCalled();
            });

            it("without storing a custom profile when rowing is clean", async (): Promise<void> => {
                await component.saveSettings();

                expect(mockRowingProfileService.saveAsCustomProfile).not.toHaveBeenCalled();
            });

            it("without storing a custom profile when a loaded profile is saved unedited", async (): Promise<void> => {
                vi.mocked(mockRowingProfileService.getProfile).mockReturnValue({
                    name: "Test Profile",
                    profileId: "testProfile",
                    settings: createMockRowerSettings().rowingSettings,
                });
                markRowingFormDirty(component);

                (await getRowingSettings()).loadProfile("testProfile");
                await component.saveSettings();

                expect(mockErgSettingsService.changeMachineSettings).toHaveBeenCalled();
                expect(mockRowingProfileService.saveAsCustomProfile).not.toHaveBeenCalled();
            });

            describe("and when any of the forms are dirty", (): void => {
                beforeEach((): void => {
                    markRowingFormDirty(component);
                });

                it("send restart device request", async (): Promise<void> => {
                    await component.saveSettings();

                    expect(mockErgSettingsService.restartDevice).toHaveBeenCalled();
                });

                it("reconnect to device after restart request", async (): Promise<void> => {
                    await component.saveSettings();

                    expect(vi.mocked(mockErgSettingsService.restartDevice)).toHaveBeenCalledBefore(
                        vi.mocked(mockErgConnectionService.reconnect),
                    );
                });
            });
        });

        it("should save both tabs when user confirms cross-tab save", async (): Promise<void> => {
            const general = component.settingsForm.general;
            markFieldDirty(general.logLevel, 2);
            markFieldDirty(general.deltaTimeLogging, true);
            markFieldDirty(general.logToSdCard, true);
            markFieldDirty(general.bleMode, 1);
            markFieldDirty(general.heartRateMonitor, "ant");

            editEveryRowingGroup();

            const mockSnackBarRef = {
                onAction: vi.fn().mockReturnValue(of(true)),
            };
            vi.mocked(mockSnackBar.openFromComponent).mockReturnValue(
                mockSnackBarRef as unknown as MatSnackBarRef<TextOnlySnackBar>,
            );

            component.currentTabIndex.set(0);

            await component.saveSettings();

            expect(mockSnackBar.openFromComponent).toHaveBeenCalledWith(
                expect.any(Function),
                expect.objectContaining({
                    data: expect.objectContaining({
                        text: "Rowing tab has changes, save those too?",
                    }),
                }),
            );

            expect(mockErgSettingsService.changeMachineSettings).toHaveBeenCalledWith(
                expect.objectContaining({
                    flywheelInertia: 0.06,
                }),
            );
            expect(mockErgSettingsService.changeLogLevel).toHaveBeenCalledWith(2);
            expect(mockMatDialogRef.close).toHaveBeenCalled();
        });

        it("should save general settings before rowing on cross-tab save", async (): Promise<void> => {
            const general = component.settingsForm.general;
            markFieldDirty(general.logLevel, 2);
            markFieldDirty(general.deltaTimeLogging, true);
            markFieldDirty(general.logToSdCard, true);
            markFieldDirty(general.bleMode, 1);
            markFieldDirty(general.heartRateMonitor, "ant");

            editEveryRowingGroup();

            const mockSnackBarRef = {
                onAction: vi.fn().mockReturnValue(of(true)),
            };
            vi.mocked(mockSnackBar.openFromComponent).mockReturnValue(
                mockSnackBarRef as unknown as MatSnackBarRef<TextOnlySnackBar>,
            );

            component.currentTabIndex.set(2);

            await component.saveSettings();

            expect(mockSnackBar.openFromComponent).toHaveBeenCalledWith(
                expect.any(Function),
                expect.objectContaining({
                    data: expect.objectContaining({
                        text: "General tab has changes, save those too?",
                    }),
                }),
            );

            expect(vi.mocked(mockErgSettingsService.changeLogLevel)).toHaveBeenCalledBefore(
                vi.mocked(mockErgSettingsService.changeMachineSettings),
            );
        });

        it("should save only current tab when user cancels cross-tab save", async (): Promise<void> => {
            const general = component.settingsForm.general;
            markFieldDirty(general.logLevel, 2);
            markFieldDirty(general.deltaTimeLogging, true);
            markFieldDirty(general.logToSdCard, true);
            markFieldDirty(general.bleMode, 1);
            markFieldDirty(general.heartRateMonitor, "ant");

            editEveryRowingGroup();

            const mockSnackBarRef = {
                onAction: vi.fn().mockReturnValue(EMPTY),
            };
            vi.mocked(mockSnackBar.openFromComponent).mockReturnValue(
                mockSnackBarRef as unknown as MatSnackBarRef<TextOnlySnackBar>,
            );

            component.currentTabIndex.set(0);

            await component.saveSettings();

            expect(mockSnackBar.openFromComponent).toHaveBeenCalledWith(
                expect.any(Function),
                expect.objectContaining({
                    data: expect.objectContaining({
                        text: "Rowing tab has changes, save those too?",
                    }),
                }),
            );

            expect(mockErgSettingsService.changeMachineSettings).not.toHaveBeenCalled();
            expect(mockErgSettingsService.changeLogLevel).toHaveBeenCalledWith(2);
            expect(mockMatDialogRef.close).toHaveBeenCalled();
        });

        it("should handle save confirmation dialog correctly", async (): Promise<void> => {
            markRowingFormDirty(component);

            const mockSnackBarRef = {
                onAction: vi.fn().mockReturnValue(of(false)),
            };
            vi.mocked(mockSnackBar.openFromComponent).mockReturnValue(
                mockSnackBarRef as unknown as MatSnackBarRef<TextOnlySnackBar>,
            );

            component.currentTabIndex.set(0);

            await component.saveSettings();

            expect(mockSnackBar.openFromComponent).toHaveBeenCalled();
        });

        it("should include display tab in cross-tab save when layout is dirty", async (): Promise<void> => {
            const customLayout: IDisplayLayoutConfig = {
                landscape: {
                    tiles: [
                        {
                            id: "distance",
                            position: { rowStart: 1, columnStart: 1, rowSpan: 1, columnSpan: 2 },
                        },
                    ],
                },
                portrait: DEFAULT_PORTRAIT_LAYOUT,
                orientationLock: "auto",
            };

            markFieldDirty(
                component.settingsForm.display.layout.landscape,
                structuredClone(customLayout.landscape),
            );
            component.settingsForm.display.general.clockFormat().value.set("12h");

            const mockSnackBarRef = {
                onAction: vi.fn().mockReturnValue(of(true)),
            };
            vi.mocked(mockSnackBar.openFromComponent).mockReturnValue(
                mockSnackBarRef as unknown as MatSnackBarRef<TextOnlySnackBar>,
            );

            component.currentTabIndex.set(0);

            await component.saveSettings();

            expect(mockSnackBar.openFromComponent).toHaveBeenCalledWith(
                expect.any(Function),
                expect.objectContaining({
                    data: expect.objectContaining({
                        text: "Display tab has changes, save those too?",
                    }),
                }),
            );
            expect(getStoredGroup(mockConfigManagerService, "display")).toEqual({
                general: { unitSystem: "metric", clockFormat: "12h" },
                forceCurve: {
                    showPeakForceInTitle: true,
                    showGridLines: true,
                    showAxisLabels: true,
                },
                layout: customLayout,
                averaging: { mode: "off", windowSize: 3 },
            });
        });

        it("should prevent multiple simultaneous save operations", async (): Promise<void> => {
            let resolvePromise: () => void;
            const pendingPromise = new Promise<void>((resolve: () => void): void => {
                resolvePromise = resolve;
            });

            mockErgSettingsService.changeLogLevel = vi.fn().mockReturnValue(pendingPromise);

            markFieldDirty(component.settingsForm.general.logLevel, 2);

            const mockSnackBarRef = {
                onAction: vi.fn().mockReturnValue(of(true)),
            };
            vi.mocked(mockSnackBar.openFromComponent).mockReturnValue(
                mockSnackBarRef as unknown as MatSnackBarRef<TextOnlySnackBar>,
            );

            component.currentTabIndex.set(0);

            const firstSavePromise = component.saveSettings();
            const secondSavePromise = component.saveSettings();
            const thirdSavePromise = component.saveSettings();

            expect(await secondSavePromise).toBeUndefined();
            expect(await thirdSavePromise).toBeUndefined();

            resolvePromise!();
            await firstSavePromise;

            expect(mockErgSettingsService.changeLogLevel).toHaveBeenCalledTimes(1);
            expect(mockMatDialogRef.close).toHaveBeenCalledTimes(1);
        });
    });

    describe("when an intervals API key is stored", (): void => {
        beforeEach(async (): Promise<void> => {
            await setupTestBed({
                config: { general: { intervalsIcu: { apiKey: "stored-key", autoUploadEnabled: true } } },
            });
        });

        it("should persist the auto-upload flag even while its field is disabled", async (): Promise<void> => {
            markFieldDirty(component.settingsForm.general.intervalsApiKey, "");

            expect(component.settingsForm.general.intervalsAutoUpload().disabled()).toBe(true);

            component.currentTabIndex.set(0);

            await component.saveSettings();

            expect(mockConfigManagerService.setGroup).toHaveBeenCalledWith("general", {
                intervalsIcu: { apiKey: "", athleteId: "", autoUploadEnabled: true },
            });
        });
    });

    describe("when the ergometer is disconnected", (): void => {
        beforeEach(async (): Promise<void> => {
            await setupTestBed({ ergConnectionStatus: { status: "disconnected" } });
        });

        it("should keep save disabled on the rowing tab after a profile is applied", async (): Promise<void> => {
            vi.mocked(mockRowingProfileService.getProfile).mockReturnValue({
                name: "Test Profile",
                profileId: "testProfile",
                settings: createMockRowerSettings().rowingSettings,
            });
            (await getRowingSettings()).loadProfile("testProfile");

            expect(component.isRowingProfileLoaded()).toBe(true);
            expect(component.isSaveButtonEnabled()).toBe(false);
        });
    });
});
