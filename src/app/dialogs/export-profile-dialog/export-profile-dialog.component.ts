import { ChangeDetectionStrategy, Component, inject, signal } from "@angular/core";
import {
    FieldTree,
    form,
    FormField,
    FormRoot,
    maxLength,
    pattern,
    required,
    SchemaPathTree,
} from "@angular/forms/signals";
import { MatButton } from "@angular/material/button";
import { MatDialogActions, MatDialogContent, MatDialogRef, MatDialogTitle } from "@angular/material/dialog";
import { MatError, MatFormField, MatLabel } from "@angular/material/form-field";
import { MatInput } from "@angular/material/input";

export interface ExportProfileDialogResult {
    deviceName: string;
    modelNumber: string;
}

const exportProfileSchema = (schemaPath: SchemaPathTree<ExportProfileDialogResult>): void => {
    required(schemaPath.deviceName, { message: "Device name is required" });
    maxLength(schemaPath.deviceName, 18, { message: "Device should be maximum 18 characters" });
    pattern(schemaPath.deviceName, /^[A-Za-z0-9_ -]+$/, { message: "Invalid character(s) in name" });
    required(schemaPath.modelNumber, { message: "Model number is required" });
};

@Component({
    selector: "app-export-profile-dialog",
    templateUrl: "./export-profile-dialog.component.html",
    styleUrls: ["./export-profile-dialog.component.scss"],
    changeDetection: ChangeDetectionStrategy.OnPush,
    imports: [
        FormField,
        FormRoot,
        MatDialogTitle,
        MatDialogContent,
        MatDialogActions,
        MatButton,
        MatFormField,
        MatLabel,
        MatError,
        MatInput,
    ],
})
export class ExportProfileDialogComponent {
    private readonly dialogRef: MatDialogRef<ExportProfileDialogComponent, ExportProfileDialogResult> =
        inject<MatDialogRef<ExportProfileDialogComponent, ExportProfileDialogResult>>(MatDialogRef);

    readonly exportForm: FieldTree<ExportProfileDialogResult> = form(
        signal<ExportProfileDialogResult>({ deviceName: "Custom Rower", modelNumber: "Generic" }),
        exportProfileSchema,
    );

    onExport(): void {
        if (this.exportForm().invalid()) {
            return;
        }

        this.dialogRef.close(this.exportForm().value());
    }

    onCancel(): void {
        this.dialogRef.close();
    }
}
