import { HarnessLoader } from "@angular/cdk/testing";
import { TestbedHarnessEnvironment } from "@angular/cdk/testing/testbed";
import { signal, WritableSignal } from "@angular/core";
import { ComponentFixture, TestBed } from "@angular/core/testing";
import { form } from "@angular/forms/signals";
import { MatButtonHarness } from "@angular/material/button/testing";
import { MatButtonToggleGroupHarness, MatButtonToggleHarness } from "@angular/material/button-toggle/testing";
import { MatOptionHarness } from "@angular/material/core/testing";
import { MatDialog } from "@angular/material/dialog";
import { MatSelectHarness } from "@angular/material/select/testing";
import { MatTooltipHarness } from "@angular/material/tooltip/testing";
import { SwUpdate } from "@angular/service-worker";
import { of } from "rxjs";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { BleServiceFlag, IDeviceInformation, LogLevel } from "../../../../common/ble.interfaces";
import { Config, IGeneralConfig, IGeneralSettings } from "../../../../common/common.interfaces";
import { FirmwareUpdateManagerService } from "../../../../common/services/ergometer/firmware-update-manager.service";
import { deepMerge } from "../../../../common/utils/utility.functions";
import { OtaDialogComponent } from "../../ota-settings-dialog/ota-dialog.component";

import {
    createGeneralSettingsModel,
    GeneralSettingsComponent,
    GeneralSettingsFields,
    generalSettingsSchema,
} from "./general-settings.component";

describe("GeneralSettingsComponent", (): void => {
    let component: GeneralSettingsComponent;
    let fixture: ComponentFixture<GeneralSettingsComponent>;
    let fields: GeneralSettingsFields;
    let mockSwUpdate: Pick<SwUpdate, "checkForUpdate" | "isEnabled">;
    let mockMatDialog: Pick<MatDialog, "open">;
    let mockFirmwareUpdateManagerService: Pick<
        FirmwareUpdateManagerService,
        "openFirmwareSelector" | "isUpdateAvailable"
    >;

    let isUpdateAvailableSignal: WritableSignal<undefined | boolean>;

    const mockDeviceSettings: IGeneralSettings = {
        logDeltaTimes: false,
        logToSdCard: true,
        bleServiceFlag: BleServiceFlag.CpsService,
        logLevel: LogLevel.Info,
        isRuntimeSettingsEnabled: true,
        isCompiledWithDouble: false,
    };

    const mockDeviceInfo: IDeviceInformation = {
        modelNumber: "Test Model",
        firmwareNumber: "1.0.0",
        manufacturerName: "Test Manufacturer",
        hardwareRevision: "Rev 1",
    };

    const createFields = (
        generalConfig: IGeneralConfig = new Config().general,
        deviceSettings: IGeneralSettings = mockDeviceSettings,
        isConnected: boolean = true,
    ): GeneralSettingsFields =>
        TestBed.runInInjectionContext((): GeneralSettingsFields =>
            form(
                signal(createGeneralSettingsModel(generalConfig, deviceSettings)),
                generalSettingsSchema({
                    isConnected,
                    isDeltaTimeLoggingSupported: deviceSettings.logDeltaTimes !== undefined,
                    isLogToSdCardSupported: deviceSettings.logToSdCard !== undefined,
                }),
            ),
        );

    const createComponent = (
        generalFields: GeneralSettingsFields,
        isConnected: boolean = true,
    ): ComponentFixture<GeneralSettingsComponent> => {
        const created = TestBed.createComponent(GeneralSettingsComponent);
        created.componentRef.setInput("fields", generalFields);
        created.componentRef.setInput("deviceInfo", mockDeviceInfo);
        created.componentRef.setInput("isConnected", isConnected);

        return created;
    };

    beforeEach(async (): Promise<void> => {
        mockSwUpdate = {
            checkForUpdate: vi.fn(),
            isEnabled: true,
        };
        vi.mocked(mockSwUpdate.checkForUpdate).mockResolvedValue(false);

        mockMatDialog = {
            open: vi.fn(),
        };
        vi.mocked(mockMatDialog.open).mockReturnValue({
            afterClosed: vi.fn().mockReturnValue(of(undefined)),
        } as unknown as ReturnType<MatDialog["open"]>);

        isUpdateAvailableSignal = signal<undefined | boolean>(undefined);
        mockFirmwareUpdateManagerService = {
            openFirmwareSelector: vi.fn(),
            isUpdateAvailable: isUpdateAvailableSignal,
        };

        await TestBed.configureTestingModule({
            imports: [GeneralSettingsComponent],
            providers: [
                { provide: SwUpdate, useValue: mockSwUpdate },
                { provide: MatDialog, useValue: mockMatDialog },
                { provide: FirmwareUpdateManagerService, useValue: mockFirmwareUpdateManagerService },
            ],
        }).compileComponents();

        fields = createFields();
        fixture = createComponent(fields);
        component = fixture.componentInstance;
    });

    describe("as part of component creation", (): void => {
        it("should create component", (): void => {
            expect(component).toBeTruthy();
        });

        it("should block native form submission", async (): Promise<void> => {
            await fixture.whenStable();
            const formElement: HTMLFormElement = fixture.nativeElement.querySelector("form");
            const submitEvent = new Event("submit", { bubbles: true, cancelable: true });

            formElement.dispatchEvent(submitEvent);

            expect(submitEvent.defaultPrevented).toBe(true);
        });

        it("should initialize isGuiUpdateInProgress signal to false", (): void => {
            expect(component.isGuiUpdateInProgress()).toBe(false);
        });

        it("should have valid fields by default", (): void => {
            expect(fields().valid()).toBe(true);
        });

        it("should expose enum types for template use", (): void => {
            expect(component.BleServiceFlag).toBe(BleServiceFlag);
            expect(component.LogLevel).toBe(LogLevel);
        });

        it("should have readonly compile date info", (): void => {
            expect(component.compileDate).toBeDefined();
            expect(component.compileDate instanceof Date).toBe(true);
        });

        it("should have access to firmware update manager service", (): void => {
            expect(component.firmwareUpdateManagerService).toBeDefined();
            expect(component.firmwareUpdateManagerService).toBe(mockFirmwareUpdateManagerService);
        });

        it("should set isServiceWorkerAvailable based on navigator", (): void => {
            expect(component.isServiceWorkerAvailable).toBe(
                "serviceWorker" in navigator && !!navigator.serviceWorker,
            );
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

            expect(labelTexts).toEqual(["BLE Mode:", "Heart Rate Monitor:", "Auto Session:", "Auto Lap:"]);
        });

        it("should display the compile date in the template", async (): Promise<void> => {
            await fixture.whenStable();
            const nativeElement = fixture.debugElement.nativeElement;
            const spans = nativeElement.querySelectorAll("span") as NodeListOf<HTMLSpanElement>;
            const guiVersionSpan = Array.from(spans).find(
                (el: HTMLSpanElement): boolean => !!el.textContent && el.textContent.includes("GUI Version:"),
            );
            expect(guiVersionSpan).toBeDefined();

            const compileDate = component.compileDate;
            const pad2 = (n: number): string => n.toString().padStart(2, "0");
            const expectedDate = compileDate
                ? `${pad2(compileDate.getFullYear() % 100)}${pad2(compileDate.getMonth() + 1)}${pad2(compileDate.getDate())}${pad2(compileDate.getHours())}${pad2(compileDate.getMinutes())}${pad2(compileDate.getSeconds())}`
                : "";

            expect(guiVersionSpan && guiVersionSpan.textContent).toContain(expectedDate);
        });

        describe("GUI software update button", (): void => {
            describe("when service worker is not available", (): void => {
                let localFixture: ComponentFixture<GeneralSettingsComponent>;

                beforeEach(async (): Promise<void> => {
                    vi.spyOn(navigator, "serviceWorker", "get").mockReturnValue(
                        undefined as unknown as ServiceWorkerContainer,
                    );

                    localFixture = createComponent(createFields());
                    await localFixture.whenStable();
                });

                afterEach((): void => {
                    vi.restoreAllMocks();
                });

                it("should not display the update button", (): void => {
                    const guiUpdateButton = localFixture.nativeElement.querySelector(
                        "div.tab-content > div[versionInfo] button mat-icon",
                    );

                    expect(guiUpdateButton).toBeNull();
                });

                it("should still display GUI version text", (): void => {
                    const guiVersionSpan = Array.from<HTMLSpanElement>(
                        localFixture.nativeElement.querySelectorAll("div[versionInfo] > span"),
                    ).find((element: HTMLSpanElement): boolean =>
                        element.textContent.includes("GUI Version:"),
                    );

                    expect(guiVersionSpan).toBeTruthy();
                });

                it("should have isServiceWorkerAvailable set to false", (): void => {
                    expect(localFixture.componentInstance.isServiceWorkerAvailable).toBe(false);
                });
            });

            describe("when service worker is supported but disabled", (): void => {
                let localFixture: ComponentFixture<GeneralSettingsComponent>;

                beforeEach(async (): Promise<void> => {
                    vi.spyOn(navigator, "serviceWorker", "get").mockReturnValue(
                        {} as unknown as ServiceWorkerContainer,
                    );
                    vi.spyOn(mockSwUpdate, "isEnabled", "get").mockReturnValue(false);

                    localFixture = createComponent(createFields());
                    await localFixture.whenStable();
                });

                afterEach((): void => {
                    vi.restoreAllMocks();
                });

                it("should not display the update button", (): void => {
                    const guiUpdateButton = localFixture.nativeElement.querySelector(
                        "div.tab-content > div[versionInfo] button mat-icon",
                    );

                    expect(guiUpdateButton).toBeNull();
                });

                it("should have isServiceWorkerAvailable set to false", (): void => {
                    expect(localFixture.componentInstance.isServiceWorkerAvailable).toBe(false);
                });
            });

            describe("when service worker is available", (): void => {
                let localFixture: ComponentFixture<GeneralSettingsComponent>;
                let localLoader: HarnessLoader;
                let guiUpdateDiv: HTMLDivElement;

                beforeEach(async (): Promise<void> => {
                    vi.spyOn(navigator, "serviceWorker", "get").mockReturnValue(
                        {} as unknown as ServiceWorkerContainer,
                    );

                    localFixture = createComponent(createFields());
                    localLoader = TestbedHarnessEnvironment.loader(localFixture);
                    await localFixture.whenStable();

                    guiUpdateDiv = Array.from<HTMLSpanElement>(
                        localFixture.nativeElement.querySelectorAll("div[versionInfo] > span"),
                    ).filter((element: HTMLSpanElement): boolean =>
                        element.textContent.includes("GUI Version:"),
                    )[0].parentElement as HTMLDivElement;
                    guiUpdateDiv.setAttribute("data-test-gui-update", "1");
                });

                afterEach((): void => {
                    vi.restoreAllMocks();
                });

                describe("when not checking for updates", (): void => {
                    it("should display correct tooltip text", async (): Promise<void> => {
                        localFixture.componentInstance.isGuiUpdateInProgress.set(false);

                        const tooltip = await localLoader.getHarness(
                            MatTooltipHarness.with({
                                ancestor: "[data-test-gui-update]",
                            }),
                        );

                        await tooltip.show();

                        expect(await tooltip.getTooltipText()).toBe("Check for update");
                    });

                    it("should not add rotating class to icon", (): void => {
                        localFixture.componentInstance.isGuiUpdateInProgress.set(false);

                        const refreshIcon = localFixture.nativeElement.querySelector(
                            "div[versionInfo][data-test-gui-update] mat-icon",
                        );

                        expect(refreshIcon).toBeTruthy();
                        expect(refreshIcon.classList.contains("rotating")).toBe(false);
                    });
                });

                describe("when update check is in progress", (): void => {
                    it("should display correct tooltip text", async (): Promise<void> => {
                        localFixture.componentInstance.isGuiUpdateInProgress.set(true);

                        const tooltip = await localLoader.getHarness(
                            MatTooltipHarness.with({
                                ancestor: "[data-test-gui-update]",
                            }),
                        );

                        await tooltip.show();

                        expect(await tooltip.getTooltipText()).toBe("Checking for update");
                    });

                    it("should add rotating class to icon", async (): Promise<void> => {
                        localFixture.componentInstance.isGuiUpdateInProgress.set(true);
                        await localFixture.whenStable();

                        const refreshIcon = localFixture.nativeElement.querySelector(
                            "div[versionInfo][data-test-gui-update] mat-icon",
                        );

                        expect(refreshIcon).toBeTruthy();
                        expect(refreshIcon.classList.contains("rotating")).toBe(true);
                    });
                });

                it("should call checkForUpdates when GUI update button is clicked", (): void => {
                    vi.spyOn(localFixture.componentInstance, "checkForUpdates");

                    const guiUpdateButton = localFixture.nativeElement.querySelector(
                        "div[versionInfo][data-test-gui-update] button",
                    );
                    guiUpdateButton.click();

                    expect(localFixture.componentInstance.checkForUpdates).toHaveBeenCalled();
                });

                it("should reactively update tooltip text when isGuiUpdateInProgress signal changes", async (): Promise<void> => {
                    localFixture.componentInstance.isGuiUpdateInProgress.set(false);

                    const tooltip = await localLoader.getHarness(
                        MatTooltipHarness.with({
                            ancestor: "[data-test-gui-update]",
                        }),
                    );

                    await tooltip.show();

                    expect(await tooltip.getTooltipText()).toBe("Check for update");

                    localFixture.componentInstance.isGuiUpdateInProgress.set(true);

                    expect(await tooltip.getTooltipText()).toBe("Checking for update");

                    localFixture.componentInstance.isGuiUpdateInProgress.set(false);

                    expect(await tooltip.getTooltipText()).toBe("Check for update");
                });

                it("should reactively update icon rotation when isGuiUpdateInProgress signal changes", async (): Promise<void> => {
                    localFixture.componentInstance.isGuiUpdateInProgress.set(false);

                    let refreshIcon = localFixture.nativeElement.querySelector(
                        "div[versionInfo][data-test-gui-update] mat-icon",
                    );
                    expect(refreshIcon.classList.contains("rotating"), "progress is false").toBe(false);

                    localFixture.componentInstance.isGuiUpdateInProgress.set(true);
                    await localFixture.whenStable();

                    refreshIcon = localFixture.nativeElement.querySelector(
                        "div[versionInfo][data-test-gui-update] mat-icon",
                    );
                    expect(refreshIcon.classList.contains("rotating"), "progress is true").toBe(true);

                    localFixture.componentInstance.isGuiUpdateInProgress.set(false);
                    await localFixture.whenStable();

                    refreshIcon = localFixture.nativeElement.querySelector(
                        "div[versionInfo][data-test-gui-update] mat-icon",
                    );
                    expect(refreshIcon.classList.contains("rotating"), "progress is false again").toBe(false);
                });
            });
        });

        describe("firmware upload button", (): void => {
            it("should be enabled when connected", async (): Promise<void> => {
                fixture.componentRef.setInput("isConnected", true);
                await fixture.whenStable();

                const loader = TestbedHarnessEnvironment.loader(fixture);
                const uploadButton = await loader.getHarness(
                    MatButtonHarness.with({ iconName: "upload_file" }),
                );

                expect(await uploadButton.isDisabled()).toBe(false);
            });

            it("should be hidden when not connected", async (): Promise<void> => {
                fixture.componentRef.setInput("isConnected", false);
                await fixture.whenStable();

                const loader = TestbedHarnessEnvironment.loader(fixture);

                expect(
                    await loader.getHarnessOrNull(MatButtonHarness.with({ iconName: "upload_file" })),
                ).toBeNull();
            });
        });

        describe("firmware update button", (): void => {
            describe("when update is available for custom hardware", (): void => {
                beforeEach(async (): Promise<void> => {
                    isUpdateAvailableSignal.set(true);
                    fixture.componentRef.setInput("deviceInfo", {
                        ...mockDeviceInfo,
                        hardwareRevision: "custom",
                    });
                    fixture.componentRef.setInput("isConnected", true);
                    await fixture.whenStable();
                });

                it("should display firmware update link with deployed_code_update icon", (): void => {
                    const firmwareUpdateLink: HTMLAnchorElement | null =
                        fixture.nativeElement.querySelector(".erg-info a");

                    expect(firmwareUpdateLink).toBeTruthy();
                    expect(firmwareUpdateLink?.getAttribute("href")).toBe(
                        FirmwareUpdateManagerService.FIRMWARE_RELEASE_URL,
                    );
                    expect(firmwareUpdateLink?.querySelector("mat-icon")?.textContent?.trim()).toBe(
                        "deployed_code_update",
                    );
                });

                it("should not show refresh button", (): void => {
                    const refreshButton = Array.from<HTMLElement>(
                        fixture.nativeElement.querySelectorAll(".erg-info button mat-icon"),
                    ).filter((icon: HTMLElement): boolean => icon.textContent?.trim() === "refresh");

                    expect(refreshButton.length).toBe(0);
                });
            });

            describe("when update is available for supported hardware", (): void => {
                beforeEach(async (): Promise<void> => {
                    isUpdateAvailableSignal.set(true);
                    fixture.componentRef.setInput("deviceInfo", mockDeviceInfo);
                    fixture.componentRef.setInput("isConnected", true);
                    await fixture.whenStable();
                });

                it("should display update button with deployed_code_update icon", (): void => {
                    const updateIcon = Array.from<HTMLElement>(
                        fixture.nativeElement.querySelectorAll(".erg-info button mat-icon"),
                    ).find(
                        (icon: HTMLElement): boolean => icon.textContent?.trim() === "deployed_code_update",
                    );

                    expect(updateIcon).toBeTruthy();
                });

                it("should call onFirmwareUpdateClick when update button is clicked", (): void => {
                    vi.spyOn(component, "onFirmwareUpdateClick");

                    const updateButton: HTMLButtonElement | null = Array.from<HTMLElement>(
                        fixture.nativeElement.querySelectorAll(".erg-info button mat-icon"),
                    ).filter(
                        (icon: HTMLElement): boolean => icon.textContent?.trim() === "deployed_code_update",
                    )[0].parentElement as HTMLButtonElement;

                    updateButton?.click();

                    expect(component.onFirmwareUpdateClick).toHaveBeenCalled();
                });

                it("should not show GitHub link", (): void => {
                    const githubLink = fixture.nativeElement.querySelector(".erg-info a");

                    expect(githubLink).toBeFalsy();
                });
            });

            describe("when no update is available for supported hardware", (): void => {
                beforeEach(async (): Promise<void> => {
                    isUpdateAvailableSignal.set(false);
                    fixture.componentRef.setInput("deviceInfo", mockDeviceInfo);
                    fixture.componentRef.setInput("isConnected", true);
                    await fixture.whenStable();
                });

                it("should display reflash button with compare_arrows icon", (): void => {
                    const reflashButton = Array.from<HTMLElement>(
                        fixture.nativeElement.querySelectorAll(".erg-info button mat-icon"),
                    ).filter((icon: HTMLElement): boolean => icon.textContent?.trim() === "compare_arrows");

                    expect(reflashButton.length).toBeGreaterThan(0);
                });

                it("should call onFirmwareUpdateClick when reflash button is clicked", (): void => {
                    vi.spyOn(component, "onFirmwareUpdateClick");

                    const reflashButton: HTMLButtonElement | null = Array.from<HTMLElement>(
                        fixture.nativeElement.querySelectorAll(".erg-info button mat-icon"),
                    ).filter((icon: HTMLElement): boolean => icon.textContent?.trim() === "compare_arrows")[0]
                        .parentElement as HTMLButtonElement;

                    reflashButton?.click();

                    expect(component.onFirmwareUpdateClick).toHaveBeenCalled();
                });
            });

            it("should show firmware update buttons when connected", async (): Promise<void> => {
                fixture.componentRef.setInput("isConnected", true);
                await fixture.whenStable();

                const firmwareButtons: Array<HTMLElement> = Array.from<HTMLElement>(
                    fixture.nativeElement.querySelectorAll(".erg-info button, .erg-info a"),
                );

                expect(firmwareButtons.length).toBeGreaterThan(0);
            });

            it("should hide firmware update buttons when not connected", async (): Promise<void> => {
                fixture.componentRef.setInput("isConnected", false);
                await fixture.whenStable();

                const firmwareButtons: Array<HTMLElement> = Array.from<HTMLElement>(
                    fixture.nativeElement.querySelectorAll(
                        ".erg-info button:not([class*='upload']), .erg-info a",
                    ),
                );

                expect(firmwareButtons.length).toBe(0);
            });
        });

        describe("hardware revision display", (): void => {
            it("should show hardware revision span when hardwareRevision is defined", async (): Promise<void> => {
                fixture.componentRef.setInput("deviceInfo", mockDeviceInfo);
                await fixture.whenStable();

                const spans = fixture.nativeElement.querySelectorAll(
                    ".erg-info span",
                ) as NodeListOf<HTMLSpanElement>;
                const hardwareSpan = Array.from(spans).find(
                    (el: HTMLSpanElement): boolean =>
                        !!el.textContent && el.textContent.includes("Hardware:"),
                );

                expect(hardwareSpan).toBeDefined();
                expect(hardwareSpan?.textContent).toContain("Hardware: Rev 1");
            });

            it("should hide hardware revision span when hardwareRevision is undefined", async (): Promise<void> => {
                const deviceInfoWithoutHardware: IDeviceInformation = {
                    ...mockDeviceInfo,
                    hardwareRevision: undefined,
                };

                fixture.componentRef.setInput("deviceInfo", deviceInfoWithoutHardware);
                await fixture.whenStable();

                const spans = fixture.nativeElement.querySelectorAll(
                    ".erg-info span",
                ) as NodeListOf<HTMLSpanElement>;
                const hardwareSpan = Array.from(spans).find(
                    (el: HTMLSpanElement): boolean =>
                        !!el.textContent && el.textContent.includes("Hardware:"),
                );

                expect(hardwareSpan).toBeUndefined();
            });

            it("should hide hardware revision span when hardwareRevision is empty string", async (): Promise<void> => {
                const deviceInfoWithEmptyHardware: IDeviceInformation = {
                    ...mockDeviceInfo,
                    hardwareRevision: "",
                };

                fixture.componentRef.setInput("deviceInfo", deviceInfoWithEmptyHardware);
                await fixture.whenStable();

                const spans = fixture.nativeElement.querySelectorAll(
                    ".erg-info span",
                ) as NodeListOf<HTMLSpanElement>;
                const hardwareSpan = Array.from(spans).find(
                    (el: HTMLSpanElement): boolean =>
                        !!el.textContent && el.textContent.includes("Hardware:"),
                );

                expect(hardwareSpan).toBeUndefined();
            });
        });

        describe("heart rate monitor toggle options", (): void => {
            describe("when USB is available in navigator", (): void => {
                let localFixture: ComponentFixture<GeneralSettingsComponent>;
                let localLoader: HarnessLoader;

                beforeEach(async (): Promise<void> => {
                    vi.spyOn(navigator, "usb", "get").mockReturnValue({} as USB);

                    localFixture = createComponent(createFields());
                    localLoader = TestbedHarnessEnvironment.loader(localFixture);
                    await localFixture.whenStable();
                });

                afterEach((): void => {
                    vi.restoreAllMocks();
                });

                it("should have isAntSupported set to true", (): void => {
                    expect(localFixture.componentInstance.isAntSupported).toBe(true);
                });

                it("should display ANT option in heart rate monitor toggle group", async (): Promise<void> => {
                    const toggleGroup = await localLoader.getHarness(
                        MatButtonToggleGroupHarness.with({
                            selector: '[aria-labelledby="heart-rate-monitor-label"]',
                        }),
                    );

                    const toggles = await toggleGroup.getToggles();
                    const texts = await Promise.all(
                        toggles.map(async (t: MatButtonToggleHarness): Promise<string> =>
                            (await t.getText()).trim(),
                        ),
                    );

                    expect(texts).toContain("ANT");
                });

                it("should have three options in heart rate monitor toggle group", async (): Promise<void> => {
                    const toggleGroup = await localLoader.getHarness(
                        MatButtonToggleGroupHarness.with({
                            selector: '[aria-labelledby="heart-rate-monitor-label"]',
                        }),
                    );

                    const toggles = await toggleGroup.getToggles();
                    expect(toggles.length).toBe(3);

                    const texts = await Promise.all(
                        toggles.map(async (t: MatButtonToggleHarness): Promise<string> =>
                            (await t.getText()).trim(),
                        ),
                    );
                    expect(texts).toEqual(["Off", "BLE", "ANT"]);
                });
            });

            describe("when USB is not available in navigator", (): void => {
                let localFixture: ComponentFixture<GeneralSettingsComponent>;
                let localLoader: HarnessLoader;

                beforeEach(async (): Promise<void> => {
                    vi.spyOn(navigator, "usb", "get").mockReturnValue(undefined as unknown as USB);

                    localFixture = createComponent(createFields());
                    localLoader = TestbedHarnessEnvironment.loader(localFixture);
                    await localFixture.whenStable();
                });

                afterEach((): void => {
                    vi.restoreAllMocks();
                });

                it("should have isAntSupported set to false", (): void => {
                    expect(localFixture.componentInstance.isAntSupported).toBe(false);
                });

                it("should not display ANT option in heart rate monitor toggle group", async (): Promise<void> => {
                    const toggleGroup = await localLoader.getHarness(
                        MatButtonToggleGroupHarness.with({
                            selector: '[aria-labelledby="heart-rate-monitor-label"]',
                        }),
                    );

                    const toggles = await toggleGroup.getToggles();
                    const texts = await Promise.all(
                        toggles.map(async (t: MatButtonToggleHarness): Promise<string> =>
                            (await t.getText()).trim(),
                        ),
                    );

                    expect(texts).not.toContain("ANT");
                });

                it("should have only two options in heart rate monitor toggle group", async (): Promise<void> => {
                    const toggleGroup = await localLoader.getHarness(
                        MatButtonToggleGroupHarness.with({
                            selector: '[aria-labelledby="heart-rate-monitor-label"]',
                        }),
                    );

                    const toggles = await toggleGroup.getToggles();
                    expect(toggles.length).toBe(2);

                    const texts = await Promise.all(
                        toggles.map(async (t: MatButtonToggleHarness): Promise<string> =>
                            (await t.getText()).trim(),
                        ),
                    );
                    expect(texts).toEqual(["Off", "BLE"]);
                });
            });
        });

        it("should render auto-session toggle group", async (): Promise<void> => {
            await fixture.whenStable();
            fixture.detectChanges();
            const loader = TestbedHarnessEnvironment.loader(fixture);
            const toggleGroup = await loader.getHarness(
                MatButtonToggleGroupHarness.with({
                    selector: '[aria-labelledby="auto-session-label"]',
                }),
            );
            const toggles = await toggleGroup.getToggles();
            const texts = await Promise.all(
                toggles.map(async (toggle: MatButtonToggleHarness): Promise<string> =>
                    (await toggle.getText()).trim(),
                ),
            );
            expect(texts).toEqual(["Off", "On Start", "On Start & Pause"]);
        });

        it("should render auto-lap toggle group", async (): Promise<void> => {
            await fixture.whenStable();
            fixture.detectChanges();
            const loader = TestbedHarnessEnvironment.loader(fixture);
            const toggleGroup = await loader.getHarness(
                MatButtonToggleGroupHarness.with({
                    selector: '[aria-labelledby="auto-lap-label"]',
                }),
            );
            const toggles = await toggleGroup.getToggles();
            const texts = await Promise.all(
                toggles.map(async (toggle: MatButtonToggleHarness): Promise<string> =>
                    (await toggle.getText()).trim(),
                ),
            );
            expect(texts).toEqual(["Off", "Distance", "Time"]);
        });

        it("should show distance preset select when autoLap is distance", async (): Promise<void> => {
            await fixture.whenStable();
            fields.autoLap().value.set("distance");
            fixture.detectChanges();

            const loader = TestbedHarnessEnvironment.loader(fixture);
            const select = await loader.getHarness(MatSelectHarness.with({ selector: "#autoLapValue" }));
            await select.open();
            const options = await select.getOptions();
            const texts = await Promise.all(
                options.map(async (option: MatOptionHarness): Promise<string> =>
                    (await option.getText()).trim(),
                ),
            );
            expect(texts).toEqual(["200 m", "500 m", "1000 m", "2000 m", "5000 m", "10000 m"]);
        });

        it("should show time preset select when autoLap is time", async (): Promise<void> => {
            await fixture.whenStable();
            fields.autoLap().value.set("time");
            fixture.detectChanges();

            const loader = TestbedHarnessEnvironment.loader(fixture);
            const select = await loader.getHarness(MatSelectHarness.with({ selector: "#autoLapValue" }));
            await select.open();
            const options = await select.getOptions();
            const texts = await Promise.all(
                options.map(async (option: MatOptionHarness): Promise<string> =>
                    (await option.getText()).trim(),
                ),
            );
            expect(texts).toEqual(["1 min", "2 min", "5 min", "10 min", "15 min", "30 min"]);
        });

        it("should not show autoLapValue select when autoLap is off", async (): Promise<void> => {
            await fixture.whenStable();
            fields.autoLap().value.set("off");
            fixture.detectChanges();

            const loader = TestbedHarnessEnvironment.loader(fixture);
            const selects = await loader.getAllHarnesses(
                MatSelectHarness.with({ selector: "#autoLapValue" }),
            );
            expect(selects).toHaveLength(0);
        });
    });

    describe("as part of model creation", (): void => {
        it("should map device settings into the model", (): void => {
            const model = createGeneralSettingsModel(new Config().general, mockDeviceSettings);

            expect(model.bleMode).toBe(BleServiceFlag.CpsService);
            expect(model.logLevel).toBe(LogLevel.Info);
            expect(model.deltaTimeLogging).toBe(false);
            expect(model.logToSdCard).toBe(true);
        });

        it("should map config settings into the model", (): void => {
            const model = createGeneralSettingsModel(
                deepMerge(new Config().general, {
                    device: { heartRateMonitor: "ble" },
                    session: { autoSession: "off", autoLap: "time", autoLapValue: 5 },
                    intervalsIcu: { apiKey: "key", athleteId: "athlete", autoUploadEnabled: true },
                }),
                mockDeviceSettings,
            );

            expect(model.heartRateMonitor).toBe("ble");
            expect(model.autoSession).toBe("off");
            expect(model.autoLap).toBe("time");
            expect(model.autoLapValue).toBe(5);
            expect(model.intervalsApiKey).toBe("key");
            expect(model.intervalsAthleteId).toBe("athlete");
            expect(model.intervalsAutoUpload).toBe(true);
        });

        it("should fall back to false for logging flags the firmware does not report", (): void => {
            const model = createGeneralSettingsModel(new Config().general, {
                ...mockDeviceSettings,
                logDeltaTimes: undefined,
                logToSdCard: undefined,
            });

            expect(model.deltaTimeLogging).toBe(false);
            expect(model.logToSdCard).toBe(false);
        });
    });

    describe("as part of schema validation", (): void => {
        it("should accept every bleMode option", (): void => {
            fields.bleMode().value.set(BleServiceFlag.FtmsService);

            expect(fields.bleMode().valid()).toBe(true);
        });

        it("should accept log levels within bounds", (): void => {
            fields.logLevel().value.set(LogLevel.Silent);

            expect(fields.logLevel().valid()).toBe(true);

            fields.logLevel().value.set(LogLevel.Verbose);

            expect(fields.logLevel().valid()).toBe(true);
        });

        it("should reject a log level above the maximum", (): void => {
            fields.logLevel().value.set(10 as LogLevel);

            expect(fields.logLevel().valid()).toBe(false);
            expect(fields.logLevel().errors()[0].kind).toBe("max");
        });

        // material only projects mat-error once the control reports an error state, which needs the field touched
        it("should render the log level error", async (): Promise<void> => {
            fields.logLevel().value.set(10 as LogLevel);
            fields.logLevel().markAsTouched();
            fixture.detectChanges();
            await fixture.whenStable();
            fixture.detectChanges();

            const error: HTMLElement = fixture.nativeElement.querySelector("mat-error");

            expect(error.textContent?.trim()).toBe("Invalid value");
        });

        it("should mark autoLapValue required only while auto lap is on", (): void => {
            expect(fields.autoLapValue().required()).toBe(false);

            fields.autoLap().value.set("distance");

            expect(fields.autoLapValue().required()).toBe(true);
        });
    });

    describe("as part of field availability", (): void => {
        describe("when connected", (): void => {
            it("should enable the fields the firmware reports", (): void => {
                expect(fields.logToSdCard().disabled()).toBe(false);
                expect(fields.deltaTimeLogging().disabled()).toBe(false);
                expect(fields.bleMode().disabled()).toBe(false);
                expect(fields.logLevel().disabled()).toBe(false);
            });

            it("should disable logging fields the firmware does not report", (): void => {
                const partialFirmwareFields = createFields(new Config().general, {
                    ...mockDeviceSettings,
                    logToSdCard: undefined,
                    logDeltaTimes: undefined,
                });

                expect(partialFirmwareFields.logToSdCard().disabled()).toBe(true);
                expect(partialFirmwareFields.deltaTimeLogging().disabled()).toBe(true);
            });
        });

        describe("when not connected", (): void => {
            let disconnectedFields: GeneralSettingsFields;

            beforeEach((): void => {
                disconnectedFields = createFields(new Config().general, mockDeviceSettings, false);
            });

            it("should disable every device backed field", (): void => {
                expect(disconnectedFields.bleMode().disabled()).toBe(true);
                expect(disconnectedFields.logLevel().disabled()).toBe(true);
                expect(disconnectedFields.deltaTimeLogging().disabled()).toBe(true);
                expect(disconnectedFields.logToSdCard().disabled()).toBe(true);
            });

            it("should keep the config backed fields editable", (): void => {
                expect(disconnectedFields.heartRateMonitor().disabled()).toBe(false);
                expect(disconnectedFields.autoSession().disabled()).toBe(false);
                expect(disconnectedFields.autoLap().disabled()).toBe(false);
            });
        });
    });

    describe("onAutoLapModeChange method", (): void => {
        it("should preset a distance when switching to distance", (): void => {
            fields.autoLapValue().value.set(5);

            component.onAutoLapModeChange("distance");

            expect(fields.autoLapValue().value()).toBe(500);
            expect(fields.autoLapValue().dirty()).toBe(true);
        });

        it("should preset a duration when switching to time", (): void => {
            component.onAutoLapModeChange("time");

            expect(fields.autoLapValue().value()).toBe(5);
            expect(fields.autoLapValue().dirty()).toBe(true);
        });

        it("should leave the value alone when switching off", (): void => {
            component.onAutoLapModeChange("off");

            expect(fields.autoLapValue().value()).toBe(500);
            expect(fields.autoLapValue().dirty()).toBe(false);
        });
    });

    describe("checkForUpdates method", (): void => {
        it("should exist and be callable", async (): Promise<void> => {
            expect(component.checkForUpdates).toBeDefined();
            await expect(component.checkForUpdates()).resolves.not.toThrow();
        });

        it("should not call swUpdate.checkForUpdate when service worker is disabled", async (): Promise<void> => {
            vi.spyOn(mockSwUpdate, "isEnabled", "get").mockReturnValue(false);

            await component.checkForUpdates();

            expect(mockSwUpdate.checkForUpdate).not.toHaveBeenCalled();
            expect(component.isGuiUpdateInProgress()).toBe(false);
        });

        describe("when service worker is enabled", (): void => {
            beforeEach((): void => {
                vi.spyOn(mockSwUpdate, "isEnabled", "get").mockReturnValue(true);
            });

            it("should set isGuiUpdateInProgress to true before checking for updates", async (): Promise<void> => {
                expect(component.isGuiUpdateInProgress()).toBe(false);

                const checkPromise = component.checkForUpdates();
                expect(component.isGuiUpdateInProgress()).toBe(true);

                await checkPromise;
                expect(component.isGuiUpdateInProgress()).toBe(false);
                expect(mockSwUpdate.checkForUpdate).toHaveBeenCalled();
            });

            it("should set isGuiUpdateInProgress to false after update check completes", async (): Promise<void> => {
                vi.mocked(mockSwUpdate.checkForUpdate).mockResolvedValue(true);

                await component.checkForUpdates();

                expect(component.isGuiUpdateInProgress()).toBe(false);
                expect(mockSwUpdate.checkForUpdate).toHaveBeenCalled();
            });

            it("should return early if update is already in progress", async (): Promise<void> => {
                component.isGuiUpdateInProgress.set(true);

                await component.checkForUpdates();

                expect(mockSwUpdate.checkForUpdate).not.toHaveBeenCalled();
                expect(component.isGuiUpdateInProgress()).toBe(true);
            });

            it("should reset isGuiUpdateInProgress even if update check fails", async (): Promise<void> => {
                vi.mocked(mockSwUpdate.checkForUpdate).mockRejectedValue(new Error("Update check failed"));

                await expect(component.checkForUpdates()).rejects.toThrow();
                expect(component.isGuiUpdateInProgress()).toBe(false);
            });
        });
    });

    describe("otaUpdate method", (): void => {
        const createInputWithFiles = (files: Array<File> | null): HTMLInputElement => {
            const input = document.createElement("input");
            Object.defineProperty(input, "files", {
                value: files
                    ? {
                          0: files[0],
                          length: files.length,
                          item: (i: number): File => files[i],
                          [Symbol.iterator]: function* (): IterableIterator<File> {
                              for (let i = 0; i < files.length; i++) yield files[i];
                          },
                      }
                    : null,
                writable: true,
            });

            return input;
        };

        it("should open OTA dialog when file is provided", (): void => {
            const mockFile = new File(["test content"], "firmware.bin", {
                type: "application/octet-stream",
            });
            const input = createInputWithFiles([mockFile]);
            const mockEvent = { currentTarget: input } as unknown as Event;

            component.otaUpdate(mockEvent);

            expect(mockMatDialog.open).toHaveBeenCalledWith(OtaDialogComponent, {
                autoFocus: false,
                disableClose: true,
                data: {
                    firmwareSize: mockFile.size / 1000,
                    file: mockFile,
                },
            });
        });

        it("should return early when no files provided", (): void => {
            const input = createInputWithFiles(null);
            const mockEvent = { currentTarget: input } as unknown as Event;

            component.otaUpdate(mockEvent);

            expect(mockMatDialog.open).not.toHaveBeenCalled();
        });

        it("should handle large file sizes correctly", (): void => {
            const largeFile = new File(["x".repeat(2000000)], "large-firmware.bin");
            const input = createInputWithFiles([largeFile]);
            const mockEvent = { currentTarget: input } as unknown as Event;

            component.otaUpdate(mockEvent);

            expect(mockMatDialog.open).toHaveBeenCalledWith(OtaDialogComponent, {
                autoFocus: false,
                disableClose: true,
                data: {
                    firmwareSize: largeFile.size / 1000,
                    file: largeFile,
                },
            });
        });
    });

    describe("onFirmwareUpdateClick method", (): void => {
        it("should call openFirmwareSelector with hardware revision", async (): Promise<void> => {
            fixture.componentRef.setInput("deviceInfo", mockDeviceInfo);
            await fixture.whenStable();

            await component.onFirmwareUpdateClick();

            expect(mockFirmwareUpdateManagerService.openFirmwareSelector).toHaveBeenCalledWith("Rev 1");
        });

        it("should not call openFirmwareSelector when hardware revision is undefined", async (): Promise<void> => {
            fixture.componentRef.setInput("deviceInfo", {
                ...mockDeviceInfo,
                hardwareRevision: undefined,
            });
            await fixture.whenStable();

            await component.onFirmwareUpdateClick();

            expect(mockFirmwareUpdateManagerService.openFirmwareSelector).not.toHaveBeenCalled();
        });

        it("should handle empty hardware revision", async (): Promise<void> => {
            fixture.componentRef.setInput("deviceInfo", {
                ...mockDeviceInfo,
                hardwareRevision: "",
            });
            await fixture.whenStable();

            await component.onFirmwareUpdateClick();

            expect(mockFirmwareUpdateManagerService.openFirmwareSelector).not.toHaveBeenCalled();
        });
    });

    describe("isSupportedDevice computed signal", (): void => {
        it("should return true for supported hardware revision", async (): Promise<void> => {
            fixture.componentRef.setInput("deviceInfo", mockDeviceInfo);
            await fixture.whenStable();

            expect(component.isSupportedDevice()).toBe(true);
        });

        it("should return false for custom hardware", async (): Promise<void> => {
            fixture.componentRef.setInput("deviceInfo", {
                ...mockDeviceInfo,
                hardwareRevision: "custom",
            });
            await fixture.whenStable();

            expect(component.isSupportedDevice()).toBe(false);
        });

        it("should return false for CUSTOM in uppercase", async (): Promise<void> => {
            fixture.componentRef.setInput("deviceInfo", {
                ...mockDeviceInfo,
                hardwareRevision: "CUSTOM",
            });
            await fixture.whenStable();

            expect(component.isSupportedDevice()).toBe(false);
        });

        it("should return false when hardware revision is undefined", async (): Promise<void> => {
            fixture.componentRef.setInput("deviceInfo", {
                ...mockDeviceInfo,
                hardwareRevision: undefined,
            });
            await fixture.whenStable();

            expect(component.isSupportedDevice()).toBe(false);
        });

        it("should return false for mixed case 'Custom' hardware", async (): Promise<void> => {
            fixture.componentRef.setInput("deviceInfo", {
                ...mockDeviceInfo,
                hardwareRevision: "Custom",
            });
            await fixture.whenStable();

            expect(component.isSupportedDevice()).toBe(false);
        });
    });

    describe("as part of edge cases & robustness handling", (): void => {
        it("should handle otaUpdate with invalid input element", (): void => {
            const mockEvent = {
                currentTarget: null,
            } as Event;

            component.otaUpdate(mockEvent);

            expect(mockMatDialog.open).not.toHaveBeenCalled();
        });

        it("should handle otaUpdate with non-HTMLInputElement", (): void => {
            const mockEvent = {
                currentTarget: document.createElement("div"),
            } as unknown as Event;

            component.otaUpdate(mockEvent);

            expect(mockMatDialog.open).not.toHaveBeenCalled();
        });
    });

    describe("Intervals.icu settings", (): void => {
        describe("as part of model creation", (): void => {
            it("should initialize the intervals fields from config", (): void => {
                expect(fields.intervalsApiKey().value()).toBe("");
                expect(fields.intervalsAthleteId().value()).toBe("");
            });

            it("should initialize with a non-empty API key when config has one", (): void => {
                const configuredFields = createFields(
                    deepMerge(new Config().general, { intervalsIcu: { apiKey: "existing-key" } }),
                );

                expect(configuredFields.intervalsApiKey().value()).toBe("existing-key");
            });
        });
        describe("API key visibility toggle", (): void => {
            it("should start with API key hidden as password type", async (): Promise<void> => {
                await fixture.whenStable();

                const apiKeyInput: HTMLInputElement = fixture.nativeElement.querySelector("#intervalsApiKey");

                expect(apiKeyInput.type).toBe("password");
            });

            it("should show API key as text after clicking visibility toggle", async (): Promise<void> => {
                await fixture.whenStable();

                const toggleButton: HTMLButtonElement = fixture.nativeElement.querySelector(
                    '[aria-label="Show API key"]',
                );
                toggleButton.click();
                fixture.detectChanges();

                const apiKeyInput: HTMLInputElement = fixture.nativeElement.querySelector("#intervalsApiKey");

                expect(apiKeyInput.type).toBe("text");
            });

            it("should toggle back to password type after second click", async (): Promise<void> => {
                await fixture.whenStable();

                const showButton: HTMLButtonElement = fixture.nativeElement.querySelector(
                    '[aria-label="Show API key"]',
                );
                showButton.click();
                fixture.detectChanges();

                const hideButton: HTMLButtonElement = fixture.nativeElement.querySelector(
                    '[aria-label="Hide API key"]',
                );
                hideButton.click();
                fixture.detectChanges();

                const apiKeyInput: HTMLInputElement = fixture.nativeElement.querySelector("#intervalsApiKey");

                expect(apiKeyInput.type).toBe("password");
            });
        });

        describe("athlete ID visibility toggle", (): void => {
            it("should start with athlete ID section hidden", async (): Promise<void> => {
                await fixture.whenStable();

                const athleteIdInput = fixture.nativeElement.querySelector("#intervalsAthleteId");

                expect(athleteIdInput).toBeNull();
            });

            it("should show athlete ID section after clicking the person toggle button", async (): Promise<void> => {
                await fixture.whenStable();

                const toggleButton: HTMLButtonElement = fixture.nativeElement.querySelector(
                    '[aria-label="Show athlete ID field"]',
                );
                toggleButton.click();
                fixture.detectChanges();

                const athleteIdInput = fixture.nativeElement.querySelector("#intervalsAthleteId");

                expect(athleteIdInput).toBeTruthy();
            });

            it("should hide athlete ID section after clicking the toggle button again", async (): Promise<void> => {
                await fixture.whenStable();

                const showButton: HTMLButtonElement = fixture.nativeElement.querySelector(
                    '[aria-label="Show athlete ID field"]',
                );
                showButton.click();
                fixture.detectChanges();

                const hideButton: HTMLButtonElement = fixture.nativeElement.querySelector(
                    '[aria-label="Hide athlete ID field"]',
                );
                hideButton.click();
                fixture.detectChanges();

                const athleteIdInput = fixture.nativeElement.querySelector("#intervalsAthleteId");

                expect(athleteIdInput).toBeNull();
            });
        });

        describe("auto-upload toggle disabled state", (): void => {
            it("should be disabled when API key is empty", (): void => {
                expect(fields.intervalsAutoUpload().disabled()).toBe(true);
            });

            it("should be enabled when API key has value", (): void => {
                const configuredFields = createFields(
                    deepMerge(new Config().general, { intervalsIcu: { apiKey: "my-key" } }),
                );

                expect(configuredFields.intervalsAutoUpload().disabled()).toBe(false);
            });

            it("should become enabled when API key is entered", (): void => {
                fields.intervalsApiKey().value.set("new-key");

                expect(fields.intervalsAutoUpload().disabled()).toBe(false);
            });

            it("should become disabled when API key is cleared", (): void => {
                const configuredFields = createFields(
                    deepMerge(new Config().general, { intervalsIcu: { apiKey: "my-key" } }),
                );

                configuredFields.intervalsApiKey().value.set("");

                expect(configuredFields.intervalsAutoUpload().disabled()).toBe(true);
            });

            it("should stay disabled on a disconnected device when API key is empty", (): void => {
                const disconnectedFields = createFields(new Config().general, mockDeviceSettings, false);

                expect(disconnectedFields.intervalsAutoUpload().disabled()).toBe(true);
            });
        });
    });
});
