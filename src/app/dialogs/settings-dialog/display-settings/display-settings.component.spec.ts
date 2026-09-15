import { HarnessLoader } from "@angular/cdk/testing";
import { TestbedHarnessEnvironment } from "@angular/cdk/testing/testbed";
import { ComponentFixture, TestBed } from "@angular/core/testing";
import { MatButtonToggleGroupHarness, MatButtonToggleHarness } from "@angular/material/button-toggle/testing";
import { MatCheckboxHarness } from "@angular/material/checkbox/testing";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { IDashboardLayoutConfig } from "../../../../common/common.interfaces";
import { ConfigManagerService } from "../../../../common/services/config-manager.service";
import {
    DEFAULT_LANDSCAPE_LAYOUT,
    DEFAULT_PORTRAIT_LAYOUT,
    LANDSCAPE_GRID_COLUMNS,
    LANDSCAPE_GRID_ROWS,
    PORTRAIT_GRID_COLUMNS,
    PORTRAIT_GRID_ROWS,
} from "../../../dashboard/dashboard-tile-definitions";
import { createMockConfig } from "../settings-dialog.test.helpers";

import { DisplaySettingsComponent } from "./display-settings.component";

describe("DisplaySettingsComponent", (): void => {
    let component: DisplaySettingsComponent;
    let fixture: ComponentFixture<DisplaySettingsComponent>;
    let loader: HarnessLoader;
    let mockConfigManager: Pick<ConfigManagerService, "getConfig">;

    const getToggleGroupByLabel = async (label: string): Promise<MatButtonToggleGroupHarness> => {
        const groups = await loader.getAllHarnesses(MatButtonToggleGroupHarness);

        for (const group of groups) {
            const toggles = await group.getToggles();
            const labels = await Promise.all(
                toggles.map((toggle: MatButtonToggleHarness): Promise<string> => toggle.getText()),
            );
            if (labels.includes(label)) {
                return group;
            }
        }

        throw new Error(`no toggle group contains a "${label}" toggle`);
    };

    beforeEach(async (): Promise<void> => {
        mockConfigManager = {
            getConfig: vi.fn().mockReturnValue(createMockConfig()),
        };

        await TestBed.configureTestingModule({
            imports: [DisplaySettingsComponent],
            providers: [{ provide: ConfigManagerService, useValue: mockConfigManager }],
        }).compileComponents();

        fixture = TestBed.createComponent(DisplaySettingsComponent);
        component = fixture.componentInstance;
        loader = TestbedHarnessEnvironment.loader(fixture);
    });

    afterEach((): void => {
        vi.restoreAllMocks();
    });

    describe("as part of component creation", (): void => {
        it("should create the component", (): void => {
            expect(component).toBeTruthy();
        });
    });

    describe("as part of form initialization", (): void => {
        it("should initialize showPeakForceInTitle from config", (): void => {
            expect(component.settingsForm.showPeakForceInTitle().value()).toBe(true);
            expect(mockConfigManager.getConfig).toHaveBeenCalled();
        });

        it("should initialize unitSystem from config", (): void => {
            expect(component.settingsForm.unitSystem().value()).toBe("metric");
            expect(mockConfigManager.getConfig).toHaveBeenCalled();
        });

        it("should initialize clockFormat to auto by default", (): void => {
            expect(component.settingsForm.clockFormat().value()).toBe("auto");
        });

        it.each(["24h", "12h"] as const)(
            "should initialize clockFormat to the saved %s preference",
            (clockFormat: "24h" | "12h"): void => {
                vi.mocked(mockConfigManager.getConfig).mockReturnValue(
                    createMockConfig({
                        display: {
                            general: { clockFormat },
                        },
                    }),
                );

                const localFixture = TestBed.createComponent(DisplaySettingsComponent);

                expect(localFixture.componentInstance.settingsForm.clockFormat().value()).toBe(clockFormat);
            },
        );

        it("should initialize showGridLines from config", (): void => {
            expect(component.settingsForm.showGridLines().value()).toBe(true);
            expect(mockConfigManager.getConfig).toHaveBeenCalled();
        });

        it("should initialize showAxisLabels from config", (): void => {
            expect(component.settingsForm.showAxisLabels().value()).toBe(true);
            expect(mockConfigManager.getConfig).toHaveBeenCalled();
        });

        it("should initialize showPeakForceInTitle unchecked when config is false", (): void => {
            vi.mocked(mockConfigManager.getConfig).mockReturnValue(
                createMockConfig({
                    display: {
                        forceCurve: {
                            showPeakForceInTitle: false,
                        },
                    },
                }),
            );

            const localFixture = TestBed.createComponent(DisplaySettingsComponent);
            const localComponent = localFixture.componentInstance;

            expect(localComponent.settingsForm.showPeakForceInTitle().value()).toBe(false);
        });

        it("should initialize unitSystem to imperial when config is imperial", (): void => {
            vi.mocked(mockConfigManager.getConfig).mockReturnValue(
                createMockConfig({
                    display: {
                        general: {
                            unitSystem: "imperial",
                        },
                    },
                }),
            );

            const localFixture = TestBed.createComponent(DisplaySettingsComponent);
            const localComponent = localFixture.componentInstance;

            expect(localComponent.settingsForm.unitSystem().value()).toBe("imperial");
        });
    });

    describe("as part of template rendering", (): void => {
        it("should render the checkbox", async (): Promise<void> => {
            const checkbox = await loader.getHarness(MatCheckboxHarness);

            expect(checkbox).toBeTruthy();
        });

        it("should render the unit system toggle group", async (): Promise<void> => {
            const toggleGroup = await getToggleGroupByLabel("Metric");

            expect(await toggleGroup.getToggles()).toHaveLength(2);
        });

        it("should render three clock format options with Auto selected by default", async (): Promise<void> => {
            const toggleGroup = await getToggleGroupByLabel("24-hour");
            const toggles = await toggleGroup.getToggles();

            expect(toggles).toHaveLength(3);
            expect(await toggles[0].getText()).toBe("Auto");
            expect(await toggles[0].isChecked()).toBe(true);
            expect(await toggles[1].getText()).toBe("24-hour");
            expect(await toggles[2].getText()).toBe("12-hour");
        });

        it("should update the clock format control when each option is selected", async (): Promise<void> => {
            const toggleGroup = await getToggleGroupByLabel("24-hour");
            const toggles = await toggleGroup.getToggles();

            await toggles[1].check();
            expect(component.settingsForm.clockFormat().value()).toBe("24h");

            await toggles[2].check();
            expect(component.settingsForm.clockFormat().value()).toBe("12h");

            await toggles[0].check();
            expect(component.settingsForm.clockFormat().value()).toBe("auto");
        });

        it("should render the tile layout editor section", (): void => {
            fixture.detectChanges();

            const layoutEditor = fixture.nativeElement.querySelector("app-tile-layout-editor");

            expect(layoutEditor).toBeTruthy();
        });

        it("should render the Dashboard Layout heading", (): void => {
            const headings = fixture.nativeElement.querySelectorAll("h4");
            const layoutHeading = Array.from(headings).find(
                (h: unknown): boolean => (h as HTMLElement).textContent?.trim() === "Dashboard Layout",
            );

            expect(layoutHeading).toBeTruthy();
        });
    });

    describe("form validation and state", (): void => {
        it("should mark the form as dirty when checkbox is toggled", async (): Promise<void> => {
            const checkbox = await loader.getHarness(MatCheckboxHarness);

            expect(component.settingsForm().dirty()).toBe(false);

            await checkbox.toggle();

            expect(component.settingsForm().dirty()).toBe(true);
        });

        it("should mark the form as dirty when unit system is changed", async (): Promise<void> => {
            const toggleGroup = await getToggleGroupByLabel("Metric");

            expect(component.settingsForm().dirty()).toBe(false);

            const toggles = await toggleGroup.getToggles();
            await toggles[1].check();
            fixture.detectChanges();

            expect(component.settingsForm().dirty()).toBe(true);
        });

        it("should mark the form as dirty when clock format is changed", async (): Promise<void> => {
            const toggleGroup = await getToggleGroupByLabel("24-hour");

            expect(component.settingsForm().dirty()).toBe(false);

            const toggles = await toggleGroup.getToggles();
            await toggles[1].check();

            expect(component.settingsForm().dirty()).toBe(true);
        });

        it("should mark the form as dirty when averaging mode is changed", async (): Promise<void> => {
            const toggleGroup = await getToggleGroupByLabel("Performance");

            expect(component.settingsForm().dirty()).toBe(false);

            const toggles = await toggleGroup.getToggles();
            await toggles[1].check();
            fixture.detectChanges();

            expect(component.settingsForm().dirty()).toBe(true);
        });

        it("should become saveable once a control is edited", async (): Promise<void> => {
            const checkbox = await loader.getHarness(MatCheckboxHarness);

            expect(component.isSaveable()).toBe(false);

            await checkbox.toggle();

            expect(component.isSaveable()).toBe(true);
        });

        it("should be saveable when only the layout changed", (): void => {
            expect(component.isSaveable()).toBe(false);

            component.onClearLayout();

            expect(component.settingsForm().dirty()).toBe(false);
            expect(component.isSaveable()).toBe(true);
        });
    });

    describe("averaging configuration", (): void => {
        it("should initialize averagingMode from config", (): void => {
            expect(component.settingsForm.averagingMode().value()).toBe("off");
        });

        it("should initialize averagingWindowSize from config", (): void => {
            expect(component.settingsForm.averagingWindowSize().value()).toBe(3);
        });

        it("should disable the window size field when averagingMode is off", (): void => {
            expect(component.settingsForm.averagingWindowSize().disabled()).toBe(true);
        });

        it("should render the slider as disabled when averagingMode is off", async (): Promise<void> => {
            fixture.detectChanges();
            await fixture.whenStable();

            const slider: HTMLElement = fixture.nativeElement.querySelector("mat-slider");

            expect(slider.classList.contains("mdc-slider--disabled")).toBe(true);
        });

        it("should render the slider as enabled once averagingMode is set", async (): Promise<void> => {
            component.settingsForm.averagingMode().value.set("performance");
            fixture.detectChanges();
            await fixture.whenStable();

            const slider: HTMLElement = fixture.nativeElement.querySelector("mat-slider");

            expect(slider.classList.contains("mdc-slider--disabled")).toBe(false);
        });

        it("should enable the window size field when averagingMode is set to performance", (): void => {
            component.settingsForm.averagingMode().value.set("performance");

            expect(component.settingsForm.averagingWindowSize().disabled()).toBe(false);
        });

        it("should enable the window size field when averagingMode is set to all", (): void => {
            component.settingsForm.averagingMode().value.set("all");

            expect(component.settingsForm.averagingWindowSize().disabled()).toBe(false);
        });

        it("should return the correct averaging config via getAveragingConfig", (): void => {
            component.settingsForm.averagingMode().value.set("performance");
            component.settingsForm.averagingWindowSize().value.set(5);

            expect(component.getAveragingConfig()).toEqual({ mode: "performance", windowSize: 5 });
        });

        it("should initialize with custom averaging config from config", (): void => {
            vi.mocked(mockConfigManager.getConfig).mockReturnValue(
                createMockConfig({
                    display: {
                        averaging: {
                            mode: "all",
                            windowSize: 4,
                        },
                    },
                }),
            );

            const localFixture = TestBed.createComponent(DisplaySettingsComponent);
            const localComponent = localFixture.componentInstance;

            expect(localComponent.settingsForm.averagingMode().value()).toBe("all");
            expect(localComponent.settingsForm.averagingWindowSize().value()).toBe(4);
        });
    });

    describe("layout management", (): void => {
        it("should initialize landscape layout from config", (): void => {
            expect(component.landscapeLayout()).toEqual(DEFAULT_LANDSCAPE_LAYOUT);
        });

        it("should initialize portrait layout from config", (): void => {
            expect(component.portraitLayout()).toEqual(DEFAULT_PORTRAIT_LAYOUT);
        });

        it("should initialize orientationLock from config", (): void => {
            expect(component.orientationLock()).toBe("auto");
        });

        it("should initialize isLayoutDirty as false", (): void => {
            expect(component.isLayoutDirty()).toBe(false);
        });

        it("should return the current layout config via getLayoutConfig", (): void => {
            expect(component.getLayoutConfig()).toEqual({
                landscape: DEFAULT_LANDSCAPE_LAYOUT,
                portrait: DEFAULT_PORTRAIT_LAYOUT,
                orientationLock: "auto",
            });
        });

        it("should update landscape layout on onLayoutChange when editing landscape", (): void => {
            const newLayout: IDashboardLayoutConfig = {
                tiles: [
                    {
                        id: "distance",
                        position: { rowStart: 1, columnStart: 1, rowSpan: 1, columnSpan: 2 },
                    },
                ],
            };

            component.onLayoutChange(newLayout);

            expect(component.landscapeLayout()).toEqual(newLayout);
            expect(component.getLayoutConfig().landscape).toEqual(newLayout);
        });

        it("should update portrait layout on onLayoutChange when editing portrait", (): void => {
            component.onEditOrientationChange("portrait");

            const newLayout: IDashboardLayoutConfig = { tiles: [] };
            component.onLayoutChange(newLayout);

            expect(component.portraitLayout()).toEqual(newLayout);
            expect(component.getLayoutConfig().portrait).toEqual(newLayout);
        });

        it("should not affect portrait layout when changing landscape layout", (): void => {
            const newLayout: IDashboardLayoutConfig = {
                tiles: [
                    {
                        id: "distance",
                        position: { rowStart: 1, columnStart: 1, rowSpan: 1, columnSpan: 2 },
                    },
                ],
            };

            component.onLayoutChange(newLayout);

            expect(component.portraitLayout()).toEqual(DEFAULT_PORTRAIT_LAYOUT);
        });

        it("should mark layout as dirty on onLayoutChange", (): void => {
            const newLayout: IDashboardLayoutConfig = { tiles: [] };

            component.onLayoutChange(newLayout);

            expect(component.isLayoutDirty()).toBe(true);
        });

        it("should become saveable on onLayoutChange", (): void => {
            const newLayout: IDashboardLayoutConfig = { tiles: [] };

            component.onLayoutChange(newLayout);

            expect(component.isSaveable()).toBe(true);
        });

        it("should mark layout as dirty on onOrientationLockChange", (): void => {
            component.onOrientationLockChange("portrait");

            expect(component.orientationLock()).toBe("portrait");
            expect(component.isLayoutDirty()).toBe(true);
        });

        it("should sync editorTabSelection when onOrientationLockChange is called with a non-auto value", (): void => {
            component.onOrientationLockChange("portrait");

            expect(component.editorOrientationSelection()).toBe("portrait");
        });

        it("should not change editorTabSelection when onOrientationLockChange is called with auto", (): void => {
            component.onEditOrientationChange("portrait");
            component.onOrientationLockChange("auto");

            expect(component.editorOrientationSelection()).toBe("portrait");
        });

        it("should become saveable on onOrientationLockChange", (): void => {
            component.onOrientationLockChange("landscape");

            expect(component.isSaveable()).toBe(true);
        });

        it("should default editorTabSelection to landscape", (): void => {
            expect(component.editorOrientationSelection()).toBe("landscape");
        });

        it("should switch editorTabSelection via onEditOrientationChange", (): void => {
            component.onEditOrientationChange("portrait");

            expect(component.editorOrientationSelection()).toBe("portrait");
        });

        it("should switch editorTabSelection back to landscape via onEditOrientationChange", (): void => {
            component.onEditOrientationChange("portrait");
            component.onEditOrientationChange("landscape");

            expect(component.editorOrientationSelection()).toBe("landscape");
        });

        describe("isEditorPortraitMode", (): void => {
            it("should return false by default (auto lock + landscape editorOrientationSelection)", (): void => {
                expect(component.isEditorPortraitMode()).toBe(false);
            });

            it("should return true when orientationLock is portrait regardless of editorOrientationSelection", (): void => {
                component.onOrientationLockChange("portrait");

                expect(component.isEditorPortraitMode()).toBe(true);
            });

            it("should return false when orientationLock is landscape regardless of editorOrientationSelection", (): void => {
                component.onEditOrientationChange("portrait");
                component.onOrientationLockChange("landscape");

                expect(component.isEditorPortraitMode()).toBe(false);
            });

            it("should return true when auto lock and editorOrientationSelection is portrait", (): void => {
                component.onEditOrientationChange("portrait");

                expect(component.isEditorPortraitMode()).toBe(true);
            });
        });

        describe("currentEditorLayout computed signal", (): void => {
            it("should return landscapeLayout in tileLayout when isEditorPortraitMode is false", (): void => {
                expect(component.currentEditorLayout().tileLayout).toBe(component.landscapeLayout());
            });

            it("should return portraitLayout in tileLayout when isEditorPortraitMode is true", (): void => {
                component.onEditOrientationChange("portrait");

                expect(component.currentEditorLayout().tileLayout).toBe(component.portraitLayout());
            });

            it("should return landscape grid dimensions when orientation is landscape", (): void => {
                expect(component.currentEditorLayout()).toEqual({
                    tileLayout: component.landscapeLayout(),
                    rows: LANDSCAPE_GRID_ROWS,
                    columns: LANDSCAPE_GRID_COLUMNS,
                });
            });

            it("should return portrait grid dimensions when orientation is portrait", (): void => {
                component.onEditOrientationChange("portrait");

                expect(component.currentEditorLayout()).toEqual({
                    tileLayout: component.portraitLayout(),
                    rows: PORTRAIT_GRID_ROWS,
                    columns: PORTRAIT_GRID_COLUMNS,
                });
            });
        });

        describe("onResetLayout method", (): void => {
            it("should reset landscape layout to initial config", (): void => {
                const changed: IDashboardLayoutConfig = { tiles: [] };
                component.onLayoutChange(changed);
                expect(component.landscapeLayout()).toEqual(changed);

                component.onResetLayout();

                expect(component.landscapeLayout()).toEqual(DEFAULT_LANDSCAPE_LAYOUT);
            });

            it("should reset portrait layout to initial config when in portrait mode", (): void => {
                component.onOrientationLockChange("portrait");

                const changed: IDashboardLayoutConfig = { tiles: [] };
                component.onLayoutChange(changed);
                expect(component.portraitLayout()).toEqual(changed);

                component.onResetLayout();

                expect(component.portraitLayout()).toEqual(DEFAULT_PORTRAIT_LAYOUT);
            });

            it("should return a new reference when resetting (not the original object)", (): void => {
                const originalRef = component.landscapeLayout();

                component.onLayoutChange({ tiles: [] });
                component.onResetLayout();

                expect(component.landscapeLayout()).not.toBe(originalRef);
                expect(component.landscapeLayout()).toEqual(DEFAULT_LANDSCAPE_LAYOUT);
            });

            it("should mark layout as dirty after reset", (): void => {
                component.onResetLayout();

                expect(component.isLayoutDirty()).toBe(true);
            });

            it("should become saveable after reset", (): void => {
                component.onResetLayout();

                expect(component.isSaveable()).toBe(true);
            });
        });

        describe("onClearLayout method", (): void => {
            it("should clear the landscape layout to empty tiles", (): void => {
                component.onClearLayout();

                expect(component.landscapeLayout()).toEqual({ tiles: [] });
            });

            it("should clear the portrait layout when in portrait mode", (): void => {
                component.onOrientationLockChange("portrait");

                component.onClearLayout();

                expect(component.portraitLayout()).toEqual({ tiles: [] });
            });

            it("should not affect the other orientation layout when clearing landscape", (): void => {
                component.onClearLayout();

                expect(component.portraitLayout()).toEqual(DEFAULT_PORTRAIT_LAYOUT);
            });

            it("should mark layout as dirty after clear", (): void => {
                component.onClearLayout();

                expect(component.isLayoutDirty()).toBe(true);
            });

            it("should become saveable after clear", (): void => {
                component.onClearLayout();

                expect(component.isSaveable()).toBe(true);
            });
        });
    });
});
