import { Component, effect, signal } from "@angular/core";
import { RouterOutlet } from "@angular/router";
import { NzBreadCrumbModule } from "ng-zorro-antd/breadcrumb";
import { NzIconModule } from "ng-zorro-antd/icon";
import { NzLayoutModule } from "ng-zorro-antd/layout";
import { NzMenuModule } from "ng-zorro-antd/menu";
import { NzAvatarModule } from "ng-zorro-antd/avatar";
import { NzButtonModule } from "ng-zorro-antd/button";
import { ThemeService, ThemeType } from "../theme.service";
@Component({
  selector: "app-layout",
  standalone: true,
  imports: [
    RouterOutlet,
    NzBreadCrumbModule,
    NzIconModule,
    NzMenuModule,
    NzLayoutModule,
    NzAvatarModule,
    NzButtonModule,
  ],
  templateUrl: "./layout.html",
  styleUrl: "./layout.less",
})
export class Layout {
  protected readonly date = new Date();
  protected isCollapsed: boolean = true;
  currentTheme = signal<ThemeType>(ThemeType.dark);
  constructor(private themeService: ThemeService) {}
  toggleTheme() {
    this.themeService.toggleTheme().then();
    this.currentTheme.set(this.themeService.currentTheme);
  }
}
