import { Component, EventEmitter, Input, Output } from "@angular/core";
import { Task } from "../todo.model";
import { CommonModule } from "@angular/common";
import { CdkDragHandle } from "@angular/cdk/drag-drop";
import { NzTagModule } from "ng-zorro-antd/tag";
import { NzCheckboxModule } from "ng-zorro-antd/checkbox";
import { FormsModule } from "@angular/forms";
import { NzIconModule } from "ng-zorro-antd/icon";
import { NzButtonModule } from "ng-zorro-antd/button";
@Component({
  selector: "app-todo-item",
  imports: [
    CommonModule,
    CdkDragHandle,
    NzTagModule,
    NzCheckboxModule,
    FormsModule,
    NzIconModule,
    NzButtonModule,
  ],
  templateUrl: "./todo-item.html",
  styleUrl: "./todo-item.less",
})
export class TodoItem {
  @Input({ required: true }) item!: Task;
  @Output() toggle = new EventEmitter<void>();
  @Output() edit = new EventEmitter<void>();
  @Output() remove = new EventEmitter<void>();
}
