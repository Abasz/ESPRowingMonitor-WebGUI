import { Component, computed, inject, Signal } from "@angular/core";
import { toSignal } from "@angular/core/rxjs-interop";
import { MatIconButton } from "@angular/material/button";
import { MatIcon } from "@angular/material/icon";
import { MatTooltip } from "@angular/material/tooltip";

import { BleServiceNames } from "../../../common/ble.interfaces";
import { IErgConnectionStatus } from "../../../common/common.interfaces";
import { ErgConnectionService } from "../../../common/services/ergometer/erg-connection.service";

@Component({
    selector: "app-connect-erg-button",
    templateUrl: "./connect-erg-button.component.html",
    styleUrl: "./connect-erg-button.component.scss",
    imports: [MatIcon, MatTooltip, MatIconButton],
})
export class ConnectErgButtonComponent {
    private readonly ergConnectionService: ErgConnectionService = inject(ErgConnectionService);

    readonly BleConnectionStatusIcons: {
        connected: string;
        connecting: string;
        searching: string;
        disconnected: string;
    } = {
        connected: "bluetooth_connected",
        connecting: "bluetooth_connected",
        searching: "bluetooth_searching",
        disconnected: "bluetooth",
    };
    readonly BleServiceNames: typeof BleServiceNames = BleServiceNames;

    readonly ergConnectionStatus: Signal<IErgConnectionStatus> = toSignal(
        this.ergConnectionService.connectionStatus$(),
        {
            requireSync: true,
        },
    );

    readonly buttonLabel: Signal<string> = computed((): string => {
        const connectionStatus: IErgConnectionStatus = this.ergConnectionStatus();

        return (
            connectionStatus.deviceName ??
            (connectionStatus.status === "searching" ? "Searching" : "Connect ESPRM")
        );
    });

    readonly isBleAvailable: boolean = isSecureContext === true && navigator.bluetooth !== undefined;

    async ergoMonitorDiscovery(): Promise<void> {
        await this.ergConnectionService.discover();
    }
}
