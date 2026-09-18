import { Service } from "@angular/core";

import { IRowingProfileSettings } from "../../../common/common.interfaces";
import { generateProfileHeader } from "../../../common/utils/profile-header.generator";
import { downloadFiles } from "../../../common/utils/utility.functions";

@Service({ autoProvided: false })
export class SettingsExportService {
    async exportRowerProfile(
        settings: IRowingProfileSettings,
        deviceName: string,
        modelNumber: string,
    ): Promise<void> {
        const headerContent = generateProfileHeader(settings, deviceName, modelNumber);

        const blob = new Blob([headerContent], { type: "text/plain" });

        const fileName = `${deviceName.camelize()}.rower-profile.h`;

        await downloadFiles([{ blob, name: fileName }]);
    }
}
