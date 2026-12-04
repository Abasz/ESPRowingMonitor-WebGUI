import { Component, EventEmitter, inject, signal, WritableSignal } from "@angular/core";
import { MatProgressSpinner } from "@angular/material/progress-spinner";

import { SpinnerOverlayRef } from "./spinner-overlay-ref";

@Component({
    selector: "app-spinner",
    templateUrl: "./spinner-overlay.component.html",
    styleUrl: "./spinner-overlay.component.scss",
    imports: [MatProgressSpinner],
})
export class SpinnerOverlayComponent {
    readonly dialogRef: SpinnerOverlayRef = inject(SpinnerOverlayRef);

    readonly animationState: WritableSignal<"enter" | "leave"> = signal("enter");
    readonly animationStateChanged: EventEmitter<AnimationEvent> = new EventEmitter<AnimationEvent>();

    onAnimationDone(event: AnimationEvent): void {
        this.animationStateChanged.emit(event);
    }

    onAnimationStart(event: AnimationEvent): void {
        this.animationStateChanged.emit(event);
    }

    startExitAnimation(): void {
        this.animationState.set("leave");
    }
}
