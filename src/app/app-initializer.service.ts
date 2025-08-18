import { inject } from "@angular/core";
import { ThemeService } from "./theme.service";
export function initializeApp(): Promise<Event> {
  const themeService = inject(ThemeService);
  return themeService.loadTheme();
}
