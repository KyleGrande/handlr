# Handlr default workspace

This is the production starter workspace, not an experimental layout demo.
Spaces, Agents, Files, Changes, Machines and Layouts are enabled by default.
They can be hidden or rearranged; they are not mandatory. Optional Context,
Toolbox, Rigs and Ticket are separate installations and are not started here.

## Composition

Files and Changes share the Code group. The navigation group has Spaces,
Agents, Machines and Layouts views. The terminal center uses the bundled Tabs
and Pane UI. Existing panel IDs are retained for compatibility.
The SVG is a schematic Settings thumbnail, not a visual acceptance screenshot.

## Source and generation

`handlr/release-defaults.json` lists the default-enabled panels and optional tools.
`workspaces/panel-workspace-native.json` is the authored composition.
`npm run build` in `handlr/` regenerates the terminal-center layout from the
shipped main layout. Native tests use their separate rich workspace fixture.

## Installation

The public packager seeds missing configuration only. Existing personal layouts,
mod customizations, workspace data and Core sessions are not overwritten.
See `handlr/RELEASING.md` for candidate preparation and public-release gates.
