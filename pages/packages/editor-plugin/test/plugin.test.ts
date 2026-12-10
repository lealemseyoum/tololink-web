import { mount, flushPromises } from "@vue/test-utils";
import { Dialog, Notify, Quasar } from "quasar";
import { describe, expect, it } from "vitest";
import { createApp, defineComponent, h } from "vue";
import { createMemoryHistory, createRouter, RouterView } from "vue-router";
import { createLocalPagesHost, pagesRoutes, TololinkPages } from "../src";
import { memoryStorage } from "./helpers";

describe("pagesRoutes", () => {
  it("returns relative, prefixed routes split by layout", () => {
    const { inLayout, fullScreen } = pagesRoutes();
    expect(inLayout.map((r) => [r.path, r.name])).toEqual([
      ["pages", "pages-list"],
      ["pages/new", "pages-templates"],
      ["pages/new/setup", "pages-setup"],
    ]);
    expect(fullScreen.map((r) => r.name).filter(Boolean)).toEqual(["pages-edit"]);
    expect([...inLayout, ...fullScreen].every((r) => !r.path.startsWith("/"))).toBe(true);
  });

  it("takes a base path and a name prefix", () => {
    const { inLayout, fullScreen } = pagesRoutes({ basePath: "/sites/", routeNamePrefix: "tlp-" });
    expect(inLayout[0]).toMatchObject({ path: "sites", name: "tlp-list" });
    expect(fullScreen[1]).toMatchObject({ path: "sites/:pageId/:tab(build|design|settings)", name: "tlp-edit" });
  });

  it("resolves under a host's router next to the host's own routes", () => {
    const { inLayout, fullScreen } = pagesRoutes();
    const router = createRouter({
      history: createMemoryHistory(),
      routes: [
        { path: "/", component: RouterView, children: [{ path: "", name: "home", component: RouterView }, { path: "links", name: "links", component: RouterView }, ...inLayout] },
        { path: "/", component: RouterView, children: fullScreen },
      ],
    });
    expect(router.resolve("/pages").name).toBe("pages-list");
    expect(router.resolve("/pages/new?type=campaign").name).toBe("pages-templates");
    expect(router.resolve("/pages/new/setup").name).toBe("pages-setup");
    expect(router.resolve("/pages/abc/design")).toMatchObject({ name: "pages-edit", params: { pageId: "abc", tab: "design" } });
    expect(router.resolve({ name: "pages-edit", params: { pageId: "x1", tab: "build" } }).fullPath).toBe("/pages/x1/build");
  });
});

describe("TololinkPages plugin", () => {
  it("needs a host and doesn't install Quasar or a router", () => {
    expect(() => createApp({}).use(TololinkPages, undefined as never)).toThrow(/host/);
    const app = createApp({});
    app.use(TololinkPages, { host: createLocalPagesHost({ storage: memoryStorage() }) });
    expect(app.config.globalProperties.$q).toBeUndefined();
    expect(app.config.globalProperties.$router).toBeUndefined();
  });

  it("shows the host's pages, the plan usage and the limit state", async () => {
    const host = createLocalPagesHost({ storage: memoryStorage(), limit: 1, baseUrl: "https://tolink.test/p/" });
    await host.create({ title: "Abebe's links", slug: "abebe", document: (await import("@tololink-pages/core")).createFromTemplate("bio_classic") as unknown as Record<string, unknown> });
    const { inLayout, fullScreen } = pagesRoutes();
    const router = createRouter({ history: createMemoryHistory(), routes: [{ path: "/", children: [...inLayout, ...fullScreen] }] });
    await router.push("/pages");
    const wrapper = mount(defineComponent({ render: () => h(RouterView) }), {
      global: { plugins: [[Quasar, { plugins: { Notify, Dialog } }], [TololinkPages, { host }], router] },
      attachTo: document.body,
    });
    await flushPromises();
    await new Promise((r) => setTimeout(r, 0));
    await flushPromises();
    const text = wrapper.text();
    expect(wrapper.find(".tlp-root").exists()).toBe(true);
    expect(text).toContain("Abebe's links");
    expect(text).toContain("https://tolink.test/p/abebe");
    expect(text).toContain("1 of 1 page used");
    expect(text).toContain("You've used all 1 pages");
    expect(text).not.toContain("Create page");
    wrapper.unmount();
  });
});
