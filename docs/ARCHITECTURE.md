# Architecture

The application has a layered architecture: the GUI layer, the backend layer and the data storage layer, which all communicate through the shared project data object to keep all of the state in sync.

## GUI Layer

Our application uses the React framework with TypeScript, although everything outside the GUI layer is agnostic to this choice.

Our component library is Mantine which is easy to customise but has many pre-existing components for us to import and use. Tailwind is integrated using [tailwind-preset-mantine](https://github.com/songkeys/tailwind-preset-mantine). This means we can use tailwind classes for layout etc. We use Lucide-react for all if our icons.

Our 3D view uses the React 3 Fibre library that wraps 3.js within the React framework and includes the drei library for its helpful additions. A few components are vendored as required when they needed adjustment for our application.

Our 2D view uses the react-konva library that wraps konva that provides a nice interface to draw interactive 2D shapes on a canvas.

## Backend layer

The backend uses vanilla TypeScript, decoupled from the React implementation details. Zod is used to verify that the files uploaded by the user meet the correct schema.

## Data storage layer

The data storage uses Dexie, storing the project files in IndexedDB.

## Shared project data object

State is synchronised between these 3 layers using our shared project data object, which is built using Zustand and immer. The ephemeral storage is used for temporary state compared to the persistent storage used for state that needs to be saved when the page is reloaded.

![High-level architecture diagram](./architecture.png)

# Directory Structure

All of the source code lives in `/src`.
The static files and assets that need to be served by the server at a fixed position live in `/public`.
The root files contain basic configuration and boilerplate that rarely needs to be adjusted

Within `/src`, we split up the application into several folders:

- `/src/app` for boilerplate React setup and Router
- `/src/pages` for each of the pages that the Router can show
- `/src/features` for clusters of functionality used by pages
  - `/src/features/Help` for the components and assets for the help page.
  - `/src/features/Project` for the project UI logic, such as listing them and deleting.
  - `/src/features/Workspace` for the components and logic for slice and crossover visualisation, selection and editing
- `/src/components` for each of the generic re-usable components
- `/src/stores` for the project data object, containing both persistent and ephemeral storage to communicate data with the backend
- `/src/backend` for all the business logic decoupled from our React implementation details
  - `/src/backend/dna` for our business logic for operations performed on the DNA structure itself
  - `/src/backend/export` for exporting our project to each of the file formats
  - `/src/backend/fileFormats` for parsing our project and the cadnano file
  - `/src/backend/project` to provide the interface between the backend and the frontend and stores
- `/src/utils` for utility code and helper functions re-used across the application

We also have `/src/test-utils` to provide helpers for our tests and `/src/assets` for static assets imported by the application dynamically.
