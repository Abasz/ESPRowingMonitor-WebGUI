import { HarnessLoader } from "@angular/cdk/testing";
import { TestbedHarnessEnvironment } from "@angular/cdk/testing/testbed";
import { signal } from "@angular/core";
import { ComponentFixture, TestBed } from "@angular/core/testing";
import { disabled, FieldState, form, readonly, SchemaPathTree } from "@angular/forms/signals";
import { MatButtonToggleGroupHarness, MatButtonToggleHarness } from "@angular/material/button-toggle/testing";
import { MatCheckboxHarness } from "@angular/material/checkbox/testing";
import { By } from "@angular/platform-browser";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { Config, IDisplayConfig } from "../../../../common/common.interfaces";
import {
    DEFAULT_LANDSCAPE_LAYOUT,
    DEFAULT_PORTRAIT_LAYOUT,
    LANDSCAPE_GRID_COLUMNS,
    LANDSCAPE_GRID_ROWS,
    PORTRAIT_GRID_COLUMNS,
    PORTRAIT_GRID_ROWS,
} from "../../../dashboard/dashboard-layouts";
import { createMockConfig } from "../settings-dialog.test.helpers";
import { TileLayoutEditorComponent } from "../tile-layout-editor/tile-layout-editor.component";

import {
    createDisplaySettingsModel,
    DisplaySettingsComponent,
    DisplaySettingsFields,
    displaySettingsSchema,
} from "./display-settings.component";

describe("DisplaySettingsComponent", (): void => {
    let component: DisplaySettingsComponent;
    let fixture: ComponentFixture<DisplaySettingsComponent>;
    let loader: HarnessLoader;
    let fields: DisplaySettingsFields;

    const createFields = (config: Config = createMockConfig()): DisplaySettingsFields =>
        TestBed.runInInjectionContext((): DisplaySettingsFields =>
            form(signal(createDisplaySettingsModel(config.display)), displaySettingsSchema),
        );

    const createFieldsWithLayoutRule = (
        rule: (schemaPath: SchemaPathTree<IDisplayConfig>) => void,
    ): DisplaySettingsFields =>
        TestBed.runInInjectionContext((): DisplaySettingsFields =>
            form(
                signal(createDisplaySettingsModel(createMockConfig().display)),
                (schemaPath: SchemaPathTree<IDisplayConfig>): void => {
                    displaySettingsSchema(schemaPath);
                    rule(schemaPath);
                },
            ),
        );

    const createComponent = (displayFields: DisplaySettingsFields): DisplaySettingsComponent => {
        fixture = TestBed.createComponent(DisplaySettingsComponent);
        fixture.componentRef.setInput("fields", displayFields);
        fixture.detectChanges();
        loader = TestbedHarnessEnvironment.loader(fixture);

        return fixture.componentInstance;
    };

    // signal forms tags each array item object with an internal identity symbol, which toEqual reports as a difference against the plain layout constants
    const layoutValue = <TValue>(field: () => FieldState<TValue>): TValue => structuredClone(field().value());

    const layoutEditor = (): TileLayoutEditorComponent =>
        fixture.debugElement.query(By.directive(TileLayoutEditorComponent)).componentInstance;

    const switchEditorOrientation = async (orientation: "landscape" | "portrait"): Promise<void> => {
        component.onEditOrientationChange(orientation);
        fixture.detectChanges();
        await fixture.whenStable();
    };

    const clickLayoutAction = async (label: string): Promise<void> => {
        const buttons: Array<HTMLButtonElement> = Array.from(
            fixture.nativeElement.querySelectorAll(".layout-actions button"),
        );
        const button = buttons.find((candidate: HTMLButtonElement): boolean =>
            (candidate.textContent ?? "").includes(label),
        );

        if (button === undefined) {
            throw new Error(`no "${label}" layout action button`);
        }

        button.click();
        fixture.detectChanges();
        await fixture.whenStable();
    };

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

    const checkToggle = async (groupLabel: string, toggleLabel: string): Promise<void> => {
        const group = await getToggleGroupByLabel(groupLabel);
        const toggles = await group.getToggles();
        const labels = await Promise.all(
            toggles.map((toggle: MatButtonToggleHarness): Promise<string> => toggle.getText()),
        );

        await toggles[labels.indexOf(toggleLabel)].check();
        fixture.detectChanges();
    };

    beforeEach(async (): Promise<void> => {
        await TestBed.configureTestingModule({
            imports: [DisplaySettingsComponent],
        }).compileComponents();

        fields = createFields();
        component = createComponent(fields);
    });

    afterEach((): void => {
        vi.restoreAllMocks();
    });

    describe("as part of component creation", (): void => {
        it("should create the component", (): void => {
            expect(component).toBeTruthy();
        });

        it("should block native form submission", (): void => {
            const formElement: HTMLFormElement = fixture.nativeElement.querySelector("form");
            const submitEvent = new Event("submit", { bubbles: true, cancelable: true });

            formElement.dispatchEvent(submitEvent);

            expect(submitEvent.defaultPrevented).toBe(true);
        });
    });

    describe("createDisplaySettingsModel", (): void => {
        it("should take the force curve settings from the config", (): void => {
            expect(fields.forceCurve.showPeakForceInTitle().value()).toBe(true);
            expect(fields.forceCurve.showGridLines().value()).toBe(true);
            expect(fields.forceCurve.showAxisLabels().value()).toBe(true);
        });

        it("should take the unit system from the config", (): void => {
            expect(fields.general.unitSystem().value()).toBe("metric");
        });

        it("should take the clock format from the config", (): void => {
            expect(fields.general.clockFormat().value()).toBe("auto");
        });

        it("should take the averaging settings from the config", (): void => {
            expect(fields.averaging.mode().value()).toBe("off");
            expect(fields.averaging.windowSize().value()).toBe(3);
        });

        it("should take the layout settings from the config", (): void => {
            expect(layoutValue(fields.layout)).toEqual({
                landscape: DEFAULT_LANDSCAPE_LAYOUT,
                portrait: DEFAULT_PORTRAIT_LAYOUT,
                orientationLock: "auto",
            });
        });

        it("should reflect a non-default config", (): void => {
            const customFields = createFields(
                createMockConfig({
                    display: {
                        forceCurve: { showPeakForceInTitle: false },
                        general: { unitSystem: "imperial", clockFormat: "24h" },
                        averaging: { mode: "all", windowSize: 4 },
                    },
                }),
            );

            expect(customFields.forceCurve.showPeakForceInTitle().value()).toBe(false);
            expect(customFields.general.unitSystem().value()).toBe("imperial");
            expect(customFields.general.clockFormat().value()).toBe("24h");
            expect(customFields.averaging.mode().value()).toBe("all");
            expect(customFields.averaging.windowSize().value()).toBe(4);
        });

        it("should not share layout references with the config it was built from", (): void => {
            const config = createMockConfig();

            const model = createDisplaySettingsModel(config.display);

            expect(model.layout.landscape).not.toBe(config.display.layout.landscape);
            expect(model.layout.landscape).toEqual(config.display.layout.landscape);
        });
    });

    describe("as part of template rendering", (): void => {
        it("should label each setting control with its visible label", async (): Promise<void> => {
            await fixture.whenStable();
            const host: HTMLElement = fixture.nativeElement;
            const controls: Array<Element> = Array.from(
                host.querySelectorAll(".general-container [aria-labelledby]"),
            );

            const labelTexts = controls.map((control: Element): string | undefined =>
                host.querySelector(`#${control.getAttribute("aria-labelledby")}`)?.textContent?.trim(),
            );

            expect(labelTexts).toEqual(["Units:", "Clock format:", "Orientation:", "Mode:", "Window size:"]);
        });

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
            expect(fields.general.clockFormat().value()).toBe("24h");

            await toggles[2].check();
            expect(fields.general.clockFormat().value()).toBe("12h");

            await toggles[0].check();
            expect(fields.general.clockFormat().value()).toBe("auto");
        });

        it("should render the tile layout editor section", (): void => {
            const layoutEditor = fixture.nativeElement.querySelector("app-tile-layout-editor");

            expect(layoutEditor).toBeTruthy();
        });

        it("should render the Dashboard Layout heading", (): void => {
            const headings = fixture.nativeElement.querySelectorAll("h4");
            const layoutHeading = Array.from(headings).find(
                (heading: unknown): boolean =>
                    (heading as HTMLElement).textContent?.trim() === "Dashboard Layout",
            );

            expect(layoutHeading).toBeTruthy();
        });
    });

    describe("form state", (): void => {
        it("should mark the form as dirty when checkbox is toggled", async (): Promise<void> => {
            const checkbox = await loader.getHarness(MatCheckboxHarness);

            expect(fields().dirty()).toBe(false);

            await checkbox.toggle();

            expect(fields().dirty()).toBe(true);
        });

        it("should mark the form as dirty when unit system is changed", async (): Promise<void> => {
            expect(fields().dirty()).toBe(false);

            await checkToggle("Metric", "Imperial");

            expect(fields.general.unitSystem().value()).toBe("imperial");
            expect(fields().dirty()).toBe(true);
        });

        it("should mark the form as dirty when clock format is changed", async (): Promise<void> => {
            expect(fields().dirty()).toBe(false);

            await checkToggle("24-hour", "24-hour");

            expect(fields.general.clockFormat().value()).toBe("24h");
            expect(fields().dirty()).toBe(true);
        });

        it("should mark the form as dirty when averaging mode is changed", async (): Promise<void> => {
            expect(fields().dirty()).toBe(false);

            await checkToggle("Performance", "Performance");

            expect(fields.averaging.mode().value()).toBe("performance");
            expect(fields().dirty()).toBe(true);
        });
    });

    describe("averaging configuration", (): void => {
        it("should disable the window size field when averagingMode is off", (): void => {
            expect(fields.averaging.windowSize().disabled()).toBe(true);
        });

        it("should render the slider as disabled when averagingMode is off", async (): Promise<void> => {
            await fixture.whenStable();

            const slider: HTMLElement = fixture.nativeElement.querySelector("mat-slider");

            expect(slider.classList.contains("mdc-slider--disabled")).toBe(true);
        });

        it("should render the slider as enabled once averagingMode is set", async (): Promise<void> => {
            fields.averaging.mode().value.set("performance");
            fixture.detectChanges();
            await fixture.whenStable();

            const slider: HTMLElement = fixture.nativeElement.querySelector("mat-slider");

            expect(slider.classList.contains("mdc-slider--disabled")).toBe(false);
        });

        it("should enable the window size field when averagingMode is set to performance", (): void => {
            fields.averaging.mode().value.set("performance");

            expect(fields.averaging.windowSize().disabled()).toBe(false);
        });

        it("should enable the window size field when averagingMode is set to all", (): void => {
            fields.averaging.mode().value.set("all");

            expect(fields.averaging.windowSize().disabled()).toBe(false);
        });
    });

    describe("layout management", (): void => {
        it("should expose the orientation lock from the field tree", (): void => {
            expect(component.orientationLock()).toBe("auto");
        });

        it("should bind the tile editor to the landscape field", (): void => {
            expect(layoutEditor().value()).toEqual(fields.layout.landscape().value());
        });

        it("should rebind the tile editor to the portrait field in portrait mode", async (): Promise<void> => {
            component.onEditOrientationChange("portrait");
            fixture.detectChanges();
            await fixture.whenStable();

            expect(layoutEditor().value()).toEqual(fields.layout.portrait().value());
        });

        it("should dirty the bound field when the tile editor writes its value", async (): Promise<void> => {
            expect(fields().dirty()).toBe(false);

            layoutEditor().setLayout({ tiles: [] });
            fixture.detectChanges();
            await fixture.whenStable();

            expect(layoutValue(fields.layout.landscape)).toEqual({ tiles: [] });
            expect(fields.layout.landscape().dirty()).toBe(true);
            expect(fields().dirty()).toBe(true);
        });

        it("should disable the tile editor when a rule disables the layout field", async (): Promise<void> => {
            const disabledFields = createFieldsWithLayoutRule(
                (schemaPath: SchemaPathTree<IDisplayConfig>): void => {
                    disabled(schemaPath.layout, { when: (): boolean => true });
                },
            );

            component = createComponent(disabledFields);
            await fixture.whenStable();

            expect(layoutEditor().disabled()).toBe(true);
            expect(layoutEditor().isEditingBlocked()).toBe(true);
        });

        it("should make the tile editor readonly when a rule marks the layout field readonly", async (): Promise<void> => {
            const readonlyFields = createFieldsWithLayoutRule(
                (schemaPath: SchemaPathTree<IDisplayConfig>): void => {
                    readonly(schemaPath.layout, { when: (): boolean => true });
                },
            );

            component = createComponent(readonlyFields);
            await fixture.whenStable();

            expect(layoutEditor().readonly()).toBe(true);
            expect(layoutEditor().isEditingBlocked()).toBe(true);
        });

        it("should refuse layout edits while the layout field is disabled", async (): Promise<void> => {
            const disabledFields = createFieldsWithLayoutRule(
                (schemaPath: SchemaPathTree<IDisplayConfig>): void => {
                    disabled(schemaPath.layout, { when: (): boolean => true });
                },
            );

            component = createComponent(disabledFields);
            await fixture.whenStable();

            layoutEditor().setLayout({ tiles: [] });

            expect(layoutValue(disabledFields.layout.landscape)).toEqual(DEFAULT_LANDSCAPE_LAYOUT);
        });

        it("should not dirty either orientation when only the preview is switched", async (): Promise<void> => {
            await switchEditorOrientation("portrait");
            await switchEditorOrientation("landscape");

            expect(fields.layout.landscape().dirty()).toBe(false);
            expect(fields.layout.portrait().dirty()).toBe(false);
            expect(fields().dirty()).toBe(false);
        });

        it("should dirty only the portrait field when editing after a switch to portrait", async (): Promise<void> => {
            await switchEditorOrientation("portrait");

            layoutEditor().setLayout({ tiles: [] });

            expect(fields.layout.portrait().dirty()).toBe(true);
            expect(fields.layout.landscape().dirty()).toBe(false);
            expect(layoutValue(fields.layout.landscape)).toEqual(DEFAULT_LANDSCAPE_LAYOUT);
        });

        it("should keep a landscape edit across a round trip through portrait", async (): Promise<void> => {
            layoutEditor().setLayout({ tiles: [] });

            await switchEditorOrientation("portrait");
            await switchEditorOrientation("landscape");

            expect(layoutValue(fields.layout.landscape)).toEqual({ tiles: [] });
            expect(layoutEditor().value().tiles).toHaveLength(0);
            expect(fields.layout.portrait().dirty()).toBe(false);
        });

        it("should leave the other orientation alone when the editor writes", (): void => {
            layoutEditor().setLayout({ tiles: [] });

            expect(layoutValue(fields.layout.portrait)).toEqual(DEFAULT_PORTRAIT_LAYOUT);
        });

        it("should mark the whole form as dirty when the orientation lock is changed", async (): Promise<void> => {
            expect(fields().dirty()).toBe(false);

            await checkToggle("Landscape", "Portrait");

            expect(fields.layout.orientationLock().value()).toBe("portrait");
            expect(component.editorOrientationSelection()).toBe("portrait");
            expect(fields().dirty()).toBe(true);
        });

        it("should sync editorOrientationSelection when the orientation lock is set to a fixed orientation", (): void => {
            component.onOrientationLockChange("portrait");

            expect(component.editorOrientationSelection()).toBe("portrait");
        });

        it("should not change editorOrientationSelection when the orientation lock is set to auto", (): void => {
            component.onEditOrientationChange("portrait");
            component.onOrientationLockChange("auto");

            expect(component.editorOrientationSelection()).toBe("portrait");
        });

        it("should default editorOrientationSelection to landscape", (): void => {
            expect(component.editorOrientationSelection()).toBe("landscape");
        });

        it("should switch editorOrientationSelection via onEditOrientationChange", (): void => {
            component.onEditOrientationChange("portrait");

            expect(component.editorOrientationSelection()).toBe("portrait");
        });

        it("should switch editorOrientationSelection back to landscape via onEditOrientationChange", (): void => {
            component.onEditOrientationChange("portrait");
            component.onEditOrientationChange("landscape");

            expect(component.editorOrientationSelection()).toBe("landscape");
        });

        describe("isEditorPortraitMode", (): void => {
            it("should return false by default (auto lock + landscape editorOrientationSelection)", (): void => {
                expect(component.isEditorPortraitMode()).toBe(false);
            });

            it("should return true when orientationLock is portrait regardless of editorOrientationSelection", (): void => {
                fields.layout.orientationLock().value.set("portrait");

                expect(component.isEditorPortraitMode()).toBe(true);
            });

            it("should return false when orientationLock is landscape regardless of editorOrientationSelection", (): void => {
                component.onEditOrientationChange("portrait");
                fields.layout.orientationLock().value.set("landscape");

                expect(component.isEditorPortraitMode()).toBe(false);
            });

            it("should return true when auto lock and editorOrientationSelection is portrait", (): void => {
                component.onEditOrientationChange("portrait");

                expect(component.isEditorPortraitMode()).toBe(true);
            });
        });

        describe("editor grid dimensions", (): void => {
            it("should return landscape grid dimensions when isEditorPortraitMode is false", (): void => {
                expect(component.editorGridRows()).toBe(LANDSCAPE_GRID_ROWS);
                expect(component.editorGridColumns()).toBe(LANDSCAPE_GRID_COLUMNS);
            });

            it("should return portrait grid dimensions when isEditorPortraitMode is true", (): void => {
                component.onEditOrientationChange("portrait");

                expect(component.editorGridRows()).toBe(PORTRAIT_GRID_ROWS);
                expect(component.editorGridColumns()).toBe(PORTRAIT_GRID_COLUMNS);
            });
        });

        describe("Reset button", (): void => {
            it("should restore the landscape layout the dialog opened with", async (): Promise<void> => {
                layoutEditor().setLayout({ tiles: [] });

                await clickLayoutAction("Reset");

                expect(layoutValue(fields.layout.landscape)).toEqual(DEFAULT_LANDSCAPE_LAYOUT);
            });

            it("should restore the portrait layout when in portrait mode", async (): Promise<void> => {
                component.onEditOrientationChange("portrait");
                fixture.detectChanges();
                await fixture.whenStable();
                layoutEditor().setLayout({ tiles: [] });

                await clickLayoutAction("Reset");

                expect(layoutValue(fields.layout.portrait)).toEqual(DEFAULT_PORTRAIT_LAYOUT);
            });

            it("should keep the form dirty after reset", async (): Promise<void> => {
                await clickLayoutAction("Reset");

                expect(fields().dirty()).toBe(true);
            });
        });

        describe("Clear button", (): void => {
            it("should empty the landscape layout", async (): Promise<void> => {
                await clickLayoutAction("Clear");

                expect(layoutValue(fields.layout.landscape)).toEqual({ tiles: [] });
            });

            it("should empty the portrait layout when in portrait mode", async (): Promise<void> => {
                component.onEditOrientationChange("portrait");
                fixture.detectChanges();
                await fixture.whenStable();

                await clickLayoutAction("Clear");

                expect(layoutValue(fields.layout.portrait)).toEqual({ tiles: [] });
            });

            it("should not affect the other orientation layout when clearing landscape", async (): Promise<void> => {
                await clickLayoutAction("Clear");

                expect(layoutValue(fields.layout.portrait)).toEqual(DEFAULT_PORTRAIT_LAYOUT);
            });

            it("should mark the form dirty after clear", async (): Promise<void> => {
                await clickLayoutAction("Clear");

                expect(fields().dirty()).toBe(true);
            });
        });
    });
});
