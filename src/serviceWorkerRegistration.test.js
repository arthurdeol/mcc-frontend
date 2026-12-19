import { registerServiceWorker } from "./serviceWorkerRegistration";

function fakeEnv({ readyState = "complete" } = {}) {
  const listeners = {};
  const registration = { update: jest.fn(() => Promise.resolve()) };
  const register = jest.fn(() => Promise.resolve(registration));
  const doc = {
    readyState,
    visibilityState: "hidden",
    addEventListener: (type, fn) => (listeners[`doc:${type}`] = fn),
  };
  const win = { addEventListener: (type, fn) => (listeners[`win:${type}`] = fn) };
  const nav = { serviceWorker: { register } };
  return { listeners, registration, register, doc, win, nav };
}

const flush = () => new Promise((r) => setTimeout(r, 0));

describe("registerServiceWorker", () => {
  test("registers /service-worker.js in the published site", async () => {
    const env = fakeEnv();
    expect(registerServiceWorker({ ...env, isProduction: true, publicUrl: "" })).toBe(true);
    await flush();
    expect(env.register).toHaveBeenCalledWith("/service-worker.js");
  });

  test("waits for the page to finish loading before registering", async () => {
    const env = fakeEnv({ readyState: "loading" });
    registerServiceWorker({ ...env, isProduction: true });
    expect(env.register).not.toHaveBeenCalled();

    env.listeners["win:load"]();
    await flush();
    expect(env.register).toHaveBeenCalledTimes(1);
  });

  test("checks for a new version when the site comes back to the screen", async () => {
    const env = fakeEnv();
    registerServiceWorker({ ...env, isProduction: true });
    await flush();

    env.doc.visibilityState = "visible";
    env.listeners["doc:visibilitychange"]();
    expect(env.registration.update).toHaveBeenCalledTimes(1);
  });

  test("does nothing in development (npm start) or without service worker support", () => {
    const env = fakeEnv();
    expect(registerServiceWorker({ ...env, isProduction: false })).toBe(false);
    expect(registerServiceWorker({ ...env, nav: {}, isProduction: true })).toBe(false);
    expect(env.register).not.toHaveBeenCalled();
  });
});
