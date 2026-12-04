import { Component, inject } from "@angular/core";
import { MatButton } from "@angular/material/button";
import {
    MAT_SNACK_BAR_DATA,
    MatSnackBarAction,
    MatSnackBarActions,
    MatSnackBarLabel,
    MatSnackBarRef,
} from "@angular/material/snack-bar";

interface ISnackBarConfirmData {
    text: string;
    confirm?: string;
    cancel?: string;
}

@Component({
    templateUrl: "./snack-bar-confirm.component.html",
    styleUrl: "./snack-bar-confirm.component.scss",
    imports: [MatSnackBarLabel, MatSnackBarActions, MatButton, MatSnackBarAction],
})
export class SnackBarConfirmComponent {
    readonly data: ISnackBarConfirmData = inject<ISnackBarConfirmData>(MAT_SNACK_BAR_DATA);
    private readonly snackRef: MatSnackBarRef<SnackBarConfirmComponent> =
        inject<MatSnackBarRef<SnackBarConfirmComponent>>(MatSnackBarRef);

    cancel(): void {
        this.snackRef.dismiss();
    }

    confirmed(): void {
        this.snackRef.dismissWithAction();
    }
}
