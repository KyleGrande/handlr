import { div } from "gpui-kit";
import { h_flex, v_flex, SliderState, Slider, SliderTrack, SliderIndicator, SliderThumb } from "gpui-base";
import { notify, settings, shared } from "herdr";
import { glassEnabled, glassSupported, glassBackground, glassFrost, glassTerminal, setGlassFinish, setGlass, startGlass } from "./glass.js";

// Keep the app canvas intact; only panel layers and outlines become transparent.
// Theme/appearance changes still apply. Keep custom colors for restoration.
function toggleSeamless(person) {
  const keys = ["chrome", "surface", "border"];
  person.colors ??= {};
  if (!person.seamless) {
    person.seamless_colors = Object.fromEntries(keys.filter(key => Object.hasOwn(person.colors, key)).map(key => [key, person.colors[key]]));
    for (const key of keys) person.colors[key] = "#00000000";
    person.seamless = true;
  } else {
    // The earlier preset also cleared canvas. Restore it when disabling that
    // version so existing settings do not retain its transparent app background.
    if (person.colors.canvas === "#00000000") {
      if (Object.hasOwn(person.seamless_colors ?? {}, "canvas")) person.colors.canvas = person.seamless_colors.canvas;
      else delete person.colors.canvas;
    }
    for (const key of keys) {
      // Preserve colors edited independently while the preset was enabled.
      if (person.colors[key] !== "#00000000") continue;
      if (Object.hasOwn(person.seamless_colors ?? {}, key)) person.colors[key] = person.seamless_colors[key];
      else delete person.colors[key];
    }
    delete person.seamless;
    delete person.seamless_colors;
    if (!Object.keys(person.colors).length) delete person.colors;
  }
}

export const appearance = {
  initGlass(cx) {
    startGlass(cx);
    this.glassSliders = {};
    this.glassWrites = new Map();
    for (const [key, read] of [["background", glassBackground], ["frost", glassFrost], ["terminal", glassTerminal]]) {
      const state = this.glassSliders[key] = SliderState.new({ min: 0, max: 100, step: 1, value: read() });
      state.on("change", (_value, cx) => {
        if (this.glassSeeding) return;
        const name = String(shared("layout") ?? "main");
        const savedKey = key === "terminal" ? (settings().dark ? "terminal_dark" : "terminal_light") : key;
        const job = { values: { ...this.glassWrites.get(name)?.values, [savedKey]: state.value() } };
        this.glassWrites.set(name, job);
        cx.notify();
        // Coalesce changed controls per layout without pinning untouched defaults.
        cx.timer.after(200, cx => {
          if (this.glassWrites.get(name) !== job) return;
          cx.spawn(async cx => {
            try { await setGlassFinish(job.values, name); }
            catch (error) { notify({ title: "Glass was not changed", body: String(error?.message ?? error), level: "error" }); }
            finally { if (this.glassWrites.get(name) === job) this.glassWrites.delete(name); cx.notify(); }
            cx.notify();
          });
        });
      });
    }
  },

  appearancePreset(glass, cx) {
    if (this.appearanceBusy) return;
    this.appearanceBusy = true;
    cx.spawn(async cx => {
      try {
        if (glass) await setGlass(!glassEnabled());
        else {
          const failed = await this.save(toggleSeamless);
          if (failed) throw new Error(failed.title);
          // Both presets can be active: Glass supplies the frost/focus fill,
          // while Seamless clears panel layers and outlines.
          if (glassEnabled()) await setGlass(true);
        }
      } catch (error) {
        notify({ title: "Appearance was not changed", body: String(error?.message ?? error), level: "error" });
      } finally { this.appearanceBusy = false; cx.notify(); }
    });
  },

  glassBackgroundControl(t, key = "background") {
    // Re-seed when switching layouts; each layout keeps its own strength.
    const name = shared("layout");
    const stateKey = JSON.stringify([name, settings().dark, glassBackground(), glassFrost(), glassTerminal()]);
    if (this.glassSliderLayout !== stateKey && !this.glassWrites.has(String(name))) {
      this.glassSliderLayout = stateKey;
      this.glassSeeding = true;
      this.glassSliders.background.set_value(glassBackground());
      this.glassSliders.frost.set_value(glassFrost());
      this.glassSliders.terminal.set_value(glassTerminal());
      this.glassSeeding = false;
    }
    const state = this.glassSliders[key];
    return h_flex().gap(10).items_center()
      .child(Slider.new(state).w(150).h(28)
        .child(SliderTrack.new(state).relative().w_full().h_full().flex().items_center()
          .child(SliderIndicator.new(state).relative().w_full().h(4).rounded(2).bg(t.border)
            .range_style(s => s.top(0).bottom(0).bg(t.accent).rounded(2))
            .child(SliderThumb.new(state).top(-5).ml(-7).size(14).rounded(7).bg(t.accent)))))
      .child(div().w(36).text_size(12).text_color(t.muted).child(`${Math.round(state.value())}%`));
  },

  handlrLayoutOptions(t) {
    const s = settings(), p = this.person;
    return v_flex().w_full()
      .child(this.row(t, "Mods", "Manage workspace panels and their settings.",
        this.button(t, "st-handlr-mods", "Open Mods", (_e, cx) => this.selectSection("mods", cx))))
      .child(this.heading(t, "Appearance"))
      .child(this.row(t, "Seamless", "Remove panel outlines and blend panels into the app background. Works with Glass.",
        this.toggle(t, "st-seamless", Boolean(p.seamless), (_e, cx) => this.appearancePreset(false, cx))))
      .child(this.row(t, "Glass", glassSupported()
        ? "Frost every pane with a readable backdrop and border focus cues. Works with Seamless; reduced transparency uses opaque surfaces."
        : "Available on macOS in layouts using the bundled tabs panel.",
        this.toggle(t, "st-glass", glassEnabled(), (_e, cx) => {
          if (glassSupported() || glassEnabled()) this.appearancePreset(true, cx);
        })))
      .when(glassEnabled(), el => el.child(this.row(t, s.dark ? "Glass frost" : "White frost", s.dark
        ? "Clear glass at 0%; smoked frost at 100%. Saved for this layout."
        : "Clear glass at 0%; translucent white frost at 100%. Saved for this layout.", this.glassBackgroundControl(t, "frost"))))
      .when(glassEnabled(), el => el.child(this.row(t, "Glass background", "Lighter at 0%; resting-terminal frost at 100%. Saved for this layout.", this.glassBackgroundControl(t))))
      .when(glassEnabled(), el => el.child(this.row(t, "Terminal background", "0% matches the window glass; 100% is solid. Saved separately for light and dark appearance.", this.glassBackgroundControl(t, "terminal"))))
      .child(this.row(t, "No Headers", "Hide panel title rows. Turn off to restore panel controls and drag handles.",
        this.toggle(t, "st-no-headers", Boolean(p.no_headers), (_e, cx) => this.change(q => { q.no_headers = !q.no_headers; }, cx))));
  },
};
