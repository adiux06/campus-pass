import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import test from "node:test";
const base = "http://127.0.0.1:8080/api";
async function events() {
  const res = await fetch(base + "/events");
  assert.equal(res.status, 200);
  return res.json();
}
test("local demo booking, duplicate, cancellation and retry", async () => {
  const event = (await events()).find((e) => e.id === 1);
  assert.ok(event?.remaining > 0, "Requires an available seat at demo event 1");
  const email = randomUUID() + "@example.org";
  const reserve = (email) =>
    fetch(base + "/events/1/tickets", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ email }),
    });
  const remaining = async () =>
    (await events()).find((e) => e.id === 1).remaining;
  const ids = [];
  try {
    for (const [address, status] of [
      ["invalid", 400],
      [email, 201],
      [email.toUpperCase(), 409],
    ]) {
      const res = await reserve(address);
      if (res.status === 201) ids.push((await res.json()).id);
      assert.equal(res.status, status);
    }
    assert.equal(await remaining(), event.remaining - 1);
  } finally {
    for (const id of ids)
      for (let i = 0; i < 2; i++)
        assert.equal(
          (await fetch(base + "/tickets/" + id, { method: "DELETE" })).status,
          204,
        );
  }
  assert.equal(await remaining(), event.remaining);
});
