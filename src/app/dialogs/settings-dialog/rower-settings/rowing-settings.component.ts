import { KeyValue, KeyValuePipe, PercentPipe } from "@angular/common";
import {
    ChangeDetectionStrategy,
    Component,
    computed,
    inject,
    input,
    InputSignal,
    signal,
    Signal,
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
    SchemaPath,
    SchemaPathRules,
    SchemaPathTree,
    validate,
    ValidationError,
} from "@angular/forms/signals";
import { MatButton } from "@angular/material/button";
import { MatOption } from "@angular/material/core";
import {
    MatAccordion,
    MatExpansionPanel,
    MatExpansionPanelDescription,
    MatExpansionPanelHeader,
    MatExpansionPanelTitle,
} from "@angular/material/expansion";
import { MatError, MatFormField, MatLabel } from "@angular/material/form-field";
import { MatInput } from "@angular/material/input";
import { MatSelect } from "@angular/material/select";
import { MatSliderModule } from "@angular/material/slider";
import { MatTooltip } from "@angular/material/tooltip";

import {
    IRowerSettings,
    IRowingProfileSettings,
    ProfileData,
    StrokeDetectionType,
} from "../../../../common/common.interfaces";
import { CUSTOM_PROFILE_KEY } from "../../../../common/data/standard-profiles";
import { RowingProfileService } from "../../../../common/services/rowing-profile.service";
import { EnumToArrayPipe } from "../../../../common/utils/enum-to-array.pipe";

export type IRowingSettingsModel = IRowingProfileSettings;

export type RowingSettingsFields = FieldTree<IRowingSettingsModel>;

export const createRowingSettingsModel = (settings: IRowingProfileSettings): IRowingSettingsModel => ({
    machineSettings: { ...settings.machineSettings },
    sensorSignalSettings: { ...settings.sensorSignalSettings },
    dragFactorSettings: { ...settings.dragFactorSettings },
    strokeDetectionSettings: { ...settings.strokeDetectionSettings },
});

export interface IRowingSettingsSchemaOptions {
    isConnected: boolean;
    isRuntimeSettingsEnabled: boolean;
    isCompiledWithDouble: boolean;
}

const MAX_RECOVERY_DATAPOINTS = 1000;

// four decimals keep the tightest bound readable (1/35 rounds to 0.0286) while trimming trailing zeros elsewhere
const formatBound = (value: number): string => Number(value.toFixed(4)).toString();

const addBoundedNumberRules = (
    path: SchemaPath<number, SchemaPathRules.Supported>,
    minimum: number,
    maximum: number,
): void => {
    required(path, { message: "Field is required" });
    min(path, minimum, { message: `Minimum value is ${formatBound(minimum)}` });
    max(path, maximum, { message: `Maximum value is ${formatBound(maximum)}` });
};

export const rowingSettingsSchema =
    (options: IRowingSettingsSchemaOptions): SchemaFn<IRowingSettingsModel> =>
    (schemaPath: SchemaPathTree<IRowingSettingsModel>): void => {
        disabled(schemaPath, {
            when: (): boolean => !options.isConnected || !options.isRuntimeSettingsEnabled,
        });

        addBoundedNumberRules(schemaPath.machineSettings.flywheelInertia, 0.0001, 100);
        addBoundedNumberRules(schemaPath.machineSettings.magicConstant, 1 / 35, 255 / 35);
        addBoundedNumberRules(schemaPath.machineSettings.sprocketRadius, 1 / 1000, 65535 / 1000);
        addBoundedNumberRules(schemaPath.machineSettings.impulsePerRevolution, 1, 12);

        addBoundedNumberRules(schemaPath.sensorSignalSettings.rotationDebounceTime, 0, 255);
        addBoundedNumberRules(schemaPath.sensorSignalSettings.rowingStoppedThreshold, 4, 255);

        addBoundedNumberRules(schemaPath.dragFactorSettings.goodnessOfFitThreshold, 0, 1);
        addBoundedNumberRules(schemaPath.dragFactorSettings.maxDragFactorRecoveryPeriod, 1, 255);
        addBoundedNumberRules(schemaPath.dragFactorSettings.dragFactorLowerThreshold, 0, 65535);
        addBoundedNumberRules(schemaPath.dragFactorSettings.dragFactorUpperThreshold, 0, 65535);
        addBoundedNumberRules(schemaPath.dragFactorSettings.dragCoefficientsArrayLength, 1, 255);

        addBoundedNumberRules(
            schemaPath.strokeDetectionSettings.impulseDataArrayLength,
            1,
            options.isCompiledWithDouble ? 15 : 18,
        );
        addBoundedNumberRules(
            schemaPath.strokeDetectionSettings.minimumPoweredTorque,
            -32767 / 10000,
            32767 / 10000,
        );
        addBoundedNumberRules(
            schemaPath.strokeDetectionSettings.minimumDragTorque,
            -32767 / 10000,
            32767 / 10000,
        );
        addBoundedNumberRules(
            schemaPath.strokeDetectionSettings.minimumRecoverySlope,
            -32767 / 1000,
            32767 / 1000,
        );
        addBoundedNumberRules(schemaPath.strokeDetectionSettings.minimumRecoveryTime, 0, 4095);
        addBoundedNumberRules(schemaPath.strokeDetectionSettings.minimumDriveTime, 0, 4095);
        addBoundedNumberRules(schemaPath.strokeDetectionSettings.driveHandleForcesMaxCapacity, 0, 255);

        disabled(schemaPath.strokeDetectionSettings.minimumRecoverySlope, {
            when: (context: ChildFieldContext<number>): boolean =>
                context.valueOf(schemaPath.strokeDetectionSettings.strokeDetectionType) ===
                StrokeDetectionType.Torque,
        });

        validate(
            schemaPath.dragFactorSettings.maxDragFactorRecoveryPeriod,
            (context: ChildFieldContext<number>): ValidationError.WithoutFieldTree | undefined => {
                const rotationDebounceTime = context.valueOf(
                    schemaPath.sensorSignalSettings.rotationDebounceTime,
                );
                const maxDragFactorRecoveryPeriod = context.value();

                if (!rotationDebounceTime || !maxDragFactorRecoveryPeriod) {
                    return undefined;
                }

                const possibleRecoveryDatapointCount =
                    (maxDragFactorRecoveryPeriod * 1000) / rotationDebounceTime;

                return possibleRecoveryDatapointCount > MAX_RECOVERY_DATAPOINTS
                    ? {
                          kind: "recoveryDatapointsExceeded",
                          message: `Value yields too many data points (max ${MAX_RECOVERY_DATAPOINTS})`,
                      }
                    : undefined;
            },
        );
    };

@Component({
    selector: "app-rowing-settings",
    templateUrl: "./rowing-settings.component.html",
    styleUrls: ["./rowing-settings.component.scss"],
    changeDetection: ChangeDetectionStrategy.OnPush,
    imports: [
        FormField,
        FormRoot,
        PercentPipe,
        KeyValuePipe,
        MatError,
        MatFormField,
        MatLabel,
        MatSelect,
        MatOption,
        MatInput,
        MatSliderModule,
        MatButton,
        MatAccordion,
        MatExpansionPanel,
        MatExpansionPanelHeader,
        MatExpansionPanelTitle,
        MatExpansionPanelDescription,
        MatTooltip,
        EnumToArrayPipe,
    ],
})
export class RowingSettingsComponent {
    private readonly rowingProfileService: RowingProfileService = inject(RowingProfileService);

    readonly StrokeDetectionType: typeof StrokeDetectionType = StrokeDetectionType;

    readonly fields: InputSignal<RowingSettingsFields> = input.required<RowingSettingsFields>();
    readonly rowerSettings: InputSignal<IRowerSettings> = input.required<IRowerSettings>();
    readonly isSmallScreen: InputSignal<boolean> = input.required<boolean>();

    readonly isRecoveryPeriodAtDebounceLimit: Signal<boolean> = computed(
        (): boolean =>
            this.fields().sensorSignalSettings.rotationDebounceTime().value() ===
            this.fields().dragFactorSettings.maxDragFactorRecoveryPeriod().value(),
    );

    readonly recoveryDatapointsError: Signal<ValidationError | undefined> = computed(
        (): ValidationError | undefined =>
            this.fields()
                .dragFactorSettings.maxDragFactorRecoveryPeriod()
                .getError("recoveryDatapointsExceeded"),
    );

    readonly isProfileLoaded: WritableSignal<boolean> = signal<boolean>(false);

    selectedProfileKey: string | undefined;
    readonly availableProfiles: WritableSignal<Record<string, ProfileData>> = signal(
        this.rowingProfileService.getAllProfiles(),
    );

    profileCompareFn = (
        first: KeyValue<string, ProfileData>,
        second: KeyValue<string, ProfileData>,
    ): number => {
        if (first.key === CUSTOM_PROFILE_KEY) return 1;
        if (second.key === CUSTOM_PROFILE_KEY) return -1;

        return first.key.localeCompare(second.key);
    };

    loadProfile(profileKey: string | undefined): void {
        if (!profileKey || !this.rowerSettings().generalSettings.isRuntimeSettingsEnabled) {
            return;
        }

        const profileData = this.rowingProfileService.getProfile(profileKey);
        if (!profileData) {
            return;
        }

        this.fields()().reset(createRowingSettingsModel(profileData.settings));

        this.isProfileLoaded.set(true);
    }

    saveAsCustomProfile(): void {
        if (!this.fields()().dirty()) {
            return;
        }

        this.rowingProfileService.saveAsCustomProfile(this.fields()().value());
        this.availableProfiles.set(this.rowingProfileService.getAllProfiles());
    }

    formatPercent(value: number): string {
        return `${Math.floor(value * 100)}%`;
    }
}
