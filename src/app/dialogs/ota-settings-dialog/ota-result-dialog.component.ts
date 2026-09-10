import { ChangeDetectionStrategy, Component, inject } from "@angular/core";
import { MatButton } from "@angular/material/button";
import {
    MAT_DIALOG_DATA,
    MatDialogActions,
    MatDialogClose,
    MatDialogContent,
    MatDialogTitle,
} from "@angular/material/dialog";

import { OtaService } from "./ota.service";

interface IOtaResultDialogData {
    title: string;
    message: string;
}

@Component({
    selector: "app-ota-result-dialog",
    templateUrl: "./ota-result-dialog.component.html",
    styleUrls: ["./ota-result-dialog.component.scss"],
    changeDetection: ChangeDetectionStrategy.OnPush,
    imports: [MatDialogTitle, MatDialogContent, MatDialogActions, MatDialogClose, MatButton],
    providers: [OtaService],
})
export class OtaResultDialogComponent {
    readonly data: IOtaResultDialogData = inject<IOtaResultDialogData>(MAT_DIALOG_DATA);
}
