import { TestbedHarnessEnvironment } from "@angular/cdk/testing/testbed";
import { DebugElement } from "@angular/core";
import { ComponentFixture } from "@angular/core/testing";
import { MatButtonToggleGroup } from "@angular/material/button-toggle";
import { MatTabGroupHarness, MatTabHarness } from "@angular/material/tabs/testing";
import { By } from "@angular/platform-browser";
import { beforeEach, describe, expect, it } from "vitest";

import { GeneralSettingsComponent } from "./general-settings/general-settings.component";
import { RowingSettingsComponent } from "./rower-settings/rowing-settings.component";
import { SettingsDialogComponent } from "./settings-dialog.component";
import {
    createSettingsDialogTestBed,
    ISettingsDialogTestBedResult,
    markFieldDirty,
    setDialogFormsState,
} from "./settings-dialog.test.helpers";

describe("SettingsDialogComponent tabs", (): void => {
    let component: SettingsDialogComponent;
    let fixture: ComponentFixture<SettingsDialogComponent>;
    let mockConfigManagerService: ISettingsDialogTestBedResult["mockConfigManagerService"];
    let mockSnackBar: ISettingsDialogTestBedResult["mockSnackBar"];

    beforeEach(async (): Promise<void> => {
        // eslint-disable-next-line @typescript-eslint/typedef -- There is a bug in ESLint wanting type annotation on this but that results in invalid TS syntax
        ({ fixture, component, mockConfigManagerService, mockSnackBar } =
            await createSettingsDialogTestBed());
    });

    it("should render tabs and child components", async (): Promise<void> => {
        fixture.detectChanges();

        const loader = TestbedHarnessEnvironment.loader(fixture);
        const tabs = await (await loader.getHarness(MatTabGroupHarness)).getTabs();
        const labels = await Promise.all(tabs.map((tab: MatTabHarness): Promise<string> => tab.getLabel()));

        expect(labels).toEqual(["General", "Display", "Rowing"]);
        expect(fixture.debugElement.query(By.directive(GeneralSettingsComponent))).not.toBeNull();

        await tabs[2].select();

        expect(fixture.debugElement.query(By.directive(RowingSettingsComponent))).not.toBeNull();
    });

    it("should hide the single selection indicator on the General and Display toggle groups", async (): Promise<void> => {
        fixture.detectChanges();
        const tabs = await (
            await TestbedHarnessEnvironment.loader(fixture).getHarness(MatTabGroupHarness)
        ).getTabs();
        const getToggleGroups = (): Array<MatButtonToggleGroup> =>
            fixture.debugElement
                .queryAll(By.directive(MatButtonToggleGroup))
                .map((element: DebugElement): MatButtonToggleGroup =>
                    element.injector.get(MatButtonToggleGroup),
                );

        for (const tab of tabs.slice(0, 2)) {
            await tab.select();
            const toggleGroups = getToggleGroups();

            expect(toggleGroups.length).toBeGreaterThan(0);
            expect(
                toggleGroups.every(
                    (group: MatButtonToggleGroup): boolean => group.hideSingleSelectionIndicator,
                ),
            ).toBe(true);
        }
    });

    describe("Rowing tab availability", (): void => {
        const getRowingTab = async (): Promise<MatTabHarness> =>
            TestbedHarnessEnvironment.loader(fixture).getHarness(MatTabHarness.with({ label: "Rowing" }));

        it("should disable the Rowing tab when the device does not report runtime settings", async (): Promise<void> => {
            component.data.rowerSettings.generalSettings.isRuntimeSettingsEnabled = undefined;
            fixture.detectChanges();

            expect(await (await getRowingTab()).isDisabled()).toBe(true);
        });

        it("should enable the Rowing tab when the device reports runtime settings", async (): Promise<void> => {
            component.data.rowerSettings.generalSettings.isRuntimeSettingsEnabled = false;
            fixture.detectChanges();

            expect(await (await getRowingTab()).isDisabled()).toBe(false);
        });
    });

    it("should update currentTabIndex when onTabChange is called", (): void => {
        expect(component.currentTabIndex()).toBe(0);

        component.onTabChange(1);
        expect(component.currentTabIndex()).toBe(1);

        component.onTabChange(2);
        expect(component.currentTabIndex()).toBe(2);

        component.onTabChange(0);
        expect(component.currentTabIndex()).toBe(0);
    });

    it("should handle switching with dirty forms correctly", (): void => {
        setDialogFormsState(component, true, false);

        component.currentTabIndex.set(0);
        component.onTabChange(2);
        expect(component.currentTabIndex()).toBe(2);

        expect(component.settingsForm.general().dirty()).toBe(true);
        expect(component.settingsForm.rowing().dirty()).toBe(false);
    });

    it("should update save button state when switching", (): void => {
        setDialogFormsState(component, true, true, false, true);
        const flywheelInertia = component.settingsForm.rowing.machineSettings.flywheelInertia;
        flywheelInertia().value.set(200);

        component.currentTabIndex.set(0);
        expect(component.isSaveButtonEnabled()).toBe(true);

        component.onTabChange(1);
        expect(component.isSaveButtonEnabled()).toBe(true);

        component.settingsForm.display().reset();

        expect(component.isSaveButtonEnabled()).toBe(false);

        component.onTabChange(2);
        expect(component.isSaveButtonEnabled()).toBe(false);

        flywheelInertia().value.set(0.06);
        expect(component.isSaveButtonEnabled()).toBe(true);
    });

    it("should enable save button when display form is dirty", (): void => {
        setDialogFormsState(component, false, false, false, true);

        component.currentTabIndex.set(1);
        expect(component.isSaveButtonEnabled()).toBe(true);
    });

    it("should save display settings when form is dirty", async (): Promise<void> => {
        markFieldDirty(component.settingsForm.display.forceCurve.showPeakForceInTitle, false);

        component.currentTabIndex.set(1);

        await component.saveSettings();

        expect(mockConfigManagerService.setGroup).toHaveBeenCalledWith(
            "display",
            expect.objectContaining({
                forceCurve: expect.objectContaining({
                    showPeakForceInTitle: false,
                }),
            }),
        );
    });

    it("should not prompt for confirmation when switching tabs with clean forms", (): void => {
        setDialogFormsState(component, false, false);

        component.currentTabIndex.set(0);
        component.onTabChange(2);

        expect(component.currentTabIndex()).toBe(2);
        expect(mockSnackBar.openFromComponent).not.toHaveBeenCalled();
    });

    it("should maintain form validity state across tab switches", (): void => {
        setDialogFormsState(component, true, true);
        const flywheelInertia = component.settingsForm.rowing.machineSettings.flywheelInertia;
        flywheelInertia().value.set(200);

        component.currentTabIndex.set(0);
        expect(component.isSaveButtonEnabled()).toBe(true);

        component.onTabChange(2);
        expect(component.isSaveButtonEnabled()).toBe(false);

        flywheelInertia().value.set(0.06);
        expect(component.isSaveButtonEnabled()).toBe(true);
    });

    it("should handle rapid tab switching correctly", (): void => {
        setDialogFormsState(component, false, false);

        component.onTabChange(1);
        component.onTabChange(2);
        component.onTabChange(0);
        component.onTabChange(1);

        expect(component.currentTabIndex()).toBe(1);
    });

    it("should enable save on rowing tab when profile is loaded even with clean forms", (): void => {
        setDialogFormsState(component, false, false, true, false);

        component.currentTabIndex.set(2);
        expect(component.isSaveButtonEnabled()).toBe(true);
    });

    it("should disable save on general tab when profile is loaded but forms are clean", (): void => {
        setDialogFormsState(component, false, false, true, false);

        component.currentTabIndex.set(0);
        expect(component.isSaveButtonEnabled()).toBe(false);
    });

    it("should handle all three forms becoming dirty simultaneously", (): void => {
        setDialogFormsState(component, true, true, false, true);

        component.currentTabIndex.set(0);
        expect(component.isSaveButtonEnabled()).toBe(true);

        component.currentTabIndex.set(1);
        expect(component.isSaveButtonEnabled()).toBe(true);

        component.currentTabIndex.set(2);
        expect(component.isSaveButtonEnabled()).toBe(true);
    });
});
