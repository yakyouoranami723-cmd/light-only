import test from "node:test";
import assert from "node:assert/strict";
import { parseModeCommand } from "../src/mode-commands.js";

test("Nightfall and Daybreak are recognized as standalone operational commands", () => {
  assert.equal(parseModeCommand("Nightfall"), "oto");
  assert.equal(parseModeCommand("nightfall"), "oto");
  assert.equal(parseModeCommand("ナイトフォール"), "oto");
  assert.equal(parseModeCommand("Daybreak"), "automatic");
  assert.equal(parseModeCommand("Nightfall。"), "oto");
  assert.equal(parseModeCommand("Daybreak!"), "automatic");
  assert.equal(parseModeCommand("デイブレイク"), "automatic");
});

test("mode commands are not triggered when embedded in ordinary conversation", () => {
  assert.equal(parseModeCommand("Nightfall is a song title"), null);
  assert.equal(parseModeCommand("今日はナイトフォールについて調べた"), null);
  assert.equal(parseModeCommand("デイブレイクを見た"), null);
  assert.equal(parseModeCommand(""), null);
});
