# Align

Align is a browser based motion design editor for turning images and short video clips into animated compositions. Choose a template, add media, adjust its motion and visual treatment, then export a still or animation. The editor combines a live canvas preview with template, media, text, project, composition, animation, visual, and export controls.

## What the app does

### Templates and motion

The template browser organizes 171 built in templates into 11 categories: Signature, Transitions, Carousel & Slider, Ring & Orbit, Stack & Grid, 3D Showcase, Liquid Glass, Infinite Gallery, Kinetic, Sculpture, and Choreography. Templates define their own card arrangement, timing, and controls. Select a template to expose its editable parameters in the Controls panel.

The shared Animation panel can set duration, alternate playback, movement mode, direction, speed, per-card timing window, tilt, easing, and preview frame rate. Template timing remains the default when duration is set to Template.

### Media

Add images and videos by selecting or dropping files into the editor. Reorder media, shuffle its assignment, and choose from the built in procedural media sets and curated media library. Media items become the visual cards used by the selected template.

Uploaded media blobs are stored in the browser's IndexedDB database. The current draft is autosaved in browser storage, and media references are restored when the app reopens. The Project panel also supports browser-saved projects, JSON project files, and reopening saved work.

### Composition and canvas

Choose a social aspect preset or a supported frame ratio, preview safe areas, and adjust canvas padding. Composition controls include optional card distribution, horizontal or vertical arrangement, fill, columns, gap, symmetry, fade, position offsets, and normal or organic displacement. The template composition uses its own design coordinates while the output frame ratio changes.

### Text and brand content

The Text panel contains the editable title and label content and its presentation options. The Brand panel supports brand colors, fonts, and logo selection/upload. Titles, labels, and logos can be positioned and styled over the rendered composition. The Visual panel's looks preserve the project's text and logo content while applying appearance presets.

### Visual styling

The Visual panel provides one-click looks and controls for the background, cards, shadows, shading, blur, card glass, edge glass, lens effects, camera, and post-processing. Available background styles include solid, gradient, mesh, aurora, grid, dots, holographic, spotlight, and plasma treatments. Visual controls can be adjusted independently of the selected template.

### Preview and export

The canvas supports playback, scrubbing, preview quality, fullscreen, grid and safe-zone overlays, and aspect-ratio selection. Export options include:

- **Video:** MP4 or WebM, resolution, frame rate, quality, duration, seamless looping.
- **GIF:** width, frame rate, and color count.
- **Image:** PNG, JPEG, or WebP, output scale, and transparency where supported.
- **Image sequence:** frame rate and transparency, packaged as a ZIP archive.

Video encoding uses the browser's WebCodecs API. Codec and resolution availability depends on the browser and device. Export encoders and some font files are loaded from external CDNs, so network access is needed for those resources.

## Getting started

The application lives in the `app/` directory and uses Vite.

```bash
cd app
npm install
npm run dev
```

Open the local URL printed by Vite. For the most complete export support, use a recent version of Chrome or Edge, or a recent Safari version with WebCodecs support.

## Development commands

Run these from `app/`:

```bash
npm run dev          # Start the development server
npm run typecheck    # Run TypeScript project checks
npm test             # Run the Vitest test suite once
npm run test:watch   # Run Vitest in watch mode
npm run build        # Typecheck and create a production build in app/dist
npm run preview      # Serve the production build locally
```

## Architecture overview

The application is a React and TypeScript single page app. Zustand stores project and UI state. Template definitions are grouped by category in `app/src/templates/catalog/` and assembled by `app/src/templates/registry.ts`.

The rendering pipeline builds a frame descriptor from project state in `app/src/engine/buildFrame.ts`. Template layout functions, camera and timing helpers, composition transforms, and media selection contribute to that descriptor. The canvas renderer draws the preview and export frames. Export routines render at requested timestamps and encode the resulting frames in the browser.

Project state types and defaults live in `app/src/state/`. Draft persistence, project migration, browser project storage, and media restoration are handled there and in `app/src/media/`. The editor UI is split into shell, canvas, controls, and panel components under `app/src/ui/`.

## Scope

Align is a client-side editor prototype. It does not currently provide a server-backed collaboration workflow. Browser storage is tied to the local browser profile; use project-file export to keep a portable copy of a project. Availability of video formats, resolution, and frame rates depends on browser encoder support.
