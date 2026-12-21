import { Routes } from '@angular/router';

/**
 * The URL encodes navigation state only (`/`, `/:section`, `/:section/:itemId`); NavigationService
 * parses it. There are no routed components, so a single catch-all with no outlet content suffices
 * and browser Back/Forward drive the camera and drawer. The 3D feature is lazy-loaded in App.
 */
export const routes: Routes = [{ path: '**', children: [] }];
