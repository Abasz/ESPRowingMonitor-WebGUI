import { Service } from "@angular/core";

import { IRowingProfileSettings, ProfileData } from "../common.interfaces";
import { CUSTOM_PROFILE_KEY, STANDARD_PROFILES } from "../data/standard-profiles";

/**
 * Maps a parsed profile one to one onto the current IRowingProfileSettings interface, dropping every key the interface does not declare.
 */
const toRowingProfileSettings = (stored: IRowingProfileSettings): IRowingProfileSettings => ({
    machineSettings: {
        flywheelInertia: stored.machineSettings.flywheelInertia,
        magicConstant: stored.machineSettings.magicConstant,
        sprocketRadius: stored.machineSettings.sprocketRadius,
        impulsePerRevolution: stored.machineSettings.impulsePerRevolution,
    },
    sensorSignalSettings: {
        rotationDebounceTime: stored.sensorSignalSettings.rotationDebounceTime,
        rowingStoppedThreshold: stored.sensorSignalSettings.rowingStoppedThreshold,
    },
    dragFactorSettings: {
        goodnessOfFitThreshold: stored.dragFactorSettings.goodnessOfFitThreshold,
        maxDragFactorRecoveryPeriod: stored.dragFactorSettings.maxDragFactorRecoveryPeriod,
        dragFactorLowerThreshold: stored.dragFactorSettings.dragFactorLowerThreshold,
        dragFactorUpperThreshold: stored.dragFactorSettings.dragFactorUpperThreshold,
        dragCoefficientsArrayLength: stored.dragFactorSettings.dragCoefficientsArrayLength,
    },
    strokeDetectionSettings: {
        strokeDetectionType: stored.strokeDetectionSettings.strokeDetectionType,
        impulseDataArrayLength: stored.strokeDetectionSettings.impulseDataArrayLength,
        minimumPoweredTorque: stored.strokeDetectionSettings.minimumPoweredTorque,
        minimumDragTorque: stored.strokeDetectionSettings.minimumDragTorque,
        minimumRecoverySlope: stored.strokeDetectionSettings.minimumRecoverySlope,
        minimumRecoveryTime: stored.strokeDetectionSettings.minimumRecoveryTime,
        minimumDriveTime: stored.strokeDetectionSettings.minimumDriveTime,
        driveHandleForcesMaxCapacity: stored.strokeDetectionSettings.driveHandleForcesMaxCapacity,
    },
});

@Service()
export class RowingProfileService {
    private readonly CUSTOM_PROFILE_STORAGE_KEY: string = "rowingSettingsCustomProfile";

    getAllProfiles(): Record<string, ProfileData> {
        const profiles = { ...STANDARD_PROFILES };

        const customSettings = this.getCustomProfile();
        if (customSettings) {
            profiles[CUSTOM_PROFILE_KEY] = {
                name: "Custom Profile",
                profileId: CUSTOM_PROFILE_KEY,
                settings: customSettings,
            };
        }

        return profiles;
    }

    getProfile(profileKey: string): ProfileData | undefined {
        if (profileKey === CUSTOM_PROFILE_KEY) {
            const customSettings = this.getCustomProfile();
            if (customSettings) {
                return {
                    name: "Custom Profile",
                    profileId: CUSTOM_PROFILE_KEY,
                    settings: customSettings,
                };
            }

            return undefined;
        }

        return STANDARD_PROFILES[profileKey];
    }

    getCustomProfile(): IRowingProfileSettings | undefined {
        try {
            const stored = localStorage.getItem(this.CUSTOM_PROFILE_STORAGE_KEY);
            if (!stored) {
                return undefined;
            }

            return toRowingProfileSettings(JSON.parse(stored) as IRowingProfileSettings);
        } catch (error) {
            console.warn("Failed to load custom profile from localStorage:", error);

            return undefined;
        }
    }

    saveAsCustomProfile(settings: IRowingProfileSettings): void {
        try {
            localStorage.setItem(this.CUSTOM_PROFILE_STORAGE_KEY, JSON.stringify(settings));
        } catch (error) {
            console.error("Failed to save custom profile to localStorage:", error);
        }
    }
}
