import {
    ChangeDetectionStrategy,
    Component,
    computed,
    input,
    InputSignal,
    OnInit,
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
    SchemaPathTree,
} from "@angular/forms/signals";
import { MatButton } from "@angular/material/button";
import { MatButtonToggle, MatButtonToggleGroup } from "@angular/material/button-toggle";
import { MatCheckbox } from "@angular/material/checkbox";
import { MatDivider } from "@angular/material/divider";
import { MatIcon } from "@angular/material/icon";
import { MatSlider, MatSliderThumb } from "@angular/material/slider";
import { MatTooltip } from "@angular/material/tooltip";

import {
    IDashboardLayoutConfig,
    IDisplayConfig,
    IDisplayLayoutConfig,
    OrientationLock,
} from "../../../../common/common.interfaces";
import {
    LANDSCAPE_GRID_COLUMNS,
    LANDSCAPE_GRID_ROWS,
    PORTRAIT_GRID_COLUMNS,
    PORTRAIT_GRID_ROWS,
} from "../../../dashboard/dashboard-layouts";
import { TileLayoutEditorComponent } from "../tile-layout-editor/tile-layout-editor.component";

type EditOrientation = Exclude<OrientationLock, "auto">;

export type DisplaySettingsFields = FieldTree<IDisplayConfig>;

export const createDisplaySettingsModel = (display: IDisplayConfig): IDisplayConfig =>
    structuredClone(display);

export const displaySettingsSchema = (schemaPath: SchemaPathTree<IDisplayConfig>): void => {
    disabled(schemaPath.averaging.windowSize, {
        when: (context: ChildFieldContext<number>): boolean =>
            context.valueOf(schemaPath.averaging.mode) === "off",
    });
};

@Component({
    selector: "app-display-settings",
    templateUrl: "./display-settings.component.html",
    styleUrls: ["./display-settings.component.scss"],
    changeDetection: ChangeDetectionStrategy.OnPush,
    imports: [
        FormField,
        FormRoot,
        MatButton,
        MatButtonToggle,
        MatButtonToggleGroup,
        MatCheckbox,
        MatDivider,
        MatIcon,
        MatSlider,
        MatSliderThumb,
        MatTooltip,
        TileLayoutEditorComponent,
    ],
})
export class DisplaySettingsComponent implements OnInit {
    readonly fields: InputSignal<DisplaySettingsFields> = input.required<DisplaySettingsFields>();

    readonly orientationLock: Signal<OrientationLock> = computed((): OrientationLock =>
        this.fields().layout.orientationLock().value(),
    );

    readonly editorOrientationSelection: WritableSignal<EditOrientation> =
        signal<EditOrientation>("landscape");
    readonly isEditorPortraitMode: Signal<boolean> = computed((): boolean => {
        const lock = this.orientationLock();
        const editorSelection = this.editorOrientationSelection();

        return lock !== "auto" ? lock === "portrait" : editorSelection === "portrait";
    });

    readonly currentLayoutField: Signal<FieldTree<IDashboardLayoutConfig>> = computed(
        (): FieldTree<IDashboardLayoutConfig> =>
            this.isEditorPortraitMode() ? this.fields().layout.portrait : this.fields().layout.landscape,
    );

    readonly editorGridRows: Signal<number> = computed((): number =>
        this.isEditorPortraitMode() ? PORTRAIT_GRID_ROWS : LANDSCAPE_GRID_ROWS,
    );
    readonly editorGridColumns: Signal<number> = computed((): number =>
        this.isEditorPortraitMode() ? PORTRAIT_GRID_COLUMNS : LANDSCAPE_GRID_COLUMNS,
    );

    // snapshotted eagerly in ngOnInit, because deriving it lazily would read the model only once the user clicks Reset, by which point it holds their edits
    private initialLayout!: IDisplayLayoutConfig;

    ngOnInit(): void {
        this.initialLayout = structuredClone(this.fields().layout().value());
    }

    onOrientationLockChange(lock: OrientationLock): void {
        if (lock === "auto") {
            return;
        }

        this.editorOrientationSelection.set(lock);
    }

    onEditOrientationChange(showPortrait: EditOrientation): void {
        this.editorOrientationSelection.set(showPortrait);
    }

    getInitialEditorLayout(): IDashboardLayoutConfig {
        return this.isEditorPortraitMode() ? this.initialLayout.portrait : this.initialLayout.landscape;
    }
}
