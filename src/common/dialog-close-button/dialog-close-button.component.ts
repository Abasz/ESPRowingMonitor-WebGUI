import { Component, ElementRef, inject, input, InputSignal, OnInit } from "@angular/core";
import { MatIconButton } from "@angular/material/button";
import { MatIcon } from "@angular/material/icon";
import { MatTooltip } from "@angular/material/tooltip";

import { Position } from "./dialog-close-button";

@Component({
    selector: "app-dialog-close-button",
    templateUrl: "./dialog-close-button.component.html",
    styleUrl: "./dialog-close-button.component.scss",
    imports: [MatIconButton, MatTooltip, MatIcon],
})
export class DialogCloseButtonComponent implements OnInit {
    private readonly elRef: ElementRef = inject(ElementRef);

    readonly position: InputSignal<Position> = input<Position>("relative");

    ngOnInit(): void {
        this.elRef.nativeElement.firstElementChild.style.position = this.position;
    }
}
