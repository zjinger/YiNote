import {
  CdkDragDrop,
  DragDropModule,
  moveItemInArray,
} from "@angular/cdk/drag-drop";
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

@Component({
  selector: "app-todo",
  imports: [CommonModule, FormsModule, DragDropModule, TodoItem],
  templateUrl: "./todo.html",
  styleUrl: "./todo.less",
})
export class Todo {
  todos!: WritableSignal<Task[]>; // 先声明（非空断言）
  constructor(private store: TodoService) {
    this.todos = this.store.list;
    // 主题恢复
    const t =
      (localStorage.getItem("todo:theme") as "dark" | "light") || "dark";
    this.theme.set(t);
    document.documentElement.classList.toggle("light", t === "light");

    // 持久化（服务已做，这里确保 Signals 触发）
    effect(() => {
      void this.store.list();
    });
  }
  // 表单
  newTitle = signal("");
  newDue = signal<string | null>(null);
  newPriority = signal<Priority>("normal");

  // 主题
  theme = signal<"dark" | "light">("dark");
  toggleTheme() {
    const next = this.theme() === "dark" ? "light" : "dark";
    this.theme.set(next);
    document.documentElement.classList.toggle("light", next === "light");
    try {
      localStorage.setItem("todo:theme", next);
    } catch {}
  }

  // 视图控制
  query = signal("");
  currentFilter = signal<"all" | "active" | "done">("all");
  sortKey = signal<"" | "pri-desc" | "pri-asc" | "date-asc">("");

  // 编辑弹窗状态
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
    (
      document.getElementById("todo-edit-dlg") as HTMLDialogElement
    )?.showModal();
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
    this.closeEdit();
  }

  closeEdit() {
    (document.getElementById("todo-edit-dlg") as HTMLDialogElement)?.close();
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
  remove(task: Task) {
    this.store.update((list) => list.filter((t) => t.id !== task.id));
  }
  clearDone() {
    this.store.update((list) => list.filter((t) => !t.done));
  }
  setFilter(f: "all" | "active" | "done") {
    this.currentFilter.set(f);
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
