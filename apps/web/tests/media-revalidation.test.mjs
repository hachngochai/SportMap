import assert from "node:assert/strict";
import { test } from "node:test";
import { revalidatedImage } from "../src/modules/media/revalidated-image.ts";
const url = "https://sportmap.test/api/avatar";
const png = (bytes = [137,80,78,71]) => new Response(new Uint8Array(bytes), { headers: { "Content-Type": "image/png" } });
test("media stores privately, revalidates unchanged bytes and replaces changed bytes", async () => {
  const first = await revalidatedImage(new Request(url), png(), 10);
  assert.equal(first.status, 200);
  assert.equal(first.headers.get("cache-control"), "private, no-cache, max-age=0, must-revalidate");
  assert.equal(first.headers.get("vary"), "Cookie");
  const conditional = new Request(url, { headers: { "If-None-Match": first.headers.get("etag") } });
  const unchanged = await revalidatedImage(conditional, png(), 10);
  assert.equal(unchanged.status, 304); assert.equal(await unchanged.text(), "");
  const changed = await revalidatedImage(conditional, png([137,80,78,71,1]), 10);
  assert.equal(changed.status, 200); assert.notEqual(changed.headers.get("etag"), first.headers.get("etag"));
});
test("matching ETags cannot bypass revoked access or missing images, and oversized reads fail", async () => {
  const first = await revalidatedImage(new Request(url), png(), 10);
  const request = new Request(url, { headers: { "If-None-Match": first.headers.get("etag") } });
  for (const status of [401,403,404,503]) assert.equal(await revalidatedImage(request, new Response(null,{status}),10),null);
  assert.equal(await revalidatedImage(request,new Response("not an image"),30),null);
  await assert.rejects(revalidatedImage(request,png(),3),/size limit/);
});

test("image reads normalize the PNG media type, bound chunked bytes and cancel oversized streams", async () => {
  let cancelled = false;
  const chunks = new ReadableStream({
    start(controller) {
      controller.enqueue(Uint8Array.of(137,80));
      controller.enqueue(Uint8Array.of(78,71));
    },
    cancel() { cancelled = true; },
  });
  await assert.rejects(revalidatedImage(new Request(url),new Response(chunks,{
    headers: {"Content-Type":"Image/PNG; charset=binary"},
  }),3),/size limit/);
  assert.equal(cancelled,true);
  const incoming = new Response(Uint8Array.of(137,80,78,71),{headers:{"content-type":"Image/PNG; charset=binary"}});
  const image = await revalidatedImage(new Request(url),incoming,4);
  assert.equal(image.headers.get("content-type"),"image/png");
  assert.deepEqual(new Uint8Array(await image.arrayBuffer()),Uint8Array.of(137,80,78,71));
});
