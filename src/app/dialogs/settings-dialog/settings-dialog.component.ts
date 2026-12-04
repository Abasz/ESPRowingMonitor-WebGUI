import { AsyncPipe } from "@angular/common";
import {
    ChangeDetectionStrategy,
    Component,
    computed,
    inject,
    signal,
    Signal,
    WritableSignal,
} from "@angular/core";
import { takeUntilDestroyed } from "@angular/core/rxjs-interop";
import { apply, FieldTree, form, SchemaFn, SchemaPathTree } from "@angular/forms/signals";
import { MatButton } from "@angular/material/button";
import {
    MAT_BUTTON_TOGGLE_DEFAULT_OPTIONS,
    MatButtonToggleDefaultOptions,
} from "@angular/material/button-toggle";
import {
    MAT_DIALOG_DATA,
    MatDialog,
    MatDialogActions,
    MatDialogContent,
    MatDialogRef,
    MatDialogTitle,
} from "@angular/material/dialog";
import { MatSnackBar } from "@angular/material/snack-bar";
import { MatTab, MatTabGroup } from "@angular/material/tabs";
import { firstValueFrom, map, Observable, take } from "rxjs";

import { IDeviceInformation } from "../../../common/ble.interfaces";
import { IDisplayConfig, IErgConnectionStatus, IRowerSettings } from "../../../common/common.interfaces";
import { ConfigManagerService } from "../../../common/services/config-manager.service";
import { DataRecorderService } from "../../../common/services/data-recorder.service";
import { ErgConnectionService } from "../../../common/services/ergometer/erg-connection.service";
import { ErgSettingsService } from "../../../common/services/ergometer/erg-settings.service";
import { RowingProfileService } from "../../../common/services/rowing-profile.service";
import { UtilsService } from "../../../common/services/utils.service";
import { SnackBarConfirmComponent } from "../../../common/snack-bar-confirm/snack-bar-confirm.component";
import { BulkUploadProgressDialogComponent } from "../bulk-upload-dialog/bulk-upload-progress-dialog.component";
import {
    BulkUploadPromptDialogComponent,
    BulkUploadPromptResult,
} from "../bulk-upload-dialog/bulk-upload-prompt-dialog.component";
import {
    ExportProfileDialogComponent,
    ExportProfileDialogResult,
} from "../export-profile-dialog/export-profile-dialog.component";

import {
    createDisplaySettingsModel,
    DisplaySettingsComponent,
    displaySettingsSchema,
} from "./display-settings/display-settings.component";
import {
    createGeneralSettingsModel,
    GeneralSettingsComponent,
    generalSettingsSchema,
    IGeneralSettingsModel,
} from "./general-settings/general-settings.component";
import {
    createRowingSettingsModel,
    IRowingSettingsModel,
    RowingSettingsComponent,
    RowingSettingsFields,
    rowingSettingsSchema,
} from "./rower-settings/rowing-settings.component";
import { SettingsExportService } from "./settings-export.service";

interface ISettingsDialogData {
    rowerSettings: IRowerSettings;
    ergConnectionStatus: IErgConnectionStatus;
    deviceInfo: IDeviceInformation;
}

enum SettingsTab {
    General = 0,
    Display = 1,
    Rowing = 2,
}

interface ISettingsModel {
    general: IGeneralSettingsModel;
    display: IDisplayConfig;
    rowing: IRowingSettingsModel;
}

const settingsSchema =
    (data: ISettingsDialogData): SchemaFn<ISettingsModel> =>
    (schemaPath: SchemaPathTree<ISettingsModel>): void => {
        apply(
            schemaPath.general,
            generalSettingsSchema({
                isConnected: data.ergConnectionStatus.status === "connected",
                isDeltaTimeLoggingSupported: data.rowerSettings.generalSettings.logDeltaTimes !== undefined,
                isLogToSdCardSupported: data.rowerSettings.generalSettings.logToSdCard !== undefined,
            }),
        );
        apply(schemaPath.display, displaySettingsSchema);
        apply(
            schemaPath.rowing,
            rowingSettingsSchema({
                isConnected: data.ergConnectionStatus.status === "connected",
                isRuntimeSettingsEnabled:
                    data.rowerSettings.generalSettings.isRuntimeSettingsEnabled === true,
                isCompiledWithDouble: data.rowerSettings.generalSettings.isCompiledWithDouble === true,
            }),
        );
    };

@Component({
    selector: "app-settings-dialog",
    templateUrl: "./settings-dialog.component.html",
    styleUrls: ["./settings-dialog.component.scss"],
    changeDetection: ChangeDetectionStrategy.OnPush,
    providers: [
        SettingsExportService,
        {
            provide: MAT_BUTTON_TOGGLE_DEFAULT_OPTIONS,
            useValue: { hideSingleSelectionIndicator: true } satisfies MatButtonToggleDefaultOptions,
        },
    ],
    imports: [
        MatDialogTitle,
        MatDialogContent,
        MatDialogActions,
        MatButton,
        MatTab,
        MatTabGroup,
        GeneralSettingsComponent,
        DisplaySettingsComponent,
        RowingSettingsComponent,
        AsyncPipe,
    ],
})
export class SettingsDialogComponent {
    private readonly dialogRef: MatDialogRef<SettingsDialogComponent> =
        inject<MatDialogRef<SettingsDialogComponent>>(MatDialogRef);
    private readonly utils: UtilsService = inject(UtilsService);
    private readonly configManager: ConfigManagerService = inject(ConfigManagerService);
    private readonly dataRecorder: DataRecorderService = inject(DataRecorderService);
    private readonly ergSettingsService: ErgSettingsService = inject(ErgSettingsService);
    private readonly ergConnectionService: ErgConnectionService = inject(ErgConnectionService);
    private readonly snackBar: MatSnackBar = inject(MatSnackBar);
    private readonly dialog: MatDialog = inject(MatDialog);
    private readonly settingsExportService: SettingsExportService = inject(SettingsExportService);
    private readonly rowingProfileService: RowingProfileService = inject(RowingProfileService);
    readonly data: ISettingsDialogData = inject<ISettingsDialogData>(MAT_DIALOG_DATA);

    readonly SettingsTab: typeof SettingsTab = SettingsTab;

    readonly isRowingProfileLoaded: WritableSignal<boolean> = signal<boolean>(false);

    readonly settingsModel: WritableSignal<ISettingsModel> = signal<ISettingsModel>({
        general: createGeneralSettingsModel(
            this.configManager.getGroup("general"),
            this.data.rowerSettings.generalSettings,
        ),
        display: createDisplaySettingsModel(this.configManager.getGroup("display")),
        rowing: createRowingSettingsModel(this.data.rowerSettings.rowingSettings),
    });
    readonly settingsForm: FieldTree<ISettingsModel> = form(this.settingsModel, settingsSchema(this.data));

    readonly isSaveButtonEnabled: Signal<boolean> = computed((): boolean => {
        const currentTab = this.currentTabIndex();
        const isGeneralFormSaveable = this.isGeneralFormSaveable();
        const isDisplayFormSaveable = this.isDisplayFormSaveable();
        const isRowingFormSaveable = this.isRowingFormSaveable();

        return (
            (currentTab === SettingsTab.General && isGeneralFormSaveable) ||
            (currentTab === SettingsTab.Display && isDisplayFormSaveable) ||
            (currentTab === SettingsTab.Rowing && isRowingFormSaveable)
        );
    });

    readonly breakPoints$: Observable<boolean> = this.utils
        .breakpointHelper([[599, "max"]])
        .pipe(map((value: { [key: string]: boolean }): boolean => value.maxW599));

    readonly currentTabIndex: WritableSignal<number> = signal<number>(0);

    private readonly isRowingFormSaveable: Signal<boolean> = computed(
        (): boolean =>
            // a disabled tree skips validation and reports valid, so it has to be excluded explicitly
            !this.settingsForm.rowing().disabled() &&
            this.settingsForm.rowing().valid() &&
            (this.settingsForm.rowing().dirty() || this.isRowingProfileLoaded()),
    );
    private readonly isGeneralFormSaveable: Signal<boolean> = computed(
        (): boolean => this.settingsForm.general().valid() && this.settingsForm.general().dirty(),
    );
    private readonly isDisplayFormSaveable: Signal<boolean> = computed(
        (): boolean => this.settingsForm.display().valid() && this.settingsForm.display().dirty(),
    );

    private readonly hasUnsavedChanges: Signal<boolean> = computed(
        (): boolean =>
            this.settingsForm.general().dirty() ||
            this.settingsForm.display().dirty() ||
            this.settingsForm.rowing().dirty() ||
            this.isRowingProfileLoaded(),
    );

    private readonly previousApiKey: string = this.configManager.getGroup("general").intervalsIcu.apiKey;

    private isSaving: boolean = false;

    constructor() {
        this.breakPoints$.pipe(takeUntilDestroyed()).subscribe((isSmallScreen: boolean): void => {
            if (isSmallScreen) {
                this.dialogRef.updateSize("95vw");

                return;
            }

            this.dialogRef.updateSize("100%");
        });

        this.dialogRef.disableClose = true;
        this.dialogRef
            .backdropClick()
            .pipe(takeUntilDestroyed())
            .subscribe((): Promise<void> => this.handleDialogClose());
        this.dialogRef
            .keydownEvents()
            .pipe(takeUntilDestroyed())
            .subscribe(async (event: KeyboardEvent): Promise<void> => {
                if (event.key === "Escape") {
                    await this.handleDialogClose();
                }
            });
    }

    async saveSettings(): Promise<void> {
        if (this.isSaving) {
            return;
        }

        this.isSaving = true;

        try {
            const currentTabIndex = this.currentTabIndex();
            const tabsWithChanges = this.getSaveableTabLabels(currentTabIndex);

            if (tabsWithChanges.length > 0 && (await this.showSaveConfirmation(tabsWithChanges))) {
                await this.saveGeneralSettings();
                this.saveDisplaySettings();
                await this.saveRowingSettings();
            } else {
                await this.saveCurrentTabSettings(currentTabIndex);
            }

            this.dialogRef.close();
        } finally {
            this.isSaving = false;
        }
    }

    onTabChange(newTabIndex: SettingsTab): void {
        this.currentTabIndex.set(newTabIndex);
    }

    async exportProfile(): Promise<void> {
        if (this.settingsForm.rowing().invalid()) {
            return;
        }

        const result = await firstValueFrom(
            this.dialog
                .open<ExportProfileDialogComponent, void, ExportProfileDialogResult>(
                    ExportProfileDialogComponent,
                    { width: "360px", maxWidth: "95vw" },
                )
                .afterClosed(),
        );

        if (!result) {
            return;
        }

        await this.settingsExportService.exportRowerProfile(
            this.settingsForm.rowing().value(),
            result.deviceName,
            result.modelNumber,
        );
    }

    async handleDialogClose(): Promise<void> {
        if (
            !this.hasUnsavedChanges() ||
            (await firstValueFrom(
                this.snackBar
                    .openFromComponent(SnackBarConfirmComponent, {
                        duration: undefined,
                        data: {
                            text: "You have unsaved changes. Close without saving?",
                            cancel: "No",
                        },
                    })
                    .onAction()
                    .pipe(map((): boolean => true)),
                { defaultValue: false },
            ))
        ) {
            this.dialogRef.close();
        }
    }

    private async saveGeneralSettings(): Promise<void> {
        const general = this.settingsForm.general;

        if (general.logLevel().dirty()) {
            await this.ergSettingsService.changeLogLevel(general.logLevel().value());
        }

        if (general.deltaTimeLogging().dirty()) {
            await this.ergSettingsService.changeDeltaTimeLogging(general.deltaTimeLogging().value());
        }

        if (general.logToSdCard().dirty()) {
            await this.ergSettingsService.changeLogToSdCard(general.logToSdCard().value());
        }

        if (general.bleMode().dirty()) {
            await this.ergSettingsService.changeBleServiceType(general.bleMode().value());
        }

        if (general.heartRateMonitor().dirty()) {
            this.configManager.setGroup("general", {
                device: {
                    ...this.configManager.getGroup("general").device,
                    heartRateMonitor: general.heartRateMonitor().value(),
                },
            });
        }

        if (general.autoSession().dirty()) {
            this.configManager.setGroup("general", {
                session: {
                    ...this.configManager.getGroup("general").session,
                    autoSession: general.autoSession().value(),
                },
            });
        }

        if (general.autoLap().dirty() || general.autoLapValue().dirty()) {
            this.configManager.setGroup("general", {
                session: {
                    ...this.configManager.getGroup("general").session,
                    autoLap: general.autoLap().value(),
                    autoLapValue: general.autoLapValue().value(),
                },
            });
        }

        if (
            general.intervalsApiKey().dirty() ||
            general.intervalsAthleteId().dirty() ||
            general.intervalsAutoUpload().dirty()
        ) {
            const apiKey = general.intervalsApiKey().value();
            const hasApiKeyChanged = apiKey !== "" && apiKey !== this.previousApiKey;

            this.configManager.setGroup("general", {
                intervalsIcu: {
                    apiKey,
                    athleteId: general.intervalsAthleteId().value(),
                    autoUploadEnabled: general.intervalsAutoUpload().value(),
                },
            });

            if (!hasApiKeyChanged || !(await this.dataRecorder.hasSessions())) {
                return;
            }

            this.dialogRef
                .afterClosed()
                .pipe(take(1))
                // eslint-disable-next-line rxjs-angular/prefer-takeuntil -- overlayRef.dispose() fires before afterClosed() emits, so takeUntilDestroyed would unsubscribe too early take(1) takes care of completing the observable after the first emission which on close
                .subscribe((): void => {
                    void this.openBulkUploadFlow(this.previousApiKey === "");
                });
        }
    }

    private async saveRowingSettings(): Promise<void> {
        const rowing = this.settingsForm.rowing;
        const isProfileLoaded = this.isRowingProfileLoaded();

        if (isProfileLoaded || rowing.machineSettings().dirty()) {
            await this.ergSettingsService.changeMachineSettings(rowing.machineSettings().value());
        }

        await this.handleSensorAndDragSettings(rowing, isProfileLoaded);

        if (isProfileLoaded || rowing.strokeDetectionSettings().dirty()) {
            await this.ergSettingsService.changeStrokeSettings(rowing.strokeDetectionSettings().value());
        }

        if (isProfileLoaded || rowing().dirty()) {
            await this.ergSettingsService.restartDevice();
            await this.ergConnectionService.reconnect();
        }

        if (rowing().dirty()) {
            this.rowingProfileService.saveAsCustomProfile(rowing().value());
        }
    }

    private saveDisplaySettings(): void {
        const display = this.settingsForm.display;

        if (!display().dirty()) {
            return;
        }

        this.configManager.setGroup("display", display().value());
    }

    private async saveCurrentTabSettings(currentTabIndex: number): Promise<void> {
        switch (currentTabIndex) {
            case SettingsTab.General:
                await this.saveGeneralSettings();
                break;
            case SettingsTab.Display:
                this.saveDisplaySettings();
                break;
            case SettingsTab.Rowing:
                await this.saveRowingSettings();
                break;
            default:
                throw new Error(`Invalid tab index: ${currentTabIndex}`);
        }
    }

    private async handleSensorAndDragSettings(
        rowing: RowingSettingsFields,
        isProfileLoaded: boolean,
    ): Promise<void> {
        const isSensorSettingsDirty = isProfileLoaded || rowing.sensorSignalSettings().dirty();
        const isDragSettingsDirty = isProfileLoaded || rowing.dragFactorSettings().dirty();

        if (!isSensorSettingsDirty && !isDragSettingsDirty) {
            return;
        }

        const newSensorSettings = rowing.sensorSignalSettings().value();
        const newDragSettings = rowing.dragFactorSettings().value();

        const isRotationDebounceIncreased =
            newSensorSettings.rotationDebounceTime >
            this.data.rowerSettings.rowingSettings.sensorSignalSettings.rotationDebounceTime;
        const isMaxDragFactorRecoveryPeriodIncreased =
            newDragSettings.maxDragFactorRecoveryPeriod >
            this.data.rowerSettings.rowingSettings.dragFactorSettings.maxDragFactorRecoveryPeriod;

        if (isRotationDebounceIncreased && isMaxDragFactorRecoveryPeriodIncreased) {
            await this.ergSettingsService.changeSensorSignalSettings(newSensorSettings);
            await this.ergSettingsService.changeDragFactorSettings(newDragSettings);

            return;
        }

        if (isDragSettingsDirty) {
            await this.ergSettingsService.changeDragFactorSettings(newDragSettings);
        }

        if (isSensorSettingsDirty) {
            await this.ergSettingsService.changeSensorSignalSettings(newSensorSettings);
        }
    }

    private async openBulkUploadFlow(isFirstSetup: boolean): Promise<void> {
        const promptResult = await firstValueFrom(
            this.dialog
                .open<BulkUploadPromptDialogComponent, { isFirstSetup: boolean }, BulkUploadPromptResult>(
                    BulkUploadPromptDialogComponent,
                    { data: { isFirstSetup }, disableClose: true },
                )
                .afterClosed(),
        );

        if (!promptResult || promptResult === "skip") {
            return;
        }

        this.dialog.open<BulkUploadProgressDialogComponent, { resetTracking: boolean }>(
            BulkUploadProgressDialogComponent,
            { data: { resetTracking: promptResult === "upload-all-reset" }, disableClose: true },
        );
    }

    private showSaveConfirmation(tabsWithChanges: Array<string>): Promise<boolean> {
        const changedTabsText = this.buildChangedTabsText(tabsWithChanges);

        return firstValueFrom(
            this.snackBar
                .openFromComponent(SnackBarConfirmComponent, {
                    duration: undefined,
                    data: {
                        text: changedTabsText,
                        cancel: "No",
                    },
                })
                .onAction()
                .pipe(map((): boolean => true)),
            { defaultValue: false },
        );
    }

    private getSaveableTabLabels(currentTabIndex: number): Array<string> {
        const tabsWithChanges: Array<string> = [];

        if (currentTabIndex !== SettingsTab.General && this.isGeneralFormSaveable()) {
            tabsWithChanges.push("General");
        }

        if (currentTabIndex !== SettingsTab.Display && this.isDisplayFormSaveable()) {
            tabsWithChanges.push("Display");
        }

        if (currentTabIndex !== SettingsTab.Rowing && this.isRowingFormSaveable()) {
            tabsWithChanges.push("Rowing");
        }

        return tabsWithChanges;
    }

    private buildChangedTabsText(tabsWithChanges: Array<string>): string {
        if (tabsWithChanges.length === 1) {
            return `${tabsWithChanges[0]} tab has changes, save those too?`;
        }

        if (tabsWithChanges.length === 2) {
            return `${tabsWithChanges[0]} and ${tabsWithChanges[1]} tabs have changes, save those too?`;
        }

        const leadingTabs = tabsWithChanges.slice(0, -1).join(", ");
        const lastTab = tabsWithChanges[tabsWithChanges.length - 1];

        return `${leadingTabs}, and ${lastTab} tabs have changes, save those too?`;
    }
}
