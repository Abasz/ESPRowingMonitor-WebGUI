import { ChangeDetectionStrategy, Component, computed, DestroyRef, Signal } from "@angular/core";
import { takeUntilDestroyed, toSignal } from "@angular/core/rxjs-interop";
import { MatIconButton } from "@angular/material/button";
import { MatDialog } from "@angular/material/dialog";
import { MatIcon } from "@angular/material/icon";
import { MatToolbar } from "@angular/material/toolbar";
import { MatTooltip } from "@angular/material/tooltip";
import { combineLatest, distinctUntilChanged, interval, map, take } from "rxjs";

import { BleServiceFlag, BleServiceNames } from "../../../common/ble.interfaces";
import {
    ClockFormat,
    Config,
    IErgConnectionStatus,
    ILogbookDialogData,
    IRowerSettings,
    ISessionSummary,
    SessionState,
} from "../../../common/common.interfaces";
import { ConfigManagerService } from "../../../common/services/config-manager.service";
import { DataRecorderService } from "../../../common/services/data-recorder.service";
import { ErgConnectionService } from "../../../common/services/ergometer/erg-connection.service";
import { ErgGenericDataService } from "../../../common/services/ergometer/erg-generic-data.service";
import { ErgSettingsService } from "../../../common/services/ergometer/erg-settings.service";
import { IntervalsIcuService } from "../../../common/services/intervals-icu.service";
import { SessionManagerService } from "../../../common/services/session-manager.service";
import { UtilsService } from "../../../common/services/utils.service";
import { BatteryLevelPipe } from "../../../common/utils/battery-level.pipe";
import { LogbookDialogComponent } from "../../dialogs/logbook-dialog/logbook-dialog.component";
import { ConnectErgButtonComponent } from "../toolbar-buttons/connect-erg-button.component";
import { ConnectHeartRateButtonComponent } from "../toolbar-buttons/connect-heart-rate-button.component";
import { OpenSettingsButtonComponent } from "../toolbar-buttons/open-settings-button.component";

@Component({
    selector: "app-settings-bar",
    templateUrl: "./settings-bar.component.html",
    styleUrls: ["./settings-bar.component.scss"],
    changeDetection: ChangeDetectionStrategy.OnPush,
    imports: [
        MatToolbar,
        MatIcon,
        MatTooltip,
        MatIconButton,
        BatteryLevelPipe,
        ConnectErgButtonComponent,
        ConnectHeartRateButtonComponent,
        OpenSettingsButtonComponent,
    ],
})
export class SettingsBarComponent {
    readonly BleServiceFlag: typeof BleServiceFlag = BleServiceFlag;
    readonly BleServiceNames: typeof BleServiceNames = BleServiceNames;

    readonly batteryLevel: Signal<number> = toSignal(
        this.ergGenericDataService.streamMonitorBatteryLevel$(),
        {
            initialValue: 0,
        },
    );

    readonly ergConnectionStatus: Signal<IErgConnectionStatus> = toSignal(
        this.ergConnectionService.connectionStatus$(),
        {
            requireSync: true,
        },
    );

    readonly sessionState: Signal<SessionState> = this.sessionManager.sessionState;
    readonly settings: Signal<IRowerSettings> = this.ergSettingsService.rowerSettings;
    readonly timeOfDay: Signal<number> = toSignal(interval(1000).pipe(map((): number => Date.now())), {
        initialValue: Date.now(),
    });
    readonly clockFormat: Signal<ClockFormat> = toSignal(
        this.configManager.configChanged$.pipe(
            map((config: Config): ClockFormat => config.display.general.clockFormat),
            distinctUntilChanged(),
        ),
        { requireSync: true },
    );
    readonly timeFormatter: Signal<Intl.DateTimeFormat> = computed((): Intl.DateTimeFormat => {
        const clockFormat = this.clockFormat();
        const options: Intl.DateTimeFormatOptions =
            clockFormat === "auto"
                ? { timeStyle: "short" }
                : {
                      hour: "2-digit",
                      minute: "2-digit",
                      hourCycle: clockFormat === "24h" ? "h23" : "h12",
                  };

        return new Intl.DateTimeFormat(undefined, options);
    });
    readonly timeOfDayText: Signal<string> = computed((): string =>
        this.timeFormatter().format(this.timeOfDay()),
    );

    constructor(
        private sessionManager: SessionManagerService,
        private dataRecorder: DataRecorderService,
        private ergConnectionService: ErgConnectionService,
        private ergGenericDataService: ErgGenericDataService,
        private ergSettingsService: ErgSettingsService,
        private configManager: ConfigManagerService,
        private dialog: MatDialog,
        private utils: UtilsService,
        private destroyRef: DestroyRef,
        private intervalsIcuService: IntervalsIcuService,
    ) {}

    openLogbook(): void {
        this.utils.mainSpinner().open();
        combineLatest([
            this.dataRecorder.getSessionSummaries$(),
            this.intervalsIcuService.getUploadedSessionIds$(),
        ])
            .pipe(take(1), takeUntilDestroyed(this.destroyRef))
            .subscribe({
                next: ([summaries, uploadedSessionIds]: [Array<ISessionSummary>, Array<number>]): void => {
                    this.utils.mainSpinner().close();
                    const dialogData: ILogbookDialogData = { summaries, uploadedSessionIds };
                    this.dialog.open(LogbookDialogComponent, {
                        autoFocus: false,
                        data: dialogData,
                        maxWidth: "95vw",
                        maxHeight: "95vh",
                    });
                },
                error: (error: unknown): void => {
                    this.utils.mainSpinner().close();
                    console.error("Failed to load session summaries for logbook:", error);
                },
            });
    }

    startSession(): void {
        this.sessionManager.start();
    }

    pauseSession(): void {
        this.sessionManager.pause();
    }

    addLap(): void {
        this.sessionManager.addLap();
    }

    stopSession(): void {
        this.sessionManager.stop();
    }
}
