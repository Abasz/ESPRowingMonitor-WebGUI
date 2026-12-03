import { Component } from "@angular/core";
import { ComponentFixture, TestBed } from "@angular/core/testing";
import { By } from "@angular/platform-browser";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { IDashboardLayoutConfig } from "../../../../common/common.interfaces";
import { DEFAULT_LANDSCAPE_LAYOUT } from "../../../dashboard/dashboard-layouts";
import { DASHBOARD_TILE_DEFINITIONS, DashboardTileId } from "../../../dashboard/dashboard-tile-definitions";
import { DashboardTileDefinition, PlacedDashboardTile } from "../../../dashboard/dashboard.interfaces";

import { DndStateService } from "./services/dnd-state.service";
import { TileLayoutEditorComponent } from "./tile-layout-editor.component";
import { simpleTwoTileLayout } from "./utils/tile-layout-editor.test.helpers";

@Component({
    template: `<app-tile-layout-editor disabled readonly [value]="layout" />`,
    imports: [TileLayoutEditorComponent],
})
class BareAttributeHostComponent {
    readonly layout: IDashboardLayoutConfig = { tiles: [] };
}

describe("TileLayoutEditorComponent methods and properties", (): void => {
    let component: TileLayoutEditorComponent;
    let fixture: ComponentFixture<TileLayoutEditorComponent>;

    beforeEach(async (): Promise<void> => {
        await TestBed.configureTestingModule({
            imports: [TileLayoutEditorComponent],
        }).compileComponents();

        fixture = TestBed.createComponent(TileLayoutEditorComponent);
        component = fixture.componentInstance;
        fixture.componentRef.setInput("value", { tiles: simpleTwoTileLayout } as IDashboardLayoutConfig);
    });

    afterEach((): void => {
        fixture.destroy();
    });

    describe("as part of component creation", (): void => {
        it("should create the component", (): void => {
            fixture.detectChanges();

            expect(component).toBeTruthy();
        });
    });

    describe("as part of initialization", (): void => {
        it("should populate placedTiles from layout input on init", (): void => {
            fixture.detectChanges();

            expect(component.placedTiles()).toHaveLength(2);
            expect(component.placedTiles()[0].id).toBe("distance");
            expect(component.placedTiles()[1].id).toBe("pace");
        });

        it("should populate placedTiles from default layout", (): void => {
            fixture.componentRef.setInput("value", DEFAULT_LANDSCAPE_LAYOUT);
            fixture.detectChanges();

            expect(component.placedTiles()).toHaveLength(DEFAULT_LANDSCAPE_LAYOUT.tiles.length);
        });

        it("should populate placedTiles from empty layout", (): void => {
            fixture.componentRef.setInput("value", { tiles: [] });
            fixture.detectChanges();

            expect(component.placedTiles()).toHaveLength(0);
        });
    });

    describe("availableTiles signal", (): void => {
        it("should initialize available tiles excluding placed ones", (): void => {
            fixture.detectChanges();

            const available = component.availableTiles();
            const placedTypes = component
                .placedTiles()
                .map((placedTile: PlacedDashboardTile): DashboardTileId => placedTile.id);

            available.forEach((def: { id: DashboardTileId }): void => {
                expect(placedTypes.includes(def.id)).toBe(false);
            });
        });

        it("should return all tile definitions when layout is empty", (): void => {
            fixture.componentRef.setInput("value", { tiles: [] });
            fixture.detectChanges();

            expect(component.availableTiles()).toHaveLength(DASHBOARD_TILE_DEFINITIONS.length);
        });

        it("should return empty array when all tiles are placed", (): void => {
            const allPlacedLayout: IDashboardLayoutConfig = {
                tiles: DASHBOARD_TILE_DEFINITIONS.map(
                    (definition: { id: DashboardTileId }, index: number): PlacedDashboardTile => ({
                        id: definition.id,
                        position: {
                            rowStart: Math.floor(index / component.dndColumns()) + 1,
                            columnStart: (index % component.dndColumns()) + 1,
                            rowSpan: 1,
                            columnSpan: 1,
                        },
                    }),
                ),
            };
            fixture.componentRef.setInput("value", allPlacedLayout);
            fixture.detectChanges();

            expect(component.availableTiles()).toHaveLength(0);
        });

        it("should maintain FIFO order independently of definitions", (): void => {
            fixture.detectChanges();

            const availableTypes = component
                .availableTiles()
                .map((def: DashboardTileDefinition): DashboardTileId => def.id);
            const expectedTypes = DASHBOARD_TILE_DEFINITIONS.filter(
                (def: DashboardTileDefinition): boolean =>
                    !component
                        .placedTiles()
                        .some((placedTile: PlacedDashboardTile): boolean => placedTile.id === def.id),
            ).map((def: DashboardTileDefinition): DashboardTileId => def.id);

            expect(availableTypes).toEqual(expectedTypes);
        });
    });

    describe("onTileDrop method", (): void => {
        it("should append a tile returned to the palette to the end of availableTiles", (): void => {
            fixture.detectChanges();

            // initial palette has tiles in DASHBOARD_TILE_DEFINITIONS order (minus Distance and Pace)
            const initialPaletteTypes = component
                .availableTiles()
                .map((definition: DashboardTileDefinition): DashboardTileId => definition.id);

            component.onTileDrop({
                movedToPalette: "distance",
                placedTiles: [
                    {
                        id: "pace",
                        position: { rowStart: 1, columnStart: 1, rowSpan: 1, columnSpan: 1 },
                    },
                ],
            });

            const paletteTypes = component
                .availableTiles()
                .map((definition: DashboardTileDefinition): DashboardTileId => definition.id);

            expect(paletteTypes[paletteTypes.length - 1]).toBe("distance");
            expect(paletteTypes.slice(0, initialPaletteTypes.length)).toEqual(initialPaletteTypes);
        });

        it("should remove a tile placed on the grid from availableTiles", (): void => {
            fixture.componentRef.setInput("value", { tiles: [] });
            fixture.detectChanges();

            expect(
                component
                    .availableTiles()
                    .some((tile: DashboardTileDefinition): boolean => tile.id === "distance"),
            ).toBe(true);

            component.onTileDrop({
                placedFromPalette: "distance",
                placedTiles: [
                    {
                        id: "distance",
                        position: { rowStart: 1, columnStart: 1, rowSpan: 1, columnSpan: 1 },
                    },
                ],
            });

            expect(
                component
                    .availableTiles()
                    .some((tile: DashboardTileDefinition): boolean => tile.id === "distance"),
            ).toBe(false);
        });

        it("should write the placed tiles to its value model on drop", (): void => {
            fixture.detectChanges();
            const valueSetSpy = vi.spyOn(component.value, "set");

            component.onTileDrop({
                placedTiles: [
                    {
                        id: "distance",
                        position: { rowStart: 1, columnStart: 1, rowSpan: 1, columnSpan: 1 },
                    },
                ],
            });

            expect(valueSetSpy).toHaveBeenCalledTimes(1);
            expect(valueSetSpy.mock.calls[0][0].tiles).toHaveLength(1);
            expect(valueSetSpy.mock.calls[0][0].tiles[0].id).toBe("distance");
        });
    });

    describe("setLayout method", (): void => {
        it("should replace the layout and rebuild the grid", (): void => {
            fixture.detectChanges();

            component.setLayout(DEFAULT_LANDSCAPE_LAYOUT);

            expect(component.value().tiles).toHaveLength(DEFAULT_LANDSCAPE_LAYOUT.tiles.length);
            expect(component.placedTiles()).toHaveLength(DEFAULT_LANDSCAPE_LAYOUT.tiles.length);
        });

        it("should not alias the layout it was handed", (): void => {
            fixture.detectChanges();

            component.setLayout(DEFAULT_LANDSCAPE_LAYOUT);

            expect(component.value().tiles).not.toBe(DEFAULT_LANDSCAPE_LAYOUT.tiles);
        });

        it("should empty the layout when handed no tiles", (): void => {
            fixture.detectChanges();

            component.setLayout({ tiles: [] });

            expect(component.value().tiles).toHaveLength(0);
            expect(component.placedTiles()).toHaveLength(0);
        });

        it("should return every tile to the palette when handed no tiles", (): void => {
            fixture.detectChanges();

            component.setLayout({ tiles: [] });

            expect(component.availableTiles()).toHaveLength(DASHBOARD_TILE_DEFINITIONS.length);
        });
    });

    describe("disabled and readonly", (): void => {
        const drop = (): void => {
            component.onTileDrop({ movedToPalette: "distance", placedTiles: [simpleTwoTileLayout[1]] });
        };

        it("should be editable by default", (): void => {
            fixture.detectChanges();

            expect(component.isEditingBlocked()).toBe(false);
        });

        it("should block editing when disabled", (): void => {
            fixture.componentRef.setInput("disabled", true);
            fixture.detectChanges();

            expect(component.isEditingBlocked()).toBe(true);
        });

        it("should block editing when readonly", (): void => {
            fixture.componentRef.setInput("readonly", true);
            fixture.detectChanges();

            expect(component.isEditingBlocked()).toBe(true);
        });

        it("should treat an explicit false string as not disabled", (): void => {
            fixture.componentRef.setInput("disabled", "false");
            fixture.detectChanges();

            expect(component.disabled()).toBe(false);
        });

        it("should ignore a drop while disabled", (): void => {
            fixture.detectChanges();
            fixture.componentRef.setInput("disabled", true);
            fixture.detectChanges();
            const layoutBefore = component.value();

            drop();

            expect(component.value()).toBe(layoutBefore);
        });

        it("should ignore a drop while readonly", (): void => {
            fixture.detectChanges();
            fixture.componentRef.setInput("readonly", true);
            fixture.detectChanges();
            const layoutBefore = component.value();

            drop();

            expect(component.value()).toBe(layoutBefore);
        });

        it("should ignore setLayout while disabled", (): void => {
            fixture.detectChanges();
            fixture.componentRef.setInput("disabled", true);
            fixture.detectChanges();
            const layoutBefore = component.value();

            component.setLayout({ tiles: [] });

            expect(component.value()).toBe(layoutBefore);
        });

        it("should stop the drag layer from starting a session while disabled", (): void => {
            fixture.detectChanges();
            fixture.componentRef.setInput("disabled", true);
            fixture.detectChanges();

            expect(fixture.debugElement.injector.get(DndStateService).isInteractionDisabled()).toBe(true);
        });

        it("should emit touch when a drop lands", (): void => {
            fixture.detectChanges();
            const touched = vi.fn();
            component.touch.subscribe(touched);

            drop();

            expect(touched).toHaveBeenCalledTimes(1);
        });

        it("should not emit touch for a drop that was blocked", (): void => {
            fixture.detectChanges();
            fixture.componentRef.setInput("readonly", true);
            fixture.detectChanges();
            const touched = vi.fn();
            component.touch.subscribe(touched);

            drop();

            expect(touched).not.toHaveBeenCalled();
        });
    });

    describe("palette bookkeeping on drop", (): void => {
        it("should not duplicate a tile returned to the palette", (): void => {
            fixture.detectChanges();

            component.onTileDrop({ movedToPalette: "distance", placedTiles: [simpleTwoTileLayout[1]] });

            const paletteIds = component
                .availableTiles()
                .map((definition: DashboardTileDefinition): DashboardTileId => definition.id);

            expect(new Set(paletteIds).size).toBe(paletteIds.length);
        });

        it("should keep the palette and the grid accounting for every tile after a drop", (): void => {
            fixture.detectChanges();

            component.onTileDrop({ movedToPalette: "distance", placedTiles: [simpleTwoTileLayout[1]] });

            expect(component.availableTiles()).toHaveLength(
                DASHBOARD_TILE_DEFINITIONS.length - component.placedTiles().length,
            );
        });
    });

    describe("value input change behavior", (): void => {
        it("should reinitialize placedTiles when a new value reference is provided", (): void => {
            fixture.detectChanges();

            component.onTileDrop({
                placedTiles: [
                    {
                        id: "distance",
                        position: { rowStart: 1, columnStart: 1, rowSpan: 1, columnSpan: 1 },
                    },
                ],
            });
            expect(component.placedTiles()).toHaveLength(1);

            const freshLayout: IDashboardLayoutConfig = {
                tiles: [
                    {
                        id: "distance",
                        position: { rowStart: 1, columnStart: 1, rowSpan: 1, columnSpan: 2 },
                    },
                    {
                        id: "pace",
                        position: { rowStart: 1, columnStart: 3, rowSpan: 1, columnSpan: 2 },
                    },
                ],
            };
            fixture.componentRef.setInput("value", freshLayout);
            fixture.detectChanges();

            expect(component.placedTiles()).toHaveLength(2);
            expect(component.placedTiles()[0].id).toBe("distance");
            expect(component.placedTiles()[1].id).toBe("pace");
        });

        it("should reinitialize placedTiles and availableTiles when a value with a new tile set is provided", (): void => {
            fixture.detectChanges();

            let emittedLayout: IDashboardLayoutConfig | undefined;
            vi.spyOn(component.value, "set").mockImplementation((layout: IDashboardLayoutConfig): void => {
                emittedLayout = layout;
            });

            component.onTileDrop({
                placedFromPalette: "heartRate",
                placedTiles: [
                    {
                        id: "distance",
                        position: { rowStart: 1, columnStart: 1, rowSpan: 1, columnSpan: 1 },
                    },
                    {
                        id: "pace",
                        position: { rowStart: 2, columnStart: 1, rowSpan: 1, columnSpan: 1 },
                    },
                    {
                        id: "heartRate",
                        position: { rowStart: 2, columnStart: 2, rowSpan: 1, columnSpan: 1 },
                    },
                ],
            });

            // parent echoes back the written layout (new tile set with heartRate)
            fixture.componentRef.setInput("value", emittedLayout);
            fixture.detectChanges();

            expect(component.placedTiles()).toHaveLength(3);
            expect(
                component
                    .availableTiles()
                    .some((t: DashboardTileDefinition): boolean => t.id === "heartRate"),
            ).toBe(false);
        });

        it("should preserve availableTiles FIFO order when the same tile set is echoed back", (): void => {
            fixture.detectChanges();

            // manually reorder availableTiles to put heartRate at the end (FIFO simulation)
            component.availableTiles.update(
                (tiles: Array<DashboardTileDefinition>): Array<DashboardTileDefinition> => {
                    const heartRate = tiles.find(
                        (definition: DashboardTileDefinition): boolean => definition.id === "heartRate",
                    );
                    const rest = tiles.filter(
                        (definition: DashboardTileDefinition): boolean => definition.id !== "heartRate",
                    );

                    return heartRate ? [...rest, heartRate] : rest;
                },
            );

            const reorderedIds = component
                .availableTiles()
                .map((def: DashboardTileDefinition): DashboardTileId => def.id);
            expect(reorderedIds[reorderedIds.length - 1]).toBe("heartRate");

            // echo back the exact same placed tile set (distance + pace, same IDs, different reference)
            const echoLayout: IDashboardLayoutConfig = {
                tiles: [...simpleTwoTileLayout] as Array<PlacedDashboardTile>,
            };
            fixture.componentRef.setInput("value", echoLayout);
            fixture.detectChanges();

            // availableTiles should NOT be reset to definition order; heartRate stays at end
            const afterEchoIds = component
                .availableTiles()
                .map((def: DashboardTileDefinition): DashboardTileId => def.id);
            expect(afterEchoIds[afterEchoIds.length - 1]).toBe("heartRate");
            expect(afterEchoIds).toEqual(reorderedIds);
        });

        it("should reinitialize with empty placedTiles when a value with no tiles is provided", (): void => {
            fixture.detectChanges();
            expect(component.placedTiles()).toHaveLength(2);

            fixture.componentRef.setInput("value", { tiles: [] });
            fixture.detectChanges();

            expect(component.placedTiles()).toHaveLength(0);
            expect(component.availableTiles()).toHaveLength(DASHBOARD_TILE_DEFINITIONS.length);
        });
    });
});

describe("TileLayoutEditorComponent as a bare-attribute host", (): void => {
    let fixture: ComponentFixture<BareAttributeHostComponent>;

    beforeEach(async (): Promise<void> => {
        await TestBed.configureTestingModule({
            imports: [BareAttributeHostComponent],
        }).compileComponents();

        fixture = TestBed.createComponent(BareAttributeHostComponent);
        fixture.detectChanges();
    });

    afterEach((): void => {
        fixture.destroy();
    });

    it("should accept disabled and readonly written as bare attributes", (): void => {
        const editor: TileLayoutEditorComponent = fixture.debugElement.query(
            By.directive(TileLayoutEditorComponent),
        ).componentInstance;

        expect(editor.disabled()).toBe(true);
        expect(editor.readonly()).toBe(true);
        expect(editor.isEditingBlocked()).toBe(true);
    });
});
