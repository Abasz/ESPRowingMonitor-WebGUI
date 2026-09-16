import {
    booleanAttribute,
    ChangeDetectionStrategy,
    Component,
    computed,
    input,
    InputSignal,
    InputSignalWithTransform,
    linkedSignal,
    model,
    ModelSignal,
    output,
    OutputEmitterRef,
    Signal,
    WritableSignal,
} from "@angular/core";
import { FormValueControl } from "@angular/forms/signals";
import { MatIcon } from "@angular/material/icon";

import { IDashboardLayoutConfig } from "../../../../common/common.interfaces";
import { DASHBOARD_TILE_DEFINITIONS, DashboardTileId } from "../../../dashboard/dashboard-tile-definitions";
import { DashboardTileDefinition, PlacedDashboardTile } from "../../../dashboard/dashboard.interfaces";

import { DndTileDefDirective, TileGridComponent } from "./directives/tile-grid.component";
import { DndPaletteTileDefDirective, TilePaletteComponent } from "./directives/tile-palette.component";
import { TileDragDropResult } from "./services/dnd-state.service";
import { provideDndServices } from "./services/provide-dnd-services";

@Component({
    selector: "app-tile-layout-editor",
    templateUrl: "./tile-layout-editor.component.html",
    styleUrls: ["./tile-layout-editor.component.scss"],
    changeDetection: ChangeDetectionStrategy.OnPush,
    imports: [
        MatIcon,
        TileGridComponent,
        TilePaletteComponent,
        DndTileDefDirective,
        DndPaletteTileDefDirective,
    ],
    providers: [...provideDndServices()],
})
export class TileLayoutEditorComponent implements FormValueControl<IDashboardLayoutConfig> {
    readonly TILE_DEFINITIONS: ReadonlyArray<DashboardTileDefinition> = DASHBOARD_TILE_DEFINITIONS;

    readonly dndRows: InputSignal<number> = input<number>(3);
    readonly dndColumns: InputSignal<number> = input<number>(4);

    readonly value: ModelSignal<IDashboardLayoutConfig> = model.required<IDashboardLayoutConfig>();
    readonly disabled: InputSignalWithTransform<boolean, unknown> = input(false, {
        transform: booleanAttribute,
    });
    readonly readonly: InputSignalWithTransform<boolean, unknown> = input(false, {
        transform: booleanAttribute,
    });
    readonly touch: OutputEmitterRef<void> = output<void>();

    readonly isEditingBlocked: Signal<boolean> = computed((): boolean => this.disabled() || this.readonly());

    readonly placedTiles: Signal<Array<PlacedDashboardTile>> = computed(
        (): Array<PlacedDashboardTile> => this.value().tiles,
    );

    readonly availableTiles: WritableSignal<Array<DashboardTileDefinition>> = linkedSignal<
        Array<PlacedDashboardTile>,
        Array<DashboardTileDefinition>
    >({
        source: (): Array<PlacedDashboardTile> => this.value().tiles,
        computation: (
            newTiles: Array<PlacedDashboardTile>,
            previous: { value: Array<DashboardTileDefinition> } | undefined,
        ): Array<DashboardTileDefinition> => {
            if (previous !== undefined) {
                const prevAvailIds = new Set(
                    previous.value.map(
                        (definition: DashboardTileDefinition): DashboardTileId => definition.id,
                    ),
                );
                const prevPlacedCount = DASHBOARD_TILE_DEFINITIONS.length - previous.value.length;

                if (
                    newTiles.length === prevPlacedCount &&
                    newTiles.every((tile: PlacedDashboardTile): boolean => !prevAvailIds.has(tile.id))
                ) {
                    return previous.value;
                }
            }

            const newPlacedIds = new Set(
                newTiles.map((tile: PlacedDashboardTile): DashboardTileId => tile.id),
            );

            return DASHBOARD_TILE_DEFINITIONS.filter(
                (definition: DashboardTileDefinition): boolean => !newPlacedIds.has(definition.id),
            );
        },
    });

    // clones so that a caller passing long-lived state, such as the layout the dialog opened with, does not alias it into the form model
    setLayout(layout: IDashboardLayoutConfig): void {
        if (this.isEditingBlocked()) {
            return;
        }

        this.value.set(structuredClone(layout));
    }

    onTileDrop(result: TileDragDropResult): void {
        if (this.isEditingBlocked()) {
            return;
        }

        const droppedTiles = result.placedTiles as Array<PlacedDashboardTile>;

        // value.set invalidates availableTiles synchronously, unlike the old output round-trip, so the palette bookkeeping has to land first
        this.updateAvailableTiles(result);
        this.value.set({ tiles: [...droppedTiles] });
        this.touch.emit();
    }

    private updateAvailableTiles(result: TileDragDropResult): void {
        if (result.placedFromPalette) {
            const placedId = result.placedFromPalette as DashboardTileId;
            this.availableTiles.update(
                (tiles: Array<DashboardTileDefinition>): Array<DashboardTileDefinition> =>
                    tiles.filter(
                        (definition: DashboardTileDefinition): boolean => definition.id !== placedId,
                    ),
            );

            return;
        }

        if (!result.movedToPalette) {
            return;
        }

        const returnedId = result.movedToPalette as DashboardTileId;
        const returnedDef = DASHBOARD_TILE_DEFINITIONS.find(
            (definition: DashboardTileDefinition): boolean => definition.id === returnedId,
        );

        if (!returnedDef) {
            return;
        }

        this.availableTiles.update(
            (tiles: Array<DashboardTileDefinition>): Array<DashboardTileDefinition> => [
                ...tiles,
                returnedDef,
            ],
        );
    }
}
