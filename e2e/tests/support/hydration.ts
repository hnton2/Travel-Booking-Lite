import type { Locator } from '@playwright/test';

/**
 * Waits until React controls this element. Before that, a client component is
 * only server-rendered HTML: React resets what was typed and misses clicks.
 * Call it after navigating to a page whose client component you act on.
 */
export async function hydrated(locator: Locator): Promise<Locator> {
  await locator.waitFor();
  await locator.evaluate(async (element) => {
    const frame = () => new Promise(requestAnimationFrame);
    while (!Object.keys(element).some((key) => key.startsWith('__reactProps$'))) await frame();
    // The marker is set while React renders; let that render commit.
    await frame();
    await frame();
  });
  return locator;
}
