import { Component } from "@angular/core";
import { Layout } from "./layout/layout";
// import { RouterOutlet } from "@angular/router";
// import { invoke } from "@tauri-apps/api/core";

@Component({
  selector: "app-root",
  imports: [Layout],
  template: `<app-layout></app-layout>`,
})
export class AppComponent {
  constructor() {}
  // greetingMessage = "";
  // greet(event: SubmitEvent, name: string): void {
  //   event.preventDefault();
  //   // Learn more about Tauri commands at https://tauri.app/develop/calling-rust/
  //   invoke<string>("greet", { name }).then((text) => {
  //     this.greetingMessage = text;
  //   });
  // }
}
