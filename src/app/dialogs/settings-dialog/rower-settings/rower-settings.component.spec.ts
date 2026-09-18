import { signal } from "@angular/core";
import { ComponentFixture, TestBed } from "@angular/core/testing";
import { form } from "@angular/forms/signals";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { IRowerSettings, ProfileData, StrokeDetectionType } from "../../../../common/common.interfaces";
import { CUSTOM_PROFILE_KEY } from "../../../../common/data/standard-profiles";
import { RowingProfileService } from "../../../../common/services/rowing-profile.service";
import { createMockRowingProfileService } from "../settings-dialog.test.helpers";

import {
    createRowingSettingsModel,
    RowingSettingsComponent,
    RowingSettingsFields,
    rowingSettingsSchema,
} from "./rowing-settings.component";

describe("RowingSettingsComponent", (): void => {
    let component: RowingSettingsComponent;
    let fixture: ComponentFixture<RowingSettingsComponent>;
    let fields: RowingSettingsFields;
    let mockRowingProfileService: ReturnType<typeof createMockRowingProfileService>;

    const mockRowerSettings: IRowerSettings = {
        generalSettings: {
            bleServiceFlag: 0,
            logLevel: 1,
            logToSdCard: false,
            logDeltaTimes: false,
            isRuntimeSettingsEnabled: true,
            isCompiledWithDouble: true,
        },
        rowingSettings: {
            machineSettings: {
                flywheelInertia: 0.05,
                magicConstant: 2.8,
                sprocketRadius: 1.5,
                impulsePerRevolution: 11,
            },
            sensorSignalSettings: {
                rotationDebounceTime: 25,
                rowingStoppedThreshold: 10,
            },
            dragFactorSettings: {
                goodnessOfFitThreshold: 0.96,
                maxDragFactorRecoveryPeriod: 8,
                dragFactorLowerThreshold: 90,
                dragFactorUpperThreshold: 220,
                dragCoefficientsArrayLength: 4,
            },
            strokeDetectionSettings: {
                strokeDetectionType: StrokeDetectionType.Torque,
                impulseDataArrayLength: 6,
                minimumPoweredTorque: 0.01,
                minimumDragTorque: 0.005,
                minimumRecoverySlope: 0.1,
                minimumRecoveryTime: 400,
                minimumDriveTime: 200,
                driveHandleForcesMaxCapacity: 20,
            },
        },
    };

    const mockProfileData: ProfileData = {
        name: "Test Profile",
        profileId: "testProfile",
        settings: {
            machineSettings: {
                flywheelInertia: 0.06,
                magicConstant: 3.0,
                sprocketRadius: 1.6,
                impulsePerRevolution: 10,
            },
            sensorSignalSettings: {
                rotationDebounceTime: 30,
                rowingStoppedThreshold: 12,
            },
            dragFactorSettings: {
                goodnessOfFitThreshold: 0.95,
                maxDragFactorRecoveryPeriod: 10,
                dragFactorLowerThreshold: 85,
                dragFactorUpperThreshold: 200,
                dragCoefficientsArrayLength: 5,
            },
            strokeDetectionSettings: {
                strokeDetectionType: StrokeDetectionType.Slope,
                impulseDataArrayLength: 8,
                minimumPoweredTorque: 0.02,
                minimumDragTorque: 0.01,
                minimumRecoverySlope: 0.2,
                minimumRecoveryTime: 500,
                minimumDriveTime: 250,
                driveHandleForcesMaxCapacity: 25,
            },
        },
    };

    const createFields = (
        rowerSettings: IRowerSettings = mockRowerSettings,
        isConnected: boolean = true,
    ): RowingSettingsFields =>
        TestBed.runInInjectionContext((): RowingSettingsFields =>
            form(
                signal(createRowingSettingsModel(rowerSettings.rowingSettings)),
                rowingSettingsSchema({
                    isConnected,
                    isRuntimeSettingsEnabled: rowerSettings.generalSettings.isRuntimeSettingsEnabled === true,
                    isCompiledWithDouble: rowerSettings.generalSettings.isCompiledWithDouble === true,
                }),
            ),
        );

    const createComponent = (
        rowingFields: RowingSettingsFields,
        rowerSettings: IRowerSettings = mockRowerSettings,
    ): ComponentFixture<RowingSettingsComponent> => {
        const created = TestBed.createComponent(RowingSettingsComponent);
        created.componentRef.setInput("fields", rowingFields);
        created.componentRef.setInput("rowerSettings", rowerSettings);
        created.componentRef.setInput("isSmallScreen", false);

        return created;
    };

    const hasError = (field: { errors: () => ReadonlyArray<{ kind: string }> }, kind: string): boolean =>
        field.errors().some((error: { kind: string }): boolean => error.kind === kind);

    const getFormFieldByLabel = (
        rowingFixture: ComponentFixture<RowingSettingsComponent>,
        label: string,
    ): HTMLElement | undefined =>
        Array.from<HTMLElement>(rowingFixture.nativeElement.querySelectorAll("mat-form-field")).find(
            (formField: HTMLElement): boolean =>
                formField.querySelector("mat-label")?.textContent?.trim() === label,
        );

    const render = async (rowingFixture: ComponentFixture<RowingSettingsComponent>): Promise<void> => {
        rowingFixture.detectChanges();
        await rowingFixture.whenStable();
        rowingFixture.detectChanges();
    };

    beforeEach(async (): Promise<void> => {
        mockRowingProfileService = createMockRowingProfileService();
        vi.mocked(mockRowingProfileService.getAllProfiles).mockReturnValue({
            "test-profile": mockProfileData,
            [CUSTOM_PROFILE_KEY]: mockProfileData,
        });

        vi.mocked(mockRowingProfileService.getProfile).mockReturnValue(mockProfileData);

        await TestBed.configureTestingModule({
            imports: [RowingSettingsComponent],
            providers: [{ provide: RowingProfileService, useValue: mockRowingProfileService }],
        }).compileComponents();

        fields = createFields();
        fixture = createComponent(fields);
        component = fixture.componentInstance;
    });

    describe("as part of component creation", (): void => {
        it("should instantiate the component", (): void => {
            expect(component).toBeTruthy();
        });

        it("should block native form submission", async (): Promise<void> => {
            await fixture.whenStable();
            const formElement: HTMLFormElement = fixture.nativeElement.querySelector("form");
            const submitEvent = new Event("submit", { bubbles: true, cancelable: true });

            formElement.dispatchEvent(submitEvent);

            expect(submitEvent.defaultPrevented).toBe(true);
        });
    });

    describe("as part of template rendering", (): void => {
        it("should show the recovery datapoints error without the slider being touched", async (): Promise<void> => {
            fields.sensorSignalSettings.rotationDebounceTime().value.set(25);
            fields.dragFactorSettings.maxDragFactorRecoveryPeriod().value.set(30);

            await render(fixture);

            expect(fields.dragFactorSettings.maxDragFactorRecoveryPeriod().touched()).toBe(false);
            expect(fixture.nativeElement.textContent).toContain(
                "Value yields too many data points (max 1000)",
            );
        });

        it("should disable the inputs when the tree is disabled", async (): Promise<void> => {
            const disconnectedFixture = createComponent(createFields(mockRowerSettings, false));

            await render(disconnectedFixture);

            const input = getFormFieldByLabel(disconnectedFixture, "Flywheel Inertia")?.querySelector(
                "input",
            );

            expect(input?.disabled).toBe(true);
        });

        it("should enable the inputs when the tree is enabled", async (): Promise<void> => {
            await render(fixture);

            const input = getFormFieldByLabel(fixture, "Flywheel Inertia")?.querySelector("input");

            expect(input?.disabled).toBe(false);
        });

        it("should show a bound's message only once the field is blurred", async (): Promise<void> => {
            fields.machineSettings.flywheelInertia().value.set(200);
            await render(fixture);
            const formField = getFormFieldByLabel(fixture, "Flywheel Inertia");

            expect(formField?.querySelector("mat-error")).toBeNull();

            formField?.querySelector("input")?.dispatchEvent(new Event("blur"));
            await render(fixture);

            expect(formField?.querySelector("mat-error")?.textContent?.trim()).toBe("Maximum value is 100");
        });

        it("should fall back to a generic message for input the browser cannot parse", async (): Promise<void> => {
            await render(fixture);
            const formField = getFormFieldByLabel(fixture, "Flywheel Inertia");
            const input = formField?.querySelector("input");

            // a script cannot type an unparsable number, so the validity flag the browser would set is stubbed on the element
            Object.defineProperty(input, "validity", { value: { badInput: true }, configurable: true });
            input?.dispatchEvent(new Event("input"));
            input?.dispatchEvent(new Event("blur"));
            await render(fixture);

            expect(fields.machineSettings.flywheelInertia().errors()[0]?.kind).toBe("parse");
            expect(formField?.querySelector("mat-error")?.textContent?.trim()).toBe("Invalid value");
        });
    });

    describe("as part of model creation", (): void => {
        it("should map every settings group into the model", (): void => {
            const model = createRowingSettingsModel(mockRowerSettings.rowingSettings);

            expect(model.machineSettings.flywheelInertia).toBe(0.05);
            expect(model.machineSettings.magicConstant).toBe(2.8);
            expect(model.sensorSignalSettings.rotationDebounceTime).toBe(25);
            expect(model.dragFactorSettings.goodnessOfFitThreshold).toBe(0.96);
            expect(model.strokeDetectionSettings.strokeDetectionType).toBe(StrokeDetectionType.Torque);
        });

        it("should not alias the settings it was given", (): void => {
            const model = createRowingSettingsModel(mockRowerSettings.rowingSettings);

            model.machineSettings.flywheelInertia = 99;

            expect(mockRowerSettings.rowingSettings.machineSettings.flywheelInertia).toBe(0.05);
        });
    });

    describe("as part of field availability", (): void => {
        it("should enable the tree when connected and runtime settings are on", (): void => {
            expect(fields().disabled()).toBe(false);
        });

        describe("should keep the tree disabled", (): void => {
            it("when isConnected is false", (): void => {
                const disconnectedFields = createFields(mockRowerSettings, false);

                expect(disconnectedFields().disabled()).toBe(true);
            });

            it("when isRuntimeSettingsEnabled is false", (): void => {
                const lockedFields = createFields({
                    ...mockRowerSettings,
                    generalSettings: {
                        ...mockRowerSettings.generalSettings,
                        isRuntimeSettingsEnabled: false,
                    },
                });

                expect(lockedFields().disabled()).toBe(true);
            });
        });
    });

    describe("as part of schema validation", (): void => {
        it("should cap impulseDataArrayLength at 15 when compiled with double", (): void => {
            const impulseField = fields.strokeDetectionSettings.impulseDataArrayLength;

            impulseField().value.set(16);

            expect(hasError(impulseField(), "max")).toBe(true);

            impulseField().value.set(15);

            expect(hasError(impulseField(), "max")).toBe(false);
        });

        it("should cap impulseDataArrayLength at 18 when not compiled with double", (): void => {
            const singlePrecisionFields = createFields({
                ...mockRowerSettings,
                generalSettings: { ...mockRowerSettings.generalSettings, isCompiledWithDouble: false },
            });
            const impulseField = singlePrecisionFields.strokeDetectionSettings.impulseDataArrayLength;

            impulseField().value.set(19);

            expect(hasError(impulseField(), "max")).toBe(true);

            impulseField().value.set(18);

            expect(hasError(impulseField(), "max")).toBe(false);
        });

        it("should report the bound in the message of a rejected value", (): void => {
            fields.machineSettings.flywheelInertia().value.set(200);

            expect(fields.machineSettings.flywheelInertia().errors()[0].message).toBe("Maximum value is 100");
        });

        it("should report a required message for an emptied field", (): void => {
            // an emptied number input writes null into the number-typed model
            fields.machineSettings.flywheelInertia().value.set(null as unknown as number);

            expect(fields.machineSettings.flywheelInertia().errors()[0].message).toBe("Field is required");
        });

        it("should render the magic constant bound to four decimals", (): void => {
            fields.machineSettings.magicConstant().value.set(0);

            expect(fields.machineSettings.magicConstant().errors()[0].message).toBe(
                "Minimum value is 0.0286",
            );
        });
    });

    describe("as part of dynamic field state management", (): void => {
        describe("when strokeDetectionType is Torque", (): void => {
            beforeEach((): void => {
                fields.strokeDetectionSettings.strokeDetectionType().value.set(StrokeDetectionType.Torque);
            });

            it("should disable minimumRecoverySlope", (): void => {
                expect(fields.strokeDetectionSettings.minimumRecoverySlope().disabled()).toBe(true);
            });

            it("should leave an out-of-range minimumRecoverySlope out of the tree validity", (): void => {
                fields.strokeDetectionSettings.minimumRecoverySlope().value.set(100);

                expect(fields().valid()).toBe(true);

                fields.strokeDetectionSettings.strokeDetectionType().value.set(StrokeDetectionType.Slope);

                expect(fields().valid()).toBe(false);
            });
        });

        describe("when strokeDetectionType is Slope", (): void => {
            beforeEach((): void => {
                fields.strokeDetectionSettings.strokeDetectionType().value.set(StrokeDetectionType.Slope);
            });

            it("should enable minimumRecoverySlope", (): void => {
                expect(fields.strokeDetectionSettings.minimumRecoverySlope().disabled()).toBe(false);
            });
        });

        it("should keep minimumRecoverySlope disabled regardless of type when runtime settings are off", (): void => {
            const lockedFields = createFields({
                ...mockRowerSettings,
                generalSettings: { ...mockRowerSettings.generalSettings, isRuntimeSettingsEnabled: false },
            });

            lockedFields.strokeDetectionSettings.strokeDetectionType().value.set(StrokeDetectionType.Slope);

            expect(lockedFields.strokeDetectionSettings.minimumRecoverySlope().disabled()).toBe(true);
        });
    });

    describe("as part of profile management", (): void => {
        describe("loadProfile", (): void => {
            it("should apply the profile values when the key is valid", (): void => {
                component.loadProfile("test-profile");

                expect(mockRowingProfileService.getProfile).toHaveBeenCalledWith("test-profile");
                expect(fields.machineSettings.flywheelInertia().value()).toBe(0.06);
                expect(fields.machineSettings.magicConstant().value()).toBe(3.0);
                expect(component.isProfileLoaded()).toBe(true);
            });

            it("should clear dirty so the dialog saves on the loaded flag alone", (): void => {
                fields.machineSettings().markAsDirty();

                component.loadProfile("test-profile");

                expect(fields().dirty()).toBe(false);
                expect(component.isProfileLoaded()).toBe(true);
            });

            it("should not load a profile when profileKey is undefined", (): void => {
                component.loadProfile(undefined);

                expect(mockRowingProfileService.getProfile).not.toHaveBeenCalled();
                expect(component.isProfileLoaded()).toBe(false);
            });

            it("should not load a profile when isRuntimeSettingsEnabled is false", (): void => {
                const lockedSettings: IRowerSettings = {
                    ...mockRowerSettings,
                    generalSettings: {
                        ...mockRowerSettings.generalSettings,
                        isRuntimeSettingsEnabled: false,
                    },
                };
                const lockedFixture = createComponent(createFields(lockedSettings), lockedSettings);

                lockedFixture.componentInstance.loadProfile("test-profile");

                expect(mockRowingProfileService.getProfile).not.toHaveBeenCalled();
                expect(lockedFixture.componentInstance.isProfileLoaded()).toBe(false);
            });

            it("should not load a profile when profileData is not found", (): void => {
                vi.mocked(mockRowingProfileService.getProfile).mockReturnValue(undefined);

                component.loadProfile("non-existent-profile");

                expect(mockRowingProfileService.getProfile).toHaveBeenCalledWith("non-existent-profile");
                expect(component.isProfileLoaded()).toBe(false);
            });
        });
    });

    describe("as part of custom profile saving", (): void => {
        it("should save the current values when the tree is dirty", (): void => {
            fields.machineSettings().markAsDirty();

            component.saveAsCustomProfile();

            expect(mockRowingProfileService.saveAsCustomProfile).toHaveBeenCalledWith(
                expect.objectContaining({
                    machineSettings: expect.objectContaining({ flywheelInertia: 0.05 }),
                }),
            );
            expect(mockRowingProfileService.getAllProfiles).toHaveBeenCalled();
        });

        it("should include the disabled minimumRecoverySlope value", (): void => {
            expect(fields.strokeDetectionSettings.minimumRecoverySlope().disabled()).toBe(true);

            fields.machineSettings().markAsDirty();

            component.saveAsCustomProfile();

            expect(mockRowingProfileService.saveAsCustomProfile).toHaveBeenCalledWith(
                expect.objectContaining({
                    strokeDetectionSettings: expect.objectContaining({ minimumRecoverySlope: 0.1 }),
                }),
            );
        });

        it("should not save when the tree is clean", (): void => {
            component.saveAsCustomProfile();

            expect(mockRowingProfileService.saveAsCustomProfile).not.toHaveBeenCalled();
        });

        it("should refresh availableProfiles after saving", (): void => {
            fields.machineSettings().markAsDirty();

            component.saveAsCustomProfile();

            expect(component.availableProfiles()).toEqual({
                "test-profile": mockProfileData,
                [CUSTOM_PROFILE_KEY]: mockProfileData,
            });
        });
    });

    describe("as part of the utility methods", (): void => {
        describe("profileCompareFn", (): void => {
            it("should return 1 if a is custom profile and b is not", (): void => {
                const a = { key: CUSTOM_PROFILE_KEY, value: mockProfileData };
                const b = { key: "standard-profile", value: mockProfileData };

                expect(component.profileCompareFn(a, b)).toBe(1);
            });

            it("should return -1 if b is custom profile and a is not", (): void => {
                const a = { key: "standard-profile", value: mockProfileData };
                const b = { key: CUSTOM_PROFILE_KEY, value: mockProfileData };

                expect(component.profileCompareFn(a, b)).toBe(-1);
            });

            it("should compare keys alphabetically for standard profiles", (): void => {
                const a = { key: "profile-b", value: mockProfileData };
                const b = { key: "profile-a", value: mockProfileData };

                expect(component.profileCompareFn(a, b)).toBeGreaterThan(0);
            });
        });

        it("should format a decimal as a percentage string", (): void => {
            expect(component.formatPercent(0.5)).toBe("50%");
            expect(component.formatPercent(0.123)).toBe("12%");
            expect(component.formatPercent(1.0)).toBe("100%");
            expect(component.formatPercent(0.999)).toBe("99%");
        });

        it("should flag when the two coupled sliders meet", (): void => {
            fields.sensorSignalSettings.rotationDebounceTime().value.set(8);

            expect(component.isRecoveryPeriodAtDebounceLimit()).toBe(true);

            fields.sensorSignalSettings.rotationDebounceTime().value.set(25);

            expect(component.isRecoveryPeriodAtDebounceLimit()).toBe(false);
        });
    });

    describe("as part of the recovery datapoints cross-field rule", (): void => {
        const setPeriodAndDebounce = (debounce: number, period: number): void => {
            fields.sensorSignalSettings.rotationDebounceTime().value.set(debounce);
            fields.dragFactorSettings.maxDragFactorRecoveryPeriod().value.set(period);
        };

        it("should accept a period within the allowed datapoint count", (): void => {
            setPeriodAndDebounce(25, 20);

            expect(component.recoveryDatapointsError()).toBeUndefined();
        });

        it("should reject a period that yields too many datapoints", (): void => {
            setPeriodAndDebounce(25, 30);

            expect(component.recoveryDatapointsError()?.message).toBe(
                "Value yields too many data points (max 1000)",
            );
        });

        it("should accept a zero rotation debounce time", (): void => {
            setPeriodAndDebounce(0, 50);

            expect(component.recoveryDatapointsError()).toBeUndefined();
        });

        it("should accept a zero recovery period", (): void => {
            setPeriodAndDebounce(25, 0);

            expect(component.recoveryDatapointsError()).toBeUndefined();
        });

        it("should clear the error once the period comes back into range", (): void => {
            setPeriodAndDebounce(25, 50);

            expect(component.recoveryDatapointsError()).toBeDefined();

            fields.dragFactorSettings.maxDragFactorRecoveryPeriod().value.set(10);

            expect(component.recoveryDatapointsError()).toBeUndefined();
        });
    });

    describe("as part of edge case handling", (): void => {
        it("should handle missing or malformed input data without throwing", (): void => {
            expect((): void => {
                component.loadProfile("");
                component.saveAsCustomProfile();
                component.formatPercent(NaN);
            }).not.toThrow();
        });

        it("should handle an empty string profileKey in loadProfile", (): void => {
            expect((): void => {
                component.loadProfile("");
            }).not.toThrow();
            expect(component.isProfileLoaded()).toBe(false);
        });
    });
});
