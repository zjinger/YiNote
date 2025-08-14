import { Injectable, signal } from "@angular/core";
import { invoke } from "@tauri-apps/api/core";
import { Task } from "./todo.model";

const STORAGE_KEY = "todo:list";
@Injectable({
  providedIn: "root",
})
export class TodoService {
  addTodo = (title: string) => invoke<number>("add_todo", { title });
  listTodos = (onlyUndone = false) =>
    invoke<Task[]>("list_todos", { onlyUndone });
  setDone = (id: number, done: boolean) => invoke("set_done", { id, done });
  deleteTodo = (id: number) => invoke("delete_todo", { id });
  openDbDir = () => invoke("open_db_dir"); // 直接打开数据库目录（资源管理器）

  list = signal<Task[]>(this.restore());

  private persist() {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(this.list()));
    } catch {}
  }

  set(list: Task[]) {
    this.list.set(list);
    this.persist();
  }
  update(mutator: (list: Task[]) => Task[]) {
    this.list.update(mutator);
    this.persist();
  }

  private restore(): Task[] {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (raw) return JSON.parse(raw);
    } catch {}
    return [];
  }
}
