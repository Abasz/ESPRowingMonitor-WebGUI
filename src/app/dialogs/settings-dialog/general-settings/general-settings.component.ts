import { DatePipe } from "@angular/common";
import {
    ChangeDetectionStrategy,
    Component,
    computed,
    inject,
    input,
    InputSignal,
    Signal,
    signal,
    WritableSignal,
} from "@angular/core";
import {
    ChildFieldContext,
    disabled,
    FieldTree,
    FormField,
    FormRoot,
    max,
    min,
    required,
    SchemaFn,
    SchemaPathTree,
} from "@angular/forms/signals";
import { MatIconButton } from "@angular/material/button";
import { MatButtonToggle, MatButtonToggleGroup } from "@angular/material/button-toggle";
import { MatCheckbox } from "@angular/material/checkbox";
import { MatOption } from "@angular/material/core";
import { MatDialog } from "@angular/material/dialog";
import { MatError, MatFormField, MatLabel, MatSuffix } from "@angular/material/form-field";
import { MatIcon } from "@angular/material/icon";
import { MatInput } from "@angular/material/input";
import { MatSelect } from "@angular/material/select";
import { MatSlideToggle } from "@angular/material/slide-toggle";
import { MatTooltip } from "@angular/material/tooltip";
import { SwUpdate } from "@angular/service-worker";

import {
    BleServiceFlag,
    BleServiceNames,
    IDeviceInformation,
    LogLevel,
} from "../../../../common/ble.interfaces";
import {
    AutoLapMode,
    AutoSessionMode,
    HeartRateMonitorMode,
    IGeneralConfig,
    IGeneralSettings,
} from "../../../../common/common.interfaces";
import { versionInfo } from "../../../../common/data/version";
import { FirmwareUpdateManagerService } from "../../../../common/services/ergometer/firmware-update-manager.service";
import { EnumToArrayPipe } from "../../../../common/utils/enum-to-array.pipe";
import { OtaDialogComponent } from "../../ota-settings-dialog/ota-dialog.component";

export interface IGeneralSettingsModel {
    bleMode: BleServiceFlag;
    logLevel: LogLevel;
    heartRateMonitor: HeartRateMonitorMode;
    autoSession: AutoSessionMode;
    autoLap: AutoLapMode;
    autoLapValue: number;
    deltaTimeLogging: boolean;
    logToSdCard: boolean;
    intervalsApiKey: string;
    intervalsAthleteId: string;
    intervalsAutoUpload: boolean;
}

export type GeneralSettingsFields = FieldTree<IGeneralSettingsModel>;

export const createGeneralSettingsModel = (
    general: IGeneralConfig,
    deviceSettings: IGeneralSettings,
): IGeneralSettingsModel => ({
    bleMode: deviceSettings.bleServiceFlag,
    logLevel: deviceSettings.logLevel,
    heartRateMonitor: general.device.heartRateMonitor,
    autoSession: general.session.autoSession,
    autoLap: general.session.autoLap,
    autoLapValue: general.session.autoLapValue,
    deltaTimeLogging: deviceSettings.logDeltaTimes ?? false,
    logToSdCard: deviceSettings.logToSdCard ?? false,
    intervalsApiKey: general.intervalsIcu.apiKey,
    intervalsAthleteId: general.intervalsIcu.athleteId,
    intervalsAutoUpload: general.intervalsIcu.autoUploadEnabled,
});

export interface IGeneralSettingsSchemaOptions {
    isConnected: boolean;
    isDeltaTimeLoggingSupported: boolean;
    isLogToSdCardSupported: boolean;
}

export const generalSettingsSchema =
    (options: IGeneralSettingsSchemaOptions): SchemaFn<IGeneralSettingsModel> =>
    (schemaPath: SchemaPathTree<IGeneralSettingsModel>): void => {
        disabled(schemaPath.bleMode, { when: (): boolean => !options.isConnected });
        disabled(schemaPath.logLevel, { when: (): boolean => !options.isConnected });

        // a firmware that does not report a logging flag cannot be told to change it, so these two stay disabled even while connected
        disabled(schemaPath.deltaTimeLogging, {
            when: (): boolean => !options.isConnected || !options.isDeltaTimeLoggingSupported,
        });
        disabled(schemaPath.logToSdCard, {
            when: (): boolean => !options.isConnected || !options.isLogToSdCardSupported,
        });

        // both selects are fed from a fixed option list, so these can never fail; they are here as REQUIRED metadata, which Material will render as the asterisk once it reads it from a signal form
        required(schemaPath.logLevel, { message: "Log level is required" });
        required(schemaPath.autoLapValue, {
            when: (context: ChildFieldContext<number>): boolean =>
                context.valueOf(schemaPath.autoLap) !== "off",
        });

        min(schemaPath.logLevel, LogLevel.Silent, { message: "Invalid value" });
        max(schemaPath.logLevel, LogLevel.Verbose, { message: "Invalid value" });

        disabled(schemaPath.intervalsAutoUpload, {
            when: (context: ChildFieldContext<boolean>): boolean =>
                context.valueOf(schemaPath.intervalsApiKey) === "",
        });
    };

@Component({
    selector: "app-general-settings",
    templateUrl: "./general-settings.component.html",
    styleUrls: ["./general-settings.component.scss"],
    changeDetection: ChangeDetectionStrategy.OnPush,
    imports: [
        FormField,
        FormRoot,
        MatFormField,
        MatLabel,
        MatSelect,
        MatOption,
        MatError,
        MatCheckbox,
        MatIconButton,
        MatIcon,
        MatTooltip,
        MatButtonToggle,
        MatButtonToggleGroup,
        DatePipe,
        EnumToArrayPipe,
        MatInput,
        MatSuffix,
        MatSlideToggle,
    ],
})
export class GeneralSettingsComponent {
    readonly firmwareUpdateManagerService: FirmwareUpdateManagerService = inject(
        FirmwareUpdateManagerService,
    );
    private readonly swUpdate: SwUpdate = inject(SwUpdate);
    private readonly dialog: MatDialog = inject(MatDialog);

    readonly BleServiceFlag: typeof BleServiceFlag = BleServiceFlag;
    readonly BleServiceNames: typeof BleServiceNames = BleServiceNames;
    readonly LogLevel: typeof LogLevel = LogLevel;

    readonly isAntSupported: boolean = "usb" in navigator && !!navigator.usb;
    readonly isServiceWorkerAvailable: boolean =
        "serviceWorker" in navigator && !!navigator.serviceWorker && this.swUpdate.isEnabled;

    readonly fields: InputSignal<GeneralSettingsFields> = input.required<GeneralSettingsFields>();
    readonly deviceInfo: InputSignal<IDeviceInformation> = input.required<IDeviceInformation>();
    readonly isSupportedDevice: Signal<boolean> = computed((): boolean => {
        const hardwareRevision = this.deviceInfo().hardwareRevision;

        return hardwareRevision !== undefined && hardwareRevision.toLowerCase() !== "custom";
    });
    readonly isConnected: InputSignal<boolean> = input.required<boolean>();
    readonly isGuiUpdateInProgress: WritableSignal<boolean> = signal<boolean>(false);
    readonly showApiKey: WritableSignal<boolean> = signal<boolean>(false);
    readonly showAthleteId: WritableSignal<boolean> = signal<boolean>(false);

    readonly compileDate: Date = new Date(versionInfo.timeStamp);
    readonly firmwareReleaseUrl: string = FirmwareUpdateManagerService.FIRMWARE_RELEASE_URL;

    async checkForUpdates(): Promise<void> {
        if (!this.swUpdate.isEnabled || this.isGuiUpdateInProgress()) {
            return;
        }

        this.isGuiUpdateInProgress.set(true);
        try {
            await this.swUpdate.checkForUpdate();
        } finally {
            this.isGuiUpdateInProgress.set(false);
        }
    }

    otaUpdate(event: Event): void {
        const inputElement = event.currentTarget;
        if (!(inputElement instanceof HTMLInputElement) || !inputElement?.files) {
            return;
        }

        this.dialog.open(OtaDialogComponent, {
            autoFocus: false,
            disableClose: true,
            data: {
                firmwareSize: inputElement.files[0].size / 1000,
                file: inputElement.files[0],
            },
        });
    }

    async onFirmwareUpdateClick(): Promise<void> {
        const hardwareRevision = this.deviceInfo().hardwareRevision;

        if (!hardwareRevision) {
            return;
        }

        await this.firmwareUpdateManagerService.openFirmwareSelector(hardwareRevision);
    }

    onAutoLapModeChange(mode: AutoLapMode): void {
        switch (mode) {
            case "distance":
                this.setAutoLapValue(500);
                break;
            case "time":
                this.setAutoLapValue(5);
                break;
            default:
                break;
        }
    }

    private setAutoLapValue(value: number): void {
        this.fields().autoLapValue().value.set(value);
        this.fields().autoLapValue().markAsDirty();
    }
}
