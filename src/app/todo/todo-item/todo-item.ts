import { Component, EventEmitter, Input, Output } from "@angular/core";
import { Task } from "../todo.model";
import { CommonModule } from "@angular/common";
import { CdkDragHandle } from "@angular/cdk/drag-drop";
@Component({
  selector: "app-todo-item",
  imports: [CommonModule, CdkDragHandle],
  templateUrl: "./todo-item.html",
  styleUrl: "./todo-item.less",
})
export class TodoItem {
  @Input({ required: true }) item!: Task;
  @Output() toggle = new EventEmitter<void>();
  @Output() edit = new EventEmitter<void>();
  @Output() remove = new EventEmitter<void>();
}
