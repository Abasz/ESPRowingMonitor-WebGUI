import { HarnessLoader } from "@angular/cdk/testing";
import { TestbedHarnessEnvironment } from "@angular/cdk/testing/testbed";
import { ComponentFixture, TestBed } from "@angular/core/testing";
import { MatButtonHarness } from "@angular/material/button/testing";
import { MatDialogRef } from "@angular/material/dialog";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { ExportProfileDialogComponent } from "./export-profile-dialog.component";

describe("ExportProfileDialogComponent", (): void => {
    let component: ExportProfileDialogComponent;
    let fixture: ComponentFixture<ExportProfileDialogComponent>;
    let loader: HarnessLoader;
    let mockDialogRef: Pick<MatDialogRef<ExportProfileDialogComponent>, "close">;

    const setDeviceName = (value: string): void => {
        component.exportForm.deviceName().value.set(value);
    };

    const setModelNumber = (value: string): void => {
        component.exportForm.modelNumber().value.set(value);
    };

    beforeEach(async (): Promise<void> => {
        mockDialogRef = {
            close: vi.fn(),
        };

        await TestBed.configureTestingModule({
            imports: [ExportProfileDialogComponent],
            providers: [{ provide: MatDialogRef, useValue: mockDialogRef }],
        }).compileComponents();

        fixture = TestBed.createComponent(ExportProfileDialogComponent);
        component = fixture.componentInstance;
        loader = TestbedHarnessEnvironment.loader(fixture);
        fixture.detectChanges();
    });

    describe("as part of component creation", (): void => {
        it("should create the component", (): void => {
            expect(component).toBeTruthy();
        });

        it("should initialize form with default values", (): void => {
            expect(component.exportForm.deviceName().value()).toBe("Custom Rower");
            expect(component.exportForm.modelNumber().value()).toBe("Generic");
        });

        it("should have a valid form with default values", (): void => {
            expect(component.exportForm().valid()).toBe(true);
        });
    });

    describe("as part of template rendering", (): void => {
        it("should display the dialog title", (): void => {
            const titleElement = fixture.nativeElement.querySelector("[mat-dialog-title]");

            expect(titleElement.textContent.trim()).toBe("Export Rower Profile");
        });

        it("should render device name and model number fields", (): void => {
            const inputs = fixture.nativeElement.querySelectorAll("input");

            expect(inputs.length).toBe(2);
        });

        it("should bind the device name field to its input", async (): Promise<void> => {
            const deviceNameInput: HTMLInputElement = fixture.nativeElement.querySelectorAll("input")[0];

            deviceNameInput.value = "TypedName";
            deviceNameInput.dispatchEvent(new Event("input"));
            await fixture.whenStable();

            expect(component.exportForm.deviceName().value()).toBe("TypedName");
            expect(component.exportForm.deviceName().dirty()).toBe(true);
        });

        it("should enable the Export button when form is valid", async (): Promise<void> => {
            const exportButton = await loader.getHarness(MatButtonHarness.with({ text: "Export" }));

            expect(await exportButton.isDisabled()).toBe(false);
        });

        it("should disable the Export button when form is invalid", async (): Promise<void> => {
            setDeviceName("");
            await fixture.whenStable();
            fixture.detectChanges();

            const exportButton = await loader.getHarness(MatButtonHarness.with({ text: "Export" }));

            expect(await exportButton.isDisabled()).toBe(true);
        });
    });

    describe("as part of form validation", (): void => {
        it("should require device name", (): void => {
            setDeviceName("");

            expect(component.exportForm.deviceName().valid()).toBe(false);
            expect(component.exportForm.deviceName().errors()[0].kind).toBe("required");
        });

        it("should require model number", (): void => {
            setModelNumber("");

            expect(component.exportForm.modelNumber().valid()).toBe(false);
            expect(component.exportForm.modelNumber().errors()[0].kind).toBe("required");
        });

        it("should accept device name with spaces within max length", (): void => {
            setDeviceName("My Rower");

            expect(component.exportForm.deviceName().valid()).toBe(true);
        });

        it("should accept device name with dashes", (): void => {
            setDeviceName("My-Rower");

            expect(component.exportForm.deviceName().valid()).toBe(true);
        });

        it("should reject device name with special characters", (): void => {
            setDeviceName("Rower@Home");

            expect(component.exportForm.deviceName().valid()).toBe(false);
            expect(component.exportForm.deviceName().errors()[0].kind).toBe("pattern");
        });

        it("should show pattern error message when device name contains special characters", async (): Promise<void> => {
            setDeviceName("Rower@Home");
            component.exportForm.deviceName().markAsTouched();
            await fixture.whenStable();
            fixture.detectChanges();

            const errorElement = fixture.nativeElement.querySelector("mat-error");

            expect(errorElement?.textContent?.trim()).toContain("Invalid character");
        });

        it("should accept device name of exactly 18 characters", (): void => {
            setDeviceName("A".repeat(18));

            expect(component.exportForm.deviceName().valid()).toBe(true);
        });

        it("should reject device name longer than 18 characters", (): void => {
            setDeviceName("A".repeat(19));

            expect(component.exportForm.deviceName().valid()).toBe(false);
            expect(component.exportForm.deviceName().errors()[0].kind).toBe("maxLength");
        });

        it("should show maxlength error message when device name is too long", async (): Promise<void> => {
            setDeviceName("A".repeat(19));
            component.exportForm.deviceName().markAsTouched();
            await fixture.whenStable();
            fixture.detectChanges();

            const errorElement = fixture.nativeElement.querySelector("mat-error");

            expect(errorElement?.textContent?.trim()).toContain("18 characters");
        });
    });

    describe("onExport method", (): void => {
        it("should close dialog with form values when form is valid", (): void => {
            setDeviceName("TestDevice");
            setModelNumber("V2");

            component.onExport();

            expect(mockDialogRef.close).toHaveBeenCalledWith({
                deviceName: "TestDevice",
                modelNumber: "V2",
            });
        });

        it("should not close dialog when form is invalid", (): void => {
            setDeviceName("");

            component.onExport();

            expect(mockDialogRef.close).not.toHaveBeenCalled();
        });
    });

    describe("onCancel method", (): void => {
        it("should close dialog without result", (): void => {
            component.onCancel();

            expect(mockDialogRef.close).toHaveBeenCalledWith();
        });
    });
});
