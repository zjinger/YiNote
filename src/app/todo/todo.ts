import {
  CdkDragDrop,
  DragDropModule,
  moveItemInArray,
} from "@angular/cdk/drag-drop";
import dayjs from "dayjs";
import { CommonModule } from "@angular/common";
import {
  Component,
  computed,
  effect,
  signal,
  WritableSignal,
} from "@angular/core";
import { FormsModule } from "@angular/forms";
import { TodoItem } from "./todo-item/todo-item";
import { dateToNum, Priority, priRank, Task, uuid } from "./todo.model";
import { TodoService } from "./todo.service";
import { NzButtonModule } from "ng-zorro-antd/button";
import { NzInputModule } from "ng-zorro-antd/input";
import { NzDatePickerModule } from "ng-zorro-antd/date-picker";
import { NzSelectModule } from "ng-zorro-antd/select";
import { NzIconModule } from "ng-zorro-antd/icon";
import { NzModalModule, NzModalService } from "ng-zorro-antd/modal";
@Component({
  selector: "app-todo",
  imports: [
    CommonModule,
    FormsModule,
    DragDropModule,
    TodoItem,
    NzButtonModule,
    NzInputModule,
    NzDatePickerModule,
    NzSelectModule,
    NzIconModule,
    NzModalModule,
  ],
  templateUrl: "./todo.html",
  styleUrl: "./todo.less",
})
export class Todo {
  todos!: WritableSignal<Task[]>; // 先声明（非空断言）
  constructor(private store: TodoService, private modal: NzModalService) {
    this.todos = this.store.list;
    // 持久化（服务已做，这里确保 Signals 触发）
    effect(() => {
      void this.store.list();
    });
  }
  // 表单
  newTitle = signal("");
  newDue = signal<string | null>(null);
  newPriority = signal<Priority>("normal");

  // 视图控制
  query = signal("");
  currentFilter = signal<"all" | "active" | "done">("all");
  sortKey = signal<"" | "pri-desc" | "pri-asc" | "date-asc">("");

  // 编辑弹窗状态
  isVisible = false;
  editing = signal<Task | null>(null);
  editModel = signal<{
    title: string;
    due?: string;
    priority: Priority;
  }>({ title: "", priority: "normal" });

  openEdit(task: Task) {
    this.editing.set(task);
    this.editModel.set({
      title: task.title,
      due: task.due,
      priority: task.priority,
    });
    this.isVisible = true;
  }

  saveEdit() {
    const v = this.editModel();
    const target = this.editing();
    if (!target) return;
    // 更新列表
    this.todos.update((list) =>
      list.map((t) =>
        t === target
          ? {
              ...t,
              title: v.title.trim() || t.title,
              due: v.due,
              priority: v.priority,
            }
          : t
      )
    );
    this.store.update(this.todos);
    this.closeEdit();
  }

  closeEdit() {
    this.isVisible = false;
    this.editing.set(null);
  }

  // 派生
  filtered = computed(() => {
    const q = this.query().trim().toLowerCase();
    const f = this.currentFilter();
    let arr = this.todos();

    if (q) arr = arr.filter((t) => t.title.toLowerCase().includes(q));
    if (f === "active") arr = arr.filter((t) => !t.done);
    else if (f === "done") arr = arr.filter((t) => t.done);

    const s = this.sortKey();
    if (s === "pri-desc")
      arr = [...arr].sort((a, b) => priRank(b.priority) - priRank(a.priority));
    else if (s === "pri-asc")
      arr = [...arr].sort((a, b) => priRank(a.priority) - priRank(b.priority));
    else if (s === "date-asc")
      arr = [...arr].sort((a, b) => dateToNum(a.due) - dateToNum(b.due));
    else arr = [...arr];

    return arr;
  });

  stats = computed(() => {
    const list = this.todos();
    const done = list.filter((t) => t.done).length;
    return { total: list.length, done };
  });

  // 动作
  add() {
    const title = this.newTitle().trim();
    if (!title) return;
    const t: Task = {
      id: uuid(),
      title,
      done: false,
      due: this.newDue() || undefined,
      priority: this.newPriority(),
      createdAt: new Date().toISOString(),
    };
    this.store.update((list) => [t, ...list]);
    this.newTitle.set("");
    this.newDue.set(null);
    this.newPriority.set("normal");
  }

  toggle(task: Task) {
    this.store.update((list) =>
      list.map((t) => (t.id === task.id ? { ...t, done: !t.done } : t))
    );
  }
  async remove(task: Task) {
    this.modal.confirm({
      nzTitle: "删除任务",
      nzContent: `确定删除“${task.title}”吗？此操作不可撤销。`,
      nzOkText: "删除",
      nzCancelText: "取消",
      nzOnOk: () => {
        this.store.update((list) => list.filter((t) => t.id !== task.id));
      },
    });
  }

  clearDone() {
    this.store.update((list) => list.filter((t) => !t.done));
  }
  setFilter(f: "all" | "active" | "done") {
    this.currentFilter.set(f);
  }

  onChange(result: Date | null, type: "add" | "edit" = "add"): void {
    if (result) {
      const formatted = dayjs(result).format("YYYY-MM-DD HH:mm:ss");
      if (type == "add") {
        this.newDue.set(formatted);
      } else {
        this.editModel().due = formatted;
      }
    }
  }

  onOk(result: Date | Date[] | null, type: "add" | "edit" = "add"): void {
    if (result && result instanceof Date) {
      this.onChange(result, type);
    }
  }

  exportData() {}

  // 拖拽排序
  drop(e: CdkDragDrop<Task[]>) {
    const arr = [...this.filtered()]; // 视图数组
    moveItemInArray(arr, e.previousIndex, e.currentIndex);
    // 将视图顺序映射回原数组顺序：用 id 排序重排
    const order = new Map(arr.map((t, i) => [t.id, i] as const));
    this.todos.update((list) =>
      [...list].sort((a, b) => (order.get(a.id) ?? 0) - (order.get(b.id) ?? 0))
    );
  }

  trackById = (_: number, item: Task) => item.id;
}
