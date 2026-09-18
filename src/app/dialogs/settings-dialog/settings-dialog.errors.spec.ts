import { MatSnackBarRef, TextOnlySnackBar } from "@angular/material/snack-bar";
import { of } from "rxjs";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { SettingsDialogComponent } from "./settings-dialog.component";
import {
    createSettingsDialogTestBed,
    ISettingsDialogTestBedResult,
    markFieldDirty,
    markRowingFormDirty,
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

            const mockSnackBarRef = {
                onAction: vi.fn().mockReturnValue(of(true)),
            };
            vi.mocked(mockSnackBar.openFromComponent).mockReturnValue(
                mockSnackBarRef as unknown as MatSnackBarRef<TextOnlySnackBar>,
            );

            component.currentTabIndex.set(0);

            await expect(component.saveSettings()).rejects.toThrow("Service error");
        });

        it.each([
            "changeMachineSettings",
            "changeDragFactorSettings",
            "changeSensorSignalSettings",
            "changeStrokeSettings",
        ] as const)(
            "should be handled when %s fails while saving rowing settings",
            async (
                failingMethod:
                    | "changeMachineSettings"
                    | "changeDragFactorSettings"
                    | "changeSensorSignalSettings"
                    | "changeStrokeSettings",
            ): Promise<void> => {
                vi.mocked(mockErgSettingsService[failingMethod]).mockRejectedValue(new Error(failingMethod));

                markRowingFormDirty(component);

                component.currentTabIndex.set(2);

                await expect(component.saveSettings()).rejects.toThrow(failingMethod);
            },
        );

        it("should be handled when saving display settings", async (): Promise<void> => {
            mockConfigManagerService.setGroup = vi.fn().mockImplementation((): void => {
                throw new Error("Local storage error");
            });

            markFieldDirty(component.settingsForm.display.general.unitSystem, "imperial");

            component.currentTabIndex.set(1);

            await expect(component.saveSettings()).rejects.toThrow("Local storage error");
        });

        it("should be handled during cross-tab save when one tab fails", async (): Promise<void> => {
            mockErgSettingsService.changeLogLevel = vi
                .fn()
                .mockRejectedValue(new Error("General save failed"));

            markFieldDirty(component.settingsForm.general.logLevel, 2);

            markRowingFormDirty(component);

            const mockSnackBarRef = {
                onAction: vi.fn().mockReturnValue(of(true)),
            };
            vi.mocked(mockSnackBar.openFromComponent).mockReturnValue(
                mockSnackBarRef as unknown as MatSnackBarRef<TextOnlySnackBar>,
            );

            component.currentTabIndex.set(0);

            await expect(component.saveSettings()).rejects.toThrow("General save failed");
        });

        it("should be handled when BLE mode change fails", async (): Promise<void> => {
            mockErgSettingsService.changeBleServiceType = vi
                .fn()
                .mockRejectedValue(new Error("BLE service change failed"));

            markFieldDirty(component.settingsForm.general.bleMode, 1);

            component.currentTabIndex.set(0);

            await expect(component.saveSettings()).rejects.toThrow("BLE service change failed");
        });
    });
});
