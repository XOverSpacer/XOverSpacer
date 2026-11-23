import squareSimple from "/examples/Square-4helix-Simple.json?raw";
import { afterEach, expect, test } from "vitest";
import { render } from "vitest-browser-react";
import { page } from "vitest/browser";
import { Router as WouterRouter } from "wouter";
import { memoryLocation } from "wouter/memory-location";

import { convertCadnano, parseCadnano } from "@/backend/fileFormats";
import { resetEphemeralStore } from "@/stores/ephemeralStore";
import { createProjectStore } from "@/stores/persistentProjectStore";

import App from "./App";
import { PAGE_SCROLL_ID } from "./pageScroll";

afterEach(() => resetEphemeralStore());

async function renderUrlPath(path: string) {
  return render(
    <WouterRouter hook={memoryLocation({ path }).hook}>
      <App />
    </WouterRouter>,
  );
}

test("home page loads stored project", async () => {
  await createProjectStore({
    name: "home page project",
    design: convertCadnano(parseCadnano(squareSimple)),
  });

  await renderUrlPath("/");
  await expect.element(page.getByText("home page project")).toBeVisible();
});

test("help page loads at the top with its title", async () => {
  await renderUrlPath("/help");
  await expect.poll(() => document.title).toBe("Help | X-OverSpacer");
  const countInput = page.getByLabelText("Spacer count").element();
  expect(document.activeElement).not.toBe(countInput);
  expect(document.getElementById(PAGE_SCROLL_ID)?.scrollTop).toBe(0);
});

test("our 404 page renders", async () => {
  await renderUrlPath("/not/exist");
  await expect
    .element(page.getByText("The page you are looking for could not be found."))
    .toBeVisible();
});

test("workspace opens the right project", async () => {
  const id = await createProjectStore({
    name: "workspace project",
    design: convertCadnano(parseCadnano(squareSimple)),
  });
  await renderUrlPath(`/project/${id}`);

  await expect.poll(() => document.title).toBe("workspace project | X-OverSpacer");
});

test("workspace correctly shows error when project doesnt exist", async () => {
  await renderUrlPath("/project/not-exist");
  await expect.element(page.getByText("Failed to Open Project")).toBeVisible();
});
