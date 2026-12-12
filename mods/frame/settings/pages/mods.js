import { div } from "gpui-kit";
import { h_flex, v_flex } from "gpui-base";
import { appHome, exec, layout, readTextFile, run, shared, setShared, window } from "herdr";
import { readMods, modCommand, modPanels } from "../mods.js";

export const modsPage = {
  enterMods(cx) {
    cx.spawn(async cx => { await this.loadMods(); cx.notify(); });
    this.modsPoll = cx.timer.every(3000, cx => {
      if (window()?.visible) cx.spawn(async cx => { await this.loadModWorkspace(); cx.notify(); });
    });
  },

  leaveMods() {
    this.modsPoll?.cancel();
    this.modsPoll = null;
  },

  async loadMods() {
    if (this.modLoading) return;
    this.modLoading = true;
    try {
      this.modList = await readMods({ home: appHome(), platform: window()?.platform, exec, readTextFile });
      this.modError = null;
      await this.loadModWorkspace();
    } catch (error) { this.modError = String(error?.message ?? error); }
    finally { this.modLoading = false; }
  },

  async loadModWorkspace() {
    const name = layout()?.workspace;
    if (!name) { this.modWorkspace = null; this.modWorkspaceError = null; return; }
    if (this.modWorkspaceLoading || this.modBusy) return;
    this.modWorkspaceLoading = true;
    try {
      const snapshot = await modCommand(exec, "workspace.inspect");
      if (!Number.isSafeInteger(snapshot.revision) || !snapshot.document?.panels || !Array.isArray(snapshot.document.groups)) throw new Error("The workspace could not be read.");
      if (layout()?.workspace !== name) return;
      this.modWorkspace = { name, ...snapshot };
      this.modWorkspaceError = null;
    } catch (error) { this.modWorkspace = null; this.modWorkspaceError = String(error?.message ?? error); }
    finally { this.modWorkspaceLoading = false; }
  },

  setModEnabled(mod, enabled, cx) {
    if (this.modBusy || this.modWorkspaceLoading || !mod.panel || !this.modWorkspace || this.modWorkspace.name !== layout()?.workspace) return;
    const name = this.modWorkspace.name;
    this.modBusy = true;
    cx.spawn(async cx => {
      try {
        // Read a fresh revision: concurrent drags/edits must reject stale changes.
        const snapshot = await modCommand(exec, "workspace.inspect");
        if (layout()?.workspace !== name) throw new Error("The workspace changed. Refresh and try again.");
        const ids = modPanels(snapshot.document, mod.id);
        if (enabled) await modCommand(exec, "workspace.open", { name: mod.id });
        else if (ids.length) await modCommand(exec, "workspace.apply", { transaction: {
          expected_revision: snapshot.revision, commands: ids.map(panel_id => ({ op: "hide_panel", panel_id })),
        } });
        this.modWorkspaceError = null;
      } catch (error) { this.modWorkspaceError = String(error?.message ?? error); }
      finally {
        this.modBusy = false;
        // Do not claim a failed change succeeded; refresh the actual membership.
        const actionError = this.modWorkspaceError;
        await this.loadModWorkspace();
        if (actionError) this.modWorkspaceError = actionError;
        cx.notify();
      }
    });
    cx.notify();
  },

  openMod(mod) {
    if (!mod.openable) return;
    this.closeWindow();
    run(mod.panel && layout()?.workspace ? "workspace.open" : "mod.open", { name: mod.id });
  },

  mods(t) {
    if (this.modDetail) return this.modSettingsPage(t);
    const list = this.modList ?? [];
    const body = v_flex().w_full()
      .child(this.heading(t, "Mods"))
      .child(div().pb(16).text_size(13).line_height("19px").text_color(t.dim).child("Enable or disable panels in this workspace while keeping their data and running work."))
      .child(h_flex().gap(8).pb(14)
        .child(this.button(t, "st-mod-refresh", this.modLoading ? "Refreshing…" : "Refresh", (_e, cx) => {
          cx.spawn(async cx => { await this.loadMods(); cx.notify(); });
          cx.notify();
        }))
        .child(this.button(t, "st-mod-updates", "Review panel updates", () => run("mod.update"))));
    if (this.modError) body.child(div().pb(12).text_size(12.5).text_color(t.blocked).child(`Could not refresh mods: ${this.modError}${this.modList ? " Showing the last loaded list." : ""}`));
    if (this.modWorkspaceError) body.child(div().pb(12).text_size(12.5).text_color(t.blocked).child(this.modWorkspaceError));
    if (!layout()?.workspace) body.child(div().pb(12).text_size(12.5).text_color(t.dim).child("Choose a panel workspace to enable or disable panels here. Open is available in regular layouts."));
    if (this.modList === null) return body.child(div().py(14).text_size(13).text_color(t.dim).child(this.modLoading ? "Reading installed mods…" : "The mod list is unavailable. Try Refresh."));
    if (!list.length) return body.child(div().py(14).text_size(13).text_color(t.dim).child("No mods are installed in this app home."));
    body.child(div().pb(8).text_size(12).text_color(t.dim).child(`${list.length} installed`));
    for (const [title, group] of [["Handlr mods", list.filter(mod => mod.handlr)], ["Other installed mods", list.filter(mod => !mod.handlr)]]) {
      if (!group.length) continue;
      body.child(this.heading(t, title));
      for (const mod of group) {
        const hasSettings = !mod.error && Boolean(mod.settings?.length);
        const control = h_flex().gap(8).items_center()
          .when(mod.panel && Boolean(this.modWorkspace) && this.modWorkspace.name === layout()?.workspace, el => {
            const on = modPanels(this.modWorkspace.document, mod.id).length > 0;
            return el.child(v_flex().gap(4).items_center().opacity(this.modBusy ? 0.5 : 1)
              .child(div().text_size(11).text_color(t.dim).child("Enabled in workspace"))
              .child(this.toggle(t, `st-mod-enabled-${mod.id}`, on, (_e, cx) => { cx.stop_propagation(); this.setModEnabled(mod, !on, cx); })));
          })
          .when(mod.pending, el => el.child(this.button(t, `st-mod-review-${mod.id}`, "Review update", (_e, cx) => { cx.stop_propagation(); run("mod.update", { name: mod.id }); })))
          .when(mod.openable, el => el.child(this.button(t, `st-mod-open-${mod.id}`, "Open", (_e, cx) => { cx.stop_propagation(); this.openMod(mod); })))
          .when(hasSettings, el => el.child(this.button(t, `st-mod-settings-${mod.id}`, "Settings ›", (_e, cx) => { cx.stop_propagation(); this.selectMod(mod.id, cx); })));
        body.child(this.row(t, mod.title, `${mod.about} · ${mod.kind} · ${mod.id}`, control)
          .when(hasSettings, el => el.cursor_pointer().on_click((_e, cx) => this.selectMod(mod.id, cx))));
        if (mod.error) body.child(div().py(6).text_size(12).text_color(t.blocked).child(mod.error));
      }
    }
    return body;
  },

  selectMod(id, cx) {
    if (id === "machines") return this.selectSection("machines", cx);
    this.modDetail = id;
    this.modSettingsError = null;
    if (!this.modList) cx.spawn(async cx => { await this.loadMods(); cx.notify(); });
    cx.notify();
  },

  modSetting(t, mod, item) {
    const id = `st-mod-option-${mod.id}-${item.id}`;
    if (item.type === "action") {
      const control = this.button(t, id, item.label ?? "Open", (_e, cx) => this.changeModSetting(item, undefined, cx));
      return this.row(t, item.title, item.description, control);
    }
    const on = item.on ?? true, off = item.off ?? false;
    const value = item.setting ? this.person[item.setting] : shared(item.shared);
    const enabled = (value ?? item.default ?? false) === on;
    const control = this.toggle(t, id, enabled, (_e, cx) => this.changeModSetting(item, enabled ? off : on, cx));
    return this.row(t, item.title, item.description, control);
  },

  changeModSetting(item, value, cx) {
    if (item.setting) return this.change(person => { person[item.setting] = value; }, cx);
    if (item.command) {
      if (this.modSettingBusy) return;
      this.modSettingBusy = true;
      cx.spawn(async cx => {
        try {
          await modCommand(exec, item.command, { ...(item.args ?? {}), ...(item.argument ? { [item.argument]: value } : {}) });
          this.modSettingsError = null; await this.loadModWorkspace();
        } catch (error) { this.modSettingsError = String(error?.message ?? error); }
        finally { this.modSettingBusy = false; cx.notify(); }
      });
    } else if (item.shared) { setShared(item.shared, value); cx.notify(); }
  },

  modSettingsPage(t) {
    const mod = this.modList?.find(item => item.id === this.modDetail);
    const body = v_flex().w_full()
      .child(this.button(t, "st-mod-back", "‹ Mods", (_e, cx) => { this.modDetail = null; this.modSettingsError = null; cx.notify(); }))
      .child(this.heading(t, mod?.title ?? this.modDetail));
    if (!mod) return body.child(div().py(12).text_color(t.dim).child(this.modLoading ? "Reading mod settings…" : "This mod is no longer installed."));
    body.child(div().pb(12).text_color(t.dim).child(mod.about));
    if (this.modSettingsError) body.child(div().py(8).text_color(t.blocked).child(this.modSettingsError));
    if (mod.error) return body.child(div().py(8).text_color(t.blocked).child(mod.error));
    body.children((mod.settings ?? []).map(item => this.modSetting(t, mod, item)));
    if (!mod.settings?.length) body.child(div().py(12).text_color(t.dim).child("This mod does not declare additional settings."));
    if (mod.panel && this.modWorkspace && this.modWorkspace.name === layout()?.workspace) {
      const on = modPanels(this.modWorkspace.document, mod.id).length > 0;
      body.child(this.row(t, "Show in workspace", "Hide this panel without deleting its data or uninstalling the mod.",
        this.toggle(t, `st-mod-detail-enabled-${mod.id}`, on, (_e, cx) => this.setModEnabled(mod, !on, cx))));
    }
    if (mod.openable) body.child(this.button(t, `st-mod-detail-open-${mod.id}`, "Open mod", () => this.openMod(mod)));
    return body;
  },
};
