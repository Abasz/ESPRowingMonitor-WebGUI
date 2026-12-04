import { Component, computed, inject, Signal } from "@angular/core";
import { toSignal } from "@angular/core/rxjs-interop";
import { MatIconButton } from "@angular/material/button";
import { MatIcon } from "@angular/material/icon";
import { MatTooltip } from "@angular/material/tooltip";
import { distinctUntilChanged, map } from "rxjs";

import { BleServiceNames } from "../../../common/ble.interfaces";
import { Config, HeartRateMonitorMode, IHRConnectionStatus } from "../../../common/common.interfaces";
import { ConfigManagerService } from "../../../common/services/config-manager.service";
import { HeartRateService } from "../../../common/services/heart-rate/heart-rate.service";
import { MetricsService } from "../../../common/services/metrics.service";

@Component({
    selector: "app-connect-heart-rate-button",
    templateUrl: "./connect-heart-rate-button.component.html",
    styleUrl: "./connect-heart-rate-button.component.scss",
    imports: [MatIcon, MatTooltip, MatIconButton],
    host: {
        "[style.display]": "this.heartRateMonitorMode() === 'off' ? 'contents' : 'block'",
    },
})
export class ConnectHeartRateButtonComponent {
    private readonly configManager: ConfigManagerService = inject(ConfigManagerService);
    private readonly metricsService: MetricsService = inject(MetricsService);
    private readonly heartRateService: HeartRateService = inject(HeartRateService);

    readonly BleServiceNames: typeof BleServiceNames = BleServiceNames;

    readonly heartRateMonitorMode: Signal<HeartRateMonitorMode> = toSignal(
        this.configManager.configChanged$.pipe(
            map((config: Config): HeartRateMonitorMode => config.general.device.heartRateMonitor),
            distinctUntilChanged(),
        ),
        { requireSync: true },
    );
    readonly hrConnectionStatus: Signal<IHRConnectionStatus> = toSignal(
        this.metricsService.hrConnectionStatus$,
        {
            requireSync: true,
        },
    );
    readonly buttonLabel: Signal<string> = computed((): string => {
        const connectionStatus: IHRConnectionStatus = this.hrConnectionStatus();

        return (
            connectionStatus.deviceName ??
            (connectionStatus.status === "searching" ? "Searching" : "Connect HRM")
        );
    });
    readonly isBleAvailable: boolean = isSecureContext === true && navigator.bluetooth !== undefined;

    async heartRateMonitorDiscovery(): Promise<void> {
        await this.heartRateService.discover();
    }
}
