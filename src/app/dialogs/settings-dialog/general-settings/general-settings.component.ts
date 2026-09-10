import { DatePipe } from "@angular/common";
import {
    ChangeDetectionStrategy,
    Component,
    computed,
    effect,
    inject,
    input,
    InputSignal,
    OnInit,
    output,
    OutputEmitterRef,
    Signal,
    signal,
    WritableSignal,
} from "@angular/core";
import { toSignal } from "@angular/core/rxjs-interop";
import {
    FormControl,
    FormGroup,
    NonNullableFormBuilder,
    ReactiveFormsModule,
    ValidationErrors,
    Validators,
} from "@angular/forms";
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
import { map, startWith } from "rxjs";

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
    IRowerSettings,
    IValidationErrors,
} from "../../../../common/common.interfaces";
import { versionInfo } from "../../../../common/data/version";
import { ConfigManagerService } from "../../../../common/services/config-manager.service";
import { FirmwareUpdateManagerService } from "../../../../common/services/ergometer/firmware-update-manager.service";
import { EnumToArrayPipe } from "../../../../common/utils/enum-to-array.pipe";
import { getValidationErrors } from "../../../../common/utils/utility.functions";
import { OtaDialogComponent } from "../../ota-settings-dialog/ota-dialog.component";

type GeneralSettingsFormGroup = FormGroup<{
    bleMode: FormControl<BleServiceFlag>;
    logLevel: FormControl<LogLevel>;
    heartRateMonitor: FormControl<HeartRateMonitorMode>;
    autoSession: FormControl<AutoSessionMode>;
    autoLap: FormControl<AutoLapMode>;
    autoLapValue: FormControl<number>;
    deltaTimeLogging: FormControl<boolean>;
    logToSdCard: FormControl<boolean>;
    intervalsApiKey: FormControl<string>;
    intervalsAthleteId: FormControl<string>;
    intervalsAutoUpload: FormControl<boolean>;
}>;

@Component({
    selector: "app-general-settings",
    templateUrl: "./general-settings.component.html",
    styleUrls: ["./general-settings.component.scss"],
    changeDetection: ChangeDetectionStrategy.OnPush,
    imports: [
        ReactiveFormsModule,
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
export class GeneralSettingsComponent implements OnInit {
    readonly firmwareUpdateManagerService: FirmwareUpdateManagerService = inject(
        FirmwareUpdateManagerService,
    );
    private readonly swUpdate: SwUpdate = inject(SwUpdate);
    private readonly dialog: MatDialog = inject(MatDialog);
    private readonly fb: NonNullableFormBuilder = inject(NonNullableFormBuilder);
    private readonly configManager: ConfigManagerService = inject(ConfigManagerService);

    readonly BleServiceFlag: typeof BleServiceFlag = BleServiceFlag;
    readonly BleServiceNames: typeof BleServiceNames = BleServiceNames;
    readonly LogLevel: typeof LogLevel = LogLevel;

    readonly isAntSupported: boolean = "usb" in navigator && !!navigator.usb;
    readonly isServiceWorkerAvailable: boolean = "serviceWorker" in navigator && !!navigator.serviceWorker;

    readonly rowerSettings: InputSignal<IRowerSettings> = input.required<IRowerSettings>();
    readonly deviceInfo: InputSignal<IDeviceInformation> = input.required<IDeviceInformation>();
    readonly isSupportedDevice: Signal<boolean> = computed((): boolean => {
        const hardwareRevision = this.deviceInfo().hardwareRevision;

        return hardwareRevision !== undefined && hardwareRevision.toLowerCase() !== "custom";
    });
    readonly isConnected: InputSignal<boolean> = input.required<boolean>();
    readonly isGuiUpdateInProgress: WritableSignal<boolean> = signal<boolean>(false);
    readonly showApiKey: WritableSignal<boolean> = signal<boolean>(false);
    readonly showAthleteId: WritableSignal<boolean> = signal<boolean>(false);

    readonly isFormValidChange: OutputEmitterRef<boolean> = output<boolean>();

    readonly settingsForm: GeneralSettingsFormGroup;
    readonly settingsFormErrors: Signal<ValidationErrors | null>;

    readonly compileDate: Date = new Date(versionInfo.timeStamp);
    readonly firmwareReleaseUrl: string = FirmwareUpdateManagerService.FIRMWARE_RELEASE_URL;

    private readonly previousApiKey: string;
    private readonly apiKeyValue: Signal<string>;
    private readonly formValueChanged: Signal<Partial<GeneralSettingsFormGroup["value"]>>;

    constructor() {
        this.settingsForm = this.fb.group({
            bleMode: [{ value: BleServiceFlag.CpsService, disabled: true }],
            logLevel: [{ value: LogLevel.Silent, disabled: true }, [Validators.min(0), Validators.max(6)]],
            heartRateMonitor: [
                this.configManager.getGroup("general").device.heartRateMonitor,
                Validators.pattern(/^(off|ble|ant)$/),
            ],
            autoSession: [this.configManager.getGroup("general").session.autoSession],
            autoLap: [this.configManager.getGroup("general").session.autoLap],
            autoLapValue: [this.configManager.getGroup("general").session.autoLapValue],
            deltaTimeLogging: [
                {
                    value: false,
                    disabled: true,
                },
            ],
            logToSdCard: [
                {
                    value: false,
                    disabled: true,
                },
            ],
            intervalsApiKey: [this.configManager.getGroup("general").intervalsIcu.apiKey],
            intervalsAthleteId: [this.configManager.getGroup("general").intervalsIcu.athleteId],
            intervalsAutoUpload: [this.configManager.getGroup("general").intervalsIcu.autoUploadEnabled],
        });

        this.previousApiKey = this.configManager.getGroup("general").intervalsIcu.apiKey;

        this.apiKeyValue = toSignal(
            this.settingsForm.controls.intervalsApiKey.valueChanges.pipe(
                startWith(this.settingsForm.controls.intervalsApiKey.value),
            ),
            { initialValue: this.settingsForm.controls.intervalsApiKey.value },
        );

        effect((): void => {
            this.settingsForm.controls.intervalsAutoUpload[this.apiKeyValue() ? "enable" : "disable"]();
        });

        this.settingsFormErrors = toSignal(
            this.settingsForm.statusChanges.pipe(
                startWith("INVALID"),
                map((): IValidationErrors => getValidationErrors(this.settingsForm.controls)),
            ),
            { requireSync: true },
        );

        this.formValueChanged = toSignal(
            this.settingsForm.valueChanges.pipe(startWith(this.settingsForm.value)),
            {
                requireSync: true,
            },
        );

        effect((): void => {
            this.formValueChanged();
            this.isFormValidChange.emit(this.settingsForm.valid);
        });
    }

    ngOnInit(): void {
        const rowerSettings = this.rowerSettings();
        const isConnected = this.isConnected();

        this.settingsForm.patchValue({
            bleMode: rowerSettings.generalSettings.bleServiceFlag,
            logLevel: rowerSettings.generalSettings.logLevel,
            heartRateMonitor: this.configManager.getGroup("general").device.heartRateMonitor,
            autoSession: this.configManager.getGroup("general").session.autoSession,
            autoLap: this.configManager.getGroup("general").session.autoLap,
            autoLapValue: this.configManager.getGroup("general").session.autoLapValue,
            deltaTimeLogging: rowerSettings.generalSettings.logDeltaTimes,
            logToSdCard: rowerSettings.generalSettings.logToSdCard,
        });

        if (isConnected) {
            this.settingsForm.enable();
        }

        this.settingsForm.controls.heartRateMonitor.enable();

        if (rowerSettings.generalSettings.logDeltaTimes === undefined) {
            this.settingsForm.controls.deltaTimeLogging.disable();
        }
        if (rowerSettings.generalSettings.logToSdCard === undefined) {
            this.settingsForm.controls.logToSdCard.disable();
        }
    }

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
                this.settingsForm.controls.autoLapValue.setValue(500);
                break;
            case "time":
                this.settingsForm.controls.autoLapValue.setValue(5);
                break;
            default:
                break;
        }
    }

    hasApiKeyChanged(): boolean {
        return this.settingsForm.controls.intervalsApiKey.value !== this.previousApiKey;
    }

    isFirstTimeSetup(): boolean {
        return this.previousApiKey === "";
    }

    getForm(): GeneralSettingsFormGroup {
        return this.settingsForm;
    }
}
