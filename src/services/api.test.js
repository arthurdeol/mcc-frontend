import api, { authHeaders } from "./api";

// Runs the request through the interceptors without going to the network.
async function sent(config) {
  let seen;
  await api.request({
    url: "/x",
    ...config,
    adapter: async (c) => {
      seen = c;
      return { data: {}, status: 200, statusText: "OK", headers: {}, config: c };
    },
  });
  return seen.headers.Authorization;
}

const loginAsAdmin = () =>
  localStorage.setItem("user", JSON.stringify({ email: "a@b.c", token: "abc" }));

afterEach(() => localStorage.clear());

test("admin writes carry the login token", async () => {
  loginAsAdmin();
  for (const method of ["post", "put", "delete"]) {
    expect(await sent({ method })).toBe("Bearer abc");
  }
});

test("reads never carry it (public and without extra round trip)", async () => {
  loginAsAdmin();
  expect(await sent({ method: "get" })).toBeUndefined();
});

test("visitors (not logged in) send no token", async () => {
  expect(await sent({ method: "post" })).toBeUndefined();
  localStorage.setItem("user", "not json");
  expect(await sent({ method: "post" })).toBeUndefined();
  expect(authHeaders()).toEqual({});
});

test("an expired login on a write goes back to the login page", async () => {
  loginAsAdmin();
  const assign = jest.fn();
  const original = window.location;
  delete window.location;
  window.location = { assign };
  try {
    await expect(
      api.request({
        url: "/x",
        method: "put",
        adapter: async (c) =>
          Promise.reject(
            Object.assign(new Error("401"), {
              config: c,
              response: { status: 401, data: {}, headers: {}, config: c },
            })
          ),
      })
    ).rejects.toThrow();
    expect(assign).toHaveBeenCalledWith("/login-admin");
    expect(localStorage.getItem("user")).toBeNull();
  } finally {
    window.location = original;
  }
});
