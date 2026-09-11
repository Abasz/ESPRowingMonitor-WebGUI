import { Routes } from "@angular/router";

export const routes: Routes = [
    {
        path: "",
        loadComponent: async (): Promise<
            typeof import("./dashboard/dashboard.component").DashboardComponent
        > => (await import("./dashboard/dashboard.component")).DashboardComponent,
    },
    {
        path: "session/:sessionId",
        loadComponent: async (): Promise<
            typeof import("./session-detail/session-detail.component").SessionDetailComponent
        > => (await import("./session-detail/session-detail.component")).SessionDetailComponent,
    },
    { path: "**", redirectTo: "" },
];
