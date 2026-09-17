import { MatSnackBarRef, TextOnlySnackBar } from "@angular/material/snack-bar";
import { of } from "rxjs";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { SettingsDialogComponent } from "./settings-dialog.component";
import {
    createMockRowingForm,
    createSettingsDialogTestBed,
    ISettingsDialogTestBedResult,
    markFieldDirty,
} from "./settings-dialog.test.helpers";

describe("SettingsDialogComponent error handling", (): void => {
    let component: SettingsDialogComponent;
    let mockErgSettingsService: ISettingsDialogTestBedResult["mockErgSettingsService"];
    let mockConfigManagerService: ISettingsDialogTestBedResult["mockConfigManagerService"];
    let mockSnackBar: ISettingsDialogTestBedResult["mockSnackBar"];

    beforeEach(async (): Promise<void> => {
        // eslint-disable-next-line @typescript-eslint/typedef -- There is a bug in ESLint wanting type annotation on this but that results in invalid TS syntax
        ({ component, mockErgSettingsService, mockConfigManagerService, mockSnackBar } =
            await createSettingsDialogTestBed());
    });

    describe("errors", (): void => {
        it("should be handled gracefully when saving general settings", async (): Promise<void> => {
            mockErgSettingsService.changeLogLevel = vi.fn().mockRejectedValue(new Error("Service error"));

            const general = component.settingsForm.general;
            markFieldDirty(general.logLevel, 2);
            markFieldDirty(general.deltaTimeLogging, true);
            markFieldDirty(general.logToSdCard, true);
            markFieldDirty(general.bleMode, 1);
            markFieldDirty(general.heartRateMonitor, "ant");

            vi.spyOn(component, "rowingSettings").mockReturnValue({
                getForm: vi.fn().mockReturnValue(
                    createMockRowingForm(false, {
                        machineSettings: {},
                        dragFactorSettings: {},
                        sensorSignalSettings: {},
                        strokeDetectionSettings: {},
                    }),
                ),
                saveAsCustomProfile: vi.fn(),
                isProfileLoaded: false,
            } as unknown as ReturnType<typeof component.rowingSettings>);

            component.onRowingFormValidityChange(false);

            const mockSnackBarRef = {
                onAction: vi.fn().mockReturnValue(of(true)),
            };
            vi.mocked(mockSnackBar.openFromComponent).mockReturnValue(
                mockSnackBarRef as unknown as MatSnackBarRef<TextOnlySnackBar>,
            );

            component.currentTabIndex.set(0);

            await expect(component.saveSettings()).rejects.toThrow();
        });

        it("should be handled when saving rowing settings", async (): Promise<void> => {
            const serviceErrors = [
                { service: "changeMachineSettings", error: "Machine settings error" },
                { service: "changeDragFactorSettings", error: "Drag factor error" },
                { service: "changeSensorSignalSettings", error: "Sensor signal error" },
                { service: "changeStrokeSettings", error: "Stroke settings error" },
            ];

            for (const { error } of serviceErrors) {
                mockErgSettingsService.changeMachineSettings = vi.fn().mockRejectedValue(new Error(error));
                mockErgSettingsService.changeDragFactorSettings = vi.fn().mockRejectedValue(new Error(error));
                mockErgSettingsService.changeSensorSignalSettings = vi
                    .fn()
                    .mockRejectedValue(new Error(error));
                mockErgSettingsService.changeStrokeSettings = vi.fn().mockRejectedValue(new Error(error));

                const mockRowingForm = createMockRowingForm(true, {
                    machineSettings: { flywheelInertia: 0.06 },
                    dragFactorSettings: { goodnessOfFitThreshold: 0.95 },
                    sensorSignalSettings: { rotationDebounceTime: 30 },
                    strokeDetectionSettings: { minimumPoweredTorque: 0.02 },
                });

                const rowingSettingsSpy = vi.fn().mockReturnValue({
                    getForm: vi.fn().mockReturnValue(mockRowingForm),
                    saveAsCustomProfile: vi.fn(),
                } as unknown as ReturnType<typeof component.rowingSettings>);

                (component as unknown as Record<string, unknown>).rowingSettings = rowingSettingsSpy;

                component.onRowingFormValidityChange(true);

                component.currentTabIndex.set(2);

                await expect(component.saveSettings()).rejects.toThrow();
            }
        });

        it("should be handled when saving display settings", async (): Promise<void> => {
            mockConfigManagerService.setGroup = vi.fn().mockImplementation((): void => {
                throw new Error("Local storage error");
            });

            markFieldDirty(component.settingsForm.display.general.unitSystem, "imperial");
            vi.spyOn(component, "rowingSettings").mockReturnValue({
                getForm: vi.fn().mockReturnValue(createMockRowingForm(false)),
                saveAsCustomProfile: vi.fn(),
                isProfileLoaded: false,
            } as unknown as ReturnType<typeof component.rowingSettings>);

            component.onRowingFormValidityChange(false);

            component.currentTabIndex.set(1);

            await expect(component.saveSettings()).rejects.toThrow("Local storage error");
        });

        it("should be handled during cross-tab save when one tab fails", async (): Promise<void> => {
            mockErgSettingsService.changeLogLevel = vi
                .fn()
                .mockRejectedValue(new Error("General save failed"));

            const mockRowingForm = createMockRowingForm(true, {
                machineSettings: { flywheelInertia: 0.06 },
            });

            markFieldDirty(component.settingsForm.general.logLevel, 2);

            vi.spyOn(component, "rowingSettings").mockReturnValue({
                getForm: vi.fn().mockReturnValue(mockRowingForm),
                saveAsCustomProfile: vi.fn(),
                isProfileLoaded: false,
            } as unknown as ReturnType<typeof component.rowingSettings>);

            component.onRowingFormValidityChange(true);

            const mockSnackBarRef = {
                onAction: vi.fn().mockReturnValue(of(true)),
            };
            vi.mocked(mockSnackBar.openFromComponent).mockReturnValue(
                mockSnackBarRef as unknown as MatSnackBarRef<TextOnlySnackBar>,
            );

            component.currentTabIndex.set(0);

            await expect(component.saveSettings()).rejects.toThrow();
        });

        it("should be handled when BLE mode change fails", async (): Promise<void> => {
            mockErgSettingsService.changeBleServiceType = vi
                .fn()
                .mockRejectedValue(new Error("BLE service change failed"));

            markFieldDirty(component.settingsForm.general.bleMode, 1);

            vi.spyOn(component, "rowingSettings").mockReturnValue({
                getForm: vi.fn().mockReturnValue(createMockRowingForm(false)),
                saveAsCustomProfile: vi.fn(),
                isProfileLoaded: false,
            } as unknown as ReturnType<typeof component.rowingSettings>);

            component.onRowingFormValidityChange(false);

            component.currentTabIndex.set(0);

            await expect(component.saveSettings()).rejects.toThrow();
        });
    });
});
